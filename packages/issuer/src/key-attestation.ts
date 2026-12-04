/**
 * ADR-0025 / AB TS3 — Anahtar Kanıtı (KA, OpenID4VCI 1.0 Ek D `key_attestation`) ve cüzdan sağlayıcı iptal listesi denetimi.
 *  - KA: cüzdan sağlayıcı imzalı (`key-attestation+jwt`, OpenID4VCI 1.0 Ek D.1; x5c yaprağı güven listesindeki sağlayıcı anahtarı); `attested_keys`,
 *    `key_storage` / `user_authentication` (ISO 18045), `key_storage_status {status, exp}`.
 *  - KA'lı proof: `openid4vci-proof+jwt` başlığında `key_attestation`; proof `attested_keys[0]` ile imzalı (TS3 §2.2.2.1).
 *  - WIA `client_status` ve KA `key_storage_status` iptal durumu: sağlayıcının Token Status List'i (imzacı = sağlayıcı anahtarı).
 */
import {
  calculateJwkThumbprint,
  decodeJwt,
  decodeProtectedHeader,
  importJWK,
  importX509,
  jwtVerify,
  type JWK,
} from "jose";
import { b64ToDer, derToPem, certFingerprintSha256Hex } from "@tamga-network/core";
import {
  KEY_STORAGE_RANK,
  type KeyStorage,
  type StatusCheck,
  type StatusRef,
  type StatusValueOf,
} from "@tamga-network/trust";
import { epochSeconds, type EpochSeconds } from "@tamga-network/core/time";
import { verifyStatusListToken } from "@tamga-network/sd-jwt";

export const KA_TYP = "key-attestation+jwt"; // OpenID4VCI 1.0 Final Ek D.1
export const PROOF_TYP_KA = "openid4vci-proof+jwt";

/** ISO/IEC 18045 saldırı potansiyeli direnci → Tamga anahtar deposu sırası (politika `min_key_storage`). */
export const ISO18045_TO_STORAGE: Record<string, KeyStorage> = {
  iso_18045_basic: "software",
  "iso_18045_enhanced-basic": "tee",
  iso_18045_moderate: "secure_enclave",
  iso_18045_high: "wscd",
};
export const STORAGE_TO_ISO18045: Record<KeyStorage, string> = {
  software: "iso_18045_basic",
  tee: "iso_18045_enhanced-basic",
  secure_enclave: "iso_18045_moderate",
  strongbox: "iso_18045_moderate",
  wscd: "iso_18045_high",
};

export type { StatusCheck, StatusRef, StatusValueOf };

export interface KeyAttestationOk {
  ok: true;
  keys: JWK[];
  keyStorage: KeyStorage;
  status?: StatusRef;
  /** AB TS3 §2.4.1: sağlayıcının KA iptal durumunu koruma taahhüdünün sonu (`key_storage_status.exp`, Unix saniye) */
  statusExp?: number;
  providerFingerprint: string;
  /** İptal durumu bu doğrulamada gerçekten denetlendi mi (girişi var ve `statusOf` bir işlevdi; ADR-0056) */
  statusChecked: boolean;
}
export type KeyAttestationResult = KeyAttestationOk | { ok: false; reason: string; indeterminate?: boolean };

/**
 * KA'da `key_storage_status` (TS3 §2.4.2) politikası — WIA `clientStatus` ile aynı örüntü. `required` (varsayılan; gerçek ağ):
 * girişi olmayan KA reddedilir. `optional` (yalnız sandbox / test; OpenID uyum aracının KA'sı iptal girişi taşımaz): girişi yoksa
 * kabul edilir, iptal denetimi yapılamaz (`status` yok); giriş varsa yine denetlenir.
 */
export type KeyStorageStatusPolicy = "required" | "optional";

const statusRefOf = (o: unknown): StatusRef | undefined => {
  const s = (o as { status?: { status_list?: { idx?: unknown; uri?: unknown } } } | undefined)?.status?.status_list;
  return s && typeof s.idx === "number" && typeof s.uri === "string" ? { idx: s.idx, uri: s.uri } : undefined;
};

/** Beklenen değer (aud, nonce) boş olamaz: boş/undefined beklenti karşılaştırmayı anlamsızlaştırır (tekrar oynatma). */
const nonEmpty = (v: unknown): v is string => typeof v === "string" && v.length > 0;

/**
 * KA JWT'sini doğrular (imza, sağlayıcı anahtarı, süre, alanlar, iptal). `statusOf` ZORUNLUDUR (ADR-0056 K3; ör.
 * `WalletStatusChecker.statusOf`); `"none"` iptali bilerek denetlemez (sonuç `statusChecked: false`). `keyStorageStatus:
 * "required"` (varsayılan) iptal GİRİŞİNİN varlığını zorunlu kılar.
 */
export async function verifyKeyAttestation(
  ka: string,
  p: {
    now: EpochSeconds;
    isProviderKey: (fp: string) => "YES" | "NO" | "UNKNOWN";
    statusOf: StatusCheck;
    /** varsayılan `required` (gerçek ağ) */
    keyStorageStatus?: KeyStorageStatusPolicy;
  },
): Promise<KeyAttestationResult> {
  try {
    epochSeconds(p.now);
    if (p.statusOf !== "none" && typeof p.statusOf !== "function")
      return { ok: false, reason: 'statusOf missing: pass a status check (or "none" to skip it deliberately)' };
    const h = decodeProtectedHeader(ka);
    if (h.typ !== KA_TYP || h.alg !== "ES256" || !h.x5c?.length)
      return { ok: false, reason: "KA header (typ/alg/x5c)" };
    const leafDer = b64ToDer(h.x5c[0]);
    const fp = certFingerprintSha256Hex(leafDer);
    const tri = p.isProviderKey(fp);
    if (tri === "UNKNOWN") return { ok: false, reason: "wallet provider list UNKNOWN", indeterminate: true };
    if (tri === "NO") return { ok: false, reason: "KA signer is not a wallet provider key in the trusted list" };
    const { payload } = await jwtVerify(ka, await importX509(derToPem(leafDer), "ES256"), {
      currentDate: new Date(p.now * 1000),
    });
    const keys = payload.attested_keys as JWK[] | undefined;
    if (!Array.isArray(keys) || !keys.length) return { ok: false, reason: "KA attested_keys missing" };
    for (const k of keys)
      if (k.kty !== "EC" || k.crv !== "P-256" || "d" in k)
        return { ok: false, reason: "KA attested key is not public P-256" };
    const levels = (payload.key_storage as string[] | undefined) ?? [];
    const mapped = levels.map((l) => ISO18045_TO_STORAGE[l]).filter(Boolean) as KeyStorage[];
    if (!mapped.length) return { ok: false, reason: "KA key_storage missing or unknown" };
    // Birden çok seviye verildiyse en düşük olan esas alınır (iddia değil, garanti)
    const keyStorage = mapped.reduce((a, b) => (KEY_STORAGE_RANK[a] <= KEY_STORAGE_RANK[b] ? a : b));
    const status = statusRefOf(payload.key_storage_status);
    if (!status && (p.keyStorageStatus ?? "required") === "required")
      return { ok: false, reason: "KA key_storage_status missing (TS3 §2.4.2)" };
    const statusChecked = !!status && p.statusOf !== "none";
    if (status && p.statusOf !== "none") {
      const v = await p.statusOf(status, p.now, fp);
      if (v === "INVALID") return { ok: false, reason: "key storage revoked (KA status)" };
      if (v === "NONCOMPLIANT") return { ok: false, reason: "KA status list does not meet the profile" };
      if (v === "UNKNOWN") return { ok: false, reason: "KA status unavailable", indeterminate: true };
    }
    const se = (payload.key_storage_status as { exp?: unknown } | undefined)?.exp;
    return {
      ok: true,
      keys,
      keyStorage,
      ...(status ? { status } : {}),
      ...(typeof se === "number" && Number.isFinite(se) ? { statusExp: se } : {}),
      providerFingerprint: fp,
      statusChecked,
    };
  } catch (e) {
    return { ok: false, reason: `KA: ${(e as Error).message}` };
  }
}

/** KA'lı `jwt` proof'u: KA doğrulanır, proof `attested_keys[0]` ile imzalı, `aud` ve `nonce` eşleşir. */
export async function verifyKaProof(
  proof: string,
  p: {
    aud: string;
    nonce: string;
    now: EpochSeconds;
    isProviderKey: (fp: string) => "YES" | "NO" | "UNKNOWN";
    statusOf: StatusCheck;
    keyStorageStatus?: KeyStorageStatusPolicy;
  },
): Promise<KeyAttestationResult> {
  if (!nonEmpty(p.aud) || !nonEmpty(p.nonce)) return { ok: false, reason: "expected aud/nonce missing" };
  let h: ReturnType<typeof decodeProtectedHeader> & { key_attestation?: string };
  try {
    h = decodeProtectedHeader(proof) as typeof h;
  } catch {
    return { ok: false, reason: "proof unreadable" };
  }
  if (h.typ !== PROOF_TYP_KA || h.alg !== "ES256" || typeof h.key_attestation !== "string")
    return { ok: false, reason: "proof header (typ/alg/key_attestation)" };
  const ka = await verifyKeyAttestation(h.key_attestation, p);
  if (!ka.ok) return ka;
  try {
    const { payload } = await jwtVerify(proof, await importJWK(ka.keys[0], "ES256"), {
      audience: p.aud,
      currentDate: new Date(p.now * 1000),
    });
    if (payload.nonce !== p.nonce) return { ok: false, reason: "proof nonce mismatch" };
    if (typeof payload.iat !== "number" || Math.abs(p.now - payload.iat) > 300)
      return { ok: false, reason: "proof iat outside the window" };
  } catch (e) {
    return { ok: false, reason: `proof signature (attested_keys[0]): ${(e as Error).message}` };
  }
  return noDuplicateKeys(ka);
}

/** Aynı anahtar pakette iki kez olmasın (her kopya ayrı anahtar — PR6). */
async function noDuplicateKeys(ka: KeyAttestationOk): Promise<KeyAttestationResult> {
  const thumbs = await Promise.all(ka.keys.map((k) => calculateJwkThumbprint(k)));
  if (new Set(thumbs).size !== thumbs.length) return { ok: false, reason: "KA contains duplicate keys" };
  return ka;
}

/**
 * `attestation` proof türü (OpenID4VCI 1.0 Ek F.3; HAIP §4.5.1; CIR 2026/1731 Ek Ib TR_KA-4/TR_KA-7): proof, KA'nın kendisidir.
 * KA sağlayıcı imzalı ve güven listesindeki bir sağlayıcı anahtarıyla doğrulanır; issuer'ın c_nonce'unu KA'nın `nonce`'u taşır.
 */
export async function verifyAttestationProof(
  ka: string,
  p: {
    nonce: string;
    now: EpochSeconds;
    isProviderKey: (fp: string) => "YES" | "NO" | "UNKNOWN";
    statusOf: StatusCheck;
    keyStorageStatus?: KeyStorageStatusPolicy;
  },
): Promise<KeyAttestationResult> {
  if (!nonEmpty(p.nonce)) return { ok: false, reason: "expected nonce missing" };
  const v = await verifyKeyAttestation(ka, p);
  if (!v.ok) return v;
  let nonce: unknown;
  try {
    nonce = decodeJwt(ka).nonce;
  } catch {
    return { ok: false, reason: "KA unreadable" };
  }
  if (nonce !== p.nonce) return { ok: false, reason: "KA nonce mismatch (attestation proof)" };
  return noDuplicateKeys(v);
}

/**
 * Credential isteğindeki `proofs` nesnesi (OpenID4VCI 1.0 §8.2): tam olarak bir proof türü. `attestation` en çok bir öğe taşır.
 * Dönen `nonce` issuer'ın nonce tablosunda aranır (imza denetiminden önce ucuz ön eleme).
 */
export function readProofs(
  proofs: unknown,
  max: number,
):
  | { ok: true; kind: "jwt"; items: string[] }
  | { ok: true; kind: "attestation"; ka: string; nonce: unknown }
  | { ok: false; reason: string } {
  const o = (proofs ?? {}) as { jwt?: unknown; attestation?: unknown };
  const kinds = Object.keys(o);
  if (kinds.length !== 1) return { ok: false, reason: "proofs must contain exactly one proof type" };
  if (Array.isArray(o.attestation)) {
    if (o.attestation.length !== 1 || typeof o.attestation[0] !== "string")
      return { ok: false, reason: "proofs.attestation must contain one key attestation" };
    let nonce: unknown;
    try {
      nonce = decodeJwt(o.attestation[0]).nonce;
    } catch {
      return { ok: false, reason: "KA unreadable" };
    }
    return { ok: true, kind: "attestation", ka: o.attestation[0], nonce };
  }
  if (Array.isArray(o.jwt) && o.jwt.length >= 1 && o.jwt.length <= max && o.jwt.every((x) => typeof x === "string"))
    return { ok: true, kind: "jwt", items: o.jwt as string[] };
  return { ok: false, reason: `proofs.jwt 1..${max}` };
}

/** CIR 2026/1731 Ek Ib: WIA ve KA iptal listelerinin en az giriş sayısı. */
export const WALLET_STATUS_MIN_ENTRIES = 10_000;
/** WIA/KA iptal listesi belirtecinin varsayılan azami yaşı (saniye; `iat`'tan). Tamga Wallet sağlayıcısı 5 dakikada bir yeniden imzalar. */
export const WALLET_STATUS_MAX_TOKEN_AGE_SEC = 24 * 3600;
/**
 * İptal listesi önbelleğinin varsayılan üst sınırı (adres sayısı). Adres sağlayıcı imzalı kanıttan gelir: sınırsız önbellek her yeni
 * adresle büyürdü. Gerçek sağlayıcılar birkaç liste yayımlar; sınır bol pay bırakır.
 */
export const WALLET_STATUS_CACHE_MAX = 256;

/**
 * Cüzdan sağlayıcı iptal listesi denetleyicisi (WIA `client_status`, KA `key_storage_status`). Liste imzacısı güven listesindeki
 * bir sağlayıcı anahtarı olmalı ve kanıtı imzalayan anahtarla AYNI sağlayıcı kaydında bulunmalı (ADR-0056 K6a; kayıt bulunamazsa
 * aynı anahtar); token kısa süre önbellekte tutulur (sorgu başına indirme yok). İkinci girdi güven kaynağının iki işlevi
 * (`TrustSource.isWalletProviderKey`, `TrustSource.walletProviderOfKey`; liste yenilendikçe güncel kaynağa yönlendirin).
 */
export class WalletStatusChecker {
  private cache = new Map<string, { at: number; token: string }>();
  private minEntries: number;
  constructor(
    private fetchToken: (uri: string) => Promise<string | null>,
    private providers: {
      isWalletProviderKey(fp: string): "YES" | "NO" | "UNKNOWN";
      walletProviderOfKey(fp: string): string | null;
    },
    private maxAgeSec = 300,
    opts: {
      /**
       * CIR 2026/1731 Ek Ib: WIA/KA iptal listesi en az bu kadar giriş taşımalı (bağlanamazlık için kalabalık); azsa ve giriş
       * iptal değilse `NONCOMPLIANT` (ret). Bit açıksa liste boyu ne olursa olsun `INVALID` (0.5.2). Varsayılan `WALLET_STATUS_MIN_ENTRIES` (açık); 0 denetimi kapatır (yalnız geliştirme/test).
       */
      minEntries?: number;
      /**
       * İptal listesi belirtecinin azami yaşı (saniye, `iat`'tan): `exp` taşımayan belirteç de (draft-20'de `exp` isteğe bağlı;
       * dış sağlayıcılar) bununla sınırlı kalır, aşımda `UNKNOWN`. Varsayılan `WALLET_STATUS_MAX_TOKEN_AGE_SEC` (24 saat).
       */
      maxTokenAgeSec?: number;
      /** önbellekteki en çok adres (varsayılan `WALLET_STATUS_CACHE_MAX`); dolunca en eskisi düşer */
      maxCacheEntries?: number;
    } = {},
  ) {
    this.minEntries = opts.minEntries ?? WALLET_STATUS_MIN_ENTRIES;
    this.maxCacheEntries = Math.max(1, opts.maxCacheEntries ?? WALLET_STATUS_CACHE_MAX);
    this.maxTokenAgeSec = opts.maxTokenAgeSec ?? WALLET_STATUS_MAX_TOKEN_AGE_SEC;
    if (!(Number.isFinite(this.maxTokenAgeSec) && this.maxTokenAgeSec > 0))
      throw new RangeError("maxTokenAgeSec must be a finite positive number of seconds");
  }
  private maxTokenAgeSec: number;
  private maxCacheEntries: number;
  statusOf: StatusValueOf = async (ref, now, signerFingerprint) => {
    // ADR-0056 K6a: kanıtın imzacısı bilinmeden liste imzacısı bağlanamaz
    if (typeof signerFingerprint !== "string" || !signerFingerprint) return "UNKNOWN";
    let c = this.cache.get(ref.uri);
    // Yeni çekilen belirteç önbelleğe ancak imzası ve biçimi doğrulandıktan sonra girer (çöp gövde bellekte kalmaz)
    let fresh = false;
    if (!c || now - c.at >= this.maxAgeSec) {
      const t = await this.fetchToken(ref.uri).catch(() => null);
      if (t) {
        c = { at: now, token: t.trim() };
        fresh = true;
        this.cache.delete(ref.uri);
      } else {
        // Yenileme başarısız: önbellek penceresini aşmış eski kopya kullanılmaz — o arada yayımlanmış bir iptal, eski belirtecin
        // `exp`'ine (saatler) kadar gizli kalırdı. Sonuç UNKNOWN (belirsiz; istemci yeniden dener).
        this.cache.delete(ref.uri);
        c = undefined;
      }
    }
    if (!c) return "UNKNOWN";
    try {
      // ADR-0056 K6 + K6a: imzacı güven listesindeki bir sağlayıcı anahtarı olmalı VE kanıtı imzalayanla aynı sağlayıcı kaydında
      // (anahtar geçişinde liste geçerli kalır); kayıt bulunamıyorsa (dış liste) aynı anahtar. Değilse UNKNOWN (kabul yok).
      const att = signerFingerprint.toLowerCase();
      const attProvider = this.providers.walletProviderOfKey(att);
      const v = await verifyStatusListToken(c.token, ref.uri, now, {
        // azami yaş: `exp`'siz belirteç sonsuza dek taze sayılmaz, D4 yerine sınırlı yaşta kabul edilir
        maxAgeSec: this.maxTokenAgeSec,
        expectedSignerFingerprints: (fp) => {
          if (this.providers.isWalletProviderKey(fp) !== "YES") return false;
          if (attProvider === null) return fp.toLowerCase() === att;
          return this.providers.walletProviderOfKey(fp) === attProvider;
        },
      });
      if (fresh) {
        this.cache.set(ref.uri, c);
        while (this.cache.size > this.maxCacheEntries) this.cache.delete(this.cache.keys().next().value!);
      }
      // Bit önce okunur (0.5.2): sağlayıcının imzaladığı "iptal" beyanı liste küçük olsa da geçerlidir — iptal edilmiş birim
      // profile uymayan bir listede de iptal görünür (zincirleme iptal sürer). Bit kapalıysa küçük liste "geçerli" demeye yetmez.
      let bit: number | null;
      try {
        bit = v.bitstring.get(ref.idx);
      } catch {
        bit = null; // indeks listenin dışında
      }
      if (bit !== null && bit !== 0) return "INVALID";
      // Giriş sayısı = bayt × 8 / bit sayısı (0.8.3): 1 bit/giriş listede bayt başına 8, 2 bitte 4, 4 bitte 2, 8 bitte 1 giriş.
      // Önceki "bayt × 4" yalnız 2 bitlik listede doğruydu: 1 bitlik yeterli listeyi küçük, 4 / 8 bitlik küçük listeyi yeterli sayıyordu.
      if (v.bitstring.entries < this.minEntries) return "NONCOMPLIANT";
      return bit === 0 ? "VALID" : "UNKNOWN";
    } catch {
      return "UNKNOWN";
    }
  };
}

/** Proof başlığında `key_attestation` var mı (TS3 KA'lı proof)? */
export function hasKeyAttestation(proof: string): boolean {
  try {
    return typeof (decodeProtectedHeader(proof) as { key_attestation?: unknown }).key_attestation === "string";
  } catch {
    return false;
  }
}
/** Credential ucunda proof doğrulamasının ortak sonucu (kurum issuer'ı + kimlik servisi). */
/** `invalidNonce`: kanıttaki c_nonce bilinmiyor / süresi geçmiş / tüketilmiş → OpenID4VCI 1.0 §8.3.1.2 `invalid_nonce` (cüzdan yeni
 *  c_nonce alır); diğer başarısızlıklar `invalid_proof`. */
export type ProofCheck =
  | { ok: true; jwks: JWK[]; keyStorage?: KeyStorage }
  | { ok: false; reason: string; indeterminate?: boolean; invalidNonce?: boolean };
/** Anahtar deposu kurum politikasının alt sınırını karşılıyor mu (WL3)? */
export const meetsKeyStorage = (have: KeyStorage, min: KeyStorage) => KEY_STORAGE_RANK[have] >= KEY_STORAGE_RANK[min];

/**
 * AB ARF ISSU_12c / ISSU_12d (AB TS3 §2.4.1): zincirleme iptal yapan belge veren (Tamga'da kimlik servisi — ADR-0047 K1) belgenin
 * bitişini, verirken gördüğü WIA'nın (`client_status.exp`) ve KA'nın (`key_storage_status.exp`) iptal bakım süresinin en erken
 * sonuyla sınırlar; sağlayıcı o andan sonra birimin iptal durumunu korumayı taahhüt etmez. Bakım süresi bilinmiyorsa (eski WUA)
 * istenen bitiş değişmez.
 */
export function capToRevocationMaintenance(
  exp: number,
  maintenance: { wiaStatusExp?: number; kaStatusExp?: number },
): number {
  const ends = [maintenance.wiaStatusExp, maintenance.kaStatusExp].filter(
    (x): x is number => typeof x === "number" && Number.isFinite(x),
  );
  return ends.length ? Math.min(exp, ...ends) : exp;
}
