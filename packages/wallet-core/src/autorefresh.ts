/**
 * ADR-0023 — sessiz kopya yenileme. Kurumun ilan ettiği eşik (kalan kopya / bitişe kalan süre) aşılınca rastgele bir gecikmeyle
 * (`dueAt`) yenileme belirteci kullanılır: DPoP (belgeye özel anahtar) + WUA ile token → yeni paket → eski belgenin yerine.
 * Geçiş kartları yeni belgeye taşınır (anahtarları silinmez). Kurum belirteci reddederse bağ kaldırılır; uyarı akışı bugünkü gibi.
 */
import { b64u } from "./b64.js";
import { assertReceiveTrust } from "./receive-trust.js";
import { readJson, type Http } from "./http.js";
import { isAuthRequired, type KeyProvider } from "./keys.js";
import { wuaForBinding, type WuaRecord } from "./wua.js";
import { wuaHeaders } from "./authcode.js";
import { dpopRequest, type DpopSigner } from "./dpop.js";
import { fetchIssuerMetadata, obtainCredential, type IssuerMetadata } from "./oid4vci.js";
import { IDENTITY_VCT } from "./directory.js";
import {
  instanceKeysInUse,
  pendingKeyRefs,
  receiveCredentials,
  type ReceiveOptions,
  type StoredCredential,
  type WalletState,
} from "./store.js";

/** ADR-0060 K2: bağı kalkan örnek anahtarı, cüzdanın WIA'sında ya da başka bir bağda kullanılmıyorsa silinir. */
const unusedKey = (state: WalletState, keyRef: string | undefined): string[] =>
  keyRef && !instanceKeysInUse(state).has(keyRef) ? [keyRef] : [];

/** Rastgele gecikme üst sınırı (sn): yenileme anı bir sunumun anına bağlanmasın (ADR-0023 K1). */
export const REFRESH_JITTER_MAX_SEC = 6 * 3600;

/** Kopya başına ya da her ihraçta değişen teknik alanlar — "değişen bilgi" sayılmaz (ISSU_59) */
export const TECHNICAL_CLAIMS = new Set([
  "iss",
  "vct",
  "vct#integrity",
  "iat",
  "exp",
  "nbf",
  "cnf",
  "status",
  "category",
]);
/** Yenilenen belgede değeri değişen, eklenen ya da kalkan kullanıcı alanları */
export function changedClaimNames(a: Record<string, unknown>, b: Record<string, unknown>): string[] {
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(
    (n) => !TECHNICAL_CLAIMS.has(n) && JSON.stringify(a[n]) !== JSON.stringify(b[n]),
  );
}

const unused = (c: StoredCredential) => c.copies.filter((k) => !k.usedBy.length).length;

/** Eşik aşıldı mı (kurumun ilan ettiği değerlerle)? */
export function refreshThresholdReached(c: StoredCredential, now: number): boolean {
  const r = c.refresh;
  // ADR-0089: kimlik belgesi kendi yolundan yenilenir (`renewIdentityCredential` — kopya sunumu gerekir)
  if (!r || c.revokedLocally || c.status?.value === "revoked" || c.vct === IDENTITY_VCT) return false;
  if (c.pendingUpdate) return false; // ADR-0023 K3 eki: yenilenmiş hâl kişinin onayını bekliyor
  if (r.unusedTrigger !== undefined && c.reuse !== "limited_time" && unused(c) <= r.unusedTrigger) return true;
  if (r.lifetimeTrigger !== undefined && c.exp !== undefined && c.exp - now <= r.lifetimeTrigger) return true;
  return false;
}

/** Eşiği aşan ve henüz zamanlanmamış belgelere rastgele `dueAt` atar; zamanı gelmiş belgelerin kimliklerini döndürür. */
export function scheduleRefreshes(
  state: WalletState,
  now: number,
  random: () => number = Math.random,
): { state: WalletState; due: string[] } {
  let changed = false;
  const credentials = state.credentials.map((c) => {
    if (!c.refresh || c.refresh.dueAt !== undefined || !refreshThresholdReached(c, now)) return c;
    changed = true;
    return { ...c, refresh: { ...c.refresh, dueAt: now + Math.floor(random() * REFRESH_JITTER_MAX_SEC) } };
  });
  const next = changed ? { ...state, credentials } : state;
  const due = next.credentials
    .filter((c) => c.refresh?.dueAt !== undefined && c.refresh.dueAt <= now && refreshThresholdReached(c, now))
    .map((c) => c.id);
  return { state: next, due };
}

export interface AutoRefreshInput {
  state: WalletState;
  credentialId: string;
  keys: KeyProvider;
  http: Http;
  wua: WuaRecord;
  /** ADR-0060: bağın istemci örneği anahtarına sağlayıcıdan taze WIA (elindeki WIA başka anahtarlıysa) */
  wuaForInstance?: (keyRef: string) => Promise<WuaRecord>;
  randomBytes: (n: number) => Uint8Array;
  now?: number;
  /** ZORUNLU (güvenlik incelemesi 2026-11-18): yeni paket `receiveCredentials` ile alınır — `trust` zorunlu (ya da açık `"none"`); ağa çıkmadan denetlenir */
  receive: ReceiveOptions;
  /** ADR-0025: yenilenen paket için de yeni anahtar kanıtı */
  keyAttestor?: (jwks: import("./keys.js").PublicJwk[]) => Promise<string>;
}
export type AutoRefreshResult =
  /** Değişen kullanıcı alanı yok: yeni paket eskinin yerine geçti (`newId`). */
  | { ok: true; pending: false; state: WalletState; newId: string; changed: string[]; removedKeyRefs: string[] }
  /**
   * ADR-0023 K3 eki (AR5): kullanıcı alanları değişti — yeni hâl eski belgenin `pendingUpdate`'inde bekliyor, eski belge yerinde ve
   * kullanılır (`pendingId` bekleyen belgenin kimliği, `state.credentials`'ta YOK; onay `acceptRefreshUpdate`, ret
   * `declineRefreshUpdate`). Ayrı kol bilerek: `newId` okuyan eski çağıran derlemede kırılır.
   */
  | { ok: true; pending: true; state: WalletState; pendingId: string; changed: string[]; removedKeyRefs: [] }
  | { ok: false; state: WalletState; revoked: boolean; reason: string; removedKeyRefs: string[] };

/**
 * Tek belgeyi sessizce yeniler. Ağ hatasında `revoked: false` (sonra yeniden denenir); kurum reddederse bağ kaldırılır.
 * Anahtar silmez: `removedKeyRefs` çağırana döner. SIRA (0.8.3 sözleşmesi, `supersedeCredential` ile aynı): çağıran önce dönen
 * `state`'i kalıcı yazar, yazma başarıyla bitince anahtarları siler — yeni kayıt diske inmeden eski kopya anahtarı silinmez.
 */
export async function autoRefreshCredential(p: AutoRefreshInput): Promise<AutoRefreshResult> {
  assertReceiveTrust(p.receive); // belirteç harcanmadan önce
  const now = p.now ?? Math.floor(Date.now() / 1000);
  const old = p.state.credentials.find((c) => c.id === p.credentialId);
  if (!old?.refresh)
    return { ok: false, state: p.state, revoked: false, reason: "no refresh binding", removedKeyRefs: [] };
  const r = old.refresh;
  const dpop: DpopSigner = { keys: p.keys, ref: r.dpopRef, jwk: r.dpopJwk };
  const skip = (reason: string, state = p.state): AutoRefreshResult => ({
    ok: false,
    state,
    revoked: false,
    reason,
    removedKeyRefs: [],
  });
  // AR5: yenilenmiş hâl kişinin onayını bekliyorsa yeni yenileme yok (eşiği atlayan çağıranlar için de — belirteç harcanmadan)
  if (old.pendingUpdate) return skip("refresh update awaits the holder");
  // a3 ön deneme (AĞA ÇIKMADAN): yeni kopya anahtarları belge anahtarı politikasında (`user_auth`) üretilir ve proof'ları
  // imzalanır. Kurumun yenileme belirteci TEK KULLANIMLIKTIR; değişimden sonra imza `auth_required` ile düşerse belirteç boşa
  // harcanırdı. Aynı politikada bir deneme anahtarıyla istemsiz imza denenir; doğrulama bekliyorsa tur ağa hiç çıkmadan atlanır.
  const probeRef = `probe.${b64u(p.randomBytes(9))}`;
  try {
    await p.keys.generate(probeRef);
    await p.keys.sign(probeRef, p.randomBytes(32));
  } catch (e) {
    return skip(isAuthRequired(e) ? "auth_required" : (e as Error).message);
  } finally {
    await p.keys.delete(probeRef).catch(() => {});
  }
  // ADR-0060: belirtecin bağlı olduğu istemci örneği anahtarının WIA'sı (ağa çıkmadan önce; alınamazsa belirteç harcanmaz)
  const wua = await wuaForBinding({ wua: p.wua, instanceKeyRef: r.instanceKeyRef, wuaForInstance: p.wuaForInstance });
  if (!wua) return skip("wallet attestation for the credential's instance key is unavailable");
  let tr;
  try {
    tr = await dpopRequest(
      p.http,
      dpop,
      r.tokenEndpoint,
      {
        method: "POST",
        headers: async () => ({
          "content-type": "application/x-www-form-urlencoded",
          ...(await wuaHeaders({ keys: p.keys, wua, aud: old.issuer, now, randomBytes: p.randomBytes })),
        }),
        body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(r.token)}`,
      },
      { now, randomBytes: p.randomBytes },
    );
  } catch (e) {
    return { ok: false, state: p.state, revoked: false, reason: (e as Error).message, removedKeyRefs: [] };
  }
  const tok = (await readJson(tr, "issuer").catch(() => ({}))) as {
    access_token?: string;
    refresh_token?: string;
    error?: string;
    error_description?: string;
  };
  if (tr.status !== 200 || !tok.access_token) {
    // invalid_grant: belirteç geçersiz ya da kurum kaynağında kayıt yok → sessiz yenileme durur (AR3); kullanıcı uyarı akışını görür
    if (tok.error === "invalid_grant") {
      const { refresh: _r, ...rest } = old;
      const state = { ...p.state, credentials: p.state.credentials.map((c) => (c.id === old.id ? rest : c)) };
      return {
        ok: false,
        state,
        revoked: true,
        reason: tok.error_description ?? "invalid_grant",
        // ADR-0060 K2: bağın örnek anahtarı da silinir (cüzdanın WIA'sında ya da başka bağda kullanılmıyorsa)
        removedKeyRefs: [r.dpopRef, ...unusedKey(state, r.instanceKeyRef)],
      };
    }
    return {
      ok: false,
      state: p.state,
      revoked: false,
      reason: tok.error_description ?? `HTTP ${tr.status}`,
      removedKeyRefs: [],
    };
  }
  // Belirteç değişimi yapıldı: kurum döndürdüyse ESKİ belirteç artık geçersiz. Bundan sonraki her hatada yeni belirteç ve DPoP
  // anahtarı SAKLANIR (silinmez) — sonraki tur / kullanıcı eylemi bunlarla sürer; aksi hâlde bağ invalid_grant ile kopar.
  const kept: WalletState =
    tok.refresh_token && tok.refresh_token !== r.token
      ? {
          ...p.state,
          credentials: p.state.credentials.map((c) =>
            c.id === old.id ? { ...c, refresh: { ...r, token: tok.refresh_token! } } : c,
          ),
        }
      : p.state;
  let out;
  try {
    const metadata = await fetchIssuerMetadata(old.issuer, p.http);
    out = await obtainCredential({
      issuer: old.issuer,
      vct: configurationIdFor(metadata, old.vct),
      metadata,
      accessToken: tok.access_token,
      keys: p.keys,
      http: p.http,
      now,
      dpop,
      randomBytes: p.randomBytes,
      refreshToken: tok.refresh_token,
      tokenEndpoint: r.tokenEndpoint,
      keyAttestor: p.keyAttestor,
      retainDpop: true, // belgeye bağlı kalıcı DPoP anahtarı: hata olsa da silinmez
      wua, // ADR-0060: yeni bağ aynı istemci örneği anahtarına
    });
  } catch (e) {
    // `auth_required` (ön denemeden sonra pencere kapandı), kurum ya da ağ hatası: iptal değil; yeni belirteç korunur
    return skip(isAuthRequired(e) ? "auth_required" : (e as Error).message, kept);
  }
  // Denetim turu D: kurumun gönderdiği kopya alınamazsa (imza, tür, kurum tutarsız) istisna atılmaz — belirteç zaten döndürüldü; yeni
  // belirteç saklanır (`kept`), bu tur için üretilen kopya anahtarları silinir (yetim kalmaz). identity-renewal.ts ile aynı kural.
  let rec;
  try {
    rec = receiveCredentials(p.state, out, { ...p.receive, typeName: old.typeName, now });
  } catch (e) {
    for (const c of out.copies) await p.keys.delete(c.keyRef).catch(() => {});
    return skip((e as Error).message, kept);
  }
  const neu = rec.credential;
  const changed = changedClaimNames(old.claims, neu.claims);
  if (changed.length) {
    // ADR-0023 K3 eki: değişen bilgi kişiye gösterilmeden eski belgenin yerine geçmez. Yeni hâl eskinin yanında bekler; kurumun
    // döndürdüğü yenileme bağı (yeni belirteç, aynı DPoP anahtarı) eski belgeye geçer — eski belirteç artık geçersiz olabilir.
    const refresh = neu.refresh ?? kept.credentials.find((c) => c.id === old.id)?.refresh;
    const state: WalletState = {
      ...rec.state,
      credentials: rec.state.credentials
        .filter((c) => c.id !== neu.id)
        .map((c) =>
          c.id === old.id
            ? { ...c, ...(refresh ? { refresh } : {}), pendingUpdate: { credential: neu, changed, receivedAt: now } }
            : c,
        ),
    };
    return { ok: true, pending: true, state, pendingId: neu.id, changed, removedKeyRefs: [] };
  }
  // Eskinin yerini al: kopya anahtarları silinir; geçiş kartları yeni belgeye taşınır ve anahtarları korunur;
  // DPoP anahtarı yeni belgeye geçer (belirteç döndürüldü, anahtar aynı)
  const passKeys = new Set((rec.state.passes ?? []).filter((x) => x.credentialId === old.id).map((x) => x.keyRef));
  const pinned = rec.state.settings.pinned;
  const state: WalletState = {
    ...rec.state,
    credentials: rec.state.credentials.filter((c) => c.id !== old.id),
    ...(rec.state.passes
      ? { passes: rec.state.passes.map((x) => (x.credentialId === old.id ? { ...x, credentialId: neu.id } : x)) }
      : {}),
    settings: {
      ...rec.state.settings,
      ...(pinned ? { pinned: pinned.map((id) => (id === old.id ? neu.id : id)) } : {}),
    },
  };
  return {
    ok: true,
    pending: false,
    state,
    newId: neu.id,
    changed,
    removedKeyRefs: old.copies.map((k) => k.keyRef).filter((k) => !passKeys.has(k)),
  };
}

/** Bekleyen yenilenmiş hâli reddeden kişiye yeniden sorulana dek süre (sn): bir hafta. */
export const REFRESH_UPDATE_RETRY_SEC = 7 * 86400;

/**
 * ADR-0023 K3 eki: kişi değişen bilgiyi gördü ve onayladı — bekleyen yeni hâl eski belgenin yerine geçer (geçiş kartları ve
 * sabitleme yeni belgeye taşınır; eski kopya anahtarları `removedKeyRefs`'te). Yenileme bağı ESKİ belgedeki güncel bağdır (beklerken
 * belirteç döndürülmüş olabilir), ağ etiketi (ADR-0038) korunur. Bekleyen hâlin süresi dolmuşsa yerine geçmez, atılır (`expired`).
 * Sıra `autoRefreshCredential` ile aynı: çağıran önce durumu kalıcı yazar, sonra anahtarları siler. Bekleyen hâl yoksa durum değişmez.
 */
export function acceptRefreshUpdate(
  state: WalletState,
  credentialId: string,
  now: number = Math.floor(Date.now() / 1000),
): { state: WalletState; newId?: string; expired?: true; removedKeyRefs: string[] } {
  const old = state.credentials.find((c) => c.id === credentialId);
  const pending = old?.pendingUpdate?.credential;
  if (!old || !pending) return { state, removedKeyRefs: [] };
  if (pending.exp !== undefined && pending.exp <= now) {
    const d = declineRefreshUpdate(state, credentialId, now, 0);
    return { ...d, expired: true };
  }
  const { refresh: _frozen, ...body } = pending;
  const binding = old.refresh ? (({ dueAt: _d, ...b }) => b)(old.refresh) : undefined;
  const neu: StoredCredential = {
    ...body,
    ...(binding ? { refresh: binding } : {}),
    ...(old.network ? { network: old.network } : {}),
  };
  const passKeys = new Set((state.passes ?? []).filter((x) => x.credentialId === old.id).map((x) => x.keyRef));
  const pinned = state.settings.pinned;
  return {
    state: {
      ...state,
      credentials: state.credentials.map((c) => (c.id === old.id ? neu : c)),
      ...(state.passes
        ? { passes: state.passes.map((x) => (x.credentialId === old.id ? { ...x, credentialId: neu.id } : x)) }
        : {}),
      settings: {
        ...state.settings,
        ...(pinned ? { pinned: pinned.map((id) => (id === old.id ? neu.id : id)) } : {}),
      },
    },
    newId: neu.id,
    removedKeyRefs: old.copies.map((k) => k.keyRef).filter((k) => !passKeys.has(k)),
  };
}

/**
 * ADR-0023 K3 eki: kişi bekleyen yeni hâli istemedi — atılır (kopya anahtarları `removedKeyRefs`'te), eski belge yerinde kalır.
 * Yenileme bağı korunur; sessiz yenileme `retryAfterSec` sonra yeniden denenir (değişiklik sürerse yine sorulur).
 */
export function declineRefreshUpdate(
  state: WalletState,
  credentialId: string,
  now: number,
  retryAfterSec = REFRESH_UPDATE_RETRY_SEC,
): { state: WalletState; removedKeyRefs: string[] } {
  const old = state.credentials.find((c) => c.id === credentialId);
  if (!old?.pendingUpdate) return { state, removedKeyRefs: [] };
  const { pendingUpdate: _p, ...rest } = old;
  // yeniden deneme belge bitmeden (bitişe iki gün kala en geç) — kişi yeniden sorulmadan belge bitmesin; ama en erken bir gün
  // sonra (son günlerde her açılışta yeniden sorulmasın). retryAfterSec 0 ise hemen (süresi dolmuş bekleyen hâlin yerine taze hâl).
  const latest = rest.exp !== undefined ? rest.exp - 2 * 86400 : Infinity;
  const retryAt = Math.max(now + Math.min(retryAfterSec, 86400), Math.min(now + retryAfterSec, latest));
  const kept: StoredCredential = rest.refresh ? { ...rest, refresh: { ...rest.refresh, dueAt: retryAt } } : rest;
  const next = { ...state, credentials: state.credentials.map((c) => (c.id === old.id ? kept : c)) };
  const inUse = new Set(next.credentials.flatMap((c) => [...c.copies.map((k) => k.keyRef), ...pendingKeyRefs(c)]));
  return { state: next, removedKeyRefs: pendingKeyRefs(old).filter((k) => !inUse.has(k)) };
}

/**
 * Saklanan belge kurumun imzaladığı türle durur (`receiveCredentials`, güvenlik incelemesi 2026-12-02); yeniden ihraç isteği
 * yapılandırma kimliğiyle yapılır. Tamga'da ikisi aynı; ayrıysa (AB PID: `urn:eudi:pid:1` ↔ kurumun yapılandırma kimliği) türü
 * ilan eden SD-JWT yapılandırması.
 */
function configurationIdFor(md: IssuerMetadata, vct: string): string {
  if (md.credential_configurations_supported[vct]) return vct;
  return (
    Object.entries(md.credential_configurations_supported).find(
      ([, c]) => c.format === "dc+sd-jwt" && c.vct === vct,
    )?.[0] ?? vct
  );
}
