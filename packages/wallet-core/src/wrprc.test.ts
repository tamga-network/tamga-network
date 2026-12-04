/** ADR-0026 K5: kayıt sertifikası — imza/kayıt kurumu, süre, erişim sertifikasıyla bağ, istenen alanlar. */
import { describe, it, expect, beforeAll } from "vitest";
import { webcrypto, createHash } from "node:crypto";
import {
  X509CertificateGenerator,
  cryptoProvider,
  KeyUsageFlags,
  KeyUsagesExtension,
  SubjectAlternativeNameExtension,
} from "@peculiar/x509";
import { SignJWT, exportJWK, generateKeyPair, type JWK } from "jose";
import {
  checkIssuerRegistration,
  checkRegistrationCerts,
  verifyRequestObject,
  type Match,
  type StoredCredential,
} from "./index.js";
import { epochMillis } from "@tamga-network/core";

cryptoProvider.set(webcrypto as unknown as Crypto);
const crypto = webcrypto as unknown as Crypto;
const ALG = { name: "ECDSA", namedCurve: "P-256", hash: "SHA-256" } as const;
const NOW = Date.UTC(2026, 9, 1);
const nowSec = NOW / 1000;

interface Party {
  key: CryptoKey;
  der: Uint8Array;
  b64: string;
  fp: string;
}
async function party(subject: string, dns?: string): Promise<Party> {
  const kp = (await crypto.subtle.generateKey(ALG, true, ["sign", "verify"])) as CryptoKeyPair;
  const cert = await X509CertificateGenerator.createSelfSigned({
    serialNumber: "0" + Math.floor(Math.random() * 1e6),
    name: subject,
    notBefore: new Date(0),
    notAfter: new Date("2099-01-01"),
    signingAlgorithm: ALG,
    keys: kp,
    extensions: [
      new KeyUsagesExtension(KeyUsageFlags.digitalSignature, true),
      ...(dns ? [new SubjectAlternativeNameExtension([{ type: "dns", value: dns }])] : []),
    ],
  });
  const der = new Uint8Array(cert.rawData);
  return {
    key: kp.privateKey,
    der,
    b64: Buffer.from(der).toString("base64"),
    fp: createHash("sha256").update(der).digest("hex"),
  };
}

let registrar: Party, other: Party, shop: Party;
beforeAll(async () => {
  registrar = await party("CN=Registrar (test)");
  other = await party("CN=Not a registrar");
  shop = await party("CN=shop.example, O=Shop, 2.5.4.97=VATTR-1234567890", "shop.example");
});

const wrprc = (signer: Party, payload: Record<string, unknown>) =>
  new SignJWT(payload as never)
    .setProtectedHeader({ alg: "ES256", typ: "rc-wrp+jwt", x5c: [signer.b64], iat: nowSec } as never)
    .sign(signer.key);
const basePayload = {
  name: "Shop",
  sub: "VATTR-1234567890",
  country: "TR",
  registry_uri: "https://trust.example/tl-tr.jws",
  entitlements: ["https://uri.etsi.org/19475/Entitlement/Service_Provider"],
  privacy_policy: "https://shop.example/privacy",
  credentials: [
    {
      format: "dc+sd-jwt",
      meta: { vct_values: ["urn:tamga:edu:StudentCredential:1"] },
      claim: [{ path: ["is_enrolled"] }],
    },
  ],
  iat: nowSec - 10,
  exp: nowSec + 86400,
};

async function request(verifierInfo?: unknown[]) {
  const enc = await generateKeyPair("ECDH-ES", { crv: "P-256", extractable: true });
  const jwk = { ...(await exportJWK(enc.publicKey)), use: "enc" } as JWK;
  const jwt = await new SignJWT({
    client_id: `x509_hash:${createHash("sha256").update(Buffer.from(shop.b64, "base64")).digest("base64url")}`,
    response_type: "vp_token",
    response_mode: "direct_post.jwt",
    response_uri: "https://shop.example/vp/response",
    nonce: "n".repeat(24),
    dcql_query: {
      credentials: [
        { id: "student", format: "dc+sd-jwt", meta: { vct_values: ["urn:tamga:edu:StudentCredential:1"] } },
      ],
    },
    client_metadata: { jwks: { keys: [jwk] } },
    exp: Math.floor(Date.now() / 1000) + 300,
    ...(verifierInfo ? { verifier_info: verifierInfo } : {}),
  })
    .setProtectedHeader({ alg: "ES256", typ: "oauth-authz-req+jwt", x5c: [shop.b64] })
    .sign(shop.key);
  return verifyRequestObject(jwt);
}
/** isteği imzalayan erişim sertifikası, RP kaydında sabitlenmiş parmak iziyle güvene bağlı (signerTrust) */
const BOUND = () => ({ registeredFingerprints: [shop.fp] });
const match = (requested: string[]): Match => ({
  queryId: "student",
  credential: { vct: "urn:tamga:edu:StudentCredential:1" } as StoredCredential,
  requested,
});

describe("kayıt sertifikası doğrulaması (ADR-0026)", () => {
  it("yoksa (ADR-0056 K10): bugünden ret — present=false, valid=false, reason registration_missing", async () => {
    const req = await request();
    expect(
      checkRegistrationCerts(req, [registrar.fp], match(["is_enrolled"]), epochMillis(NOW), undefined, BOUND()),
    ).toEqual({
      present: false,
      valid: false,
      reason: "registration_missing",
      flags: ["registration_missing"],
      defaultChoice: "decline",
    });
  });

  it("geçerli: izin verilen alanlar, ticari ad ve gizlilik politikası", async () => {
    const req = await request([
      { format: "registration_cert", data: await wrprc(registrar, basePayload), credential_ids: ["student"] },
    ]);
    const r = checkRegistrationCerts(req, [registrar.fp], match(["is_enrolled"]), epochMillis(NOW), undefined, BOUND());
    expect(r).toMatchObject({ present: true, valid: true, allowedClaims: ["is_enrolled"], tradeName: "Shop" });
    expect(r.privacyPolicy).toBe("https://shop.example/privacy");
    expect(r.purpose).toBeUndefined(); // sertifikada amaç yoksa alan da yok
  });

  it("TS 119 472-2 RO-16: `data` JWT'nin base64url kodlamasıysa da okunur (eudi-dev 3.5.0, K2); bozuk kodlama RED", async () => {
    const jwt = await wrprc(registrar, basePayload);
    const wrapped = Buffer.from(jwt, "utf8").toString("base64url");
    const req = await request([{ format: "registration_cert", data: wrapped }]);
    expect(
      checkRegistrationCerts(req, [registrar.fp], match(["is_enrolled"]), epochMillis(NOW), undefined, BOUND()),
    ).toMatchObject({
      present: true,
      valid: true,
      allowedClaims: ["is_enrolled"],
      tradeName: "Shop",
    });
    const junk = await request([{ format: "registration_cert", data: Buffer.from("not a jwt").toString("base64url") }]);
    expect(
      checkRegistrationCerts(junk, [registrar.fp], match(["is_enrolled"]), epochMillis(NOW), undefined, BOUND()).valid,
    ).toBe(false);
  });

  it("amaç (ETSI TS 119 475 `purpose`) sertifikadan okunur: İngilizce kanonik + dil çevirileri (OpenID4VP'de istek `purpose`'u yok)", async () => {
    const req = await request([
      {
        format: "registration_cert",
        data: await wrprc(registrar, {
          ...basePayload,
          purpose: [
            { lang: "tr-TR", value: "Öğrencilik doğrulaması" },
            { lang: "en", value: "Student check" },
          ],
        }),
      },
    ]);
    const r = checkRegistrationCerts(req, [registrar.fp], match(["is_enrolled"]), epochMillis(NOW), undefined, BOUND());
    expect(r.purpose).toBe("Student check");
    expect(r.purposeLocalized).toEqual({ "tr-TR": "Öğrencilik doğrulaması", en: "Student check" });
  });

  it("kayıt kurumu listede değil → geçersiz (WRC4)", async () => {
    const req = await request([{ format: "registration_cert", data: await wrprc(other, basePayload) }]);
    expect(checkRegistrationCerts(req, [registrar.fp], match([]), epochMillis(NOW), undefined, BOUND())).toMatchObject({
      valid: false,
    });
  });

  it("süresi dolmuş → geçersiz", async () => {
    const req = await request([
      { format: "registration_cert", data: await wrprc(registrar, { ...basePayload, exp: nowSec - 1 }) },
    ]);
    expect(checkRegistrationCerts(req, [registrar.fp], match([]), epochMillis(NOW), undefined, BOUND()).reason).toMatch(
      /expired/,
    );
  });

  it("başka kurumun sertifikası (sub ≠ organizationIdentifier) → geçersiz", async () => {
    const req = await request([
      { format: "registration_cert", data: await wrprc(registrar, { ...basePayload, sub: "VATTR-9999999999" }) },
    ]);
    expect(checkRegistrationCerts(req, [registrar.fp], match([]), epochMillis(NOW), undefined, BOUND()).reason).toMatch(
      /does not belong/,
    );
  });

  it("imza bozuk → geçersiz", async () => {
    const good = await wrprc(registrar, basePayload);
    const [h, , s] = good.split(".");
    const forged = `${h}.${Buffer.from(JSON.stringify({ ...basePayload, name: "Evil" })).toString("base64url")}.${s}`;
    const req = await request([{ format: "registration_cert", data: forged }]);
    expect(checkRegistrationCerts(req, [registrar.fp], match([]), epochMillis(NOW), undefined, BOUND())).toMatchObject({
      valid: false,
    });
  });

  it("gizlilik politikası bağlantısı yalnız https ise onay ekranına verilir", async () => {
    for (const bad of ["intent://x#Intent;end", "http://shop.example/privacy", "openid-credential-offer://?x=1"]) {
      const req = await request([
        { format: "registration_cert", data: await wrprc(registrar, { ...basePayload, privacy_policy: bad }) },
      ]);
      const r = checkRegistrationCerts(
        req,
        [registrar.fp],
        match(["is_enrolled"]),
        epochMillis(NOW),
        undefined,
        BOUND(),
      );
      expect(r.valid).toBe(true);
      expect(r.privacyPolicy).toBeUndefined();
    }
  });

  it("başka sorguya bağlı sertifika bu belge için alan izni vermez", async () => {
    const req = await request([
      { format: "registration_cert", data: await wrprc(registrar, basePayload), credential_ids: ["diploma"] },
    ]);
    const r = checkRegistrationCerts(req, [registrar.fp], match(["is_enrolled"]), epochMillis(NOW), undefined, BOUND());
    expect(r.valid).toBe(true);
    expect(r.allowedClaims).toBeUndefined();
  });
});

describe("belge verenin kayıt bilgisi (RPRC_22a/23, ETSI 472-3 §4.2.3)", () => {
  const issuerPayload = {
    name: "Uni",
    sub: "VATTR-1",
    country: "TR",
    registry_uri: "https://trust.example/tl-tr.jws",
    entitlements: ["https://uri.etsi.org/19475/Entitlement/Non_Q_EAA_Provider"],
    provides_attestations: [{ format: "dc+sd-jwt", meta: { vct_values: ["urn:tamga:edu:DiplomaCredential:1"] } }],
    iat: nowSec - 10,
    exp: nowSec + 86400,
  };
  const dataset = (vct: string) => ({
    format: "registrar_dataset",
    data: {
      identifier: [],
      srvDescription: [],
      registryURI: "u",
      providesAttestations: [{ format: "dc+sd-jwt", meta: { vct_values: [vct] } }],
    },
  });
  it("issuer_info yok → present=false", () => {
    expect(checkIssuerRegistration({}, "x", [registrar.fp], epochMillis(NOW))).toEqual({ present: false, valid: true });
  });
  it("kayıtlı tür + geçerli sertifika → geçerli", async () => {
    const md = {
      issuer_info: [
        dataset("urn:tamga:edu:DiplomaCredential:1"),
        { format: "registration_cert", data: await wrprc(registrar, issuerPayload) },
      ],
    };
    expect(checkIssuerRegistration(md, "urn:tamga:edu:DiplomaCredential:1", [registrar.fp], epochMillis(NOW))).toEqual({
      present: true,
      valid: true,
    });
  });
  it("kayıtlı olmadığı tür → geçersiz (RPRC_23)", () => {
    const md = { issuer_info: [dataset("urn:tamga:edu:DiplomaCredential:1")] };
    expect(
      checkIssuerRegistration(md, "urn:tamga:edu:StudentCredential:1", [registrar.fp], epochMillis(NOW)).reason,
    ).toMatch(/not registered/);
  });
  it("sertifika kayıt kurumu dışından ya da türü kapsamıyor → geçersiz", async () => {
    const other1 = {
      issuer_info: [dataset("v"), { format: "registration_cert", data: await wrprc(other, issuerPayload) }],
    };
    expect(checkIssuerRegistration(other1, "v", [registrar.fp], epochMillis(NOW)).valid).toBe(false);
    const narrow = {
      issuer_info: [dataset("v"), { format: "registration_cert", data: await wrprc(registrar, issuerPayload) }],
    };
    expect(checkIssuerRegistration(narrow, "v", [registrar.fp], epochMillis(NOW)).reason).toMatch(/does not cover/);
  });
});

describe("ikinci inceleme 0.8.3 — erişim sertifikası bağı ve süre (MR5 / WRC4)", () => {
  /** İsteği verilen tarafın sertifikasıyla imzalar (saldırgan kendi sertifikasıyla imzalar) */
  async function requestBy(signer: Party, verifierInfo: unknown[]) {
    const enc = await generateKeyPair("ECDH-ES", { crv: "P-256", extractable: true });
    const jwk = { ...(await exportJWK(enc.publicKey)), use: "enc" } as JWK;
    const jwt = await new SignJWT({
      client_id: `x509_hash:${createHash("sha256").update(signer.der).digest("base64url")}`,
      response_type: "vp_token",
      response_mode: "direct_post.jwt",
      response_uri: "https://shop.example/vp/response",
      nonce: "n".repeat(24),
      dcql_query: {
        credentials: [
          { id: "student", format: "dc+sd-jwt", meta: { vct_values: ["urn:tamga:edu:StudentCredential:1"] } },
        ],
      },
      client_metadata: { jwks: { keys: [jwk] } },
      exp: Math.floor(Date.now() / 1000) + 300,
      verifier_info: verifierInfo,
    })
      .setProtectedHeader({ alg: "ES256", typ: "oauth-authz-req+jwt", x5c: [signer.b64] })
      .sign(signer.key);
    return verifyRequestObject(jwt);
  }

  it("kendinden imzalı, kurum kimliği kopyalanmış erişim sertifikası + kurumun herkese açık kayıt sertifikası: güven verilince GEÇERSİZ", async () => {
    // saldırgan: aynı organizationIdentifier ve aynı alan adı, ama kendi anahtarı — listede kayıtlı parmak izi `shop.fp`
    const fake = await party("CN=shop.example, O=Shop, 2.5.4.97=VATTR-1234567890", "shop.example");
    const cert = await wrprc(registrar, basePayload);
    const req = await requestBy(fake, [{ format: "registration_cert", data: cert }]);
    const r = checkRegistrationCerts(req, [registrar.fp], match(["is_enrolled"]), epochMillis(NOW), undefined, {
      registeredFingerprints: [shop.fp],
    });
    expect(r).toMatchObject({ present: true, valid: false, reason: "untrusted_access_certificate" });
    expect(r.tradeName).toBeUndefined();
    expect(r.purpose).toBeUndefined();
    // kayıt yok (boş güven): bağ kurulamaz → geçersiz
    expect(
      checkRegistrationCerts(req, [registrar.fp], match(["is_enrolled"]), epochMillis(NOW), undefined, {}).valid,
    ).toBe(false);
  });

  it("kayıttaki erişim sertifikasıyla imzalanmış istek: güven verilince geçerli ve `signerTrusted: true`", async () => {
    const req = await request([{ format: "registration_cert", data: await wrprc(registrar, basePayload) }]);
    const r = checkRegistrationCerts(req, [registrar.fp], match(["is_enrolled"]), epochMillis(NOW), undefined, {
      registeredFingerprints: [shop.fp.toUpperCase()],
    });
    expect(r).toMatchObject({ present: true, valid: true, signerTrusted: true, tradeName: "Shop" });
    expect(r.flags ?? []).not.toContain("registration_binding_unverified");
  });

  it('ADR-0056 MR1: güven verilmezse kayıt sertifikası geçersiz (kapalı güvenli); yalnız açık `"none"` eski sonucu verir', async () => {
    const req = await request([{ format: "registration_cert", data: await wrprc(registrar, basePayload) }]);
    const r = checkRegistrationCerts(req, [registrar.fp], match(["is_enrolled"]), epochMillis(NOW));
    expect(r).toMatchObject({ present: true, valid: false, reason: "untrusted_access_certificate" });
    expect(r.tradeName).toBeUndefined();
    const optOut = checkRegistrationCerts(
      req,
      [registrar.fp],
      match(["is_enrolled"]),
      epochMillis(NOW),
      undefined,
      "none",
    );
    expect(optOut.valid).toBe(true);
    expect(optOut.signerTrusted).toBe(false);
    expect(optOut.flags).toContain("registration_binding_unverified");
  });

  it("`exp` taşımayan kayıt sertifikası reddedilir (ADR-0026: iat ≤ şimdi < exp)", async () => {
    const { exp: _exp, ...noExp } = basePayload;
    const req = await request([{ format: "registration_cert", data: await wrprc(registrar, noExp) }]);
    expect(checkRegistrationCerts(req, [registrar.fp], match([]), epochMillis(NOW), undefined, BOUND())).toMatchObject({
      valid: false,
      reason: /expired|exp/,
    });
    const strExp = await request([
      { format: "registration_cert", data: await wrprc(registrar, { ...noExp, exp: String(nowSec + 86400) }) },
    ]);
    expect(checkRegistrationCerts(strExp, [registrar.fp], match([]), epochMillis(NOW), undefined, BOUND()).valid).toBe(
      false,
    );
  });
});

describe("güvenlik incelemesi 2026-12-02 — kayıt sertifikası sunulan temsilin türüyle", () => {
  const ID = "urn:tamga:id:IdentityAttestation:1";
  const ZK = "urn:tamga:id:ShortLivedIdentityAttestation:1";
  const certFor = (format: string, doctype: string, ns: string, el: string) =>
    wrprc(registrar, {
      ...basePayload,
      credentials: [{ format, meta: { doctype_value: doctype }, claim: [{ path: [ns, el] }] }],
    });
  it("ZK isteği: ZK kopyası türüyle (ShortLived…) yazılmış kayıt alanı kapsar; kimlik belgesinin türüyle yazılmış kayıt kapsamaz", async () => {
    const m: Match = {
      queryId: "student",
      credential: { vct: ID, zk: { docType: ZK } } as StoredCredential,
      requested: ["age_over_18"],
      format: "mso_mdoc_zk",
      namespace: "tamga.id.1",
    };
    const ok = await request([
      { format: "registration_cert", data: await certFor("mso_mdoc_zk", ZK, "tamga.id.1", "age_over_18") },
    ]);
    expect(checkRegistrationCerts(ok, [registrar.fp], m, epochMillis(NOW), undefined, BOUND()).allowedClaims).toEqual([
      "age_over_18",
    ]);
    const wrong = await request([
      { format: "registration_cert", data: await certFor("mso_mdoc_zk", ID, "tamga.id.1", "age_over_18") },
    ]);
    expect(
      checkRegistrationCerts(wrong, [registrar.fp], m, epochMillis(NOW), undefined, BOUND()).allowedClaims,
    ).toEqual([]);
  });
  it("AB PID mdoc isteği: kayıt standart docType'la (eu.europa.ec.eudi.pid.1) yazılmışsa alan kapsanır", async () => {
    const NS = "eu.europa.ec.eudi.pid.1";
    const m: Match = {
      queryId: "student",
      credential: { vct: "urn:eudi:pid:1" } as StoredCredential,
      requested: ["given_name"],
      format: "mso_mdoc",
      namespace: NS,
    };
    const req = await request([{ format: "registration_cert", data: await certFor("mso_mdoc", NS, NS, "given_name") }]);
    expect(checkRegistrationCerts(req, [registrar.fp], m, epochMillis(NOW), undefined, BOUND()).allowedClaims).toEqual([
      "given_name",
    ]);
  });
});
