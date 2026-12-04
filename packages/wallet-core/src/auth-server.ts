/**
 * Yetkilendirme sunucusu keşfi (iç yardımcı; paket dışına açılmaz). Ön yetkili kod (`oid4vci.ts`) ve cüzdan başlatmalı
 * (`authcode.ts`) akış aynı kuralı kullanır (güvenlik incelemesi 2026-12-02):
 *  - sunucu: teklifin `authorization_server`'ı (kurumun listesinde olmalı), yoksa kurum metadata'sındaki ilk
 *    `authorization_servers` (OpenID4VCI 1.0 §12.2.4), yoksa kurumun kendisi;
 *  - sunucu adresi ve metadata'daki her uç https — http yalnız kurumun kendisi http ise (yerel geliştirme; `parseOffer`'ın açık
 *    izniyle gelir) ve yalnız yerel geliştirme adresine (`checkIssuerEndpoints` ile aynı kapı);
 *  - metadata'nın `issuer`'ı sorulan sunucu (RFC 8414 §3.3).
 */
import { WalletError } from "./http.js";
import { isAllowedWebAddress } from "./web-address.js";

const trim = (u: string) => u.replace(/\/$/, "");
/** Kurum http ise (yerel geliştirme) yerel http uçlarına izin verilir; kurum https ise her uç https. */
const localDevOf = (issuer: string) => !issuer.startsWith("https://");

/** Kullanılacak yetkilendirme sunucusu (sondaki `/` atılmış). */
export function pickAuthServer(issuer: string, servers: string[] | undefined, preferred?: string): string {
  const list = servers ?? [];
  if (preferred && !list.includes(preferred))
    throw new WalletError("invalid_offer", "offer names an authorization server the issuer does not list");
  const as = trim(preferred ?? list[0] ?? issuer);
  if (!/^https?:\/\/[^/]+/.test(as)) throw new WalletError("issuer_error", "authorization server is not a URL");
  if (!isAllowedWebAddress(as, localDevOf(issuer)))
    throw new WalletError("issuer_error", "authorization server must use https");
  return as;
}

/** RFC 8414 §3: sunucunun metadata adresi (yol varsa well-known önekten sonra). */
export function authServerWellKnown(as: string): string {
  const m = /^(https?:\/\/[^/]+)(\/.*)?$/.exec(trim(as));
  if (!m) throw new WalletError("issuer_error", "authorization server is not a URL");
  return `${m[1]}/.well-known/oauth-authorization-server${m[2] ?? ""}`;
}

/** RFC 8414 §3.3: metadata'nın `issuer`'ı sorulan sunucu olmalı. `required` değilse alan hiç yoksa geçer. */
export function checkAuthServerIssuer(meta: { issuer?: unknown }, as: string, required: boolean): void {
  if (meta.issuer === undefined && !required) return;
  if (typeof meta.issuer !== "string" || trim(meta.issuer) !== trim(as))
    throw new WalletError("issuer_error", "authorization server metadata issuer mismatch (RFC 8414 §3.3)");
}

/** Metadata'daki uç (`token_endpoint`, PAR, `authorization_endpoint`): https; kurum http ise yerel http. */
export function checkAuthServerEndpoint(value: unknown, name: string, issuer: string): string {
  if (!isAllowedWebAddress(value, localDevOf(issuer))) throw new WalletError("issuer_error", `${name} must use https`);
  return value;
}
