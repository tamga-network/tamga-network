/** Node yardımcıları — trust-publisher dist dizininden (veya trust.tamga.network aynasından) TrustSource yükleme. */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { sha256Hex } from "@tamga-network/core";
import { loadTrustSet, pemToDer } from "./jws.js";
import type { ListVersionMemory } from "./loader.js";
import { b64ToBytes } from "./lote-reader.js";
import { ListTrustSource } from "./trust-source.js";

/**
 * Dizin yükleyicisinin çapa günlüğü tazelik varsayılanı: 2 saat — çekirdek yükleyiciyle aynı (saatlik kadans; güvenlik incelemesi
 * 2026-11-18). Önceki 365 günlük varsayılan, değeri vermeyi unutan üretim servisinde çapa günlüğü dursa da kaynağı taze sayardı.
 * Saatlik heartbeat'in çalışmadığı yerel geliştirme ve test `dist/` klasöründe daha geniş sınırı AÇIKÇA verin (ör.
 * `anchorMaxAgeMs: 365 * 86400_000`); o zaman çapa günlüğünün durması tazeliği bozmaz, tazelik listelerin `next_update`'inden gelir.
 */
const DIR_ANCHOR_MAX_AGE_MS = 2 * 3600_000;

/** Dış liste kopyası: LoTE `.jws`, ETSI TS 119 612 TL `.xml`. */
const EXTERNAL_FILE = /^([a-z0-9-]{3,64})\.(jws|xml)$/;

/**
 * İmzası HENÜZ doğrulanmamış LOTL'dan dış listelerin biçimi (`list_id` → `format`) — yalnız hangi kopya dosyasının okunacağını
 * seçmek için (http-source `activeStatesOf` ile aynı yaklaşım). Hangi listenin sayılacağına yükleyici imzalı LOTL'a göre karar
 * verir; yanlış seçilen kopya imza denetiminden geçmez. Okunamazsa boş (o zaman `.jws` kopyaları okunur).
 */
function externalFormatsOf(lotlJws: string): Map<string, string> {
  try {
    const payload = JSON.parse(new TextDecoder().decode(b64ToBytes(lotlJws.trim().split(".")[1] ?? ""))) as {
      external_lists?: Array<{ list_id?: unknown; format?: unknown }>;
    };
    const out = new Map<string, string>();
    for (const p of payload.external_lists ?? [])
      if (typeof p.list_id === "string" && typeof p.format === "string") out.set(p.list_id, p.format);
    return out;
  } catch {
    return new Map();
  }
}

export interface DistLoadOptions {
  /**
   * Çapa günlüğünün son satırı bundan eskiyse kaynak bayat sayılır. Verilmezse 2 saat (yukarıdaki not); heartbeat'siz yerel
   * geliştirme ve testte daha geniş değeri açıkça verin. Sonlu ve pozitif olmalı (değilse `RangeError`).
   */
  anchorMaxAgeMs?: number;
  /** ADR-0038: beklenen ağ (varsayılan "production"). */
  environment?: "production" | "sandbox";
  now?: Date;
  /** TL2: kalıcı "son görülen" sürüm belleği (bkz. `ListVersionMemory`). */
  versionMemory?: ListVersionMemory | "none";
  /**
   * ADR-0093 UL2: zorunlu ülke listeleri (ör. `["TR"]`); ötekiler isteğe bağlıdır — eksik ya da bayat olan yalnız kendi ülkesinin
   * kurumlarını UNKNOWN yapar. Verilmezse klasördeki her ETKİN liste zorunludur (önceki davranış). ADR-0102: kayıt makamı rolü
   * (LR1/LR3) ve kök CA bağı (LR4) her listede denetlenir; çiğneyen isteğe bağlı liste yüklenmez, zorunlu liste yüklemeyi durdurur.
   */
  requiredStates?: string[];
  /**
   * LOTL imzacısının sabitlenmiş kök parmak izleri (hex), dizinin DIŞINDAN (yapılandırma; `tamga.network/trust-anchor`). Verilirse
   * TEK güven çapası budur; dizindeki `keys/root-fingerprints.json` okunmaz. Dizin bir aynadan (indirilmiş kopya) dolduruluyorsa
   * mutlaka verin: aynı yerden gelen pin, listeyi değiştirebilen birinin kendi anahtarını sabitlemesine izin verir. Verilmezse
   * (yerel yayıncının kendi çıktısı) dizindeki dosya kullanılır.
   */
  rootFingerprints?: string[];
}

/** `dist/` düzeni: lotl.jws, tl-<cc>.jws, anchors.jsonl, keys/root-fingerprints.json ({ lotl_signing_keys: [{fingerprint_sha256}] }). */
export async function loadTrustSourceFromDir(
  dir: string,
  opt: DistLoadOptions = {},
): Promise<{
  trust: ListTrustSource;
  report: Awaited<ReturnType<typeof loadTrustSet>>["report"];
  rootCertPem: string | null;
}> {
  const national: Record<string, string> = {};
  for (const f of readdirSync(dir)) {
    const m = /^tl-([a-z]{2})\.jws$/.exec(f);
    if (m) national[m[1].toUpperCase()] = readFileSync(resolve(dir, f), "utf8");
  }
  if (opt.rootFingerprints && !opt.rootFingerprints.length)
    throw new RangeError("rootFingerprints must name at least one fingerprint");
  const rootFingerprints =
    opt.rootFingerprints?.map((f) => f.toLowerCase()) ??
    (
      JSON.parse(readFileSync(resolve(dir, "keys", "root-fingerprints.json"), "utf8")) as {
        lotl_signing_keys: Array<{ fingerprint_sha256: string }>;
      }
    ).lotl_signing_keys.map((k) => k.fingerprint_sha256);
  // ADR-0036: yayıncının dış liste kopyaları — LoTE `dist/external/<list_id>.jws`, ETSI TS 119 612 TL `<list_id>.xml` (HTTP
  // kaynağıyla aynı düzen); imza LOTL'daki sabit imzacıya karşı doğrulanır. Hangi biçimin okunacağına LOTL'daki `format` karar verir.
  const external: Record<string, string> = {};
  const extDir = resolve(dir, "external");
  if (existsSync(extDir)) {
    const formats = externalFormatsOf(readFileSync(resolve(dir, "lotl.jws"), "utf8"));
    for (const f of readdirSync(extDir)) {
      const m = EXTERNAL_FILE.exec(f);
      if (!m) continue;
      // LOTL listeyi XML (etsi-tl-xml) diye işaretliyse .xml kopyası, öteki durumda .jws kopyası
      const want = formats.get(m[1]) === "etsi-tl-xml" ? "xml" : "jws";
      if (m[2] === want) external[m[1]] = readFileSync(resolve(extDir, f), "utf8").trim();
    }
  }
  const anchorsPath = resolve(dir, "anchors.jsonl");
  const { store, report } = await loadTrustSet({
    lotlJws: readFileSync(resolve(dir, "lotl.jws"), "utf8"),
    nationalListJws: national,
    anchorsJsonl: existsSync(anchorsPath) ? readFileSync(anchorsPath, "utf8") : "",
    rootFingerprints,
    now: opt.now,
    anchorMaxAgeMs: opt.anchorMaxAgeMs ?? DIR_ANCHOR_MAX_AGE_MS,
    externalListJws: external,
    environment: opt.environment,
    versionMemory: opt.versionMemory,
    ...(opt.requiredStates ? { requiredStates: opt.requiredStates } : {}),
  });
  // A3 zincirinin kökü: dizindeki imzasız PEM ancak imzalı listelerdeki bir kök CA'nın parmak iziyle aynıysa kullanılır (dizini
  // değiştirebilen biri kendi kökünü zincire sokamasın); tutmazsa yükleme durur
  const rootPath = resolve(dir, "keys", "root-ca.cert.pem");
  let rootCertPem: string | null = null;
  // hiçbir ülke listesi yüklenmediyse (kaynak zaten sağlıksız) karşılaştırılacak kök yok: sertifika verilmez, yükleme durmaz
  if (existsSync(rootPath) && store.root_cas.size > 0) {
    rootCertPem = readFileSync(rootPath, "utf8");
    const fp = sha256Hex(pemToDer(rootCertPem));
    if (![...store.root_cas.values()].some((ca) => ca.cert_fingerprint_sha256?.toLowerCase() === fp))
      throw new Error(`keys/root-ca.cert.pem (${fp}) is not a root CA of the signed lists`);
  }
  return { trust: new ListTrustSource(store), report, rootCertPem };
}

/**
 * `dist/` damgası: lotl.jws, tl-*.jws, anchors.jsonl ve keys/root-fingerprints.json için (ad, mtime, boyut).
 * Damga değişmediyse liste içeriği de değişmemiştir → yeniden yükleme (JWS doğrulamaları) gereksizdir.
 */
export function trustDistStamp(dir: string): string {
  const names = readdirSync(dir).filter(
    (f) => f === "lotl.jws" || f === "anchors.jsonl" || /^tl-[a-z]{2}\.jws$/.test(f),
  );
  names.push("keys/root-fingerprints.json");
  // ADR-0036: dış liste kopyaları değişince de yeniden yükle
  const extDir = resolve(dir, "external");
  if (existsSync(extDir)) for (const f of readdirSync(extDir)) if (EXTERNAL_FILE.test(f)) names.push(`external/${f}`);
  return names
    .sort()
    .map((n) => {
      const p = resolve(dir, n);
      if (!existsSync(p)) return `${n}:-`;
      const s = statSync(p);
      return `${n}:${s.mtimeMs}:${s.size}`;
    })
    .join("|");
}

/**
 * Periyodik yenileme sarmalayıcısı: (1) aynı anda tek yükleme — önceki bitmeden yeni tetik gelirse atlanır (çapa günlüğü
 * büyüdükçe bir yükleme saniyeler sürer; üst üste binen yüklemeler servisi yetişemez hâle getirir), (2) dist damgası
 * değişmediyse yükleme yapılmaz. `seedStamp`: çağıran listeyi az önce yükledi (ilk tetikte yeniden yükleme yok).
 * `force()` damgayı yok sayar (operatör komutu / test).
 */
export function guardedReload(
  dir: string,
  load: () => Promise<void>,
  opt: { seedStamp?: boolean } = {},
): { reload: () => Promise<void>; force: () => Promise<void>; inFlight: () => boolean } {
  let stamp = opt.seedStamp ? trustDistStamp(dir) : "";
  let running: Promise<void> | null = null;
  const run = (ignoreStamp: boolean) => {
    if (running) return running; // üst üste binme yok: devam eden yüklemeye katıl
    const next = trustDistStamp(dir);
    if (!ignoreStamp && next === stamp) return Promise.resolve();
    running = load()
      .then(() => {
        stamp = next;
      })
      .finally(() => {
        running = null;
      });
    return running;
  };
  return { reload: () => run(false), force: () => run(true), inFlight: () => running !== null };
}
