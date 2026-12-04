/**
 * Küçük DER okuyucusu — paket içi tek kopya (X.509 ad/zincir okuma ve XML imzacısının açık anahtarı ortak kullanır; güvenilmeyen
 * girdi: sertifika x5c'den, KeyInfo'dan, liste kayıtlarından gelir). Sıkı: çok baytlı etiket, 4 bayttan uzun uzunluk, verinin
 * dışına taşan uzunluk ve ebeveyninin sınırını aşan çocuk reddedilir. Paket dışına açılmaz.
 */

export interface Tlv {
  tag: number;
  /** içerik başlangıcı */
  start: number;
  /** içerik sonu (dahil değil) */
  end: number;
  /** başlık dahil başlangıç */
  head: number;
}

export function readTlv(der: Uint8Array, offset: number): Tlv {
  if (offset + 2 > der.length) throw new Error("DER: unexpected end");
  const tag = der[offset];
  if ((tag & 0x1f) === 0x1f) throw new Error("DER: multi-byte tags not supported");
  let len = der[offset + 1];
  let p = offset + 2;
  if (len & 0x80) {
    const n = len & 0x7f;
    if (n === 0 || n > 4) throw new Error("DER: invalid length");
    if (p + n > der.length) throw new Error("DER: unexpected end");
    len = 0;
    for (let i = 0; i < n; i++) len = len * 256 + der[p++];
  }
  const end = p + len;
  if (end > der.length) throw new Error("DER: length exceeds data");
  return { tag, start: p, end, head: offset };
}

/** Yapılandırılmış öğenin çocukları; son çocuk ebeveynin sonunda bitmeli. */
export function children(der: Uint8Array, t: Tlv): Tlv[] {
  const out: Tlv[] = [];
  let p = t.start;
  while (p < t.end) {
    const c = readTlv(der, p);
    if (c.end > t.end) throw new Error("DER: children exceed bounds");
    out.push(c);
    p = c.end;
  }
  return out;
}

export const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
