/**
 * Basit hız sınırı (süreç içi jeton kovası) — sunum açma, şifreli yanıt ve kapı doğrulama uçları için taşma koruması.
 * Gizlilik (DP1, PR14): istemci adresi saklanmaz ve loglanmaz. Kova anahtarı, adresin süreçle birlikte doğan rastgele bir
 * anahtarla HMAC'idir; yalnız bellekte durur (süreç kapanınca anahtar da kova da gider, geri çevrilemez). Sunucuda vekil
 * (nginx) istemci adresini iletmez; o durumda bütün istekler tek kovaya düşer ve sınır uç başına genel bir taşma tavanı olur.
 */
import { createHmac, randomBytes } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";

export interface RateRule {
  /** Kova kapasitesi (art arda izin verilen istek). */
  burst: number;
  /** Dakikada dolan jeton. */
  perMin: number;
}

/** Varsayılanlar: vekil arkasında genel tavan olarak da makul (pilot ölçeği). */
export const DEFAULT_RATE_RULES = {
  presentations: { burst: 60, perMin: 120 },
  vpResponse: { burst: 120, perMin: 240 },
  /**
   * ADR-0067 (Değişiklik notu 2026-10-29): `request_uri` çekimi (`/vp/req/:id`) — istemci adresi başına; vekil arkasında adres
   * gelmediğinden bütün çekimler için genel bir tavan (her çekim bir imza + bir anahtar üretimi). Adres başına asıl sınır vekilde
   * (nginx `tamga_vpreq`). Sunum başına kova YOK: QR'ı gören biri kovayı boşaltıp gerçek cüzdanın çekimini 429'a düşüremesin.
   */
  vpRequest: { burst: 300, perMin: 3000 },
  terminal: { burst: 300, perMin: 600 },
  /** Örnek sitenin sunum başlatması (`/sample-site/start`; yalnız deneme vitrininde): her çağrı bir sunum kaydı açar. */
  siteStart: { burst: 60, perMin: 120 },
  /**
   * ISO/IEC 18013-7 Ek C yanıtı (`/vp/dc-mdoc/:id`): çözme (base64, CBOR, HPKE) olay döngüsünde eşzamanlı yapılır — istemci başına,
   * çözme işinden ÖNCE. Sunum başına kova ayrıca (yalnız çözülen yanıt harcar).
   */
  dcMdocOpen: { burst: 60, perMin: 240 },
  /** Örnek sitenin passkey uçları (seçenekler ve doğrulama; yalnız deneme vitrininde): her çağrı bellekte bir kayıt açar. */
  sitePasskey: { burst: 30, perMin: 60 },
} satisfies Record<string, RateRule>;
export type RateRules = Record<keyof typeof DEFAULT_RATE_RULES, RateRule>;

const MAX_KEYS = 10_000;

export class TokenBucketLimiter {
  private buckets = new Map<string, { tokens: number; at: number }>();
  private secret = randomBytes(32);

  constructor(
    private rule: RateRule,
    private clock = () => Date.now(),
  ) {}

  /** İstemci adresinin geri çevrilemez kova anahtarı (yalnız bellekte; adres saklanmaz). */
  private keyOf(ip: string) {
    return createHmac("sha256", this.secret).update(ip).digest("base64url").slice(0, 22);
  }

  /** true = izin; false = sınır aşıldı. */
  take(ip: string): boolean {
    const now = this.clock();
    const k = this.keyOf(ip);
    const b = this.buckets.get(k) ?? { tokens: this.rule.burst, at: now };
    b.tokens = Math.min(this.rule.burst, b.tokens + ((now - b.at) / 60_000) * this.rule.perMin);
    b.at = now;
    const ok = b.tokens >= 1;
    if (ok) b.tokens -= 1;
    this.buckets.delete(k); // ekleme sırası = son kullanım sırası (en eski önce atılır)
    this.buckets.set(k, b);
    if (this.buckets.size > MAX_KEYS) this.buckets.delete(this.buckets.keys().next().value!);
    return ok;
  }

  /** Bir jetonun dolma süresi (sn) — Retry-After. */
  retryAfterSec() {
    return Math.max(1, Math.ceil(60 / this.rule.perMin));
  }
}

/**
 * İstemcinin kova anahtarı. Varsayılan: bağlantı adresi (`req.ip`) — vekil arkasında hep vekilin adresidir, yani tek ortak kova.
 * `header` (`TAMGA_VERIFY_CLIENT_KEY_HEADER`) yapılandırılmışsa ve istek YEREL vekilden geliyorsa (bağlantı adresi geri döngü)
 * vekilin o başlığa yazdığı değer anahtar olur: kovalar istemci başına ayrılır. Doğrudan gelen istekte başlık yok sayılır
 * (istemci kendi yazabilir). Vekil başlığı her istekte kendi değeriyle EZMELİDİR. Değer saklanmaz ve loglanmaz; kova anahtarı
 * yine süreç içi HMAC'tir (`TokenBucketLimiter`).
 */
export function clientKeyOf(
  req: { ip?: string; headers: Record<string, unknown> },
  header: string | undefined,
): string {
  const ip = req.ip ?? "";
  if (!header || !(ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1")) return ip;
  const v = req.headers[header.toLowerCase()];
  return typeof v === "string" && v.length > 0 && v.length <= 128 ? `h:${v}` : ip;
}

/** Fastify preHandler: sınır aşılınca 429 (kişisel veri yok; adres loglanmaz). */
export function rateLimitHook(limiter: TokenBucketLimiter) {
  return async (req: FastifyRequest, reply: FastifyReply) => {
    if (limiter.take(req.ip ?? "")) return;
    return reply.code(429).header("retry-after", String(limiter.retryAfterSec())).send({ error: "rate_limited" });
  };
}

/**
 * İşleyici içinden sınır: `key` (ör. doğrulanmış RP, sunum kimliği) kovasından bir jeton; yoksa 429 gönderir ve `true` döner.
 * Anahtar saldırganın çoğaltamayacağı bir değer olmalı (doğrulanmış kimlik ya da var olan kayıt) — yoksa sınır delinir.
 */
export function rateLimited(limiter: TokenBucketLimiter, key: string, reply: FastifyReply): boolean {
  if (limiter.take(key)) return false;
  reply.code(429).header("retry-after", String(limiter.retryAfterSec())).send({ error: "rate_limited" });
  return true;
}
