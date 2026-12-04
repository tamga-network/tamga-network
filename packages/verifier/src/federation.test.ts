/**
 * ADR-0036 federasyon + AB PID uyum testleri: sentetik bir dış ETSI TS 119 602 (LoTE) listesi (deneme imzacısı), AB PID
 * kural kitabı biçiminde iç içe seçici açıklamalı bir SD-JWT VC (urn:eudi:pid:1; address{…}, nationalities[]) ve olumsuz
 * durumlar: kapsam dışı tür (FD2), imzacı uyuşmazlığı, bayat liste (UNKNOWN), tanınmayan ülke (C3), kurcalanmış iç içe disclosure,
 * dış cüzdan sağlayıcısı + kapsam anahtar deposu kuralı, JAdES kritik başlıkları (`crit: ["sigT"]` tanınır, bilinmeyen RED), dış
 * liste geri sarması (eski LoTESequenceNumber, depo yeniden kurulsa da).
 * Tamga listeleri dev PKI + trust-publisher dist'ten; dış liste test içinde üretilir (kişisel veri yok, anahtarlar atılır).
 */
import { describe, it, expect, beforeAll } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createHash, webcrypto } from "node:crypto";
import { deflateSync } from "node:zlib";
import { CompactSign, SignJWT, exportJWK } from "jose";
import {
  X509CertificateGenerator,
  BasicConstraintsExtension,
  cryptoProvider,
  type X509Certificate,
} from "@peculiar/x509";
import {
  applyExternalListsWith,
  ExternalListPointer,
  loadTrustSourceFromDir,
  pemToDer,
  resetDefaultListVersionMemory,
  type ListVersionMemory,
  verifyJws,
  x509HashClientId,
  type ListTrustSource,
  type TrustStore,
} from "@tamga-network/trust";
import { SoftwareKeyProvider, MemoryKeyStore, presentSdJwt } from "@tamga-network/wallet-core";
import { verifyWalletAttestation } from "@tamga-network/trust";
import { verifyPresentation, MemoryStatusCache, dcqlFromPolicy, type Policy } from "./index.js";
import { epochSeconds } from "@tamga-network/core";

cryptoProvider.set(webcrypto as unknown as Crypto);
const ROOT = resolve(import.meta.dirname, "../../..");
const PKI = resolve(ROOT, "ops/pki");
const DIST = resolve(ROOT, "apps/trust-publisher/dist-test"); // test listesi (test/fixtures/registry; npm run setup)
/** heartbeat'siz test dist'i: geniş çapa tazelik sınırı açıkça (paket varsayılanı 2 saat — güvenlik incelemesi 2026-11-18) */
const DEV_DIST = { anchorMaxAgeMs: 365 * 86400_000 };
const ready = existsSync(resolve(PKI, "rp-verify.cert.pem")) && existsSync(resolve(DIST, "lotl.jws"));
const AUD = ready ? x509HashClientId(pemToDer(readFileSync(resolve(PKI, "rp-verify.cert.pem"), "utf8"))) : "";
const PID_VCT = "urn:eudi:pid:1";
const ALG = { name: "ECDSA", namedCurve: "P-256", hash: "SHA-256" } as const;
const b64 = (u: Uint8Array) => Buffer.from(u).toString("base64");
const b64u = (u: Uint8Array | string) => Buffer.from(u).toString("base64url");
const fp = (der: Uint8Array) => createHash("sha256").update(der).digest("hex");

interface KeyCert {
  keys: CryptoKeyPair;
  cert: X509Certificate;
  der: Uint8Array;
}
const DAY = 86400_000;
async function selfSigned(cn: string, ca: boolean): Promise<KeyCert> {
  const keys = (await webcrypto.subtle.generateKey(ALG, true, ["sign", "verify"])) as CryptoKeyPair;
  const cert = await X509CertificateGenerator.createSelfSigned({
    serialNumber: "0" + Math.floor(Math.random() * 1e6).toString(16),
    name: `CN=${cn}`,
    notBefore: new Date(Date.now() - DAY),
    notAfter: new Date(Date.now() + 30 * DAY),
    keys,
    signingAlgorithm: ALG,
    extensions: [new BasicConstraintsExtension(ca, undefined, true)],
  });
  return { keys, cert, der: new Uint8Array(cert.rawData) };
}
async function issuedBy(cn: string, ca: KeyCert): Promise<KeyCert> {
  const keys = (await webcrypto.subtle.generateKey(ALG, true, ["sign", "verify"])) as CryptoKeyPair;
  const cert = await X509CertificateGenerator.create({
    serialNumber: "0" + Math.floor(Math.random() * 1e6).toString(16),
    subject: `CN=${cn}`,
    issuer: ca.cert.subject,
    notBefore: new Date(Date.now() - DAY),
    notAfter: new Date(Date.now() + 30 * DAY),
    publicKey: keys.publicKey,
    signingKey: ca.keys.privateKey,
    signingAlgorithm: ALG,
    extensions: [new BasicConstraintsExtension(false, undefined, true)],
  });
  return { keys, cert, der: new Uint8Array(cert.rawData) };
}

/** ETSI TS 119 602 Ek A.1 biçiminde en küçük LoTE (yalnız okuyucunun kullandığı alanlar + zorunlu başlık). */
function lote(opts: {
  territory: string;
  nextUpdate: Date;
  entities: Array<{ name: string; services: Array<{ type: string; certs: Uint8Array[]; supplyPoints?: string[] }> }>;
  version?: number;
  sequence?: number;
}) {
  const iso = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, "Z");
  return {
    LoTE: {
      ListAndSchemeInformation: {
        LoTEVersionIdentifier: opts.version ?? 1,
        LoTESequenceNumber: opts.sequence ?? 3,
        LoTEType: "http://uri.etsi.org/19602/LoTEType/test",
        SchemeOperatorName: [{ lang: "en", value: "Test scheme operator" }],
        SchemeTerritory: opts.territory,
        ListIssueDateTime: iso(new Date(Date.now() - 3600_000)),
        NextUpdate: iso(opts.nextUpdate),
      },
      TrustedEntitiesList: opts.entities.map((e) => ({
        TrustedEntityInformation: { TEName: [{ lang: "en", value: e.name }] },
        TrustedEntityServices: e.services.map((s) => ({
          ServiceInformation: {
            ServiceTypeIdentifier: s.type,
            ServiceName: [{ lang: "en", value: e.name }],
            ServiceDigitalIdentity: { X509Certificates: s.certs.map((d) => ({ val: b64(d) })) },
            ...(s.supplyPoints ? { ServiceSupplyPoints: s.supplyPoints.map((u) => ({ uriValue: u })) } : {}),
          },
        })),
      })),
    },
  };
}
/**
 * JAdES (ETSI TS 119 182-1) compact başlığı. `crit` `sigT` içeriyorsa eski biçim (V1.1.1: `sigT` korunan ve kritik — 2025-07-15
 * öncesi imzalar, doğrulayıcı yine tanır); içermiyorsa V1.2.1 §5.1.11 biçimi: imza zamanı `iat` (liste yayıncısının `jadesHeader`'ı).
 */
async function signLote(obj: unknown, signer: KeyCert, crit: string[] = ["sigT"]) {
  const extra = Object.fromEntries(crit.filter((k) => k !== "sigT").map((k) => [k, "x"]));
  const time = crit.includes("sigT")
    ? { sigT: new Date().toISOString().replace(/\.\d{3}Z$/, "Z") }
    : { iat: Math.floor(Date.now() / 1000) };
  return new CompactSign(new TextEncoder().encode(JSON.stringify(obj)))
    .setProtectedHeader({
      alg: "ES256",
      cty: "application/json",
      x5c: [b64(signer.der)],
      "x5t#S256": b64u(createHash("sha256").update(signer.der).digest()),
      ...time,
      ...(crit.length ? { crit } : {}),
      ...extra,
    })
    .sign(signer.keys.privateKey, { crit: Object.fromEntries(crit.map((k) => [k, true])) });
}

/** AB PID kural kitabı biçiminde (iç içe address, dizi nationalities) seçici açıklamalı SD-JWT VC — ihraç biçimi. */
async function issuePid(
  issuer: KeyCert,
  cnfJwk: Record<string, unknown>,
  now: number,
  tamper = false,
  status?: { uri: string; idx: number },
) {
  const disc = (arr: unknown[]) => {
    const d = b64u(JSON.stringify(arr));
    return { d, h: b64u(createHash("sha256").update(d, "ascii").digest()) };
  };
  const salt = () => b64u(webcrypto.getRandomValues(new Uint8Array(16)));
  const given = disc([salt(), "given_name", "Ayşe"]);
  const family = disc([salt(), "family_name", "Yılmaz"]);
  const birth = disc([salt(), "birthdate", "2001-05-05"]);
  const locality = disc([salt(), "locality", "İstanbul"]);
  const country = disc([salt(), "country", "TR"]);
  const nat = disc([salt(), "TR"]);
  const payload = {
    iss: "https://pid.example.test",
    vct: PID_VCT,
    iat: now - 60,
    exp: now + 30 * 86400,
    cnf: { jwk: cnfJwk },
    _sd_alg: "sha-256",
    _sd: [given.h, family.h, birth.h].sort(),
    address: { _sd: [locality.h, country.h].sort() },
    nationalities: [{ "...": nat.h }],
    ...(status ? { status: { status_list: status } } : {}),
  };
  const jwt = await new CompactSign(new TextEncoder().encode(JSON.stringify(payload)))
    .setProtectedHeader({ alg: "ES256", typ: "dc+sd-jwt", x5c: [b64(issuer.der)] })
    .sign(issuer.keys.privateKey);
  const extra = tamper ? [disc([salt(), "locality", "Ankara"]).d] : [];
  return [jwt, given.d, family.d, birth.d, locality.d, country.d, nat.d, ...extra, ""].join("~");
}

/** Status List Token (JWT; draft-ietf-oauth-status-list §5.1) — OpenID uyum aracı gibi: belge imzacısının anahtarı + x5c. */
async function statusListJwt(signer: KeyCert, uri: string, revokedIdx: number[]) {
  const bytes = new Uint8Array(16);
  for (const i of revokedIdx) bytes[i >> 3] |= 1 << (i & 7);
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    sub: uri,
    iat: now,
    exp: now + 86400,
    ttl: 300,
    status_list: { bits: 1, lst: b64u(deflateSync(bytes)) },
  };
  return new CompactSign(new TextEncoder().encode(JSON.stringify(payload)))
    .setProtectedHeader({ alg: "ES256", typ: "statuslist+jwt", x5c: [b64(signer.der)] })
    .sign(signer.keys.privateKey);
}

const policy: Policy = {
  policy_id: "pid-basic",
  purpose: { "en-GB": "Identify the person" },
  credentials: [
    {
      id: "pid",
      vct_values: [PID_VCT],
      required_claims: ["given_name", "address.locality", "nationalities"],
    },
  ],
  trust: { min_issuer_assurance: "I2", allowed_categories: ["IDENTITY"], require_recognition: true, state_code: "TR" },
  freshness: { max_status_token_age_sec: 6 * 3600, max_trust_age_sec: 86400 },
};

describe.skipIf(!ready)("ADR-0036 federasyon — dış LoTE listesi + AB PID", () => {
  let listSigner: KeyCert;
  let otherSigner: KeyCert;
  let pidCa: KeyCert;
  let pidIssuer: KeyCert;
  let walletProvider: KeyCert;
  let ownRoot: Uint8Array[];
  const keys = new SoftwareKeyProvider(new MemoryKeyStore());

  beforeAll(async () => {
    listSigner = await selfSigned("Test LoTE signer", false);
    otherSigner = await selfSigned("Somebody else", false);
    pidCa = await selfSigned("Test PID CA", true);
    pidIssuer = await issuedBy("Test PID signer", pidCa);
    walletProvider = await selfSigned("Test wallet provider", false);
    const r = await loadTrustSourceFromDir(DIST, DEV_DIST);
    ownRoot = [pemToDer(r.rootCertPem!)];
  });

  /** Tamga dist'ini yükler, LOTL'a test işaretçisini ekler, dış listeyi uygular (yalnız test: LOTL imzası değişmez). */
  async function federated(o: {
    scope?: Record<string, unknown>;
    nextUpdate?: Date;
    signer?: KeyCert;
    pinned?: KeyCert;
    version?: number;
    sequence?: number;
    crit?: string[];
    /** PID hizmetinin erişim noktaları (ServiceSupplyPoints) */
    supplyPoints?: string[];
    /** PID iptal hizmeti (…/PID/Revocation) sertifikaları — iptal listesi imzacısı (ADR-0036 K5 D) */
    revocationCerts?: Uint8Array[];
    /** dış liste sıra belleği (verilmezse süreç içi varsayılan) */
    memory?: ListVersionMemory | "none";
  }) {
    const { trust } = await loadTrustSourceFromDir(DIST, DEV_DIST);
    const store = (trust as unknown as { store: TrustStore }).store;
    const ptr = ExternalListPointer.parse({
      list_id: "test-pid",
      territory: "TR",
      format: "etsi-lote-json",
      list_url: "https://example.test/lote/pid.jws",
      signing_keys: [{ fingerprint_sha256: fp((o.pinned ?? listSigner).der), status: "ACTIVE" }],
      operator: { name: "Test scheme operator" },
      status: "ACTIVE",
      scope: o.scope ?? {
        entity_kinds: ["pid_provider", "wallet_provider"],
        vct: [PID_VCT],
        category: "IDENTITY",
        assurance: "I3",
        class: "PUB",
        recognized_by: ["TR"],
        min_key_storage: "secure_enclave",
      },
      approval: { approved_at: "2026-10-01T00:00:00Z", ref: "test" },
    });
    store.lotl = { ...store.lotl, external_lists: [ptr] };
    const jws = await signLote(
      lote({
        territory: "TR",
        nextUpdate: o.nextUpdate ?? new Date(Date.now() + 7 * DAY),
        version: o.version,
        sequence: o.sequence,
        entities: [
          {
            name: "Test PID Provider",
            services: [
              {
                type: "http://uri.etsi.org/19602/SvcType/PID/Issuance",
                certs: [pidCa.der],
                ...(o.supplyPoints ? { supplyPoints: o.supplyPoints } : {}),
              },
              ...(o.revocationCerts
                ? [
                    {
                      type: "http://uri.etsi.org/19602/SvcType/PID/Revocation",
                      certs: o.revocationCerts,
                      ...(o.supplyPoints ? { supplyPoints: o.supplyPoints } : {}),
                    },
                  ]
                : []),
            ],
          },
          {
            name: "Test Wallet Provider",
            services: [
              { type: "http://uri.etsi.org/19602/SvcType/WalletSolution/Issuance", certs: [walletProvider.der] },
            ],
          },
        ],
      }),
      o.signer ?? listSigner,
      o.crit,
    );
    const warnings = await applyExternalListsWith(store, { "test-pid": jws }, verifyJws, new Date(), o.memory);
    return { trust: trust as ListTrustSource, warnings };
  }

  async function presentPid(
    trust: ListTrustSource,
    tamper = false,
    o: {
      status?: { uri: string; idx: number };
      statusCache?: MemoryStatusCache;
      statusFetchOnDemand?: { timeoutMs?: number };
    } = {},
  ) {
    const now = Math.floor(Date.now() / 1000);
    const ref = `pid-${Math.random().toString(36).slice(2, 8)}`;
    const cnf = await keys.generate(ref);
    const combined = await issuePid(pidIssuer, cnf as unknown as Record<string, unknown>, now, tamper, o.status);
    const nonce = `n-${ref}`;
    const presentation = await presentSdJwt({
      combined,
      discloseClaims: ["given_name", "address.locality", "nationalities"],
      keys,
      keyRef: ref,
      aud: AUD,
      nonce,
    });
    return verifyPresentation({
      rp: "none",
      presentation,
      aud: AUD,
      nonce,
      policy,
      policyCredentialId: "pid",
      trust,
      statusCache: o.statusCache ?? new MemoryStatusCache(),
      rootCertsDer: [...ownRoot, ...(trust.externalAnchorCertsDer?.() ?? [])],
      ...(o.statusFetchOnDemand ? { statusFetchOnDemand: o.statusFetchOnDemand } : {}),
    });
  }

  /** Sahte önbellek: `want` ve `fetchNow` çağrılarını kaydeder; `fetchNow` verilen listeyi "çeker". */
  function recordingCache(serve?: Record<string, string>) {
    const c = new MemoryStatusCache();
    const calls = { want: [] as unknown[][], now: [] as unknown[][] };
    return Object.assign(c, {
      calls,
      want: (...a: unknown[]) => void calls.want.push(a),
      fetchNow: async (uri: string, ...rest: unknown[]) => {
        calls.now.push([uri, ...rest]);
        if (serve?.[uri]) c.set(uri, serve[uri]);
        return !!serve?.[uri];
      },
    });
  }

  it("dış PID'in iptal listesi: varsayılan ön çekim — ilk görüşte öğrenilir, bu doğrulama DOĞRULANAMADI (S12)", async () => {
    const SL = "https://status.pid.example/sl/1";
    const { trust } = await federated({ supplyPoints: [SL], revocationCerts: [pidIssuer.der] });
    const cache = recordingCache({ [SL]: await statusListJwt(pidIssuer, SL, []) });
    const { result } = await presentPid(trust, false, { status: { uri: SL, idx: 3 }, statusCache: cache });
    expect(result.outcome).toBe("INDETERMINATE");
    expect(cache.calls.now).toEqual([]);
    expect(cache.calls.want).toEqual([
      [SL, "status_list", expect.objectContaining({ issuer: `0x${fp(pidCa.der)}`, hosts: ["status.pid.example"] })],
    ]);
  });

  it("dış PID'in iptal listesi: açıkça etkinleştirilen doğrulama başına çekim (T1) — iptal hizmeti sertifikası imzalar; geçerli → ACCEPTED, iptal → RED", async () => {
    const SL = "https://status.pid.example/sl/2";
    const { trust } = await federated({ supplyPoints: [SL], revocationCerts: [pidIssuer.der] });
    const list = await statusListJwt(pidIssuer, SL, [5]);
    const ok = await presentPid(trust, false, {
      status: { uri: SL, idx: 4 },
      statusCache: recordingCache({ [SL]: list }),
      statusFetchOnDemand: { timeoutMs: 500 },
    });
    expect(ok.result.outcome, `${ok.result.failed_step} ${ok.result.failed_reason}`).toBe("ACCEPTED");
    expect(ok.result.status?.value).toBe("VALID");
    const revoked = await presentPid(trust, false, {
      status: { uri: SL, idx: 5 },
      statusCache: recordingCache({ [SL]: list }),
      statusFetchOnDemand: {},
    });
    expect(revoked.result.outcome).toBe("REJECTED");
    expect(revoked.result.failed_step).toBe("D6");
    // liste çekilemezse DOĞRULANAMADI
    const missing = await presentPid(trust, false, {
      status: { uri: SL, idx: 4 },
      statusCache: recordingCache(),
      statusFetchOnDemand: {},
    });
    expect(missing.result.outcome).toBe("INDETERMINATE");
  });

  it("güvenlik incelemesi 2026-12-02: doğrulama başına çekim kipinde önbellekteki liste de her doğrulamada yeniden çekilir (sonraki iptal görülür); çekim başarısızsa önbellekteki kopya", async () => {
    const SL = "https://status.pid.example/sl/4";
    const { trust } = await federated({ supplyPoints: [SL], revocationCerts: [pidIssuer.der] });
    const clean = await statusListJwt(pidIssuer, SL, []);
    // önbellekte iptalsiz eski liste; sunucuda artık 5 iptal
    const fresh = recordingCache({ [SL]: await statusListJwt(pidIssuer, SL, [5]) });
    fresh.set(SL, clean);
    const revoked = await presentPid(trust, false, {
      status: { uri: SL, idx: 5 },
      statusCache: fresh,
      statusFetchOnDemand: {},
    });
    expect(revoked.result).toMatchObject({ outcome: "REJECTED", failed_step: "D6" });
    expect(fresh.calls.now).toHaveLength(1);
    // sunucuya ulaşılamıyor: önbellekteki kopya kullanılır (azami yaş D4'te sınırlar)
    const down = recordingCache();
    down.set(SL, clean);
    const ok = await presentPid(trust, false, {
      status: { uri: SL, idx: 5 },
      statusCache: down,
      statusFetchOnDemand: {},
    });
    expect(ok.result.outcome, `${ok.result.failed_step} ${ok.result.failed_reason}`).toBe("ACCEPTED");
    expect(down.calls.now).toHaveLength(1);
    // kip kapalıyken önbellekteki liste yeniden çekilmez (S12)
    const prefetch = recordingCache({ [SL]: await statusListJwt(pidIssuer, SL, [5]) });
    prefetch.set(SL, clean);
    await presentPid(trust, false, { status: { uri: SL, idx: 5 }, statusCache: prefetch });
    expect(prefetch.calls.now).toEqual([]);
  });

  it("dış listede iptal hizmeti yoksa iptal listesi imzacısı çapanın kendisidir: yaprakla imzalı liste D3 RED", async () => {
    const SL = "https://status.pid.example/sl/3";
    const { trust } = await federated({ supplyPoints: [SL] });
    const { result } = await presentPid(trust, false, {
      status: { uri: SL, idx: 1 },
      statusCache: recordingCache({ [SL]: await statusListJwt(pidIssuer, SL, []) }),
      statusFetchOnDemand: {},
    });
    expect(result.outcome).toBe("REJECTED");
    expect(result.failed_step).toBe("D3");
  });

  it("dış PID sağlayıcısının iç içe alanlı AB PID'i: ACCEPTED; yalnız istenen alt alanlar açılır; kayıt dış liste kapsamından", async () => {
    const { trust, warnings } = await federated({});
    expect(warnings.filter((w) => !/outside scope/.test(w))).toEqual([]);
    const { result, claims } = await presentPid(trust);
    expect(result.outcome, `${result.failed_step} ${result.failed_reason}`).toBe("ACCEPTED");
    expect(result.schema?.status).toBe("EXTERNAL");
    expect(result.issuer?.category).toBe("IDENTITY");
    expect(result.issuer?.assurance).toBe("I3");
    expect(result.disclosed_claims).toEqual(
      expect.arrayContaining(["given_name", "address.locality", "nationalities[0]"]),
    );
    expect(result.disclosed_claims).not.toContain("address.country");
    expect(result.disclosed_claims).not.toContain("family_name");
    expect((claims as { address: Record<string, unknown> }).address).toEqual({ locality: "İstanbul" });
    expect((claims as { nationalities: string[] }).nationalities).toEqual(["TR"]);
  });

  it("DCQL: iç içe yol diziye çevrilir (address.locality → [address, locality])", () => {
    const q = dcqlFromPolicy(policy);
    expect(q.credentials[0].claims!.map((c) => c.path)).toEqual([
      ["given_name"],
      ["address", "locality"],
      ["nationalities"],
    ]);
  });

  it("FD2: tür dış listenin kapsamında değilse B2 RED", async () => {
    const { trust } = await federated({
      scope: { entity_kinds: ["pid_provider"], vct: ["urn:eudi:other:1"], category: "IDENTITY", assurance: "I3" },
    });
    const { result } = await presentPid(trust);
    expect(result.outcome).toBe("REJECTED");
    expect(result.failed_step).toBe("B2");
  });

  it("FD3: imzacı LOTL'da sabitlenen değilse liste yüklenmez → çapa tanınmaz; bu türe kefil liste kullanılamadığı için RED değil DOĞRULANAMADI (A3)", async () => {
    const { trust, warnings } = await federated({ signer: otherSigner });
    expect(warnings.some((w) => /not registered|not loaded/.test(w))).toBe(true);
    expect(trust.externalAnchorCertsDer?.()).toEqual([]);
    const { result, claims } = await presentPid(trust);
    expect(result).toMatchObject({
      outcome: "INDETERMINATE",
      failed_step: "A3",
      indeterminate_reason: "INDEXER_STALE",
    });
    expect(result.failed_reason).toMatch(/^external list \S+ stale or unavailable$/);
    expect(claims).toBeNull();
    // kullanılamayan liste bu türe kefil değilse (güven kaynağı null der) zincir hatası RED kalır
    const unrelated: typeof trust = Object.create(trust);
    unrelated.unavailableExternalListFor = () => null;
    expect((await presentPid(unrelated)).result).toMatchObject({ outcome: "REJECTED", failed_step: "A3" });
    // FD3, B2: zincir bir köke bağlandı ama tür katalogda yok ve çapa dış kurum olarak çözülemiyor — türe kefil liste
    // kullanılamıyorsa DOĞRULANAMADI, değilse RED
    const anchoredElsewhere: typeof trust = Object.create(trust);
    anchoredElsewhere.externalAnchorCertsDer = () => [pidCa.der];
    anchoredElsewhere.externalIssuerByAnchor = () => null;
    const b2 = (await presentPid(anchoredElsewhere)).result;
    expect(b2).toMatchObject({ outcome: "INDETERMINATE", failed_step: "B2", indeterminate_reason: "INDEXER_STALE" });
    anchoredElsewhere.unavailableExternalListFor = () => null;
    expect((await presentPid(anchoredElsewhere)).result).toMatchObject({ outcome: "REJECTED", failed_step: "B2" });
  });

  it("bayat dış liste (NextUpdate geçmiş): o listeye bağlı soru UNKNOWN → INDETERMINATE; Tamga listesi sağlıklı kalır", async () => {
    const { trust } = await federated({ nextUpdate: new Date(Date.now() - 60_000) });
    expect(trust.freshness().healthy).toBe(true);
    // bayat listenin çapası kök kümesine girmez; zincir için çapayı elle ekleyip kararın UNKNOWN olduğunu da gösteririz
    expect(trust.externalAnchorCertsDer?.()).toEqual([]);
    expect(trust.externalIssuerByAnchor?.(fp(pidCa.der), PID_VCT, Math.floor(Date.now() / 1000))?.tri).toBe("UNKNOWN");
    // FD3: çağıran çapayı eklemese de (olağan yol) sonuç RED değil DOĞRULANAMADI
    const { result } = await presentPid(trust);
    expect(result).toMatchObject({
      outcome: "INDETERMINATE",
      failed_step: "A3",
      indeterminate_reason: "INDEXER_STALE",
    });
  });

  it("C3: dış kurumu politikanın ülkesi tanımıyorsa RED", async () => {
    const { trust } = await federated({
      scope: {
        entity_kinds: ["pid_provider"],
        vct: [PID_VCT],
        category: "IDENTITY",
        assurance: "I3",
        recognized_by: ["KZ"],
      },
    });
    const { result } = await presentPid(trust);
    expect(result.outcome).toBe("REJECTED");
    expect(result.failed_step).toBe("C3");
  });

  it("bilinmeyen LoTE sürümü (CMP2) → liste yüklenmez", async () => {
    const { trust, warnings } = await federated({ version: 9 });
    expect(warnings.some((w) => /LoTEVersionIdentifier/.test(w))).toBe(true);
    expect(trust.externalAnchorCertsDer?.()).toEqual([]);
  });

  it("dış cüzdan sağlayıcısı: kapsamdaysa tanınır ve kanıtı kabul edilir; kapsamın anahtar deposu kuralı listede (KA'da uygulanır)", async () => {
    const { trust } = await federated({});
    const wpFp = fp(walletProvider.der);
    expect(trust.isWalletProviderKey(wpFp)).toBe("YES");
    // ADR-0036: kural credential ucundaki Anahtar Kanıtı denetiminde uygulanır (cüzdan kanıtı anahtar deposu beyanı taşımaz)
    expect(trust.walletProviderMinKeyStorage?.(wpFp)).toBe("secure_enclave");
    const holder = (await webcrypto.subtle.generateKey(ALG, true, ["sign", "verify"])) as CryptoKeyPair;
    const now = Math.floor(Date.now() / 1000);
    const wua = await new SignJWT({
      iss: "https://wallet.example.test",
      sub: "test-wallet",
      cnf: { jwk: await exportJWK(holder.publicKey) },
      wallet_name: "Test Wallet",
      wallet_version: "1.0",
      iat: now,
      exp: now + 600,
    })
      .setProtectedHeader({ alg: "ES256", typ: "oauth-client-attestation+jwt", x5c: [b64(walletProvider.der)] })
      .sign(walletProvider.keys.privateKey);
    const pop = await new SignJWT({ iss: "test-wallet", aud: "https://issuer.example.test", jti: "j1", iat: now })
      .setProtectedHeader({ alg: "ES256", typ: "oauth-client-attestation-pop+jwt" })
      .sign(holder.privateKey);
    const r = await verifyWalletAttestation({
      statusOf: "none",
      wua,
      pop,
      issuerUrl: "https://issuer.example.test",
      now: epochSeconds(now),
      isProviderKey: (f: string) => trust.isWalletProviderKey(f),
    });
    expect(r.ok).toBe(true);
    // kapsamda wallet_provider yoksa aynı sertifika tanınmaz (FD2)
    const { trust: t2 } = await federated({
      scope: { entity_kinds: ["pid_provider"], vct: [PID_VCT], category: "IDENTITY", assurance: "I3" },
    });
    expect(t2.isWalletProviderKey(wpFp)).toBe("NO");
  });

  it("JAdES: crit [sigT] tanınır ve liste yüklenir; bilinmeyen kritik başlık taşıyan dış liste yüklenmez (RFC 7515 §4.1.11)", async () => {
    const ok = await federated({});
    expect(ok.trust.externalAnchorCertsDer?.().length).toBe(1);
    // TS 119 182-1 V1.2.1 §5.1.11: 2025-07-15'ten beri imza zamanı `iat`, kritik başlık yok — liste yüklenir (eudi-dev, K2)
    const v121 = await federated({ crit: [] });
    expect(v121.trust.externalAnchorCertsDer?.().length).toBe(1);
    const { trust, warnings } = await federated({ crit: ["sigT", "x-unknown"] });
    expect(warnings.some((w) => /not loaded/.test(w))).toBe(true);
    expect(trust.externalAnchorCertsDer?.()).toEqual([]);
  });

  it("dış liste geri sarması: depo her yüklemede yeni kurulsa da eski LoTESequenceNumber reddedilir", async () => {
    await federated({ sequence: 3 });
    const { trust, warnings } = await federated({ sequence: 2 });
    expect(warnings.some((w) => /rollback/.test(w))).toBe(true);
    expect(trust.externalAnchorCertsDer?.()).toEqual([]);
    // aynı ya da daha yeni sıra yüklenir
    expect((await federated({ sequence: 3 })).trust.externalAnchorCertsDer?.().length).toBe(1);
  });

  it('dış liste sıra belleği: "none" denetimi kapatır, varsayılan bellek sıfırlanabilir (güvenlik incelemesi 2026-12-02)', async () => {
    await federated({ sequence: 9 });
    expect((await federated({ sequence: 4 })).warnings.some((w) => /rollback/.test(w))).toBe(true);
    // "none": geri sarma denetimi yok (yalnız test ve tek seferlik araçlar)
    const none = await federated({ sequence: 4, memory: "none" });
    expect(none.warnings.some((w) => /rollback/.test(w))).toBe(false);
    expect(none.trust.externalAnchorCertsDer?.().length).toBe(1);
    // varsayılan süreç içi bellek sıfırlanınca (ör. sandbox gece sıfırlaması sonrası yeniden kurulum) eski sıra yeniden yüklenir
    resetDefaultListVersionMemory();
    expect((await federated({ sequence: 4 })).trust.externalAnchorCertsDer?.().length).toBe(1);
    resetDefaultListVersionMemory(); // sonraki testler varsayılan sıra numarasıyla (3) yükler
  });

  it("0.5.2: dış listenin hizmet erişim noktaları kurumun iptal sunucuları olur (yalnız https; yoksa boş)", async () => {
    const now = Math.floor(Date.now() / 1000);
    const withSp = await federated({
      supplyPoints: [
        "https://Status.PID.example/il",
        "http://plain.example/x",
        "not a url",
        "https://pid.example/issue",
      ],
    });
    expect(withSp.trust.externalIssuerByAnchor?.(fp(pidCa.der), PID_VCT, now)?.status_hosts).toEqual([
      "status.pid.example",
      "pid.example",
    ]);
    const without = await federated({});
    expect(without.trust.externalIssuerByAnchor?.(fp(pidCa.der), PID_VCT, now)?.status_hosts).toEqual([]);
  });

  it("kurcalanmış iç içe disclosure (eşleşmeyen) → A5 RED", async () => {
    const { trust } = await federated({});
    const now = Math.floor(Date.now() / 1000);
    const ref = `pidt-${Math.random().toString(36).slice(2, 8)}`;
    const cnf = await keys.generate(ref);
    const combined = await issuePid(pidIssuer, cnf as unknown as Record<string, unknown>, now, true);
    const { verifySdJwtVc } = await import("@tamga-network/sd-jwt");
    const r = await verifySdJwtVc(combined, {
      aud: AUD,
      nonce: "n",
      stateCode: "TR",
      rootCertsDer: [...ownRoot, ...(trust.externalAnchorCertsDer?.() ?? [])],
      requireKb: false,
      allowMissingVctIntegrity: true,
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.failedStep).toBe("A5");
  });
});

/**
 * ADR-0036 + AB ARF OIA_15b / ISSU_10b: eski AB biçimi ETSI TS 119 612 (XML) dış liste. İmza bağımsız bir uygulamayla (xml-crypto,
 * geliştirme bağımlılığı) üretilir; okuyucu aynı federasyon kurallarını uygular (kapsam, sabit imzacı, geri sarma).
 */
describe.skipIf(!ready)("ADR-0036 federasyon — dış TS 119 612 (XML) güven listesi", () => {
  const ECDSA = "http://www.w3.org/2001/04/xmldsig-more#ecdsa-sha256";
  const EDU_VCT = "urn:example:edu:Diploma:1";
  let tlSigner: KeyCert;
  let eaaCa: KeyCert;

  beforeAll(async () => {
    tlSigner = await selfSigned("Test TL signer", false);
    eaaCa = await selfSigned("Test QEAA CA", true);
  });

  async function signTl(xml: string, s: KeyCert) {
    const { SignedXml } = await import("xml-crypto");
    const { createPrivateKey, createSign } = await import("node:crypto");
    const key = createPrivateKey({
      key: Buffer.from(await webcrypto.subtle.exportKey("pkcs8", s.keys.privateKey)),
      format: "der",
      type: "pkcs8",
    });
    class Ecdsa {
      getSignature(si: string, k: typeof key) {
        return createSign("sha256").update(si).sign({ key: k, dsaEncoding: "ieee-p1363" }, "base64");
      }
      verifySignature() {
        return false;
      }
      getAlgorithmName() {
        return ECDSA;
      }
    }
    const sx = new SignedXml({
      privateKey: key,
      publicCert: s.cert.toString("pem"),
      signatureAlgorithm: ECDSA as never,
      canonicalizationAlgorithm: "http://www.w3.org/2001/10/xml-exc-c14n#",
    });
    sx.SignatureAlgorithms[ECDSA as never] = Ecdsa as never;
    sx.addReference({
      xpath: "/*",
      transforms: [
        "http://www.w3.org/2000/09/xmldsig#enveloped-signature",
        "http://www.w3.org/2001/10/xml-exc-c14n#",
      ] as never,
      digestAlgorithm: "http://www.w3.org/2001/04/xmlenc#sha256",
      isEmptyUri: true,
    });
    sx.computeSignature(xml, { prefix: "ds", location: { reference: "/*", action: "append" } });
    return sx.getSignedXml();
  }
  const tlXml = (sequence: number) => `<TrustServiceStatusList xmlns="http://uri.etsi.org/02231/v2#">
  <SchemeInformation><TSLVersionIdentifier>6</TSLVersionIdentifier><TSLSequenceNumber>${sequence}</TSLSequenceNumber>
    <TSLType>http://uri.etsi.org/TrstSvc/TrustedList/TSLType/EUgeneric</TSLType>
    <SchemeOperatorName><Name xml:lang="en">Test TLSO</Name></SchemeOperatorName><SchemeTerritory>TR</SchemeTerritory>
    <ListIssueDateTime>${new Date(Date.now() - 3600_000).toISOString()}</ListIssueDateTime>
    <NextUpdate><dateTime>${new Date(Date.now() + 7 * DAY).toISOString()}</dateTime></NextUpdate></SchemeInformation>
  <TrustServiceProviderList><TrustServiceProvider>
    <TSPInformation><TSPName><Name xml:lang="en">Test QEAA Provider</Name></TSPName></TSPInformation>
    <TSPServices><TSPService><ServiceInformation>
      <ServiceTypeIdentifier>http://uri.etsi.org/TrstSvc/Svctype/EAA/Q</ServiceTypeIdentifier>
      <ServiceName><Name xml:lang="en">QEAA issuance</Name></ServiceName>
      <ServiceDigitalIdentity><DigitalId><X509Certificate>${b64(eaaCa.der)}</X509Certificate></DigitalId></ServiceDigitalIdentity>
      <ServiceStatus>http://uri.etsi.org/TrstSvc/TrustedList/Svcstatus/granted</ServiceStatus>
      <ServiceSupplyPoints><ServiceSupplyPoint>https://status.qeaa.example/il</ServiceSupplyPoint></ServiceSupplyPoints>
    </ServiceInformation></TSPService></TSPServices>
  </TrustServiceProvider></TrustServiceProviderList>
</TrustServiceStatusList>`;

  async function withTl(xml: string, pinned: KeyCert) {
    const { trust } = await loadTrustSourceFromDir(DIST, DEV_DIST);
    const store = (trust as unknown as { store: TrustStore }).store;
    const ptr = ExternalListPointer.parse({
      list_id: "test-tl",
      territory: "TR",
      format: "etsi-tl-xml",
      list_url: "https://example.test/tl.xml",
      signing_keys: [{ fingerprint_sha256: fp(pinned.der), status: "ACTIVE" }],
      operator: { name: "Test TLSO" },
      status: "ACTIVE",
      scope: {
        entity_kinds: ["eaa_provider"],
        vct: [EDU_VCT],
        category: "EDUCATION",
        class: "QUALIFIED",
        assurance: "I3",
      },
      approval: { approved_at: "2026-10-12T00:00:00Z", ref: "test" },
    });
    store.lotl = { ...store.lotl, external_lists: [ptr] };
    const warnings = await applyExternalListsWith(store, { "test-tl": xml }, verifyJws, new Date());
    return { trust: trust as ListTrustSource, warnings };
  }

  it("imzalı TL yüklenir: EAA/Q hizmetinin sertifikası dış kurum çapası olur (kapsamdaki türde YES)", async () => {
    const { trust, warnings } = await withTl(await signTl(tlXml(10), tlSigner), tlSigner);
    expect(warnings.filter((w) => /not loaded/.test(w))).toEqual([]);
    const ans = trust.externalIssuerByAnchor?.(fp(eaaCa.der), EDU_VCT, Math.floor(Date.now() / 1000));
    expect(ans?.tri).toBe("YES");
    expect(ans?.issuer?.category).toBe("EDUCATION");
    expect(ans?.status_hosts).toEqual(["status.qeaa.example"]); // 0.5.2: TS 119 612 ServiceSupplyPoint
    // 0.5.2: cüzdanın DCQL etsi_tl değerlendirmesi için yüklü liste (adres + belge verme hizmeti sertifikası)
    expect(trust.externalTrustedLists().map((l) => [l.uri, l.certsDer.map((d) => fp(d))])).toEqual([
      ["https://example.test/tl.xml", [fp(eaaCa.der)]],
    ]);
    expect(
      trust.externalIssuerByAnchor?.(fp(eaaCa.der), "urn:other:Type:1", Math.floor(Date.now() / 1000))?.tri,
    ).not.toBe("YES");
  });

  it("sabitlenmemiş imzacı, kurcalanmış içerik ve eski sıra numarası yüklenmez", async () => {
    const other = await selfSigned("Other TL signer", false);
    const a = await withTl(await signTl(tlXml(11), other), tlSigner);
    expect(a.warnings.some((w) => /pinned signer/.test(w))).toBe(true);
    const tampered = (await signTl(tlXml(12), tlSigner)).replace("Svcstatus/granted", "Svcstatus/granted ");
    const b = await withTl(tampered, tlSigner);
    expect(b.warnings.some((w) => /digest mismatch/.test(w))).toBe(true);
    await withTl(await signTl(tlXml(13), tlSigner), tlSigner);
    const c = await withTl(await signTl(tlXml(12), tlSigner), tlSigner);
    expect(c.warnings.some((w) => /rollback/.test(w))).toBe(true);
    expect(c.trust.externalAnchorCertsDer?.()).toEqual([]);
  });
});
