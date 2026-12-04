/**
 * Güvenlik incelemesi 2026-12-02 (cüzdan çekirdeği — protokoller): ret yanıtındaki yönlendirme adresi, yetkilendirme sunucusu
 * keşfi ve denetimi, AB PID mdoc docType'ı, ZK kopyası türüyle kayıt denetimi, onay ekranındaki amaç, TS10 dışa aktarımında
 * doğrulayıcı kaydı, kimlik onayından sonra yeni zaman.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryKeyStore, SoftwareKeyProvider } from "./keys.js";
import { completeAuthorized, startAuthorized, type AuthStart } from "./authcode.js";
import { PRE_AUTH_GRANT, redeem, type IssuerMetadata } from "./oid4vci.js";
import { checkRp, declineRequest, matchDcql, type Match, type RpRecord, type VpRequest } from "./oid4vp.js";
import { ts10LookupFromTrust } from "./ts10.js";
import { IDENTITY_VCT, ZK_COPY_VCT } from "./directory.js";
import type { Http } from "./http.js";
import type { StoredCredential } from "./store.js";
import type { WuaRecord } from "./wua.js";

const payloadOf = (jwt: string) =>
  JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString("utf8")) as Record<string, unknown>;

describe("declineRequest — doğrulayıcının redirect_uri'si respond'daki kuralla", () => {
  const req = { responseUri: "https://verify.example/vp/response", state: "s" };
  const answer =
    (redirect: unknown): Http =>
    async () => ({ status: 200, text: async () => JSON.stringify({ redirect_uri: redirect }) });
  it("https ve cüzdanın kendi geri dönüş adresi döner; başka şema, genel http, dizgi olmayan değer yok sayılır", async () => {
    expect((await declineRequest(req, answer("https://verify.example/done"))).redirectUri).toBe(
      "https://verify.example/done",
    );
    for (const bad of [
      "javascript:alert(1)",
      "intent://x#Intent;end",
      "other-app://x",
      "http://evil.example/x",
      42,
      {},
    ])
      expect(await declineRequest(req, answer(bad))).toEqual({ status: 200, redirectUri: undefined });
    const own = "tamga-wallet://idv/cb";
    expect((await declineRequest(req, answer(`${own}?error=access_denied`), { callbackUri: own })).redirectUri).toBe(
      `${own}?error=access_denied`,
    );
    expect((await declineRequest(req, answer("other-app://x"), { callbackUri: own })).redirectUri).toBeUndefined();
    // yerel geliştirme yalnız açık izinle ve yalnız yerel adrese
    const lan = "http://192.168.1.20:4004/done";
    expect((await declineRequest(req, answer(lan))).redirectUri).toBeUndefined();
    expect((await declineRequest(req, answer(lan), { allowLocalDevHost: true })).redirectUri).toBe(lan);
  });
});

describe("cüzdan başlatmalı belge alma — yetkilendirme sunucusu keşfi ve denetimi", () => {
  const ISS = "https://issuer.example/uni";
  const md = (extra: Record<string, unknown> = {}) =>
    ({
      credential_issuer: ISS,
      credential_endpoint: `${ISS}/credential`,
      credential_configurations_supported: { "urn:x:1": { format: "dc+sd-jwt", vct: "urn:x:1" } },
      ...extra,
    }) as unknown as IssuerMetadata;
  const asMd = (base: string, extra: Record<string, unknown> = {}) => ({
    issuer: base,
    pushed_authorization_request_endpoint: `${base}/par`,
    authorization_endpoint: `${base}/authorize`,
    token_endpoint: `${base}/token`,
    ...extra,
  });
  async function run(metadata: IssuerMetadata, asMeta: Record<string, unknown>, issuer = ISS) {
    const keys = new SoftwareKeyProvider(new MemoryKeyStore());
    await keys.generate("wia");
    const wua = { jwt: "h.p.s", sub: "wallet-instance", exp: 2_000_000_000, keyRef: "wia" } as WuaRecord;
    const calls: Array<{ url: string; headers?: Record<string, string> }> = [];
    const http: Http = async (url, init) => {
      calls.push({ url, headers: init?.headers });
      if (url.includes("/.well-known/oauth-authorization-server"))
        return { status: 200, text: async () => JSON.stringify(asMeta) };
      if (url.endsWith("/par")) return { status: 201, text: async () => JSON.stringify({ request_uri: "urn:par:1" }) };
      throw new Error(`beklenmeyen istek ${url}`);
    };
    const r = await startAuthorized({
      issuer,
      vct: "urn:x:1",
      redirectUri: "tamga-wallet://cb",
      keys,
      http,
      wua,
      randomBytes: (n) => new Uint8Array(n).fill(7),
      now: 1_800_000_000,
      metadata,
    }).catch((e: Error) => e);
    return { r, calls };
  }

  it("metadata'nın issuer'ı sorulan sunucu değilse ret, PAR gönderilmez (RFC 8414 §3.3)", async () => {
    for (const issuer of ["https://evil.example", undefined]) {
      const { r, calls } = await run(md(), asMd(ISS, { issuer }));
      expect(String((r as Error).message)).toMatch(/issuer mismatch/);
      expect(calls.some((c) => c.url.endsWith("/par"))).toBe(false);
    }
  });

  it("PAR / yetki / belirteç ucu genel http ise ret; kimlik sunumu ve istemci kanıtı açık kanala gitmez", async () => {
    for (const [field, url] of [
      ["pushed_authorization_request_endpoint", "http://issuer.example/uni/par"],
      ["authorization_endpoint", "http://issuer.example/uni/authorize"],
      ["token_endpoint", "http://issuer.example/uni/token"],
      ["token_endpoint", "javascript:x"],
    ] as const) {
      const { r, calls } = await run(md(), asMd(ISS, { [field]: url }));
      expect(String((r as Error).message)).toContain(`${field} must use https`);
      expect(calls.some((c) => c.url.endsWith("/par"))).toBe(false);
    }
  });

  it("kurum yetkiyi ayrı sunucuya devretmişse (authorization_servers) onun metadata'sı ve PAR'ı kullanılır; PoP aud o sunucu", async () => {
    const AS = "https://login.example";
    const { r, calls } = await run(md({ authorization_servers: [AS] }), asMd(AS));
    expect((r as AuthStart).requestUri).toBe("urn:par:1");
    expect((r as AuthStart).authorizeUrl.startsWith(`${AS}/authorize?`)).toBe(true);
    expect(calls.map((c) => c.url)).toEqual([`${AS}/.well-known/oauth-authorization-server`, `${AS}/par`]);
    expect(payloadOf(calls[1].headers!["oauth-client-attestation-pop"]).aud).toBe(AS);
  });

  it("http yetkilendirme sunucusu listelenmişse ret (ön yetkili akışta da)", async () => {
    const { r, calls } = await run(
      md({ authorization_servers: ["http://login.example"] }),
      asMd("http://login.example"),
    );
    expect(String((r as Error).message)).toMatch(/authorization server must use https/);
    expect(calls).toEqual([]);
    const keys = new SoftwareKeyProvider(new MemoryKeyStore());
    const seen: string[] = [];
    await expect(
      redeem({
        offer: {
          credential_issuer: ISS,
          credential_configuration_ids: ["urn:x:1"],
          grants: { [PRE_AUTH_GRANT]: { "pre-authorized_code": "c" } },
        },
        txCode: "1",
        keys,
        http: async (url) => (seen.push(url), { status: 404, text: async () => "" }),
        metadata: md({ authorization_servers: ["http://login.example"] }),
        now: 1_800_000_000,
      }),
    ).rejects.toThrow(/authorization server must use https/);
    expect(seen).toEqual([]);
  });

  it("ön yetkili akış: https sunucunun metadata'sındaki http belirteç ucu ret", async () => {
    const keys = new SoftwareKeyProvider(new MemoryKeyStore());
    await expect(
      redeem({
        offer: {
          credential_issuer: ISS,
          credential_configuration_ids: ["urn:x:1"],
          grants: { [PRE_AUTH_GRANT]: { "pre-authorized_code": "c" } },
        },
        txCode: "1",
        keys,
        http: async () => ({
          status: 200,
          text: async () => JSON.stringify({ issuer: ISS, token_endpoint: "http://issuer.example/uni/token" }),
        }),
        metadata: md({ authorization_servers: [ISS] }),
        now: 1_800_000_000,
      }),
    ).rejects.toThrow(/token_endpoint must use https/);
  });

  it("yerel geliştirme: http kurumun yerel http sunucu ve uçları kabul", async () => {
    const LAN = "http://192.168.1.20:4006";
    const { r } = await run(
      { ...md(), credential_issuer: LAN, credential_endpoint: `${LAN}/credential` } as IssuerMetadata,
      asMd(LAN),
      LAN,
    );
    expect((r as AuthStart).requestUri).toBe("urn:par:1");
  });
});

describe("kimlik onayı (ADR-0080) sonrasında yeni zaman", () => {
  afterEach(() => vi.useRealTimers());
  it("kişi onay ekranında 10 dakika kalırsa onay isteğinin DPoP ve istemci kanıtı yeni zamanla imzalanır", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const T = Date.UTC(2027, 0, 1);
    vi.setSystemTime(T);
    const AS = "https://id.tamga.network";
    const keys = new SoftwareKeyProvider(new MemoryKeyStore());
    await keys.generate("wua.k");
    const wua = { jwt: "wia", sub: "inst-1", exp: 2_000_000_000, keyRef: "wua.k" } as WuaRecord;
    const calls: Array<{ url: string; headers?: Record<string, string> }> = [];
    const http: Http = async (url, init) => {
      calls.push({ url, headers: init?.headers });
      if (url.endsWith("/token"))
        return {
          status: 200,
          text: async () =>
            JSON.stringify({
              access_token: "at",
              identity_confirmation: {
                required: true,
                summary: {},
                token: "t",
                endpoint: `${AS}/identity-confirmation`,
              },
            }),
        };
      if (url.endsWith("/identity-confirmation")) return { status: 200, text: async () => "{}" };
      throw new Error("credential-step");
    };
    await completeAuthorized({
      start: {
        issuer: AS,
        vct: IDENTITY_VCT,
        redirectUri: "tamga-wallet://idv/cb",
        state: "st",
        pkce: { verifier: "v", challenge: "c" },
        requestUri: "urn:x",
        authorizeUrl: `${AS}/authorize`,
        metadata: {} as never,
        as: { issuer: AS, token_endpoint: `${AS}/token` },
      },
      callbackUrl: "tamga-wallet://idv/cb?code=c&state=st",
      keys,
      http,
      wua,
      randomBytes: (n) => new Uint8Array(n).fill(1),
      confirmIdentity: async () => (vi.setSystemTime(T + 600_000), true),
    }).catch(() => {});
    const tok = calls.find((c) => c.url.endsWith("/token"))!;
    const conf = calls.find((c) => c.url.endsWith("/identity-confirmation"))!;
    const t0 = T / 1000;
    expect(payloadOf(tok.headers!.dpop).iat).toBe(t0);
    expect(payloadOf(conf.headers!.dpop).iat).toBe(t0 + 600);
    expect(payloadOf(conf.headers!["oauth-client-attestation-pop"]).iat).toBe(t0 + 600);
  });
});

const NOW = 1_800_000_000;
const stored = (extra: Partial<StoredCredential>): StoredCredential =>
  ({
    id: "c",
    vct: IDENTITY_VCT,
    typeName: "T",
    issuer: "https://i",
    issuerId: "0x1",
    leafFingerprint: "f",
    iat: NOW - 10,
    exp: NOW + 86400,
    claims: { given_name: "A", family_name: "Y", age_over_18: true },
    disclosureNames: [],
    copies: [{ keyRef: "k0", cnf: {}, combined: "", usedBy: [], mdoc: "m" }],
    receivedAt: NOW,
    ...extra,
  }) as StoredCredential;

describe("AB PID mdoc — docType eşlemesi (urn:eudi:pid:1 ↔ eu.europa.ec.eudi.pid.1)", () => {
  it("standart docType'la gelen mso_mdoc sorgusu PID'i bulur; SD-JWT vct'siyle docType sorgusu bulmaz", () => {
    const pid = stored({ vct: "urn:eudi:pid:1" });
    const q = (doctype: string) => ({
      credentials: [
        {
          id: "pid",
          format: "mso_mdoc" as const,
          meta: { doctype_value: doctype },
          claims: [{ path: ["eu.europa.ec.eudi.pid.1", "given_name"] }],
        },
      ],
    });
    const ok = matchDcql(q("eu.europa.ec.eudi.pid.1") as never, [pid], { now: NOW });
    expect(ok.matches.map((m) => m.queryId)).toEqual(["pid"]);
    expect(matchDcql(q("urn:eudi:pid:1") as never, [pid], { now: NOW }).matches).toEqual([]);
  });
});

describe("onay ekranı (checkRp) — sunulan türün ve isteği karşılayan kullanımın kaydı", () => {
  const rp: RpRecord = {
    client_id: "x509_hash:abc",
    dns_name: "verify.example",
    legal_name: "Verify",
    status: "ACTIVE",
    access_cert_fingerprint_sha256: "fp",
    scopes: [
      {
        scope_id: "signup",
        purpose: "Website sign-up",
        vct: IDENTITY_VCT,
        claims: ["given_name", "family_name"],
        valid_from: "2026-01-01T00:00:00Z",
        valid_until: null,
        privacy_policy_uri: "https://verify.example/signup-privacy",
      },
      {
        scope_id: "age-18",
        purpose: "Age check (18+)",
        vct: IDENTITY_VCT,
        claims: ["age_over_18"],
        valid_from: "2026-01-01T00:00:00Z",
        valid_until: null,
        privacy_policy_uri: "https://verify.example/age-privacy",
      },
      {
        scope_id: "age-18-zk",
        purpose: "Age check (18+, zero-knowledge)",
        vct: ZK_COPY_VCT,
        format: "mso_mdoc_zk",
        claims: ["age_over_18"],
        valid_from: "2026-01-01T00:00:00Z",
        valid_until: null,
      },
    ],
  } as unknown as RpRecord;
  const req = { leafFingerprint: "fp", clientId: rp.client_id, nonce: "n" } as unknown as VpRequest;
  const nowMs = (NOW * 1000) as never;

  it("yaş isteği yaş kullanımının amacını ve gizlilik politikasını gösterir (ilk kullanımınkini değil)", () => {
    const m: Match = { queryId: "q", credential: stored({}), requested: ["age_over_18"], format: "dc+sd-jwt" };
    const r = checkRp(rp, req, m, nowMs);
    expect(r).toMatchObject({ purpose: "Age check (18+)", privacyPolicy: "https://verify.example/age-privacy" });
    expect(r.overAsk).toEqual([]);
    const signup = checkRp(rp, req, { ...m, requested: ["given_name", "family_name"] }, nowMs);
    expect(signup.purpose).toBe("Website sign-up");
  });

  it("ZK isteği ZK kopyası türündeki kayıtla karşılaştırılır: doğru kayıtlı doğrulayıcıda fazla istek yok", () => {
    const m: Match = {
      queryId: "q",
      credential: stored({ zk: { docType: ZK_COPY_VCT } as never }),
      requested: ["age_over_18"],
      format: "mso_mdoc_zk",
      namespace: "tamga.id.1",
    };
    const r = checkRp(rp, req, m, nowMs);
    expect(r).toMatchObject({ purpose: "Age check (18+, zero-knowledge)", scopeClaims: ["age_over_18"], overAsk: [] });
  });
});

describe("TS10 dışa aktarımı — günlükteki doğrulayıcı kimliği dns_name", () => {
  it("kayıtlı doğrulayıcı dns_name ile bulunur (ad, amaç, denetim makamı); client_id biçimli kimlik kayıt kimliğiyle", () => {
    const rec = {
      trade_name: "Verify",
      identifiers: [{ scheme: "TR-VKN", value: "1234567890" }],
      scopes: [
        { vct: IDENTITY_VCT, purpose: "Website sign-up", claims: ["given_name", "family_name"] },
        { vct: IDENTITY_VCT, purpose: "Age check", claims: ["age_over_18"] },
      ],
      supervisory_authority: { name: "KVKK", country: "TR", email: "dpa@example" },
    };
    const lookup = ts10LookupFromTrust(
      {
        relyingParty: (id) => (id === "x509_hash:abc" ? rec : null),
        relyingPartyByDnsName: (dns) => (dns === "verify.example" ? rec : null),
        issuer: () => null,
      },
      "https://trust.example/tl-tr.jws",
    );
    const byDns = lookup.relyingParty!("verify.example", IDENTITY_VCT, ["age_over_18"]);
    expect(byDns).toMatchObject({ name: "Verify", dpaName: "KVKK", purpose: [{ lang: "en", content: "Age check" }] });
    expect(byDns?.identifier?.identifier).toBe("1234567890");
    expect(lookup.relyingParty!("x509_hash:abc", IDENTITY_VCT)?.name).toBe("Verify");
    expect(lookup.relyingParty!("unknown.example", IDENTITY_VCT)).toBeUndefined();
    // amaç isteği karşılayan kullanımdan; alan verilmezse türdeki ilk kullanım
    expect(lookup.relyingParty!("verify.example", IDENTITY_VCT, ["given_name"])?.purpose?.[0].content).toBe(
      "Website sign-up",
    );
    expect(lookup.relyingParty!("verify.example", IDENTITY_VCT)?.purpose?.[0].content).toBe("Website sign-up");
  });
});
