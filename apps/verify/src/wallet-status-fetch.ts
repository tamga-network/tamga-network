/**
 * Cüzdan sağlayıcı iptal listesi (WIA `client_status`, ADR-0031 PS5) çekimi. Adres sağlayıcı imzalı kanıttan gelir: doğrulayıcının
 * seçmediği bir adres. Belge verenin iptal listeleriyle (`PrefetchStatusCache`) aynı denetimler uygulanır:
 *  - yalnız `https` (yerel geliştirmede `allowLocal` ile yerel `http`); adreste kullanıcı adı / parola yok;
 *  - özel, geri döngü, bağlantı-yerel ve benzeri adreslere istek yok (SSRF): IP yazılmış adres doğrudan, alan adı çözülerek
 *    denetlenir; bağlantı denetlenen IP'ye sabitlenir (DNS rebinding);
 *  - yönlendirme otomatik izlenmez; en çok `MAX_STATUS_REDIRECTS` adım, yalnız AYNI kökene ve her adımda yeniden denetlenerek;
 *  - gövde boyu `WALLET_STATUS_MAX_BYTES` ile sınırlı (bellek tüketme), süre sınırı `WALLET_STATUS_TIMEOUT_MS`.
 */
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import {
  MAX_STATUS_REDIRECTS,
  isNonPublicAddress,
  nodeStatusTransport,
  type HostResolver,
  type StatusTransport,
} from "@tamga-network/verifier";

/** İptal listesi belirteci üst sınırı (sıkıştırılmış bit dizisi; 1 MiB milyonlarca girdiye yeter) — belge verenin listeleriyle aynı. */
export const WALLET_STATUS_MAX_BYTES = 1024 * 1024;
/** Tek çekimin süre sınırı. */
export const WALLET_STATUS_TIMEOUT_MS = 5000;

const bare = (h: string) => h.replace(/^\[|\]$/g, "").toLowerCase();
const isLocalName = (h: string) =>
  h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || isNonPublicAddress(h);
const defaultResolver: HostResolver = async (host) => (await lookup(host, { all: true })).map((a) => a.address);

export interface WalletStatusFetchOptions {
  /** yalnız yerel geliştirme: `http` ve yerel / özel ağ adresleri kabul edilir */
  allowLocal?: boolean;
  /** alan adı çözücü (testler sahtesini verir) */
  resolveHost?: HostResolver;
  /** HTTP taşıyıcısı; varsayılan `nodeStatusTransport` (IP sabitlemeli, yönlendirme izlemez, boyut sınırlı) */
  transport?: StatusTransport;
}

/** Belirteç metni ya da erişilemez / kabul edilmeyen adreste `null` (sonuç UNKNOWN). */
export async function fetchWalletStatusToken(uri: string, opts: WalletStatusFetchOptions = {}): Promise<string | null> {
  const resolveHost = opts.resolveHost ?? defaultResolver;
  const transport = opts.transport ?? nodeStatusTransport;
  let url: URL;
  try {
    url = new URL(uri);
  } catch {
    return null;
  }
  const origin = url.origin;
  for (let hop = 0; hop <= MAX_STATUS_REDIRECTS; hop++) {
    if (hop > 0 && url.origin !== origin) return null;
    if (url.username || url.password) return null;
    const host = bare(url.hostname);
    const local = isLocalName(host);
    if (url.protocol !== "https:" && !(url.protocol === "http:" && opts.allowLocal && local)) return null;
    let pin: { address: string; family: 4 | 6 } | undefined;
    if (!opts.allowLocal) {
      if (local) return null;
      const v = isIP(host);
      if (v) pin = { address: host, family: v as 4 | 6 };
      else {
        try {
          const addrs = await resolveHost(host);
          if (!addrs.length || addrs.some((a) => !isIP(a) || isNonPublicAddress(a))) return null;
          pin = { address: addrs[0], family: isIP(addrs[0]) as 4 | 6 };
        } catch {
          return null;
        }
      }
    }
    let r;
    try {
      r = await transport({
        url,
        ...(pin ?? {}),
        accept: "application/statuslist+jwt",
        timeoutMs: WALLET_STATUS_TIMEOUT_MS,
        maxBytes: WALLET_STATUS_MAX_BYTES,
      });
    } catch {
      return null;
    }
    if (r.status >= 300 && r.status < 400) {
      if (!r.location) return null;
      try {
        url = new URL(r.location, url);
      } catch {
        return null;
      }
      continue;
    }
    if (r.status < 200 || r.status >= 300 || !r.body) return null;
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(r.body).trim();
    } catch {
      return null;
    }
  }
  return null;
}
