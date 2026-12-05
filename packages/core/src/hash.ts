// Saf JS (Node yerleşik modülü yok): `@tamga-network/core` kökü React Native'de de içe aktarılabilir — cüzdan çekirdeği
// `semanticIdentifier`'ı kökten alır (ADR-0104). Yayın dumanı testi bunu denetler (scripts/smoke-packages.mjs, 4. adım).
import { sha256 as nobleSha256 } from "@noble/hashes/sha2.js";
import { keccak_256 } from "@noble/hashes/sha3.js";

export const utf8 = (s: string) => new TextEncoder().encode(s);

export function sha256(bytes: Uint8Array): Uint8Array {
  return nobleSha256(bytes);
}
export function toHex(b: Uint8Array): string {
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}
/** Onaltılık dize → bayt ("0x" öneki isteğe bağlı). Geçersiz karakter ya da tek sayıda hane HATA (sessiz kesme yok). */
export function fromHex(h: string): Uint8Array {
  const s = h.startsWith("0x") ? h.slice(2) : h;
  if (!/^(?:[0-9a-fA-F]{2})*$/.test(s)) throw new Error("fromHex: invalid hex string");
  const out = new Uint8Array(s.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(s.slice(i * 2, i * 2 + 2), 16);
  return out;
}
export const sha256Hex = (b: Uint8Array) => toHex(sha256(b));
/** "sha256:<hex>" — liste/çapa zinciri gösterimi */
export const sha256Tag = (b: Uint8Array) => `sha256:${sha256Hex(b)}`;
/** W3C SRI biçimi — vct#integrity / content_hash (SPEC-SCHEMA-0001 §3.1) */
export const sha256Sri = (b: Uint8Array) => `sha256-${Buffer.from(sha256(b)).toString("base64")}`;
export const keccak256 = (b: Uint8Array) => keccak_256(b);
export const keccak256Hex = (b: Uint8Array) => "0x" + toHex(keccak_256(b));
export function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}
