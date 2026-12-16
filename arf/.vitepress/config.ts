/**
 * arf.tamga.network — Tamga ARF (ADR-0018). İngilizce kök, Türkçe /tr/, Azerbaycanca /az/ (2026-10-20; yalnız güncel yayın,
 * docs/az/framework'teki makine çevirisinden arf-sync üretir, resmî değil; her sayfada not bandı).
 * İngilizce sayfalar arf/*.md (elle çevrilir, `source_version` taşır); Türkçe sayfalar docs/framework'ten üretilir
 * (scripts/arf-sync.mjs → arf/tr/, gitignore — index.md hariç). [[FW-*]] atıfları bu sitenin sayfalarına, diğer
 * [[DOC-ID]] atıfları geliştirici belgelerine (docs.tamga.network) bağlanır.
 */
import { defineConfig, type DefaultTheme } from "vitepress";
import { join } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import { ARF_PAGES, DOCS_BASE, buildDocIndex, docLinks, isPublished } from "../../docs/.vitepress/doc-index";
import { termTips } from "../../docs/.vitepress/terms";
import { brandHead, gitLastmod, pageHead, seoPageData } from "../../docs/.vitepress/seo";
import { withScriptHashCsp } from "../../docs/.vitepress/csp";

const REPO = join(__dirname, "..", "..");
// Geliştirici belgelerine bağlantı sayfanın diline göre: İngilizce ARF → docs kökü, Türkçe ARF → docs /tr/.
const IDX = {
  en: buildDocIndex(join(REPO, "docs"), "en"),
  tr: buildDocIndex(join(REPO, "docs"), "tr"),
  az: buildDocIndex(join(REPO, "docs"), "az"),
};
const REL: { latest: string; releases: { id: string; languages: string[]; docs: Record<string, string> }[] } =
  JSON.parse(readFileSync(join(__dirname, "..", "releases.json"), "utf8"));
const RELEASE = REL.latest;

type Loc = "en" | "tr" | "az";
const T: Record<
  Loc,
  { prefix: string; doc: string[]; nav: Record<string, string>; outline: string; prev: string; next: string }
> = {
  en: {
    prefix: "/",
    doc: [
      "Architecture and Reference Framework",
      "Annex A — Trust Framework",
      "Annex B — Tamga Rulebook",
      "Education Rulebook",
      "Identity Rulebook",
      "Event Ticket Rulebook",
      "Annex D — Definitions",
      "Annex E — References",
      "Reading path",
      "Roles",
      "Onboarding",
      "Contact Rulebook",
      "Revocation Policy",
      "Wallet Attestation Policy",
      "Registration Certificate Policy",
      "Risk Register",
    ],
    nav: {
      framework: "Framework",
      annexes: "Annexes",
      policies: "Policies",
      joining: "Taking part",
      changes: "What changed",
      general: "General docs",
      developers: "Developer docs",
    },
    outline: "On this page",
    prev: "Previous",
    next: "Next",
  },
  tr: {
    prefix: "/tr/",
    doc: [
      "Mimari ve Referans Çerçevesi",
      "Ek A — Trust Framework",
      "Ek B — Tamga Rulebook",
      "Education Rulebook",
      "Identity Rulebook",
      "Event Ticket Rulebook",
      "Ek D — Tanımlar",
      "Ek E — Kaynaklar",
      "Okuma yolu",
      "Roller",
      "Katılım süreci",
      "Contact Rulebook",
      "İptal Politikası",
      "Cüzdan Kanıtı Politikası",
      "Kayıt Sertifikası Politikası",
      "Risk kaydı",
    ],
    nav: {
      framework: "Çerçeve",
      annexes: "Ekler",
      policies: "Politikalar",
      joining: "Katılım",
      changes: "Ne değişti",
      general: "Genel belgeler",
      developers: "Geliştirici belgeleri",
    },
    outline: "Bu sayfada",
    prev: "Önceki",
    next: "Sonraki",
  },
  // Azerbaycanca: yalnız güncel yayın, makine çevirisi (sayfalar scripts/arf-sync.mjs → arf/az/)
  az: {
    prefix: "/az/",
    doc: [
      "Arxitektura və İstinad Çərçivəsi",
      "Əlavə A — Trust Framework",
      "Əlavə B — Tamga Rulebook",
      "Education Rulebook",
      "Identity Rulebook",
      "Event Ticket Rulebook",
      "Əlavə D — Təriflər",
      "Əlavə E — Mənbələr",
      "Oxu yolu",
      "Rollar",
      "Qoşulma prosesi",
      "Contact Rulebook",
      "Ləğv Siyasəti",
      "Cüzdan Attestasiyası Siyasəti",
      "Qeydiyyat Sertifikatı Siyasəti",
      "Risk reyestri",
    ],
    nav: {
      framework: "Çərçivə",
      annexes: "Əlavələr",
      policies: "Siyasətlər",
      joining: "İştirak",
      changes: "Nə dəyişdi (ingiliscə)",
      general: "Ümumi sənədlər",
      developers: "Tərtibatçı sənədləri",
    },
    outline: "Bu səhifədə",
    prev: "Əvvəlki",
    next: "Növbəti",
  },
};
const IDS = Object.keys(ARF_PAGES);
const PAGES = Object.values(ARF_PAGES);

function theme(l: Loc): DefaultTheme.Config {
  const t = T[l];
  /** Yayında bulunan belgeler (sıra numarasıyla seçilir): Ek C rulebook'ları ayrı bir grup altında. */
  const docItems = (docs: Record<string, string>, root: string, idx: number[]): DefaultTheme.SidebarItem[] =>
    idx.filter((i) => docs[IDS[i]]).map((i) => ({ text: t.doc[i], link: `${root}${PAGES[i]}` }));
  const link = (i: number) => `${t.prefix}${PAGES[i]}`;
  const general = `https://tamga.network/${l}/learn`;
  // az'da yalnız güncel yayın ve "ne değişti" sayfası İngilizce
  const changes = l === "az" ? "/changes" : `${t.prefix}changes`;
  const releases = l === "az" ? REL.releases.filter((r) => r.id === RELEASE) : REL.releases;
  const L = {
    latest: { en: " · latest", tr: " · güncel", az: " · cari" }[l],
    overview: { en: "Overview", tr: "Genel bakış", az: "Ümumi baxış" }[l],
    annexC: { en: "Annex C — Rulebooks", tr: "Ek C — Rulebook'lar", az: "Əlavə C — Rulebook-lar" }[l],
  };
  return {
    nav: [
      { text: t.nav.framework, link: link(0) },
      {
        text: t.nav.annexes,
        items: [1, 2, 3, 4, 5, 11, 6, 7, 15].map((i) => ({ text: t.doc[i], link: link(i) })),
      },
      {
        text: t.nav.policies,
        items: [12, 13, 14].map((i) => ({ text: t.doc[i], link: link(i) })),
      },
      { text: t.nav.joining, items: [8, 9, 10].map((i) => ({ text: t.doc[i], link: link(i) })) },
      { text: t.nav.changes, link: changes },
      { text: t.nav.developers, link: l === "en" ? DOCS_BASE : `${DOCS_BASE}/${l}/` },
      { text: t.nav.general, link: general },
    ],
    // Her yayının kendi kenar çubuğu: güncel yayın kökte, eskiler /v<yayın>/ altında (İngilizcesi olmayan yayın Türkçeye bağlanır).
    sidebar: Object.fromEntries(
      releases.map((r) => {
        const cur = r.id === RELEASE;
        const root = `${t.prefix}${cur ? "" : `v${r.id}/`}`;
        const docRoot = l === "en" && !r.languages.includes("en") ? `/tr/v${r.id}/` : root;
        const items: DefaultTheme.SidebarItem[] = [
          {
            text: `Tamga ARF ${r.id}${cur ? L.latest : ""}`,
            items: [
              { text: L.overview, link: root },
              ...docItems(r.docs, docRoot, [8]),
              ...docItems(r.docs, docRoot, [0, 1, 2]),
              {
                text: L.annexC,
                collapsed: false,
                items: docItems(r.docs, docRoot, [3, 4, 5, 11]),
              },
              ...(r.docs[IDS[12]]
                ? [{ text: t.nav.policies, collapsed: false, items: docItems(r.docs, docRoot, [12, 13, 14]) }]
                : []),
              ...docItems(r.docs, docRoot, [6, 7, 15]),
              ...(r.docs[IDS[9]]
                ? [{ text: t.nav.joining, collapsed: false, items: docItems(r.docs, docRoot, [9, 10]) }]
                : []),
              { text: t.nav.changes, link: changes },
            ],
          },
        ];
        return [root, items];
      }),
    ),
    outline: { level: [2, 3], label: t.outline },
    docFooter: { prev: t.prev, next: t.next },
    footer: {
      message: {
        tr: `Tamga ARF ${RELEASE} · CC BY 4.0 · Türkçe metin kaynaktır`,
        en: `Tamga ARF ${RELEASE} · CC BY 4.0 · The Turkish text is the source; this is its official translation`,
        az: `Tamga ARF ${RELEASE} · CC BY 4.0 · Mənbə türkcə mətndir; bu, onun avtomatik (rəsmi olmayan) tərcüməsidir`,
      }[l],
      copyright: "Tamga Network",
    },
  };
}

export default defineConfig({
  title: "Tamga ARF",
  description:
    "Tamga ARF — the Architecture and Reference Framework of Tamga Network: roles, trust model, flows and participant rules.",
  srcDir: ".",
  srcExclude: ["archive/**"], // dondurulmuş kaynak; sayfaları arf-sync üretir
  outDir: "./.vitepress/dist",
  // Satır içi betikler yalnız özetleriyle (meta CSP; csp.ts, CL40)
  transformHtml: (code) => withScriptHashCsp(code),
  // Sayfa açıklaması ve az robots etiketi (docs/.vitepress/seo.ts)
  transformPageData: (pageData) => seoPageData(pageData, join(__dirname, "..", pageData.filePath)),
  cleanUrls: true,
  ignoreDeadLinks: true,
  lastUpdated: false,
  sitemap: {
    hostname: "https://arf.tamga.network",
    // lastmod = kaynağın son commit tarihi (adres = arf/<yol>.md; üretilen tr/az sayfalarında "Kaynak:" işareti, yoksa
    // İngilizce eşi; "ne değişti" sayfası ← releases.json).
    transformItems: gitLastmod(
      join(__dirname, "..", ".."),
      (p) => `arf/${p}.md`,
      (src) => {
        const rest = src.replace(/^arf\/((tr|az)\/)?/, "");
        return [`arf/${rest}`, ...(/(^|\/)changes\.md$/.test(rest) ? ["arf/releases.json"] : [])];
      },
    ),
  },
  // Dil eşleri: İngilizce kök ↔ /tr/ (↔ /az/; seo.ts AZ_INDEXABLE) — yalnız iki dilde de sayfa varsa (eski yayınlar yalnız Türkçe olabilir: v0.1).
  transformHead: (ctx) =>
    pageHead("arf.tamga.network", ctx, (rel) => {
      const en = rel.replace(/^(tr|az)\//, "");
      const md = (p: string) => join(__dirname, "..", `${p === "" || p.endsWith("/") ? `${p}index` : p}.md`);
      if (!existsSync(md(en)) || !existsSync(md(`tr/${en}`))) return undefined;
      const az = existsSync(md(`az/${en}`)) && !/^az_fallback:\s*true/m.test(readFileSync(md(`az/${en}`), "utf8"));
      return { en, tr: `tr/${en}`, ...(az ? { az: `az/${en}` } : {}), "x-default": en };
    }),
  head: [["meta", { name: "robots", content: "index,follow" }], ...brandHead("Tamga ARF")],
  locales: {
    root: { label: "English", lang: "en", themeConfig: theme("en") },
    tr: { label: "Türkçe", lang: "tr-TR", link: "/tr/", themeConfig: theme("tr") },
    az: { label: "Azərbaycan", lang: "az", link: "/az/", themeConfig: theme("az") },
  },
  themeConfig: {
    logo: "/mark.svg",
    siteTitle: "Tamga ARF",
    search: { provider: "local" },
  },
  markdown: {
    config(md) {
      docLinks(md, (id, rel) => {
        // Sayfanın dili ve yayını: tr/v0.1/… → /tr/v0.1/; çerçeve atıfları aynı yayının sayfalarına gider.
        const prefix = "/" + (/^((tr|az)\/)?(v\d+\.\d+\/)?/.exec(rel)?.[0] ?? "");
        const page = ARF_PAGES[id];
        const lang = rel.startsWith("tr/") ? "tr" : rel.startsWith("az/") ? "az" : "en";
        const e = IDX[lang].get(id);
        if (page) return { href: `${prefix}${page}`, title: e?.title ?? id };
        // Geliştirici belgeleri sitesinde yayında olmayan belge (ör. zincir aşaması, arka plan): bağlantı verilmez, kod görünür.
        if (!e || !isPublished(e.src)) return undefined;
        return { href: e.path.startsWith("http") ? e.path : `${DOCS_BASE}${e.path}`, title: e.title };
      });
      termTips(md, (rel) => (rel.startsWith("tr/") ? "tr" : rel.startsWith("az/") ? "az" : "en"));
    },
  },
});
