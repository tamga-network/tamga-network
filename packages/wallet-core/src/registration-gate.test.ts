/**
 * ADR-0100 (UR1–UR3): onay kapısı (`checkRp`) uzaktan ve Ek C yollarında bu isteğe ait, geçerli ve imzalayan erişim sertifikasına
 * bağlanmış bir kayıt sertifikası denetimi sonucu olmadan onay vermez; atlamak yalnız açık `"none"` ile.
 * ADR-0104 (IB1–IB2): aracılı istekte kayıt sertifikasının `sub`'ı, isteğin adına yapıldığı doğrulayıcının güven listesindeki kimlik
 * numarasından türetilen kimliğe eşit olmalı; paylaşım kuralı değerlendirmesi aynı sonucu kullanır.
 */
import { describe, it, expect, beforeAll } from "vitest";
import { webcrypto, createHash } from "node:crypto";
import {
  BasicConstraintsExtension,
  X509CertificateGenerator,
  cryptoProvider,
  KeyUsageFlags,
  KeyUsagesExtension,
  SubjectAlternativeNameExtension,
} from "@peculiar/x509";
import { SignJWT, exportJWK, generateKeyPair, type JWK } from "jose";
import {
  checkDisclosurePolicy,
  checkRegistrationCerts,
  checkRp,
  disclosurePolicyContext,
  relevantRegistrationCerts,
  verifyRequestObject,
  type Match,
  type RpRecord,
  type StoredCredential,
  type VpRequest,
} from "./index.js";
import { epochMillis } from "@tamga-network/core";

cryptoProvider.set(webcrypto as unknown as Crypto);
const crypto = webcrypto as unknown as Crypto;
const ALG = { name: "ECDSA", namedCurve: "P-256", hash: "SHA-256" } as const;
const NOW = Date.UTC(2026, 11, 4);
const nowSec = NOW / 1000;
const VCT = "urn:tamga:edu:StudentCredential:1";

interface Party {
  key: CryptoKey;
  der: Uint8Array;
  b64: string;
  fp: string;
  clientId: string;
}
async function party(subject: string, dns?: string, ca?: { keys: CryptoKeyPair; name: string }): Promise<Party> {
  const kp = (await crypto.subtle.generateKey(ALG, true, ["sign", "verify"])) as CryptoKeyPair;
  const base = {
    serialNumber: "0" + Math.floor(Math.random() * 1e6),
    notBefore: new Date(0),
    notAfter: new Date("2099-01-01"),
    signingAlgorithm: ALG,
    extensions: [
      new KeyUsagesExtension(KeyUsageFlags.digitalSignature, true),
      ...(dns ? [new SubjectAlternativeNameExtension([{ type: "dns", value: dns }])] : []),
    ],
  };
  const cert = ca
    ? await X509CertificateGenerator.create({
        ...base,
        subject,
        issuer: ca.name,
        publicKey: kp.publicKey,
        signingKey: ca.keys.privateKey,
      })
    : await X509CertificateGenerator.createSelfSigned({ ...base, name: subject, keys: kp });
  const der = new Uint8Array(cert.rawData);
  return {
    key: kp.privateKey,
    der,
    b64: Buffer.from(der).toString("base64"),
    fp: createHash("sha256").update(der).digest("hex"),
    clientId: `x509_hash:${createHash("sha256").update(der).digest("base64url")}`,
  };
}

let registrar: Party, shop: Party, anchoredShop: Party, inter: Party;
let caDer: Uint8Array;
const CA_NAME = "CN=Access CA (test), C=TR";
beforeAll(async () => {
  registrar = await party("CN=Registrar (test)");
  shop = await party("CN=shop.example, O=Shop, 2.5.4.97=VATTR-1234567890", "shop.example");
  inter = await party("CN=inter.example, O=Inter, 2.5.4.97=VATTR-5555555555", "inter.example");
  const caKeys = (await crypto.subtle.generateKey(ALG, true, ["sign", "verify"])) as CryptoKeyPair;
  const caCert = await X509CertificateGenerator.createSelfSigned({
    serialNumber: "0a",
    name: CA_NAME,
    notBefore: new Date(0),
    notAfter: new Date("2099-01-01"),
    signingAlgorithm: ALG,
    keys: caKeys,
    extensions: [
      new BasicConstraintsExtension(true, undefined, true),
      new KeyUsagesExtension(KeyUsageFlags.keyCertSign, true),
    ],
  });
  caDer = new Uint8Array(caCert.rawData);
  anchoredShop = await party("CN=shop.example, O=Shop, 2.5.4.97=VATTR-1234567890", "shop.example", {
    keys: caKeys,
    name: CA_NAME,
  });
});

const wrprc = (payload: Record<string, unknown>) =>
  new SignJWT(payload as never)
    .setProtectedHeader({ alg: "ES256", typ: "rc-wrp+jwt", x5c: [registrar.b64], iat: nowSec } as never)
    .sign(registrar.key);
const payload = (o: Record<string, unknown> = {}) => ({
  name: "Shop",
  sub: "VATTR-1234567890",
  country: "TR",
  credentials: [{ format: "dc+sd-jwt", meta: { vct_values: [VCT] }, claim: [{ path: ["is_enrolled"] }] }],
  iat: nowSec - 10,
  exp: nowSec + 86400,
  intended_use_id: "s", // `rec()` kaydındaki kullanımın kimliği (ADR-0110: sertifika kayıttaki bir kullanıma aittir)
  ...o,
});

async function request(
  signer: Party,
  o: { verifierInfo?: unknown[]; nonce?: string; onBehalfOf?: string; host?: string } = {},
): Promise<VpRequest> {
  const enc = await generateKeyPair("ECDH-ES", { crv: "P-256", extractable: true });
  const jwk = { ...(await exportJWK(enc.publicKey)), use: "enc" } as JWK;
  const jwt = await new SignJWT({
    client_id: signer.clientId,
    response_type: "vp_token",
    response_mode: "direct_post.jwt",
    response_uri: `https://${o.host ?? "shop.example"}/vp/response`,
    nonce: o.nonce ?? "n".repeat(24),
    dcql_query: { credentials: [{ id: "student", format: "dc+sd-jwt", meta: { vct_values: [VCT] } }] },
    client_metadata: { jwks: { keys: [jwk] } },
    exp: Math.floor(Date.now() / 1000) + 300,
    ...(o.verifierInfo ? { verifier_info: o.verifierInfo } : {}),
    ...(o.onBehalfOf ? { tamga_on_behalf_of: o.onBehalfOf } : {}),
  })
    .setProtectedHeader({ alg: "ES256", typ: "oauth-authz-req+jwt", x5c: [signer.b64] })
    .sign(signer.key);
  return verifyRequestObject(jwt);
}
const match: Match = {
  queryId: "student",
  credential: { vct: VCT } as StoredCredential,
  requested: ["is_enrolled"],
};
const rec = (p: Party, o: Partial<RpRecord> = {}): RpRecord => ({
  client_id: p.clientId,
  dns_name: "shop.example",
  legal_name: "Shop A.Ş.",
  status: "ACTIVE",
  access_cert_fingerprint_sha256: p.fp,
  scopes: [
    {
      scope_id: "s",
      purpose: "p",
      vct: VCT,
      claims: ["is_enrolled"],
      valid_from: "2026-01-01T00:00:00Z",
      valid_until: null,
    },
  ],
  ...o,
});
const now = () => epochMillis(NOW);
const regOf = (
  req: VpRequest,
  trust: Parameters<typeof checkRegistrationCerts>[5],
  onBehalf?: RpRecord | null,
  /** ADR-0110: isteği imzalayanın imzalı listedeki kaydı (kayıtsızsa `null`) */
  signer?: RpRecord | null,
) => checkRegistrationCerts(req, [registrar.fp], match, now(), undefined, trust, onBehalf, signer);

describe("ADR-0100 UR1: onay, bu isteğe ait geçerli kayıt sertifikası denetimine bağlı", () => {
  it("denetim sonucu verilmezse onay yok (unutmak red demektir — ADR-0056 MR1)", async () => {
    const req = await request(shop, { verifierInfo: [{ format: "registration_cert", data: await wrprc(payload()) }] });
    const r = checkRp(rec(shop), req, match, now());
    expect(r.approval).toBeUndefined();
    expect(r.registrationReason).toBe("registration_not_checked");
    // kişiye gösterilecek bilgiler yine hesaplanır (ad, kapsam, fazla istek)
    expect(r).toMatchObject({ registered: true, active: true, legalName: "Shop A.Ş.", overAsk: [] });
  });

  it("sertifikasız istek: denetim sonucu `registration_missing` → onay yok", async () => {
    const req = await request(shop);
    const reg = regOf(req, { registeredFingerprints: [shop.fp] });
    expect(reg.valid).toBe(false);
    const r = checkRp(rec(shop), req, match, now(), undefined, reg);
    expect(r.approval).toBeUndefined();
    expect(r.registrationReason).toBe("registration_missing");
  });

  it("geçersiz sertifika (süresi dolmuş) → onay yok, neden döner", async () => {
    const req = await request(shop, {
      verifierInfo: [{ format: "registration_cert", data: await wrprc(payload({ exp: nowSec - 1 })) }],
    });
    const r = checkRp(rec(shop), req, match, now(), undefined, regOf(req, { registeredFingerprints: [shop.fp] }));
    expect(r.approval).toBeUndefined();
    expect(r.registrationReason).toBe("registration certificate expired");
  });

  it('bağı doğrulanmamış sonuç (`signerTrust: "none"`) onay açmaz', async () => {
    const req = await request(shop, { verifierInfo: [{ format: "registration_cert", data: await wrprc(payload()) }] });
    const reg = regOf(req, "none");
    expect(reg.valid).toBe(true);
    const r = checkRp(rec(shop), req, match, now(), undefined, reg);
    expect(r.approval).toBeUndefined();
    expect(r.registrationReason).toBe("registration_binding_unverified");
  });

  it("elle kurulmuş sonuç ya da başka isteğin sonucu onay açmaz", async () => {
    const info = [{ format: "registration_cert", data: await wrprc(payload()) }];
    const a = await request(shop, { verifierInfo: info });
    const b = await request(shop, { verifierInfo: info, nonce: "m".repeat(24) });
    const forged = { present: true, valid: true, signerTrusted: true, allowedClaims: ["is_enrolled"] };
    expect(checkRp(rec(shop), a, match, now(), undefined, forged).approval).toBeUndefined();
    expect(checkRp(rec(shop), a, match, now(), undefined, forged).registrationReason).toBe(
      "registration_not_for_this_request",
    );
    const regB = regOf(b, { registeredFingerprints: [shop.fp] });
    expect(regB.valid && regB.signerTrusted).toBe(true);
    expect(checkRp(rec(shop), a, match, now(), undefined, regB).approval).toBeUndefined();
  });

  it("geçerli ve bağlanmış sonuç → onay (kayıtlı ACTIVE doğrulayıcı)", async () => {
    const req = await request(shop, { verifierInfo: [{ format: "registration_cert", data: await wrprc(payload()) }] });
    const r = checkRp(rec(shop), req, match, now(), undefined, regOf(req, { registeredFingerprints: [shop.fp] }));
    expect(r.approval).toBeTruthy();
    expect(r.registrationReason).toBeUndefined();
  });

  it("Ek C: sertifikasız (`euWrprc` yok) istek onay almaz", async () => {
    const base = await request(shop);
    const annex = { ...base, annexC: { registrationCwt: undefined } } as unknown as VpRequest;
    const reg = regOf(annex, { registeredFingerprints: [shop.fp] });
    expect(reg).toMatchObject({ valid: false, reason: "registration_missing" });
    const r = checkRp(rec(shop), annex, match, now(), undefined, reg);
    expect(r.approval).toBeUndefined();
    expect(r.registrationReason).toBe("registration_missing");
  });
});

describe('ADR-0100 UR2: denetimi atlamak yalnız açık "none" ile', () => {
  it('"none" → onay verilir, sonuç atlandığını söyler', async () => {
    const req = await request(shop);
    const r = checkRp(rec(shop), req, match, now(), undefined, "none");
    expect(r.approval).toBeTruthy();
    expect(r.registrationSkipped).toBe(true);
  });
});

describe("ADR-0100 UR3: listede kaydı olmayan ama geçerli kayıt sertifikalı istek kişiye sorulur", () => {
  it("kayıt yok, erişim sertifikası listedeki CA'ya bağlı, sertifika geçerli → onay, `registered: false` (kırmızı uyarı)", async () => {
    const req = await request(anchoredShop, {
      verifierInfo: [{ format: "registration_cert", data: await wrprc(payload()) }],
    });
    const reg = regOf(req, { trustAnchors: [caDer] });
    expect(reg).toMatchObject({ valid: true, signerTrusted: true });
    const r = checkRp(null, req, match, now(), undefined, reg);
    expect(r.registered).toBe(false);
    expect(r.approval).toBeTruthy();
  });
  it("kayıt yok ve sertifika yok → onay yok", async () => {
    const req = await request(anchoredShop);
    const r = checkRp(null, req, match, now(), undefined, regOf(req, { trustAnchors: [caDer] }));
    expect(r.approval).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------------------------------------- ADR-0104

const SITE_A = `x509_hash:${"A".repeat(43)}`;
const SITE_B = `x509_hash:${"B".repeat(43)}`;
const site = (clientId: string, dns: string, identifiers?: Array<{ scheme: string; value: string }>): RpRecord => ({
  ...rec(shop),
  client_id: clientId,
  dns_name: dns,
  legal_name: dns,
  access_cert_fingerprint_sha256: "cd".repeat(32),
  uses_intermediaries: ["inter.example"],
  scopes: rec(shop).scopes.map((s) => ({ ...s, via_intermediary: "inter.example" })),
  ...(identifiers ? { identifiers } : {}),
});
const siteA = () => site(SITE_A, "a.example", [{ scheme: "TR-VKN", value: "TR1111111111" }]);
const siteB = () => site(SITE_B, "b.example", [{ scheme: "TR-VKN", value: "TR2222222222" }]);
const interRec = () =>
  rec(inter, { dns_name: "inter.example", legal_name: "Aracı", served_relying_parties: ["a.example", "b.example"] });
/** A'nın aracılı sertifikası: `sub` A'nın kimliği, `intermediary.sub` aracının */
const certOfA = () => wrprc(payload({ sub: "VATTR-1111111111", intermediary: { sub: "VATTR-5555555555" } }));
const INTER_TRUST = () => ({ registeredFingerprints: [inter.fp] });

describe("ADR-0104 IB1: aracılı sertifika yalnız adına istek yapılan doğrulayıcıya aitse", () => {
  it("A adına istek + A'nın sertifikası → geçerli, onay", async () => {
    const req = await request(inter, {
      host: "inter.example",
      onBehalfOf: SITE_A,
      verifierInfo: [{ format: "registration_cert", data: await certOfA() }],
    });
    const reg = regOf(req, INTER_TRUST(), siteA());
    expect(reg).toMatchObject({ valid: true, signerTrusted: true });
    const r = checkRp(interRec(), req, match, now(), siteA(), reg);
    expect(r.approval).toBeTruthy();
    expect(r.legalName).toBe("a.example");
  });

  it("B adına istek + A'nın sertifikası → sertifika bu isteğe ait değil, ret (onay yok)", async () => {
    const req = await request(inter, {
      host: "inter.example",
      onBehalfOf: SITE_B,
      verifierInfo: [{ format: "registration_cert", data: await certOfA() }],
    });
    const reg = regOf(req, INTER_TRUST(), siteB());
    expect(reg.valid).toBe(false);
    expect(reg.reason).toMatch(/relying party the request is made for/);
    expect(checkRp(interRec(), req, match, now(), siteB(), reg).approval).toBeUndefined();
  });

  it("aracılı istekte asıl doğrulayıcının kaydı verilmezse ya da başka isteğin kaydıysa geçersiz", async () => {
    const req = await request(inter, {
      host: "inter.example",
      onBehalfOf: SITE_A,
      verifierInfo: [{ format: "registration_cert", data: await certOfA() }],
    });
    expect(regOf(req, INTER_TRUST()).valid).toBe(false);
    expect(regOf(req, INTER_TRUST(), { ...siteA(), client_id: SITE_B, dns_name: "b.example" }).valid).toBe(false);
  });

  it("aracının kendi adına açtığı (kimse adına olmayan) istekte aracılı sertifika sayılmaz", async () => {
    const req = await request(inter, {
      host: "inter.example",
      verifierInfo: [{ format: "registration_cert", data: await certOfA() }],
    });
    expect(regOf(req, INTER_TRUST()).valid).toBe(false);
  });

  it("paylaşım kuralı aynı sonucu kullanır: B adına istekte A'nın izni geçmez", async () => {
    const req = await request(inter, {
      host: "inter.example",
      onBehalfOf: SITE_B,
      verifierInfo: [{ format: "registration_cert", data: await certOfA() }],
    });
    expect(relevantRegistrationCerts(req, [registrar.fp], match, now(), undefined, "none", siteB()).valid).toBe(false);
    expect(disclosurePolicyContext(req, [registrar.fp], match, now(), [], [inter.fp], siteB())).toBeNull();
    // kural yalnız A'ya izin veriyor: B adına istekte "izinli" görünmez
    const policy = {
      policy: {
        type: "authorized_relying_parties" as const,
        id: "p",
        relying_parties: [{ rp_id: "VATTR-1111111111" }],
      },
      digest: "sha256:x",
    };
    const m = { ...match, credential: { ...match.credential, disclosurePolicy: policy } };
    const onB = checkDisclosurePolicy(req, [registrar.fp], m as never, now(), [], [inter.fp], siteB());
    expect(onB.outcome).not.toBe("passed");
    // A adına istekte aynı sertifika izinli
    const reqA = await request(inter, {
      host: "inter.example",
      onBehalfOf: SITE_A,
      verifierInfo: [{ format: "registration_cert", data: await certOfA() }],
    });
    expect(checkDisclosurePolicy(reqA, [registrar.fp], m as never, now(), [], [inter.fp], siteA()).outcome).toBe(
      "passed",
    );
  });
});

describe("ADR-0104 IB2: kimlik numarası olmayan doğrulayıcı adına aracılı istekte sertifika geçersiz", () => {
  it("asıl doğrulayıcının kaydında `identifiers` yok → geçersiz", async () => {
    const req = await request(inter, {
      host: "inter.example",
      onBehalfOf: SITE_A,
      verifierInfo: [{ format: "registration_cert", data: await certOfA() }],
    });
    const { identifiers: _drop, ...noIds } = siteA();
    expect(regOf(req, INTER_TRUST(), noIds as RpRecord).valid).toBe(false);
  });
});

// ---------------------------------------------------------------------------------------------------------- ADR-0110

describe("ADR-0110 IU5 (K5): aracılı istekte yalnız aracılı kayıt sertifikası sayılır", () => {
  // aracı ile asıl doğrulayıcı AYNI kurum kimlik numarasını taşıyor (aynı tüzel kişinin iki alan adı): aracısız sertifikanın
  // `sub`'ı imzalayanın erişim sertifikasındaki numarayla eşleşir — dolaylı koruma (sub ≠ imzalayan) burada çalışmaz
  const SAME = [{ scheme: "TR-VKN", value: "TR5555555555" }];
  const siteSame = () => site(SITE_A, "a.example", SAME);
  const directCert = () => wrprc(payload({ sub: "VATTR-5555555555" }));
  const viaCert = () => wrprc(payload({ sub: "VATTR-5555555555", intermediary: { sub: "VATTR-5555555555" } }));
  const req = async (data: string) =>
    request(inter, {
      host: "inter.example",
      onBehalfOf: SITE_A,
      verifierInfo: [{ format: "registration_cert", data }],
    });

  it("aracısız kullanımın sertifikası aracının imzaladığı istekte AÇIK kuralla reddedilir (onay yok)", async () => {
    const r = await req(await directCert());
    const reg = regOf(r, INTER_TRUST(), siteSame());
    expect(reg.valid).toBe(false);
    expect(reg.reason).toMatch(/direct use.*on behalf of/);
    expect(checkRp(interRec(), r, match, now(), siteSame(), reg).approval).toBeUndefined();
    expect(disclosurePolicyContext(r, [registrar.fp], match, now(), [], [inter.fp], siteSame())).toBeNull();
  });

  it("aynı kurumda aracılı sertifika aracılı istekte geçerli (kural yalnız yolu ayırır)", async () => {
    const r = await req(await viaCert());
    const reg = regOf(r, INTER_TRUST(), siteSame());
    expect(reg).toMatchObject({ valid: true, signerTrusted: true });
    expect(checkRp(interRec(), r, match, now(), siteSame(), reg).approval).toBeTruthy();
  });

  it("öteki yön değişmedi: kimse adına olmayan istekte aracılı sertifika sayılmaz", async () => {
    const r = await request(inter, {
      host: "inter.example",
      verifierInfo: [{ format: "registration_cert", data: await viaCert() }],
    });
    expect(regOf(r, INTER_TRUST()).reason).toMatch(/not made on behalf of/);
  });
});

describe("ADR-0110: kayıt sertifikası isteğin yolundaki bir kullanıma ait olmalı (sertifika–kullanım bağı)", () => {
  const SAME = [{ scheme: "TR-VKN", value: "TR5555555555" }];
  const use = (scope_id: string, via?: string) => ({
    ...rec(shop).scopes[0],
    scope_id,
    ...(via ? { via_intermediary: via } : {}),
  });
  /** kurum: aracıyla AYNI kurum numarası; bir aracısız, bir aracılı (inter.example) kullanımı var */
  const institution = (): RpRecord => ({
    ...site(SITE_A, "a.example", SAME),
    uses_intermediaries: ["inter.example"],
    scopes: [use("a-direct-1"), use("a-via-1", "inter.example")],
  });
  /** aracının kendi kaydı: kendi adına tek aracısız kullanım */
  const hub = (o: Partial<RpRecord> = {}) =>
    rec(inter, {
      dns_name: "inter.example",
      legal_name: "Aracı",
      served_relying_parties: ["a.example"],
      scopes: [use("hub-own-1")],
      ...o,
    });
  const cert = (intended_use_id: string | undefined, mediated = false) =>
    wrprc(
      payload({
        sub: "VATTR-5555555555",
        intended_use_id,
        ...(mediated ? { intermediary: { sub: "VATTR-5555555555" } } : {}),
      }),
    );
  const ask = async (data: string, onBehalfOf?: string) =>
    request(inter, {
      host: "inter.example",
      ...(onBehalfOf ? { onBehalfOf } : {}),
      verifierInfo: [{ format: "registration_cert", data }],
    });
  const NOT_ON_PATH = /not for a registered use on the path of this request/;

  it("(a) aracı `tamga_on_behalf_of` yazmadan kurumun aracısız sertifikasını ekler → sertifika geçersiz, onay yok", async () => {
    // kurum numarası aynı olduğundan sertifikanın `sub`'ı imzalayanın erişim sertifikasıyla eşleşir; ayıran kullanım kimliğidir
    const r = await ask(await cert("a-direct-1"));
    const reg = regOf(r, INTER_TRUST(), undefined, hub());
    expect(reg.valid).toBe(false);
    expect(reg.reason).toMatch(NOT_ON_PATH);
    expect(checkRp(hub(), r, match, now(), undefined, reg).approval).toBeUndefined();
  });

  it("imzalayanın kendi aracısız kullanımının sertifikası doğrudan istekte geçerli", async () => {
    const r = await ask(await cert("hub-own-1"));
    const reg = regOf(r, INTER_TRUST(), undefined, hub());
    expect(reg).toMatchObject({ valid: true, signerTrusted: true });
    expect(checkRp(hub(), r, match, now(), undefined, reg).approval).toBeTruthy();
  });

  it("doğrudan istekte imzalayanın ARACILI kullanımının kimliği sayılmaz; kullanım kimliği taşımayan sertifika da", async () => {
    const own = hub({ uses_intermediaries: ["x.example"], scopes: [use("hub-via-1", "x.example")] });
    expect(regOf(await ask(await cert("hub-via-1")), INTER_TRUST(), undefined, own).reason).toMatch(NOT_ON_PATH);
    expect(regOf(await ask(await cert(undefined)), INTER_TRUST(), undefined, hub()).reason).toMatch(NOT_ON_PATH);
  });

  it("(b) aynı kurum numaralı iki aracı birbirinin sertifikasını kullanamaz: kullanım imzalayan aracıya bağlı olmalı", async () => {
    // sertifika kurumun inter.example üzerinden işleyen kullanımına ait; isteği aynı numarayı taşıyan BAŞKA aracı imzalıyor
    const data = await cert("a-via-1", true);
    const other = hub({ dns_name: "inter2.example" });
    const r = await ask(data, SITE_A);
    const bad = regOf(r, INTER_TRUST(), institution(), other);
    expect(bad.valid).toBe(false);
    expect(bad.reason).toMatch(NOT_ON_PATH);
    // doğru aracı: geçerli
    const ok = regOf(r, INTER_TRUST(), institution(), hub());
    expect(ok).toMatchObject({ valid: true, signerTrusted: true });
    expect(checkRp(hub(), r, match, now(), institution(), ok).approval).toBeTruthy();
  });

  it("aracılı istekte kurumun aracısız kullanımının kimliğini taşıyan (aracılı görünen) sertifika sayılmaz", async () => {
    const r = await ask(await cert("a-direct-1", true), SITE_A);
    expect(regOf(r, INTER_TRUST(), institution(), hub()).reason).toMatch(NOT_ON_PATH);
    // imzalayanın kaydı verilmese de asıl doğrulayıcının kaydı yeter: kimlik aracılı bir kullanıma ait olmalı
    expect(regOf(r, INTER_TRUST(), institution()).reason).toMatch(NOT_ON_PATH);
  });

  it("imzalayan listede kayıtlı değilse (kayıt yok) bağ aranmaz — ADR-0100 UR3 değişmedi", async () => {
    const r = await ask(await cert("anything-1"));
    expect(regOf(r, { trustAnchors: [] }, undefined, null).reason).not.toMatch(NOT_ON_PATH);
    const anchored = await request(anchoredShop, {
      verifierInfo: [{ format: "registration_cert", data: await wrprc(payload({ intended_use_id: "anything-1" })) }],
    });
    expect(regOf(anchored, { trustAnchors: [caDer] }, undefined, null)).toMatchObject({ valid: true });
  });
});
