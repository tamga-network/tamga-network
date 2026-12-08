/**
 * Geçiş kartı — RP tarafı (ADR-0012 B; AP13): kabul edilen sunumdan holder anahtarı (cnf) alınır, RP `pass_grant` imzalar;
 * terminal jetonu çevrim dışı doğrular (grant'taki anahtar, aud, exp ≤ 60 s, jti tekrar listesi). Kişisel veri yok.
 */
import { compactVerify, decodeProtectedHeader, importJWK, type JWK } from "jose";
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { RpSigner } from "./request.js";
import { RpJwt } from "./rp-jwt.js";
import type { VerifyOutput } from "./verify.js";
import { acceptedPresentationOf } from "./accepted.js";
import { clockSkewOption, secondsOrNow, type EpochSeconds } from "@tamga-network/core/time";

export const PASS_TOKEN_TYP = "tamga-pass+jwt";
export const PASS_GRANT_TYP = "tamga-pass-grant+jwt";
export const PASS_TOKEN_MAX_TTL_SEC = 60;
/** Terminal ile telefon saati arasında izin verilen fark (sn) — gelecekten jeton bu kadarını aşamaz (AP13/WL12). */
export const PASS_TOKEN_CLOCK_SKEW_SEC = 30;
/** Jetonun `jti`'si için kabul edilen azami uzunluk (karakter); cüzdan 16 karakterlik rastgele değer üretir. */
export const PASS_TOKEN_MAX_JTI_LENGTH = 128;

/**
 * WL13 / ADR-0012 K8: geçiş izninin azami süresi — 6 ay (en uzun altı takvim ayı = 184 gün). Cüzdan bundan uzun izni saklamaz
 * (`@tamga-network/wallet-core` `PASS_GRANT_MAX_VALIDITY_SEC` ile aynı sınır); doğrulayıcı da üretmez. Tek kullanımlık bilet
 * (`single_use`, ADR-0012 K4) ilk geçişte tükendiği için tavana tabi değildir.
 */
export const PASS_MAX_VALID_DAYS = 184;

export interface PassPolicy {
  terminal_group: string;
  /** İznin süresi (gün). Tek kullanımlık bilet dışında en çok `PASS_MAX_VALID_DAYS`; aşan politika için kart verilmez (hata). */
  valid_days: number;
  /** ADR-0012 K4 (D10 bilet): ilk GEÇ kartı tüketir; sonraki her jeton DUR ("bilet kullanıldı"). */
  single_use?: boolean;
  /** ADR-0069 TG3: kartın hizmet ettiği kapı politikası; kapı, listedeki grubun `allowed_policies`'iyle karşılaştırır. */
  policy_id?: string;
}
export interface PassRecord {
  passId: string;
  cnf: JWK;
  cnfKid: string;
  terminalGroup: string;
  validUntil: number;
  issuedAt: number;
  presentationId: string;
  singleUse?: boolean;
  consumedAt?: number;
  /** ADR-0069: kartı veren politika (`PassPolicy.policy_id`); eski kayıtlarda yok */
  policyId?: string;
}
export interface PassCheck {
  ok: boolean;
  reason?: string;
  passId?: string;
  terminalGroup?: string;
  expiresIn?: number;
  /** Tek kullanımlık kart bu okumada tüketildi (bilet: "giriş yapıldı"). */
  consumed?: boolean;
}

/**
 * Sunumdaki SD-JWT'nin cnf.jwk'sı (holder anahtarı) ve JWK thumbprint (RFC 7638) — kişisel veri okunmaz. **İmza denetlemez**
 * (yalnız gövdeyi okur): yalnız `verifyPresentation` sonucu `ACCEPTED` olan sunum için çağırın.
 */
export function holderCnfOf(presentation: string): { jwk: JWK; kid: string } {
  const jwt = presentation.split("~")[0];
  const payload = JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString("utf8")) as { cnf?: { jwk?: JWK } };
  const jwk = payload.cnf?.jwk;
  if (!jwk || jwk.kty !== "EC" || !jwk.x || !jwk.y) throw new Error("presentation has no cnf.jwk");
  const canon = JSON.stringify({ crv: jwk.crv, kty: jwk.kty, x: jwk.x, y: jwk.y });
  return {
    jwk: { kty: "EC", crv: jwk.crv, x: jwk.x, y: jwk.y },
    kid: createHash("sha256").update(canon).digest("base64url"),
  };
}

export const PASS_KEY_TYP = "tamga-pass-key+jwt";
/** Kanıtın yaşı (cüzdan yanıtı anında üretir; istek ömrü 5 dk) */
const PASS_KEY_MAX_AGE_SEC = 600;
/**
 * a3/WL13: cüzdanın ayrı geçiş kartı anahtarı — başlıkta açık anahtar (P-256), gövdede aud = RP client_id ve isteğin nonce'u;
 * imza o anahtarla. Doğrulanırsa grant bu anahtara bağlanır (kart yenilemeleri belge anahtarını, dolayısıyla biyometri
 * istemini gerektirmez). Geçersiz kanıt kabul edilmez (hata; çağıran karta düşmeden sunumu yine kabul edebilir).
 */
export async function verifyPassKeyProof(
  jws: string,
  p: { clientId: string; nonce: string; now?: EpochSeconds },
): Promise<{ jwk: JWK; kid: string }> {
  const now = secondsOrNow(p.now);
  const h = decodeProtectedHeader(jws) as { typ?: string; alg?: string; jwk?: JWK };
  if (h.typ !== PASS_KEY_TYP || h.alg !== "ES256") throw new Error("pass_key: unexpected type");
  const j = h.jwk;
  if (!j || j.kty !== "EC" || j.crv !== "P-256" || typeof j.x !== "string" || typeof j.y !== "string" || "d" in j)
    throw new Error("pass_key: header key");
  const jwk: JWK = { kty: "EC", crv: "P-256", x: j.x, y: j.y };
  if (typeof p.clientId !== "string" || !p.clientId || typeof p.nonce !== "string" || !p.nonce)
    throw new Error("pass_key: expected aud/nonce missing");
  const { payload } = await compactVerify(jws, await importJWK(jwk, "ES256"));
  const body = JSON.parse(Buffer.from(payload).toString("utf8")) as { aud?: string; nonce?: string; iat?: number };
  if (body.aud !== p.clientId) throw new Error("pass_key: aud mismatch");
  if (body.nonce !== p.nonce) throw new Error("pass_key: nonce mismatch");
  if (typeof body.iat !== "number" || Math.abs(now - body.iat) > PASS_KEY_MAX_AGE_SEC) throw new Error("pass_key: iat");
  const canon = JSON.stringify({ crv: jwk.crv, kty: jwk.kty, x: jwk.x, y: jwk.y });
  return { jwk, kid: createHash("sha256").update(canon).digest("base64url") };
}

export interface PassStoreData {
  records: PassRecord[];
  replay: Array<{ jti: string; exp: number }>;
}
export interface PassStore {
  load(): PassStoreData;
  save(data: PassStoreData): void;
}

/**
 * Basit JSON dosya deposu (demo/pilot; üretimde veritabanı). Kişisel veri içermez: pass_id, cnf (holder anahtarı), grup, süreler.
 * Güvenlik incelemesi 2026-11-18: yalnız dosyanın OLMAMASI boş depodur. Okunamayan ya da bozuk dosya hata verir (sessizce boş depo
 * dönmek tek kullanımlık kartların tüketildi kaydını ve jti tekrar listesini silerdi — kart yeniden kullanılırdı); servis
 * açılışta durur, dosya elle onarılır. Yazma atomiktir (geçici dosya + yeniden adlandırma), yarım yazılmış dosya kalmaz.
 */
export function filePassStore(path: string): PassStore {
  return {
    load: () => {
      let text: string;
      try {
        text = readFileSync(path, "utf8");
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code === "ENOENT") return { records: [], replay: [] };
        throw new Error(`pass store could not be read (${(e as NodeJS.ErrnoException).code ?? "error"})`);
      }
      let j: unknown;
      try {
        j = JSON.parse(text);
      } catch {
        throw new Error("pass store is damaged (not JSON) — repair or remove the file deliberately");
      }
      if (Array.isArray(j)) return { records: j as PassRecord[], replay: [] };
      const o = j as Partial<PassStoreData> | null;
      if (
        o === null ||
        typeof o !== "object" ||
        (o.records !== undefined && !Array.isArray(o.records)) ||
        (o.replay !== undefined && !Array.isArray(o.replay))
      )
        throw new Error("pass store is damaged (unexpected shape) — repair or remove the file deliberately");
      return { records: o.records ?? [], replay: o.replay ?? [] };
    },
    save: (data) => {
      mkdirSync(dirname(path), { recursive: true });
      const tmp = `${path}.${process.pid}.tmp`;
      writeFileSync(tmp, JSON.stringify(data, null, 2));
      renameSync(tmp, path);
    },
  };
}

export class PassRegistry {
  private grants = new Map<string, PassRecord>();
  private seenJti = new Map<string, number>(); // jti → exp
  /**
   * `audience`: geçiş kartı jetonunun `aud`'u — RP'nin kalıcı kimliği (listedeki `dns_name`; ADR-0034). Kart günlerce geçerli ve
   * QR ≤ 400 bayt; x509_hash hem uzun hem sertifika yenilenince değişir. Verilmezse imzacının client_id'si.
   */
  private audience: string;
  constructor(
    private signer: RpSigner,
    private store?: PassStore,
    audience?: string,
  ) {
    this.audience = audience ?? signer.clientId;
    const data = store?.load();
    for (const r of data?.records ?? []) this.grants.set(r.passId, r); // yeniden başlatmada kayıtlar kaybolmasın (cüzdandaki grant geçerli kalır)
    const now = Math.floor(Date.now() / 1000);
    for (const j of data?.replay ?? []) if (j.exp >= now) this.seenJti.set(j.jti, j.exp); // K3: tekrar listesi de korunur
  }
  private persist() {
    this.store?.save({
      records: [...this.grants.values()],
      replay: [...this.seenJti].map(([jti, exp]) => ({ jti, exp })),
    });
  }
  /**
   * Güvenlik incelemesi 2026-12-02: bellek ile disk ayrışmasın — değişiklik uygulanır, yazılamazsa geri alınır ve hata atılır
   * (ör. tek kullanımlık bilet bellekte "kullanıldı", diskte kullanılmamış kalmaz; kayıt bellekte var, diskte yok olmaz).
   */
  private commit(apply: () => void, undo: () => void) {
    apply();
    try {
      this.persist();
    } catch (e) {
      undo();
      throw e;
    }
  }

  /**
   * Kabul edilen sunumdan geçiş kartı verir. `verified` bu süreçte `verifyPresentation`'ın döndürdüğü, sonucu `ACCEPTED` olan
   * çıktı olmalıdır (ADR-0056 K9): başka her değer (red, doğrulanamadı, elle kurulmuş nesne) hata. Kart anahtarı `passKey`
   * kanıtından, yoksa doğrulanan SD-JWT sunumunun `cnf`'sinden.
   */
  async issue(input: {
    verified: VerifyOutput;
    presentationId: string;
    policy: PassPolicy;
    /** Unix saniyesi (ADR-0056 K12) */
    now?: EpochSeconds;
    /** a3/WL13: cüzdanın ayrı kart anahtarı kanıtı (yanıt yükü `pass_key`) — varsa kart bu anahtara bağlanır */
    passKey?: { jws: string; nonce: string };
  }): Promise<{ record: PassRecord; jws: string }> {
    const accepted = acceptedPresentationOf(input.verified);
    if (!accepted) throw new Error("pass: only an ACCEPTED result of verifyPresentation can be turned into a pass");
    // Güvenlik incelemesi 2026-12-02: `cnf` yalnız SD-JWT sunumunda okunur — mdoc / ZK sunumunda kart anahtarı kanıtı şart
    if (!input.passKey && accepted.format !== undefined && accepted.format !== "dc+sd-jwt")
      throw new Error(`pass: a ${accepted.format} presentation needs a pass key proof (passKey) to bind the pass`);
    // WL13: cüzdanın atacağı izni üretme — yapılandırma hatası sunumdan önce, açıkça görünsün
    const days = input.policy.valid_days;
    if (!(typeof days === "number" && days > 0) || (!input.policy.single_use && days > PASS_MAX_VALID_DAYS))
      throw new Error(
        `pass: valid_days must be a positive number of at most ${PASS_MAX_VALID_DAYS} days (6 months, WL13) unless the pass is single_use`,
      );
    const now = secondsOrNow(input.now);
    const { jwk, kid } = input.passKey
      ? await verifyPassKeyProof(input.passKey.jws, { clientId: this.signer.clientId, nonce: input.passKey.nonce, now })
      : holderCnfOf(accepted.presentation);
    const passId = "pass_" + randomBytes(9).toString("base64url");
    const validUntil = now + input.policy.valid_days * 86400;
    const jws = await new RpJwt({
      pass_id: passId,
      cnf_kid: kid,
      terminal_group: input.policy.terminal_group,
      aud: this.audience,
      ...(input.policy.single_use ? { single_use: true } : {}),
    })
      .setProtectedHeader({
        alg: "ES256",
        typ: PASS_GRANT_TYP,
        x5c: [Buffer.from(this.signer.leafDer).toString("base64")],
      })
      .setIssuedAt(now)
      .setExpirationTime(validUntil)
      .setIssuer(this.signer.clientId)
      .sign(this.signer);
    const record: PassRecord = {
      passId,
      cnf: jwk,
      cnfKid: kid,
      terminalGroup: input.policy.terminal_group,
      validUntil,
      issuedAt: now,
      presentationId: input.presentationId,
      ...(input.policy.single_use ? { singleUse: true } : {}),
      ...(input.policy.policy_id ? { policyId: input.policy.policy_id } : {}),
    };
    this.commit(
      () => this.grants.set(passId, record),
      () => this.grants.delete(passId),
    );
    return { record, jws };
  }

  revoke(passId: string) {
    const rec = this.grants.get(passId);
    if (!rec) return false;
    this.commit(
      () => this.grants.delete(passId),
      () => this.grants.set(passId, rec),
    );
    return true;
  }
  list() {
    return [...this.grants.values()];
  }

  /** AP13: terminal doğrulaması. Hata nedenleri kişisel veri içermez. */
  async verifyToken(
    token: string,
    opts: {
      terminalGroup: string;
      now?: EpochSeconds;
      maxClockSkewSec?: number;
      /**
       * ADR-0069 TG3: kapı grubunun imzalı listedeki `allowed_policies` denetimi — kartın politikası (`policyId`; eski kayıtta
       * `undefined`) izinli değilse jeton tüketilmeden reddedilir.
       */
      policyAllowed?: (policyId: string | undefined) => boolean;
    },
  ): Promise<PassCheck> {
    const now = secondsOrNow(opts.now);
    const skew = clockSkewOption("maxClockSkewSec", opts.maxClockSkewSec, PASS_TOKEN_CLOCK_SKEW_SEC);
    let header: { typ?: string; alg?: string; kid?: string };
    try {
      header = decodeProtectedHeader(token) as typeof header;
    } catch {
      return { ok: false, reason: "token unreadable" };
    }
    if (header.typ !== PASS_TOKEN_TYP || header.alg !== "ES256") return { ok: false, reason: "unexpected token type" };
    let payload: { iss?: string; aud?: string; iat?: number; exp?: number; jti?: unknown };
    try {
      payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    } catch {
      return { ok: false, reason: "token body malformed" };
    }
    if (typeof payload !== "object" || payload === null) return { ok: false, reason: "token body malformed" };
    const rec = typeof payload.iss === "string" && payload.iss ? this.grants.get(payload.iss) : undefined;
    if (!rec) return { ok: false, reason: "no pass registration (registration required)" };
    if (rec.terminalGroup !== opts.terminalGroup) return { ok: false, reason: "not for this terminal group" };
    if (opts.policyAllowed && !opts.policyAllowed(rec.policyId))
      return { ok: false, reason: "pass policy not allowed for this terminal group" };
    if (payload.aud !== this.audience) return { ok: false, reason: "aud mismatch" };
    if (header.kid !== rec.cnfKid) return { ok: false, reason: "key id mismatch" };
    if (
      typeof payload.iat !== "number" ||
      typeof payload.exp !== "number" ||
      payload.exp - payload.iat > PASS_TOKEN_MAX_TTL_SEC
    )
      return { ok: false, reason: "invalid time fields" };
    // AP13/WL12: ileri tarihli jeton (saat kayması dışında) önceden üretilip saklanabilirdi → reddedilir
    if (payload.iat > now + skew || payload.exp > now + PASS_TOKEN_MAX_TTL_SEC + skew)
      return { ok: false, reason: "token issued in the future (check the phone clock)" };
    if (now > payload.exp) return { ok: false, reason: "token expired (show again)" };
    if (now > rec.validUntil) return { ok: false, reason: "pass registration expired" };
    // AP13: `jti` dize olmalı — nesne/dizi her ayrıştırmada yeni bir değerdir, tekrar listesinde (Map) hiç eşleşmez ve aynı jeton
    // süresi içinde yeniden geçerdi. Uzunluk sınırı tekrar listesinin (ve dosyasının) şişirilmesini önler.
    if (typeof payload.jti !== "string" || !payload.jti || payload.jti.length > PASS_TOKEN_MAX_JTI_LENGTH)
      return { ok: false, reason: "jti missing or malformed" };
    try {
      const key = await importJWK(rec.cnf, "ES256");
      await compactVerify(token, key);
    } catch {
      return { ok: false, reason: "signature could not be verified" };
    }
    // Tüketim ve tekrar denetimi imzadan SONRA ve arada `await` olmadan: aynı jeton/bilet iki kapıda eşzamanlı okunursa
    // yalnızca biri geçer (denetim ile işaretleme arasında başka istek araya giremez)
    if (rec.consumedAt) return { ok: false, reason: "ticket already used (single entry)", passId: rec.passId };
    for (const [j, e] of this.seenJti) if (e < now) this.seenJti.delete(j);
    if (this.seenJti.has(payload.jti)) return { ok: false, reason: "replay (jti already used)" };
    const { jti, exp } = payload;
    this.commit(
      () => {
        this.seenJti.set(jti, exp);
        if (rec.singleUse) rec.consumedAt = now; // K4: ilk GEÇ kartı tüketir; kapılar arası ortak (aynı kayıt)
      },
      () => {
        this.seenJti.delete(jti);
        if (rec.singleUse) delete rec.consumedAt;
      },
    );
    return {
      ok: true,
      passId: rec.passId,
      terminalGroup: rec.terminalGroup,
      expiresIn: payload.exp - now,
      ...(rec.singleUse ? { consumed: true } : {}),
    };
  }
}
