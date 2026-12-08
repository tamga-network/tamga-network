/**
 * Liste/çapa imzalama ve doğrulama — JWS compact, ES256, x5c ile imzacı sertifikası.
 * typ: "tamga-tl+jwt". Doğrulama: x5c[0] parmak izi izin verilen listede olmalı (BT3/ETSI A.2),
 * imza sertifikadaki açık anahtarla doğrulanmalı. Kök zinciri değil parmak izi eşleşmesi esas
 * alınır: listeyi imzalayan anahtar, üst listede (lotl) veya ilan sayfasında parmak iziyle kayıtlıdır.
 * `crit`: Tamga listelerinde kritik uzantı yok (jose varsayılanı: bilinmeyen `crit` → RED). Dış (JAdES, ETSI TS 119 182-1)
 * listelerde yalnız `JADES_CRIT_PARAMS` tanınır; başka bir kritik başlık taşıyan dış liste de reddedilir (RFC 7515 §4.1.11).
 */
import { compactVerify, importX509, decodeProtectedHeader } from "jose";
import {
  sha256Hex,
  utf8,
  pemToDer,
  derToB64,
  b64ToDer,
  derToPem,
  compactJws,
  fileEs256Signer,
  type Es256Signer,
} from "@tamga-network/core";
import { loadTrustSetWith, type TrustSetInput } from "./loader.js";

export const TL_TYP = "tamga-tl+jwt";
/**
 * Dış (JAdES compact) listelerde tanınan kritik başlıklar: `sigT` (imza zamanı, ETSI TS 119 182-1 §5.2.1). Liste yayıncısının
 * LoTE başlığı da yalnız bunu kritik işaretler (`jadesHeader`). Değer `true`: başlık korunan (protected) başlıkta olmalı.
 */
export const JADES_CRIT_PARAMS: Readonly<Record<string, boolean>> = Object.freeze({ sigT: true });
export { pemToDer, derToB64, b64ToDer, derToPem };

export interface Signer {
  /** Sertifika (DER) — x5c[0] */
  certDer: Uint8Array;
  sign(payload: Uint8Array, header: Record<string, unknown>): Promise<string>;
}

/**
 * Herhangi bir ES256 imzacısından (dosya ya da bulut anahtarı, ADR-0106 K4) liste imzacısı. Korunan başlık: `alg`, `typ`
 * (`tamga-tl+jwt`), `x5c` = imzacı sertifikası, ardından çağıranın başlıkları (JAdES `crit`/`sigT` dahil; `typ: undefined` başlığı
 * düşürür).
 */
export function es256Signer(signer: Es256Signer, certDer: Uint8Array): Signer {
  return {
    certDer,
    sign: (payload, header) =>
      compactJws(signer, { alg: "ES256", typ: TL_TYP, x5c: [derToB64(certDer)], ...header }, payload),
  };
}

/** Dosya anahtarından (PKCS#8 PEM) liste imzacısı — geliştirme ve sandbox; gerçek ağda bulut anahtarı (ADR-0106 K4). */
export async function pemSigner(privateKeyPem: string, certPem: string): Promise<Signer> {
  return es256Signer(await fileEs256Signer(privateKeyPem), pemToDer(certPem));
}

export async function signJson(signer: Signer, obj: unknown, header: Record<string, unknown> = {}): Promise<string> {
  const payload = utf8(JSON.stringify(obj));
  return signer.sign(payload, header);
}

export interface VerifiedJws<T = unknown> {
  payload: T;
  signerFingerprint: string;
  raw: string;
}

/**
 * JWS'i doğrular. `allowedFingerprints` boşsa yalnızca kendi-x5c'siyle (self) doğrular ve
 * parmak izini döner — çağıran karar verir (lotl kökü için ilan sayfasıyla karşılaştırır).
 */
export async function verifyJws<T = unknown>(
  jws: string,
  allowedFingerprints: Set<string> | null,
  opts: { typ?: string | null } = {},
): Promise<VerifiedJws<T>> {
  const header = decodeProtectedHeader(jws);
  if (header.alg !== "ES256") throw new Error(`JWS alg rejected: ${header.alg} (ES256 only)`);
  const typ = opts.typ === undefined ? TL_TYP : opts.typ;
  if (typ !== null && header.typ !== typ) throw new Error(`JWS typ reddedildi: ${header.typ}`);
  // ADR-0036: dış (JAdES) listelerde imzacı yine sabitlenmiş parmak iziyle sınırlı olmalı
  if (typ === null && !allowedFingerprints) throw new Error("external list JWS requires pinned signer fingerprints");
  const x5c = header.x5c;
  if (!x5c || x5c.length === 0) throw new Error("JWS x5c missing");
  const leafDer = b64ToDer(x5c[0]);
  const fp = sha256Hex(leafDer);
  if (allowedFingerprints && !allowedFingerprints.has(fp)) throw new Error(`signer fingerprint not registered: ${fp}`);
  const pub = await importX509(derToPem(leafDer), "ES256");
  const { payload } = await compactVerify(jws, pub, typ === null ? { crit: { ...JADES_CRIT_PARAMS } } : undefined);
  return { payload: JSON.parse(new TextDecoder().decode(payload)) as T, signerFingerprint: fp, raw: jws };
}

/** Node girişi: jose doğrulayıcısıyla yükle (servisler, yayıncı, uyum testleri). Kurallar `loadTrustSetWith`'te (ADR-0015). */
export const loadTrustSet = (input: TrustSetInput) => loadTrustSetWith(input, verifyJws);
