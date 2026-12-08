/**
 * ISO/IEC 18013-5 mdoc — minimal profil: IssuerSigned (nameSpaces + issuerAuth) ihracı, seçici açıklama, doğrulama.
 * Selektif açıklama mekanizması: issuer TÜM alanların IssuerSignedItem'ını verir; MSO her alanın digest'ini taşır. Cüzdan
 * sunumda yalnızca seçtiği IssuerSignedItem'ları koyar; doğrulayıcı digest'lerle bütünlüğü ve MSO imzasını denetler.
 * Cihaz bağlaması: MSO deviceKey (holder açık anahtarı) + DeviceAuth (COSE_Sign1) SessionTranscript üzerinde; SessionTranscript
 * OpenID4VP 1.0 Ek B.2.6 (yönlendirmeli akış ve Digital Credentials API) ve ISO 18013-5 yakın alan (proximity.ts) biçiminde.
 * digestID'ler ISO 18013-5 §9.1.2.4 önerisiyle rastgele ve tekildir (sıralı değil — açıklanan alanlar gizlenenleri ele vermesin).
 * Kapsam dışı: BLE/NFC radyosu (taşıyıcıyı uygulama sağlar).
 */
import { sha256 } from "@noble/hashes/sha2.js";
import type { IdentifierListRef } from "./identifier-list.js";
import { p256 } from "@noble/curves/nist.js";
import type { Es256Signer } from "@tamga-network/core";
import { clockSkewOption, secondsOrNow, type EpochSeconds } from "@tamga-network/core/time";
import { encode, decode, CborTag, encodeEmbedded, type CborValue } from "./cbor.js";
import { coseSign1, coseSign1Async, coseVerify1, parseCoseSign1, coseKeyFromPoint, pointFromCoseKey } from "./cose.js";

const MSO_VERSION = "1.0";
const DIGEST_ALG = "SHA-256";

export interface IssueMdocInput {
  docType: string;
  /** { namespace: { elementIdentifier: value } } — value CBOR'a kodlanabilir olmalı (string/number/bool/bstr/tdate). */
  namespaces: Record<string, Record<string, CborValue>>;
  deviceKeyRaw: Uint8Array; // holder açık anahtarı (65 bayt uncompressed) — cihaz bağlaması
  issuerSk: Uint8Array; // issuer özel anahtarı (32 bayt)
  x5chain: Uint8Array[]; // issuer sertifika zinciri (DER)
  signed: number; // epoch sn
  validFrom: number;
  validUntil: number;
  randomBytes: (n: number) => Uint8Array;
  /** IETF Token Status List — mdoc profili: MSO'da `status.status_list {idx, uri}` (SD-JWT kopyasıyla aynı bit). */
  status?: { idx: number; uri: string };
  /**
   * Attestation Revocation List — MSO'da `status.identifier_list {id, uri}` (CIR 2024/2979 Ek II, EAA-6.2.10.1-11). Tamga
   * belge verenleri Status List kullanır; bu alan doğrulayıcı/cüzdan testleri ve bu mekanizmayı seçen belge verenler içindir.
   */
  identifierList?: { id: Uint8Array; uri: string };
}

/** tdate: RFC 8949 tag 0 (tstr, RFC 3339). */
const tdate = (epoch: number): CborTag =>
  new CborTag(0, new Date(epoch * 1000).toISOString().replace(/\.\d{3}Z$/, "Z"));

/** IssuerSignedItem'ı #6.24(bstr) olarak kodla; digest = SHA-256(bu baytların tamamı, tag dahil). */
function issuerSignedItemBytes(digestID: number, id: string, value: CborValue, random: Uint8Array): Uint8Array {
  const item = new Map<string, CborValue>([
    ["digestID", digestID],
    ["random", random],
    ["elementIdentifier", id],
    ["elementValue", value],
  ]);
  return encode(encodeEmbedded(item)); // tag 24 sarmalı; digest ve nameSpaces bu baytları taşır
}

export interface IssuedMdoc {
  issuerSigned: Uint8Array; // encode(IssuerSigned): { nameSpaces, issuerAuth }
  docType: string;
}

/** Rastgele, tekil digestID (31 bit; ISO 18013-5 §9.1.2.4 — sıralı olmayan kimlikler alan sayısını/sırasını sızdırmaz). */
function randomDigestId(randomBytes: (n: number) => Uint8Array, used: Set<number>): number {
  const b = randomBytes(4);
  let id = ((b[0] << 24) | (b[1] << 16) | (b[2] << 8) | b[3]) & 0x7fffffff;
  // çakışmada (ya da sabit rastgelelik veren test kaynağında) sonraki boş değere geç — her zaman sonlanır
  while (used.has(id)) id = (id + 1) & 0x7fffffff;
  used.add(id);
  return id;
}

/** `issueMdoc`'un harici imzacılı biçimi için girdi: özel anahtar yerine imzacı (dosya ya da bulut anahtarı, ADR-0106 K4). */
export type IssueMdocAsyncInput = Omit<IssueMdocInput, "issuerSk"> & { issuerSigner: Es256Signer };

/** İmzalanacak MSO ve nameSpaces (imza dışındaki bütün ihraç adımları). */
function buildIssuerSignedParts(input: Omit<IssueMdocInput, "issuerSk">): {
  nameSpaces: Map<string, CborValue>;
  msoPayload: Uint8Array;
} {
  const nameSpaces = new Map<string, CborValue>();
  const valueDigests = new Map<string, CborValue>();
  const usedIds = new Set<number>();
  for (const [ns, elems] of Object.entries(input.namespaces)) {
    const items: CborValue[] = [];
    const digests = new Map<number, CborValue>();
    for (const [id, value] of Object.entries(elems)) {
      const digestID = randomDigestId(input.randomBytes, usedIds);
      const random = input.randomBytes(16);
      const bytes = issuerSignedItemBytes(digestID, id, value, random);
      items.push(decode(bytes)); // CborTag (tag24) olarak sakla
      digests.set(digestID, sha256(bytes));
    }
    nameSpaces.set(ns, items);
    valueDigests.set(ns, digests);
  }
  const mso = new Map<string, CborValue>([
    ["version", MSO_VERSION],
    ["digestAlgorithm", DIGEST_ALG],
    ["valueDigests", valueDigests],
    ["deviceKeyInfo", new Map<string, CborValue>([["deviceKey", coseKeyFromPoint(input.deviceKeyRaw)]])],
    ["docType", input.docType],
    [
      "validityInfo",
      new Map<string, CborValue>([
        ["signed", tdate(input.signed)],
        ["validFrom", tdate(input.validFrom)],
        ["validUntil", tdate(input.validUntil)],
      ]),
    ],
  ]);
  if (input.status || input.identifierList)
    mso.set(
      "status",
      new Map<string, CborValue>([
        ...(input.status
          ? ([
              [
                "status_list",
                new Map<string, CborValue>([
                  ["idx", input.status.idx],
                  ["uri", input.status.uri],
                ]),
              ],
            ] as Array<[string, CborValue]>)
          : []),
        ...(input.identifierList
          ? ([
              [
                "identifier_list",
                new Map<string, CborValue>([
                  ["id", input.identifierList.id],
                  ["uri", input.identifierList.uri],
                ]),
              ],
            ] as Array<[string, CborValue]>)
          : []),
      ]),
    );
  return { nameSpaces, msoPayload: encode(encodeEmbedded(mso)) };
}

const assembleIssuerSigned = (
  nameSpaces: Map<string, CborValue>,
  issuerAuth: Uint8Array,
  docType: string,
): IssuedMdoc => ({
  issuerSigned: encode(
    new Map<string, CborValue>([
      ["nameSpaces", nameSpaces],
      ["issuerAuth", decode(issuerAuth)],
    ]),
  ),
  docType,
});

export function issueMdoc(input: IssueMdocInput): IssuedMdoc {
  const { nameSpaces, msoPayload } = buildIssuerSignedParts(input);
  const issuerAuth = coseSign1(msoPayload, { sk: input.issuerSk, x5chain: input.x5chain });
  return assembleIssuerSigned(nameSpaces, issuerAuth, input.docType);
}

/** `issueMdoc` — özel anahtar yerine ES256 imzacısıyla (anahtar bulut anahtar hizmetinden çıkmaz; ADR-0106 K4). */
export async function issueMdocAsync(input: IssueMdocAsyncInput): Promise<IssuedMdoc> {
  const { nameSpaces, msoPayload } = buildIssuerSignedParts(input);
  const issuerAuth = await coseSign1Async(msoPayload, {
    sign: (tbs) => input.issuerSigner.sign(tbs),
    x5chain: input.x5chain,
  });
  return assembleIssuerSigned(nameSpaces, issuerAuth, input.docType);
}

/** Seçici açıklama: yalnızca istenen (namespace, elementIdentifier) alanlarını tutan yeni IssuerSigned üretir. */
export function discloseMdoc(issuerSigned: Uint8Array, disclose: Record<string, string[]>): Uint8Array {
  const m = decode(issuerSigned);
  if (!(m instanceof Map)) throw new Error("mdoc: IssuerSigned is not a map");
  const ns = m.get("nameSpaces");
  if (!(ns instanceof Map)) throw new Error("mdoc: nameSpaces missing");
  const filtered = new Map<string, CborValue>();
  for (const [namespace, ids] of Object.entries(disclose)) {
    const items = ns.get(namespace);
    if (!Array.isArray(items)) continue;
    const keep = items.filter((it) => ids.includes(readItemId(it)));
    if (keep.length) filtered.set(namespace, keep);
  }
  return encode(
    new Map<CborValue, CborValue>([
      ["nameSpaces", filtered],
      ["issuerAuth", m.get("issuerAuth")!],
    ]),
  );
}

function readItemId(item: CborValue): string {
  // item: CborTag(24, bstr) → decode → Map
  const inner = item instanceof CborTag && item.value instanceof Uint8Array ? decode(item.value) : null;
  const id = inner instanceof Map ? inner.get("elementIdentifier") : null;
  return typeof id === "string" ? id : "";
}

export interface MdocVerifyResult {
  valid: boolean;
  reason?: string;
  docType?: string;
  /** cihaz (holder) anahtarı; `valid: true` ise her zaman var (ADR-0056 K7: cihaz anahtarı olmayan belge geçersiz) */
  deviceKeyRaw?: Uint8Array;
  claims?: Record<string, Record<string, CborValue>>;
  validity?: { signed: string; validFrom: string; validUntil: string };
  /** validityInfo.signed (epoch sn) — SD-JWT `iat` muadili; C1/C2 zaman-bağımlı güven sorgusu bununla yapılır. */
  signedEpoch?: number;
  status?: { idx: number; uri: string };
  /** MSO `status.identifier_list` (Attestation Revocation List; EAA-6.2.10.1-11) */
  identifierList?: IdentifierListRef;
  x5chain?: Uint8Array[];
}

/**
 * IssuerSigned doğrulaması: issuerAuth imzası (issuer açık anahtarıyla), açıklanan her alanın digest'i MSO ile eşleşir,
 * docType tutar, geçerlilik penceresi, MSO cihaz anahtarı taşır (yoksa `valid: false` — ADR-0056 K7). `issuerPubRaw`: doğrulayıcı
 * x5chain'den (güven listesiyle eşleyerek) çıkarır.
 *
 * **Düşük düzey:** `valid: true` güven zincirini (x5chain ↔ IACA kökleri) ve bu oturumdaki kişiye bağlılığı (DeviceAuth,
 * `verifyDeviceAuth`) İÇERMEZ; sonuçtaki `x5chain[0]`'ın anahtarını doğrudan `issuerPubRaw` yapmak kendinden imzalı belgeyi kabul
 * eder. Kabul kararı için `@tamga-network/verifier` `verifyPresentation` kullanın. `expectedDocType` verin.
 */
export function verifyIssuerSigned(
  issuerSigned: Uint8Array,
  opts: {
    issuerPubRaw: Uint8Array;
    /** Unix saniyesi (ADR-0056 K12) */
    now?: EpochSeconds;
    expectedDocType?: string;
    /**
     * Saat farkı toleransı (sn, varsayılan 0): yalnız başlangıç (`validFrom`) bu kadar erkene çekilir — belgeyi alan cüzdanın
     * saati belge verenin saatinden birkaç saniye gerideyse az önce verilen belge "henüz geçerli değil" görünmesin. Bitiş
     * (`validUntil`) uzatılmaz (0.5.2; SD-JWT `exp` ile aynı: bitiş anından sonra geçersiz). En çok `MAX_CLOCK_SKEW_SEC` (600).
     */
    clockSkewSec?: number;
  },
): MdocVerifyResult {
  const now = secondsOrNow(opts.now);
  const skew = clockSkewOption("clockSkewSec", opts.clockSkewSec, 0);
  let m: CborValue;
  try {
    m = decode(issuerSigned);
  } catch {
    return { valid: false, reason: "IssuerSigned could not be decoded" };
  }
  if (!(m instanceof Map)) return { valid: false, reason: "IssuerSigned is not a map" };
  const issuerAuthV = m.get("issuerAuth");
  const nsV = m.get("nameSpaces");
  if (issuerAuthV === undefined || !(nsV instanceof Map))
    return { valid: false, reason: "issuerAuth/nameSpaces missing" };
  const issuerAuth = encode(issuerAuthV);
  let parsed: ReturnType<typeof parseCoseSign1>;
  let msoTag: CborValue;
  try {
    if (!coseVerify1(issuerAuth, opts.issuerPubRaw)) return { valid: false, reason: "issuerAuth signature invalid" };
    parsed = parseCoseSign1(issuerAuth);
    if (!parsed.payload) return { valid: false, reason: "issuerAuth payload missing (MSO must be attached)" };
    msoTag = decode(parsed.payload);
  } catch (e) {
    return { valid: false, reason: `issuerAuth unreadable: ${(e as Error).message}` };
  }
  let mso: CborValue | null = null;
  try {
    mso = msoTag instanceof CborTag && msoTag.value instanceof Uint8Array ? decode(msoTag.value) : null;
  } catch {
    mso = null;
  }
  if (!(mso instanceof Map)) return { valid: false, reason: "MSO could not be decoded" };
  if (mso.get("digestAlgorithm") !== DIGEST_ALG) return { valid: false, reason: "digestAlgorithm is not SHA-256" };
  const docType = mso.get("docType");
  if (typeof docType !== "string") return { valid: false, reason: "docType missing" };
  if (opts.expectedDocType && docType !== opts.expectedDocType)
    return { valid: false, reason: `unexpected docType (${docType})` };

  // geçerlilik
  const vi = mso.get("validityInfo");
  const readDate = (t: CborValue) =>
    t instanceof CborTag && typeof t.value === "string" ? Date.parse(t.value) / 1000 : NaN;
  if (!(vi instanceof Map)) return { valid: false, reason: "validityInfo missing" };
  const vs = readDate(vi.get("signed") as CborValue);
  const vf = readDate(vi.get("validFrom") as CborValue);
  const vu = readDate(vi.get("validUntil") as CborValue);
  // okunamayan tarih geçerli sayılmaz (fail-closed): NaN ile her karşılaştırma false olur ve kontrol sessizce geçerdi
  if (!Number.isFinite(vs) || !Number.isFinite(vf) || !Number.isFinite(vu))
    return { valid: false, reason: "validityInfo dates unreadable" };
  // İmza anı (`signed`) güven sorgularının zamanıdır (C1/C2, D-BC-3 — SD-JWT `iat`): saat payından ileride olamaz; ISO/IEC 18013-5
  // §9.1.2.4: `validFrom` ≥ `signed` (denetim turu D1-2 — önce ileri tarihli `signed` + geçmiş `validFrom` kabul ediliyordu)
  if (now + skew < vf) return { valid: false, reason: "document not yet valid" };
  if (vs > now + skew) return { valid: false, reason: "validityInfo.signed is in the future" };
  if (vf < vs) return { valid: false, reason: "validityInfo.validFrom is before signed" };
  if (now > vu) return { valid: false, reason: "document expired" };

  // digest bütünlüğü — açıklanan her alan MSO'daki digest ile eşleşmeli
  const valueDigests = mso.get("valueDigests");
  if (!(valueDigests instanceof Map)) return { valid: false, reason: "valueDigests missing" };
  const claims: Record<string, Record<string, CborValue>> = {};
  for (const [ns, items] of nsV.entries()) {
    if (typeof ns !== "string" || !Array.isArray(items)) continue;
    if (RESERVED_IDS.has(ns)) return { valid: false, reason: `reserved namespace name: ${ns}` };
    const nsDigests = valueDigests.get(ns);
    if (!(nsDigests instanceof Map)) return { valid: false, reason: `namespace digest missing: ${ns}` };
    claims[ns] = {};
    for (const item of items) {
      if (!(item instanceof CborTag) || !(item.value instanceof Uint8Array))
        return { valid: false, reason: "IssuerSignedItem is not tag 24" };
      const bytes = encode(item);
      let inner: CborValue;
      try {
        inner = decode(item.value);
      } catch (e) {
        return { valid: false, reason: `IssuerSignedItem could not be decoded: ${(e as Error).message}` };
      }
      if (!(inner instanceof Map)) return { valid: false, reason: "IssuerSignedItem is not a map" };
      const digestID = inner.get("digestID");
      const expected = typeof digestID === "number" ? nsDigests.get(digestID) : undefined;
      if (!(expected instanceof Uint8Array))
        return { valid: false, reason: `digest missing: ${ns}/${String(digestID)}` };
      const actual = sha256(bytes);
      if (!eqBytes(actual, expected)) return { valid: false, reason: `digest mismatch: ${ns}/${String(digestID)}` };
      const id = inner.get("elementIdentifier");
      if (typeof id !== "string") return { valid: false, reason: "elementIdentifier missing" };
      if (RESERVED_IDS.has(id)) return { valid: false, reason: `reserved elementIdentifier: ${id}` };
      claims[ns][id] = inner.get("elementValue") as CborValue;
    }
  }

  const dki = mso.get("deviceKeyInfo");
  const deviceKey = dki instanceof Map ? dki.get("deviceKey") : undefined;
  let deviceKeyRaw: Uint8Array | undefined;
  try {
    deviceKeyRaw = deviceKey ? pointFromCoseKey(deviceKey as CborValue) : undefined;
  } catch {
    return { valid: false, reason: "deviceKey unreadable" };
  }
  // ADR-0056 K7: cihaz anahtarı olmayan belge kişiye bağlanamaz (DeviceAuth denetlenemez) — geçerli sayılmaz
  if (!deviceKeyRaw) return { valid: false, reason: "deviceKey missing (MSO deviceKeyInfo)" };

  // iptal bilgisi (ISO 18013-5 2. baskı §12.3.6; doğrulayıcının D1 adımı): `status` varsa okunabilir olmalı. Belge verenin imzası
  // altındaki bozuk bir giriş iptal denetimini sessizce atlatamaz (0.5.2) — belge geçersizdir (`status entry malformed`).
  const st = mso.get("status");
  let status: { idx: number; uri: string } | undefined;
  let identifierList: IdentifierListRef | undefined;
  if (st !== undefined) {
    const bad = (why: string): MdocVerifyResult => ({ valid: false, reason: `status entry malformed: ${why}` });
    if (!(st instanceof Map)) return bad("not a map");
    const sl = st.get("status_list");
    const il = st.get("identifier_list");
    if (sl === undefined && il === undefined) return bad("no status_list or identifier_list");
    if (sl !== undefined) {
      const idx = sl instanceof Map ? sl.get("idx") : undefined;
      const uri = sl instanceof Map ? sl.get("uri") : undefined;
      if (typeof idx !== "number" || !Number.isSafeInteger(idx) || idx < 0) return bad("status_list.idx");
      if (typeof uri !== "string" || !uri) return bad("status_list.uri");
      status = { idx, uri };
    }
    if (il !== undefined) {
      const id = il instanceof Map ? il.get("id") : undefined;
      const uri = il instanceof Map ? il.get("uri") : undefined;
      const certificate = il instanceof Map ? il.get("certificate") : undefined;
      if (!(id instanceof Uint8Array) || !id.length) return bad("identifier_list.id");
      if (typeof uri !== "string" || !uri) return bad("identifier_list.uri");
      if (certificate !== undefined && !(certificate instanceof Uint8Array)) return bad("identifier_list.certificate");
      identifierList = { id, uri, ...(certificate ? { certificate } : {}) };
    }
  }
  return {
    valid: true,
    docType,
    deviceKeyRaw,
    claims,
    signedEpoch: Math.floor(vs),
    status,
    ...(identifierList ? { identifierList } : {}),
    validity: {
      signed: String((vi.get("signed") as CborTag)?.value ?? ""),
      validFrom: String((vi.get("validFrom") as CborTag)?.value ?? ""),
      validUntil: String((vi.get("validUntil") as CborTag)?.value ?? ""),
    },
    x5chain: parsed.x5chain,
  };
}

/** Nesne prototipi adları alan ya da ad alanı adı olamaz (doğrulayıcı bunları düz nesneye yerleştirir). */
const RESERVED_IDS = new Set(["__proto__", "constructor", "prototype"]);

function eqBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

// ---------- Cihaz kimlik doğrulaması (holder binding) — ISO 18013-5 §9.1.3, OpenID4VP 1.0 Ek B.2.6
/**
 * DeviceAuthenticationBytes = #6.24(bstr .cbor ["DeviceAuthentication", SessionTranscript, DocType, DeviceNameSpacesBytes]).
 * SessionTranscript dizinin kendisidir (`sessionTranscript` = onun CBOR baytları). DeviceNameSpaces boş (Tamga profili).
 * Cihaz imzası bu baytlar üzerinde AYRIK yükle (payload nil) COSE_Sign1'dir.
 */
export function deviceAuthBytes(sessionTranscript: Uint8Array, docType: string): Uint8Array {
  const emptyDeviceNameSpaces = encodeEmbedded(new Map<CborValue, CborValue>());
  return encode(encodeEmbedded(["DeviceAuthentication", decode(sessionTranscript), docType, emptyDeviceNameSpaces]));
}

export function deviceSign(sessionTranscript: Uint8Array, docType: string, deviceSk: Uint8Array): Uint8Array {
  return coseSign1(deviceAuthBytes(sessionTranscript, docType), { sk: deviceSk, detached: true });
}

export function verifyDeviceAuth(
  deviceSignature: Uint8Array,
  sessionTranscript: Uint8Array,
  docType: string,
  deviceKeyRaw: Uint8Array,
): boolean {
  // Ayrık yük: DeviceAuthenticationBytes'ı doğrulayan bu isteğin SessionTranscript'inden kendisi kurar
  try {
    const parsed = parseCoseSign1(deviceSignature);
    if (parsed.payload !== null) return false; // ISO 18013-5: deviceSignature yükü nil olmalı
    return coseVerify1(deviceSignature, deviceKeyRaw, new Uint8Array(0), deviceAuthBytes(sessionTranscript, docType));
  } catch {
    return false; // bozuk COSE yapısı = geçersiz imza (istisna yukarı taşmaz)
  }
}

/** Cihaz imzası, harici imzalayıcıyla (cüzdan KeyProvider: anahtar cihazdan çıkmaz). */
export function deviceSignAsync(
  sessionTranscript: Uint8Array,
  docType: string,
  sign: (tbs: Uint8Array) => Promise<Uint8Array>,
): Promise<Uint8Array> {
  return coseSign1Async(deviceAuthBytes(sessionTranscript, docType), { sign, detached: true });
}

// ---------- DeviceResponse (ISO 18013-5 §8.3.2.1.2.2) — OpenID4VP `vp_token` içinde base64url olarak taşınır (18013-7)
/** ISO 18013-5 §8.3.2.1.2.3 DeviceResponse durum kodları: 0 OK, 10 genel hata, 11 CBOR çözme hatası, 12 CBOR doğrulama hatası. */
export const DEVICE_RESPONSE_STATUS = {
  OK: 0,
  GENERAL_ERROR: 10,
  CBOR_DECODING_ERROR: 11,
  CBOR_VALIDATION_ERROR: 12,
} as const;
/** Belgesiz DeviceResponse `{version, status}` — gösteren hiçbir alan göndermeden keser (AB TS9 STS9_34: status 10). */
export function buildDeviceResponseStatus(status: number): Uint8Array {
  if (!Number.isInteger(status) || status === 0) throw new Error("status-only DeviceResponse needs a non-zero status");
  return encode(
    new Map<string, CborValue>([
      ["version", "1.0"],
      ["status", status],
    ]),
  );
}
/** DeviceResponse'un durum kodu ve belge sayısı (çözülemezse hata). */
export function deviceResponseStatus(bytes: Uint8Array): { status: number; documents: number } {
  const r = decode(bytes);
  if (!(r instanceof Map)) throw new Error("DeviceResponse: not a map");
  const st = r.get("status");
  if (typeof st !== "number") throw new Error("DeviceResponse: status");
  const docs = r.get("documents");
  return { status: st, documents: Array.isArray(docs) ? docs.length : 0 };
}

/**
 * DeviceResponse = { version: "1.0", documents: [ { docType, issuerSigned, deviceSigned: { nameSpaces: #6.24({}),
 * deviceAuth: { deviceSignature: COSE_Sign1 } } } ], status: 0 }. Tek belge (Tamga profili: sorgu başına bir belge).
 */
export function buildDeviceResponse(input: {
  docType: string;
  issuerSigned: Uint8Array; // (seçici açıklanmış) encode(IssuerSigned)
  deviceSignature: Uint8Array; // encode(COSE_Sign1)
}): Uint8Array {
  const doc = new Map<string, CborValue>([
    ["docType", input.docType],
    ["issuerSigned", decode(input.issuerSigned)],
    [
      "deviceSigned",
      new Map<string, CborValue>([
        ["nameSpaces", encodeEmbedded(new Map<CborValue, CborValue>())],
        ["deviceAuth", new Map<string, CborValue>([["deviceSignature", decode(input.deviceSignature)]])],
      ]),
    ],
  ]);
  return encode(
    new Map<string, CborValue>([
      ["version", "1.0"],
      ["documents", [doc]],
      ["status", 0],
    ]),
  );
}

export function parseDeviceResponse(bytes: Uint8Array): {
  docType: string;
  issuerSigned: Uint8Array;
  deviceSignature: Uint8Array;
} {
  const r = decode(bytes);
  if (!(r instanceof Map)) throw new Error("DeviceResponse is not a map");
  if (r.get("status") !== 0) throw new Error(`DeviceResponse status ${String(r.get("status"))}`);
  const docs = r.get("documents");
  if (!Array.isArray(docs) || docs.length !== 1) throw new Error("DeviceResponse: expected a single document");
  const doc = docs[0];
  if (!(doc instanceof Map)) throw new Error("DeviceResponse: document is not a map");
  const docType = doc.get("docType");
  const issuerSigned = doc.get("issuerSigned");
  const ds = doc.get("deviceSigned");
  const auth = ds instanceof Map ? ds.get("deviceAuth") : undefined;
  const sig = auth instanceof Map ? auth.get("deviceSignature") : undefined;
  if (typeof docType !== "string" || issuerSigned === undefined || sig === undefined)
    throw new Error("DeviceResponse: docType/issuerSigned/deviceSignature missing");
  return { docType, issuerSigned: encode(issuerSigned), deviceSignature: encode(sig) };
}

/**
 * OpenID4VP 1.0 Ek B.2.6.1 SessionTranscript (yönlendirmeli akış):
 *   SessionTranscript = [null, null, ["OpenID4VPHandover", sha256(cbor([client_id, nonce, jwkThumbprint, response_uri]))]]
 * `jwkThumbprint` = yanıt şifreliyse doğrulayıcının şifreleme anahtarının SHA-256 JWK parmak izi (RFC 7638), değilse null.
 * Dönüş: SessionTranscript'in CBOR baytları.
 */
export function oid4vpSessionTranscript(
  clientId: string,
  nonce: string,
  responseUri: string,
  jwkThumbprint: Uint8Array | null = null,
): Uint8Array {
  const infoHash = sha256(encode([clientId, nonce, jwkThumbprint, responseUri]));
  return encode([null, null, ["OpenID4VPHandover", infoHash]]);
}

/**
 * OpenID4VP 1.0 Ek B.2.6.2 SessionTranscript (tarayıcı Digital Credentials API'si):
 *   SessionTranscript = [null, null, ["OpenID4VPDCAPIHandover", sha256(cbor([origin, nonce, jwkThumbprint]))]]
 * `origin` = isteği yapan sayfanın kökeni (tarayıcı/işletim sistemi verir); `jwkThumbprint` şifreli yanıtta anahtar parmak izi.
 */
export function dcApiSessionTranscript(
  origin: string,
  nonce: string,
  jwkThumbprint: Uint8Array | null = null,
): Uint8Array {
  const infoHash = sha256(encode([origin, nonce, jwkThumbprint]));
  return encode([null, null, ["OpenID4VPDCAPIHandover", infoHash]]);
}

export { pointFromCoseKey, coseKeyFromPoint };
export { p256 };
