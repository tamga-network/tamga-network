/**
 * Güven listesi okuyucusunun sertleştirmeleri:
 *  - TL2 kimliği imza bölümünün yazılışından bağımsız (aynı imzanın başka yazılışı belleğe girse de gerçek liste ve sonraki sürüm
 *    kabul edilir).
 *  - TL2 çapa günlüğü: son kabul edilen satırdan kısa ya da o satırı değiştirmiş günlük reddedilir.
 *  - ADR-0036 K3: bir dış liste başka bir dış listenin aynı sertifikalı kaydını ezemez; Tamga LOTL'unun cüzdan sağlayıcı anahtarı
 *    dış listeyle değiştirilemez.
 *  - HTTP kaynağı gövde boyunu sınırlar (liste sunucusuna yalnız imzalar için güvenilir).
 *  - Dizin yükleyicisi: kök pin dizinin dışından verilebilir; dizindeki imzasız kök sertifikası imzalı listeyle karşılaştırılır.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { webcrypto } from "node:crypto";
import { cpSync, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { X509CertificateGenerator, cryptoProvider } from "@peculiar/x509";
import { CompactSign, importPKCS8 } from "jose";
import {
  ExternalListPointer,
  ListTrustSource,
  MemoryListVersionMemory,
  TL_TYP,
  TrustListError,
  TrustStore,
  certFingerprintSha256Hex,
  fetchListTrustSource,
  loadTrustSet,
  loadTrustSourceFromDir,
  resetListMonotonicity,
  sha256Tag,
  utf8,
  verifyJws,
  type ExternalEntityKind,
  type ParsedLote,
} from "./index.js";

cryptoProvider.set(webcrypto as unknown as Crypto);
const ALG = { name: "ECDSA", namedCurve: "P-256", hash: "SHA-256" } as const;
const NOW = new Date("2026-11-04T12:00:00Z");
const P256_N = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n;

let signer: { fp: string; sign: (o: unknown) => Promise<string> };
beforeAll(async () => {
  const keys = (await webcrypto.subtle.generateKey(ALG, true, ["sign", "verify"])) as CryptoKeyPair;
  const cert = await X509CertificateGenerator.createSelfSigned({
    serialNumber: "01",
    name: "CN=list hardening",
    notBefore: new Date(NOW.getTime() - 86400_000),
    notAfter: new Date(NOW.getTime() + 86400_000 * 30),
    signingAlgorithm: ALG,
    keys,
  });
  const der = new Uint8Array(cert.rawData);
  const pkcs8 = Buffer.from(await webcrypto.subtle.exportKey("pkcs8", keys.privateKey)).toString("base64");
  const key = await importPKCS8(`-----BEGIN PRIVATE KEY-----\n${pkcs8}\n-----END PRIVATE KEY-----`, "ES256");
  const x5c = [Buffer.from(der).toString("base64")];
  signer = {
    fp: certFingerprintSha256Hex(der),
    sign: (o) =>
      new CompactSign(utf8(JSON.stringify(o))).setProtectedHeader({ alg: "ES256", typ: TL_TYP, x5c }).sign(key),
  };
});

/** Aynı imzanın öteki yazılışı: s → n−s (ECDSA imzası yine doğrulanır, içerik aynı, ham dize farklı). */
function flipS(jws: string): string {
  const [h, p, s] = jws.split(".");
  const sig = Buffer.from(s, "base64url");
  const sv = BigInt("0x" + sig.subarray(32).toString("hex"));
  const other = Buffer.from((P256_N - sv).toString(16).padStart(64, "0"), "hex");
  return `${h}.${p}.${Buffer.concat([sig.subarray(0, 32), other]).toString("base64url")}`;
}

const lotlBody = (version: number, previous: string | null) => ({
  list_format_version: "1.0",
  list_type: "lotl",
  version,
  issued_at: "2026-11-01T00:00:00Z",
  next_update: "2026-12-01T00:00:00Z",
  previous_version_hash: previous,
  operator: { name: "Tamga", status: "provisional", on_behalf_of: "consortium" },
  anchor_signing_keys: [{ fingerprint_sha256: signer.fp, status: "ACTIVE" }],
  national_lists: [],
  schemas: [],
  wallet_providers: [],
  pid_providers: [],
});

async function anchorLog(n: number) {
  const lines: string[] = [];
  let prev: string | null = null;
  for (let i = 0; i < n; i++) {
    const line = await signer.sign({
      seq: i,
      previous_hash: prev,
      ts: "2026-11-04T11:30:00Z",
      kind: "schema",
      schema_id: `0x${String(i).padStart(64, "0")}`,
      vct: "urn:tamga:edu:DiplomaCredential:1",
      content_hash: `sha256:${"a".repeat(64)}`,
    });
    lines.push(line);
    prev = sha256Tag(utf8(line));
  }
  return lines;
}

const load = async (lotlJws: string, o: { anchors?: string[]; mem?: MemoryListVersionMemory } = {}) =>
  loadTrustSet({
    lotlJws,
    nationalListJws: {},
    anchorsJsonl: (o.anchors ?? []).join("\n"),
    skipAnchors: !o.anchors,
    rootFingerprints: [signer.fp],
    now: NOW,
    versionMemory: o.mem ?? "none",
  });

describe("TL2 kimliği imza bölümünün yazılışından bağımsız", () => {
  it("aynı imzanın yüksek/düşük s yazılışı önce görülse de gerçek liste ve sonraki sürüm kabul edilir", async () => {
    const genuine = await signer.sign(lotlBody(1, null));
    const variant = flipS(genuine);
    expect(variant).not.toBe(genuine);
    await expect(verifyJws(variant, new Set([signer.fp]))).resolves.toBeTruthy(); // doğrulayıcı ikisini de kabul eder
    const mem = new MemoryListVersionMemory();
    await load(variant, { mem }); // araya giren biri öteki yazılışı bir kez iletti
    await expect(load(genuine, { mem })).resolves.toBeTruthy();
    const next = await signer.sign(lotlBody(2, sha256Tag(utf8(genuine))));
    await expect(load(next, { mem })).resolves.toBeTruthy();
  });

  it("kaydı yalnız { version, hash } olarak saklayan kalıcı bellek de gerçek sonraki sürümü kabul eder (düşük ya da yüksek s)", async () => {
    const signed = await signer.sign(lotlBody(1, null));
    for (const published of [signed, flipS(signed)]) {
      const saved = new Map<string, { version: number; hash: string }>();
      const stripped = {
        get: (k: string) => saved.get(k) ?? null,
        set: (k: string, m: { version: number; hash: string }) => saved.set(k, { version: m.version, hash: m.hash }),
      };
      await loadTrustSet({
        lotlJws: published,
        nationalListJws: {},
        anchorsJsonl: "",
        skipAnchors: true,
        rootFingerprints: [signer.fp],
        now: NOW,
        versionMemory: stripped,
      });
      const next = await signer.sign(lotlBody(2, sha256Tag(utf8(published))));
      await expect(
        loadTrustSet({
          lotlJws: next,
          nationalListJws: {},
          anchorsJsonl: "",
          skipAnchors: true,
          rootFingerprints: [signer.fp],
          now: NOW,
          versionMemory: stripped,
        }),
      ).resolves.toBeTruthy();
    }
  });

  it("aynı sürüm gerçekten farklı içerikle gelirse yine reddedilir", async () => {
    const mem = new MemoryListVersionMemory();
    await load(await signer.sign(lotlBody(1, null)), { mem });
    const other = await signer.sign({ ...lotlBody(1, null), next_update: "2026-12-02T00:00:00Z" });
    await expect(load(other, { mem })).rejects.toThrow(/seen before with different content/);
  });
});

describe("TL2 çapa günlüğü belleği", () => {
  it("son görülen satırdan kısa (kesilmiş) günlük reddedilir; bellek yoksa eski davranış", async () => {
    const lotl = await signer.sign(lotlBody(1, null));
    const log = await anchorLog(3);
    const mem = new MemoryListVersionMemory();
    const full = await load(lotl, { anchors: log, mem });
    expect(full.report.anchorsSeq).toBe(2);
    expect(mem.get("anchors")?.version).toBe(2);
    await expect(load(lotl, { anchors: log.slice(0, 2), mem })).rejects.toThrow(/anchors .*rollback/);
    await expect(load(lotl, { anchors: [], mem })).rejects.toThrow(/anchors .*rollback/);
    // kesilmiş günlük belleği ilerletmez; tam günlük yine yüklenir
    await expect(load(lotl, { anchors: log, mem })).resolves.toBeTruthy();
    // bellek kapalıyken kesilmiş günlük zincir olarak geçerlidir (eski davranış)
    await expect(load(lotl, { anchors: log.slice(0, 2) })).resolves.toBeTruthy();
  });

  it("hatırlanan seq'te başka satır taşıyan günlük reddedilir; aynı satırın öteki yazılışı kabul edilir", async () => {
    const lotl = await signer.sign(lotlBody(1, null));
    const log = await anchorLog(3);
    const mem = new MemoryListVersionMemory();
    await load(lotl, { anchors: [...log.slice(0, 2), flipS(log[2])], mem });
    await expect(load(lotl, { anchors: log, mem })).resolves.toBeTruthy();
    const forked = await signer.sign({
      seq: 2,
      previous_hash: sha256Tag(utf8(log[1])),
      ts: "2026-11-04T11:45:00Z",
      kind: "schema",
      schema_id: `0x${"9".repeat(64)}`,
      vct: "urn:tamga:edu:DiplomaCredential:1",
      content_hash: `sha256:${"b".repeat(64)}`,
    });
    await expect(load(lotl, { anchors: [...log.slice(0, 2), forked], mem })).rejects.toThrow(/anchors line 2 differs/);
  });

  it("sandbox'ta çapa günlüğü sıfırlamada yeniden başlar: bellek uygulanmaz", async () => {
    const lotl = await signer.sign({ ...lotlBody(1, null), environment: "sandbox" });
    const mem = new MemoryListVersionMemory();
    const sandbox = (anchors: string[]) =>
      loadTrustSet({
        lotlJws: lotl,
        nationalListJws: {},
        anchorsJsonl: anchors.join("\n"),
        rootFingerprints: [signer.fp],
        now: NOW,
        environment: "sandbox",
        versionMemory: mem,
      });
    await sandbox(await anchorLog(3));
    await expect(sandbox((await anchorLog(3)).slice(0, 1))).resolves.toBeTruthy();
    expect(mem.get("anchors")).toBeNull();
  });

  it("çapa günlüğünü atlayan yükleme çapa belleğine dokunmaz", async () => {
    const lotl = await signer.sign(lotlBody(1, null));
    const mem = new MemoryListVersionMemory();
    await load(lotl, { mem });
    expect(mem.get("anchors")).toBeNull();
    await load(lotl, { anchors: await anchorLog(2), mem });
    await load(lotl, { mem });
    expect(mem.get("anchors")?.version).toBe(1);
  });
});

describe("ADR-0036 K3: dış listeler birbirinin kaydını ezemez", () => {
  const PID = "urn:eudi:pid:1";
  const pointer = (id: string, kinds: ExternalEntityKind[], vct?: string[]) =>
    ExternalListPointer.parse({
      list_id: id,
      territory: id.slice(0, 2).toUpperCase(),
      format: "etsi-lote-json",
      list_url: `https://lists.example/${id}.jws`,
      signing_keys: [{ fingerprint_sha256: "a".repeat(64) }],
      operator: { name: "Example operator" },
      status: "ACTIVE",
      scope: { entity_kinds: kinds, ...(vct ? { vct } : {}) },
      approval: { approved_at: "2026-10-01T00:00:00Z", ref: "ornek-onay-1" },
    });
  const der = (n: number) => new Uint8Array([0x30, 0x03, 0x02, 0x01, n]);
  const lote = (kind: ExternalEntityKind, n: number): ParsedLote => ({
    sequence: 1,
    territory: "",
    issuedAt: new Date("2026-11-01T00:00:00Z"),
    nextUpdate: new Date("2026-12-01T00:00:00Z"),
    loteType: "",
    operatorName: "Example operator",
    entities: [
      {
        name: "Example provider",
        services: [{ kind, role: "issuance", typeUri: "", name: "svc", certsDer: [der(n)], supplyPoints: [] }],
      },
    ],
  });
  const TAMGA_WP = "d".repeat(64);
  function setup(pointers: ExternalListPointer[]) {
    const store = new TrustStore();
    store.applyLotl(
      {
        schemas: [],
        wallet_providers: [
          { provider_id: "tamga-wp", status: "ACTIVE", wua_signing_keys: [{ fingerprint_sha256: TAMGA_WP }] },
        ],
        national_lists: [],
        external_lists: pointers,
      } as never,
      "",
      NOW,
    );
    store.wallet_provider_keys.add(TAMGA_WP);
    return store;
  }
  const source = (store: TrustStore) => {
    store.setFreshness({ source: "list", healthy: true, lotlVersion: 1, anchorsSeq: 1, loadedAt: NOW });
    return new ListTrustSource(store, () => NOW);
  };

  it("sonraki liste (başka kapsam) aynı sertifikayı yazarsa PID kaydı yerinde kalır; kök kümesinden düşmez", () => {
    const a = pointer("de-pid", ["pid_provider"], [PID]);
    const b = pointer("xx-access", ["access_ca"]);
    const store = setup([a, b]);
    store.applyExternalList(a, lote("pid_provider", 1));
    const w = store.applyExternalList(b, lote("access_ca", 1));
    expect(w.join(" ")).toMatch(/also listed by de-pid/);
    const ts = source(store);
    const fp = certFingerprintSha256Hex(der(1));
    expect(ts.externalIssuerByAnchor(fp, PID, 0)).toMatchObject({ tri: "YES", list_id: "de-pid", territory: "DE" });
    expect(ts.externalAnchorCertsDer()).toHaveLength(1);
  });

  it("iki liste aynı sertifikaya aynı tür için kefilse cevap belirsiz (UNKNOWN, RED değil); sıra fark etmez", () => {
    for (const order of [0, 1]) {
      const a = pointer("de-pid", ["pid_provider"], [PID]);
      const b = pointer("fr-pid", ["pid_provider"], [PID]);
      const store = setup([a, b]);
      for (const p of order ? [b, a] : [a, b]) store.applyExternalList(p, lote("pid_provider", 2));
      const ans = source(store).externalIssuerByAnchor(certFingerprintSha256Hex(der(2)), PID, 0);
      expect(ans?.tri).toBe("UNKNOWN");
    }
  });

  it("dış liste Tamga'nın cüzdan sağlayıcı anahtarını devralamaz; iki dış liste aynı anahtara kefilse UNKNOWN", () => {
    const a = pointer("de-wallets", ["wallet_provider"]);
    const b = pointer("fr-wallets", ["wallet_provider"]);
    const store = setup([a, b]);
    const tamgaDer = der(3);
    // Tamga anahtarının parmak izini dış listedeki sertifikayla aynı yap
    store.wallet_provider_keys.add(certFingerprintSha256Hex(tamgaDer));
    (
      store.lotl.wallet_providers[0] as { wua_signing_keys: Array<{ fingerprint_sha256: string }> }
    ).wua_signing_keys.push({ fingerprint_sha256: certFingerprintSha256Hex(tamgaDer) });
    store.applyExternalList(a, lote("wallet_provider", 3));
    store.applyExternalList(a, lote("wallet_provider", 4));
    store.applyExternalList(b, lote("wallet_provider", 4));
    const ts = source(store);
    expect(ts.walletProviderOfKey(certFingerprintSha256Hex(tamgaDer))).toBe("tamga-wp");
    expect(ts.isWalletProviderKey(certFingerprintSha256Hex(der(4)))).toBe("UNKNOWN");
  });
});

describe("HTTP kaynağı gövde boyunu sınırlar", () => {
  const BIG = 8 * 1024 * 1024 + 1;
  it("aşırı büyük LOTL gövdesi: taşıyıcıya sınır iletilir, yükleme anlaşılır hatayla durur", async () => {
    resetListMonotonicity();
    const seen: Array<number | undefined> = [];
    const http = async (_url: string, opts?: { maxBytes?: number }) => {
      seen.push(opts?.maxBytes);
      return { status: 200, text: async () => "a".repeat(BIG) };
    };
    const p = fetchListTrustSource("https://trust.example", http, { rootFingerprints: [signer.fp], verifyJws });
    await expect(p).rejects.toBeInstanceOf(TrustListError);
    await expect(p).rejects.toThrow(/too large/);
    expect(seen[0]).toBeGreaterThan(0);
  });
});

const ROOT = join(import.meta.dirname, "../../..");
const DIST = join(ROOT, "apps/trust-publisher/dist-test"); // npm run setup
const distReady = existsSync(join(DIST, "lotl.jws"));

describe.skipIf(!distReady)("dizin yükleyicisi: pin ve kök sertifikası dizinin dışından doğrulanır", () => {
  const copy = () => {
    const dir = mkdtempSync(join(tmpdir(), "tamga-trust-pin-"));
    cpSync(realpathSync(DIST), dir, { recursive: true });
    return dir;
  };
  const opts = { versionMemory: "none" as const, anchorMaxAgeMs: 3650 * 86400_000 };
  const genuinePins = () =>
    (
      JSON.parse(readFileSync(join(DIST, "keys", "root-fingerprints.json"), "utf8")) as {
        lotl_signing_keys: Array<{ fingerprint_sha256: string }>;
      }
    ).lotl_signing_keys.map((k) => k.fingerprint_sha256);

  it("verilen pin tek çapadır: dizindeki pin dosyası değiştirilse de gerçek pinle yüklenir, başka pinle yüklenmez", async () => {
    const dir = copy();
    writeFileSync(
      join(dir, "keys", "root-fingerprints.json"),
      JSON.stringify({ lotl_signing_keys: [{ fingerprint_sha256: "0".repeat(64) }] }),
    );
    await expect(loadTrustSourceFromDir(dir, { ...opts, rootFingerprints: genuinePins() })).resolves.toBeTruthy();
    await expect(loadTrustSourceFromDir(copy(), { ...opts, rootFingerprints: ["1".repeat(64)] })).rejects.toThrow(
      /signer fingerprint not registered/,
    );
  });

  it("dizindeki kök sertifikası imzalı listelerdeki bir kök CA değilse yükleme durur", async () => {
    const dir = copy();
    writeFileSync(join(dir, "keys", "root-ca.cert.pem"), readFileSync(join(DIST, "keys", "tl-signer-1.cert.pem")));
    await expect(loadTrustSourceFromDir(dir, opts)).rejects.toThrow(/not a root CA of the signed lists/);
    const ok = await loadTrustSourceFromDir(copy(), opts);
    expect(ok.rootCertPem).toMatch(/BEGIN CERTIFICATE/);
    // ülke listesi yoksa (kaynak sağlıksız) karşılaştırılacak kök yok: yükleme durmaz, sertifika verilmez
    const noTl = copy();
    rmSync(join(noTl, "tl-tr.jws"));
    const unhealthy = await loadTrustSourceFromDir(noTl, opts);
    expect(unhealthy.report.healthy).toBe(false);
    expect(unhealthy.rootCertPem).toBeNull();
  });
});
