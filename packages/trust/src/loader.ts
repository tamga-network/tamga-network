/**
 * Yükleyici — lotl → tl-<cc> → anchors zincirini doğrular ve `TrustStore`'a yansıtır.
 *
 * Kurallar:
 *  - CMP2: bilinmeyen `list_format_version` → DUR (hata), sessiz yanlış yansıtma yok.
 *  - BT5/CMP4: `next_update` geçmiş → yükleme başarılı ama `freshness.healthy=false`.
 *  - lotl imzacısı: `rootFingerprints` (ilan sayfası / keys/root-fingerprints.json).
 *  - tl-<cc> imzacısı: lotl.national_lists[cc].signing_keys (ACTIVE olanlar).
 *  - anchors satırları: lotl.anchor_signing_keys; her satır önceki satırın sha256'sını taşır.
 *  - TL1: liste aşamasında operatör "provisional" ise `on_behalf_of` boş olamaz.
 *  - TL2 (geri sarma): lotl ve tl-<cc> için daha eski sürüm reddedilir; aynı sürüm farklı içerikle gelirse reddedilir; bir
 *    sonraki sürümde `previous_version_hash` son görülen JWS'in özetiyle (`sha256Tag(jws)`) eşleşmelidir; birden büyük atlamada
 *    aradaki sürümler görülmediğinden özet karşılaştırılamaz — yalnız "öncül = son görülen" çelişkisi reddedilir. Bellek `versionMemory`
 *    (kalıcı "son görülen" kaydı); verilmezse VARSAYILAN olarak süreç içi bellek (ağ ve kök parmak izleri başına; ADR-0056) —
 *    süreç yeniden başlayınca sıfırlanır, oturumlar arası koruma için kalıcı bellek verin. `"none"` denetimi kapatır (yalnız
 *    test ve tek seferlik araçlar). Dış listelerde (`LoTESequenceNumber`)
 *    sıra belleği depodan BAĞIMSIZDIR: verilen `versionMemory`, yoksa süreç içi varsayılan bellek — her yeniden yüklemede yeni
 *    depo kurulsa da eski sıra numaralı liste reddedilir. Çapa günlüğü de aynı bellekte (`anchors`; yalnız gerçek ağ — sandbox
 *    günlüğü sıfırlamada yeniden başlar): son kabul edilen satırdan kısa ya da o satırı değiştirmiş günlük reddedilir. Kimlik imza bölümünün yazılışından bağımsızdır (`jwsMarkForms`).
 * ADR-0015 (D-TRUST-1): kurallar TEK gerçeklemede ve platformdan bağımsızdır; imza doğrulama `JwsVerifier` olarak verilir
 * (Node: jose — `loadTrustSet`; cüzdan/React Native: saf TS doğrulayıcı). Bu dosya jose/node:fs içe aktarmaz.
 */
import { Anchor, Lotl, NationalList, KNOWN_FORMAT_VERSIONS } from "./types.js";
import { idFromFingerprintHex, sha256Tag, utf8 } from "./portable-hash.js";
import { TrustStore, activeFps } from "./store.js";
import { parseLote, type ParsedLote } from "./lote-reader.js";
import { readTrustedListXml } from "./tl-reader.js";
import { b64ToBytes } from "./lote-reader.js";
import { certExtendedKeyUsages, OID_TSL_SIGNING_EKU } from "./x509-names.js";

/**
 * ADR-0066 (uygulama notu 0.7.4): ETSI XML listesinin imzacısı (EKU id-tsl-kp-tslSigning, TS 119 612 §5.7.1) LOTL'da slotun
 * ayrı `xml_signing_keys` alanındadır; JSON (`tamga-tl+jwt`) listesi yalnız `signing_keys`'teki anahtarla doğrulanır. Derinlemesine
 * savunma: imzacı sertifikası tslSigning EKU'su taşıyorsa JSON listesi yine kabul edilmez (XML imzacısı yanlışlıkla
 * `signing_keys`'e konmuş olsa bile) — XML imza anahtarının ele geçirilmesi JSON listesini açmasın. Sertifika okunamazsa da
 * kabul edilmez.
 */
function rejectXmlListSigner(jws: string, what: string) {
  let eku: string[];
  try {
    const h = JSON.parse(new TextDecoder().decode(b64ToBytes(jws.split(".")[0]))) as { x5c?: string[] };
    eku = certExtendedKeyUsages(b64ToBytes(String(h.x5c?.[0] ?? "")));
  } catch {
    throw new Error(`${what}: signer certificate unreadable`);
  }
  if (eku.includes(OID_TSL_SIGNING_EKU))
    throw new Error(
      `${what}: signed with an ETSI XML trusted-list signer (EKU tslSigning) — not accepted for JSON lists`,
    );
}

/**
 * İmza doğrulayıcı: izinli parmak izleri (null = yalnızca kendi x5c'si) ile JWS'i doğrular, yükü döndürür.
 * `opts.typ`: beklenen `typ`; verilmezse Tamga liste türü (`tamga-tl+jwt`). `null` = `typ` denetlenmez (ADR-0036: dış
 * işletmecilerin JAdES imzalı listeleri; imzacı yine sabitlenmiş parmak iziyle sınırlı).
 */
export type JwsVerifier = <T = unknown>(
  jws: string,
  allowedFingerprints: Set<string> | null,
  opts?: { typ?: string | null },
) => Promise<{ payload: T; signerFingerprint: string; raw: string }>;

/**
 * Bir listenin son kabul edilen sürümü ve JWS özeti (`sha256:<hex>`, yayıncının `previous_version_hash` biçimi; alınan JWS'in
 * özeti, önceki gibi). `forms`: aynı imzanın kanonik yazılışlarının özetleri (`jwsMarkForms`) — karşılaştırmada `hash`'le
 * birlikte kullanılır; böylece araya girenin ilettiği başka bir yazılış gerçek listeyi reddettiremez. Kalıcı bellek kaydı BÜTÜNÜYLE
 * saklamalı: `forms` atılırsa denetim eski davranışa (yalnız `hash`) döner. Çapa günlüğü için anahtar `anchors`: `version` =
 * son satırın `seq`'i.
 */
export interface ListMark {
  version: number;
  hash: string;
  forms?: string[];
}

/** P-256 grup mertebesi (n): ES256 imzasında (r, s) ile (r, n−s) aynı içeriği doğrular. */
const P256_N = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n;
const B64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
function bytesToB64url(b: Uint8Array): string {
  let out = "";
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i] << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    const chars = i + 1 >= b.length ? 2 : i + 2 >= b.length ? 3 : 4;
    for (let k = 0; k < chars; k++) out += B64URL[(n >> (18 - 6 * k)) & 63];
  }
  return out;
}
const toBig = (b: Uint8Array) => b.reduce((acc, x) => (acc << 8n) | BigInt(x), 0n);
function toBytes32(n: bigint): Uint8Array {
  const out = new Uint8Array(32);
  for (let i = 31; i >= 0; i--, n >>= 8n) out[i] = Number(n & 0xffn);
  return out;
}

/**
 * TL2 kimliği: aynı imzalı içerik, imza bölümü farklı yazılarak (base64url dolgusu `=`, son karakterin kullanılmayan bitleri,
 * ECDSA'da s yerine n−s) yeniden kodlanabilir ve doğrulayıcılar hepsini kabul eder. Ham dizenin özeti kimlik olsaydı, listeyi bir
 * kez iletebilen biri aynı sürümün başka yazılışını belleğe yazdırıp gerçek listeyi ("aynı sürüm, farklı içerik") ve sonraki
 * sürümü (`previous_version_hash` tutmaz) reddettirebilirdi. Korunan başlık ve yük imzalanan girdidir, değiştirilemez; yalnız imza
 * bölümü kanonik biçime çevrilir. Dönen ilk özet düşük s'li, ikincisi yüksek s'li biçimindir (ES256, 64 bayt imza); öteki imza
 * boylarında yalnız katı base64url biçiminin özeti döner.
 */
export function jwsMarkForms(jws: string): string[] {
  const t = jws.trim();
  const parts = t.split(".");
  if (parts.length !== 3) return [sha256Tag(utf8(t))];
  let sig: Uint8Array;
  try {
    sig = b64ToBytes(parts[2]);
  } catch {
    return [sha256Tag(utf8(t))];
  }
  const form = (s: Uint8Array) => sha256Tag(utf8(`${parts[0]}.${parts[1]}.${bytesToB64url(s)}`));
  const s = sig.length === 64 ? toBig(sig.slice(32)) : 0n;
  if (s === 0n || s >= P256_N) return [form(sig)];
  const lo = s <= P256_N - s ? s : P256_N - s;
  const withS = (v: bigint) => {
    const out = new Uint8Array(64);
    out.set(sig.slice(0, 32));
    out.set(toBytes32(v), 32);
    return out;
  };
  return [form(withS(lo)), form(withS(P256_N - lo))];
}
/** Sürüm ve JWS'ten TL2 kaydı (kanonik biçimlerin özetleri). */
export function listMarkOf(version: number, jws: string): ListMark {
  return { version, hash: sha256Tag(utf8(jws)), forms: jwsMarkForms(jws) };
}
/** Kaydın bütün özetleri: alınan yazılış + (saklandıysa) kanonik yazılışlar. */
const markForms = (m: ListMark) => [m.hash, ...(Array.isArray(m.forms) ? m.forms : [])];
/**
 * TL2: "son görülen" sürüm belleği — çağıran kalıcı kılar (dosya, veritabanı, cüzdan deposu). Anahtarlar: `lotl`,
 * `tl-<CC>` (ör. `tl-TR`), `ext:<list_id>` (dış liste; `version` = LoTESequenceNumber), `anchors` (çapa günlüğü; `version` = son seq). `set` yalnız başarılı yüklemede çağrılır.
 */
export interface ListVersionMemory {
  get(key: string): ListMark | null | undefined;
  set(key: string, mark: ListMark): void;
}
/** Bellek içi `ListVersionMemory` (süreç ömrü; testler ve tek süreçli servisler için). */
export class MemoryListVersionMemory implements ListVersionMemory {
  private m = new Map<string, ListMark>();
  get(key: string) {
    return this.m.get(key) ?? null;
  }
  set(key: string, mark: ListMark) {
    this.m.set(key, mark);
  }
}
/** `versionMemory: "none"`: geri sarma denetimi kapalı — hiçbir şey hatırlanmaz. */
const NO_MEMORY: ListVersionMemory = { get: () => null, set: () => {} };
/**
 * ADR-0056: `versionMemory` verilmeyen yüklemelerin süreç içi sürüm belleği — ağ (environment) ve LOTL kök parmak izleri başına.
 * Ulusal listeler ve dış listeler (`ext:<list_id>`) aynı bellekte; böylece `resetDefaultListVersionMemory` ikisini birlikte sıfırlar
 * ve sandbox ile gerçek ağ (ya da farklı kökler) birbirinin sıra numarasını görmez.
 */
const defaultMemories = new Map<string, MemoryListVersionMemory>();
function defaultMemoryFor(environment: string, rootFingerprints: string[]): MemoryListVersionMemory {
  const key = `${environment}|${[...rootFingerprints]
    .map((f) => f.toLowerCase())
    .sort()
    .join(",")}`;
  let m = defaultMemories.get(key);
  if (!m) defaultMemories.set(key, (m = new MemoryListVersionMemory()));
  return m;
}
/**
 * Yüklemenin kullanacağı sürüm belleği: verilen kalıcı bellek; `"none"` → denetim kapalı (boş bellek); verilmezse süreç içi
 * varsayılan (ağ ve kök parmak izleri başına).
 */
export function resolveListVersionMemory(
  versionMemory: ListVersionMemory | "none" | undefined,
  environment: string,
  rootFingerprints: string[],
): ListVersionMemory {
  if (versionMemory === "none") return NO_MEMORY;
  return versionMemory ?? defaultMemoryFor(environment, rootFingerprints);
}
/** Süreç içi varsayılan sürüm belleklerini (ulusal ve dış listeler) sıfırlar (testler; kalıcı belleğe dokunmaz). */
export function resetDefaultListVersionMemory() {
  defaultMemories.clear();
}

/** TL2: yeni sürümü son görülenle karşılaştırır; sorun varsa hata iletisi döner. */
function rollbackProblem(
  label: string,
  last: ListMark | null | undefined,
  next: ListMark & { previous_version_hash: string | null },
): string | null {
  if (!last) return null;
  // kimlik imza bölümünün yazılışından bağımsız: kanonik biçimlerden biri ortaksa aynı içeriktir (`jwsMarkForms`)
  const lastForms = markForms(last);
  if (next.version < last.version)
    return `TL2: ${label} version ${next.version} older than last seen ${last.version} (rollback)`;
  if (next.version === last.version)
    return markForms(next).some((h) => lastForms.includes(h))
      ? null
      : `TL2: ${label} version ${next.version} seen before with different content`;
  const prevIsLast = next.previous_version_hash !== null && lastForms.includes(next.previous_version_hash);
  if (next.version === last.version + 1 && !prevIsLast)
    return `TL2: ${label} previous_version_hash does not match the last seen version`;
  // Birden büyük atlama (0.8.3): aradaki sürümler görülmediğinden özet doğrulanamaz (tam denetim arşivle yapılır); ama atlayan
  // sürüm öncülü olarak son görüleni gösteriyorsa sürüm numarası ile özet zinciri çelişir — kabul edilmez.
  if (next.version > last.version + 1 && prevIsLast)
    return `TL2: ${label} version jumps ${last.version} → ${next.version} but previous_version_hash points at the last seen version`;
  return null;
}

/** TL1: liste aşamasında operatör vekildir; kimin adına çalıştığı boş bırakılamaz. */
function checkOperator(label: string, op: { status: string; on_behalf_of?: string }) {
  if (op.status === "provisional" && !op.on_behalf_of?.trim())
    throw new Error(`TL1: ${label} operator is provisional but on_behalf_of is empty — DURDU`);
}

export interface TrustSetInput {
  lotlJws: string;
  nationalListJws: Record<string, string>; // state_code → jws
  anchorsJsonl: string; // satırlar JWS
  rootFingerprints: string[]; // lotl imzacı parmak izleri (hex)
  now?: Date;
  /** İstemci (cüzdan): çapa günlüğünü yükleme — RP/kurum sorguları için gerekmez; tazelik yalnızca listelerden. */
  skipAnchors?: boolean;
  /** Yalnızca bu devletlerin ulusal listeleri beklenir (ör. ["TR"]); verilmezse tüm ACTIVE listeler. */
  states?: string[];
  /**
   * ADR-0093 UL2: zorunlu ülke listeleri (kendi ülkesi). Verilirse bunlar dışındaki listeler isteğe bağlıdır: eksik, doğrulanamaz,
   * geri sarılmış ya da biçim dışıysa yüklenmez (`store.unavailable_states`), süresi geçmişse genel tazeliği bozmaz — yalnız o ülkenin
   * kurumlarına dair sorular UNKNOWN döner. Verilmezse bugünkü davranış: beklenen her liste zorunludur. ADR-0102: kayıt makamı rolü
   * ve kök CA bağı listenin zorunlu ya da isteğe bağlı olmasından bağımsız denetlenir (LR1–LR4).
   */
  requiredStates?: string[];
  /** Çapa günlüğünün son satırı bundan eskiyse liste bayat sayılır (varsayılan 2 saat — saatlik kadans). */
  anchorMaxAgeMs?: number;
  /**
   * ADR-0036: dış listeler (list_id → JWS). Eksik ya da doğrulanamayan dış liste Tamga listelerinin tazeliğini BOZMAZ: o listeye
   * bağlı sorular UNKNOWN döner (TrustSource). Verilmezse dış liste yüklenmez.
   */
  externalListJws?: Record<string, string>;
  /** ADR-0038 SB2: beklenen ağ (varsayılan "production"); listedeki `environment` farklıysa yükleme DURUR. */
  environment?: "production" | "sandbox";
  /**
   * TL2: kalıcı "son görülen" sürüm belleği (bkz. `ListVersionMemory`). Verilmezse süreç içi varsayılan bellek (ADR-0056);
   * `"none"` geri sarma denetimini kapatır.
   */
  versionMemory?: ListVersionMemory | "none";
}

/**
 * ADR-0093 (listeler arası yalıtım; SPEC-ID-0002): ülke listesindeki kurum ve kök CA kimlikleri o listenin ülke koduyla ve kaydın
 * sertifika parmak iziyle türetilmiş olmalı. Böylece bir liste başka bir ülkenin kimliğini taşıyamaz; uymayan liste yüklenmez.
 *
 * ADR-0102: aşağıdaki iki kural HER ülke listesinde denetlenir — liste zorunlu, isteğe bağlı ya da istemcinin kendi ülkesi olsun;
 * yükleyici doğrudan, klasörden ya da ek ülke listesiyle çağrılsın. Kuralı çiğneyen isteğe bağlı liste yüklenmez (o ülke UNKNOWN),
 * zorunlu liste yüklemeyi durdurur (LR2; hatayı çağıran yol belirler).
 *  - LR1 (ADR-0093 K3): doğrulayıcı kaydı (ve ona bağlı kapı grupları) yalnız LOTL'daki kayıt makamı rolü ACTIVE ya da PROVISIONAL
 *    olan ülkenin listesinde — öteki listeler başka ülkenin doğrulayıcı adını gölgeleyemesin, kendi doğrulayıcısını da uyduramasın.
 *    LR3: LOTL kaydında `roles` yoksa rol etkin değildir (`registrarActive` çağıranda LOTL'dan hesaplanır; varsayılanı yok).
 *  - LR4: kurum yalnız kendi listesinin kök CA'sına bağlanır (başka listenin kökü iptal edilse de ayakta kalmasın).
 */
function checkDerivedIds(tl: NationalList, registrarActive: boolean) {
  const cc = tl.state_code;
  if (!registrarActive && tl.relying_parties.length)
    throw new Error(`tl-${cc}: relying parties in a list whose registrar role is not active (ADR-0102 LR1)`);
  const own = new Set(tl.root_cas.map((r) => r.ca_id));
  for (const i of tl.issuers)
    if (!own.has(i.parent_ca_id))
      throw new Error(`tl-${cc}: issuer ${i.slug} parent CA is not a root CA of this list (ADR-0102 LR4)`);
  for (const i of tl.issuers)
    if (i.issuer_id !== idFromFingerprintHex(cc, i.cert_fingerprint_sha256))
      throw new Error(
        `tl-${cc}: issuer ${i.slug} issuer_id is not derived from ${cc} and its certificate (SPEC-ID-0002)`,
      );
  for (const ca of tl.root_cas)
    if (ca.ca_id !== idFromFingerprintHex(cc, ca.cert_fingerprint_sha256))
      throw new Error(`tl-${cc}: root CA ca_id is not derived from ${cc} and its certificate (SPEC-ID-0002)`);
}

export interface LoadReport {
  lotlVersion: number;
  nationalVersions: Record<string, number>;
  anchorsSeq: number;
  /** Bu yüklemede doğrulanan satır sayısı (kontrol noktası dahil); arşivdekiler sayılmaz. */
  anchorsLoaded: number;
  /** TL12: günlük kontrol noktasıyla başlıyorsa arşiv bilgisi; tam geçmiş için `archive.file` okunur. */
  checkpoint: { file: string; sha256: string; seq_from: number; seq_to: number; lines: number } | null;
  healthy: boolean;
  warnings: string[];
}

export async function loadTrustSetWith(
  input: TrustSetInput,
  verifyJws: JwsVerifier,
): Promise<{ store: TrustStore; report: LoadReport }> {
  const now = input.now ?? new Date();
  // C6-Ö4 (güvenlik incelemesi 2026-11-18): NaN / Infinity / sıfır / negatif sınır bayatlık denetimini sessizce kapatırdı
  // (`x > NaN` hep false) — verilen değer sonlu ve pozitif olmalı
  if (input.anchorMaxAgeMs !== undefined && !(Number.isFinite(input.anchorMaxAgeMs) && input.anchorMaxAgeMs > 0))
    throw new RangeError("anchorMaxAgeMs must be a finite positive number of milliseconds");
  const warnings: string[] = [];

  // 1) LOTL
  const lotlV = await verifyJws<unknown>(input.lotlJws, new Set(input.rootFingerprints));
  rejectXmlListSigner(lotlV.raw, "lotl");
  const lotlRaw = lotlV.payload as { list_format_version?: string };
  if (!KNOWN_FORMAT_VERSIONS.has(String(lotlRaw.list_format_version))) {
    throw new Error(`CMP2: bilinmeyen list_format_version=${lotlRaw.list_format_version} — DURDU`);
  }
  const lotl: Lotl = Lotl.parse(lotlV.payload);
  const expectedEnv = input.environment ?? "production";
  if ((lotl.environment ?? "production") !== expectedEnv)
    throw new Error(`SB2: lotl environment=${lotl.environment ?? "production"}, beklenen ${expectedEnv} — DURDU`);
  checkOperator("lotl", lotl.operator);
  const mem =
    input.versionMemory === "none"
      ? undefined
      : resolveListVersionMemory(input.versionMemory, expectedEnv, input.rootFingerprints);
  const marks: Array<[string, ListMark]> = [];
  const lotlMark = listMarkOf(lotl.version, lotlV.raw);
  const lotlProblem = rollbackProblem("lotl", mem?.get("lotl"), {
    ...lotlMark,
    previous_version_hash: lotl.previous_version_hash,
  });
  if (lotlProblem) throw new Error(`${lotlProblem} — DURDU`);
  marks.push(["lotl", lotlMark]);
  let healthy = true;
  if (new Date(lotl.next_update) < now) {
    healthy = false;
    warnings.push(`lotl next_update passed (${lotl.next_update})`);
  }

  const store = new TrustStore();
  store.applyLotl(lotl, lotlV.raw, now);

  // 2) Ulusal listeler — zorunlular önce (ADR-0093: isteğe bağlı bir liste zorunlu listenin kimliklerini önceden kapatamasın)
  const nationalVersions: Record<string, number> = {};
  const required = input.requiredStates?.map((s) => s.trim().toUpperCase());
  if (required && required.length === 0)
    throw new RangeError("requiredStates must name at least one state (ADR-0093 UL2)");
  const isOptional = (cc: string) => !!required && !required.includes(cc);
  const optionalStates = new Set<string>();
  const pointers = lotl.national_lists
    .filter((p) => p.status === "ACTIVE" && (!input.states || input.states.includes(p.state_code)))
    .sort((a, b) => Number(isOptional(a.state_code)) - Number(isOptional(b.state_code)));
  type NationalPtr = (typeof pointers)[number];
  type Verified = { ptr: NationalPtr; tl: NationalList; raw: string; key: string; mark: ListMark };
  /** İmza, biçim, ağ, türetilmiş kimlikler ve geri sarma denetimi — depoya dokunmaz. */
  const verifyNational = async (ptr: NationalPtr, jws: string): Promise<Verified> => {
    const fps = activeFps(ptr.signing_keys, now);
    if (fps.size === 0) throw new Error(`lotl: no active signing key for ${ptr.state_code}`);
    const v = await verifyJws<unknown>(jws, fps);
    rejectXmlListSigner(v.raw, `tl-${ptr.state_code}`);
    const raw = v.payload as { list_format_version?: string; state_code?: string };
    if (!KNOWN_FORMAT_VERSIONS.has(String(raw.list_format_version)))
      throw new Error(`CMP2: tl-${ptr.state_code} bilinmeyen format — DURDU`);
    const tl: NationalList = NationalList.parse(v.payload);
    if ((tl.environment ?? "production") !== expectedEnv)
      throw new Error(
        `SB2: tl-${ptr.state_code} environment=${tl.environment ?? "production"}, beklenen ${expectedEnv} — DURDU`,
      );
    if (tl.state_code !== ptr.state_code)
      throw new Error(`tl state_code mismatch: ${tl.state_code} ≠ ${ptr.state_code}`);
    checkOperator(`tl-${tl.state_code}`, tl.operator);
    // ADR-0102 LR1/LR3: kayıt makamı rolü LOTL'dan; `roles` ya da rol yoksa etkin değil
    const registrar = (ptr.roles as Record<string, { status?: string }> | undefined)?.registrar?.status;
    checkDerivedIds(tl, registrar === "ACTIVE" || registrar === "PROVISIONAL");
    const key = `tl-${tl.state_code}`;
    const mark = listMarkOf(tl.version, v.raw);
    const tlProblem = rollbackProblem(key, mem?.get(key), { ...mark, previous_version_hash: tl.previous_version_hash });
    if (tlProblem) throw new Error(`${tlProblem} — DURDU`);
    return { ptr, tl, raw: v.raw, key, mark };
  };
  const applyVerified = ({ tl, raw, key, mark }: Verified, optional: boolean) => {
    store.applyNationalList(tl, raw);
    marks.push([key, mark]);
    if (optional) {
      optionalStates.add(tl.state_code);
      store.optional_national_deadlines.set(tl.state_code, new Date(tl.next_update));
      if (new Date(tl.next_update) < now)
        warnings.push(`tl-${tl.state_code} next_update passed — its institutions answer UNKNOWN (ADR-0093 UL2)`);
    } else if (new Date(tl.next_update) < now) {
      healthy = false;
      warnings.push(`tl-${tl.state_code} next_update passed`);
    }
    nationalVersions[tl.state_code] = tl.version;
  };
  const notLoaded = (cc: string, why: string) => {
    store.unavailable_states.add(cc);
    warnings.push(`tl-${cc.toLowerCase()}: ${why} — not loaded (ADR-0093 UL2)`);
  };
  const candidates: Verified[] = [];
  for (const ptr of pointers) {
    const optional = isOptional(ptr.state_code);
    const jws = input.nationalListJws[ptr.state_code];
    if (!jws) {
      warnings.push(`tl-${ptr.state_code.toLowerCase()} verilmedi`);
      if (optional) store.unavailable_states.add(ptr.state_code);
      else healthy = false;
      continue;
    }
    // zorunlu liste hemen uygulanır (hatası yüklemeyi durdurur); isteğe bağlılar önce yalnız doğrulanır
    if (!optional) applyVerified(await verifyNational(ptr, jws), false);
    else
      try {
        candidates.push(await verifyNational(ptr, jws));
      } catch (e) {
        notLoaded(ptr.state_code, (e as Error).message);
      }
  }
  // ADR-0093 yalıtım, isteğe bağlı listeler arasında: LOTL'daki sırası önde olan liste ötekinin kimliğini önceden kapatıp onu
  // düşürememeli ("ilk gelen kazanır" yok). Aynı kurum (kimlik ya da imza sertifikası), kök CA, doğrulayıcı istemci kimliği ya da
  // şema kimliği iki isteğe bağlı listede görünürse İKİ liste de uygulanmaz — o ülkelerin kurumları UNKNOWN olur (UL2).
  const owners = new Map<string, Set<string>>();
  const idsOf = (tl: NationalList) => [
    ...tl.issuers.flatMap((i) => [
      `issuer ${i.issuer_id}`,
      ...(i.cert_fingerprint_sha256 ? [`issuer certificate ${i.cert_fingerprint_sha256.toLowerCase()}`] : []),
    ]),
    ...tl.root_cas.map((ca) => `root CA ${ca.ca_id}`),
    ...tl.relying_parties.map((rp) => `relying party ${rp.client_id}`),
    ...tl.national_schemas.map((s) => `schema ${s.schema_id}`),
  ];
  for (const c of candidates)
    for (const id of idsOf(c.tl)) {
      const set = owners.get(id) ?? new Set<string>();
      set.add(c.tl.state_code);
      owners.set(id, set);
    }
  for (const c of candidates) {
    const cc = c.tl.state_code;
    const clash = idsOf(c.tl).find((id) => (owners.get(id)?.size ?? 0) > 1);
    if (clash) {
      const others = [...owners.get(clash)!].filter((s) => s !== cc).join(", ");
      notLoaded(cc, `${clash} also listed by ${others} — neither list applied (ADR-0093)`);
      continue;
    }
    try {
      applyVerified(c, true);
    } catch (e) {
      notLoaded(cc, (e as Error).message);
    }
  }

  // ADR-0093 UL2: zorunlu liste gerçekten yüklenmiş olmalı (LOTL'da ETKİN değil, yanlış kod ya da süzgeç dışı → sağlıksız)
  for (const cc of required ?? [])
    if (!store.national.has(cc)) {
      healthy = false;
      warnings.push(`required national list tl-${cc.toLowerCase()} not loaded`);
    }

  // 2b) ADR-0036 dış listeler — imzacı LOTL'da sabitlenmiş parmak izi; kapsam dışı kayıtlar alınmaz (FD2)
  if (input.externalListJws)
    warnings.push(...(await applyExternalListsWith(store, input.externalListJws, verifyJws, now, mem ?? NO_MEMORY)));

  // 3) Çapa günlüğü — hash zinciri + imza (istemci atlayabilir)
  const anchorFps = activeFps(lotl.anchor_signing_keys, now);
  const lines = input.skipAnchors ? [] : input.anchorsJsonl.split(/\r?\n/).filter((l) => l.trim().length > 0);
  let prevHash: string | null = null;
  let expectedSeq = 0;
  let lastTs: Date | null = null;
  let checkpoint: Anchor | null = null;
  // TL2 çapa günlüğü için: son kabul edilen satır (seq + kanonik özetleri). Daha kısa (kesilmiş) bir günlük ya da hatırlanan seq'te
  // başka satır taşıyan günlük reddedilir — yoksa eski bir günlük sunularak iptal öncesi status token'ı D5'ten geçebilirdi.
  // Sandbox'ta çapa günlüğü sıfırlamada yeniden başlar (ADR-0038 SB5): bellek yalnız gerçek ağda uygulanır
  const anchorsMemory = !input.skipAnchors && expectedEnv === "production";
  const anchorsMark = anchorsMemory ? (mem?.get("anchors") ?? undefined) : undefined;
  let lastLine = "";
  for (const [i, line] of lines.entries()) {
    const v = await verifyJws<unknown>(line, anchorFps);
    const a: Anchor = Anchor.parse(v.payload);
    if (anchorsMark) {
      if (a.seq === anchorsMark.version && !jwsMarkForms(line).some((h) => markForms(anchorsMark).includes(h)))
        throw new Error(`TL2: anchors line ${a.seq} differs from the one seen before — DURDU`);
      // baştaki kontrol noktası hatırlanan satırın hemen ardındaysa öncül özeti o satırı göstermeli
      if (
        i === 0 &&
        a.seq === anchorsMark.version + 1 &&
        !(a.previous_hash !== null && markForms(anchorsMark).includes(a.previous_hash))
      )
        throw new Error(`TL2: anchors line ${a.seq} does not follow the line seen before — DURDU`);
    }
    if (i === 0 && a.kind === "checkpoint") {
      // TL12: imzalı kontrol noktası — önceki satırlar arşivde; zincir buradan devam eder
      if (a.seq !== a.archive.seq_to + 1)
        throw new Error(`anchors: checkpoint seq inconsistent (${a.seq} ≠ ${a.archive.seq_to + 1})`);
      // TL12: yükleyicinin başladığı kontrol noktası anlık durumu taşımak ZORUNDA; yoksa arşiv öncesi çapalar kaybolur
      if (!a.state) throw new Error("anchors: leading checkpoint carries no state snapshot (TL12) — re-archive");
      store.restoreSnapshot(a.state);
      checkpoint = a;
      expectedSeq = a.seq;
      prevHash = a.previous_hash;
    }
    if (a.seq !== expectedSeq) throw new Error(`anchors: seq out of order (expected ${expectedSeq}, got ${a.seq})`);
    if (a.previous_hash !== prevHash) throw new Error(`anchors: hash chain broken (seq ${a.seq})`);
    if (a.kind !== "checkpoint") store.applyAnchor(a);
    prevHash = sha256Tag(utf8(line));
    expectedSeq++;
    lastTs = new Date(a.ts);
    lastLine = line;
  }
  if (anchorsMark && expectedSeq - 1 < anchorsMark.version)
    throw new Error(
      `TL2: anchors log ends at seq ${expectedSeq - 1}, older than last seen ${anchorsMark.version} (rollback) — DURDU`,
    );
  if (anchorsMemory && lastLine) marks.push(["anchors", listMarkOf(expectedSeq - 1, lastLine)]);
  // Saatlik kadans: son satır 2 saatten eskiyse bayat (S5 mantığı; yayın aralığı kısaltılan ortamlarda `anchorMaxAgeMs` ile)
  const maxAgeMs = input.anchorMaxAgeMs ?? 2 * 3600 * 1000;
  if (!input.skipAnchors && (!lastTs || now.getTime() - lastTs.getTime() > maxAgeMs)) {
    healthy = false;
    warnings.push("anchors stale or empty");
  }

  const deadlines = [new Date(lotl.next_update).getTime()];
  // ADR-0093 UL2: isteğe bağlı listeler genel tazeliğe katılmaz (sorgu anında ülke başına bakılır)
  for (const [cc, { list }] of store.national)
    if (!optionalStates.has(cc)) deadlines.push(new Date(list.next_update).getTime());
  if (!input.skipAnchors && lastTs) deadlines.push(lastTs.getTime() + maxAgeMs);
  store.setFreshness({
    source: "list",
    healthy,
    lotlVersion: lotl.version,
    anchorsSeq: expectedSeq - 1,
    loadedAt: now,
    staleAfter: new Date(Math.min(...deadlines)),
  });
  // TL2: bellek yalnız bütün yükleme başarılıysa ilerler
  if (mem) for (const [k, m] of marks) mem.set(k, m);
  return {
    store,
    report: {
      lotlVersion: lotl.version,
      nationalVersions,
      anchorsSeq: expectedSeq - 1,
      anchorsLoaded: lines.length,
      checkpoint: checkpoint && checkpoint.kind === "checkpoint" ? checkpoint.archive : null,
      healthy,
      warnings,
    },
  };
}

/**
 * ADR-0036: LOTL'daki ETKİN dış listeleri (`external_lists`) verilen JWS'lerle doğrular ve depoya uygular. Her liste bağımsızdır:
 * biri doğrulanamazsa yalnız o yüklenmez (uyarı); Tamga listelerinin tazeliği etkilenmez. Geri sarma: son görülen
 * `LoTESequenceNumber`'dan küçük sıra numaralı liste yüklenmez; bellek `memory` — kalıcı bellek, `"none"` (denetim kapalı) ya da
 * verilmezse LOTL'un ağına göre süreç içi varsayılan (`resolveListVersionMemory`; kökler bilinmediğinden yalnız ağ başına; LOTL'u
 * yükleyen çağıran aynı belleği vermeli) — depo her yüklemede yeni kurulsa da bellek kalır.
 */
export async function applyExternalListsWith(
  store: TrustStore,
  externalListJws: Record<string, string>,
  verifyJws: JwsVerifier,
  now: Date,
  memoryOpt?: ListVersionMemory | "none",
): Promise<string[]> {
  const memory = resolveListVersionMemory(memoryOpt, store.lotl.environment ?? "production", []);
  const warnings: string[] = [];
  for (const ptr of store.lotl.external_lists ?? []) {
    if (ptr.status !== "ACTIVE") continue;
    if (ptr.format !== "etsi-lote-json" && ptr.format !== "etsi-tl-xml") {
      warnings.push(`external ${ptr.list_id}: format ${ptr.format} not supported by this reader — not loaded`);
      continue;
    }
    const body = externalListJws[ptr.list_id];
    if (!body) {
      warnings.push(`external ${ptr.list_id}: not provided`);
      continue;
    }
    try {
      const fps = activeFps(ptr.signing_keys, now);
      if (fps.size === 0) throw new Error("no active signing key");
      // LoTE: JAdES (JWS) imzası; TL (ETSI TS 119 612): zarflanmış XML imzası — ikisinde de imzacı sabitlenmiş parmak izi (FD1)
      let lote: ParsedLote;
      let raw: string;
      if (ptr.format === "etsi-tl-xml") {
        lote = readTrustedListXml(body, fps).list;
        raw = body;
      } else {
        const v = await verifyJws<unknown>(body, fps, { typ: null });
        lote = parseLote(v.payload);
        raw = v.raw;
      }
      if (lote.territory !== ptr.territory) throw new Error(`territory mismatch: ${lote.territory} ≠ ${ptr.territory}`);
      const key = `ext:${ptr.list_id}`;
      const prev = store.external_lists.get(ptr.list_id);
      const last = memory.get(key);
      const lastSeq = Math.max(prev?.sequence ?? -1, last?.version ?? -1);
      if (lote.sequence < lastSeq)
        throw new Error(`sequence ${lote.sequence} older than the last seen list (${lastSeq}, rollback)`);
      warnings.push(...store.applyExternalList(ptr, lote));
      for (const w of lote.warnings ?? []) warnings.push(`external ${ptr.list_id}: ${w}`);
      memory.set(key, { version: lote.sequence, hash: sha256Tag(utf8(raw)) });
      if (lote.nextUpdate < now)
        warnings.push(`external ${ptr.list_id}: NextUpdate passed — its entries answer UNKNOWN`);
    } catch (e) {
      warnings.push(`external ${ptr.list_id}: ${(e as Error).message} — not loaded`);
    }
  }
  return warnings;
}
