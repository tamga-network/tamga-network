/**
 * AB TS10 — işlem günlüğü ve taşıma nesnesi (ARF konu 34, DASH_07; CIR 2024/2979 md. 9, 13).
 *  - İşlem günlüğü (`TransactionLog`) ve taşıma verisi (`MigrationData`) TS10 §3 veri modelinde üretilir.
 *  - Dışa aktarma parolayla şifreli JWE: `PBES2-HS256+A128KW` + `A128GCM` (TS10 §5). Saf TS (RN/Hermes): @noble.
 *  - Cihaza bağlı belgelerin özel anahtarları TAŞINMAZ; yeni cüzdanda `listOfCredentials`'taki belgeler kurumlardan yeniden
 *    alınır. Tamga'da cihaza bağlı olmayan belge yoktur (`nonDeviceBoundCredentials` boş).
 *  - Günlükte değer yok, yalnız alan adları (WL4). Doğrulayıcı/kurum bilgisi dışa aktarma anında imzalı güven listesinden
 *    doldurulur (`lookup`); kayıtta olmayan zorunlu alan boş bırakılmaz, bilinen kadarı yazılır.
 *  - `x_tamga`: aynı cüzdan yazılımına geri yüklemek için Tamga'nın kendi günlüğü (TS10 okuyucuları bilinmeyen alanı yok sayar).
 */
import { gcm, aeskw } from "@noble/ciphers/aes.js";
import { pbkdf2, pbkdf2Async } from "@noble/hashes/pbkdf2.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { randomBytes as nobleRandom } from "@noble/hashes/utils.js";
import { b64u, b64uDecode, concat, utf8 } from "./b64.js";
import type { PresentationLogEntry, WalletEvent, WalletState } from "./store.js";

export const TS10_ALG = "PBES2-HS256+A128KW";
export const TS10_ENC = "A128GCM";
/** Dışa aktarmanın varsayılan PBKDF2-HMAC-SHA256 yineleme sayısı (0.8.3: 600 000 — OWASP güncel önerisi; önce 200 000). */
export const TS10_DEFAULT_ITERATIONS = 600_000;
/** Dışa aktarmanın alt sınırı (ADR-0027 K1: "PBKDF2 en az 200 000 yineleme") — altı reddedilir (0.8.3; önce denetlenmiyordu). */
export const TS10_MIN_ITERATIONS = 200_000;
/**
 * İçe aktarmanın alt sınırı: daha az yinelemeyle şifrelenmiş dosya açılmaz (0.8.3; önce 1 000) — zayıf türetilmiş dosya kişiye
 * "güvenli yedek" gibi sunulmaz. 0.8.2 ve öncesinin 200 000'lik dosyaları açılır.
 */
export const TS10_MIN_IMPORT_ITERATIONS = 100_000;
const MAX_ITERATIONS = 2_000_000; // içe aktarmada aşırı yüke karşı
/**
 * Dışa aktarmada parolanın alt sınırı (karakter). 2026-11-16: 8 → 12 (taşıma dosyası cihaz dışına çıkar ve çevrim dışı
 * denenebilir; kısa parola PBKDF2'ye rağmen zayıf kalır). İçe aktarmada uzunluk denetlenmez: eski 8+ karakterli dosyalar açılır.
 */
export const TS10_MIN_PASSWORD = 12;

export interface Ts10Identifier {
  type: string;
  identifier: string;
}
export interface Ts10LangString {
  lang: string;
  content: string;
}
/** Güven listesinden: doğrulayıcı ya da kurum (yalnız kurumlar; kişi verisi yok). */
export interface Ts10Party {
  identifier?: Ts10Identifier;
  name: string;
  /** [ülke, e-posta | telefon | web …] */
  contact: string[];
  registrarURL?: string;
  purpose?: Ts10LangString[];
  privacyPolicy?: string;
  dpaName?: string;
  dpaCountry?: string;
  dpaContact?: string[];
  /** kurum: QEAAProvider | NonQEAAProvider | PubEEAProvider | PIDProvider */
  issuerType?: string;
  supplyPointURL?: string;
}
export interface Ts10Lookup {
  /**
   * `claims`: istenen alanlar — doğrulayıcının aynı türde birden çok kullanımı varsa amacı isteği karşılayan kullanımdan seçmek için.
   * `path` (ADR-0110): isteğin yolu — verilirse amaç ve gizlilik politikası yalnız o yoldaki kullanımdan alınır
   * (`intermediary`: isteği imzalayan aracının günlükteki kimliği; yoksa istek aracısızdır). Verilmezse yola bakılmaz.
   */
  relyingParty?: (
    clientId: string,
    vct: string,
    claims?: string[],
    path?: { intermediary?: string },
  ) => Ts10Party | undefined;
  issuer?: (issuerId: string) => Ts10Party | undefined;
}

/** Tamga kayıt kimlik numarası → TS2 §2.8.2 Identifier */
export function ts10Identifier(ids: Array<{ scheme: string; value: string }> | undefined): Ts10Identifier | undefined {
  const vkn = ids?.find((i) => i.scheme === "TR-VKN");
  if (vkn) return { type: "http://data.europa.eu/eudi/id/TIN", identifier: vkn.value };
  const lei = ids?.find((i) => i.scheme === "LEI");
  if (lei) return { type: "http://data.europa.eu/eudi/id/LEI", identifier: lei.value };
  const m = ids?.[0];
  return m ? { type: `urn:tamga:id:${m.scheme}`, identifier: m.value } : undefined;
}
/** Tamga sınıfı → TS10 issuerType */
export const ts10IssuerType = (klass: string | undefined) =>
  klass === "QUALIFIED" ? "QEAAProvider" : klass === "PUB" ? "PubEEAProvider" : "NonQEAAProvider";

const isoSec = (ms: number) => new Date(ms).toISOString().slice(0, 19); // TS10: YYYY-MM-DDTHH:mm:ss
const txId = (kind: string, ts: number, i: number) => b64u(sha256(utf8(`${kind}|${ts}|${i}`))).slice(0, 22); // yerel, anlamsız; kişisel veri içermez

function party(p: Ts10Party | undefined, fallbackName: string) {
  return {
    ...(p?.identifier ? { interactingPartyIdentifier: p.identifier } : {}),
    interactingPartyName: p?.name ?? fallbackName,
    interactingPartyContact: p?.contact ?? [],
  };
}

/** AB TS10 §3.3: aracı varsa `isIntermediary` TRUE ve aracının adı / kimliği / iletişimi; asıl doğrulayıcı `interactingParty*`. */
function intermediaryOf(e: PresentationLogEntry, lookup: Ts10Lookup) {
  if (!e.intermediary) return { isIntermediary: false };
  const im = lookup.relyingParty?.(e.intermediary, e.vct);
  return {
    isIntermediary: true,
    ...(im?.identifier ? { intermediaryIdentifier: im.identifier } : {}),
    intermediaryName: im?.name ?? e.intermediary,
    ...(im?.contact?.length ? { intermediaryContact: im.contact } : {}),
  };
}

function presentationTx(e: PresentationLogEntry, i: number, lookup: Ts10Lookup) {
  // ADR-0110: amaç isteğin yolundaki kullanımdan (aracılı istekte o aracının kullanımı, doğrudan istekte aracısız kullanım)
  const rp = lookup.relyingParty?.(e.clientId, e.vct, e.requested ?? e.disclosed, { intermediary: e.intermediary });
  const presented = e.outcome === "sent" ? e.disclosed : [];
  return {
    presentation: {
      ...party(rp, e.clientId),
      interactingPartyType: "ServiceProvider",
      ...intermediaryOf(e, lookup),
      ...(rp?.registrarURL ? { registrarURL: rp.registrarURL } : {}),
      ...(rp?.purpose ? { purpose: rp.purpose } : {}),
      ...(rp?.privacyPolicy
        ? { privacyPolicy: { type: "http://data.europa.eu/eudi/policy/privacy-policy", policyURI: rp.privacyPolicy } }
        : {}),
      ...(rp?.dpaName ? { dpaName: rp.dpaName, dpaCountry: rp.dpaCountry, dpaContact: rp.dpaContact ?? [] } : {}),
      listOfClaimsRequested: [{ credentialIdentifier: e.vct, claims: e.requested ?? e.disclosed }],
      listOfClaimsPresented: presented.length ? [{ credentialIdentifier: e.vct, claims: presented }] : [],
      ...(e.outcome !== "sent"
        ? { reasonOfNoncompletion: e.outcome === "declined" ? "declined by user" : "error" }
        : {}),
    },
    transactionIdentifier: txId("p", e.ts, i),
    time: isoSec(e.ts),
    transactionType: "Presentation",
    transactionResult: e.outcome === "sent" ? "Completed" : "NotCompleted",
  };
}

function eventTx(e: WalletEvent, i: number, state: WalletState, lookup: Ts10Lookup) {
  const base = { transactionIdentifier: txId("e", e.ts, i), time: isoSec(e.ts), transactionResult: "Completed" };
  if (e.kind === "deleted") {
    const issuer = state.credentials.find((c) => c.vct === e.vct);
    const ip = issuer ? lookup.issuer?.(issuer.issuerId) : undefined;
    return {
      ...base,
      transactionType: "CredentialDeletion",
      credentialDeletion: {
        credentialIdentifier: e.vct,
        ...(ip?.identifier ? { credentialIssuerIdentifier: ip.identifier } : {}),
        credentialIssuerName: ip?.name ?? e.typeName,
      },
    };
  }
  if (e.kind === "deletion_request") {
    const rp = e.clientId ? lookup.relyingParty?.(e.clientId, e.vct, e.claims) : undefined;
    return {
      ...base,
      transactionType: "DataDeletionRequest",
      dataDeletionRequest: {
        ...(rp?.identifier ? { interactingPartyIdentifier: rp.identifier } : {}),
        interactingPartyName: rp?.name ?? e.clientId ?? "",
        listOfClaims: [{ credentialIdentifier: e.vct, claims: e.claims ?? [] }],
      },
    };
  }
  if (e.kind === "dpa_report")
    return {
      ...base,
      transactionType: "DPAReport",
      dpaReport: { dpaName: e.authority ?? "", dpaCountry: "TR" },
    };
  if (e.kind === "issuance_failed" || e.kind === "reissued") {
    const ip = state.credentials.find((c) => c.vct === e.vct);
    const info = ip ? lookup.issuer?.(ip.issuerId) : undefined;
    return {
      ...base,
      transactionType: "CredentialIssuance",
      transactionResult: e.kind === "issuance_failed" ? "Failed" : "Completed",
      credentialIssuance: {
        ...(info?.identifier ? { interactingPartyIdentifier: info.identifier } : {}),
        interactingPartyType: info?.issuerType ?? "NonQEAAProvider",
        interactingPartyName: info?.name ?? e.issuer ?? e.typeName,
        interactingPartyContact: info?.contact ?? [],
        credentialIdentifier: [e.vct],
        isUserTriggered: true,
      },
    };
  }
  // TS10'da karşılığı olmayan olaylar (takma ad, doğrulayan kipi) dışa aktarılmaz
  return null;
}

/** TS10 §3.16 TransactionLog — sunumlar, silme/haklar olayları ve belge alımları, zamana göre. */
export function ts10TransactionLog(state: WalletState, lookup: Ts10Lookup = {}) {
  const txs: Array<{ time: string } & Record<string, unknown>> = [];
  state.presentationLog.forEach((e, i) => txs.push(presentationTx(e, i, lookup)));
  (state.events ?? []).forEach((e, i) => {
    const t = eventTx(e, i, state, lookup);
    if (t) txs.push(t);
  });
  state.credentials.forEach((c, i) => {
    const ip = lookup.issuer?.(c.issuerId);
    txs.push({
      credentialIssuance: {
        ...(ip?.identifier ? { interactingPartyIdentifier: ip.identifier } : {}),
        interactingPartyType: ip?.issuerType ?? "NonQEAAProvider",
        interactingPartyName: ip?.name ?? c.issuer,
        interactingPartyContact: ip?.contact ?? [],
        credentialNumberRequested: c.copies.length,
        credentialNumberIssued: c.copies.length,
        credentialIdentifier: [c.vct],
        isUserTriggered: true,
      },
      transactionIdentifier: txId("i", c.receivedAt, i),
      time: isoSec(c.receivedAt),
      transactionType: "CredentialIssuance",
      transactionResult: "Completed",
    });
  });
  return txs.sort((a, b) => a.time.localeCompare(b.time));
}

/**
 * AB TS8 (veri koruma kurumuna bildirim; RPT_DPA_04, arayüz I1) — bildirime eklenecek makine okunur ek: bildirilen isteğin TS10
 * normalleştirilmiş günlük kaydı (doğrulayıcının kimliği ve adı, kayıt verisi, istenen ve gönderilen alan ADLARI; değer yok — WL4).
 * `transactionIdentifier` aynı kaydın `ts10TransactionLog`'daki tanımlayıcısıdır. Kayıt cüzdanın günlüğünde değilse hata.
 * Cüzdan eki bildirim e-postasına dosya olarak ekler (TS8 §3.4); kurumun iletişim bilgisi kayıt sertifikasının
 * `supervisory_authority` alanından gelir (RPT_DPA_01/06).
 */
export function ts8ReportAttachment(state: WalletState, entry: PresentationLogEntry, lookup: Ts10Lookup = {}) {
  const i = state.presentationLog.indexOf(entry);
  if (i < 0) throw new Error("ts8: presentation entry is not in the wallet log");
  return { transactionLog: [presentationTx(entry, i, lookup)] }; // TS10 §3.18'deki `transactionLog` ile aynı biçim
}

/** TS10 §3.18 MigrationData. Belgelerin değerleri ve anahtarları girmez; yalnız yeniden alınacak belgelerin listesi. */
/**
 * `includeLog`: işlem günlüğü dosyaya girsin mi (varsayılan evet — ADR-0027 / D-WALLET-2: kişinin başlattığı şifreli
 * dışa aktarma). `false` yalnız belge listesi.
 */
export function ts10MigrationData(state: WalletState, lookup: Ts10Lookup = {}, opts: { includeLog?: boolean } = {}) {
  const withLog = opts.includeLog !== false;
  const seen = new Set<string>();
  const listOfCredentials = state.credentials
    .filter((c) => !c.revokedLocally && c.status?.value !== "revoked")
    .filter((c) => (seen.has(`${c.issuerId}|${c.vct}`) ? false : (seen.add(`${c.issuerId}|${c.vct}`), true)))
    .map((c) => {
      const ip = lookup.issuer?.(c.issuerId);
      return {
        credentialIdentifier: c.vct,
        format: "dc+sd-jwt",
        issuerIdentifier: ip?.identifier ? [ip.identifier] : [],
        issuerType: ip?.issuerType ?? "NonQEAAProvider",
        issuerName: ip?.name ?? c.issuer,
        supplyPointURL: ip?.supplyPointURL ?? c.issuer,
        x_tamga_issuer_id: c.issuerId,
      };
    });
  return {
    transactionLog: withLog ? ts10TransactionLog(state, lookup) : [],
    listOfCredentials,
    nonDeviceBoundCredentials: [] as Array<{ format: string; credential: string }>,
    x_tamga: {
      format: "tamga-wallet-migration/1",
      presentationLog: withLog ? state.presentationLog : [],
      events: withLog ? (state.events ?? []) : [],
      settings: { autoRefresh: state.settings.autoRefresh, theme: state.settings.theme },
    },
  };
}
export type Ts10MigrationData = ReturnType<typeof ts10MigrationData>;

// ---------------------------------------------------------------- JWE (TS10 §5)
type Kdf = (password: Uint8Array, salt: Uint8Array, c: number) => Uint8Array | Promise<Uint8Array>;
const syncKdf: Kdf = (p, s, c) => pbkdf2(sha256, p, s, { c, dkLen: 16 });
/** Telefonda arayüzü dondurmamak için olay döngüsüne nefes aldıran PBKDF2 (@noble asyncTick). */
const asyncKdf: Kdf = (p, s, c) => pbkdf2Async(sha256, p, s, { c, dkLen: 16, asyncTick: 20 });
// RFC 7518 §4.8.1.1: salt = UTF8(alg) || 0x00 || p2s
const saltOf = (p2s: Uint8Array) => concat(utf8(TS10_ALG), new Uint8Array([0]), p2s);
const pwBytes = (password: string) => utf8(password.normalize("NFC"));

function sealWith(obj: unknown, kekBytes: Uint8Array, h: string, rnd: (n: number) => Uint8Array): string {
  const cek = rnd(16);
  const encKey = aeskw(kekBytes).encrypt(cek);
  const iv = rnd(12);
  const sealed = gcm(cek, iv, utf8(h)).encrypt(utf8(JSON.stringify(obj)));
  const ct = sealed.subarray(0, sealed.length - 16);
  const tag = sealed.subarray(sealed.length - 16);
  return [h, b64u(encKey), b64u(iv), b64u(ct), b64u(tag)].join(".");
}
function prepareSeal(password: string, opts: { iterations?: number; randomBytes?: (n: number) => Uint8Array }) {
  if (password.length < TS10_MIN_PASSWORD) throw new Error(`password must be at least ${TS10_MIN_PASSWORD} characters`);
  const rnd = opts.randomBytes ?? nobleRandom;
  const p2s = rnd(16);
  const p2c = opts.iterations ?? TS10_DEFAULT_ITERATIONS;
  if (!Number.isInteger(p2c) || p2c < TS10_MIN_ITERATIONS || p2c > MAX_ITERATIONS)
    throw new Error(`iteration count must be an integer between ${TS10_MIN_ITERATIONS} and ${MAX_ITERATIONS}`);
  const h = b64u(utf8(JSON.stringify({ alg: TS10_ALG, enc: TS10_ENC, p2s: b64u(p2s), p2c, cty: "json" })));
  return { rnd, p2s, p2c, h };
}

/** Parolayla şifreli JWE (compact). Parola en az 12 karakter (`TS10_MIN_PASSWORD`); yinelemeler varsayılan 600 000, en az 200 000 (ADR-0027 K1). */
export function encryptTs10(
  obj: unknown,
  password: string,
  opts: { iterations?: number; randomBytes?: (n: number) => Uint8Array } = {},
): string {
  const p = prepareSeal(password, opts);
  return sealWith(obj, syncKdf(pwBytes(password), saltOf(p.p2s), p.p2c) as Uint8Array, p.h, p.rnd);
}
/** `encryptTs10`'un arayüzü dondurmayan sürümü (cüzdan uygulaması). */
export async function encryptTs10Async(
  obj: unknown,
  password: string,
  opts: { iterations?: number; randomBytes?: (n: number) => Uint8Array } = {},
): Promise<string> {
  const p = prepareSeal(password, opts);
  return sealWith(obj, await asyncKdf(pwBytes(password), saltOf(p.p2s), p.p2c), p.h, p.rnd);
}

export class Ts10DecryptError extends Error {}

function parseJwe(jwe: string) {
  const parts = jwe.trim().split(".");
  if (parts.length !== 5) throw new Ts10DecryptError("not a JWE");
  const [h, ek, ivB, ctB, tagB] = parts;
  let header: { alg?: string; enc?: string; p2s?: string; p2c?: number };
  try {
    header = JSON.parse(new TextDecoder().decode(b64uDecode(h)));
  } catch {
    throw new Ts10DecryptError("bad header");
  }
  if (header.alg !== TS10_ALG || header.enc !== TS10_ENC || !header.p2s || typeof header.p2c !== "number")
    throw new Ts10DecryptError("unsupported algorithm");
  if (!Number.isInteger(header.p2c) || header.p2c < TS10_MIN_IMPORT_ITERATIONS || header.p2c > MAX_ITERATIONS)
    throw new Ts10DecryptError("iteration count out of range");
  return { h, ek, ivB, ctB, tagB, p2s: b64uDecode(header.p2s), p2c: header.p2c };
}
function openWith<T>(j: ReturnType<typeof parseJwe>, kekBytes: Uint8Array): T {
  try {
    const cek = aeskw(kekBytes).decrypt(b64uDecode(j.ek));
    const plain = gcm(cek, b64uDecode(j.ivB), utf8(j.h)).decrypt(concat(b64uDecode(j.ctB), b64uDecode(j.tagB)));
    return JSON.parse(new TextDecoder().decode(plain)) as T;
  } catch {
    throw new Ts10DecryptError("wrong password or damaged file");
  }
}

/** Çözme: yanlış parola ya da bozuk dosya → `Ts10DecryptError` (ayrım yapılmaz). */
export function decryptTs10<T = unknown>(jwe: string, password: string): T {
  const j = parseJwe(jwe);
  return openWith<T>(j, syncKdf(pwBytes(password), saltOf(j.p2s), j.p2c) as Uint8Array);
}
/** `decryptTs10`'un arayüzü dondurmayan sürümü. */
export async function decryptTs10Async<T = unknown>(jwe: string, password: string): Promise<T> {
  const j = parseJwe(jwe);
  return openWith<T>(j, await asyncKdf(pwBytes(password), saltOf(j.p2s), j.p2c));
}

/**
 * Taşıma nesnesini yeni (boş) cüzdana uygular: günlük geri gelir; belgeler gelmez — dönen `toReissue` listesi kullanıcıya
 * "yeniden al" olarak gösterilir. Var olan günlük korunur, içe aktarılan önce gelir.
 */
export function applyMigration(
  state: WalletState,
  data: Ts10MigrationData,
  /** ARF Mig_07b: günlüğün geri yüklenmesi kişiye sorulur; `false` → yalnız belge listesi ve ayarlar */
  opts: { restoreLog?: boolean } = {},
): { state: WalletState; toReissue: Ts10MigrationData["listOfCredentials"] } {
  // Güvenlik incelemesi 2026-11-18: taşıma dosyası dışarıdan gelir (parola yalnız gizliliği korur) — `x_tamga` biçimi
  // denetlenir; biçimi bozuk günlük satırı ve ayar alınmaz (cüzdan durumuna yanlış türde değer girmez)
  const x = isObj(data?.x_tamga) ? (data.x_tamga as Rec) : undefined;
  const log = Array.isArray(x?.presentationLog) ? (x.presentationLog as unknown[]).filter(validLogEntry) : [];
  const events = Array.isArray(x?.events) ? (x.events as unknown[]).filter(validEvent) : [];
  const set = isObj(x?.settings) ? (x.settings as Rec) : {};
  const next: WalletState = {
    ...state,
    presentationLog: [...(opts.restoreLog === false ? [] : log), ...state.presentationLog],
    events: [...(opts.restoreLog === false ? [] : events), ...(state.events ?? [])],
    settings: {
      ...state.settings,
      ...(typeof set.autoRefresh === "boolean" ? { autoRefresh: set.autoRefresh } : {}),
      ...(THEMES.has(set.theme) ? { theme: set.theme as "system" | "dark" | "light" } : {}),
    },
  };
  return { state: next, toReissue: Array.isArray(data?.listOfCredentials) ? data.listOfCredentials : [] };
}

const isObj = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);
const isStrList = (v: unknown) => Array.isArray(v) && v.every((s) => typeof s === "string");
const optStr = (v: unknown) => v === undefined || typeof v === "string";
const THEMES = new Set<unknown>(["system", "dark", "light"]);
const OUTCOMES = new Set<unknown>(["sent", "declined", "error"]);
const EVENT_KINDS = new Set<unknown>([
  "deleted",
  "deletion_request",
  "dpa_report",
  "pseudonym_created",
  "pseudonym_deleted",
  "issuance_failed",
  "reissued",
  "w2w_verified",
]);
const CHANNELS = new Set<unknown>([undefined, "web", "email", "phone"]);
const W2W_OUTCOMES = new Set<unknown>([undefined, "valid", "invalid", "indeterminate"]);
/** `PresentationLogEntry` biçimi (değer yok; yalnız tür denetimi). */
function validLogEntry(e: unknown): e is PresentationLogEntry {
  if (!isObj(e)) return false;
  return (
    typeof e.ts === "number" &&
    Number.isFinite(e.ts) &&
    typeof e.clientId === "string" &&
    typeof e.vct === "string" &&
    isStrList(e.disclosed) &&
    (e.requested === undefined || isStrList(e.requested)) &&
    OUTCOMES.has(e.outcome) &&
    optStr(e.intermediary) &&
    (e.reused === undefined || e.reused === true)
  );
}
/** `WalletEvent` biçimi (bilinen tür, alanlar doğru türde). */
function validEvent(e: unknown): e is WalletEvent {
  if (!isObj(e)) return false;
  return (
    typeof e.ts === "number" &&
    Number.isFinite(e.ts) &&
    EVENT_KINDS.has(e.kind) &&
    typeof e.vct === "string" &&
    typeof e.typeName === "string" &&
    optStr(e.clientId) &&
    CHANNELS.has(e.channel) &&
    optStr(e.authority) &&
    (e.claims === undefined || isStrList(e.claims)) &&
    optStr(e.issuer) &&
    optStr(e.reason) &&
    W2W_OUTCOMES.has(e.outcome)
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Rec = Record<string, any>;
const contactOf = (r: Rec): string[] =>
  [r.postal_address?.country ?? "TR", r.contact?.email, r.contact?.phone, r.contact?.support_uri ?? r.info_uri].filter(
    (x): x is string => typeof x === "string" && !!x,
  );

/**
 * İmzası doğrulanmış güven listesinden (TrustSource) TS10 doldurucu. `registrarURL` = ulusal listenin adresi.
 * Günlükteki doğrulayıcı kimliği `VpRequest.rpKey`'dir: kayıtlı doğrulayıcıda `dns_name` (`:` yok), kayıtsızda client_id —
 * `rpRecordOf` ile aynı ayrım (güvenlik incelemesi 2026-12-02). `relyingPartyByDnsName` verilmezse yalnız kayıt kimliğiyle aranır.
 */
export function ts10LookupFromTrust(
  source: {
    relyingParty(clientId: string): unknown;
    relyingPartyByDnsName?(dnsName: string): unknown;
    issuer(issuerId: string): unknown;
  },
  registrarURL: string,
): Ts10Lookup {
  return {
    relyingParty(clientId, vct, claims, path) {
      const record = (id: string) =>
        (!id.includes(":") && source.relyingPartyByDnsName
          ? source.relyingPartyByDnsName(id)
          : source.relyingParty(id)) as Rec | null;
      const rp = record(clientId);
      if (!rp) return undefined;
      // ADR-0110 IU4: kullanımın yolu isteğin yoluyla aynı olmalı. Aracı listede çözülemiyorsa hiçbir kullanım eşleşmez (başka
      // yolun amacı yazılmaz). `path` verilmemişse (yolu bilinmeyen kayıt, ör. silme isteği) yola bakılmaz.
      const via = path?.intermediary ? (record(path.intermediary)?.dns_name ?? null) : undefined;
      const onPath = (s: Rec) => !path || (via !== null && s.via_intermediary === via);
      // amaç isteği karşılayan kullanımdan (onay ekranındaki `checkRp` kuralı; güvenlik incelemesi 2026-12-02): istenen alanların
      // hepsini kapsayan, yoksa türdeki ilk kullanım
      const ofType = ((rp.scopes ?? []) as Rec[]).filter((s) => s.vct === vct && onPath(s));
      const scope =
        (claims?.length
          ? ofType.find((s) => claims.every((c) => ((s.claims ?? []) as string[]).includes(c)))
          : undefined) ?? ofType[0];
      const sa = rp.supervisory_authority as Rec | undefined;
      return {
        identifier: ts10Identifier(rp.identifiers),
        name: rp.trade_name ?? rp.legal_name,
        contact: contactOf(rp),
        registrarURL,
        ...(scope
          ? {
              purpose: [
                { lang: "en", content: String(scope.purpose) },
                ...Object.entries((scope.purpose_localized ?? {}) as Record<string, string>).map(([lang, content]) => ({
                  lang,
                  content,
                })),
              ],
              ...(scope.privacy_policy_uri ? { privacyPolicy: String(scope.privacy_policy_uri) } : {}),
            }
          : {}),
        ...(sa
          ? {
              dpaName: String(sa.name),
              dpaCountry: String(sa.country),
              dpaContact: [sa.email, sa.phone, sa.form_uri ?? sa.info_uri].filter((x): x is string => !!x),
            }
          : {}),
      };
    },
    issuer(issuerId) {
      const i = source.issuer(issuerId) as Rec | null;
      if (!i) return undefined;
      return {
        identifier: ts10Identifier(i.identifiers),
        name: i.trade_name ?? i.legal_name,
        contact: contactOf(i),
        issuerType: ts10IssuerType(i.class),
        supplyPointURL: i.issuer_url,
      };
    },
  };
}
