/**
 * docs.tamga.network ve arf.tamga.network ortak belge indeksi: document_id → yol, [[DOC-ID]] bağlantı eklentisi,
 * Türkçe sayfalarda site içi bağlantılara `/tr` öneki.
 * Dil düzeni (2026-10-02): İngilizce kökte (`docs/en/…` kaynağından), Türkçe `/tr/` altında (`docs/…` kaynağı, normatif metin).
 * Çerçeve belgeleri (FW-*) yalnızca Tamga ARF sitesinde yayınlanır (ADR-0018/DY1); diğer siteler oraya bağlanır.
 */
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, relative, sep } from "node:path";
import type MarkdownIt from "markdown-it";

export const DOCS_BASE = "https://docs.tamga.network";
export const ARF_BASE = "https://arf.tamga.network";
export const GITHUB = "https://github.com/tamga-network/tamga-network/blob/main";

export type Lang = "en" | "tr" | "az";
/** Kaynak yolundan sayfanın dili: `en/…` İngilizce, `az/…` Azerbaycanca, gerisi Türkçe (docs); ARF'de `tr/…` Türkçe. */
export const docsLangOf = (rel: string): Lang => (rel.startsWith("en/") ? "en" : rel.startsWith("az/") ? "az" : "tr");
/** Türkçe kaynağın yanında duran çeviri klasörleri (Türkçe indeksine girmez). */
export const TRANSLATION_DIRS = ["en", "az"];

/**
 * Geliştirici belgeleri sitesinin yayın kapsamı (docs ve ARF ortak): geliştiriciye bugün gereken belgeler yayında; arka plan,
 * zincir aşaması, iç kayıtlar ve arşiv depoda kalır. Çoğu public depoya da girmez (.publicignore; zincir aşaması `ledger/` ve
 * `audit/` depoda açık ama sitede yok); yayında olmayan belgeye verilen [[DOC-ID]] atfı iki sitede de bağlantısız kod olarak
 * görünür.
 */
export const UNPUBLISHED = [
  "framework/**", // Tamga ARF sitesinde
  "_archive/**",
  "_internal/**",
  "ledger/**", // public depoda (ADR-0074 K6), sitede değil
  "background/**",
  "audit/**", // dış denetçi paketi: GitHub'da okunur (İngilizce, Mermaid GitHub'da çizilir), sitede değil
  "architecture/servers.md", // işletim içi
  "architecture/package-publishing.md",
  "architecture/index.md",
];
const unpublishedRe = UNPUBLISHED.map(
  (g) =>
    new RegExp(
      "^(en/|az/)?" +
        g
          .replace(/[.+^${}()|[\]\\]/g, "\\$&")
          .replace(/\*\*/g, "\u0000")
          .replace(/\*/g, "[^/]*")
          .replace(/\u0000/g, ".*") +
        "$",
    ),
);
/** `src`: docs/'a göre kaynak yolu (`Entry.src`). */
export const isPublished = (src: string) => !unpublishedRe.some((re) => re.test(src));

/** Tamga ARF sayfaları: document_id → yayın yolu (her iki dilde aynı; Türkçe `/tr/` önekli). */
export const ARF_PAGES: Record<string, string> = {
  "FW-ARF-0001": "architecture",
  "FW-TF-0001": "trust-framework",
  "FW-RB-0001": "rulebook",
  "FW-RB-0002": "rulebooks/education",
  "FW-RB-0003": "rulebooks/identity",
  "FW-RB-0004": "rulebooks/event-ticket",
  "FW-DEF-0001": "definitions",
  "FW-REF-0001": "references",
  "FW-READ-0001": "reading-path",
  "FW-ROLE-0001": "roles",
  "FW-ONB-0001": "onboarding",
  "FW-RB-0005": "rulebooks/contact",
  "FW-POL-0001": "policies/revocation",
  "FW-POL-0002": "policies/wallet-attestation",
  "FW-POL-0003": "policies/registration-certificate",
  "FW-RISK-0001": "risk-register",
};

/**
 * Sitede sayfası olan kök belgeler. INVARIANTS sitede /rules sayfasıdır; iç karar kütüğüne (DECISIONS) verilen atıf karar
 * kayıtları sayfasına (/adr/) gider. Diğer iç kök belgeler public depoda yoktur: atıfları bağlantısız kod olarak görünür.
 */
const ROOT_LINKS: Record<string, { title: string; path?: string; github?: string }> = {
  INVARIANTS: { title: "Binding rules · Bağlayıcı kurallar", path: "/rules" },
  DECISIONS: { title: "Decision records · Karar kayıtları", path: "/adr/" },
};

/** `src`: docs/'a göre kaynak yolu (`specifications/wallet.md`, `en/specifications/wallet.md`); `path`: sitedeki adres. */
export type Entry = { id: string; title: string; path: string; src: string; version?: string; status?: string };

export function walk(dir: string, out: string[] = [], skip: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name.startsWith(".") || name === "node_modules" || skip.includes(name)) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith(".md")) out.push(p);
  }
  return out;
}

export function frontMatter(file: string): Record<string, string> {
  const txt = readFileSync(file, "utf8");
  if (!txt.startsWith("---")) return {};
  const end = txt.indexOf("\n---", 3);
  if (end < 0) return {};
  const fm: Record<string, string> = {};
  for (const line of txt.slice(3, end).split(/\r?\n/)) {
    const m = /^([a-z_]+):\s*(.+)$/.exec(line);
    if (m) fm[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
  }
  return fm;
}

export function firstHeading(file: string, base: string): string {
  const txt = readFileSync(file, "utf8");
  const m = /^#\s+(.+)$/m.exec(txt.replace(/^---[\s\S]*?\n---/, ""));
  return m ? m[1].trim() : relative(base, file);
}

/** Kaynak yolu → site yolu (`index` klasör köküdür). */
export function toUrl(file: string, base: string): string {
  return ("/" + relative(base, file).split(sep).join("/").replace(/\.md$/, "")).replace(/\/index$/, "/");
}

/**
 * Bir dilin belge indeksi. Türkçe: docs/ (en/, az/ hariç), yollar `/tr/…`. İngilizce: docs/en/; Azerbaycanca: docs/az/
 * (yollar `/az/…`), yoksa İngilizce. Çevirisi olmayan belge Türkçe sayfasına düşer (atıf kopmaz).
 */
export function buildDocIndex(docsDir: string, lang: Lang = "tr"): Map<string, Entry> {
  const entries = new Map<string, Entry>();
  const add = (f: string, base: string, prefix: string, srcPrefix: string) => {
    const fm = frontMatter(f);
    const id = fm.document_id;
    if (!id || entries.has(id)) return;
    entries.set(id, {
      id,
      title: fm.title ?? firstHeading(f, base),
      path: prefix + toUrl(f, base),
      src: srcPrefix + relative(base, f).split(sep).join("/"),
      version: fm.version,
      status: fm.status,
    });
  };
  if (lang === "az") for (const f of walk(join(docsDir, "az"))) add(f, join(docsDir, "az"), "/az", "az/");
  if (lang !== "tr") for (const f of walk(join(docsDir, "en"))) add(f, join(docsDir, "en"), "", "en/");
  for (const f of walk(docsDir, [], TRANSLATION_DIRS)) add(f, docsDir, "/tr", "");
  for (const [id, r] of Object.entries(ROOT_LINKS))
    if (!entries.has(id))
      entries.set(id, {
        id,
        title: r.title,
        // /rules ve /adr/: az'da karar kayıtları çevrildi (/az/adr/), bağlayıcı kurallar yalnız en/tr üretilir
        path: r.path
          ? (lang === "tr" ? "/tr" : lang === "az" && r.path === "/adr/" ? "/az" : "") + r.path
          : `${GITHUB}/${r.github}`,
        src: r.github ?? "",
      });
  return entries;
}

export type Resolved = { href: string; title: string } | undefined;

/**
 * Sayfanın kaynak yoluna göre göreli yolu. VitePress `rewrites` sonrası `relativePath` yayın yoludur (`docs/en/adr/x.md` →
 * `adr/x.md`); dil `docsLangOf` ile kaynaktan anlaşılsın diye İngilizce kaynaklara `en/` öneki geri eklenir.
 */
export function sourceRel(env: unknown): string {
  // `path` de yayın yoludur; kaynak dosya `realPath`'tedir.
  const e = (env ?? {}) as { relativePath?: string; realPath?: string };
  const rel = e.relativePath ?? "";
  const src = (e.realPath ?? "").split(sep).join("/");
  return /\/docs\/en\//.test(src) && !rel.startsWith("en/") ? "en/" + rel : rel;
}

/** [[DOC-ID]] → bağlantı; [[DOC-ID]]/KOD → bağlantı + kod. `resolve` sayfanın göreli yolunu da alır (dil öneki için). */
export function docLinks(
  md: MarkdownIt,
  resolve: (id: string, relativePath: string) => Resolved,
  quiet: (relativePath: string) => boolean = () => false,
): void {
  const ID_RE = /\[\[([A-Z][A-Z0-9_-]+)(?:\|([^\]|]+))?\]\](\/[A-Za-z0-9.-]+)?/g; // [[ID]] · [[ID]]/KOD · [[ID|etiket]]
  // Sade görünüm (rehber ve kavram sayfaları): karar atıfları metni bölmesin diye küçük üst simge olur; yalnız karar atfı
  // taşıyan parantez kalkar ("… verilmez ([[ADR-0098]])." → "… verilmez⁰⁰⁹⁸."). Kaynak metin değişmez.
  const ADR_ONLY_PARENS = /\s*\(((?:\[\[ADR-\d{4}\]\](?:\/[A-Za-z0-9.-]+)?)(?:\s*(?:,|ve|and|və)\s*\[\[ADR-\d{4}\]\](?:\/[A-Za-z0-9.-]+)?)*)\)/g;
  md.core.ruler.after("inline", "tamga-doc-links", (state) => {
    const rel = sourceRel(state.env);
    for (const tok of state.tokens) {
      if (tok.type !== "inline" || !tok.children) continue;
      const q = quiet(rel);
      if (q) {
        // Kod biçiminde yazılmış karar atfı (`ADR-0038/SB1`) da üst simge olur; yalnız onu saran parantez kalkar.
        const kids = tok.children;
        for (let i = 0; i < kids.length; i++) {
          const m = kids[i].type === "code_inline" ? /^(ADR-\d{4})(\/[A-Za-z0-9.-]+)?$/.exec(kids[i].content) : null;
          const r = m ? resolve(m[1], rel) : undefined;
          if (!m || !r) continue;
          kids[i].type = "html_inline";
          kids[i].content = `<sup class="doc-note"><a href="${md.normalizeLink(r.href)}" title="${md.utils.escapeHtml(`${m[0]} — ${r.title}`)}">${m[1].slice(4)}</a></sup>`;
          const prev = kids[i - 1];
          const next = kids[i + 1];
          if (prev?.type === "text" && next?.type === "text" && /\($/.test(prev.content) && next.content.startsWith(")")) {
            prev.content = prev.content.replace(/\s?\($/, "");
            next.content = next.content.slice(1);
          } else if (next?.type === "text") {
            // Üst simgeden sonra gelen ", [[ADR-…]]": virgülü stil koyar (art arda iki üst simge).
            next.content = next.content.replace(/^,\s*(?=\[\[ADR-\d{4}\]\])/, "");
          }
        }
      }
      for (const child of tok.children) {
        if (child.type !== "text" || !ID_RE.test(child.content)) continue;
        ID_RE.lastIndex = 0;
        child.type = "html_inline";
        // Karışık parantez ("(§2, [[ADR-0042]])"): atıf virgülsüz üst simge olarak öncekine yapışır → "(§2⁰⁰⁴²)".
        const text = q
          ? child.content.replace(ADR_ONLY_PARENS, "$1").replace(/,\s*(\[\[ADR-\d{4}\]\](?:\/[A-Za-z0-9.-]+)?)(?=\s*[);,])/g, "$1")
          : child.content;
        child.content = md.utils.escapeHtml(text).replace(ID_RE, (_m, id: string, text: string | undefined, code: string | undefined) => {
          const r = resolve(id, rel);
          if (text) return r ? `<a href="${md.normalizeLink(r.href)}" title="${md.utils.escapeHtml(r.title)}">${text}</a>` : text;
          const label = code ? `${id}${code}` : id;
          if (q && r && id.startsWith("ADR-"))
            return `<sup class="doc-note"><a href="${md.normalizeLink(r.href)}" title="${md.utils.escapeHtml(`${label} — ${r.title}`)}">${id.slice(4)}</a></sup>`;
          return r
            ? `<a class="doc-id" href="${md.normalizeLink(r.href)}" title="${md.utils.escapeHtml(r.title)}">${label}</a>`
            : `<code>${label}</code>`;
        });
      }
    }
  });
}

/**
 * Türkçe sayfalarda (kaynağı `en/` olmayan) site içi mutlak bağlantılara `/tr` öneki: markdown bağlantıları ve ham HTML
 * (`href="/…"`). `/tr/`, `/az/`, dosya bağlantıları (`.json`, `.yaml`, `.pdf`) ve dış adresler dokunulmaz.
 * `prefixOf` sayfanın önekini verir (`/tr`, `/az` ya da önek yok: undefined); `/az` öneki yalnız hedefin Azerbaycancası
 * varsa eklenir (`has`), yoksa bağlantı İngilizce sayfada kalır.
 */
export function localeLinks(
  md: MarkdownIt,
  prefixOf: (relativePath: string) => "/tr" | "/az" | undefined,
  has: (prefix: string, href: string) => boolean = () => true,
): void {
  const skip = (href: string) =>
    !href.startsWith("/") || href.startsWith("//") || /^\/(tr|az)(\/|$)/.test(href) || /\.(json|ya?ml|pdf|svg|png|ico)$/.test(href);
  md.core.ruler.push("tamga-locale-links", (state) => {
    const rel = sourceRel(state.env);
    const prefix = prefixOf(rel);
    if (!prefix) return;
    const fix = (href: string) => (skip(href) || !has(prefix, href) ? href : prefix + href);
    const fixHtml = (html: string) => html.replace(/href="(\/[^"]*)"/g, (_m, h: string) => `href="${fix(h)}"`);
    for (const tok of state.tokens) {
      if (tok.type === "html_block") tok.content = fixHtml(tok.content);
      for (const child of tok.children ?? []) {
        if (child.type === "link_open") {
          const href = child.attrGet("href");
          if (href) child.attrSet("href", fix(href));
        } else if (child.type === "html_inline") child.content = fixHtml(child.content);
      }
    }
  });
}
