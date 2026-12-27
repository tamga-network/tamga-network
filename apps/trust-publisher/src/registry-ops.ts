/**
 * Operatör kayıt aracı — güven listesi kaynağını (`registry/tl-*.source.json`) elle düzenlemeden kurum (belge veren) ve
 * doğrulayıcı eklemek, şema yetkisi vermek/kaldırmak. Saf fonksiyonlar: kaynak nesnesini alır, yenisini döner ya da
 * eksiklerin TAMAMINI tek hatada bildirir (operatör başvuruyu bir kerede düzeltsin). Yazma ve imza `cli.ts`'te.
 *
 * Başvuru dosyası (JSON) kayıt alanlarını taşır; araç durum, tarihçe, geçerlilik ve şema yetkisi alanlarını üretir.
 * Kayıt verisi ADR-0024 (RPR1–RPR3) ile denetlenir; eksik zorunlu alan varsa kayıt yapılmaz.
 */
import { issuerGaps, issuerEntitlements, rpGaps } from "./registration.js";
import { semanticIdentifier } from "./wrprc.js";
import { contactProblems, intermediaryUseProblems, normalizeDnsName } from "./source-checks.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Rec = Record<string, any>;

/** SPEC-BC-0001 kapalı kümeler (packages/trust Issuer şeması ile aynı). */
export const CATEGORIES = ["GOVERNMENT", "IDENTITY", "EDUCATION", "HEALTH", "FINANCE", "LOGISTICS", "OTHER", "EVENTS"];
export const CLASSES = ["PUB", "QUALIFIED", "EAA"];
export const ASSURANCES = ["I1", "I2", "I3"];

export interface RegistryEnv {
  now: Date;
  /** Sertifika adı `ops/pki`'de (ya da pilotta sertifika deposunda) var mı */
  certExists: (ref: string) => boolean;
  /** Şema kataloğundaki vct'ler */
  knownVcts: Set<string>;
  /**
   * Sertifikanın konu alanındaki kurum kimlik numarası (organizationIdentifier, 2.5.4.97; ASN.1 ad yapısından); yoksa null.
   * Verilirse başvurudaki `identifiers` ile karşılaştırılır (2026-11-04 güvenlik turu O1; ADR-0026 K3, ADR-0050).
   */
  certOrgId?: (ref: string) => string | null;
  /** Gerçek ağ: sertifikada kurum kimlik numarası yoksa kayıt yapılmaz (ADR-0050 CP1). */
  requireCertOrgId?: boolean;
}

/** Sertifikadaki organizationIdentifier ile başvurudaki `identifiers`'tan hesaplanan değer (EN 319 412-1) aynı mı. */
function certOrgIdProblems(ref: string, identifiers: Rec[] | undefined, env: RegistryEnv): string[] {
  if (!env.certOrgId) return [];
  const got = env.certOrgId(ref);
  const want = semanticIdentifier(identifiers);
  if (got === null)
    return env.requireCertOrgId
      ? [`${ref}: sertifikada kurum kimlik numarası (organizationIdentifier) yok (ADR-0050; pki-issue --org-id)`]
      : [];
  if (want === null) return []; // identifiers eksikliği kayıt verisi denetiminde ayrıca bildirilir
  return got === want
    ? []
    : [
        `${ref}: sertifikadaki kurum kimlik numarası (${got}) başvurudaki identifiers ile aynı değil (${want}; ADR-0026 K3)`,
      ];
}

export class RegistryError extends Error {
  constructor(readonly problems: string[]) {
    super("kayıt yapılamadı:\n  - " + problems.join("\n  - "));
    this.name = "RegistryError";
  }
}

const SLUG = /^[a-z0-9-]{3,32}$/;
/** ADR-0075: proje yönetimi onay kaydının kısa kimliği (ör. onay kaydı kodu; zincirde Governance öneri kimliği). */
const APPROVAL_REF = /^[A-Za-z0-9._:-]{3,80}$/;
const iso = (d: Date) => d.toISOString();
const plusYears = (d: Date, n: number) => {
  const x = new Date(d);
  x.setUTCFullYear(x.getUTCFullYear() + n);
  return x;
};
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/**
 * Belge veren başvurusu. Zorunlu: slug, legal_name, category, class, assurance, cert, vcts[] + ADR-0024 kayıt verisi.
 * İsteğe bağlı: parent_ca (varsayılan ilk kök), status_cert, issuer_url (varsayılan barındırılan adres), valid_years (2),
 * assurance_basis, authentic_source, revocation_policy_uri (ADR-0047 K2: ek iptal koşulları sayfası).
 */
/** Doldurulmamış yer tutucu (`[DOLDURULACAK]`) taşıyan başvuru kayda girmez (ör. registry/pending/). */
const placeholderProblems = (app: Rec) =>
  JSON.stringify(app).includes("[DOLDURULACAK]") ? ["doldurulmamış alan var ([DOLDURULACAK])"] : [];

export function addIssuer(src: Rec, app: Rec, env: RegistryEnv): Rec {
  const p: string[] = [...placeholderProblems(app)];
  const issuers = (src.issuers ?? []) as Rec[];
  const roots = (src.root_cas ?? []) as Rec[];
  if (!SLUG.test(String(app.slug ?? ""))) p.push("slug: 3–32 küçük harf, rakam ya da tire");
  else if (issuers.some((i) => i.slug === app.slug)) p.push(`slug zaten kayıtlı: ${app.slug}`);
  if (!app.legal_name) p.push("legal_name");
  if (!CATEGORIES.includes(app.category)) p.push(`category: ${CATEGORIES.join(" | ")}`);
  if (!CLASSES.includes(app.class)) p.push(`class: ${CLASSES.join(" | ")}`);
  if (!ASSURANCES.includes(app.assurance)) p.push(`assurance: ${ASSURANCES.join(" | ")}`);
  if (app.class === "QUALIFIED" && app.assurance !== "I3") p.push("QUALIFIED sınıfı I3 güvence gerektirir");
  if (!app.cert) p.push("cert (sertifika adı)");
  else if (!env.certExists(app.cert)) p.push(`sertifika bulunamadı: ${app.cert}`);
  else if (issuers.some((i) => i.cert === app.cert)) p.push(`sertifika başka bir kurumda kullanılıyor: ${app.cert}`);
  else p.push(...certOrgIdProblems(app.cert, app.identifiers, env));
  if (app.status_cert && !env.certExists(app.status_cert))
    p.push(`iptal listesi sertifikası bulunamadı: ${app.status_cert}`);
  else if (app.status_cert) p.push(...certOrgIdProblems(app.status_cert, app.identifiers, env));
  const parent = app.parent_ca ?? roots[0]?.cert;
  if (!roots.some((r) => r.cert === parent)) p.push(`parent_ca kök listede yok: ${parent}`);
  const vcts = (app.vcts ?? []) as string[];
  if (!Array.isArray(vcts) || !vcts.length) p.push("vcts: en az bir belge türü");
  for (const v of vcts) if (!env.knownVcts.has(v)) p.push(`şema katalogda yok: ${v}`);
  for (const g of issuerGaps(app)) p.push(`kayıt verisi eksik (ADR-0024): ${g}`);
  p.push(...contactProblems("başvuru", app.contact));
  // ADR-0047 K2: kurumun ek iptal koşulları sayfası (isteğe bağlı) — yalnız https
  if (app.revocation_policy_uri !== undefined && !/^https:\/\/[^\s]+$/.test(String(app.revocation_policy_uri)))
    p.push("revocation_policy_uri: https adresi olmalı");
  if (p.length) throw new RegistryError(p);

  const now = iso(env.now);
  const { vcts: _v, valid_years, parent_ca: _p, ...fields } = app as Rec & { valid_years?: number };
  const slug = app.slug as string;
  const rec: Rec = {
    cert: app.cert,
    ...(app.status_cert ? { status_cert: app.status_cert } : {}),
    parent_ca: parent,
    ...fields,
    issuer_url: app.issuer_url ?? `https://issuer.tamga.network/${slug}`,
    status_list_base: app.status_list_base ?? "https://status.tamga.network/",
    status: "ACTIVE",
    valid_from: now,
    valid_until: iso(plusYears(env.now, Number(valid_years ?? 2))),
    successor_id: null,
    status_history: [{ status: "ACTIVE", since: now, reason: "initial-registration" }],
    entitlements: app.entitlements ?? issuerEntitlements(app.class),
    schema_authorizations: vcts.map((vct) => ({ vct, allowed: true, valid_from: now, valid_until: null })),
  };
  const out = clone(src);
  out.issuers = [...issuers, rec];
  return out;
}

/**
 * Doğrulayıcı başvurusu. Zorunlu: dns_name (erişim sertifikasının SAN'ındaki alan adı; ADR-0034), legal_name, access_cert, scopes[] (scope_id, purpose, vct, claims,
 * privacy_policy_uri) + ADR-0024 kayıt verisi. Kapsam süresi varsayılan 1 yıl.
 *
 * ADR-0075: alan adı (`dns_name`) kimliktir ve durumu ne olursa olsun ikinci kez kaydedilmez — sahiplik değişimi ve iptal
 * sonrası yeniden kayıt yalnız proje yönetimi onaylı açık işlemle (zincirde Governance önerisi, 2/3). Bu kayıt defterinde açık
 * işlem `approval` ile yapılan **yeniden kayıttır**: yalnız `REVOKED` doğrulayıcı için; kayıt silinmez, yeni dönem aynı kayda
 * eklenir (`status_history` → `ACTIVE`, gerekçede onay kaydı), eski kullanımlar ve kapı grupları kapanmış hâlde tarih için kalır,
 * yeni dönem onları devralmaz (yeni `scope_id` gerekir).
 */
export function addRelyingParty(src: Rec, app: Rec, env: RegistryEnv, opts: { approval?: string } = {}): Rec {
  const p: string[] = [...placeholderProblems(app)];
  const rps = (src.relying_parties ?? []) as Rec[];
  // ADR-0075 RO5: ad karşılaştırması harf büyüklüğü ve sondaki nokta sayılmadan (elle düzenlenmiş kaynakta `Shop.Example.` de aynı ad)
  const prev = rps.find((r) => normalizeDnsName(r.dns_name) === normalizeDnsName(app.dns_name));
  const reRegister = prev !== undefined && prev.status === "REVOKED" && opts.approval !== undefined;
  if (app.client_id !== undefined)
    p.push("client_id başvuruda verilmez: yayıncı erişim sertifikasından x509_hash olarak hesaplar (ADR-0034)");
  if (opts.approval !== undefined && !APPROVAL_REF.test(opts.approval))
    p.push("approval: onay kaydının kısa kimliği (3–80 karakter: harf, rakam, . _ : -)");
  if (!/^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/.test(String(app.dns_name ?? "")))
    p.push("dns_name: alan adı (ör. shop.example.com)");
  else if (prev?.status === "REVOKED" && !reRegister)
    p.push(
      `dns_name iptal edilmiş (REVOKED): ${app.dns_name} — yeniden kayıt yalnız proje yönetimi onaylı açık işlemle ` +
        "(--approval <onay kaydı>; ADR-0075)",
    );
  else if (prev && !reRegister)
    p.push(
      `dns_name zaten kayıtlı: ${app.dns_name} — sahiplik değişimi yalnız proje yönetimi onayıyla (ADR-0075), yeni kayıtla değil`,
    );
  else if (!prev && opts.approval !== undefined)
    p.push("approval yalnız iptal edilmiş (REVOKED) doğrulayıcının yeniden kaydında (ADR-0075)");
  if (!app.legal_name) p.push("legal_name");
  if (!app.access_cert) p.push("access_cert (erişim sertifikası adı)");
  else if (!env.certExists(app.access_cert)) p.push(`sertifika bulunamadı: ${app.access_cert}`);
  else if (rps.some((r) => r.access_cert === app.access_cert && !(reRegister && r === prev)))
    p.push(`sertifika başka bir doğrulayıcıda kullanılıyor: ${app.access_cert}`);
  // Başvurudaki kimlik numarası başvuranın KENDİ erişim sertifikasına bağlanır (ADR-0026 K3: erişim sertifikası kurum numarasını
  // taşır). Aracı kullanan doğrulayıcıda da denetlenir: kayıt sertifikası aracının sertifikasıyla bağlansa da `sub` ve ad
  // başvurudan gelir; bağsız bırakılırsa başka bir kurumun kimliği iddia edilebilirdi.
  else p.push(...certOrgIdProblems(app.access_cert, app.identifiers, env));
  // ADR-0017 K7: adı verilen aracı kayıtlı ve etkin bir doğrulayıcı olmalı (karşılıklı ilişki yayında, wrprc.ts, ayrıca aranır)
  for (const d of (app.uses_intermediaries as unknown[] | undefined) ?? []) {
    const via = rps.find((r) => normalizeDnsName(r.dns_name) === normalizeDnsName(d));
    if (!via || via.status !== "ACTIVE")
      p.push(`uses_intermediaries: ${String(d)} kayıtlı ve etkin bir doğrulayıcı değil (ADR-0017 K7)`);
  }
  p.push(...webLinkProblems(app));
  const scopes = (app.scopes ?? []) as Rec[];
  if (!scopes.length) p.push("scopes: en az bir kullanım");
  p.push(...scopeProblems(scopes, env));
  // ADR-0110 K6: kullanımın aracısı kökteki listede; kökteki her aracı en az bir kullanımda (başvurunun kendi kullanımlarında)
  p.push(...intermediaryUseProblems([{ ...app, scopes: Array.isArray(app.scopes) ? app.scopes : [] }], env.now));
  p.push(...intermediaryRelationProblems(rps, app.dns_name, scopes));
  for (const g of rpGaps(app)) p.push(`kayıt verisi eksik (ADR-0024): ${g}`);
  p.push(...contactProblems("başvuru", app.contact));
  if (reRegister) {
    const old = new Set(((prev.scopes ?? []) as Rec[]).map((s) => s.scope_id));
    for (const s of scopes)
      if (old.has(s.scope_id))
        p.push(`scope_id önceki dönemde kullanıldı: ${s.scope_id} — yeni dönem yeni kimlik ister`);
  }
  if (p.length) throw new RegistryError(p);

  const now = iso(env.now);
  const out = clone(src);
  if (reRegister) {
    const i = rps.indexOf(prev);
    const old = out.relying_parties[i] as Rec;
    for (const u of [...((old.scopes ?? []) as Rec[]), ...((old.terminal_groups ?? []) as Rec[])]) endUse(u, env.now);
    out.relying_parties[i] = {
      ...app,
      status: "ACTIVE",
      registered_at: now,
      status_history: [
        ...(old.status_history as Rec[]),
        { status: "ACTIVE", since: now, reason: `re-registration (approval ${opts.approval})` },
      ],
      scopes: [...(old.scopes as Rec[]), ...scopes.map((s) => withScopeDates(s, env.now))],
      ...(old.terminal_groups ? { terminal_groups: old.terminal_groups } : {}),
    };
    return out;
  }
  const rec: Rec = {
    ...app,
    status: "ACTIVE",
    registered_at: now,
    status_history: [{ status: "ACTIVE", since: now, reason: "initial-registration" }],
    scopes: scopes.map((s) => withScopeDates(s, env.now)),
  };
  out.relying_parties = [...rps, rec];
  return out;
}

/**
 * ADR-0110 K6/5: kullanımda adı geçen aracı kayıtlı ve etkin bir doğrulayıcıdır ve ilişkiyi kendi kaydında karşılıklı yazmıştır
 * (`served_relying_parties`, ADR-0017 K7). Yalnız eklenen kullanımlara bakılır; yayın aynı koşulu kullanım başına yeniden arar
 * (`wrprc.ts` — aracı sonradan askıya alınırsa yalnız o kullanımın sertifikası üretilmez).
 */
function intermediaryRelationProblems(rps: Rec[], dnsName: unknown, scopes: Rec[]): string[] {
  const out: string[] = [];
  const self = typeof dnsName === "string" ? normalizeDnsName(dnsName) : "";
  for (const name of new Set(scopes.map((s) => s?.via_intermediary).filter((v) => typeof v === "string") as string[])) {
    const via = rps.find((r) => normalizeDnsName(r.dns_name) === normalizeDnsName(name));
    if (!via || via.status !== "ACTIVE")
      out.push(`via_intermediary: ${name} kayıtlı ve etkin bir doğrulayıcı değil (ADR-0110 K6, ADR-0017 K7)`);
    else if (
      !((via.served_relying_parties as unknown[] | undefined) ?? []).some(
        (d) => typeof d === "string" && normalizeDnsName(d) === self,
      )
    )
      out.push(
        `via_intermediary: ${name} bu doğrulayıcıyı served_relying_parties listesinde yazmıyor — ilişki karşılıklı olmalı (ADR-0110 K6, ADR-0017 K7)`,
      );
  }
  return out;
}

/** Kayıtlı doğrulayıcıya yeni kullanım (kapsam) ekler. */
export function addScope(src: Rec, dnsName: string, scope: Rec, env: RegistryEnv): Rec {
  const out = clone(src);
  const rp = ((out.relying_parties ?? []) as Rec[]).find((r) => r.dns_name === dnsName);
  if (!rp) throw new RegistryError([`doğrulayıcı yok: ${dnsName}`]);
  const p = scopeProblems([scope], env);
  if ((rp.scopes as Rec[]).some((s) => s.scope_id === scope.scope_id)) p.push(`scope_id zaten var: ${scope.scope_id}`);
  // ADR-0110 K6: yeni kullanımın aracısı doğrulayıcının kökteki listesinde olmalı (alan yoksa kullanım aracısızdır)
  p.push(...intermediaryUseProblems([{ ...rp, scopes: [...(rp.scopes as Rec[]), scope] }], env.now));
  p.push(...intermediaryRelationProblems((out.relying_parties ?? []) as Rec[], dnsName, [scope]));
  if (p.length) throw new RegistryError(p);
  rp.scopes.push(withScopeDates(scope, env.now));
  return out;
}

/** Şema yetkisi verir ya da kaldırır (kayıt silinmez; `allowed: false` + bitiş tarihi — geçmiş belgeler C2'de doğru kalır). */
export function setAuthorization(src: Rec, slug: string, vct: string, allowed: boolean, env: RegistryEnv): Rec {
  const out = clone(src);
  const i = ((out.issuers ?? []) as Rec[]).find((x) => x.slug === slug);
  if (!i) throw new RegistryError([`kurum yok: ${slug}`]);
  if (!env.knownVcts.has(vct)) throw new RegistryError([`şema katalogda yok: ${vct}`]);
  const now = iso(env.now);
  const list = i.schema_authorizations as Rec[];
  const cur = list.find((a) => a.vct === vct && a.allowed && !a.valid_until);
  if (allowed) {
    if (cur) throw new RegistryError([`${slug} zaten yetkili: ${vct}`]);
    list.push({ vct, allowed: true, valid_from: now, valid_until: null });
  } else {
    if (!cur) throw new RegistryError([`${slug} bu türe yetkili değil: ${vct}`]);
    cur.valid_until = now;
  }
  return out;
}

/** Operatör özeti: kurumlar ve doğrulayıcılar, durum ve eksik kayıt verisi. */
export function summarize(src: Rec): string[] {
  const lines: string[] = [];
  for (const i of (src.issuers ?? []) as Rec[]) {
    const vcts = (i.schema_authorizations as Rec[]).filter((a) => a.allowed && !a.valid_until).map((a) => a.vct);
    const gaps = issuerGaps(i);
    lines.push(
      `kurum        ${i.slug.padEnd(14)} ${String(i.status).padEnd(9)} ${i.category}/${i.class}/${i.assurance}  ${vcts.length} tür` +
        (gaps.length ? `  eksik: ${gaps.join(", ")}` : ""),
    );
  }
  for (const r of (src.relying_parties ?? []) as Rec[]) {
    const gaps = rpGaps(r);
    lines.push(
      `doğrulayıcı  ${String(r.dns_name).padEnd(40)} ${String(r.status).padEnd(9)} ${(r.scopes as Rec[]).length} kullanım` +
        (gaps.length ? `  eksik: ${gaps.join(", ")}` : ""),
    );
  }
  return lines;
}

function scopeProblems(scopes: Rec[], env: RegistryEnv): string[] {
  const p: string[] = [];
  const ids = new Set<string>();
  for (const s of scopes) {
    const id = String(s.scope_id ?? "");
    if (!/^[a-z0-9-]{3,64}$/.test(id)) p.push(`scope_id: küçük harf/rakam/tire (${id || "boş"})`);
    else if (ids.has(id)) p.push(`scope_id yinelenmiş: ${id}`);
    ids.add(id);
    if (!s.purpose) p.push(`scopes[${id}].purpose`);
    if (!env.knownVcts.has(s.vct)) p.push(`scopes[${id}].vct katalogda yok: ${s.vct}`);
    if (!Array.isArray(s.claims)) p.push(`scopes[${id}].claims (dizi; boş dizi = yalnız sahiplik)`);
    if (!s.privacy_policy_uri) p.push(`scopes[${id}].privacy_policy_uri`);
    else if (!HTTPS_URI.test(String(s.privacy_policy_uri)))
      p.push(`scopes[${id}].privacy_policy_uri https adresi olmalı (cüzdan başka şemayı açmaz)`);
  }
  return p;
}

function withScopeDates(s: Rec, now: Date): Rec {
  const { valid_years, ...rest } = s as Rec & { valid_years?: number };
  return {
    ...rest,
    valid_from: s.valid_from ?? iso(now),
    valid_until: s.valid_until ?? iso(plusYears(now, Number(valid_years ?? 1))),
  };
}

/** Cüzdanın onay ekranında açtığı bağlantı: yalnız https şeması (başka şema — uygulama bağlantısı, http — açılmaz). */
const HTTPS_URI = /^https:\/\/[^\s/?#]+([/?#]\S*)?$/;

/** Veri koruma kurumu bağlantıları (`supervisory_authority.form_uri` / `info_uri`) https olmalı. */
function webLinkProblems(app: Rec): string[] {
  const sa = app.supervisory_authority as Rec | undefined;
  const out: string[] = [];
  for (const k of ["form_uri", "info_uri"])
    if (sa?.[k] !== undefined && !HTTPS_URI.test(String(sa[k])))
      out.push(`supervisory_authority.${k} https adresi olmalı (cüzdan başka şemayı açmaz)`);
  return out;
}

export const STATUSES = ["ACTIVE", "SUSPENDED", "REVOKED", "RETIRED"];

/**
 * Durum geçişleri zincirdeki kayıtlarla aynı kuralda (beta ↔ zincir eşdeğerliği; IssuerRegistry / RelyingPartyRegistry):
 *  - `REVOKED` son durumdur: geri çekilmiş kayıt yeniden etkinleşmez, askıya alınmaz, emekliye ayrılmaz (zincirde
 *    `AlreadyRevoked`). Yerine yeni kayıt (gerekirse halef, `successor_id`) açılır. Tek istisna kurumda: sonradan anlaşılan
 *    anahtar ele geçirilmesi için `REVOKED` + `--invalidates-from` (belgeleri geçersiz kılan tarih) eklenebilir.
 *  - `RETIRED` (gönüllü çıkış) da geri dönmez; yalnız `REVOKED`'a geçebilir. Geri dönen kurum yeni kayıtla katılır.
 *  - `ACTIVE`'e yalnız `SUSPENDED`'dan dönülür (zincirde `reinstateIssuer`); `SUSPENDED` yalnız `ACTIVE`'ten (F-18).
 */
export function transitionProblems(id: string, from: string, to: string, opts: { escalate: boolean }): string[] {
  if (from === "REVOKED")
    return to === "REVOKED" && opts.escalate
      ? []
      : [`${id} geri çekilmiş (REVOKED): kayıt yeniden etkinleşmez ve durumu değişmez — yeni kayıt açın`];
  if (from === "RETIRED" && to !== "REVOKED")
    return [`${id} çıkmış (RETIRED): yalnız REVOKED'a geçebilir — geri dönüş yeni kayıtla`];
  if (to === "SUSPENDED" && from !== "ACTIVE") return [`${id}: yalnız ACTIVE kayıt askıya alınır (şu an ${from})`];
  if (to === "ACTIVE" && from !== "SUSPENDED") return [`${id}: ACTIVE'e yalnız SUSPENDED'dan dönülür (şu an ${from})`];
  return [];
}

/**
 * Kurum durumunu değiştirir (SPEC-TRUST-0001 TL2: kayıt silinmez, değişiklik `status_history`'ye eklenir). `invalidatesFrom`
 * yalnız REVOKED ile: sert iptal (ele geçirilme ya da hiç geçerli olmaması gereken kayıt). ADR-0099 VT1: doğrulayıcı bu kaydın
 * BÜTÜN belgelerini verilme anına bakılmadan reddeder; tarih yalnız kayıt bilgisidir, meşru belgeler yeni kayıtla yeniden verilir.
 * REVOKED/RETIRED'da açık şema yetkileri de kapanır (bitiş tarihi).
 */
export function setIssuerStatus(
  src: Rec,
  slug: string,
  status: string,
  opts: { reason?: string; invalidatesFrom?: string },
  env: Pick<RegistryEnv, "now">,
): Rec {
  const out = clone(src);
  const i = ((out.issuers ?? []) as Rec[]).find((x) => x.slug === slug);
  const p: string[] = [];
  if (!i) p.push(`kurum yok: ${slug}`);
  if (!STATUSES.includes(status)) p.push(`durum: ${STATUSES.join(" | ")}`);
  if (opts.invalidatesFrom !== undefined) {
    if (status !== "REVOKED") p.push("invalidates_from yalnız REVOKED ile");
    if (!Number.isFinite(Date.parse(opts.invalidatesFrom)))
      p.push(`invalidates_from tarih değil: ${opts.invalidatesFrom}`);
  }
  if (i && i.status === status && opts.invalidatesFrom === undefined) p.push(`${slug} zaten ${status}`);
  else if (i) p.push(...transitionProblems(slug, i.status, status, { escalate: opts.invalidatesFrom !== undefined }));
  if (p.length) throw new RegistryError(p);
  const now = iso(env.now);
  i!.status = status;
  i!.status_history.push({
    status,
    since: now,
    reason: opts.reason ?? "operator",
    ...(opts.invalidatesFrom !== undefined ? { invalidates_from: opts.invalidatesFrom } : {}),
  });
  if (status === "REVOKED" || status === "RETIRED")
    for (const a of i!.schema_authorizations as Rec[]) if (a.allowed && !a.valid_until) a.valid_until = now;
  return out;
}

/** Doğrulayıcı durumunu değiştirir (TL2: kayıt silinmez; `status_history`'ye eklenir). REVOKED/RETIRED'da açık kullanımlar kapanır. */
export function setRpStatus(
  src: Rec,
  dnsName: string,
  status: string,
  opts: { reason?: string },
  env: Pick<RegistryEnv, "now">,
): Rec {
  const out = clone(src);
  const rp = ((out.relying_parties ?? []) as Rec[]).find((r) => r.dns_name === dnsName);
  const p: string[] = [];
  if (!rp) p.push(`doğrulayıcı yok: ${dnsName}`);
  if (!STATUSES.includes(status)) p.push(`durum: ${STATUSES.join(" | ")}`);
  if (rp && rp.status === status) p.push(`${dnsName} zaten ${status}`);
  else if (rp) p.push(...transitionProblems(dnsName, rp.status, status, { escalate: false }));
  if (p.length) throw new RegistryError(p);
  const now = iso(env.now);
  rp!.status = status;
  rp!.status_history.push({ status, since: now, reason: opts.reason ?? "operator" });
  if (status === "REVOKED" || status === "RETIRED") for (const u of rp!.scopes as Rec[]) endUse(u, env.now);
  return out;
}

/**
 * ADR-0075 RO1/RO5 — ülkeler arası DEVİR, eski ülke listesi tarafı: kimliğin sahibi başka devlete geçtiğinde (proje yönetimi onaylı
 * açık işlem; zincirde Governance devir önerisi, 2/3) bu listedeki kayıt silinmez, `REVOKED` olur; gerekçe devir kaydıdır
 * (`reassignment to <CC> (approval <onay>)`). Kullanımlar ve kapı grupları kapanır (yeni dönem devralmaz, RO3). Böylece aynı
 * `dns_name` eski listede REVOKED, yeni listede ACTIVE görünür ve yükleyici yeni kaydı alır (belirsiz saymaz). Yeni ülkenin listesi
 * kaydı kendi kayıt aracıyla ekler.
 */
export function reassignRelyingPartyOut(
  src: Rec,
  dnsName: string,
  opts: { toState: string; approval: string },
  env: Pick<RegistryEnv, "now">,
): Rec {
  const out = clone(src);
  const rp = ((out.relying_parties ?? []) as Rec[]).find((r) => r.dns_name === dnsName);
  const p: string[] = [];
  if (!rp) p.push(`doğrulayıcı yok: ${dnsName}`);
  else if (rp.status === "REVOKED" || rp.status === "RETIRED")
    p.push(`${dnsName} ${rp.status}: devir yalnız iptal edilmemiş kayıtta (ADR-0075 RO1)`);
  if (!/^[A-Z]{2}$/.test(opts.toState)) p.push("devir: yeni devlet kodu iki büyük harf (ör. KZ)");
  else if (opts.toState === src.state_code) p.push(`devir: yeni devlet bu listenin devleti (${opts.toState})`);
  if (!APPROVAL_REF.test(opts.approval ?? ""))
    p.push("approval: onay kaydının kısa kimliği (3–80 karakter: harf, rakam, . _ : -; ADR-0075 RO5)");
  if (p.length) throw new RegistryError(p);
  rp!.status = "REVOKED";
  rp!.status_history.push({
    status: "REVOKED",
    since: iso(env.now),
    reason: `reassignment to ${opts.toState} (approval ${opts.approval})`,
    reassigned_to: opts.toState,
  });
  for (const u of [...((rp!.scopes ?? []) as Rec[]), ...((rp!.terminal_groups ?? []) as Rec[])]) endUse(u, env.now);
  return out;
}

/**
 * Doğrulayıcının bir kullanımını (`scopes[].scope_id`) ya da kapı grubunu (`terminal_groups[].group_id`) sona erdirir: kayıt
 * kalır, bitiş tarihi (`valid_until`) şimdi olur (TL2; kayıt sertifikası artık üretilmez, AP6 kullanımı kabul etmez).
 * Biten kullanım bir aracının son geçerli kullanımıysa aracı ilişkisi iki kayıttan da kalkar (ADR-0110 K6/4: kullanılmayan beyan
 * kalmaz). Süresi kendiliğinden bitmiş kullanımda komut yalnız bu kalan beyanı temizler; bitiş tarihi değişmez.
 */
export function endRpUse(src: Rec, dnsName: string, id: string, env: Pick<RegistryEnv, "now">): Rec {
  const out = clone(src);
  const rp = ((out.relying_parties ?? []) as Rec[]).find((r) => r.dns_name === dnsName);
  if (!rp) throw new RegistryError([`doğrulayıcı yok: ${dnsName}`]);
  const u = [...((rp.scopes ?? []) as Rec[]), ...((rp.terminal_groups ?? []) as Rec[])].find(
    (x) => x.scope_id === id || x.group_id === id,
  );
  if (!u) throw new RegistryError([`${dnsName}: kullanım ya da kapı grubu yok: ${id}`]);
  const closed = endUse(u, env.now);
  const dropped = dropUnusedIntermediary(out, rp, u.via_intermediary, env.now);
  if (!closed && !dropped) throw new RegistryError([`${dnsName}: ${id} zaten sona ermiş`]);
  return out;
}

/** Aracının bu doğrulayıcıda geçerli kullanımı kalmadıysa ilişkiyi iki kayıttan siler (`uses_intermediaries` ↔ `served_relying_parties`). */
function dropUnusedIntermediary(src: Rec, rp: Rec, via: unknown, now: Date): boolean {
  if (typeof via !== "string" || !((rp.uses_intermediaries ?? []) as unknown[]).includes(via)) return false;
  const open = (s: Rec) => !s.valid_until || Date.parse(s.valid_until) > now.getTime();
  if (((rp.scopes ?? []) as Rec[]).some((s) => s.via_intermediary === via && open(s))) return false;
  const remove = (r: Rec, field: string, value: unknown) => {
    if (!Array.isArray(r[field])) return;
    r[field] = (r[field] as unknown[]).filter((x) => x !== value);
    if (!r[field].length) delete r[field];
  };
  remove(rp, "uses_intermediaries", via);
  const hub = ((src.relying_parties ?? []) as Rec[]).find((r) => r.dns_name === via);
  if (hub) remove(hub, "served_relying_parties", rp.dns_name);
  return true;
}

function endUse(u: Rec, now: Date): boolean {
  if (u.valid_until && Date.parse(u.valid_until) <= now.getTime()) return false;
  u.valid_until = iso(now);
  return true;
}
