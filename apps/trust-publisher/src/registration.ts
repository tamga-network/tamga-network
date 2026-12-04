/**
 * ADR-0024 K5 — katılımcı kayıt verisinin eksik alanları. Yayıncı bu tarihten (dahil) sonra kaydedilen katılımcılarda eksik
 * zorunlu alan varsa yayını durdurur; daha eski kayıtlar için uyarı basar (pilot öncesi tamamlanır).
 */
export const REGISTRATION_ENFORCED_FROM = "2026-09-30T00:00:00Z";
import { semanticIdentifier } from "@tamga-network/core";
import { NON_PRESENTABLE_VCTS } from "@tamga-network/schemas";
import { contactProblems } from "./source-checks.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Rec = Record<string, any>;

/** İletişim alanı VAR mı (en az bir yol); biçimi `contactProblems` denetler (source-checks.ts). */
const hasContact = (c: Rec | undefined) => !!c && !!(c.support_uri || c.email || c.phone);
const hasDpaRoute = (d: Rec | undefined) => !!d && !!d.name && !!d.country && !!(d.email || d.phone || d.form_uri);

/** Doğrulayıcı kaydının eksik zorunlu alanları (ADR-0024 K1, RPR1, RPR3). */
export function rpGaps(rp: Rec): string[] {
  const g: string[] = [];
  if (!rp.trade_name) g.push("trade_name");
  if (!rp.identifiers?.length) g.push("identifiers");
  if (!rp.postal_address?.street_address || !rp.postal_address?.country) g.push("postal_address");
  if (!hasContact(rp.contact)) g.push("contact");
  if (!rp.service_description || !Object.keys(rp.service_description).length) g.push("service_description");
  if (typeof rp.is_public_sector_body !== "boolean") g.push("is_public_sector_body");
  if (!rp.entitlements?.length) g.push("entitlements");
  if (!hasDpaRoute(rp.supervisory_authority)) g.push("supervisory_authority");
  for (const s of (rp.scopes ?? []) as Rec[])
    if (!s.privacy_policy_uri) g.push(`scopes[${s.scope_id}].privacy_policy_uri`);
  return g;
}

/** ADR-0031: takma ad kuralları — PS3 (sunulamayan tür kapsamda olamaz) ve K4 (`pseudonyms`: single | multiple). */
export function pseudonymErrors(rp: Rec): string[] {
  const e: string[] = [];
  for (const s of (rp.scopes ?? []) as Rec[])
    if (NON_PRESENTABLE_VCTS.includes(s.vct))
      e.push(`scopes[${s.scope_id}] requests a non-presentable type (${s.vct}; PS3)`);
  if (rp.pseudonyms !== undefined && rp.pseudonyms !== "single" && rp.pseudonyms !== "multiple")
    e.push(`pseudonyms must be "single" or "multiple"`);
  return e;
}

/** EN 319 412-1 semantik tanımlayıcının sertifikadaki yazımı: üç harf tür + iki harf ülke + "-" + boşluksuz kimlik. */
const SEMANTIC_ID_RE = /^(VAT|NTR|LEI)[A-Z]{2}-[A-Za-z0-9]+$/;

/**
 * ADR-0103 YO4 / K2a: yakın alanda okuyucu kullanan doğrulayıcının kaydı, okuyucu sertifikasındaki (organizationIdentifier,
 * 2.5.4.97) biçimle aynı kurum kimliğini taşır — cüzdan, okuyucu sertifikasının parmak izi kayıtta yoksa okuyucunun kaydını bu
 * kimlikle bulur. Kayıtta okuyucu sertifikası alanı olmadığından yakın alan kullanımı mdoc biçimli kullanımdan anlaşılır
 * (`scopes[].format` = `mso_mdoc`; ISO/IEC 18013-5 yalnız mdoc taşır). Geri çekilmiş (REVOKED) kayıt denetlenmez.
 */
export function proximityReaderIdProblems(rp: Rec): string[] {
  if (rp.status === "REVOKED") return [];
  if (!((rp.scopes ?? []) as Rec[]).some((s) => s.format === "mso_mdoc")) return [];
  const id = semanticIdentifier(rp.identifiers as Rec[] | undefined);
  if (!id)
    return [
      "mdoc (yakın alan) kullanımı var ama kimlik numarası okuyucu sertifikasındaki kurum kimliğine çevrilemiyor (identifiers: TR-VKN, TR-MERSIS, VATIN ya da LEI; ADR-0103 YO4)",
    ];
  if (!SEMANTIC_ID_RE.test(id))
    return [`kurum kimliği okuyucu sertifikasındaki biçimde değil: ${id} (ör. VATTR-1234567890; ADR-0103 YO4)`];
  return [];
}

/** Belge veren kaydının eksik zorunlu alanları (ADR-0024 K2). */
export function issuerGaps(i: Rec): string[] {
  const g: string[] = [];
  if (!i.trade_name) g.push("trade_name");
  if (!i.identifiers?.length) g.push("identifiers");
  if (!i.postal_address?.street_address || !i.postal_address?.country) g.push("postal_address");
  if (!hasContact(i.contact)) g.push("contact");
  if (!hasDpaRoute(i.supervisory_authority)) g.push("supervisory_authority");
  return g;
}

/** Sınıftan otomatik yetki türü (ADR-0024 K2). */
export const issuerEntitlements = (klass: string) =>
  klass === "PUB" ? ["pub_eaa_provider"] : klass === "QUALIFIED" ? ["qeaa_provider"] : ["non_q_eaa_provider"];

export function checkRegistrations(rps: Rec[], issuers: Rec[]): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];
  const put = (since: string | undefined, who: string, gaps: string[]) => {
    if (!gaps.length) return;
    const line = `${who}: ${gaps.join(", ")}`;
    (since && since >= REGISTRATION_ENFORCED_FROM ? errors : warnings).push(line);
  };
  // Geri çekilmiş (REVOKED) kayıt bir daha listede etkin olmaz; eksik kayıt verisi tamamlanmaz (dağıtım uyarısı gürültüsü olmasın).
  // PS3 denetimi (aşağıda) yine bütün kayıtlarda yapılır.
  const live = (r: Rec) => r.status !== "REVOKED";
  for (const r of rps.filter(live)) put(r.registered_at, `relying_party ${r.dns_name}`, rpGaps(r));
  // ADR-0031 PS3: sunulamayan tür (takma ad tohumu) hiçbir kapsamda yer alamaz — tarihe bakılmaz, yayın durur
  for (const r of rps) errors.push(...pseudonymErrors(r).map((e) => `relying_party ${r.dns_name}: ${e}`));
  // ADR-0103 YO4: yakın alanda okuyucu kullanan doğrulayıcının kurum kimliği — tarihe bakılmaz, yayın durur
  for (const r of rps) errors.push(...proximityReaderIdProblems(r).map((e) => `relying_party ${r.dns_name}: ${e}`));
  for (const i of issuers.filter(live)) put(i.valid_from, `issuer ${i.slug}`, issuerGaps(i));
  // TL11 / ADR-0024: iletişim alanı herkese açık ve kalıcı listeye girer — biçimi her kayıtta denetlenir (tarihe bakılmaz): https
  // adresi, e-posta adresi, uluslararası telefon. Kişiye ait olup olmadığı makinece denetlenemez; yalnız biçim.
  for (const r of rps) errors.push(...contactProblems(`relying_party ${r.dns_name}`, r.contact));
  for (const i of issuers) errors.push(...contactProblems(`issuer ${i.slug}`, i.contact));
  return { errors, warnings };
}
