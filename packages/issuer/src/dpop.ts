/**
 * DPoP (RFC 9449) doğrulaması — HAIP; ARF ISSU_01. İki uç, iki işlev (ADR-0056 K5): token ucunda `verifyTokenDpop` (kanıtın
 * anahtarı belirtece bağlanacak — dönen `jkt`), kaynak (credential, nonce…) ucunda `verifyResourceDpop` (belirteç ve ona bağlı
 * anahtar ZORUNLU: aynı anahtar + belirteç özeti `ath`). Kanıt tek kullanımlıktır (`jti` tekrar önbelleği), yöntem ve adres bağlıdır.
 * İsteğe bağlı sunucu nonce'u (RFC 9449 §8–9): `nonces` verilirse kanıtta geçerli bir `nonce` aranır; yoksa sonuç
 * `useNonce: true` döner ve uç `use_dpop_nonce` hatasıyla birlikte `DPoP-Nonce` başlığını gönderir (HAIP §4).
 */
import { createHash, randomBytes } from "node:crypto";
import { calculateJwkThumbprint, compactVerify, decodeProtectedHeader, importJWK, type JWK } from "jose";
import { epochSeconds, type EpochSeconds } from "@tamga-network/core/time";

export const DPOP_TYP = "dpop+jwt";
/** Kanıtın kabul edildiği saat penceresi (sn). */
export const DPOP_MAX_AGE_SEC = 300;

/**
 * Görülen `jti` değerleri (bellekte, pencere süresince). Kesin üst sınır `max`: kanıtları herkes kendi anahtarıyla üretebildiği için
 * sınırsız büyüme bellek tüketme saldırısı olurdu. Dolunca önce süresi geçenler atılır. Süresi geçmemiş kayıt hiçbir zaman atılmaz:
 * atılsaydı kanıt seli yakalanmış bir kanıtın kaydını itip penceresi içinde yeniden oynatılmasına yol açardı. Yine doluysa yalnız
 * o istek geri çevrilir ve bu TEKRAR sayılmaz (`tryClaim` → `"full"`; DPoP sonucu `retryable: true`): çağıran geçici hata
 * (ör. 503 + Retry-After) döner, kanıt sahibi yeni kanıtla yeniden dener. Sel sürerken bu durum pencere (`DPOP_MAX_AGE_SEC`)
 * dolana dek sürebilir.
 */
export class DpopReplayCache {
  private seen = new Map<string, number>();
  constructor(private max = 50_000) {}
  /** İlk kez görülüyorsa kaydeder (`"claimed"`); pencere içinde görülmüşse `"replayed"`; süresi geçmemiş kayıtlarla doluysa `"full"`. */
  tryClaim(jti: string, until: number, now: number): "claimed" | "replayed" | "full" {
    const prev = this.seen.get(jti);
    if (prev !== undefined && prev >= now) return "replayed";
    if (prev !== undefined) this.seen.delete(jti);
    if (this.seen.size >= this.max) {
      for (const [k, v] of this.seen) if (v < now) this.seen.delete(k);
      if (this.seen.size >= this.max) return "full";
    }
    this.seen.set(jti, until);
    return "claimed";
  }
  /** `tryClaim(...) === "claimed"`; false tekrar YA DA dolu önbellek demektir — ayırmak gerekiyorsa `tryClaim`. */
  claim(jti: string, until: number, now: number): boolean {
    return this.tryClaim(jti, until, now) === "claimed";
  }
  /** Kayıtlı jti sayısı (gözlem ve test). */
  get size(): number {
    return this.seen.size;
  }
}

/**
 * Dönen sunucu nonce'u: `rotateSec` saniyede bir yenilenir; bir önceki nonce da (saat kayması ve eşzamanlı istekler için)
 * geçerli sayılır. Bellekte tutulur.
 */
export class DpopNonces {
  private cur = "";
  private prev = "";
  private since = -Infinity;
  constructor(private rotateSec = 300) {}
  /** Şu anki nonce (gerekirse döndürür). */
  current(now: number): string {
    if (now - this.since >= this.rotateSec) {
      this.prev = this.cur;
      this.cur = randomBytes(16).toString("base64url");
      this.since = now;
    }
    return this.cur;
  }
  valid(nonce: unknown, now: number): boolean {
    this.current(now);
    return typeof nonce === "string" && nonce.length > 0 && (nonce === this.cur || nonce === this.prev);
  }
}

/** `retryable: true`: kanıt geçersiz değil, tekrar önbelleği geçici olarak dolu — çağıran geçici hata (503 + Retry-After) döner. */
export type DpopResult =
  { ok: true; jkt: string } | { ok: false; reason: string; useNonce?: boolean; retryable?: boolean };

/**
 * `htu` karşılaştırması (RFC 9449 §4.3): sorgu ve parça yok sayılır; RFC 3986 §6.2.2–6.2.3 normalleştirmesi — şema ve ana
 * makine küçük harf, varsayılan bağlantı noktası (`:443` / `:80`) düşer, yüzde kodlaması ve nokta bölümleri URL ayrıştırıcısıyla
 * normalleşir. Ayrıştırılamayan dize olduğu gibi karşılaştırılır.
 */
export function normalizeHtu(u: string): string {
  const base = u.split(/[?#]/)[0];
  try {
    const x = new URL(base);
    return `${x.protocol}//${x.host}${x.pathname}`;
  } catch {
    return base;
  }
}
const stripUrl = normalizeHtu;

/** İki ucun ortak seçenekleri. */
export interface DpopCommonOptions {
  /** HTTP yöntemi (`POST`) */
  htm: string;
  /** isteğin tam adresi (sorgu ve parça yok sayılır) */
  htu: string;
  /** Unix saniyesi (ADR-0056 K12) */
  now: EpochSeconds;
  replay: DpopReplayCache;
  /** verilirse kanıtta geçerli sunucu nonce'u zorunludur */
  nonces?: DpopNonces;
}

/** Token ucu (RFC 9449 §5): kanıt doğrulanır; dönen `jkt` verilecek belirtece bağlanır. Belirteç yok, `ath` aranmaz. */
export function verifyTokenDpop(proof: unknown, o: DpopCommonOptions): Promise<DpopResult> {
  return verifyDpopProof(proof, o, null);
}

/**
 * Kaynak ucu (RFC 9449 §7): `accessToken` ve ona bağlı anahtarın parmak izi `jkt` ZORUNLU — kanıt o anahtarla imzalı ve
 * `ath` = sha256(belirteç) olmalı. Boş/eksik değer ret (çalınan belirteç başka anahtarla kullanılamaz).
 */
export function verifyResourceDpop(
  proof: unknown,
  o: DpopCommonOptions & { accessToken: string; jkt: string },
): Promise<DpopResult> {
  if (typeof o.accessToken !== "string" || !o.accessToken)
    return Promise.resolve({ ok: false, reason: "access token missing" });
  if (typeof o.jkt !== "string" || !o.jkt) return Promise.resolve({ ok: false, reason: "token has no bound DPoP key" });
  return verifyDpopProof(proof, o, { accessToken: o.accessToken, jkt: o.jkt });
}

async function verifyDpopProof(
  proof: unknown,
  o: DpopCommonOptions,
  bound: { accessToken: string; jkt: string } | null,
): Promise<DpopResult> {
  if (typeof proof !== "string" || !proof) return { ok: false, reason: "DPoP proof missing" };
  epochSeconds(o.now);
  let header: ReturnType<typeof decodeProtectedHeader>;
  try {
    header = decodeProtectedHeader(proof);
  } catch {
    return { ok: false, reason: "DPoP proof unreadable" };
  }
  if (header.typ !== DPOP_TYP || header.alg !== "ES256" || !header.jwk)
    return { ok: false, reason: "DPoP header (typ/alg/jwk)" };
  const jwk = header.jwk as JWK;
  if (jwk.kty !== "EC" || jwk.crv !== "P-256" || "d" in jwk)
    return { ok: false, reason: "DPoP jwk must be a public P-256 key" };
  let payload: { jti?: string; htm?: string; htu?: string; iat?: number; ath?: string; nonce?: string };
  try {
    const { payload: raw } = await compactVerify(proof, await importJWK(jwk, "ES256"));
    payload = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    return { ok: false, reason: "DPoP signature invalid" };
  }
  // RFC 9449 §4.2: yük bir JSON nesnesi olmalı (`null`, dizi ya da sayı yükü aşağıda alan okurken çökertmesin — 500 değil ret)
  if (typeof payload !== "object" || payload === null || Array.isArray(payload))
    return { ok: false, reason: "DPoP payload is not a JSON object" };
  if (payload.htm !== o.htm) return { ok: false, reason: "DPoP htm mismatch" };
  if (typeof payload.htu !== "string" || stripUrl(payload.htu) !== stripUrl(o.htu))
    return { ok: false, reason: "DPoP htu mismatch" };
  if (typeof payload.iat !== "number" || Math.abs(o.now - payload.iat) > DPOP_MAX_AGE_SEC)
    return { ok: false, reason: "DPoP iat outside the window" };
  if (typeof payload.jti !== "string" || payload.jti.length < 8 || payload.jti.length > 128)
    return { ok: false, reason: "DPoP jti" };
  const jkt = await calculateJwkThumbprint(jwk, "sha256");
  if (bound) {
    if (jkt !== bound.jkt) return { ok: false, reason: "DPoP key is not the key bound to the token" };
    const ath = createHash("sha256").update(bound.accessToken).digest("base64url");
    if (payload.ath !== ath) return { ok: false, reason: "DPoP ath mismatch" };
  }
  if (o.nonces && !o.nonces.valid(payload.nonce, o.now))
    return { ok: false, reason: "DPoP nonce required", useNonce: true };
  // Tekrar denetimi en sonda: geçersiz kanıt önbelleği doldurmasın
  const claimed = o.replay.tryClaim(`${jkt}.${payload.jti}`, payload.iat + DPOP_MAX_AGE_SEC, o.now);
  if (claimed === "full") return { ok: false, reason: "DPoP replay cache full, retry later", retryable: true };
  if (claimed === "replayed") return { ok: false, reason: "DPoP proof replayed" };
  return { ok: true, jkt };
}

/**
 * RFC 9449 §7.1 / RFC 6750 §3: korunan kaynağın (credential ucu) 401 yanıtındaki `WWW-Authenticate` başlığı — belirteç geçersiz,
 * süresi dolmuş, kopya hakkı tükenmiş ya da bu uca bağlı değilse `invalid_token`; DPoP kanıtı eksik, geçersiz, başka anahtarla ya
 * da tekrar oynatılmışsa `invalid_dpop_proof`. `algs` kabul edilen kanıt algoritması (PR5). Açıklama kişisel veri içermez (PR8).
 */
export type DpopChallengeError = "invalid_token" | "invalid_dpop_proof";
export function dpopChallenge(error: DpopChallengeError, description?: string): string {
  const desc = description ? `, error_description="${description.replace(/["\\\r\n]/g, " ")}"` : "";
  return `DPoP error="${error}"${desc}, algs="ES256"`;
}

/** `Authorization: DPoP <tok>` ya da `Bearer <tok>` → şema + belirteç. */
export function parseAuthorization(h: unknown): { scheme: "DPoP" | "Bearer" | null; token: string } {
  const m = /^(DPoP|Bearer)\s+(\S+)$/i.exec(typeof h === "string" ? h.trim() : "");
  if (!m) return { scheme: null, token: "" };
  return { scheme: m[1].toLowerCase() === "dpop" ? "DPoP" : "Bearer", token: m[2] };
}

/**
 * ADR-0060 (OAuth 2.0 Attestation-Based Client Authentication §10.3; RFC 9449 §5): istemci örneği anahtarının parmak izi — istemci
 * kanıtındaki (WIA) `cnf.jwk`'nın RFC 7638 SHA-256 parmak izi. Yenileme belirteci buna bağlanır; DPoP anahtarı yenilemede
 * değişebilir. Geçersiz anahtarda `null`.
 */
export async function clientInstanceJkt(cnfJwk: unknown): Promise<string | null> {
  const j = cnfJwk as JWK | undefined;
  if (!j || j.kty !== "EC" || j.crv !== "P-256" || typeof j.x !== "string" || typeof j.y !== "string") return null;
  return calculateJwkThumbprint({ kty: "EC", crv: "P-256", x: j.x, y: j.y }, "sha256");
}
