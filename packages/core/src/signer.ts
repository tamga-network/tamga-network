/**
 * İmzacı arayüzü (ADR-0106 K4): imza her yerde anahtarın kendisini değil bir imzacıyı alır. Anahtar bir dosyada (geliştirme,
 * sandbox) ya da dışarı aktarılamayan bir bulut anahtar hizmetinde (gerçek ağ) durabilir; çağıran fark görmez.
 *
 * Saf JS (Node yerleşik modülü yok): dosya imzacısı WebCrypto (`globalThis.crypto.subtle`) kullanır ve yalnız çağrılınca ona
 * erişir; bu dosya React Native'de de içe aktarılabilir. Bulut istemcisi (`KmsSignClient`) çağıranın uygulamasında yazılır —
 * paketlerde bulut SDK'sı bağımlılığı yoktur.
 */
import { sha256, utf8 } from "./hash.js";
import { b64u } from "./b64.js";

/** ES256 imzacısı: `data` üzerinde ECDSA P-256 + SHA-256 → 64 baytlık ham imza (r ‖ s, düşük s). */
export interface Es256Signer {
  sign(data: Uint8Array): Promise<Uint8Array>;
}

/**
 * Bulut anahtar hizmeti istemcisi (uygulamada yazılır). `signDigest`: hazır 32 baytlık SHA-256 özetini imzalar (hizmet yeniden
 * özetlemez) ve DER (ASN.1 `SEQUENCE { r, s }`) imza döndürür. `getPublicKey`: anahtarın açık anahtarı, SPKI DER.
 */
export interface KmsSignClient {
  signDigest(keyId: string, digest: Uint8Array): Promise<Uint8Array>;
  getPublicKey(keyId: string): Promise<Uint8Array>;
}

/** P-256 grup mertebesi n */
const P256_N = BigInt("0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551");
const P256_HALF_N = P256_N >> 1n;

const toBig = (b: Uint8Array): bigint => {
  let v = 0n;
  for (const x of b) v = (v << 8n) | BigInt(x);
  return v;
};
const to32 = (v: bigint): Uint8Array => {
  const out = new Uint8Array(32);
  for (let i = 31; i >= 0; i--) {
    out[i] = Number(v & 0xffn);
    v >>= 8n;
  }
  return out;
};

/** Ham r ‖ s'yi düşük s biçimine getirir (s > n/2 ise s = n − s); r ve s aralık dışıysa hata. */
function normalizeRaw(r: bigint, s: bigint): Uint8Array {
  if (r <= 0n || r >= P256_N || s <= 0n || s >= P256_N) throw new Error("ES256 signature: r or s out of range");
  const lowS = s > P256_HALF_N ? P256_N - s : s;
  const out = new Uint8Array(64);
  out.set(to32(r), 0);
  out.set(to32(lowS), 32);
  return out;
}

interface Tlv {
  tag: number;
  start: number; // içeriğin başı
  end: number; // içeriğin sonu (hariç)
}
/** Tek bir DER öğesi (yalnız belirli uzunluk biçimi; en çok 4 baytlık uzunluk). */
function readTlv(b: Uint8Array, off: number): Tlv {
  if (off + 2 > b.length) throw new Error("DER: truncated");
  const tag = b[off];
  let len = b[off + 1];
  let p = off + 2;
  if (len & 0x80) {
    const n = len & 0x7f;
    if (n === 0 || n > 4 || p + n > b.length) throw new Error("DER: bad length");
    len = 0;
    for (let i = 0; i < n; i++) len = len * 256 + b[p + i];
    p += n;
  }
  if (p + len > b.length) throw new Error("DER: truncated");
  return { tag, start: p, end: p + len };
}

/**
 * DER ECDSA imzası (`SEQUENCE { INTEGER r, INTEGER s }`, bulut anahtar hizmetlerinin biçimi) → 64 baytlık ham r ‖ s, düşük s.
 * Katı: fazladan bayt, negatif ya da 33 bayttan uzun tamsayı reddedilir.
 */
export function ecdsaDerToRaw(der: Uint8Array): Uint8Array {
  const seq = readTlv(der, 0);
  if (seq.tag !== 0x30 || seq.end !== der.length) throw new Error("ECDSA DER: not a single SEQUENCE");
  const ints: bigint[] = [];
  let p = seq.start;
  for (let i = 0; i < 2; i++) {
    const t = readTlv(der, p);
    const n = t.end - t.start;
    if (t.tag !== 0x02 || n === 0 || n > 33) throw new Error("ECDSA DER: bad INTEGER");
    if (der[t.start] & 0x80) throw new Error("ECDSA DER: negative INTEGER");
    ints.push(toBig(der.subarray(t.start, t.end)));
    p = t.end;
  }
  if (p !== seq.end) throw new Error("ECDSA DER: trailing bytes");
  return normalizeRaw(ints[0], ints[1]);
}

/** 64 baytlık ham imzayı düşük s biçimine getirir (WebCrypto düşük s garantisi vermez). */
function lowSRaw(raw: Uint8Array): Uint8Array {
  if (raw.length !== 64) throw new Error("ES256 signature: expected 64 bytes");
  return normalizeRaw(toBig(raw.subarray(0, 32)), toBig(raw.subarray(32)));
}

function subtle(): SubtleCrypto {
  const s = (globalThis as { crypto?: { subtle?: SubtleCrypto } }).crypto?.subtle;
  if (!s) throw new Error("WebCrypto (crypto.subtle) is not available in this runtime");
  return s;
}

const pemBody = (pem: string, label: string): Uint8Array => {
  const m = pem.match(new RegExp(`-----BEGIN ${label}-----([\\s\\S]+?)-----END ${label}-----`));
  if (!m) throw new Error(`PEM: ${label} block not found`);
  return new Uint8Array(Buffer.from(m[1].replace(/\s+/g, ""), "base64"));
};
/** Uint8Array → kendi ArrayBuffer'ı (WebCrypto BufferSource tipi için). */
const ab = (b: Uint8Array): ArrayBuffer => b.slice().buffer as ArrayBuffer;

/** Dosya imzacısı: PKCS#8 PEM (P-256) — yalnız geliştirme ve sandbox (ADR-0106 K4; gerçek ağda bulut anahtarı). */
export async function fileEs256Signer(pkcs8Pem: string): Promise<Es256Signer> {
  const key = await subtle().importKey(
    "pkcs8",
    ab(pemBody(pkcs8Pem, "PRIVATE KEY")),
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"],
  );
  return {
    async sign(data) {
      const sig = await subtle().sign({ name: "ECDSA", hash: "SHA-256" }, key, ab(data));
      return lowSRaw(new Uint8Array(sig));
    },
  };
}

/**
 * Bulut anahtar imzacısı: özeti burada alır, hizmete yalnız 32 baytlık özeti gönderir (anahtar hizmetten çıkmaz), DER yanıtı ham
 * r ‖ s'ye çevirir.
 */
export function kmsEs256Signer(client: KmsSignClient, keyId: string): Es256Signer {
  return {
    async sign(data) {
      return ecdsaDerToRaw(await client.signDigest(keyId, sha256(data)));
    },
  };
}

/** X.509 sertifikasından (DER) SubjectPublicKeyInfo öğesinin baytları. */
function certSpki(certDer: Uint8Array): Uint8Array {
  const cert = readTlv(certDer, 0);
  if (cert.tag !== 0x30) throw new Error("certificate: not a SEQUENCE");
  const tbs = readTlv(certDer, cert.start);
  if (tbs.tag !== 0x30) throw new Error("certificate: bad tbsCertificate");
  let p = tbs.start;
  let t = readTlv(certDer, p);
  if (t.tag === 0xa0) {
    p = t.end; // [0] version
    t = readTlv(certDer, p);
  }
  // serialNumber, signature, issuer, validity, subject → sonra subjectPublicKeyInfo
  for (let i = 0; i < 5; i++) {
    p = t.end;
    t = readTlv(certDer, p);
  }
  if (t.tag !== 0x30) throw new Error("certificate: bad subjectPublicKeyInfo");
  return certDer.subarray(p, t.end);
}

/**
 * İmzacının anahtarı sertifikadakiyle aynı mı: sabit bir iletiyi imzalatıp sertifikanın açık anahtarıyla doğrular. Servis açılışında
 * çağrılır — yanlış anahtar adı, bölge ya da biçim çevirisi ilk imzada değil açılışta yakalanır. Uyuşmazsa hata.
 */
export async function assertKeyMatchesCert(signer: Es256Signer, certDer: Uint8Array): Promise<void> {
  const msg = utf8("tamga signer key check");
  const sig = await signer.sign(msg);
  if (sig.length !== 64) throw new Error("signer key check: signature is not 64 bytes");
  const pub = await subtle().importKey("spki", ab(certSpki(certDer)), { name: "ECDSA", namedCurve: "P-256" }, false, [
    "verify",
  ]);
  const ok = await subtle().verify({ name: "ECDSA", hash: "SHA-256" }, pub, ab(sig), ab(msg));
  if (!ok) throw new Error("signer key does not match the certificate");
}

/** JWS compact (RFC 7515) — korunan başlık verildiği sırayla yazılır; yalnız `alg: "ES256"`. */
export async function compactJws(
  signer: Es256Signer,
  protectedHeader: Record<string, unknown>,
  payload: Uint8Array,
): Promise<string> {
  if (protectedHeader.alg !== "ES256") throw new Error("compactJws: alg must be ES256");
  const input = `${b64u(JSON.stringify(protectedHeader))}.${b64u(payload)}`;
  const sig = await signer.sign(utf8(input));
  if (sig.length !== 64) throw new Error("compactJws: signer must return a 64-byte signature");
  return `${input}.${b64u(sig)}`;
}
