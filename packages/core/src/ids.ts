/**
 * Kimlik türetimleri — zincirle aynı formüller (SPEC-ID-0002, SPEC-SCHEMA-0001 §5.1, ADR-0010).
 *
 *   issuer_id = keccak256( utf8(stateCode) || SHA-256(leafCertDER) )
 *   ca_id     = keccak256( utf8(stateCode) || SHA-256(rootCertDER) )
 *   schema_id = keccak256( utf8(vct) )
 *   rp_id     = keccak256( utf8(stateCode) || SHA-256(accessCertDER) )
 *
 * NOT (05-MIGRATION): Solidity tarafında `keccak256(abi.encodePacked(stateCode, certFingerprint))`
 * kullanılır; `stateCode`'un tipi (string vs bytes2) kontrat derlenince buradaki bayt dizilimiyle
 * eşitlenir. Beta boyunca bu dosya kanoniktir; değişirse eşdeğerlik testi bunu yakalar.
 */
import { concat, fromHex, keccak256Hex, sha256, sha256Hex, utf8 } from "./hash.js";

/** SHA-256 parmak izi (64 onaltılık hane) → 32 bayt; biçim dışı girdi HATA (yanlış kimlik türetilmesin). */
function fingerprintBytes(fingerprintHex: string): Uint8Array {
  if (!/^[0-9a-fA-F]{64}$/.test(fingerprintHex))
    throw new Error("fingerprint must be a SHA-256 value in hex (64 hex digits)");
  return fromHex(fingerprintHex);
}

export const certFingerprintSha256Hex = (certDer: Uint8Array) => sha256Hex(certDer);

export function computeIssuerId(stateCode: string, leafCertDer: Uint8Array): string {
  return keccak256Hex(concat(utf8(stateCode), sha256(leafCertDer)));
}
export const computeCaId = (stateCode: string, rootCertDer: Uint8Array) => computeIssuerId(stateCode, rootCertDer);
export const computeRpId = (stateCode: string, accessCertDer: Uint8Array) => computeIssuerId(stateCode, accessCertDer);
export function computeSchemaId(vct: string): string {
  return keccak256Hex(utf8(vct));
}
/** Parmak izinden (hex) id — sertifika elde yokken, listedeki fingerprint alanından */
export function computeIdFromFingerprintHex(stateCode: string, fingerprintHex: string): string {
  return keccak256Hex(concat(utf8(stateCode), fingerprintBytes(fingerprintHex)));
}

/**
 * OpenID4VP 1.0 §5.9.3 `x509_hash` istemci kimliği (HAIP 1.0 §5: doğrulayıcı imzalı istekte bunu KULLANIR, cüzdan KABUL EDER):
 * `x509_hash:` + base64url(SHA-256(yaprak sertifika DER)). Sertifika yenilenince değişir; kalıcı kimlik RP kaydının `dns_name`'idir
 * (ADR-0034).
 */
export const X509_HASH_PREFIX = "x509_hash:";
export const x509HashClientId = (leafCertDer: Uint8Array): string =>
  X509_HASH_PREFIX + Buffer.from(sha256(leafCertDer)).toString("base64url");
/** Aynısı, listedeki SHA-256 parmak izinden (hex). */
export const x509HashClientIdFromFingerprintHex = (fingerprintHex: string): string =>
  X509_HASH_PREFIX + Buffer.from(fingerprintBytes(fingerprintHex)).toString("base64url");

/**
 * ETSI EN 319 412-1 semantik tanımlayıcı (tüzel kişi, Tablo 2) — kayıt verisindeki kimlik numaralarından (`identifiers[]`,
 * ADR-0024) kurum kimliği: TR-VKN → `VATTR-…`, TR-MERSIS → `NTRTR-…`, VATIN (ülke önekli) → `VAT<ÜLKE>-…`, LEI → `LEIXG-…`.
 * Kayıt sertifikasının `sub`'ı (ADR-0026) ve erişim / okuyucu sertifikasının organizationIdentifier'ı (2.5.4.97) bu biçimdedir.
 * EUID, EORI-No, TIN ve Excise'ın EN 319 412-1'de kodu yok: yalnız onları taşıyan kayıtta `null` (ADR-0024 K5 eki).
 * ADR-0104 K3: türetme kuralı tek yerde — liste yayıncısı (sertifika üretirken) ve cüzdan çekirdeği (aracılı istekte beklenen
 * kimliği ve yakın alanda okuyucunun kaydını bulurken, ADR-0103) bu işlevi kullanır.
 */
export function semanticIdentifier(
  identifiers: ReadonlyArray<{ scheme?: unknown; value?: unknown }> | null | undefined,
): string | null {
  const map: Record<string, string> = { "TR-VKN": "VAT", "TR-MERSIS": "NTR", LEI: "LEI" };
  const vatin = identifiers?.find((i) => i.scheme === "VATIN");
  const vm = /^([A-Z]{2})\s*([A-Z0-9]+)$/i.exec(String(vatin?.value ?? "").trim());
  for (const scheme of ["TR-VKN", "TR-MERSIS", "VATIN", "LEI"]) {
    if (scheme === "VATIN") {
      if (vm && !identifiers?.some((i) => i.scheme === "TR-VKN" || i.scheme === "TR-MERSIS"))
        return `VAT${vm[1]!.toUpperCase()}-${vm[2]}`;
      continue;
    }
    const id = identifiers?.find((i) => i.scheme === scheme);
    if (!id?.value) continue;
    const digits = String(id.value).replace(/^TR/i, "").trim();
    if (!digits) continue;
    return scheme === "LEI" ? `LEIXG-${digits}` : `${map[scheme]}TR-${digits}`;
  }
  return null;
}
