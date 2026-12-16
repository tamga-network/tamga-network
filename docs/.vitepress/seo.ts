/**
 * docs.tamga.network ve arf.tamga.network için ortak arama/paylaşım etiketleri: simgeler, sayfa başına canonical,
 * Open Graph / Twitter kartı, dil eşleri (ARF: İngilizce kök ↔ /tr/) ve JSON-LD. Simge dosyaları tek kaynaktan
 * (`ops/brand/icons/`) `copyBrandPublic` ile sitenin `public/` klasörüne kopyalanır (gitignore).
 */
import type { HeadConfig, PageData, TransformContext } from "vitepress";
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { TERMS } from "./terms";

/**
 * Azerbaycanca sayfalar (iki sitede de /az/) arama motoruna açık mı. Azerbaycanca metin makine çevirisidir; anadil okuması
 * bitene kadar kapalı: sayfalar yayında kalır (dil seçici ve bağlantılar çalışır) ama `noindex, follow` taşır, site
 * haritasına ve hiçbir sayfanın dil eşlerine (hreflang) girmez. Okuma bitince `true` yapılır; başka değişiklik gerekmez.
 */
export const AZ_INDEXABLE = false;
const isAz = (rel: string) => /^az(\/|$)/.test(rel);
const langOfRel = (rel: string) => (rel.startsWith("tr/") ? "tr" : isAz(rel) ? "az" : "en");

/**
 * Sayfa açıklaması (meta description): ön bilgideki `summary`, yoksa sayfanın ilk düz paragrafı. Sade metne çevrilir, en çok
 * 155 karakter, mümkünse cümle sınırında kesilir. Bulunamazsa undefined (sitenin açıklaması kalır).
 */
export function pageDescription(
  file: string,
  frontmatter: Record<string, unknown>,
  lang: "en" | "tr" | "az" = "en",
): string | undefined {
  let raw = typeof frontmatter.summary === "string" ? frontmatter.summary : undefined;
  if (!raw) {
    let body: string;
    try {
      body = readFileSync(file, "utf8")
        .replace(/\r\n/g, "\n")
        .replace(/^---\n[\s\S]*?\n---\n/, "");
    } catch {
      return undefined;
    }
    raw = body
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<div class="arf-meta">[\s\S]*?<\/div>/g, "")
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      // başlık, HTML, tablo, kod, kutu, görsel, alıntı, liste ve "**Durum:** …" gibi künye satırları paragraf sayılmaz
      .find((p) => p && !/^(#|<|\||```|:::|!\[|>|[-*+]\s|\d+\.\s|\*\*[^*\n]+:\*\*)/.test(p));
  }
  return raw ? plainDescription(raw, lang) : undefined;
}

/** Açıklama metnini sade metne çevirir (atıf, terim, bağlantı, HTML, vurgu işaretleri kalkar) ve 155 karaktere kısaltır. */
export function plainDescription(raw: string, lang: "en" | "tr" | "az" = "en"): string | undefined {
  const term = (key: string) => {
    const t = TERMS[key];
    if (!t) return key;
    return (lang === "tr" ? t.tr_label : lang === "az" ? (t.az_label ?? t.tr_label) : undefined) ?? t.label;
  };
  const text = raw
    .replace(/\[\[t:([A-Za-z0-9_.-]+)(?:\|([^\]]+))?\]\]/g, (_m, key: string, label?: string) => label ?? term(key))
    .replace(/\[\[([A-Z][A-Z0-9_-]+)\]\](\/[A-Za-z0-9.-]+)?/g, "$1$2")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/\*\*|__|`/g, "")
    // VitePress <meta name="description"> satırını kaçışsız yazar (content="…"): tırnak ve açılı ayraç HTML'i bozar,
    // `&` bir karakter başvurusu gibi okunabilir. og/twitter etiketleri ayrıca kaçışlanır; çift kaçış olmasın diye burada
    // HTML varlığı yazılmaz, karakterler değiştirilir.
    .replace(/"/g, "'")
    .replace(/[<>]/g, " ")
    .replace(/&/g, " & ")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return undefined;
  if (text.length <= 155) return text;
  const cut = text.slice(0, 155);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("; "));
  return end >= 80 ? cut.slice(0, end + 1) : cut.slice(0, 154).replace(/\s+\S*$/, "") + "…";
}

/**
 * `transformPageData` için ortak adım (docs ve ARF): sayfa açıklaması ve Azerbaycanca sayfalarda robots etiketi. Robots ön
 * bilginin `head`'ine yazılır: sitenin `index,follow` etiketinin yerine geçer (VitePress aynı adlı meta'yı birleştirir) ve
 * sayfa içi gezinmede de geçerli kalır. `file`: sayfanın kaynak dosyasının tam yolu.
 */
export function seoPageData(pageData: PageData, file: string): void {
  const rel = pageData.relativePath;
  // Ana sayfa (layout: home) sitenin açıklamasını taşır.
  const d = pageData.description
    ? plainDescription(pageData.description, langOfRel(rel))
    : pageData.frontmatter.layout === "home"
      ? undefined
      : pageDescription(file, pageData.frontmatter, langOfRel(rel));
  if (d) pageData.description = d;
  if (!AZ_INDEXABLE && isAz(rel)) {
    const head = ((pageData.frontmatter.head ?? []) as HeadConfig[]).filter(
      ([tag, attrs]) => !(tag === "meta" && (attrs as Record<string, string>)?.name === "robots"),
    );
    pageData.frontmatter.head = [...head, ["meta", { name: "robots", content: "noindex, follow" }]];
  }
}

export const BRAND_FILES = ["favicon.ico", "icon.svg", "mark.svg", "apple-touch-icon.png", "og.png"];

/** Simgeleri ve robots.txt'yi sitenin public/ klasörüne yazar (sync betiklerinden çağrılır). */
export function copyBrandPublic(repo: string, publicDir: string, host: string): void {
  const src = join(repo, "ops", "brand", "icons");
  mkdirSync(publicDir, { recursive: true });
  for (const f of BRAND_FILES) if (existsSync(join(src, f))) copyFileSync(join(src, f), join(publicDir, f));
  writeFileSync(join(publicDir, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: https://${host}/sitemap.xml\n`);
}

/** Her sayfada aynı olan etiketler. */
export function brandHead(siteName: string): HeadConfig[] {
  return [
    ["link", { rel: "icon", href: "/favicon.ico", sizes: "48x48" }],
    ["link", { rel: "icon", href: "/icon.svg", type: "image/svg+xml" }],
    ["link", { rel: "apple-touch-icon", href: "/apple-touch-icon.png" }],
    ["meta", { name: "theme-color", content: "#1E5A78" }],
    ["meta", { property: "og:site_name", content: siteName }],
    ["meta", { property: "og:type", content: "article" }],
    ["meta", { name: "twitter:card", content: "summary_large_image" }],
  ];
}

const ogLocale = (lang: string) => (lang.startsWith("tr") ? "tr_TR" : lang.startsWith("az") ? "az_AZ" : "en_US");

/**
 * Sayfa başına etiketler. `alternates` verilirse dil eşleri (hreflang) de yazılır; `AZ_INDEXABLE` kapalıyken Azerbaycanca eş
 * yazılmaz, Azerbaycanca sayfa da dil eşi taşımaz. Ön bilgide `canonical_path` olan sayfa (başka dildeki asıl sayfanın kopyası;
 * scripts/docs-sync-root.mjs) canonical'ı oraya verir, dil eşi taşımaz.
 */
export function pageHead(
  host: string,
  ctx: TransformContext,
  alternates?: (path: string) => Record<string, string> | undefined,
): HeadConfig[] {
  const rel = ctx.pageData.relativePath.replace(/\.md$/, "").replace(/(^|\/)index$/, "$1");
  if (ctx.pageData.isNotFound || rel === "404") return [["meta", { name: "robots", content: "noindex" }]];
  const canonicalPath = ctx.pageData.frontmatter.canonical_path as string | undefined;
  const url = `https://${host}${canonicalPath ?? `/${rel}`}`;
  // Paylaşım başlığı sayfanın kendi başlığı (site adı og:site_name'de); ana sayfada site adı.
  const title = rel === "" || rel === "tr/" || rel === "az/" ? ctx.siteData.title : ctx.pageData.title || ctx.title;
  const description = ctx.description;
  const image = `https://${host}/og.png`;
  const head: HeadConfig[] = [
    ["link", { rel: "canonical", href: url }],
    ["meta", { property: "og:url", content: url }],
    ["meta", { property: "og:title", content: title }],
    ["meta", { property: "og:description", content: description }],
    ["meta", { property: "og:locale", content: ogLocale(ctx.pageData.frontmatter.lang ?? ctx.siteData.lang) }],
    ["meta", { property: "og:image", content: image }],
    ["meta", { property: "og:image:width", content: "1200" }],
    ["meta", { property: "og:image:height", content: "630" }],
    ["meta", { name: "twitter:title", content: title }],
    ["meta", { name: "twitter:description", content: description }],
    ["meta", { name: "twitter:image", content: image }],
  ];
  const alt = canonicalPath || (!AZ_INDEXABLE && isAz(rel)) ? undefined : alternates?.(rel);
  if (alt && !AZ_INDEXABLE) delete alt.az;
  if (alt) {
    for (const [lang, p] of Object.entries(alt))
      head.push(["link", { rel: "alternate", hreflang: lang, href: `https://${host}/${p}` }]);
  }
  if (rel === "") {
    head.push([
      "script",
      { type: "application/ld+json" },
      JSON.stringify({
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: ctx.siteData.title,
        url: `https://${host}/`,
        inLanguage: ctx.siteData.lang,
        publisher: {
          "@type": "Organization",
          name: "Tamga Network",
          url: "https://tamga.network",
          logo: "https://tamga.network/logo-512.png",
        },
      }),
    ]);
  }
  return head;
}

type SitemapItem = { url: string; lastmod?: string | number; links?: { url: string; lang: string }[] };

/** Deponun bütün dosyalarının son commit tarihi (tek `git log`; yollar depo köküne göre). */
function gitDates(repo: string): Map<string, string> {
  const dates = new Map<string, string>();
  try {
    const out = execFileSync("git", ["-c", "core.quotePath=false", "log", "--format=@%cI", "--name-only"], {
      cwd: repo,
      encoding: "utf8",
      maxBuffer: 512 * 1024 * 1024,
      stdio: ["ignore", "pipe", "ignore"],
    });
    let current = "";
    for (const raw of out.split(/\r?\n/)) {
      const line = raw.trim();
      if (line.startsWith("@")) current = line.slice(1);
      else if (line && !dates.has(line)) dates.set(line, current);
    }
  } catch {
    /* git yok: lastmod yazılmaz */
  }
  return dates;
}

/** Sayfa dosyasının başı (ön madde + üretim işareti); dosya yoksa boş. */
function headOf(file: string): string {
  try {
    return readFileSync(file, "utf8").split("\n", 14).join("\n");
  } catch {
    return "";
  }
}

/**
 * Site haritası düzeltmesi (`sitemap.transformItems`):
 * 1. Gerçek `lastmod`: sayfanın kaynak dosyasının son commit tarihi (VitePress'in `lastUpdated` seçeneği her sayfa için ayrı git
 *    çağırır ve sayfaya "son güncelleme" satırı ekler; burada yalnız site haritası, tek git çağrısıyla). `toSource` site
 *    adresini (ör. "tr/adr/0001-…", "index") depo köküne göre .md yoluna çevirir. Sayfa üretilmişse (gitignore) dosyanın
 *    "ÜRETİLDİ … Kaynak:" işaretindeki kaynak, o da yoksa `fallback`'in verdiği kaynaklar denenir. Tarih bulunamazsa lastmod
 *    yazılmaz (uydurma "bugün" yok; Google her derlemede değişen lastmod'a güvenmez).
 * 2. noindex sayfalar (Azerbaycanca yedek sayfalar `az_fallback: true`, ön bilgide robots `noindex`, `AZ_INDEXABLE` kapalıyken
 *    bütün /az/ sayfaları) ve başka dildeki sayfanın kopyası olanlar (`canonical_path`) haritadan ve dil eşlerinden çıkarılır —
 *    haritada noindex ya da canonical'ı başka adrese giden adres olması Search Console'da hata sayılır.
 * 3. Dil kodları sayfadaki hreflang ile aynı: VitePress haritaya yerel ayarın `lang` değerini (`tr-TR`) yazar, sayfa `tr`
 *    kullanır; sayfadaki gibi İngilizce eş `x-default` olarak da eklenir.
 */
export function gitLastmod(repo: string, toSource: (page: string) => string, fallback?: (src: string) => string[]) {
  const dates = gitDates(repo);
  return (items: SitemapItem[]): SitemapItem[] => {
    const info = new Map<string, { lastmod?: string; noindex: boolean }>();
    for (const it of items) {
      const page = it.url === "" || it.url.endsWith("/") ? `${it.url}index` : it.url;
      const src = toSource(page);
      const head = headOf(join(repo, src));
      const noindex =
        (!AZ_INDEXABLE && isAz(it.url)) ||
        /^az_fallback:\s*true/m.test(head) ||
        /^canonical_path:/m.test(head) ||
        /name:\s*"robots",\s*content:\s*"noindex/.test(head);
      const gen = dates.has(src) ? undefined : head.match(/ÜRETİLDİ[^\n]*?[Kk]aynak:\s*([^\s()]+)/)?.[1];
      const candidates = [src, ...(gen ? [gen] : []), ...(fallback?.(src) ?? [])];
      info.set(it.url, { lastmod: candidates.map((c) => dates.get(c)).find(Boolean), noindex });
    }
    return items
      .filter((it) => !info.get(it.url)?.noindex)
      .map((it) => {
        const { lastmod } = info.get(it.url) ?? {};
        const kept = it.links
          ?.filter((l) => !info.get(l.url)?.noindex)
          .map((l) => ({ ...l, lang: l.lang.split("-")[0] }));
        const en = kept?.find((l) => l.lang === "en");
        const links = kept && kept.length > 1 ? [...kept, ...(en ? [{ lang: "x-default", url: en.url }] : [])] : undefined;
        return {
          ...it,
          ...(lastmod ? { lastmod } : {}),
          ...(it.links ? { links } : {}),
        };
      });
  };
}
