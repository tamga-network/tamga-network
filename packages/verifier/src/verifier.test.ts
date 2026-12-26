/**
 * @tamga-network/verifier: politika → DCQL, AP6, kanonik hat T0 + A–E — dev PKI + trust-publisher dist (ListTrustSource) ile.
 * Belge @tamga-network/sd-jwt ile ihraç edilir, sunum @tamga-network/wallet-core ile (KB-JWT, saf TS), status token @tamga-network/sd-jwt ile.
 */
import { describe, it, expect, beforeAll } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { issueSdJwtVc, pemIssuerSigner } from "@tamga-network/sd-jwt";
import { signStatusListToken, StatusBitstring, MIN_CAPACITY, StatusValue } from "@tamga-network/sd-jwt";
import {
  loadTrustSourceFromDir,
  pemToDer,
  x509HashClientId,
  type ListTrustSource,
  type TrustSource,
} from "@tamga-network/trust";
import { SoftwareKeyProvider, MemoryKeyStore, presentSdJwt } from "@tamga-network/wallet-core";
import {
  verifyPresentation,
  isYes,
  dcqlFromPolicy,
  constraintOk,
  policyScopeViolations,
  registrationScopesFor,
  registrationPicksFor,
  MemoryStatusCache,
  createPresentationRequest,
  createRequestBranch,
  decryptResponse,
  pemRpSigner,
  vpFormatsFor,
  SDK_VERSION,
  type Policy,
} from "./index.js";
import { encryptJwe, utf8 } from "@tamga-network/wallet-core";
import { certFingerprintSha256Hex, epochMillis, epochSeconds } from "@tamga-network/core";

const ROOT = resolve(import.meta.dirname, "../../..");
const PKI = resolve(ROOT, "ops/pki");
const DIST = resolve(ROOT, "apps/trust-publisher/dist-test"); // test listesi (test/fixtures/registry; npm run setup)
/** heartbeat'siz test dist'i: geniş çapa tazelik sınırı açıkça (paket varsayılanı 2 saat — güvenlik incelemesi 2026-11-18) */
const DEV_DIST = { anchorMaxAgeMs: 365 * 86400_000 };
const ready = existsSync(resolve(PKI, "issuer-bilgi.pkcs8.pem")) && existsSync(resolve(DIST, "lotl.jws"));
const AUD = existsSync(resolve(PKI, "rp-verify.cert.pem"))
  ? x509HashClientId(pemToDer(readFileSync(resolve(PKI, "rp-verify.cert.pem"), "utf8")))
  : ""; // ADR-0034: x509_hash
const ISS = "https://issuer.tamga.network/example-university";
const VCT = "urn:tamga:edu:DiplomaCredential:1";
const policy: Policy = {
  policy_id: "t",
  purpose: { "tr-TR": "test" },
  credentials: [
    {
      id: "diploma",
      vct_values: [VCT],
      required_claims: ["is_graduate", "eqf_level", "qualification_title", "awarding_body_name"],
      constraints: { is_graduate: true, eqf_level: { min: 6 } },
    },
  ],
  trust: { min_issuer_assurance: "I2", allowed_categories: ["EDUCATION"], require_recognition: true, state_code: "TR" },
  freshness: { max_status_token_age_sec: 6 * 3600, max_trust_age_sec: 86400 },
};

describe("sdk_version", () => {
  it("SDK_VERSION = paketin package.json sürümü (sonuçtaki sdk_version yayınlanan sürümü söyler)", () => {
    const pkg = JSON.parse(readFileSync(resolve(import.meta.dirname, "../package.json"), "utf8"));
    expect(SDK_VERSION).toBe(`${pkg.name}@${pkg.version}`);
  });
});

describe("policy", () => {
  it("DCQL: kısıt eşitlik → values; aralık → yalnız path", () => {
    const q = dcqlFromPolicy(policy);
    expect(q.credentials[0].claims!.find((c) => c.path[0] === "is_graduate")?.values).toEqual([true]);
    expect(q.credentials[0].claims!.find((c) => c.path[0] === "eqf_level")?.values).toBeUndefined();
  });
  it("DCQL: alan istenmeyen belgede ve takma ad sorgusunda `claims` hiç yazılmaz (boş dizi yok)", () => {
    const q = dcqlFromPolicy({
      ...policy,
      credentials: [{ ...policy.credentials[0], required_claims: [], constraints: {} }],
      pseudonym: { mode: "single" },
    });
    expect(q.credentials).toHaveLength(2);
    for (const c of q.credentials) expect("claims" in c).toBe(false);
  });
});

describe.skipIf(!ready)("verifyPresentation (dev PKI + dist)", () => {
  let trust: ListTrustSource;
  let rootDer: Uint8Array[];
  const keys = new SoftwareKeyProvider(new MemoryKeyStore());
  const catalogue = JSON.parse(readFileSync(resolve(ROOT, "packages/schemas/dist/index.json"), "utf8")) as Array<{
    vct: string;
    content_hash: string;
  }>;
  const integ = catalogue.find((c) => c.vct === VCT)!.content_hash;
  const STATUS_URI = "https://status.tamga.network/abcdef0123456789";
  const claims = {
    family_name: "Yılmaz",
    given_name: "Ayşe",
    birth_date: "2001-05-05",
    awarding_body_name: { "tr-TR": "Örnek Üniversitesi" },
    awarding_body_id: "example-university",
    awarding_body_country: "TR",
    qualification_title: { "tr-TR": "Bilgisayar Mühendisliği Lisans" },
    eqf_level: 6,
    isced_f_code: "0613",
    awarding_date: "2025-06-30",
    grade: "3.4",
    is_graduate: true,
    graduated_before: 2026,
  };
  beforeAll(async () => {
    const r = await loadTrustSourceFromDir(DIST, DEV_DIST);
    trust = r.trust;
    rootDer = [pemToDer(r.rootCertPem!)];
  });

  async function issue(idx: number, now: number, noStatus = false) {
    const signer = await pemIssuerSigner(
      readFileSync(resolve(PKI, "issuer-bilgi.pkcs8.pem"), "utf8"),
      readFileSync(resolve(PKI, "issuer-bilgi.cert.pem"), "utf8"),
    );
    const ref = `k${idx}-${now}-${Math.random().toString(36).slice(2, 8)}`;
    const cnf = await keys.generate(ref);
    const r = await issueSdJwtVc({
      signer,
      iss: ISS,
      vct: VCT,
      vctIntegrity: integ,
      iat: now,
      cnfJwk: cnf as never,
      ...(noStatus ? {} : { status: { status_list: { idx, uri: STATUS_URI } } }),
      claims,
      sdPolicy: { grade: "always", thesis_title: "always" },
    });
    return { combined: r.combined, ref };
  }
  async function statusToken(
    now: number,
    revoked: number[] = [],
    key = "issuer-bilgi-status",
    ttlSec = 3600,
    expSec?: number,
  ) {
    const signer = await pemIssuerSigner(
      readFileSync(resolve(PKI, `${key}.pkcs8.pem`), "utf8"),
      readFileSync(resolve(PKI, `${key}.cert.pem`), "utf8"),
    );
    const bs = new StatusBitstring(MIN_CAPACITY);
    for (const i of revoked) bs.set(i, StatusValue.INVALID);
    return signStatusListToken({ signer, iss: ISS, uri: STATUS_URI, bitstring: bs, iat: now, ttlSec, expSec });
  }

  it("PV7 DC API: origin verilip aud verilmezse `origin:<köken>` türetilir; verilip farklıysa açık iletiyle A1 reddi", async () => {
    const now = Math.floor(Date.now() / 1000);
    const ORIGIN = "https://shop.example";
    const { combined, ref } = await issue(14, now);
    const cache = new MemoryStatusCache();
    cache.set(STATUS_URI, await statusToken(now), now);
    const pres = await presentSdJwt({
      combined,
      discloseClaims: ["is_graduate", "eqf_level", "qualification_title", "awarding_body_name"],
      keys,
      keyRef: ref,
      aud: `origin:${ORIGIN}`,
      nonce: "n-dc",
      iat: now,
    });
    const base = {
      rp: "none" as const,
      presentation: pres,
      nonce: "n-dc",
      policy,
      policyCredentialId: "diploma",
      trust,
      statusCache: cache,
      rootCertsDer: rootDer,
      now: epochSeconds(now),
    };
    // türetilen aud KB-JWT'ninkiyle aynı → kabul
    expect((await verifyPresentation({ ...base, origin: ORIGIN })).result.outcome).toBe("ACCEPTED");
    // açık ve doğru aud da kabul
    expect((await verifyPresentation({ ...base, origin: ORIGIN, aud: `origin:${ORIGIN}` })).result.outcome).toBe(
      "ACCEPTED",
    );
    // DC API yolunda client identifier verilirse A1 (A6'da anlamsız "aud uyuşmazlığı" yerine)
    const wrong = await verifyPresentation({ ...base, origin: ORIGIN, aud: AUD });
    expect(wrong.result.outcome).toBe("REJECTED");
    expect(wrong.result.failed_step).toBe("A1");
    expect(wrong.result.failed_reason).toMatch(/Digital Credentials API origin/);
    // cihazlar arası yolda (origin yok) aud zorunlu
    const none = await verifyPresentation({ ...base });
    expect(none.result.failed_step).toBe("A1");
    expect(none.result.failed_reason).toMatch(/aud required/);
  });
  it("ADR-0088 SI1: kurum şu an askıdaysa C1 RED, neden 'issuer suspended'; askı kalkınca aynı sunum kabul", async () => {
    const now = Math.floor(Date.now() / 1000);
    const { combined, ref } = await issue(15, now);
    const cache = new MemoryStatusCache();
    cache.set(STATUS_URI, await statusToken(now), now);
    const pres = await presentSdJwt({
      combined,
      discloseClaims: ["is_graduate", "eqf_level", "qualification_title", "awarding_body_name"],
      keys,
      keyRef: ref,
      aud: AUD,
      nonce: "n-susp",
      iat: now,
    });
    // askı TrustSource'un sorusudur (liste kuralı packages/trust testlerinde); burada doğrulayıcının sonucu ve nedeni
    const suspended = Object.assign(Object.create(trust) as TrustSource, {
      isCredentialAcceptable: () => "NO" as const,
      isIssuerSuspended: () => "YES" as const,
    });
    const base = {
      rp: "none" as const,
      presentation: pres,
      aud: AUD,
      nonce: "n-susp",
      policy,
      policyCredentialId: "diploma",
      statusCache: cache,
      rootCertsDer: rootDer,
      now: epochSeconds(now),
    };
    const r = (await verifyPresentation({ ...base, trust: suspended })).result;
    expect(r).toMatchObject({ outcome: "REJECTED", failed_step: "C1", failed_reason: "issuer suspended" });
    const other = Object.assign(Object.create(trust) as TrustSource, { isCredentialAcceptable: () => "NO" as const });
    expect((await verifyPresentation({ ...base, trust: other })).result.failed_reason).toBe(
      "issuer not acceptable at iat",
    );
    expect((await verifyPresentation({ ...base, trust })).result.outcome).toBe("ACCEPTED");
  });
  it("ADR-0093 UL1/UL2: kurum kimliği güven kaynağından; iki ülkede → A3b RED; kullanılamayan ülke → DOĞRULANAMADI", async () => {
    const now = Math.floor(Date.now() / 1000);
    const { combined, ref } = await issue(16, now);
    const cache = new MemoryStatusCache();
    cache.set(STATUS_URI, await statusToken(now), now);
    const pres = await presentSdJwt({
      combined,
      discloseClaims: ["is_graduate", "eqf_level", "qualification_title", "awarding_body_name"],
      keys,
      keyRef: ref,
      aud: AUD,
      nonce: "n-ul",
      iat: now,
    });
    const base = {
      rp: "none" as const,
      presentation: pres,
      aud: AUD,
      nonce: "n-ul",
      policy,
      policyCredentialId: "diploma",
      statusCache: cache,
      rootCertsDer: rootDer,
      now: epochSeconds(now),
    };
    const leafFp = certFingerprintSha256Hex(pemToDer(readFileSync(resolve(PKI, "issuer-bilgi.cert.pem"), "utf8")));
    // gerçek kaynak: kurum TR listesinde bulunur, sonuçtaki ülke kurumun ülkesi
    const found = trust.resolveIssuerId(leafFp);
    expect(found).toMatchObject({ kind: "found", stateCode: "TR" });
    const ok = (await verifyPresentation({ ...base, trust })).result;
    expect(ok.outcome).toBe("ACCEPTED");
    expect(ok.issuer?.state_code).toBe("TR");
    // aynı sertifika iki ülkenin listesinde → A3b RED (güven sorgusuna girmez)
    const twice = Object.assign(Object.create(trust) as TrustSource, {
      resolveIssuerId: () => ({ kind: "ambiguous" as const, stateCodes: ["AZ", "TR"] }),
    });
    expect((await verifyPresentation({ ...base, trust: twice })).result).toMatchObject({
      outcome: "REJECTED",
      failed_step: "A3b",
    });
    // hiçbir yüklü listede yok ama KZ listesi kullanılamıyor → hüküm yok (RED değil)
    const kzDown = Object.assign(Object.create(trust) as TrustSource, {
      resolveIssuerId: () => ({ kind: "none" as const, unavailableStates: ["KZ"] }),
    });
    expect((await verifyPresentation({ ...base, trust: kzDown })).result).toMatchObject({
      outcome: "INDETERMINATE",
      failed_step: "C1",
    });
    // zincir verilen köklerin hiçbirine bağlanmıyor: bir ülke listesi kullanılamıyorsa DOĞRULANAMADI, değilse RED
    const wrongRoot = [pemToDer(readFileSync(resolve(PKI, "issuer-bilgi-status.cert.pem"), "utf8"))];
    expect((await verifyPresentation({ ...base, trust, rootCertsDer: wrongRoot })).result).toMatchObject({
      outcome: "REJECTED",
      failed_step: "A3",
    });
    const anyDown = Object.assign(Object.create(trust) as TrustSource, { unavailableStates: () => ["KZ"] });
    expect((await verifyPresentation({ ...base, trust: anyDown, rootCertsDer: wrongRoot })).result).toMatchObject({
      outcome: "INDETERMINATE",
      failed_step: "A3",
    });
    // tür kullanılamayan bir ülke listesinin ulusal şeması → B2 DOĞRULANAMADI (RED değil); ülke listesi sorunu yoksa B2 RED
    const noSchema = Object.assign(Object.create(trust) as TrustSource, { schema: () => null });
    expect((await verifyPresentation({ ...base, trust: noSchema })).result).toMatchObject({
      outcome: "REJECTED",
      failed_step: "B2",
    });
    const schemaDown = Object.assign(Object.create(trust) as TrustSource, {
      schema: () => null,
      schemaUnavailable: () => true,
    });
    expect((await verifyPresentation({ ...base, trust: schemaDown })).result).toMatchObject({
      outcome: "INDETERMINATE",
      failed_step: "B2",
    });
  });
  it("D3: iptal listesini kurumun kayıtlı iptal anahtarı dışında bir anahtar imzalamışsa RED (S11)", async () => {
    const now = Math.floor(Date.now() / 1000);
    const { combined, ref } = await issue(12, now);
    const cache = new MemoryStatusCache();
    cache.set(STATUS_URI, await statusToken(now, [], "issuer-bilgi"), now); // credential anahtarı ≠ iptal anahtarı
    const pres = await presentSdJwt({
      combined,
      discloseClaims: ["is_graduate", "eqf_level", "qualification_title", "awarding_body_name"],
      keys,
      keyRef: ref,
      aud: AUD,
      nonce: "n-d3",
      iat: now,
    });
    const r = await verifyPresentation({
      rp: "none",
      presentation: pres,
      aud: AUD,
      nonce: "n-d3",
      policy,
      policyCredentialId: "diploma",
      trust,
      statusCache: cache,
      rootCertsDer: rootDer,
      now: epochSeconds(now),
    });
    expect(r.result.outcome).toBe("REJECTED");
    expect(r.result.failed_step).toBe("D3");
  });
  it("C13: Tamga türünde eski typ vc+sd-jwt RED (A2) — dış türlerde kabul edilir, Tamga belge verenlerinde değil", async () => {
    const now = Math.floor(Date.now() / 1000);
    const { combined, ref } = await issue(13, now);
    // aynı imzacıyla başlığı vc+sd-jwt olarak yeniden imzala (gövde ve disclosure'lar aynı)
    const signer = await pemIssuerSigner(
      readFileSync(resolve(PKI, "issuer-bilgi.pkcs8.pem"), "utf8"),
      readFileSync(resolve(PKI, "issuer-bilgi.cert.pem"), "utf8"),
    );
    const [jwt, ...rest] = combined.split("~");
    const header = JSON.parse(Buffer.from(jwt.split(".")[0], "base64url").toString("utf8"));
    const body = Buffer.from(jwt.split(".")[1], "base64url");
    const legacyJwt = await signer.sign({ ...header, typ: "vc+sd-jwt" }, new Uint8Array(body));
    const cache = new MemoryStatusCache();
    cache.set(STATUS_URI, await statusToken(now), now);
    const pres = await presentSdJwt({
      combined: [legacyJwt, ...rest].join("~"),
      discloseClaims: ["is_graduate", "eqf_level", "qualification_title", "awarding_body_name"],
      keys,
      keyRef: ref,
      aud: AUD,
      nonce: "n-c13",
      iat: now,
    });
    const r = await verifyPresentation({
      rp: "none",
      presentation: pres,
      aud: AUD,
      nonce: "n-c13",
      policy,
      policyCredentialId: "diploma",
      trust,
      statusCache: cache,
      rootCertsDer: rootDer,
      now: epochSeconds(now),
    });
    expect(r.result.outcome).toBe("REJECTED");
    expect(r.result.failed_step).toBe("A2");
    expect(r.result.failed_reason).toMatch(/Tamga credential types/);
  });
  it("ADR-0056: türü iptal listesi kullanan belgede iptal girişi yoksa D1 RED (iptal denetimi sessizce atlanmaz)", async () => {
    const now = Math.floor(Date.now() / 1000);
    const { combined, ref } = await issue(21, now, true);
    const pres = await presentSdJwt({
      combined,
      discloseClaims: ["is_graduate", "eqf_level", "qualification_title", "awarding_body_name"],
      keys,
      keyRef: ref,
      aud: AUD,
      nonce: "n-nostatus",
      iat: now,
    });
    const out = await verifyPresentation({
      presentation: pres,
      aud: AUD,
      nonce: "n-nostatus",
      policy,
      policyCredentialId: "diploma",
      trust,
      statusCache: new MemoryStatusCache(),
      rootCertsDer: rootDer,
      rp: trust.relyingParty(AUD),
      now: epochSeconds(now),
    });
    expect(out.result).toMatchObject({ outcome: "REJECTED", failed_step: "D1" });
    expect(out.result.failed_reason).toMatch(/no status entry/);
  });
  it("E3: kayıtsız RP (null) hiç alan açıklanmasa da RED (boş kapsam 'aşım yok' sayılmaz)", async () => {
    const now = Math.floor(Date.now() / 1000);
    const { combined, ref } = await issue(22, now);
    const cache = new MemoryStatusCache();
    cache.set(STATUS_URI, await statusToken(now), now);
    const pres = await presentSdJwt({
      combined,
      discloseClaims: [],
      keys,
      keyRef: ref,
      aud: AUD,
      nonce: "n-e3",
      iat: now,
    });
    const bare = { ...policy, credentials: [{ ...policy.credentials[0], required_claims: [], constraints: {} }] };
    const base = {
      presentation: pres,
      aud: AUD,
      nonce: "n-e3",
      policy: bare,
      policyCredentialId: "diploma",
      trust,
      statusCache: cache,
      rootCertsDer: rootDer,
      now: epochSeconds(now),
    };
    // kayıtlı RP ile aynı sunum kabul (adımlar geçiyor) — fark yalnız RP kaydı
    expect((await verifyPresentation({ ...base, rp: trust.relyingParty(AUD) })).result.outcome).toBe("ACCEPTED");
    const out = await verifyPresentation({ ...base, rp: null });
    expect(out.result).toMatchObject({ outcome: "REJECTED", failed_step: "E3" });
    expect(out.result.failed_reason).toMatch(/not registered/);
  });
  it("ACCEPTED: tüm adımlar; claim değerleri sonuç nesnesinde yok (AP3); idx yok (AP4)", async () => {
    const now = Math.floor(Date.now() / 1000);
    const { combined, ref } = await issue(11, now);
    const cache = new MemoryStatusCache();
    cache.set(STATUS_URI, await statusToken(now), now);
    const pres = await presentSdJwt({
      combined,
      discloseClaims: ["is_graduate", "eqf_level", "qualification_title", "awarding_body_name"],
      keys,
      keyRef: ref,
      aud: AUD,
      nonce: "n1",
      iat: now,
    });
    const audited: string[] = [];
    const input = {
      presentation: pres,
      aud: AUD,
      nonce: "n1",
      policy,
      policyCredentialId: "diploma",
      trust,
      statusCache: cache,
      rootCertsDer: rootDer,
      rp: trust.relyingParty(AUD),
      now: epochSeconds(now),
    };
    const out = await verifyPresentation({ ...input, audit: (e) => audited.push(e.outcome) });
    expect(out.result.outcome).toBe("ACCEPTED");
    expect(audited).toEqual(["ACCEPTED"]);
    // ADR-0056 K11: denetim kaydı yeri yoksa E4 yapılmış sayılmaz (atlandı)
    const noAudit = await verifyPresentation(input);
    expect(noAudit.result.outcome).toBe("ACCEPTED");
    expect(noAudit.result.checks_performed).not.toContain("E4");
    expect(noAudit.result.checks_skipped).toContain("E4");
    // ADR-0056: evet/hayır alanının güvenli okunuşu — yalnız kabulde ve tam `true`
    expect(isYes(out, "is_graduate")).toBe(true);
    expect(isYes(out, "eqf_level")).toBe(false); // 6, true değil
    expect(isYes(out, "grade")).toBe(false); // açıklanmadı
    expect(isYes({ ...out, result: { ...out.result, outcome: "REJECTED" } }, "is_graduate")).toBe(false);
    // ADR-0056 K4: rp verilmezse (JavaScript çağıran) E3'te ret; "none" ile E3 atlanır
    const noRp = await verifyPresentation({ ...input, rp: undefined as never });
    expect(noRp.result).toMatchObject({ outcome: "REJECTED", failed_step: "E3" });
    // SPEC-API-0001 E3: kayıtsız RP (null) ret — kapsamı boş diye "aşım yok" sayılmaz
    const unregistered = await verifyPresentation({ ...input, rp: null });
    expect(unregistered.result).toMatchObject({ outcome: "REJECTED", failed_step: "E3" });
    const optOut = await verifyPresentation({ ...input, rp: "none" });
    expect(optOut.result.outcome).toBe("ACCEPTED");
    expect(optOut.result.checks_skipped).toContain("E3");
    // güvenlik incelemesi 2026-12-02: askıdaki / iptal edilmiş kayıt kapsamı dursa da veri alamaz
    for (const status of ["SUSPENDED", "REVOKED", "RETIRED"] as const) {
      const inactive = await verifyPresentation({ ...input, rp: { ...trust.relyingParty(AUD)!, status } });
      expect(inactive.result, status).toMatchObject({ outcome: "REJECTED", failed_step: "E3" });
      expect(inactive.result.failed_reason, status).toMatch(/not active/);
    }
    expect(out.result.failed_step).toBeNull();
    expect(out.result.checks_performed).toEqual(
      expect.arrayContaining([
        "T0",
        "A3b",
        "A3d",
        "A6",
        "B4",
        "B6",
        "C1",
        "C2",
        "C3",
        "C4",
        "D3",
        "D4",
        "D6",
        "E1",
        "E2",
        "E3",
        "E4",
      ]),
    );
    expect(out.result.checks_skipped).toEqual(expect.arrayContaining(["A3c", "B5", "D5"]));
    expect(out.result.status.value).toBe("VALID");
    expect(out.result.issuer?.assurance).toBe("I2");
    expect(JSON.stringify(out.result)).not.toContain("Yılmaz");
    expect(JSON.stringify(out.result)).not.toMatch(/"idx"/);
    expect(out.claims?.eqf_level).toBe(6);
    expect(out.claims?.grade).toBeUndefined();
  });

  it("D6: 8 bitlik listede tanımsız değer (0x0B) → DOĞRULANAMADI (STATUS_VALUE_UNKNOWN), RED değil; 0x01 yine RED", async () => {
    const now = Math.floor(Date.now() / 1000);
    const { combined, ref } = await issue(13, now);
    const st = await pemIssuerSigner(
      readFileSync(resolve(PKI, "issuer-bilgi-status.pkcs8.pem"), "utf8"),
      readFileSync(resolve(PKI, "issuer-bilgi-status.cert.pem"), "utf8"),
    );
    // Tamga yayıncısı 8 bit üretmez (signStatusListToken reddeder); dış bir listeyi elle kurarız — aynı imzacı, IETF biçimi
    const wide = async (value: number) => {
      const bs = new StatusBitstring(MIN_CAPACITY, undefined, 8);
      bs.set(13, value as StatusValue);
      const payload = {
        iss: ISS,
        sub: STATUS_URI,
        iat: now,
        exp: now + 7200,
        ttl: 3600,
        status_list: { bits: 8, lst: bs.encodeLst() },
      };
      return st.sign(
        { alg: "ES256", typ: "statuslist+jwt", x5c: st.x5c.map((d) => Buffer.from(d).toString("base64")) },
        new TextEncoder().encode(JSON.stringify(payload)),
      );
    };
    const pres = await presentSdJwt({
      combined,
      discloseClaims: ["is_graduate", "eqf_level", "qualification_title", "awarding_body_name"],
      keys,
      keyRef: ref,
      aud: AUD,
      nonce: "n-wide",
      iat: now,
    });
    const run = async (token: string) => {
      const cache = new MemoryStatusCache();
      cache.set(STATUS_URI, token, now);
      return verifyPresentation({
        presentation: pres,
        aud: AUD,
        nonce: "n-wide",
        policy,
        policyCredentialId: "diploma",
        trust,
        statusCache: cache,
        rootCertsDer: rootDer,
        rp: trust.relyingParty(AUD),
        now: epochSeconds(now),
      });
    };
    const unknown = await run(await wide(0x0b));
    expect(unknown.result.outcome).toBe("INDETERMINATE");
    expect(unknown.result.failed_step).toBe("D6");
    expect(unknown.result.indeterminate_reason).toBe("STATUS_VALUE_UNKNOWN");
    expect(unknown.result.status.value).toBe("UNKNOWN");
    expect(unknown.claims).toBeNull();
    const revoked = await run(await wide(0x01));
    expect(revoked.result.outcome).toBe("REJECTED");
    expect(revoked.result.failed_step).toBe("D6");
    const valid = await run(await wide(0x00));
    expect(valid.result.outcome, valid.result.failed_reason ?? "").toBe("ACCEPTED");
  });

  it("REJECTED: iptal edilmiş (D6); scope aşımı (E3); kısıt (E2); yanlış nonce (A6)", async () => {
    const now = Math.floor(Date.now() / 1000);
    const { combined, ref } = await issue(12, now);
    const rp = trust.relyingParty(AUD);
    const cacheRevoked = new MemoryStatusCache();
    cacheRevoked.set(STATUS_URI, await statusToken(now, [12]), now);
    const pres = await presentSdJwt({
      combined,
      discloseClaims: ["is_graduate", "eqf_level", "qualification_title", "awarding_body_name"],
      keys,
      keyRef: ref,
      aud: AUD,
      nonce: "n2",
      iat: now,
    });
    const r1 = await verifyPresentation({
      presentation: pres,
      aud: AUD,
      nonce: "n2",
      policy,
      policyCredentialId: "diploma",
      trust,
      statusCache: cacheRevoked,
      rootCertsDer: rootDer,
      rp,
      now: epochSeconds(now),
    });
    expect(r1.result.outcome).toBe("REJECTED");
    expect(r1.result.failed_step).toBe("D6");
    expect(r1.result.status.value).toBe("INVALID");
    expect(r1.claims).toBeNull();
    // kök sertifika yapılandırılmamışsa zincir sessizce atlanmaz: DOĞRULANAMADI (fail-closed)
    const r0 = await verifyPresentation({
      presentation: pres,
      aud: AUD,
      nonce: "n2",
      policy,
      policyCredentialId: "diploma",
      trust,
      statusCache: cacheRevoked,
      rootCertsDer: [],
      rp,
      now: epochSeconds(now),
    });
    expect(r0.result.outcome).toBe("INDETERMINATE");
    expect(r0.result.failed_step).toBe("A3");
    const cache = new MemoryStatusCache();
    cache.set(STATUS_URI, await statusToken(now), now);
    const over = await presentSdJwt({
      combined,
      discloseClaims: ["is_graduate", "eqf_level", "qualification_title", "awarding_body_name", "grade"],
      keys,
      keyRef: ref,
      aud: AUD,
      nonce: "n3",
      iat: now,
    });
    const r2 = await verifyPresentation({
      presentation: over,
      aud: AUD,
      nonce: "n3",
      policy,
      policyCredentialId: "diploma",
      trust,
      statusCache: cache,
      rootCertsDer: rootDer,
      rp,
      now: epochSeconds(now),
    });
    expect(r2.result.failed_step).toBe("E3");
    const strict = { ...policy, credentials: [{ ...policy.credentials[0], constraints: { eqf_level: { min: 7 } } }] };
    const r3 = await verifyPresentation({
      presentation: pres,
      aud: AUD,
      nonce: "n2",
      policy: strict,
      policyCredentialId: "diploma",
      trust,
      statusCache: cache,
      rootCertsDer: rootDer,
      rp,
      now: epochSeconds(now),
    });
    expect(r3.result.failed_step).toBe("E2");
    const r4 = await verifyPresentation({
      presentation: pres,
      aud: AUD,
      nonce: "WRONG",
      policy,
      policyCredentialId: "diploma",
      trust,
      statusCache: cache,
      rootCertsDer: rootDer,
      rp,
      now: epochSeconds(now),
    });
    expect(r4.result.failed_step).toBe("A6");
  });

  it("INDETERMINATE: status önbellekte yok (D2) ve bayat token (D4) — REJECTED değil (AP2)", async () => {
    const now = Math.floor(Date.now() / 1000);
    const { combined, ref } = await issue(13, now);
    const pres = await presentSdJwt({
      combined,
      discloseClaims: ["is_graduate", "eqf_level", "qualification_title", "awarding_body_name"],
      keys,
      keyRef: ref,
      aud: AUD,
      nonce: "n5",
      iat: now,
    });
    const r1 = await verifyPresentation({
      presentation: pres,
      aud: AUD,
      nonce: "n5",
      policy,
      policyCredentialId: "diploma",
      trust,
      statusCache: new MemoryStatusCache(),
      rootCertsDer: rootDer,
      rp: trust.relyingParty(AUD),
      now: epochSeconds(now),
    });
    expect(r1.result.outcome).toBe("INDETERMINATE");
    expect(r1.result.indeterminate_reason).toBe("STATUS_UNREACHABLE");
    expect(r1.result.failed_step).toBe("D2");
    const stale = new MemoryStatusCache();
    stale.set(STATUS_URI, await statusToken(now - 5000), now - 5000);
    const r2 = await verifyPresentation({
      presentation: pres,
      aud: AUD,
      nonce: "n5",
      policy: { ...policy, freshness: { max_status_token_age_sec: 60, max_trust_age_sec: 86400 } },
      policyCredentialId: "diploma",
      trust,
      statusCache: stale,
      rootCertsDer: rootDer,
      rp: trust.relyingParty(AUD),
      now: epochSeconds(now),
    });
    expect(r2.result.indeterminate_reason).toBe("STATUS_STALE");
    // exp aşımı (verifyStatusListToken "D4:" fırlatır) da INDETERMINATE/D4 olmalı — REJECTED/D3 değil
    const veryStale = new MemoryStatusCache();
    veryStale.set(STATUS_URI, await statusToken(now - 3600 * 3), now - 3600 * 3);
    const r3 = await verifyPresentation({
      presentation: pres,
      aud: AUD,
      nonce: "n5",
      policy,
      policyCredentialId: "diploma",
      trust,
      statusCache: veryStale,
      rootCertsDer: rootDer,
      rp: trust.relyingParty(AUD),
      now: epochSeconds(now),
    });
    expect(r3.result.outcome).toBe("INDETERMINATE");
    expect(r3.result.failed_step).toBe("D4");
    expect(r3.result.indeterminate_reason).toBe("STATUS_STALE");
  });

  it("0.3.1 kesinti tamponu: iat + 2 × ttl geçmiş, exp ve politika yaşı içinde token → ACCEPTED (SPEC-CRED-0003 §8.1)", async () => {
    const now = Math.floor(Date.now() / 1000);
    const { combined, ref } = await issue(15, now);
    const pres = await presentSdJwt({
      combined,
      discloseClaims: ["is_graduate", "eqf_level", "qualification_title", "awarding_body_name"],
      keys,
      keyRef: ref,
      aud: AUD,
      nonce: "n7",
      iat: now,
    });
    const c = new MemoryStatusCache();
    // yayın aralığı 2 dk, exp 6 sa; durum sunucusu 1 saattir kapalı (son token 1 sa önce çekildi, çapa da o sürümde)
    c.set(STATUS_URI, await statusToken(now - 3600, [], "issuer-bilgi-status", 120, 6 * 3600), now - 3600);
    const args = {
      presentation: pres,
      aud: AUD,
      nonce: "n7",
      policy,
      policyCredentialId: "diploma",
      trust,
      statusCache: c,
      rootCertsDer: rootDer,
      rp: trust.relyingParty(AUD),
      now: epochSeconds(now),
    };
    const r = await verifyPresentation(args);
    expect(r.result.outcome).toBe("ACCEPTED");
    expect(r.result.status?.value).toBe("VALID");
    // politika daha sıkıysa (azami yaş 30 dk) aynı token bayat → INDETERMINATE/D4
    const strict = await verifyPresentation({
      ...args,
      policy: { ...policy, freshness: { max_status_token_age_sec: 1800, max_trust_age_sec: 86400 } },
    });
    expect(strict.result.outcome).toBe("INDETERMINATE");
    expect(strict.result.failed_step).toBe("D4");
    // D5 korunur: sunucu ayakta, yeni sürüm çapalandı (ör. iptal) ama doğrulayıcı çekemedi → eski token kullanılmaz
    const newer: ListTrustSource = Object.create(trust);
    newer.statusAnchor = () =>
      ({
        content_hash: "0x" + "cd".repeat(32),
        published_at: new Date((now - 300) * 1000).toISOString(),
        version: 9,
        list_uri: STATUS_URI,
      }) as ReturnType<ListTrustSource["statusAnchor"]>;
    const unfetched = await verifyPresentation({ ...args, trust: newer });
    expect(unfetched.result.outcome).toBe("INDETERMINATE");
    expect(unfetched.result.failed_step).toBe("D5");
    expect(unfetched.result.indeterminate_reason).toBe("STATUS_STALE");
  });

  it("D5: çapadan eski token — önbellek çapadan önce/tolerans içinde çekildiyse INDETERMINATE, açıkça sonra çekildiyse REJECTED; bozuk tarih INDETERMINATE; kayma toleransı (K3)", async () => {
    const now = Math.floor(Date.now() / 1000);
    const { combined, ref } = await issue(14, now);
    const pres = await presentSdJwt({
      combined,
      discloseClaims: ["is_graduate", "eqf_level", "qualification_title", "awarding_body_name"],
      keys,
      keyRef: ref,
      aud: AUD,
      nonce: "n6",
      iat: now,
    });
    // yeni sürüm çapası 300 sn önce yayımlandı (varsayılan saat toleransı 120 sn)
    const anchoredAt = (published_at: string): ListTrustSource => {
      const t: ListTrustSource = Object.create(trust);
      t.statusAnchor = () =>
        ({ content_hash: "0x" + "ab".repeat(32), published_at, version: 7, list_uri: STATUS_URI }) as ReturnType<
          ListTrustSource["statusAnchor"]
        >;
      return t;
    };
    const ANCHOR = new Date((now - 300) * 1000).toISOString();
    const run = async (tokIat: number, fetchedAt: number, published = ANCHOR) => {
      const c = new MemoryStatusCache();
      c.set(STATUS_URI, await statusToken(tokIat), fetchedAt);
      return verifyPresentation({
        presentation: pres,
        aud: AUD,
        nonce: "n6",
        policy,
        policyCredentialId: "diploma",
        trust: anchoredAt(published),
        statusCache: c,
        rootCertsDer: rootDer,
        rp: trust.relyingParty(AUD),
        now: epochSeconds(now),
      });
    };
    // token çapadan çok eski (900 sn önce):
    const lag = await run(now - 900, now - 400); // önbellek çapadan önce → ön çekim gecikmesi
    expect(lag.result.outcome).toBe("INDETERMINATE");
    expect(lag.result.failed_step).toBe("D5");
    expect(lag.result.indeterminate_reason).toBe("STATUS_STALE");
    const skewWin = await run(now - 900, now - 250); // çapadan 50 sn sonra ama tolerans içinde → saat kayması olabilir
    expect(skewWin.result.outcome).toBe("INDETERMINATE");
    const rollback = await run(now - 900, now - 10); // çapadan açıkça sonra çekildi, yine eski → geri sarma
    expect(rollback.result.outcome).toBe("REJECTED");
    expect(rollback.result.failed_step).toBe("D5");
    // token çapadan yalnızca 60 sn eski → tolerans içinde (issuer saati geride olabilir) → RED değil
    const nearAnchor = await run(now - 360, now - 10);
    expect(nearAnchor.result.outcome).not.toBe("REJECTED");
    // Y2: aynı son yol parçası, başka listenin çapası (list_uri farklı) → bu listenin çapası sayılmaz, RED üretmez
    const other: ListTrustSource = Object.create(trust);
    other.statusAnchor = () =>
      ({
        content_hash: "0x" + "cd".repeat(32),
        published_at: ANCHOR,
        version: 9,
        list_uri: "https://status.baska-kurum.example/abcdef0123456789",
      }) as ReturnType<ListTrustSource["statusAnchor"]>;
    const c2 = new MemoryStatusCache();
    c2.set(STATUS_URI, await statusToken(now - 900), now - 10);
    const cross = await verifyPresentation({
      presentation: pres,
      aud: AUD,
      nonce: "n6",
      policy,
      policyCredentialId: "diploma",
      trust: other,
      statusCache: c2,
      rootCertsDer: rootDer,
      rp: trust.relyingParty(AUD),
      now: epochSeconds(now),
    });
    expect(cross.result.outcome).not.toBe("REJECTED");
    // bozuk çapa tarihi → kontrol atlanmaz, INDETERMINATE (fail-closed)
    const broken = await run(now - 900, now - 10, "bozuk-tarih");
    expect(broken.result.outcome).toBe("INDETERMINATE");
    expect(broken.result.failed_step).toBe("D5");
  });

  describe("ADR-0110 IU4/IU6: kapsam isteğin yoluna göre", () => {
    const HUB = "hub.example";
    const FOUR = ["is_graduate", "eqf_level", "qualification_title", "awarding_body_name"];
    const use = (scope_id: string, claims: string[], via?: string) => ({
      scope_id,
      purpose: scope_id,
      vct: VCT,
      claims,
      valid_from: "2026-01-01T00:00:00Z",
      valid_until: null,
      ...(via ? { via_intermediary: via } : {}),
    });
    /** dört alan yalnız aracılı kullanımda; aracısız kullanım yalnız mezuniyet bilgisini kapsar */
    const mixed = () => ({
      ...trust.relyingParty(AUD)!,
      uses_intermediaries: [HUB],
      scopes: [use("via-1", FOUR, HUB), use("direct-1", ["is_graduate"])],
    });
    const only = (claims: string[]): Policy => ({
      ...policy,
      credentials: [{ ...policy.credentials[0], required_claims: claims, constraints: {} }],
    });

    it("AP6 (policyScopeViolations): aracı verilmezse yalnız aracısız kullanımlar; verilirse yalnız o aracıya bağlı kullanımlar", () => {
      const rp = mixed();
      expect(policyScopeViolations(policy, rp)).toEqual([
        "diploma.eqf_level outside scope",
        "diploma.qualification_title outside scope",
        "diploma.awarding_body_name outside scope",
      ]);
      expect(policyScopeViolations(policy, rp, undefined, HUB)).toEqual([]);
      expect(policyScopeViolations(only(["is_graduate"]), rp)).toEqual([]);
      // başka bir aracı: bu doğrulayıcının ona bağlı kullanımı yok
      expect(policyScopeViolations(only(["is_graduate"]), rp, undefined, "other.example")).toEqual([
        "diploma.is_graduate outside scope",
      ]);
    });

    it("kayıt sertifikası seçimi (registrationScopesFor / registrationPicksFor): isteğin yolundaki kullanım", () => {
      const rp = mixed();
      expect(registrationScopesFor(policy, rp)).toEqual([]);
      expect(registrationScopesFor(policy, rp, undefined, HUB)).toEqual([{ queryId: "diploma", scopeId: "via-1" }]);
      expect(registrationScopesFor(only(["is_graduate"]), rp)).toEqual([{ queryId: "diploma", scopeId: "direct-1" }]);
      // aynı alanları iki yolda da kapsayan doğrulayıcıda aracılı istek aracılı kullanımın sertifikasını seçer (ilk eşleşeni değil)
      const both = { ...rp, scopes: [use("direct-1", FOUR), use("via-1", FOUR, HUB)] };
      expect(registrationScopesFor(policy, both, undefined, HUB)).toEqual([{ queryId: "diploma", scopeId: "via-1" }]);
      expect(registrationScopesFor(policy, both)).toEqual([{ queryId: "diploma", scopeId: "direct-1" }]);
      // belge istemeyen politika (yalnız takma ad): yalnız isteğin yolundaki kullanımların sertifikaları
      const bare = { ...policy, credentials: [] };
      const t = epochMillis(Date.now());
      expect(registrationPicksFor(bare, both, t).map((p) => p.scopeId)).toEqual(["direct-1"]);
      expect(registrationPicksFor(bare, both, t, HUB).map((p) => p.scopeId)).toEqual(["via-1"]);
    });

    it("E3: sunumu açan aracı bildirilmezse istek aracısız sayılır (IU6) — aracılı kullanımın alanları sayılmaz", async () => {
      const now = Math.floor(Date.now() / 1000);
      const { combined, ref } = await issue(27, now);
      const cache = new MemoryStatusCache();
      cache.set(STATUS_URI, await statusToken(now), now);
      const pres = await presentSdJwt({
        combined,
        discloseClaims: FOUR,
        keys,
        keyRef: ref,
        aud: AUD,
        nonce: "n-iu4",
        iat: now,
      });
      const base = {
        presentation: pres,
        aud: AUD,
        nonce: "n-iu4",
        policy,
        policyCredentialId: "diploma",
        trust,
        statusCache: cache,
        rootCertsDer: rootDer,
        rp: mixed(),
        now: epochSeconds(now),
      };
      const direct = await verifyPresentation(base);
      expect(direct.result).toMatchObject({ outcome: "REJECTED", failed_step: "E3" });
      expect(direct.result.failed_reason).toMatch(/^scope exceeded: .* \(AP6\)$/);
      for (const c of FOUR.slice(1)) expect(direct.result.failed_reason).toContain(c);
      expect(direct.result.failed_reason).not.toContain("is_graduate");
      expect((await verifyPresentation({ ...base, viaIntermediary: HUB })).result.outcome).toBe("ACCEPTED");
      const other = await verifyPresentation({ ...base, viaIntermediary: "other.example" });
      expect(other.result).toMatchObject({ outcome: "REJECTED", failed_step: "E3" });
    });

    it("E3: sunumun hedefi (`aud`, x509_hash) verilen kaydın sahibi değilse ve aracı bildirilmemişse ret — aracı yolu unutamaz", async () => {
      const now = Math.floor(Date.now() / 1000);
      const { combined, ref } = await issue(28, now);
      const cache = new MemoryStatusCache();
      cache.set(STATUS_URI, await statusToken(now), now);
      const pres = await presentSdJwt({
        combined,
        discloseClaims: ["is_graduate"],
        keys,
        keyRef: ref,
        aud: AUD,
        nonce: "n-aud",
        iat: now,
      });
      // asıl doğrulayıcının kaydı: aracısız kullanımı açıklanan alanı kapsıyor — yol unutulursa kapsam "tutar" görünürdü
      const principal = { ...mixed(), client_id: `x509_hash:${"P".repeat(43)}` };
      const base = {
        presentation: pres,
        aud: AUD, // sunumu açan (aracı) doğrulayıcının kimliği
        nonce: "n-aud",
        policy: only(["is_graduate"]),
        policyCredentialId: "diploma",
        trust,
        statusCache: cache,
        rootCertsDer: rootDer,
        now: epochSeconds(now),
      };
      const forgot = await verifyPresentation({ ...base, rp: principal });
      expect(forgot.result).toMatchObject({ outcome: "REJECTED", failed_step: "E3" });
      expect(forgot.result.failed_reason).toMatch(/audience is not the relying party given/);
      // aracı bildirilince: yalnız aracılı kullanım sayılır ve alanı kapsar
      expect((await verifyPresentation({ ...base, rp: principal, viaIntermediary: HUB })).result.outcome).toBe(
        "ACCEPTED",
      );
      // kendi kaydıyla (hedef = kayıt) aracısız doğrulama değişmedi
      expect((await verifyPresentation({ ...base, rp: { ...mixed(), client_id: AUD } })).result.outcome).toBe(
        "ACCEPTED",
      );
    });
  });

  it("AP6: politika RP scope'unu aşarsa reddedilir; istek nesnesi + JWE gidiş-dönüş", async () => {
    const rp = trust.relyingParty(AUD)!;
    expect(policyScopeViolations(policy, rp)).toEqual([]);
    expect(
      policyScopeViolations(
        { ...policy, credentials: [{ ...policy.credentials[0], required_claims: ["grade"] }] },
        rp,
      )[0],
    ).toContain("grade");
    const signer = await pemRpSigner(
      readFileSync(resolve(PKI, "rp-verify.pkcs8.pem"), "utf8"),
      readFileSync(resolve(PKI, "rp-verify.cert.pem"), "utf8"),
    );
    const content = { signer, dcql: dcqlFromPolicy(policy), responseUri: "https://verify.tamga.network/vp/response" };
    const pr = await createPresentationRequest({ ...content, requestUriBase: "https://verify.tamga.network/vp/req" });
    expect(pr.qrPayload.startsWith("openid4vp://?client_id=")).toBe(true);
    // ADR-0067: cihazlar arası istek nesnesi ve şifreleme anahtarı request_uri çekiminin dalında
    const br = await createRequestBranch({ ...content, presentationId: pr.presentationId, expiresAt: pr.expiresAt });
    const jwe = encryptJwe(
      utf8(JSON.stringify({ vp_token: { diploma: ["x~"] }, state: br.state })),
      br.encPublicJwk as never,
    );
    const dec = await decryptResponse(jwe, br.encPrivateKey);
    expect(dec.state).toBe(br.state);
    expect(dec.vp_token.diploma[0]).toBe("x~");
    // vp_token biçimi: her sorgu için boş olmayan dize dizisi; state/pass_key dize
    const bad = async (body: unknown) =>
      decryptResponse(encryptJwe(utf8(JSON.stringify(body)), br.encPublicJwk as never), br.encPrivateKey);
    await expect(bad({ vp_token: { diploma: "x~" } })).rejects.toThrow(/non-empty array/);
    await expect(bad({ vp_token: { diploma: [] } })).rejects.toThrow(/non-empty array/);
    await expect(bad({ vp_token: { diploma: [1] } })).rejects.toThrow(/non-empty array/);
    await expect(bad({ vp_token: ["x~"] })).rejects.toThrow(/vp_token missing/);
    await expect(bad({ vp_token: { diploma: ["x~"] }, state: 5 })).rejects.toThrow(/state/);
    // istek nesnesi yalnız DCQL'de geçen biçimleri ilan eder (OpenID4VP §5.1): bu politika yalnız dc+sd-jwt
    const reqPayload = JSON.parse(Buffer.from(br.requestJwt.split(".")[1], "base64url").toString("utf8"));
    expect(Object.keys(reqPayload.client_metadata.vp_formats_supported)).toEqual(["dc+sd-jwt"]);
    // mdoc / ZK sorgusu varsa yalnız onlar (ADR-0032); hiç sunum biçimi yoksa (yalnız takma ad) zorunlu alan dc+sd-jwt ile dolar
    expect(
      Object.keys(
        vpFormatsFor({
          credentials: [
            { id: "a", format: "mso_mdoc", meta: { doctype_value: "x" } },
            { id: "z", format: "mso_mdoc_zk", meta: { doctype_value: "x", zk_system_type: [] } },
          ],
        }),
      ),
    ).toEqual(["mso_mdoc", "mso_mdoc_zk"]);
    expect(
      Object.keys(vpFormatsFor({ credentials: [{ id: "p", format: "tamga-pseudonym", meta: { mode: "single" } }] })),
    ).toEqual(["dc+sd-jwt"]);
  });
  it("AP6 ile E3 aynı kapsam kuralı: atası kapsamdaysa iç içe alan kapsamda", () => {
    const rp = trust.relyingParty(AUD)!;
    const parent = rp.scopes.find((s) => s.vct === VCT)!.claims[0];
    const nested = { ...policy, credentials: [{ ...policy.credentials[0], required_claims: [`${parent}.sub`] }] };
    expect(policyScopeViolations(nested, rp)).toEqual([]);
    // güvenlik incelemesi 2026-12-02: kayıt sertifikası seçimi de aynı ata kuralıyla (yoksa geçerli politikada sertifika eklenmezdi)
    expect(registrationScopesFor(nested, rp).map((x) => x.queryId)).toEqual([policy.credentials[0].id]);
  });
  it("güvenlik incelemesi 2026-12-02: etkin olmayan RP kaydı — AP6 ihlal, kayıt sertifikası seçilmez", () => {
    const rp = trust.relyingParty(AUD)!;
    expect(registrationScopesFor(policy, rp)).not.toEqual([]);
    for (const status of ["SUSPENDED", "REVOKED"] as const) {
      expect(policyScopeViolations(policy, { ...rp, status }), status).toEqual([
        `relying party registration not active (${status})`,
      ]);
      expect(registrationScopesFor(policy, { ...rp, status }), status).toEqual([]);
    }
  });
  it("beklenmeyen istisna → INDETERMINATE (RED değil), E4 denetim kaydı yine düşer; ileti dışarı sızmaz", async () => {
    const audits: string[] = [];
    const base = {
      presentation: "x~",
      aud: AUD,
      nonce: "n",
      policyCredentialId: "diploma",
      statusCache: new MemoryStatusCache(),
      rootCertsDer: [new Uint8Array([1])],
      audit: (e: { outcome: string }) => audits.push(e.outcome),
    };
    // bozuk politika nesnesi (tazelik sınırları yok): T0 DOĞRULANAMADI (2026-10-19: istisna yerine açık neden)
    const out = await verifyPresentation({
      rp: "none",
      ...base,
      trust,
      policy: { ...policy, freshness: undefined as never },
    });
    expect(out.result.outcome).toBe("INDETERMINATE");
    expect(out.result.failed_step).toBe("T0");
    expect(out.result.failed_reason).toMatch(/policy freshness limits missing or invalid/);
    // güven kaynağının tazelik sorgusu istisna atarsa: T0 DOĞRULANAMADI; iletideki ayrıntı sonuca girmez
    const thrower = {
      ...trust,
      freshness: () => {
        throw new Error("gizli-12345");
      },
    } as unknown as typeof trust;
    const out2 = await verifyPresentation({ rp: "none", ...base, trust: thrower, policy });
    expect(out2.result.outcome).toBe("INDETERMINATE");
    expect(out2.result.failed_step).toBe("T0");
    expect(JSON.stringify(out2.result)).not.toContain("gizli-12345");
    expect(audits).toEqual(["INDETERMINATE", "INDETERMINATE"]);
  });

  it("C6-Ö5/Ö6 (güvenlik incelemesi 2026-11-18): bozuk aralık kısıtı ya da eksik require_recognition → T0 DOĞRULANAMADI, DCQL kurulmaz", async () => {
    const base = {
      presentation: "x~",
      aud: AUD,
      nonce: "n",
      policyCredentialId: "diploma",
      statusCache: new MemoryStatusCache(),
      rootCertsDer: [new Uint8Array([1])],
      rp: "none" as const,
      trust,
    };
    const unknownKey = {
      ...policy,
      credentials: [{ ...policy.credentials[0], constraints: { eqf_level: { minimum: 18 } } }],
    };
    const noRecognition = { ...policy, trust: { ...policy.trust, require_recognition: undefined as never } };
    for (const p of [unknownKey, noRecognition]) {
      const out = await verifyPresentation({ ...base, policy: p });
      expect(out.result.outcome).toBe("INDETERMINATE");
      expect(out.result.failed_step).toBe("T0");
      expect(out.result.failed_reason).toMatch(/trust block or constraints/);
    }
    expect(() => dcqlFromPolicy(unknownKey)).toThrow(/range constraint/);
    // güvenlik incelemesi 2026-12-02: istenmeyen alana konan kısıt E2'de hiç denetlenmezdi — T0 DOĞRULANAMADI, DCQL kurulmaz
    const unrequested = {
      ...policy,
      credentials: [
        {
          ...policy.credentials[0],
          required_claims: policy.credentials[0].required_claims.filter((c) => c !== "eqf_level"),
        },
      ],
    };
    const out3 = await verifyPresentation({ ...base, policy: unrequested });
    expect(out3.result).toMatchObject({ outcome: "INDETERMINATE", failed_step: "T0" });
    expect(() => dcqlFromPolicy(unrequested)).toThrow(
      /eqf_level: constraint on a claim that is not in required_claims/,
    );
    // kısıt denetimi kendi başına da kapalı başarısız: bilinmeyen anahtar, boş nesne, sayı olmayan sınır karşılanmaz
    expect(constraintOk(20, { minimum: 18 })).toBe(false);
    expect(constraintOk(20, {})).toBe(false);
    expect(constraintOk(20, { min: "18" })).toBe(false);
    expect(constraintOk(20, { min: 18 })).toBe(true);
    expect(constraintOk(true, true)).toBe(true);
  });

  it("ADR-0026 / RPRC_19: kullanım seçimi + verifier_info (tek registration_cert, credential_ids yok); başlıkta iat", async () => {
    const rp = trust.relyingParty(AUD)!;
    const picks = registrationScopesFor(policy, rp);
    expect(picks).toHaveLength(policy.credentials.length);
    expect(picks[0].queryId).toBe(policy.credentials[0].id);
    expect(
      registrationScopesFor({ ...policy, credentials: [{ ...policy.credentials[0], required_claims: ["grade"] }] }, rp),
    ).toEqual([]);
    const signer = await pemRpSigner(
      readFileSync(resolve(PKI, "rp-verify.pkcs8.pem"), "utf8"),
      readFileSync(resolve(PKI, "rp-verify.cert.pem"), "utf8"),
    );
    const content = {
      signer,
      dcql: dcqlFromPolicy(policy),
      responseUri: "https://verify.tamga.network/vp/response",
      registrationCert: "a.b.c",
    };
    const pr = await createPresentationRequest({ ...content, requestUriBase: "https://verify.tamga.network/vp/req" });
    const br = await createRequestBranch({ ...content, presentationId: pr.presentationId, expiresAt: pr.expiresAt });
    const payload = JSON.parse(Buffer.from(br.requestJwt.split(".")[1], "base64url").toString("utf8"));
    expect(payload.verifier_info).toEqual([{ format: "registration_cert", data: "a.b.c" }]);
    // REDIRECTS_RO-03: iat korumalı başlıkta da (gövdedekiyle aynı); RO-02: kökçe doğrudan verilen yaprakta x5c = [yaprak]
    const header = JSON.parse(Buffer.from(br.requestJwt.split(".")[0], "base64url").toString("utf8"));
    expect(typeof header.iat).toBe("number");
    expect(header.iat).toBe(payload.iat);
    expect(header.x5c).toHaveLength(1);
    expect(signer.chainDer).toBeUndefined();
  });
});
