/**
 * Kanonik doğrulama hattı — SPEC-API-0001 §1 (T0 + A–E), üç değerli sonuç (§2), AP1–AP12.
 *  T0  güven kaynağı tazeliği (liste/indeksleyici; CMP4/BT5 → INDETERMINATE)
 *  A   format (SPEC-CRED-0002 A1–A8: @tamga-network/sd-jwt verifySdJwtVc; A3b issuerId parmak izinden, A3d cnf, A6 KB-JWT)
 *      — mso_mdoc (D-CRED-5): mdoc-format.ts aynı A kodlarıyla (A6 = cihaz imzası); B–E iki format için ORTAK
 *  B   şema (B1 vct, B2 kayıt, B3 metadata önbellek, B4 content_hash = vct#integrity, B6 JSON Schema; B5 atlanır)
 *  C   güven (C1/C2 iat-zamanlı, C3 tanıma, C4 kategori ↔ kayıt sınıfı — ADR-0010)
 *  D   iptal (D1 status claim, D2 ön çekim önbelleği, D3 imza+sub+iss, D4 tazelik, D5 çapa, D6 bit)
 *  E   politika (E1 assurance/kategori, E2 gerekli claim'ler + kısıtlar, E3 RP scope, E4 denetim kaydı — red için de)
 *  Z1  sıfır bilgi ispatı (mso_mdoc_zk — ADR-0032; mdoc-zk-format.ts): devre imzalı listede, yalnız istenen öğeler, ispat geçerli
 *  P1  site başına takma ad (ADR-0031 PS5; ayrı vp_token girdisi — pseudonym.ts `verifyPseudonym`)
 * Sonuç nesnesi claim DEĞERİ taşımaz (AP3), idx taşımaz (AP4); değerler ayrı alanda çağırana verilir.
 */
import { randomBytes } from "node:crypto";
import type { TrustSource, RelyingParty } from "@tamga-network/trust";
import { getClaimAtPath } from "@tamga-network/core/sd-structure";
import { nowSeconds, epochSeconds, type EpochSeconds } from "@tamga-network/core/time";
import type { Policy } from "./policy.js";
import type { StatusCache } from "./status-cache.js";
import { stepA, stepB, stepC, stepD, stepE, stepT0, type StepFail, type VerifyCtx } from "./steps.js";
import { registerAccepted } from "./accepted.js";

export type Step =
  | "T0"
  | "A1"
  | "A2"
  | "A3"
  | "A3b"
  | "A3c"
  | "A3d"
  | "A4"
  | "A5"
  | "A6"
  | "A7"
  | "A8"
  | "B1"
  | "B2"
  | "B3"
  | "B4"
  | "B5"
  | "B6"
  | "C1"
  | "C2"
  | "C3"
  | "C4"
  | "D1"
  | "D2"
  | "D3"
  | "D4"
  | "D5"
  | "D6"
  | "E1"
  | "E2"
  | "E3"
  | "E4"
  | "P1"
  | "Z1";
export type Outcome = "ACCEPTED" | "REJECTED" | "INDETERMINATE";
export type IndeterminateReason =
  | "SCHEMA_UNREACHABLE"
  | "STATUS_UNREACHABLE"
  | "STATUS_STALE"
  | "CHAIN_UNREACHABLE"
  | "INDEXER_STALE"
  | "SDK_VERSION_MISMATCH"
  /** D6: iptal listesindeki değerin tanımlı anlamı yok (IETF 0x03 / 0x0B–0x0F uygulamaya özel; 4/8 bitlik dış listeler) */
  | "STATUS_VALUE_UNKNOWN";

export interface VerificationResult {
  verification_id: string;
  outcome: Outcome;
  failed_step: Step | null;
  failed_reason: string | null;
  indeterminate_reason: IndeterminateReason | null;
  spec_version: string;
  sdk_version: string;
  checks_performed: Step[];
  checks_skipped: Step[];
  issuer: {
    issuer_id: string;
    state_code: string;
    category?: string;
    assurance?: string;
    class?: string;
    legal_name?: string;
  } | null;
  schema: { schema_id: string; vct: string; status?: string } | null;
  disclosed_claims: string[];
  status: {
    value: "VALID" | "INVALID" | "SUSPENDED" | "NOT_APPLICABLE" | "UNKNOWN";
    list_version: number | null;
    token_age_sec: number | null;
    /** Neden (ör. NOT_APPLICABLE: ZK sunumunda iptal indeksi yok — ADR-0032 ZK4). Kişisel veri yok. */
    reason?: string;
  };
  freshness: { trust_source: "list" | "chain"; trust_version: number; trust_age_sec: number };
  evaluated_at: string;
}
export interface VerifyInput {
  presentation: string; // SD-JWT: "<jwt>~d…~<kb>" · mso_mdoc: base64url(DeviceResponse)
  /** D-CRED-5: sunum formatı (varsayılan dc+sd-jwt). mso_mdoc için `responseUri` zorunlu (SessionTranscript). */
  format?: "dc+sd-jwt" | "mso_mdoc" | "mso_mdoc_zk";
  /** mso_mdoc_zk: ZK doğrulama arka ucu (varsayılan: paketle gelen WASM — @tamga-network/verifier/zk). */
  zk?: import("./zk/backend.js").ZkBackend;
  responseUri?: string;
  /** Digital Credentials API ile gelen sunum: sayfanın kökeni (mdoc SessionTranscript'i DC API biçiminde; responseUri gerekmez). */
  origin?: string;
  /**
   * mso_mdoc, ISO/IEC 18013-7 Ek C (`org-iso-mdoc`, `openMdocDcApiResponse`): bu isteğin SessionTranscript baytları
   * (`createMdocDcApiRequest`). Verilirse `responseUri` / `origin` gerekmez; cihaz imzası bu dökümle denetlenir.
   */
  sessionTranscript?: Uint8Array;
  /** mso_mdoc: yanıt şifreliyse şifreleme anahtarının RFC 7638 parmak izi (SessionTranscript'e girer). */
  encJwkThumbprint?: Uint8Array;
  /**
   * KB-JWT / mdoc bağlamasının hedefi (PV7): cihazlar arası yolda client identifier (tam dize). SD-JWT VC'de Digital Credentials API
   * yolunda (`origin` verilmiş) verilmeyebilir: `origin:<köken>` türetilir (OpenID4VP 1.0 Ek A.4); verilir ve farklıysa A1 reddi.
   * mdoc'ta `origin` / `sessionTranscript` verildiyse kullanılmaz.
   */
  aud?: string;
  nonce: string; // KB-JWT bağlaması (client_id tam dize — PV7)
  /**
   * OpenID4VP 1.0 §5.1 / Ek B.3.3.1 (ADR-0091): istekte BU belge sorgusu için gönderilen `transaction_data` dizgileri (geldiği
   * gibi). Yalnız SD-JWT VC: KB-JWT bunların özetlerini taşımalı; mdoc biçiminde verilirse sunum reddedilir (bağlama tanımlı değil).
   */
  transactionData?: string[];
  policy: Policy;
  policyCredentialId: string;
  trust: TrustSource;
  statusCache: StatusCache;
  rootCertsDer: Uint8Array[];
  /**
   * ZORUNLU (ADR-0056 K4) — E3: sunumu açan RP'nin kaydı (aracı doğrulayıcıda asıl RP'ninki — ADR-0017 K7/HV6); `null` → kayıtsız
   * RP, ret. `"none"`: kapsam denetimi bilerek yapılmaz (kayıtlı RP'si olmayan kendi sunucusunda doğrulayan; E3
   * `checks_skipped`'te görünür). Verilmemesi E3'te ret.
   */
  rp: RelyingParty | null | "none";
  /**
   * ADR-0110 (IU4, IU6) — E3: sunumu açan aracı doğrulayıcının kalıcı kimliği (`dns_name`, `client_id` DEĞİL). Yalnız aracı
   * doğrulayıcı (başka bir RP adına sunum açan) verir; o zaman `rp`'nin yalnız bu aracıya bağlı kullanımları
   * (`scopes[].via_intermediary`) kapsam sayılır. Verilmezse istek aracısızdır: yalnız aracı alanı taşımayan kullanımlar sayılır
   * (kapalı güvenli — aracılı kullanımın alanları sayılmaz).
   */
  viaIntermediary?: string;
  /**
   * Yalnız yerel geliştirme: `iss` yerel/IP adresiyse kayıtlı `issuer_url` ile tutarlılık denetimi atlanır (LAN'da adresler farklı).
   * Varsayılan kapalı; canlı (https) doğrulayıcı açmaz.
   */
  allowLocalIssuerUrls?: boolean;
  /**
   * Doğrulama başına iptal listesi çekimi — varsayılan KAPALI (SPEC-CRED-0003 §9.1, S12; yayın kuralı T1: "açıkça
   * etkinleştirilmeli"). Açıkken önbellekte olmayan Status List, kurumun imzalı listede bildirdiği iptal sunucusundaysa bu doğrulama
   * sırasında çekilir (`StatusCache.fetchNow`, en çok `timeoutMs`; varsayılan 3 sn). Önbellekteki liste de her doğrulamada yeniden
   * çekilir (ön çekim kümesinde olmadığından kimse tazelemez); çekim başarısızsa önbellekteki kopya. Çekim, liste sağlayıcısına doğrulama anını
   * gösterir — gerçek doğrulayıcıda açılmaz; Tamga doğrulama servisi yalnız sandbox'taki OpenID uyum öz-testi politikasında açar.
   */
  statusFetchOnDemand?: { timeoutMs?: number };
  /** Unix saniyesi (ADR-0056 K12: `epochSeconds` / `nowSeconds`) */
  now?: EpochSeconds;
  verificationId?: string;
  /**
   * E4 denetim kaydı (AP9; değer/idx yok — AP3/AP4). Verilmezse kayıt yazılmaz ve E4 `checks_skipped`'te görünür (ADR-0056 K11);
   * barındırılan doğrulayıcıda her zaman verin. Eşzamansız olabilir (beklenir). Yazıcı hata fırlatır ya da reddederse doğrulama
   * sonucu yine döner ve E4 `checks_skipped`'te görünür (kayıt yazılmadı).
   */
  audit?: (entry: {
    verification_id: string;
    outcome: Outcome;
    failed_step: Step | null;
    issuer_id?: string;
    vct?: string;
    disclosed: string[];
    ts: number;
  }) => unknown;
}
export interface VerifyOutput {
  result: VerificationResult;
  /**
   * AP3 — ayrı kanal: yalnız ACCEPTED'da ve yalnız politikanın İSTEDİĞİ alanların (`required_claims`) doğrulanmış değerleri.
   * İstenmeyen açıklama, `iss` / `iat` / `vct` gibi teknik alanlar, kopya anahtarı (`cnf`) ve iptal sırası (`status` — AP4) dönmez.
   */
  claims: Record<string, unknown> | null;
}

export const SPEC_VERSION = "SPEC-API-0001@1.0.0"; // spec sürüm notuyla birlikte güncellenir
export const SDK_VERSION = "@tamga-network/verifier@0.15.0"; // packages/verifier/package.json sürümüyle aynı (verifier.test.ts denetler)

/**
 * Evet/hayır sonucunun güvenli okunuşu (ADR-0056): doğrulama KABUL edildiyse ve açıklanan değer tam olarak `true` ise `true`
 * (ör. ZK ya da düz sunumda `age_over_18`). Red, doğrulanamadı, değer yok, `"true"`/`1` gibi başka değerler `false`. `claim` iç
 * içe yol olabilir (ör. `age_equal_or_over.18`).
 */
export function isYes(out: VerifyOutput | null | undefined, claim: string): boolean {
  if (!out || out.result?.outcome !== "ACCEPTED" || !out.claims) return false;
  const v = Object.prototype.hasOwnProperty.call(out.claims, claim)
    ? out.claims[claim]
    : getClaimAtPath(out.claims, claim);
  return v === true;
}
const ALL_STEPS: Step[] = [
  "T0",
  "A1",
  "A2",
  "A3",
  "A3b",
  "A3c",
  "A3d",
  "A4",
  "A5",
  "A6",
  "A7",
  "A8",
  "Z1",
  "B1",
  "B2",
  "B3",
  "B4",
  "B5",
  "B6",
  "C1",
  "C2",
  "C3",
  "C4",
  "D1",
  "D2",
  "D3",
  "D4",
  "D5",
  "D6",
  "E1",
  "E2",
  "E3",
  "E4",
];

/** 12 karakter küçük harf/rakam, kriptografik rastgele (36'ya göre; 252 = 7 × 36 sapmasız sınır). */
function randomIdPart(): string {
  const out: string[] = [];
  while (out.length < 12)
    for (const b of randomBytes(16)) if (b < 252 && out.length < 12) out.push((b % 36).toString(36));
  return out.join("");
}

/** Güven kaynağı tazeliği; sorgu istisna atarsa "sağlıksız" (T0 → DOĞRULANAMADI, AP2). */
function freshnessOf(trust: TrustSource): ReturnType<TrustSource["freshness"]> {
  try {
    return trust.freshness();
  } catch {
    return { source: "list", version: 0, ageSec: 0, healthy: false };
  }
}

/**
 * Yönetici: adımları spec sırasıyla çalıştırır (steps.ts), ilk başarısızlıkta durur. Her sonuç — kabul, red, doğrulanamadı —
 * E4 denetim kaydına düşer (AP9; değer/idx yok — AP3/AP4). Onaylanan claim değerleri yalnızca ACCEPTED'da, ayrı alanda (AP3).
 */
export async function verifyPresentation(input: VerifyInput): Promise<VerifyOutput> {
  const now = input.now === undefined ? nowSeconds() : epochSeconds(input.now);
  const ctx: VerifyCtx = {
    input,
    now,
    fr: freshnessOf(input.trust),
    done: [],
    skipped: [],
    issuerInfo: null,
    schemaInfo: null,
    disclosed: [],
    claims: null,
    status: { value: "UNKNOWN", list_version: null, token_age_sec: null },
  };
  // Güvenlik incelemesi 2026-11-18: kimlik kriptografik rastgele (Math.random tahmin edilebilir); biçim aynı (`vrf_` + küçük harf/rakam)
  const vid = input.verificationId ?? `vrf_${now.toString(36)}${randomIdPart()}`;
  // Beklenmeyen istisna (kütüphane hatası, bozuk güven kaydı …) RED değildir ve denetim kaydını atlamaz: DOĞRULANAMADI + E4.
  // Neden metnine istisna iletisi konmaz (kişisel veri içerebilir — AP3); yalnız adım ve hata türü.
  const steps: Array<
    [Step, IndeterminateReason, (c: VerifyCtx) => StepFail | undefined | Promise<StepFail | undefined>]
  > = [
    ["T0", "INDEXER_STALE", stepT0],
    ["A1", "CHAIN_UNREACHABLE", stepA],
    ["B1", "SCHEMA_UNREACHABLE", stepB],
    ["C1", "INDEXER_STALE", stepC],
    ["D1", "STATUS_UNREACHABLE", stepD],
    ["E1", "INDEXER_STALE", stepE],
  ];
  for (const [code, why, step] of steps) {
    let fail: StepFail | undefined;
    try {
      fail = await step(ctx);
    } catch (e) {
      const kind = e instanceof Error ? e.name : typeof e;
      return finish(ctx, vid, "INDETERMINATE", code, `internal error during step ${code[0]} (${kind})`, why);
    }
    if (fail)
      return fail.kind === "reject"
        ? await finish(ctx, vid, "REJECTED", fail.step, fail.reason, null)
        : await finish(ctx, vid, "INDETERMINATE", fail.step, fail.reason, fail.why);
  }
  return finish(ctx, vid, "ACCEPTED", null, null, null);
}

async function finish(
  ctx: VerifyCtx,
  vid: string,
  outcome: Outcome,
  failed: Step | null,
  reason: string | null,
  ind: IndeterminateReason | null,
): Promise<VerifyOutput> {
  const { input, now, done, skipped, fr } = ctx;
  // ADR-0056 K11: E4 yalnız denetim kaydı gerçekten yazıldıysa "yapıldı"; kayıt yeri yoksa — ya da yazıcı hata verdiyse — atlandı.
  // Yazıcının hatası doğrulamayı düşürmez (sonuç yine döner; çağıran E4'ü `checks_skipped`'te görür). Eşzamansız yazıcı beklenir.
  let audited = false;
  if (typeof input.audit === "function") {
    try {
      await input.audit({
        verification_id: vid,
        outcome,
        failed_step: failed,
        issuer_id: ctx.issuerInfo?.issuer_id,
        vct: ctx.schemaInfo?.vct,
        disclosed: ctx.disclosed,
        ts: now,
      }); // AP9: red için de; AP3/AP4: değer/idx yok
      audited = true;
    } catch {
      /* kayıt yazılamadı: E4 atlandı olarak raporlanır */
    }
  }
  if (audited) done.push("E4");
  else skipped.push("E4");
  const out: VerifyOutput = {
    result: {
      verification_id: vid,
      spec_version: SPEC_VERSION,
      sdk_version: SDK_VERSION,
      checks_performed: [...done],
      checks_skipped: [...skipped, ...ALL_STEPS.filter((s) => !done.includes(s) && !skipped.includes(s))],
      issuer: ctx.issuerInfo,
      schema: ctx.schemaInfo,
      disclosed_claims: ctx.disclosed,
      status: ctx.status,
      freshness: { trust_source: fr.source, trust_version: fr.version, trust_age_sec: fr.ageSec },
      evaluated_at: new Date(now * 1000).toISOString(),
      outcome,
      failed_step: failed,
      failed_reason: reason,
      indeterminate_reason: ind,
    },
    claims: outcome === "ACCEPTED" ? ctx.claims : null,
  };
  // ADR-0056 K9: yalnız bu kabul çıktısı geçiş kartına dönüşebilir (iç kayıt; accepted.ts)
  if (outcome === "ACCEPTED") registerAccepted(out, { presentation: input.presentation, format: input.format });
  return out;
}
