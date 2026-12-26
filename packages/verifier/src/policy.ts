/**
 * Politika — SPEC-API-0001 §4.4: tek kaynak; hem DCQL sorgusunu (SPEC-PROTO-0002 §4) hem E1–E3 adımlarını besler.
 * AP6: politikadaki required_claims RP'nin kayıtlı scope'unu aşamaz — politika yüklenirken reddedilir.
 */
import type { RelyingParty, ZkCircuit } from "@tamga-network/trust";
import { pidSdJwtName } from "@tamga-network/core/pid";
import { millisOrNow, type EpochMillis } from "@tamga-network/core/time";
import { ALL as SCHEMA_DEFS } from "@tamga-network/schemas";
import { constraintProblems, isRangeConstraint, validRangeConstraint } from "./policy-check.js";
import { scopeOnPath } from "./scope-path.js";

export type Assurance = "I1" | "I2" | "I3";
export interface PolicyCredential {
  id: string;
  vct_values: string[];
  required_claims: string[];
  constraints?: Record<string, unknown | { min?: number; max?: number }>;
  /**
   * D-CRED-5: istenen temsil. Varsayılan `dc+sd-jwt`; `mso_mdoc` için docType = vct_values[0], namespace zorunlu.
   * `mso_mdoc_zk` (ADR-0032): sıfır bilgi ispatı — yalnız eşitlik kısıtlı öğeler (ör. age_over_18 = true); devreler imzalı
   * listeden (`dcqlFromPolicy(p, { zkCircuits })`). Cüzdan ZK yapamıyorsa doğrulayıcı klasik `mso_mdoc` politikasına döner (ZK5).
   */
  format?: "dc+sd-jwt" | "mso_mdoc" | "mso_mdoc_zk";
  namespace?: string;
  /**
   * OpenID4VP 1.0 §6.1.1 / HAIP §5: veri azaltma: cüzdan yalnız bu otoritelerce onaylanmış issuer'ların belgelerini önerir
   * (tip `aki` = issuer sertifikasının AKI'si, base64url; `akiValuesFromCaCerts` ile). Doğrulayıcı güveni yine kendisi denetler.
   */
  trusted_authorities?: Array<{ type: "aki" | "etsi_tl" | "openid_federation"; values: string[] }>;
  /**
   * ADR-0032 ZK4: ZK sunumunda iptal listesi indeksi gelmez → iptal denetlenemez. Kısa ömür işaretini taşıyan ZK sunumu
   * (ispatın bağladığı tür ZK kopyası — `isShortLivedType`, ADR-0044 K5) bu bayrak olmadan kabul edilir (`NOT_APPLICABLE`,
   * gerekçe kısa ömür). Bayrak yalnız İŞARETSİZ ZK sunumu içindir: `true` iptali denetlenemeyen sunumu bilerek kabul eder,
   * `false` ya da verilmezse DOĞRULANAMADI (D1; ADR-0044 ZC4).
   */
  accept_unrevocable_zk?: boolean;
}
export interface Policy {
  policy_id: string;
  purpose: Record<string, string>;
  credentials: PolicyCredential[];
  trust: {
    min_issuer_assurance: Assurance;
    allowed_categories: string[];
    require_recognition: boolean;
    state_code: string;
  };
  freshness: {
    max_status_token_age_sec: number;
    max_trust_age_sec: number;
    /** D5 saat karşılaştırmalarında issuer / yayıncı / doğrulayıcı saatleri arası tolerans (varsayılan 120 sn). */
    max_clock_skew_sec?: number;
    /**
     * D5 çapa gecikme penceresi (sn; varsayılan 3600 — `DEFAULT_MAX_ANCHOR_LAG_SEC`). İptal listesi önce yayımlanır, çapası sonra
     * yazılır (SPEC-CRED-0003 §5.2): çapayla uyuşmayan ama çapadan YENİ belirteç en çok bu kadar (+ saat toleransı) yeni olabilir;
     * çapa günlüğünde hiç olmayan liste yalnız bu kadar yeni verilmiş belgede kabul edilir. Aşılırsa DOĞRULANAMADI (`STATUS_STALE`).
     * Çapa günlüğünü yerelden ve sık okuyan doğrulayıcı daraltır (Tamga Verify 600 sn).
     */
    max_anchor_lag_sec?: number;
  };
  /** ADR-0012 B: kabulde geçiş kartı (pass_grant) verilir. `single_use` (K4): kart ilk GEÇ'te tüketilir (bilet). */
  proximity?: {
    terminal_group: string;
    valid_days: number;
    single_use?: boolean;
    /** ADR-0069: karta yazılan politika kimliği (servis politikanın kendi `policy_id`'siyle doldurur); kapı `allowed_policies`'e bakar. */
    policy_id?: string;
  };
  /**
   * ADR-0031: site başına takma ad iste (hesap anahtarı). `multiple` yalnız RP kaydı `pseudonyms: "multiple"` ise (K4).
   * `credentials` boş olabilir: yalnız takma adla giriş (hiçbir belge alanı istenmez).
   */
  pseudonym?: { mode?: "single" | "multiple" };
}

export interface DcqlQuery {
  credentials: Array<{
    id: string;
    /** `tamga-pseudonym`: ADR-0031 takma ad sorgusu (Tamga profili; `claims` boş, `meta.mode`) */
    format: "dc+sd-jwt" | "mso_mdoc" | "mso_mdoc_zk" | "tamga-pseudonym";
    meta:
      | { vct_values: string[] }
      | { doctype_value: string }
      | { doctype_value: string; zk_system_type: ZkSystemType[] }
      | { mode: "single" | "multiple" };
    /** İsteğe bağlı (OpenID4VP 1.0 §6.1); yoksa belgenin yalnız varlığı istenir. Boş dizi üretilmez. */
    claims?: Array<{ path: Array<string | number | null>; values?: unknown[] }>;
    trusted_authorities?: Array<{ type: string; values: string[] }>;
  }>;
}

/** ADR-0031: takma ad sorgusunun DCQL kimliği (vp_token anahtarı). */
export const PSEUDONYM_QUERY_ID = "pseudonym";

/** AB TS13 DCQL `meta.zk_system_type` girdisi (Tamga profili: `zkSystemId` = devre kimliği). */
export interface ZkSystemType {
  zkSystemId: string;
  system: "longfellow-libzk-v1";
  params: { circuit_hash: string; num_attributes: number; version: number };
}

export function dcqlFromPolicy(p: Policy, opts: { zkCircuits?: ZkCircuit[] } = {}): DcqlQuery {
  // Güvenlik incelemesi 2026-11-18: biçimi bozuk aralık kısıtı istek kurulurken reddedilir (T0 doğrulamada güven bloğunu da denetler)
  const problems = constraintProblems(p);
  if (problems.length) throw new Error(`policy ${p?.policy_id}: ${problems.join("; ")}`);
  const pseudonym = p.pseudonym
    ? [
        {
          id: PSEUDONYM_QUERY_ID,
          format: "tamga-pseudonym" as const,
          meta: { mode: p.pseudonym.mode === "multiple" ? ("multiple" as const) : ("single" as const) },
          // OpenID4VP 1.0 §6.1: `claims` isteğe bağlıdır; boş dizi yazılmaz (takma ad sorgusunun alanı yoktur)
        },
      ]
    : [];
  return {
    credentials: [
      ...p.credentials.map((c) => {
        const zk = c.format === "mso_mdoc_zk";
        const mdoc = c.format === "mso_mdoc" || zk;
        if (mdoc && !c.namespace) throw new Error(`policy ${p.policy_id}: namespace required for ${c.format}`);
        // ADR-0032: ZK sorgusu imzalı listedeki, istenen öğe sayısına uyan ETKİN devreleri önerir (ZK2)
        const zkTypes: ZkSystemType[] = zk
          ? (opts.zkCircuits ?? [])
              .filter((z) => z.status === "ACTIVE" && z.attributes === c.required_claims.length)
              .map((z) => ({
                zkSystemId: z.circuit_id,
                system: z.system,
                params: { circuit_hash: z.circuit_id, num_attributes: z.attributes, version: z.version },
              }))
          : [];
        if (zk && !zkTypes.length) throw new Error(`policy ${p.policy_id}: no trusted ZK circuit for ${c.id}`);
        if (
          zk &&
          c.required_claims.some((n) => c.constraints?.[n] === undefined || typeof c.constraints[n] === "object")
        )
          throw new Error(`policy ${p.policy_id}: mso_mdoc_zk supports equality constraints only`);
        // SD-JWT: claim yolu [ad] · mdoc (OpenID4VP DCQL): [namespace, element]
        // ADR-0036: SD-JWT iç içe yol (address.country → ["address","country"]; nationalities[0] → ["nationalities",0])
        const sdPath = (name: string): Array<string | number> =>
          (name.match(/[^.[\]]+|\[\d+\]/g) ?? [name]).map((t) => (t.startsWith("[") ? Number(t.slice(1, -1)) : t));
        const path = (name: string) => (mdoc ? [c.namespace!, name] : sdPath(name));
        const claims = c.required_claims.map((name) => {
          const cons = c.constraints?.[name];
          const isEq = cons !== undefined && (typeof cons !== "object" || cons === null);
          return isEq ? { path: path(name), values: [cons] } : { path: path(name) };
        });
        return {
          id: c.id,
          format: zk ? ("mso_mdoc_zk" as const) : mdoc ? ("mso_mdoc" as const) : ("dc+sd-jwt" as const),
          meta: zk
            ? { doctype_value: c.vct_values[0], zk_system_type: zkTypes }
            : mdoc
              ? { doctype_value: c.vct_values[0] }
              : { vct_values: c.vct_values },
          // OpenID4VP 1.0 §6.1: alan istenmiyorsa (yalnız belgenin varlığı) `claims` yazılmaz — boş dizi hiçbir zaman gitmez
          ...(claims.length ? { claims } : {}),
          ...(c.trusted_authorities?.length ? { trusted_authorities: c.trusted_authorities } : {}),
        };
      }),
      ...pseudonym,
    ],
  };
}

/**
 * Kapsam adları SD-JWT VC claim adlarıdır (katalogdaki tür, bir `vct` — iki biçim). Tamga türünün mdoc öğesi AB PID tablosuyla
 * SD-JWT adına çevrilir (ADR-0045: `birth_date` → `birthdate`); dış türlerin (AB PID mdoc) kendi `vct`'si ve adları vardır.
 */
export function scopeClaimName(
  vct: string,
  format: PolicyCredential["format"] | string | undefined,
  name: string,
): string {
  const mdoc = format === "mso_mdoc" || format === "mso_mdoc_zk";
  return mdoc && SCHEMA_DEFS.some((d) => d.vct === vct) ? pidSdJwtName(name) : name;
}

/**
 * Kapsam denetimi (AP6/E3 ortak): alan kapsamda kendisi ya da bir atası varsa izinli (iç içe yol: address → address.locality,
 * nationalities → nationalities[0]).
 */
export function scopeCovers(allowed: Set<string>, claim: string): boolean {
  for (let p = claim; p; p = p.replace(/(\.[^.[\]]+|\[\d+\])$/, "")) {
    if (allowed.has(p)) return true;
    if (!/[.[]/.test(p)) break;
  }
  return false;
}

/**
 * AP6 — politika RP'nin kayıtlı scope'unu aşıyorsa hata listesi döner (boş = uygun). `nowMs` Unix milisaniyesi (ADR-0056 K12).
 * ADR-0110 IU4: kapsam isteğin yoluna göre — `viaIntermediary` (sunumu açacak aracının `dns_name`'i) verilmezse yalnız aracısız
 * kullanımlar, verilirse yalnız o aracıya bağlı kullanımlar sayılır.
 */
export function policyScopeViolations(
  p: Policy,
  rp: RelyingParty | null,
  nowMs?: EpochMillis,
  viaIntermediary?: string,
): string[] {
  const now = millisOrNow(nowMs);
  if (!rp) return ["relying party not registered"];
  // güvenlik incelemesi 2026-12-02: yalnız etkin kayıt (E3 ile aynı kural)
  if (rp.status !== "ACTIVE") return [`relying party registration not active (${rp.status})`];
  const out: string[] = [];
  // ADR-0031 K4: birden çok takma ad yalnız kaydında izin olan sitede
  if (p.pseudonym?.mode === "multiple" && (rp as { pseudonyms?: string }).pseudonyms !== "multiple")
    out.push("pseudonym.multiple outside registration");
  for (const c of p.credentials) {
    const allowed = new Set(
      rp.scopes
        .filter(
          (s) =>
            c.vct_values.includes(s.vct) &&
            scopeOnPath(s, viaIntermediary) &&
            new Date(s.valid_from).getTime() <= now &&
            (!s.valid_until || now < new Date(s.valid_until).getTime()),
        )
        .flatMap((s) => s.claims),
    );
    for (const cl of c.required_claims)
      if (!c.vct_values.some((v) => scopeCovers(allowed, scopeClaimName(v, c.format, cl))))
        out.push(`${c.id}.${cl} outside scope`);
  }
  return out;
}

/**
 * ADR-0026: her DCQL sorgusunu karşılayan TEK kullanım (aynı vct ve sunum biçimi, geçerli, istenen alanların tamamı kapsamda). Kayıt sertifikası
 * kullanım başınadır; sorgu birden çok kullanıma yayılıyorsa ya da hiçbiri tam karşılamıyorsa o sorgu için sertifika eklenmez.
 * ADR-0110 IU4: yalnız isteğin yolundaki kullanım seçilir (`viaIntermediary` yoksa aracısız kullanım) — aracısız kullanımın
 * sertifikası aracılı istekte, aracılı kullanımınki doğrudan istekte cüzdanda geçmez (IU5).
 */
export function registrationScopesFor(
  p: Policy,
  rp: RelyingParty | null,
  nowMs?: EpochMillis,
  viaIntermediary?: string,
): Array<{ queryId: string; scopeId: string }> {
  const now = millisOrNow(nowMs);
  if (!rp || rp.status !== "ACTIVE") return [];
  const out: Array<{ queryId: string; scopeId: string }> = [];
  for (const c of p.credentials) {
    const s = rp.scopes.find(
      (x) =>
        c.vct_values.includes(x.vct) &&
        scopeOnPath(x, viaIntermediary) &&
        // 0.7.4: kullanım sunum biçimiyle kayıtlı (WRPRC `credentials` aynı biçimde; ARF RPRC_21 — eudi-dev K2 2026-10-29); biçimsiz
        // kullanım ve biçimsiz sorgu `dc+sd-jwt`
        ((x as { format?: string }).format ?? "dc+sd-jwt") === (c.format ?? "dc+sd-jwt") &&
        new Date(x.valid_from).getTime() <= now &&
        (!x.valid_until || now < new Date(x.valid_until).getTime()) &&
        // güvenlik incelemesi 2026-12-02: AP6/E3 ile aynı ata kuralı (kapsam `address` → istenen `address.country`)
        c.required_claims.every((cl) => scopeCovers(new Set(x.claims), scopeClaimName(x.vct, c.format, cl))),
    );
    if (s) out.push({ queryId: c.id, scopeId: s.scope_id });
  }
  return out;
}

const rank: Record<Assurance, number> = { I1: 1, I2: 2, I3: 3 };
export const assuranceAtLeast = (have: Assurance, min: Assurance) => rank[have] >= rank[min];

export function constraintOk(value: unknown, cons: unknown): boolean {
  if (isRangeConstraint(cons)) {
    // Güvenlik incelemesi 2026-11-18: bilinmeyen anahtarlı ya da sayısız aralık kısıtı ({ minimum: 18 }) karşılanmış sayılmaz
    if (!validRangeConstraint(cons)) return false;
    const c = cons as { min?: number; max?: number };
    if (typeof value !== "number" || !Number.isFinite(value)) return false;
    if (c.min !== undefined && value < c.min) return false;
    if (c.max !== undefined && value > c.max) return false;
    return true;
  }
  return JSON.stringify(value) === JSON.stringify(cons);
}
