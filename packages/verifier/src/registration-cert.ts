/**
 * İsteğe eklenecek kayıt sertifikası (ADR-0026 K4/K5; ETSI TS 119 472-2 RO-13…16, ARF RPRC_19). Kaynak liste yayıncısının
 * çıktısı `<trustDist>/wrprc/index.json` (`kind: "rp"`); dizin değişince yeniden okunur. Ağın doğrulayıcı servisi ve kurum
 * servisi (kimlik sunumu isteyen belge verme) aynı seçimi bu işlevlerle yapar.
 *
 * Seçim: istek başına TEK sertifika — DCQL sorgularının kullanım eşlemesinden en çok sorguyu kapsayan kullanımınki (eşitlikte ilk
 * sorgunun kullanımı); sertifikası olmayan, süresi geçmiş ya da dosyası okunamayan kullanım atlanır. Hiçbiri yoksa istek
 * sertifikasız gider (cüzdan kendi kuralıyla karar verir). Güven kararı burada verilmez: dosyadan yalnız kayıt kurumunun imzalı
 * belgesi alınır; dizindeki yol kayıt sertifikası klasörünün (`wrprc/`) dışına çıkamaz.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { resolve, sep } from "node:path";
import { nowMillis, type EpochMillis } from "@tamga-network/core/time";
import { PSEUDONYM_QUERY_ID, registrationScopesFor, type Policy } from "./policy.js";
import { scopeOnPath } from "./scope-path.js";

interface IndexItem {
  kind: "rp" | "issuer";
  path: string;
  /** aynı yükün CBOR biçimi (`rc-wrp+cwt`; ADR-0026 K5) */
  cwt_path?: string;
  client_id?: string;
  scope_id?: string;
  /** ISO tarih; geçmişse sertifika eklenmez (cüzdan zaten reddeder) */
  exp?: string;
}

/** Sertifika eklenmediyse nedeni (olay günlüğü için; kişisel veri yok). */
export type RegistrationCertMiss = "no_scope" | "no_cert" | "expired";

export interface RegistrationCertOptions {
  nowMs?: EpochMillis;
  /** Sertifika bulunmadığında nedeni bildirir. */
  onMiss?: (reason: RegistrationCertMiss) => void;
}

type ScopePick = { queryId: string; scopeId: string };

let cache: { file: string; mtime: number; items: IndexItem[] } | null = null;

function indexOf(trustDist: string): IndexItem[] {
  const file = resolve(trustDist, "wrprc", "index.json");
  let mtime: number;
  try {
    if (!existsSync(file)) return [];
    mtime = statSync(file).mtimeMs;
  } catch {
    return []; // yayın sırasında dosya değişiyor: bu istek sertifikasız gider
  }
  if (cache?.file !== file || cache.mtime !== mtime) {
    try {
      const items = (JSON.parse(readFileSync(file, "utf8")) as { items?: unknown }).items;
      cache = { file, mtime, items: Array.isArray(items) ? (items as IndexItem[]) : [] };
    } catch {
      return []; // yayın sırasında yarım dosya: bu istek sertifikasız gider
    }
  }
  return cache.items;
}

/**
 * Sertifika seçiminin girdisi: belge isteyen politikada DCQL sorgularının kullanım eşlemesi (`registrationScopesFor`). Belge
 * istemeyen politikada (yalnız site takma adı) doğrulayıcının ACTIVE kaydındaki, şu an geçerli kullanımların hepsi kayıt sırasıyla
 * — sertifika doğrulayıcının kayıtlı olduğunu kanıtlar. Belge isteyip hiçbir kullanıma eşlenmeyen politika sertifikasız kalır.
 * ADR-0110 IU4: yalnız isteğin yolundaki kullanımlar (`viaIntermediary`: sunumu açan aracının `dns_name`'i; yoksa aracısız).
 */
export function registrationPicksFor(
  policy: Policy,
  rp: Parameters<typeof registrationScopesFor>[1],
  nowMs: EpochMillis = nowMillis(),
  viaIntermediary?: string,
): ScopePick[] {
  if (policy.credentials.length) return registrationScopesFor(policy, rp, nowMs, viaIntermediary);
  if (!rp || rp.status !== "ACTIVE") return [];
  return rp.scopes
    .filter(
      (s) =>
        scopeOnPath(s, viaIntermediary) &&
        new Date(s.valid_from).getTime() <= nowMs &&
        (!s.valid_until || nowMs < new Date(s.valid_until).getTime()),
    )
    .map((s) => ({ queryId: PSEUDONYM_QUERY_ID, scopeId: s.scope_id }));
}

/** İsteğin kayıt sertifikası (JWT, `rc-wrp+jwt`); yoksa `undefined`. */
export function registrationCertFor(
  trustDist: string,
  clientId: string,
  picks: ScopePick[],
  opts: RegistrationCertOptions = {},
): string | undefined {
  const b = pickCert(trustDist, clientId, picks, "path", opts);
  return b ? new TextDecoder().decode(b).trim() : undefined;
}

/** Aynı seçimin CBOR biçimi (`rc-wrp+cwt`) — ISO/IEC 18013-7 Ek C isteğinin `requestInfo.euWrprc`'si. Yoksa `undefined`. */
export function registrationCwtFor(
  trustDist: string,
  clientId: string,
  picks: ScopePick[],
  opts: RegistrationCertOptions = {},
): Uint8Array | undefined {
  return pickCert(trustDist, clientId, picks, "cwt_path", opts);
}

function pickCert(
  trustDist: string,
  clientId: string,
  picks: ScopePick[],
  field: "path" | "cwt_path",
  opts: RegistrationCertOptions,
): Uint8Array | undefined {
  if (!picks.length) {
    opts.onMiss?.("no_scope");
    return undefined;
  }
  const nowMs = opts.nowMs ?? nowMillis();
  const items = indexOf(trustDist).filter((i) => i && i.kind === "rp" && i.client_id === clientId);
  const count = new Map<string, number>();
  for (const p of picks) count.set(p.scopeId, (count.get(p.scopeId) ?? 0) + 1);
  // Map ekleme sırasını korur: sıralama kararlı, eşitlikte ilk sorgunun kullanımı önde
  const ranked = [...count.entries()].sort((a, b) => b[1] - a[1]).map(([scopeId]) => scopeId);
  const root = resolve(trustDist, "wrprc") + sep; // yalnız kayıt sertifikası klasörü
  let expired = false;
  for (const scopeId of ranked) {
    const it = items.find((i) => i.scope_id === scopeId);
    const rel = it?.[field];
    if (typeof rel !== "string" || !rel) continue;
    if (it!.exp && !(Date.parse(it!.exp) > nowMs)) {
      expired = true;
      continue;
    }
    const file = resolve(trustDist, rel);
    if (!file.startsWith(root)) continue; // dizin yayıncınındır; yine de liste klasörünün dışına çıkılmaz
    try {
      const b = new Uint8Array(readFileSync(file));
      // boş (ya da JWT'de yalnız boşluk) dosya: yayın sırasında yarım yazılmış — sıradaki kullanım
      if (b.length && (field === "cwt_path" || new TextDecoder().decode(b).trim())) return b;
    } catch {
      /* dosya yayın sırasında değişti: sıradaki kullanım */
    }
  }
  opts.onMiss?.(expired ? "expired" : "no_cert");
  return undefined;
}
