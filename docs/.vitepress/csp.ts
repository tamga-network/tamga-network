/**
 * Satır içi betik özetli CSP (CL40, 2026-12-06). VitePress her sayfaya birkaç satır içi betik koyar (karanlık tema ve işletim
 * sistemi tespiti, site verisi / dosya özet haritası); içerikleri derlemeye göre değiştiği için nginx başlığında sabit özetle
 * izin verilemez — başlık bu yüzden `script-src 'unsafe-inline'` taşır (`tamga-platform/ops/nginx/tamga-docs-csp.inc`).
 * Burada her sayfanın kendi satır içi betiklerinin SHA-256 özeti hesaplanır ve `<head>`'in başına bir `<meta http-equiv>`
 * CSP olarak yazılır. Tarayıcı iki politikayı birlikte uygular (kesişim): özet içeren politikada `'unsafe-inline'` yok
 * sayılır, yani yalnız derlemenin ürettiği betikler çalışır; enjekte edilen bir `<script>` ya da `onclick` çalışmaz.
 * Stil öznitelikleri (kod vurgulama renkleri) `'unsafe-inline'` ile kalır — betik çalıştıramaz.
 */
import { createHash } from "node:crypto";

/** Çalıştırılan satır içi betikler: `src` yok ve türü JavaScript (tür yok, `module` ya da `text/javascript`). */
const INLINE = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi;

function isExecutable(attrs: string): boolean {
  if (/\ssrc\s*=/i.test(attrs)) return false;
  const t = /\stype\s*=\s*["']?([^"'\s>]+)/i.exec(attrs)?.[1]?.toLowerCase();
  return !t || t === "module" || t === "text/javascript" || t === "application/javascript";
}

export function scriptHashes(html: string): string[] {
  const out = new Set<string>();
  for (const m of html.matchAll(INLINE)) {
    if (!isExecutable(m[1] ?? "")) continue;
    out.add(`'sha256-${createHash("sha256").update(m[2], "utf8").digest("base64")}'`);
  }
  return [...out].sort();
}

/** `transformHtml` kancası: sayfanın kendi betik özetleriyle meta CSP'yi `<meta charset>`'tan hemen sonra ekler. */
export function withScriptHashCsp(html: string): string {
  const policy = ["script-src 'self'", ...scriptHashes(html)].join(" ") + "; object-src 'none'; base-uri 'none'";
  const meta = `<meta http-equiv="Content-Security-Policy" content="${policy}">`;
  const charset = /<meta charset="[^"]*">/i;
  if (charset.test(html)) return html.replace(charset, (c) => `${c}\n    ${meta}`);
  return html.replace(/<head>/i, `<head>\n    ${meta}`);
}
