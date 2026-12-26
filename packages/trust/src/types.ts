/**
 * Liste formatı — SPEC-TRUST-0001 (docs/specifications/trust-lists.md).
 * Zod şemaları `passthrough` ile bilinmeyen alanları korur (ileri uyumluluk); bilinmeyen
 * `list_format_version` ise CMP2 gereği yükleyicide DURDURUR.
 */
import { z } from "zod";

export const LIST_FORMAT_VERSION = "1.0";
export const KNOWN_FORMAT_VERSIONS = new Set([LIST_FORMAT_VERSION]);

export const Status = z.enum([
  "ACTIVE",
  "SUSPENDED",
  "REVOKED",
  "RETIRED",
  "ROLLING_OVER",
  "RESERVED",
  "PROVISIONAL",
  "DEPRECATED",
]);
export type Status = z.infer<typeof Status>;

/**
 * Tarih alanı: okunabilir bir ISO 8601 tarihi olmalı. Okunamayan tarih `NaN` verir ve NaN ile her karşılaştırma `false`
 * olduğundan geçerlilik/tazelik denetimleri sessizce geçerdi (fail-open); bu yüzden liste yüklenirken reddedilir (CMP2 gibi DUR).
 */
export const IsoDate = z.string().refine((s) => Number.isFinite(Date.parse(s)), { message: "not a valid date" });

export const StatusHistoryEntry = z
  .object({
    status: Status,
    since: IsoDate, // ISO 8601
    reason: z.string().optional(),
    /** REVOKED için: ele geçirilme (sert iptal). ADR-0099 VT1: bu alan yazılıysa kaydın BÜTÜN belgeleri düşer, verilme anına
     *  bakılmaz; tarih yalnız kayıt bilgisidir. Yoksa REVOKED yumuşak iptaldir: `since` öncesi belgeler geçerli kalır
     *  (GV1 / D-BC-4; ADR-0099 VT2). */
    invalidates_from: IsoDate.optional(),
    /**
     * ADR-0075 RO1/RO5 (0.8.1): ülkeler arası DEVİR — `REVOKED` girdisinde kimliğin geçtiği yeni ülke listesinin kodu. Yükleyici aynı
     * `dns_name`'in başka ülke listesindeki iptal edilmemiş kaydını yalnız eski kaydın son `REVOKED` girdisi bunu gösteriyorsa alır;
     * yoksa ad belirsizdir. Gerekçe metni (`reason`) karar için okunmaz.
     */
    reassigned_to: z
      .string()
      .regex(/^[A-Z]{2}$/)
      .optional(),
  })
  .passthrough();
export type StatusHistoryEntry = z.infer<typeof StatusHistoryEntry>;

export const SigningKey = z
  .object({
    fingerprint_sha256: z.string().regex(/^[0-9a-f]{64}$/),
    valid_from: IsoDate.optional(),
    valid_to: IsoDate.optional(),
    status: Status.default("ACTIVE"),
  })
  .passthrough();

export const Operator = z
  .object({
    name: z.string(),
    status: z.enum(["provisional", "designated"]),
    on_behalf_of: z.string().optional(),
    note: z.string().optional(),
  })
  .passthrough();

export const SchemaEntry = z
  .object({
    schema_id: z.string().regex(/^0x[0-9a-f]{64}$/),
    vct: z.string(),
    metadata_url: z.string().url(),
    content_hash: z.string().regex(/^sha256-[A-Za-z0-9+/]+=*$/), // SRI == vct#integrity (güncel sürüm)
    /** ADR-0010 K4: aynı vct'nin geçerli tüm yayımlanmış sürümleri (eski belgeler kendi sürümüyle doğrulanır) */
    content_hashes: z.array(z.string().regex(/^sha256-[A-Za-z0-9+/]+=*$/)).optional(),
    layer: z.enum(["NETWORK", "NATIONAL"]),
    governance: z.string().optional(),
    status: Status,
    registered_at: IsoDate,
    status_history: z.array(StatusHistoryEntry),
  })
  .passthrough();
export type SchemaEntry = z.infer<typeof SchemaEntry>;

export const WalletProvider = z
  .object({
    provider_id: z.string(),
    legal_name: z.string(),
    wua_signing_keys: z.array(SigningKey),
    status: Status,
  })
  .passthrough();

/**
 * ADR-0032 (ZK2) — kabul edilen sıfır bilgi ispatı devreleri. Doğrulayıcı yalnız burada yayımlanan devreyle üretilmiş ispatı
 * kabul eder; `circuit_id` Longfellow `combined_hash` (onaltılık), `sha256` sıkıştırılmış devre dosyasının özeti (doğrulayıcı
 * dosyayı bununla sabitler). `attributes` = devrenin açıkladığı öznitelik sayısı.
 */
export const ZkCircuit = z
  .object({
    circuit_id: z.string().regex(/^[0-9a-f]{64}$/),
    system: z.literal("longfellow-libzk-v1"),
    version: z.number().int().positive(),
    attributes: z.number().int().positive(),
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
    status: Status,
    note: z.string().optional(),
  })
  .passthrough();
export type ZkCircuit = z.infer<typeof ZkCircuit>;

/**
 * ADR-0036 — federasyon: başka bir işletmecinin yayınladığı güven listesi (ör. bir devletin ya da AB'nin ETSI TS 119 602 LoTE
 * listesi). Tamga LOTL'u yalnız ADRESİNİ, İMZACISINI (sabitlenmiş parmak izi) ve KAPSAMINI gösterir; içeriğin sahibi listeyi
 * yayınlayandır. Kapsam dışındaki kayıtlar (başka rol, başka belge türü) yok sayılır — dış liste kapsamı aşan hiçbir şeye kefil
 * olamaz (FD2). Bir dış listenin LOTL'a girmesi proje yönetimi onayıyla (FD4).
 */
export const ExternalEntityKind = z.enum(["wallet_provider", "pid_provider", "eaa_provider", "access_ca"]);
export type ExternalEntityKind = z.infer<typeof ExternalEntityKind>;
export const ExternalListScope = z
  .object({
    /** Bu listenin kefil olabileceği roller */
    entity_kinds: z.array(ExternalEntityKind).min(1),
    /** pid/eaa: kefil olabileceği belge türleri (SD-JWT vct ya da mdoc docType); yoksa hiçbir tür */
    vct: z.array(z.string()).optional(),
    /** Tamga doğrulama politikasında görünecek sınıflandırma (dış kuruma atanır) */
    category: z
      .enum(["GOVERNMENT", "IDENTITY", "EDUCATION", "HEALTH", "FINANCE", "LOGISTICS", "OTHER", "EVENTS"])
      .optional(),
    assurance: z.enum(["I1", "I2", "I3"]).default("I1"),
    class: z.enum(["PUB", "QUALIFIED", "EAA"]).default("EAA"),
    /** Bu kurumları tanıyan devletler (C3); yoksa yalnız listenin ülkesi */
    recognized_by: z.array(z.string().regex(/^[A-Z]{2}$/)).optional(),
    /** wallet_provider: bu sağlayıcının cüzdanlarına belge verirken en az anahtar deposu (kiracı politikasından sıkıysa o) */
    min_key_storage: z.enum(["software", "tee", "secure_enclave", "strongbox", "wscd"]).optional(),
  })
  .passthrough();
export type ExternalListScope = z.infer<typeof ExternalListScope>;
export const ExternalListPointer = z
  .object({
    list_id: z.string().regex(/^[a-z0-9-]{3,64}$/),
    /** ISO 3166-1 alfa-2 ya da "EU" */
    territory: z.string().regex(/^([A-Z]{2}|EU)$/),
    /** etsi-lote-json (ETSI TS 119 602 JSON, JAdES compact) · etsi-tl-xml (ETSI TS 119 612 XML, XAdES zarflanmış imza) */
    format: z.enum(["etsi-lote-json", "etsi-tl-xml"]),
    /** Özgün yayın adresi; yayıncı kopyası trust.tamga.network/external/<list_id>.jws */
    list_url: z.string().url(),
    signing_keys: z.array(SigningKey).min(1),
    operator: z.object({ name: z.string(), note: z.string().optional() }).passthrough(),
    status: Status,
    scope: ExternalListScope,
    /** FD4: onay kaydı (tarih + belge/karar kimliği) */
    approval: z.object({ approved_at: IsoDate, ref: z.string() }).passthrough(),
  })
  .passthrough();
export type ExternalListPointer = z.infer<typeof ExternalListPointer>;

export const NationalListPointer = z
  .object({
    state_code: z.string().regex(/^[A-Z]{2}$/),
    status: Status,
    membership: z.string().optional(),
    list_url: z.string().optional(),
    operator: Operator.optional(),
    /** JSON ülke listesinin (`tl-<cc>.jws`, `tamga-tl+jwt`) imzacıları — yalnız JSON listeleri için. */
    signing_keys: z.array(SigningKey).optional(),
    /**
     * ADR-0066 (uygulama notu 0.7.4): ETSI TS 119 612 XML listesinin (`tl-<cc>.xml`) imzacıları (EKU id-tsl-kp-tslSigning,
     * §5.7.1). JSON listesini imzalayamazlar; XML okuyucusu yalnız bu kümeye bakar.
     */
    xml_signing_keys: z.array(SigningKey).optional(),
    recognition: z.object({ mode: z.string(), recognizes: z.array(z.string()) }).optional(),
    roles: z.record(z.string(), z.any()).optional(),
  })
  .passthrough();

/** ADR-0038 SB2: listenin ait olduğu ağ; alan yoksa gerçek ağ ("production"). */
export const NetworkEnvironment = z.enum(["production", "sandbox"]);
export type NetworkEnvironment = z.infer<typeof NetworkEnvironment>;

export const Lotl = z
  .object({
    list_format_version: z.string(),
    list_type: z.literal("lotl"),
    environment: NetworkEnvironment.optional(),
    version: z.number().int().nonnegative(),
    issued_at: IsoDate,
    next_update: IsoDate,
    previous_version_hash: z.string().nullable(),
    operator: Operator,
    catalogue: z.object({ url: z.string().url(), note: z.string().optional() }).optional(),
    anchor_signing_keys: z.array(SigningKey),
    national_lists: z.array(NationalListPointer),
    schemas: z.array(SchemaEntry),
    eaa_categories: z.record(z.string(), z.string()).optional(),
    wallet_providers: z.array(WalletProvider),
    pid_providers: z.array(z.any()),
    /** ADR-0032 ZK2: kabul edilen ZK devreleri (yoksa hiçbir ZK ispatı kabul edilmez). */
    zk_circuits: z.array(ZkCircuit).optional(),
    /** ADR-0036: dış işletmecilerin listeleri (federasyon) */
    external_lists: z.array(ExternalListPointer).optional(),
  })
  .passthrough();
export type Lotl = z.infer<typeof Lotl>;

export const RootCa = z
  .object({
    ca_id: z.string().regex(/^0x[0-9a-f]{64}$/),
    legal_name: z.string(),
    cert_fingerprint_sha256: z.string().regex(/^[0-9a-f]{64}$/),
    cert_pem: z.string().optional(),
    service_type: z.string(),
    operator: Operator,
    status: Status,
    valid_from: IsoDate,
    valid_until: IsoDate,
    successor_ca_id: z.string().nullable(),
    status_history: z.array(StatusHistoryEntry),
  })
  .passthrough();
export type RootCa = z.infer<typeof RootCa>;

/**
 * ADR-0024 — katılımcı kayıt verisi (AB ortak veri seti: CIR 2025/848 Ek I; TS5/TS6). Alanlar liste biçiminde isteğe bağlıdır
 * (eski kayıtlar bozulmaz); yayıncı yeni kayıtlarda zorunlu alanları denetler. Yalnız kurumlar (RPR2).
 */
export const PostalAddress = z
  .object({
    street_address: z.string(),
    locality: z.string().optional(),
    postal_code: z.string().optional(),
    country: z.string().regex(/^[A-Z]{2}$/),
  })
  .passthrough();
export const RegIdentifier = z.object({ scheme: z.string(), value: z.string() }).passthrough();
export const Contact = z
  .object({
    support_uri: z.string().url().optional(),
    email: z.string().optional(),
    phone: z.string().optional(),
  })
  .passthrough();
export const SupervisoryAuthority = z
  .object({
    name: z.string(),
    country: z.string().regex(/^[A-Z]{2}$/),
    email: z.string().optional(),
    phone: z.string().optional(),
    form_uri: z.string().url().optional(),
    info_uri: z.string().url().optional(),
  })
  .passthrough();
/** TS6 madde 12 yetki türleri (ETSI TS 119 475 URI eşlemesi dışa aktarımda) */
/**
 * ETSI TS 119 475 Ek A / CIR 2025/848 Ek I (12): AB'nin on yetki türü (ADR-0024 K5 eki, 2026-11-24). Nitelikli türler ve PID
 * sağlayıcısı gerçek ağda verilemez (yayın aracı kapısı; Tamga'da AB statüsü yok).
 */
export const Entitlement = z.enum([
  "service_provider",
  "qeaa_provider",
  "non_q_eaa_provider",
  "pub_eaa_provider",
  "pid_provider",
  "qcert_for_eseal_provider",
  "qcert_for_esig_provider",
  "rqsealcds_provider",
  "rqsigcds_provider",
  "esig_eseal_creation_provider",
]);
const RegistrationData = {
  trade_name: z.string().optional(),
  identifiers: z.array(RegIdentifier).optional(),
  postal_address: PostalAddress.optional(),
  info_uri: z.string().url().optional(),
  contact: Contact.optional(),
  service_description: z.record(z.string(), z.string()).optional(), // BCP 47 → metin
  is_public_sector_body: z.boolean().optional(),
  entitlements: z.array(Entitlement).optional(),
  supervisory_authority: SupervisoryAuthority.optional(),
};

export const SchemaAuthorization = z
  .object({
    schema_id: z.string(),
    allowed: z.boolean(),
    valid_from: IsoDate,
    valid_until: IsoDate.nullable(),
  })
  .passthrough();

export const Issuer = z
  .object({
    issuer_id: z.string().regex(/^0x[0-9a-f]{64}$/),
    slug: z.string().regex(/^[a-z0-9-]{3,32}$/),
    legal_name: z.string(),
    // IssuerCategory kapalı kümedir (SPEC-BC-0001); yeni değer yalnızca ADR ile ve sona eklenir (ADR-0014 IC1) — EVENTS: D-CAT-1
    category: z.enum(["GOVERNMENT", "IDENTITY", "EDUCATION", "HEALTH", "FINANCE", "LOGISTICS", "OTHER", "EVENTS"]),
    assurance: z.enum(["I1", "I2", "I3"]),
    class: z.enum(["PUB", "QUALIFIED", "EAA"]),
    assurance_basis: z.string().optional(),
    parent_ca_id: z.string(),
    cert_fingerprint_sha256: z.string().regex(/^[0-9a-f]{64}$/),
    issuer_url: z.string().url(),
    status_list_base: z.string().url(),
    status: Status,
    valid_from: IsoDate,
    valid_until: IsoDate,
    successor_id: z.string().nullable(),
    status_history: z.array(StatusHistoryEntry),
    schema_authorizations: z.array(SchemaAuthorization),
    delegate_keys: z.array(SigningKey.extend({ purpose: z.string() })).optional(),
    authentic_source: z.any().optional(),
    /** ADR-0041 TI2: yalnız sandbox listesinde — kendi kendine açılmış test kurumu (gece sıfırlamasında silinir). */
    test_institution: z.boolean().optional(),
    /** ADR-0047 K2: kurumun ağın ortak iptal politikasına eklediği koşulların sayfası (ortak koşulları daraltamaz — WR2). */
    revocation_policy_uri: z.string().url().optional(),
    ...RegistrationData,
  })
  .passthrough();
export type Issuer = z.infer<typeof Issuer>;

/** Doğrulayıcının kalıcı kimliği olan alan adının liste biçimi: küçük harf/rakam/tire etiketler, noktayla ayrılmış; sonda nokta yok. */
export const DNS_NAME_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/;

export const RpScope = z
  .object({
    scope_id: z.string(),
    purpose: z.string(), // İngilizce (kanonik)
    /** Kullanıcıya gösterim için çeviriler (BCP 47 → metin), ör. { "tr-TR": "…" }; yoksa `purpose` gösterilir. */
    purpose_localized: z.record(z.string(), z.string()).optional(),
    vct: z.string(),
    claims: z.array(z.string()),
    valid_from: IsoDate,
    valid_until: IsoDate.nullable(),
    /** ADR-0024: bu kullanımın gizlilik politikası (cüzdan onay ekranında gösterilir — ARF RPA_10) */
    privacy_policy_uri: z.string().url().optional(),
    /**
     * ADR-0046 / ARF RPRC_17a: hizmet kimliği — kayıt sertifikasına (WRPRC) `service_id` olarak girer; yoksa `scope_id`. Bir
     * doğrulayıcının birden çok kullanımı aynı hizmette toplanabilir (gömülü açıklama politikası `(rp_id, service_id)` eşler).
     */
    service_id: z.string().min(1).max(256).optional(),
    /**
     * 0.7.4 (ADR-0026 / ETSI TS 119 475 Ek B.2.9, ARF RPRC_21): bu kullanımda istenen sunum biçimi — kayıt sertifikasının
     * `credentials` öğesi aynı biçimle yazılır (`dc+sd-jwt` → `vct_values` + `[öğe]`; `mso_mdoc` / `mso_mdoc_zk` →
     * `doctype_value` + `[ad alanı, öğe]`). AB cüzdanı isteği biçim + tür + yol ile karşılaştırır; biçim tutmazsa "fazla istek"
     * sayar. Yoksa `dc+sd-jwt`. Biçim kümesi kapalıdır (ADR-0013, ADR-0032).
     */
    format: z.enum(["dc+sd-jwt", "mso_mdoc", "mso_mdoc_zk"]).optional(),
    /** `format` mdoc ise öğelerin ad alanı (ör. `tamga.id.1`); mdoc biçiminde zorunlu. */
    mdoc_namespace: z.string().min(1).max(128).optional(),
    /**
     * ADR-0110 (IU1): bu kullanımı yürüten aracı doğrulayıcının kalıcı kimliği (`dns_name`, liste biçiminde). Alan YOKSA kullanım
     * aracısızdır — doğrulayıcı isteği kendi erişim sertifikasıyla imzalar; kökteki `uses_intermediaries` kullanıma miras kalmaz.
     * Varsa kullanım yalnız o aracıyla yapılır ve değer kökteki `uses_intermediaries` listesinde bulunur (yayıncı denetler).
     */
    via_intermediary: z.string().regex(DNS_NAME_RE).optional(),
  })
  .passthrough()
  .refine((s) => !s.format || s.format === "dc+sd-jwt" || !!s.mdoc_namespace, {
    message: "mdoc biçimli kullanımda mdoc_namespace zorunlu",
    path: ["mdoc_namespace"],
  });

/**
 * ADR-0012 K5 / ADR-0069: kapı (terminal) grubu — kayıtlı bir doğrulayıcının altında tanımlanır. `institution_id` grubun kapılarını
 * işleten kurum (aynı listedeki belge verenin `slug`'ı ya da doğrulayıcının `dns_name`'i): Tamga Verify terminal anahtarını yalnız
 * o kurum adına verir ve iptal eder (TG2). `allowed_policies` grubun kapı politikaları (`policy_id`). `cert_fingerprints`
 * sertifikalı kapı kimliği içindir (hazırlık; bugün kapı terminal anahtarıyla gelir — ADR-0065). Geri çekilmiş grup (`valid_until`
 * geçmiş) kaydı tarih için kalır; eski listelerde `institution_id` / `allowed_policies` olmayabilir (yayıncı etkin grupta ister).
 */
export const TERMINAL_GROUP_ID_RE = /^[a-z0-9-]{1,40}$/;
export const TerminalGroup = z
  .object({
    group_id: z.string().regex(TERMINAL_GROUP_ID_RE),
    institution_id: z
      .string()
      .regex(/^[a-z0-9.-]{3,253}$/)
      .optional(),
    label: z.string().max(160).optional(),
    allowed_policies: z.array(z.string().regex(/^[a-z0-9-]{1,64}$/)).optional(),
    cert_fingerprints: z.array(z.string().regex(/^[0-9a-f]{64}$/)).optional(),
    offline_allowed: z.boolean().optional(),
    valid_from: IsoDate,
    valid_until: IsoDate.nullable().optional(),
  })
  .passthrough();
export type TerminalGroup = z.infer<typeof TerminalGroup>;

export const RelyingParty = z
  .object({
    rp_id: z.string(),
    /**
     * ADR-0034: OpenID4VP istemci kimliği — `x509_hash:` + base64url(SHA-256(erişim sertifikası DER)) (HAIP 1.0 §5). Yayıncı
     * sertifikadan hesaplar; sertifika yenilenince değişir.
     */
    client_id: z.string().regex(/^x509_hash:[A-Za-z0-9_-]{43}$/),
    /**
     * ADR-0034: kalıcı kayıt kimliği — erişim sertifikasının SAN'ındaki alan adı. Sertifika yenilenince değişmez; takma ad (ADR-0031),
     * kopya ayrımı (WL5), aracı ilişkileri ve kayıt araçları bunu kullanır. Biçim (0.8.3; ADR-0075 uygulama notu): küçük harfli
     * etiketler, noktayla ayrılmış — sonda nokta, baştaki nokta ve boş etiket (`..`) yok; aynı ad iki ayrı yazımla (`a.example` /
     * `a.example.`) iki ayrı kimlik gibi yayımlanamasın.
     */
    dns_name: z.string().regex(DNS_NAME_RE),
    legal_name: z.string(),
    access_cert_fingerprint_sha256: z.string().regex(/^[0-9a-f]{64}$/),
    status: Status,
    registered_at: IsoDate,
    scopes: z.array(RpScope),
    status_history: z.array(StatusHistoryEntry),
    ...RegistrationData,
    /**
     * TS6 14–16: aracı ilişkisi (ADR-0017) — RP: kullandığı aracılar; aracı: hizmet verdiği RP'ler (`dns_name`, ADR-0034).
     * ADR-0110: hangi kullanımın hangi aracıyla yapıldığı kullanım kaydındadır (`scopes[].via_intermediary`); kök yalnız ilişkidir.
     */
    uses_intermediaries: z.array(z.string()).optional(),
    served_relying_parties: z.array(z.string()).optional(),
    /** ADR-0031 K4: site başına takma ad — `single` (varsayılan; kişi başına bir hesap) ya da `multiple` */
    pseudonyms: z.enum(["single", "multiple"]).optional(),
    /** ADR-0012 K5 / ADR-0069: bu doğrulayıcının altındaki kapı grupları (geçiş kartı, ADR-0012 B). */
    terminal_groups: z.array(TerminalGroup).optional(),
  })
  .passthrough();
export type RelyingParty = z.infer<typeof RelyingParty>;

export const NationalList = z
  .object({
    list_format_version: z.string(),
    list_type: z.literal("trusted_list"),
    environment: NetworkEnvironment.optional(),
    state_code: z.string().regex(/^[A-Z]{2}$/),
    version: z.number().int().nonnegative(),
    issued_at: IsoDate,
    next_update: IsoDate,
    previous_version_hash: z.string().nullable(),
    operator: Operator,
    root_cas: z.array(RootCa),
    issuers: z.array(Issuer),
    relying_parties: z.array(RelyingParty),
    national_schemas: z.array(SchemaEntry),
  })
  .passthrough();
export type NationalList = z.infer<typeof NationalList>;

/** IETF Token Status List bit sayıları (zincirdeki iptal listesi kaydının kabul ettiği küme). */
const StatusListBits = z
  .number()
  .int()
  .refine((b) => b === 1 || b === 2 || b === 4 || b === 8, {
    message: "bits must be 1, 2, 4 or 8",
  });

/** Zincirdeki liste kaydının boyut alanı `uint32`'dir (StatusListRegistry.registerList); daha büyük boyut yazılamaz. */
export const STATUS_LIST_MAX_SIZE = 0xffff_ffff;
/**
 * `bits` ve `size` birlikte gelir (biri tek başına anlamsızdır), `size × bits` 8'in katıdır (açılmış `lst` tam bayttır) ve `size`
 * zincirin kabul edeceği aralıktadır. Satırda ikisi de yoksa geçerlidir (eski satır).
 */
function checkBitsSize(v: { bits?: number; size?: number }, ctx: z.RefinementCtx, path: Array<string | number> = []) {
  if ((v.bits === undefined) !== (v.size === undefined)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [...path, v.bits === undefined ? "bits" : "size"],
      message: "bits and size go together",
    });
    return;
  }
  if (v.bits === undefined || v.size === undefined) return;
  if ((v.size * v.bits) % 8 !== 0)
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: [...path, "size"],
      message: "size × bits must be a multiple of 8",
    });
}
const ListSize = z.number().int().positive().max(STATUS_LIST_MAX_SIZE);

/** anchors.jsonl — her satır bir JWS; payload: */
export const AnchorBase = z.object({
  seq: z.number().int().nonnegative(),
  previous_hash: z.string().nullable(), // sha256:<hex> of previous raw JWS line
  ts: IsoDate,
});
export const AnchorStatusList = AnchorBase.extend({
  kind: z.literal("status_list"),
  list_id: z.string(),
  issuer_id: z.string(),
  list_uri: z.string().url(),
  content_hash: z.string(), // sha256:<hex> of the Status List Token bytes
  list_version: z.number().int().nonnegative(),
  published_at: z.string().datetime({ offset: true }), // RFC 3339 (iç inceleme K3: bozuk tarih D5'i atlatmasın)
  request_sig: z.string().optional(),
  /**
   * Listenin bit sayısı (`status_list.bits`) ve indeks kapasitesi (açılmış `lst` bayt × 8 / bits) — belirteçten okunur; zincirdeki
   * liste kaydı (`registerList`) bunları ister (ADR-0073 K1). Eski satırlarda yok; doğrulama kararına girmez. İkisi birlikte gelir,
   * `size × bits` 8'in katıdır, `size` ≤ `STATUS_LIST_MAX_SIZE` (birleşimde denetlenir: `Anchor`).
   */
  bits: StatusListBits.optional(),
  size: ListSize.optional(),
});
export const AnchorSchema = AnchorBase.extend({
  kind: z.literal("schema"),
  schema_id: z.string(),
  vct: z.string(),
  content_hash: z.string(), // SRI
});
export const AnchorHeartbeat = AnchorBase.extend({ kind: z.literal("heartbeat") });
/** `sha256:<hex>` — çapa satırlarındaki dosya özeti biçimi (yeni satır türleri bunu zorunlu tutar). */
const Sha256Tag = z.string().regex(/^sha256:[0-9a-f]{64}$/);
/**
 * ADR-0074 K4 (PJ5): kayıt sertifikası durum listesi (ADR-0068) her yayımlandığında bir satır. `list_uri` opak (S8);
 * `content_hash` imzalı listenin (statuslist+jwt) baytlarının SHA-256'sı; `list_version` yayıncının liste başına monoton sayacı.
 */
export const AnchorRegistrationStatus = AnchorBase.extend({
  kind: z.literal("registration_status"),
  list_uri: z.string().url(),
  content_hash: Sha256Tag,
  list_version: z.number().int().positive(),
  published_at: z.string().datetime({ offset: true }),
});
/** ADR-0066 / ADR-0074 K4: liste görünümleri (ETSI XML, LoTE) — görünüm ayrı liste değildir, sürümü kaynağın sürümüdür. */
export const ListViewFormat = z.enum(["etsi-tl-xml", "etsi-lote-json"]);
/** Görünüm dosyasının yayın kökündeki yolu, ör. `tl-tr.xml`, `lote/wallet-providers.jws` (`..` yok). */
const ListViewFile = z
  .string()
  .regex(/^[a-z0-9][a-z0-9._/-]{0,127}$/)
  .refine((f) => !f.split("/").includes(".."), { message: "path traversal" });
/** Görünümün kaynak listesi: `lotl` ya da `tl-<cc>`. */
const ListViewSource = z.string().regex(/^(lotl|tl-[a-z]{2})$/);
export const AnchorListView = AnchorBase.extend({
  kind: z.literal("list_view"),
  /** yayın kökündeki dosya yolu, ör. `tl-tr.xml`, `lote/wallet-providers.jws` (`..` yok) */
  file: ListViewFile,
  format: ListViewFormat,
  source_file: ListViewSource,
  source_version: z.number().int().positive(),
  /** dosyanın SHA-256'sı (XML için `.sha2` ile aynı değer) */
  content_hash: Sha256Tag,
});
/**
 * Kontrol noktası (TL12): günlük büyüdüğünde önceki satırlar `archive/anchors-<from>-<to>.jsonl` dosyasına taşınır (silinmez);
 * yeni günlüğün ilk satırı bu kayıttır. `previous_hash` = arşivdeki son satırın hash'i; zincir kesintisiz sürer.
 * Yükleyici ilk satır kontrol noktasıysa imzasına güvenir ve `seq`/`previous_hash`'ten devam eder; tam geçmiş
 * (replay, TL10) arşivleri kontrol noktalarının `archive.sha256` değeriyle doğrulayarak baştan yüklenir.
 */
export const AnchorCheckpoint = AnchorBase.extend({
  kind: z.literal("checkpoint"),
  archive: z.object({
    file: z.string(), // dist'e göre yol, ör. archive/anchors-0000000-0007125.jsonl
    sha256: z.string(), // sha256:<hex> — arşiv dosyasının bayt hash'i
    seq_from: z.number().int().nonnegative(),
    seq_to: z.number().int().nonnegative(),
    lines: z.number().int().positive(),
  }),
  /**
   * TL12 anlık durum: arşive giden satırların ürettiği SON durum — liste başına en son status çapası + şema çapaları.
   * Yükleyici arşivi okumadan durumu buradan kurar (yoksa arşiv öncesi çapalanmış listeler unutulur → D2 INDETERMINATE).
   * İmzalı satırın parçası olduğu için doğrulanmıştır. Zincir ortasındaki eski (durumsuz) kontrol noktası için opsiyonel.
   */
  state: z
    .object({
      status_lists: z.array(
        z
          .object({
            list_id: z.string(),
            issuer_id: z.string(),
            list_uri: z.string().url(),
            content_hash: z.string(),
            list_version: z.number().int().nonnegative(),
            published_at: z.string().datetime({ offset: true }),
            seq: z.number().int().nonnegative(),
            bits: StatusListBits.optional(),
            size: ListSize.optional(),
          })
          .superRefine((v, ctx) => checkBitsSize(v, ctx)),
      ),
      schemas: z.array(
        z.object({ schema_id: z.string(), content_hash: z.string(), seq: z.number().int().nonnegative() }),
      ),
      /** ADR-0074 K4: liste başına son kayıt sertifikası durum listesi satırı (eski kontrol noktalarında yok) */
      registration_status: z
        .array(
          z.object({
            list_uri: z.string().url(),
            content_hash: Sha256Tag,
            list_version: z.number().int().positive(),
            published_at: z.string().datetime({ offset: true }),
            seq: z.number().int().nonnegative(),
          }),
        )
        .optional(),
      /** ADR-0074 K4: dosya başına son görünüm satırı (eski kontrol noktalarında yok) */
      list_views: z
        .array(
          z.object({
            file: ListViewFile,
            format: ListViewFormat,
            source_file: ListViewSource,
            source_version: z.number().int().positive(),
            content_hash: Sha256Tag,
            seq: z.number().int().nonnegative(),
          }),
        )
        .optional(),
    })
    .optional(),
});
export const Anchor = z
  .discriminatedUnion("kind", [
    AnchorStatusList,
    AnchorSchema,
    AnchorHeartbeat,
    AnchorCheckpoint,
    AnchorRegistrationStatus,
    AnchorListView,
  ])
  .superRefine((a, ctx) => {
    if (a.kind === "status_list") checkBitsSize(a, ctx);
  });
export type Anchor = z.infer<typeof Anchor>;
