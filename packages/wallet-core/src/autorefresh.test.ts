/** ADR-0023 K1: eşik (kalan kopya / kalan süre), rastgele gecikme, iptal edilen belgede yenileme yok, teknik alanlar sayılmaz. */
import { describe, it, expect } from "vitest";
import {
  REFRESH_JITTER_MAX_SEC,
  REFRESH_UPDATE_RETRY_SEC,
  acceptRefreshUpdate,
  autoRefreshCredential,
  declineRefreshUpdate,
  changedClaimNames,
  refreshThresholdReached,
  scheduleRefreshes,
} from "./autorefresh.js";
import { removeCredential, supersedeCredential, type StoredCredential, type WalletState } from "./store.js";
import { AUTH_REQUIRED, SoftwareKeyProvider, MemoryKeyStore, type KeyProvider } from "./keys.js";

const now = 1_800_000_000;
const cred = (used: number, exp: number, extra: Partial<StoredCredential> = {}): StoredCredential =>
  ({
    id: "c",
    vct: "v",
    typeName: "T",
    issuer: "https://i",
    issuerId: "0x1",
    leafFingerprint: "f",
    iat: now - 10,
    exp,
    claims: {},
    disclosureNames: [],
    copies: Array.from({ length: 10 }, (_, i) => ({
      keyRef: `k${i}`,
      cnf: {},
      combined: "",
      usedBy: i < used ? ["rp"] : [],
    })),
    receivedAt: now,
    refresh: {
      token: "t",
      tokenEndpoint: "https://i/token",
      dpopRef: "d",
      dpopJwk: {} as never,
      unusedTrigger: 2,
      lifetimeTrigger: 7 * 86400,
    },
    ...extra,
  }) as StoredCredential;
const st = (c: StoredCredential) => ({ credentials: [c] }) as unknown as WalletState;

describe("sessiz yenileme zamanlaması", () => {
  it("eşik: 2 kopya kalınca ya da bitişe 7 gün kala", () => {
    expect(refreshThresholdReached(cred(7, now + 60 * 86400), now)).toBe(false);
    expect(refreshThresholdReached(cred(8, now + 60 * 86400), now)).toBe(true);
    expect(refreshThresholdReached(cred(0, now + 6 * 86400), now)).toBe(true);
  });
  it("iptal edilen ya da bağı olmayan belge yenilenmez", () => {
    expect(refreshThresholdReached(cred(9, now + 86400, { status: { value: "revoked", checkedAt: now } }), now)).toBe(
      false,
    );
    expect(refreshThresholdReached(cred(9, now + 86400, { refresh: undefined }), now)).toBe(false);
  });
  it("rastgele gecikme: önce zamanlanır, zamanı gelince hazır olur", () => {
    const a = scheduleRefreshes(st(cred(8, now + 60 * 86400)), now, () => 0.5);
    const dueAt = a.state.credentials[0].refresh!.dueAt!;
    expect(dueAt).toBe(now + Math.floor(0.5 * REFRESH_JITTER_MAX_SEC));
    expect(a.due).toEqual([]);
    expect(scheduleRefreshes(a.state, dueAt).due).toEqual(["c"]);
    // bir kez zamanlanan yeniden zamanlanmaz
    expect(scheduleRefreshes(a.state, now + 1, () => 0.9).state.credentials[0].refresh!.dueAt).toBe(dueAt);
  });
  it("a3: istemsiz anahtar görünümü doğrulama beklerse (auth_required) tur sessizce atlanır — iptal sayılmaz, istisna yok", async () => {
    const quiet: KeyProvider = {
      generate: async () => ({ kty: "EC", crv: "P-256", x: "", y: "" }),
      publicKey: async () => null,
      sign: async () => {
        throw Object.assign(new Error("key use requires device authentication"), { code: AUTH_REQUIRED });
      },
      delete: async () => {},
      attestation: async () => ({ storage: "software", level: "W1", platform: "test" }),
    };
    let calls = 0;
    const r = await autoRefreshCredential({
      receive: { trust: "none" },
      state: st(cred(9, now + 86400)),
      credentialId: "c",
      keys: quiet,
      http: async () => {
        calls++;
        return { status: 500, text: async () => "{}" };
      },
      wua: { jwt: "w", keyRef: "wia.x" } as never,
      randomBytes: (n) => new Uint8Array(n),
      now,
    });
    expect(r).toMatchObject({ ok: false, revoked: false, removedKeyRefs: [] });
    expect(calls).toBe(0); // imza atılamadı → ağa hiç gidilmedi
  });

  it("a3: belge anahtarı doğrulama bekliyorsa belirteç değişimi YAPILMAZ (tek kullanımlık belirteç harcanmaz)", async () => {
    const inner = new SoftwareKeyProvider(new MemoryKeyStore());
    await inner.generate("d");
    await inner.generate("wia.x");
    // protokol anahtarları (DPoP, WIA) istemsiz imzalar; belge anahtarı politikasındaki her yeni anahtar doğrulama bekler
    const quiet: KeyProvider = {
      generate: (ref) => inner.generate(ref),
      publicKey: (ref) => inner.publicKey(ref),
      delete: (ref) => inner.delete(ref),
      attestation: () => inner.attestation(),
      sign: async (ref, d) => {
        if (ref !== "d" && ref !== "wia.x") throw Object.assign(new Error("auth"), { code: AUTH_REQUIRED });
        return inner.sign(ref, d);
      },
    };
    const urls: string[] = [];
    const r = await autoRefreshCredential({
      receive: { trust: "none" },
      state: st(cred(9, now + 86400)),
      credentialId: "c",
      keys: quiet,
      http: async (url) => {
        urls.push(url);
        return { status: 200, text: async () => JSON.stringify({ access_token: "a", refresh_token: "t2" }) };
      },
      wua: { jwt: "w", keyRef: "wia.x" } as never,
      randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n)),
      now,
    });
    expect(r).toMatchObject({ ok: false, revoked: false, reason: "auth_required" });
    expect(urls).toEqual([]); // token uç noktasına hiç gidilmedi
    expect(r.state.credentials[0].refresh!.token).toBe("t");
  });

  it("C6-K1: güven kaynağı verilmezse yenileme AĞA ÇIKMADAN reddedilir (belirteç harcanmaz)", async () => {
    const keys = new SoftwareKeyProvider(new MemoryKeyStore());
    await keys.generate("d");
    const urls: string[] = [];
    const run = autoRefreshCredential as unknown as (p: unknown) => Promise<unknown>;
    await expect(
      run({
        state: st(cred(9, now + 86400)),
        credentialId: "c",
        keys,
        http: async (url: string) => {
          urls.push(url);
          return { status: 200, text: async () => "{}" };
        },
        wua: { jwt: "w", keyRef: "d" },
        randomBytes: (n: number) => crypto.getRandomValues(new Uint8Array(n)),
        now,
      }),
    ).rejects.toThrow(/trust source missing/);
    expect(urls).toEqual([]);
  });

  it("değişimden sonra imza düşerse yeni yenileme belirteci ve DPoP anahtarı KORUNUR (bağ kopmaz)", async () => {
    const inner = new SoftwareKeyProvider(new MemoryKeyStore());
    await inner.generate("d");
    await inner.generate("wia.x");
    let probed = false;
    const keys: KeyProvider = {
      generate: (ref) => inner.generate(ref),
      publicKey: (ref) => inner.publicKey(ref),
      delete: (ref) => inner.delete(ref),
      attestation: () => inner.attestation(),
      sign: async (ref, d) => {
        if (ref.startsWith("probe.")) probed = true;
        // ön denemeden sonra pencere kapandı: kopya proof imzası düşer
        else if (ref !== "d" && ref !== "wia.x") throw Object.assign(new Error("auth"), { code: AUTH_REQUIRED });
        return inner.sign(ref, d);
      },
    };
    const http = async (url: string) => {
      if (url === "https://i/token")
        return {
          status: 200,
          text: async () => JSON.stringify({ access_token: "a", refresh_token: "t2" }),
        };
      if (url === "https://i/nonce") return { status: 200, text: async () => JSON.stringify({ c_nonce: "n" }) };
      return {
        status: 200,
        text: async () =>
          JSON.stringify({
            credential_issuer: "https://i",
            credential_endpoint: "https://i/credential",
            nonce_endpoint: "https://i/nonce",
            credential_configurations_supported: { v: { format: "dc+sd-jwt", vct: "v" } },
          }),
      };
    };
    const r = await autoRefreshCredential({
      receive: { trust: "none" },
      state: st(cred(9, now + 86400)),
      credentialId: "c",
      keys,
      http,
      wua: { jwt: "w", keyRef: "wia.x" } as never,
      randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n)),
      now,
    });
    expect(probed).toBe(true);
    expect(r).toMatchObject({ ok: false, revoked: false, reason: "auth_required", removedKeyRefs: [] });
    expect(r.state.credentials[0].refresh!.token).toBe("t2"); // döndürülen belirteç saklandı
    expect(await inner.publicKey("d")).not.toBeNull(); // DPoP anahtarı silinmedi
  });

  it("denetim turu D: belirteç döndürüldükten sonra kurumun gönderdiği kopya alınamazsa istisna yok — yeni belirteç saklanır, yeni kopya anahtarları silinir", async () => {
    const keys = new SoftwareKeyProvider(new MemoryKeyStore());
    await keys.generate("d");
    await keys.generate("wia.x");
    const http = async (url: string, init?: { body?: string }) => {
      if (url === "https://i/token")
        return { status: 200, text: async () => JSON.stringify({ access_token: "a", refresh_token: "t2" }) };
      if (url === "https://i/nonce") return { status: 200, text: async () => JSON.stringify({ c_nonce: "n" }) };
      if (url === "https://i/credential") {
        // kopya sayısı kadar yanıt, ama hiçbiri geçerli belge değil (alma adımı reddeder)
        const n = (JSON.parse(init?.body ?? "{}") as { proofs?: { jwt?: string[] } }).proofs?.jwt?.length ?? 1;
        return {
          status: 200,
          text: async () => JSON.stringify({ credentials: Array.from({ length: n }, () => ({ credential: "bozuk" })) }),
        };
      }
      return {
        status: 200,
        text: async () =>
          JSON.stringify({
            credential_issuer: "https://i",
            credential_endpoint: "https://i/credential",
            nonce_endpoint: "https://i/nonce",
            credential_configurations_supported: { v: { format: "dc+sd-jwt", vct: "v" } },
          }),
      };
    };
    const generated: string[] = [];
    const tracked: KeyProvider = {
      generate: async (ref) => (generated.push(ref), keys.generate(ref)),
      publicKey: (ref) => keys.publicKey(ref),
      delete: (ref) => keys.delete(ref),
      attestation: () => keys.attestation(),
      sign: (ref, d) => keys.sign(ref, d),
    };
    const r = await autoRefreshCredential({
      receive: { trust: "none" },
      state: st(cred(9, now + 86400)),
      credentialId: "c",
      keys: tracked,
      http: http as never,
      wua: { jwt: "w", keyRef: "wia.x" } as never,
      randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n)),
      now,
    });
    expect(r).toMatchObject({ ok: false, revoked: false });
    expect(r.state.credentials[0].refresh!.token).toBe("t2"); // döndürülen belirteç saklandı
    expect(generated.length).toBeGreaterThan(0);
    for (const ref of generated) expect(await keys.publicKey(ref)).toBeNull(); // yetim kopya anahtarı kalmaz
    expect(await keys.publicKey("d")).not.toBeNull(); // DPoP anahtarı silinmedi
  });

  it("güvenlik incelemesi 2026-12-02: belge imzalı türle saklıysa yenileme isteği o türü ilan eden yapılandırma kimliğiyle", async () => {
    const keys = new SoftwareKeyProvider(new MemoryKeyStore());
    await keys.generate("d");
    await keys.generate("wia.x");
    const asked: string[] = [];
    const http = async (url: string, init?: { body?: string }) => {
      if (url === "https://i/token")
        return { status: 200, text: async () => JSON.stringify({ access_token: "a", refresh_token: "t2" }) };
      if (url === "https://i/nonce") return { status: 200, text: async () => JSON.stringify({ c_nonce: "n" }) };
      if (url === "https://i/credential") {
        asked.push(
          (JSON.parse(init?.body ?? "{}") as { credential_configuration_id: string }).credential_configuration_id,
        );
        return { status: 400, text: async () => JSON.stringify({ error: "invalid_request" }) };
      }
      return {
        status: 200,
        text: async () =>
          JSON.stringify({
            credential_issuer: "https://i",
            credential_endpoint: "https://i/credential",
            nonce_endpoint: "https://i/nonce",
            credential_configurations_supported: {
              pid_mdoc: { format: "mso_mdoc", doctype: "eu.europa.ec.eudi.pid.1" },
              pid_sd_jwt: { format: "dc+sd-jwt", vct: "urn:eudi:pid:1" },
            },
          }),
      };
    };
    await autoRefreshCredential({
      receive: { trust: "none" },
      state: st(cred(9, now + 86400, { vct: "urn:eudi:pid:1" })),
      credentialId: "c",
      keys,
      http: http as never,
      wua: { jwt: "w", keyRef: "wia.x" } as never,
      randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n)),
      now,
    });
    expect(asked).toEqual(["pid_sd_jwt"]);
  });

  it("değişen alanlar: teknik alanlar (cnf, iat, exp …) sayılmaz", () => {
    expect(
      changedClaimNames(
        { iat: 1, cnf: { a: 1 }, programme_title: "A" },
        { iat: 2, cnf: { a: 2 }, programme_title: "B" },
      ),
    ).toEqual(["programme_title"]);
  });
});

describe("ADR-0060 K2: invalid_grant ile bağ kalkınca örnek anahtarı", () => {
  const invalidGrant = async () => ({
    status: 400,
    text: async () => JSON.stringify({ error: "invalid_grant", error_description: "x" }),
  });
  async function run(state: WalletState) {
    const keys = new SoftwareKeyProvider(new MemoryKeyStore());
    await keys.generate("d");
    await keys.generate("inst.1");
    return autoRefreshCredential({
      receive: { trust: "none" },
      state,
      credentialId: "c",
      keys,
      http: invalidGrant,
      wua: { jwt: "w", keyRef: "inst.1" } as never,
      randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n)),
      now,
    });
  }
  const bound = (id: string) =>
    cred(9, now + 86400, { id, refresh: { ...cred(0, 0).refresh!, instanceKeyRef: "inst.1" } });

  it("başka yerde kullanılmıyorsa silinecekler listesine girer (yetim anahtar kalmaz)", async () => {
    const r = await run(st(bound("c")));
    expect(r).toMatchObject({ ok: false, revoked: true });
    expect(r.removedKeyRefs).toEqual(["d", "inst.1"]);
    expect(r.state.credentials[0].refresh).toBeUndefined();
  });
  it("başka belgenin bağında ya da cüzdanın WIA'sında kullanılıyorsa silinmez", async () => {
    const other = { credentials: [bound("c"), bound("c2")] } as unknown as WalletState;
    expect((await run(other)).removedKeyRefs).toEqual(["d"]);
    const withWia = { credentials: [bound("c")], wua: { keyRef: "inst.1" } } as unknown as WalletState;
    expect((await run(withWia)).removedKeyRefs).toEqual(["d"]);
  });
});

describe("ADR-0023 K3 eki (AR5): içerik değişen yenileme kişinin onayını bekler", () => {
  const fresh = (id: string, exp = now + 90 * 86400): StoredCredential => {
    const c = cred(0, exp, { id, claims: { family_name: "Yeni" } });
    return {
      ...c,
      copies: c.copies.map((k) => ({ ...k, keyRef: `${id}.${k.keyRef}` })),
      refresh: { ...c.refresh!, token: "donmus" },
    };
  };
  const held = (extra: Partial<StoredCredential> = {}) =>
    cred(8, now + 60 * 86400, {
      claims: { family_name: "Eski" },
      refresh: { ...cred(0, 0).refresh!, token: "guncel", dueAt: now - 1 },
      pendingUpdate: { credential: fresh("n"), changed: ["family_name"], receivedAt: now },
      ...extra,
    });
  const state = (c: StoredCredential, more: Partial<WalletState> = {}) =>
    ({
      credentials: [c],
      settings: { pinned: ["c"] },
      passes: [{ credentialId: "c", keyRef: "k0" }],
      ...more,
    }) as unknown as WalletState;
  const pendingKeys = fresh("n").copies.map((k) => k.keyRef);

  it("beklerken eşik aşılsa da zamanlanmaz; doğrudan çağrı belirteç harcanmadan atlanır", async () => {
    expect(refreshThresholdReached(held(), now)).toBe(false);
    const http = async () => {
      throw new Error("ağa çıkılmamalı");
    };
    const r = await autoRefreshCredential({
      receive: { trust: "none" },
      state: state(held()),
      credentialId: "c",
      keys: new SoftwareKeyProvider(new MemoryKeyStore()),
      http,
      wua: { jwt: "w", keyRef: "x" } as never,
      randomBytes: (n) => new Uint8Array(n),
      now,
    });
    expect(r).toMatchObject({ ok: false, revoked: false, reason: "refresh update awaits the holder" });
  });

  it("onay: yeni hâl yerine geçer; bağ eski belgedeki güncel bağ, ağ etiketi korunur, kart ve sabitleme taşınır", () => {
    const a = acceptRefreshUpdate(state(held({ network: "sandbox" } as Partial<StoredCredential>)), "c", now);
    expect(a.newId).toBe("n");
    const neu = a.state.credentials[0];
    expect(a.state.credentials.map((c) => c.id)).toEqual(["n"]);
    expect(neu.refresh?.token).toBe("guncel");
    expect(neu.refresh?.dueAt).toBeUndefined();
    expect((neu as { network?: string }).network).toBe("sandbox");
    expect(neu.pendingUpdate).toBeUndefined();
    expect(a.state.settings.pinned).toEqual(["n"]);
    expect(a.state.passes?.[0].credentialId).toBe("n");
    // eski kopya anahtarları silinir, geçiş kartının anahtarı (k0) korunur
    expect(a.removedKeyRefs).toEqual(
      held()
        .copies.map((k) => k.keyRef)
        .filter((k) => k !== "k0"),
    );
  });

  it("onay: bekleyen hâlin süresi dolmuşsa yerine geçmez, atılır", () => {
    const a = acceptRefreshUpdate(
      state(held({ pendingUpdate: { credential: fresh("n", now - 1), changed: ["family_name"], receivedAt: now } })),
      "c",
      now,
    );
    expect(a.expired).toBe(true);
    expect(a.newId).toBeUndefined();
    expect(a.state.credentials[0].id).toBe("c");
    expect(a.state.credentials[0].pendingUpdate).toBeUndefined();
    expect(a.removedKeyRefs.sort()).toEqual([...pendingKeys].sort());
  });

  it("ret: bekleyen hâl atılır, eski belge kalır; bir hafta sonra (ama bitişten iki gün önce en geç) yeniden denenir", () => {
    const d = declineRefreshUpdate(state(held()), "c", now);
    expect(d.state.credentials[0].id).toBe("c");
    expect(d.state.credentials[0].pendingUpdate).toBeUndefined();
    expect(d.state.credentials[0].refresh?.dueAt).toBe(now + REFRESH_UPDATE_RETRY_SEC);
    expect(d.removedKeyRefs.sort()).toEqual([...pendingKeys].sort());
    // bir hafta sonra eşik hâlâ aşılmış: yeniden zamanlanmış hâliyle hazır olur
    expect(scheduleRefreshes(d.state, now + REFRESH_UPDATE_RETRY_SEC).due).toEqual(["c"]);
    const soon = declineRefreshUpdate(state(held({ exp: now + 3 * 86400 })), "c", now);
    expect(soon.state.credentials[0].refresh?.dueAt).toBe(now + 86400);
    // son iki gün: en erken bir gün sonra (her açılışta yeniden sorulmaz)
    const last = declineRefreshUpdate(state(held({ exp: now + 86400 })), "c", now);
    expect(last.state.credentials[0].refresh?.dueAt).toBe(now + 86400);
  });

  it("belge silinince ya da başka belgeyle değiştirilince bekleyen kopyaların anahtarları da silinir", () => {
    expect(removeCredential(state(held()), "c").keyRefs).toEqual(expect.arrayContaining(pendingKeys));
    const two = { ...state(held()), credentials: [held(), cred(0, now + 86400, { id: "z" })] } as WalletState;
    expect(supersedeCredential(two, "c", "z").removedKeyRefs).toEqual(expect.arrayContaining(pendingKeys));
  });
});
