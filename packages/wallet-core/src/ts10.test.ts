/** AB TS10: işlem günlüğü ve taşıma nesnesi — veri modeli, PBES2-HS256+A128KW/A128GCM (jose ile çözülür), geri yükleme. */
import { describe, it, expect, vi } from "vitest";
import { compactDecrypt, CompactEncrypt } from "jose";
import {
  applyMigration,
  decryptTs10,
  decryptTs10Async,
  encryptTs10Async,
  encryptTs10,
  newState,
  ts10Identifier,
  ts10LookupFromTrust,
  ts10MigrationData,
  ts10TransactionLog,
  ts8ReportAttachment,
  Ts10DecryptError,
  TS10_DEFAULT_ITERATIONS,
  TS10_MIN_ITERATIONS,
  TS10_MIN_PASSWORD,
  type StoredCredential,
  type Ts10Lookup,
  type WalletState,
} from "./index.js";

const cred = (vct: string, issuerId: string, receivedAt: number): StoredCredential => ({
  id: `c-${vct}`,
  vct,
  typeName: "Student",
  issuer: "https://issuer.tamga.network/example-university",
  issuerId,
  leafFingerprint: "f",
  iat: receivedAt / 1000,
  claims: { given_name: "SHOULD-NOT-LEAK" },
  disclosureNames: ["given_name"],
  copies: [{ keyRef: "k1", combined: "SECRET~", cnf: {} as never }] as never,
  receivedAt,
});

function state(): WalletState {
  const s = newState("inst");
  return {
    ...s,
    credentials: [cred("urn:tamga:edu:StudentCredential:1", "0xabc", Date.UTC(2026, 8, 1))],
    presentationLog: [
      {
        ts: Date.UTC(2026, 8, 2),
        clientId: "x509_san_dns:shop.example",
        vct: "urn:tamga:edu:StudentCredential:1",
        requested: ["is_enrolled", "given_name"],
        disclosed: ["is_enrolled"],
        outcome: "sent",
      },
      {
        ts: Date.UTC(2026, 8, 3),
        clientId: "x509_san_dns:shop.example",
        vct: "urn:tamga:edu:StudentCredential:1",
        disclosed: [],
        outcome: "declined",
      },
    ],
    events: [
      {
        ts: Date.UTC(2026, 8, 4),
        kind: "dpa_report",
        vct: "urn:tamga:edu:StudentCredential:1",
        typeName: "Student",
        authority: "KVKK",
      },
    ],
  };
}
const lookup: Ts10Lookup = {
  relyingParty: () => ({
    identifier: ts10Identifier([{ scheme: "TR-VKN", value: "1234567890" }]),
    name: "Shop",
    contact: ["TR", "https://shop.example/help"],
    registrarURL: "https://trust.tamga.network/tl-tr.jws",
    purpose: [{ lang: "en", content: "Student discount" }],
    privacyPolicy: "https://shop.example/privacy",
    dpaName: "KVKK",
    dpaCountry: "TR",
    dpaContact: ["https://www.kvkk.gov.tr"],
  }),
  issuer: () => ({
    name: "Örnek Üniversitesi",
    contact: ["TR"],
    issuerType: "NonQEAAProvider",
    supplyPointURL: "https://issuer.tamga.network/example-university",
  }),
};

// PBKDF2 200 000–600 000 yinelemeli şifreleme/çözme (async yol arayüz iş parçacığını bırakarak ilerler) tam pakette (çok işçi,
// yük altında) genel 20 sn sınırını aralıklı aşıyordu ("async şifreler" testi, 2026-11-16) — yalnız bu dosyada sınır 90 sn.
vi.setConfig({ testTimeout: 90_000 });

describe("TS10 işlem günlüğü", () => {
  it("sunum: istenen ≠ gönderilen, reddedilen NotCompleted; alım ve KVKK bildirimi; zamana göre", () => {
    const log = ts10TransactionLog(state(), lookup);
    expect(log.map((t) => t.transactionType)).toEqual([
      "CredentialIssuance",
      "Presentation",
      "Presentation",
      "DPAReport",
    ]);
    const p = log[1].presentation as Record<string, unknown>;
    expect(p).toMatchObject({
      interactingPartyIdentifier: { type: "http://data.europa.eu/eudi/id/TIN", identifier: "1234567890" },
      interactingPartyName: "Shop",
      interactingPartyType: "ServiceProvider",
      isIntermediary: false,
      dpaName: "KVKK",
      listOfClaimsRequested: [
        { credentialIdentifier: "urn:tamga:edu:StudentCredential:1", claims: ["is_enrolled", "given_name"] },
      ],
      listOfClaimsPresented: [{ credentialIdentifier: "urn:tamga:edu:StudentCredential:1", claims: ["is_enrolled"] }],
    });
    expect(log[1].time).toBe("2026-09-02T00:00:00");
    expect(log[2]).toMatchObject({ transactionResult: "NotCompleted" });
    expect((log[2].presentation as Record<string, unknown>).reasonOfNoncompletion).toBe("declined by user");
  });

  it("TS7 silme talebi: silinmesi istenen alan adları günlükte ve TS10 kaydında (DATA_DLT_06); yoksa boş liste", () => {
    const s = state();
    const withReq: WalletState = {
      ...s,
      events: [
        {
          ts: Date.UTC(2026, 9, 1),
          kind: "deletion_request",
          vct: "urn:tamga:edu:StudentCredential:1",
          typeName: "",
          clientId: "shop",
          channel: "email",
          claims: ["is_enrolled"],
        },
        {
          ts: Date.UTC(2026, 9, 2),
          kind: "deletion_request",
          vct: "urn:tamga:edu:StudentCredential:1",
          typeName: "",
          clientId: "shop",
          channel: "web",
        },
      ],
    };
    const del = ts10TransactionLog(withReq, lookup).filter((t) => t.transactionType === "DataDeletionRequest");
    expect(del.map((t) => (t.dataDeletionRequest as { listOfClaims: unknown }).listOfClaims)).toEqual([
      [{ credentialIdentifier: "urn:tamga:edu:StudentCredential:1", claims: ["is_enrolled"] }],
      [{ credentialIdentifier: "urn:tamga:edu:StudentCredential:1", claims: [] }],
    ]);
  });

  it("aracı üzerinden gelen istek: isIntermediary TRUE ve aracının adı (TS10 §3.3, TS8 RPT_DPA_08/09); aracısız FALSE", () => {
    const s = state();
    const via: WalletState = {
      ...s,
      presentationLog: [
        { ...s.presentationLog[0], clientId: "shop.example", intermediary: "x509_san_dns:broker.example" },
      ],
    };
    const lk: Ts10Lookup = {
      relyingParty: (id) =>
        id === "x509_san_dns:broker.example"
          ? { name: "Broker", contact: ["TR", "ops@broker.example"] }
          : { name: "Shop", contact: ["TR"] },
    };
    const p = ts10TransactionLog(via, lk).find((t) => t.transactionType === "Presentation")!.presentation as Record<
      string,
      unknown
    >;
    expect(p).toMatchObject({
      interactingPartyName: "Shop",
      isIntermediary: true,
      intermediaryName: "Broker",
      intermediaryContact: ["TR", "ops@broker.example"],
    });
    const att = ts8ReportAttachment(via, via.presentationLog[0], lk).transactionLog[0].presentation as Record<
      string,
      unknown
    >;
    expect(att.intermediaryName).toBe("Broker");
    const plain = ts10TransactionLog(s, lk).find((t) => t.transactionType === "Presentation")!.presentation as Record<
      string,
      unknown
    >;
    expect(plain.isIntermediary).toBe(false);
    expect(plain).not.toHaveProperty("intermediaryName");
  });

  it("ADR-0110: amaç ve gizlilik politikası isteğin yolundaki kullanımdan — doğrudan istekte aracısız, aracılıda o aracının kullanımı", () => {
    const VCT = "urn:tamga:edu:DiplomaCredential:1";
    const claims = ["is_graduate", "eqf_level"];
    const use = (scope_id: string, via?: string) => ({
      scope_id,
      vct: VCT,
      claims,
      purpose: `purpose of ${scope_id}`,
      privacy_policy_uri: `https://employer.example/privacy/${scope_id}`,
      ...(via ? { via_intermediary: via } : {}),
    });
    const employer = {
      dns_name: "employer.example",
      legal_name: "Employer",
      uses_intermediaries: ["hub.example", "hub2.example"],
      scopes: [use("hiring-1", "hub.example"), use("hiring-direct-1"), use("hiring-2", "hub2.example")],
    };
    const hub = { dns_name: "hub.example", legal_name: "Hub", scopes: [] };
    const byId: Record<string, unknown> = { "x509_hash:employer": employer, "x509_hash:hub": hub };
    const byDns: Record<string, unknown> = { "employer.example": employer, "hub.example": hub };
    const lk = ts10LookupFromTrust(
      {
        relyingParty: (id) => byId[id] ?? null,
        relyingPartyByDnsName: (dns) => byDns[dns] ?? null,
        issuer: () => null,
      },
      "https://trust.example/tl-tr.jws",
    );
    const entry = (intermediary?: string) => ({
      ts: Date.UTC(2026, 11, 26),
      clientId: "employer.example",
      vct: VCT,
      requested: claims,
      disclosed: claims,
      outcome: "sent" as const,
      ...(intermediary ? { intermediary } : {}),
    });
    const tx = (intermediary?: string) =>
      ts10TransactionLog({ ...newState("inst"), presentationLog: [entry(intermediary)] }, lk)[0].presentation as {
        purpose?: Array<{ content: string }>;
        privacyPolicy?: { policyURI: string };
        interactingPartyName?: string;
      };
    // işverenin doğrudan isteği: aracısız kullanımın amacı (listede ilk sırada aracılı kullanım olsa da)
    expect(tx().purpose?.[0].content).toBe("purpose of hiring-direct-1");
    expect(tx().privacyPolicy?.policyURI).toBe("https://employer.example/privacy/hiring-direct-1");
    // aracılı istek: o aracının kullanımı — aracı kayıt kimliğiyle de alan adıyla da yazılmış olabilir
    expect(tx("x509_hash:hub").purpose?.[0].content).toBe("purpose of hiring-1");
    expect(tx("hub.example").purpose?.[0].content).toBe("purpose of hiring-1");
    expect(tx("x509_hash:hub").privacyPolicy?.policyURI).toBe("https://employer.example/privacy/hiring-1");
    // listede çözülemeyen aracı: başka yolun amacı yazılmaz (ad ve kimlik yine dolar)
    expect(tx("x509_hash:gone").purpose).toBeUndefined();
    expect(tx("x509_hash:gone").interactingPartyName).toBe("Employer");
  });

  it("taşıma verisi: belge değeri ve anahtarı girmez", () => {
    const d = ts10MigrationData(state(), lookup, { includeLog: true });
    const text = JSON.stringify(d);
    expect(text).not.toContain("SHOULD-NOT-LEAK");
    expect(text).not.toContain("SECRET~");
    expect(d.listOfCredentials).toEqual([
      expect.objectContaining({
        credentialIdentifier: "urn:tamga:edu:StudentCredential:1",
        format: "dc+sd-jwt",
        supplyPointURL: "https://issuer.tamga.network/example-university",
      }),
    ]);
    expect(d.nonDeviceBoundCredentials).toEqual([]);
  });
});

describe("TS10 şifreleme (PBES2-HS256+A128KW / A128GCM)", () => {
  const pw = "doğru-parola-123";
  it("gidiş-dönüş; jose aynı parolayla çözer", async () => {
    const data = ts10MigrationData(state(), lookup, { includeLog: true });
    const jwe = encryptTs10(data, pw, { iterations: 200_000 });
    expect(decryptTs10(jwe, pw)).toEqual(data);
    const { plaintext, protectedHeader } = await compactDecrypt(jwe, new TextEncoder().encode(pw.normalize("NFC")), {
      keyManagementAlgorithms: ["PBES2-HS256+A128KW"],
      maxPBES2Count: 1_000_000,
    });
    expect(protectedHeader).toMatchObject({ alg: "PBES2-HS256+A128KW", enc: "A128GCM", p2c: 200_000 });
    expect(JSON.parse(new TextDecoder().decode(plaintext))).toEqual(data);
  });

  it("içe aktarma eski kısa parolalı (8 karakter) dosyayı açmaya devam eder; 12 karakter dışa aktarılır", async () => {
    const old = await new CompactEncrypt(new TextEncoder().encode(JSON.stringify({ old: 1 })))
      .setProtectedHeader({ alg: "PBES2-HS256+A128KW", enc: "A128GCM" })
      .setKeyManagementParameters({ p2c: 200_000 })
      .encrypt(new TextEncoder().encode("sekiz-8k"));
    expect(decryptTs10(old, "sekiz-8k")).toEqual({ old: 1 });
    expect(await decryptTs10Async(old, "sekiz-8k")).toEqual({ old: 1 });
    expect(decryptTs10(encryptTs10({ n: 1 }, "on-iki-harf1", { iterations: 200_000 }), "on-iki-harf1")).toEqual({
      n: 1,
    });
  });

  it("jose ile şifrelenmiş TS10 nesnesini çözer", async () => {
    const jwe = await new CompactEncrypt(new TextEncoder().encode(JSON.stringify({ ok: 1 })))
      .setProtectedHeader({ alg: "PBES2-HS256+A128KW", enc: "A128GCM" })
      .setKeyManagementParameters({ p2c: 100_000 })
      .encrypt(new TextEncoder().encode(pw));
    expect(decryptTs10(jwe, pw)).toEqual({ ok: 1 });
  });

  it("yanlış parola, bozuk dosya, kısa parola, aşırı yineleme", () => {
    const jwe = encryptTs10({ a: 1 }, pw, { iterations: 200_000 });
    expect(() => decryptTs10(jwe, "yanlis-parola")).toThrow(Ts10DecryptError);
    expect(() => decryptTs10(jwe.slice(0, -4) + "AAAA", pw)).toThrow(Ts10DecryptError);
    expect(() => encryptTs10({}, "kisa")).toThrow(/12 characters/);
    expect(() => encryptTs10({}, "onbir-harf1")).toThrow(/12 characters/); // 11 karakter
    expect(TS10_MIN_PASSWORD).toBe(12);
    const [, ...rest] = jwe.split(".");
    const h = Buffer.from(
      JSON.stringify({ alg: "PBES2-HS256+A128KW", enc: "A128GCM", p2s: "AAAAAAAAAAAAAAAAAAAAAA", p2c: 1e9 }),
    ).toString("base64url");
    expect(() => decryptTs10([h, ...rest].join("."), pw)).toThrow(/iteration/);
  });
});

describe("geri yükleme", () => {
  it("günlük ve ayarlar gelir; belgeler gelmez, yeniden alınacaklar listesi döner", () => {
    const d = ts10MigrationData({ ...state(), settings: { ...state().settings, autoRefresh: false } }, lookup, {
      includeLog: true,
    });
    const fresh = newState("new");
    const r = applyMigration(fresh, d);
    expect(r.state.credentials).toEqual([]);
    expect(r.state.presentationLog).toHaveLength(2);
    expect(r.state.events).toHaveLength(1);
    expect(r.state.settings.autoRefresh).toBe(false);
    expect(r.toReissue.map((x) => x.credentialIdentifier)).toEqual(["urn:tamga:edu:StudentCredential:1"]);
  });
});

describe("TS10 async (arayüzü dondurmayan)", () => {
  it("async şifreler, sync çözer ve tersi", async () => {
    const pw = "async-parola-1";
    const a = await encryptTs10Async({ x: 1 }, pw, { iterations: 200_000 });
    expect(decryptTs10(a, pw)).toEqual({ x: 1 });
    const b = encryptTs10({ y: 2 }, pw, { iterations: 200_000 });
    expect(await decryptTs10Async(b, pw)).toEqual({ y: 2 });
    await expect(decryptTs10Async(b, "baska-parola")).rejects.toThrow(Ts10DecryptError);
  });
});

describe("günlük seçenekleri (ADR-0027)", () => {
  it("includeLog: false → yalnız belge listesi", () => {
    const d = ts10MigrationData(state(), lookup, { includeLog: false });
    expect(d.transactionLog).toEqual([]);
    expect(d.x_tamga.presentationLog).toEqual([]);
    expect(d.x_tamga.events).toEqual([]);
    expect(d.listOfCredentials).toHaveLength(1);
  });
});

describe("Mig_07b: günlüğü geri yükleme kişinin seçimi", () => {
  it("restoreLog: false → günlük gelmez, belge listesi gelir", () => {
    const d = ts10MigrationData(state(), lookup);
    expect(d.transactionLog.length).toBeGreaterThan(0);
    const r = applyMigration(newState("n"), d, { restoreLog: false });
    expect(r.state.presentationLog).toEqual([]);
    expect(r.toReissue).toHaveLength(1);
  });
});

describe("TS8 bildirim eki", () => {
  it("bildirilen sunumun TS10 kaydı: aynı tanımlayıcı, alan adları, değer yok; günlükte olmayan kayıt reddedilir", async () => {
    const { ts8ReportAttachment } = await import("./index.js");
    const s = state();
    const a = ts8ReportAttachment(s, s.presentationLog[0], lookup);
    const full = ts10TransactionLog(s, lookup).find((t) => t.transactionType === "Presentation");
    expect(a.transactionLog).toHaveLength(1);
    expect(a.transactionLog[0].transactionIdentifier).toBe(full!.transactionIdentifier);
    expect(a.transactionLog[0].presentation).toMatchObject({
      interactingPartyName: "Shop",
      dpaName: "KVKK",
      listOfClaimsRequested: [
        { credentialIdentifier: "urn:tamga:edu:StudentCredential:1", claims: ["is_enrolled", "given_name"] },
      ],
      listOfClaimsPresented: [{ credentialIdentifier: "urn:tamga:edu:StudentCredential:1", claims: ["is_enrolled"] }],
    });
    expect(JSON.stringify(a)).not.toContain("SHOULD-NOT-LEAK");
    expect(() => ts8ReportAttachment(s, { ...s.presentationLog[0] }, lookup)).toThrow(/not in the wallet log/);
  });
});

describe("ikinci inceleme 0.8.3 — PBKDF2 alt sınırı (WL4, ADR-0027 K1)", () => {
  const pw = "doğru-parola-123";
  const header = (jwe: string) => JSON.parse(Buffer.from(jwe.split(".")[0], "base64url").toString("utf8"));
  it("varsayılan 600 000 yineleme; 200 000'in altı dışa aktarmada reddedilir", () => {
    expect(TS10_DEFAULT_ITERATIONS).toBe(600_000);
    expect(TS10_MIN_ITERATIONS).toBe(200_000);
    expect(header(encryptTs10({ a: 1 }, pw)).p2c).toBe(600_000);
    expect(() => encryptTs10({ a: 1 }, pw, { iterations: 1000 })).toThrow(/iteration/);
    expect(() => encryptTs10({ a: 1 }, pw, { iterations: 199_999 })).toThrow(/iteration/);
    expect(() => encryptTs10({ a: 1 }, pw, { iterations: 200_000.5 })).toThrow(/iteration/);
  });
  it("içe aktarma zayıf dosyayı (1 000 yineleme) AÇMAZ; 200 000'lik eski dosyalar açılır", async () => {
    const weak = await new CompactEncrypt(new TextEncoder().encode(JSON.stringify({ ok: 1 })))
      .setProtectedHeader({ alg: "PBES2-HS256+A128KW", enc: "A128GCM" })
      .setKeyManagementParameters({ p2c: 1000 })
      .encrypt(new TextEncoder().encode(pw));
    expect(() => decryptTs10(weak, pw)).toThrow(/iteration/);
    await expect(decryptTs10Async(weak, pw)).rejects.toThrow(Ts10DecryptError);
    const old = encryptTs10({ ok: 2 }, pw, { iterations: 200_000 });
    expect(decryptTs10(old, pw)).toEqual({ ok: 2 });
  });
});
