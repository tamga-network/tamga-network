---
document_id: ADR-0094
title: "Sandbox-da təmsili PID provayderləri: Aİ PID formatı, ölkə başına xarici provayder siyahısı"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-11-21
last_updated: 2026-11-21
summary: >
  Sandbox-da Türkiyə, Azərbaycan və Qazaxıstan adından üç təmsili milli şəxsiyyət orqanı Aİ PID qaydalar kitabı formatında şəxsin
  şəxsiyyət sənədini (PID) verir: SD-JWT VC (urn:eudi:pid:1) və mdoc (eu.europa.ec.eudi.pid.1). Aİ-də olduğu kimi PID
  provayderləri etibar siyahısında deyil, ayrı bir provayder siyahısında (ETSI TS 119 602 LoTE) elan edilir: hər ölkə üçün bir
  siyahı, sandbox LOTL-ında ADR-0036 xarici siyahı göstəricisi ilə. Yoxlayan tərəfin kodu dəyişmir (ADR-0036 K5 yolu). Real
  şəbəkədə PID provayderi yoxdur; TL8 və Tamga şəxsiyyət sənədi (ADR-0011) dəyişmir. Qəbul: 2026-11-21.
domain: Identity
related: ["[[ADR-0011]]", "[[ADR-0036]]", "[[ADR-0038]]", "[[ADR-0045]]", "[[ADR-0092]]", "[[ADR-0093]]", "[[SPEC-TRUST-0001]]", "[[FW-RB-0003]]"]
translation_of: ADR-0094
source_version: "1.0.0"
---

# Qısaca

Avropada şəxsin rəqəmsal şəxsiyyəti (PID) dövlətin təyin etdiyi şəxsiyyət orqanından gəlir və qurumlar şəxsi bu sənədlə tanıyır.
Tamga şəbəkəsində bu gün dövlət PID provayderi yoxdur; əvəzində Tamga-nın müvəqqəti şəxsiyyət sənədi var ([[ADR-0011]]). Bu
qərar real şəbəkəyə toxunmadan sandbox-da Aİ-nin qurduğu düzəni başdan sona göstərməyi təklif edir: üç təmsili milli şəxsiyyət
orqanı Aİ PID formatında şəxsiyyət sənədi verir, Aİ-dəki kimi ayrı bir provayder siyahısında elan edilir, sandbox-dakı bank və
otel şəxsi bu sənədlə də tanıyır.

# Kontekst

- **Aİ düzəni.** PID provayderlərini üzv dövlət bildirir; Komissiya onları ETSI TS 119 602 formatında ayrı bir provayder
  siyahısında (LoTE, "PID providers") dərc edir. PID-in formatı Aİ PID qaydalar kitabındadır: SD-JWT VC `urn:eudi:pid:1` və ISO
  mdoc `eu.europa.ec.eudi.pid.1`. Cari qaydalar kitabında yaş atributları (`age_over_NN`) yoxdur; yaş üçün ayrıca yaş yoxlaması
  sənədi istifadə edilir.
- **Tamga bu gün.** Real şəbəkədə PID provayderi yoxdur: milli siyahıların `pid_providers[]` sahəsi boşdur
  (SPEC-TRUST-0001/TL8). Şəxsiyyət üçün Tamga-nın müvəqqəti şəxsiyyət sənədi (`urn:tamga:id:IdentityAttestation:1`,
  [[ADR-0011]]) var; sahə adları Aİ PID-i ilə eynidir ([[ADR-0045]]). Yoxlayan tərəf xarici siyahılardakı PID provayderlərini
  onsuz da tanıyır ([[ADR-0036]] K5): xarici növ (B2), xarici əhatə (C), xarici ləğv imzalayanı (D). Sandbox LOTL-ında bunun bir
  nümunəsi var: OpenID uyğunluq testinin sınaq PID imzalayanı (`oidf-test-pid`).
- **Sandbox nümayiş şəbəkəsi.** Ad siyahısında (layihə rəhbərliyinin təsdiqi, 2026-11-19) üç PID provayderi var: "Milli
  Şəxsiyyət Orqanı — Türkiyə / Azərbaycan / Qazaxıstan (təmsili)", ünvanları `pid-tr`, `pid-az`, `pid-kz`. Sandbox-da 74 uydurma
  şəxs və TR, AZ, KZ ölkə siyahıları var ([[ADR-0093]]). Layihə rəhbərliyinin istiqaməti: Aİ PID formatı; qurumlar şəxsi PID ilə
  də tanıyır; əvvəl ADR.

# Qərar

## K1 — Yalnız sandbox

Qərar yalnız sandbox üçündür ([[ADR-0038]]). Real şəbəkədə PID provayderi yoxdur və bu qərar onu dəyişmir: TL8 olduğu kimi
qalır, milli siyahıların `pid_providers[]` sahəsi boşdur, real LOTL-a xarici PID siyahısı əlavə edilmir. Real şəbəkəyə dövlət
PID-inin daxil olması ayrı bir qərardır.

## K2 — Üç təmsili milli şəxsiyyət orqanı

Sandbox-da üç PID provayderi: Milli Şəxsiyyət Orqanı — Türkiyə (`pid-tr`), Azərbaycan (`pid-az`), Qazaxıstan (`pid-kz`), hamısı
"(təmsili)". "(TEST)" işarəsi sistem tərəfindən qoyulur (SB4). Operator "Tamga Network Sandbox (TEST)"-dir; hər qeyddə adından
işlədilən dövlətin iştirak etmədiyi və təsdiqləmədiyi yazılır ([[ADR-0093]] UL3 ilə eyni ifadə forması). Bir orqan yalnız öz
ölkəsinin uydurma şəxslərinə sənəd verir.

## K3 — Dərc: ölkə başına bir provayder siyahısı

Aİ-dəki kimi PID provayderləri etibar siyahısında deyil, ayrı bir provayder siyahısında elan edilir: hər orqan üçün bir ETSI TS
119 602 LoTE. Sandbox LOTL-ı hər birini [[ADR-0036]] K1 göstəricisi ilə göstərir:

| Sahə | Dəyər |
|---|---|
| `list_id` | `sandbox-pid-tr`, `sandbox-pid-az`, `sandbox-pid-kz` (adlar layihə rəhbərliyi tərəfindən təsdiqlənib, 2026-11-21) |
| `territory` | `TR`, `AZ`, `KZ` |
| `format` | `etsi-lote-json` |
| `signing_keys` | siyahının öz imzalayanı (sandbox PKI-sında, ölkə siyahısı imzalayanlarından və LOTL imzalayanından ayrı) |
| `scope.entity_kinds` | `["pid_provider"]` |
| `scope.vct` | `["urn:eudi:pid:1", "eu.europa.ec.eudi.pid.1"]` |
| `scope.category` / `assurance` / `class` | `IDENTITY` / `I3` / `PUB` |
| `scope.recognized_by` | `["TR", "AZ", "KZ"]` (sandbox-dakı qarşılıqlı tanınma kimi) |
| `approval` | layihə rəhbərliyinin təsdiqi və tarixi (FD4) |

Dərc edən siyahıları sandbox mənbəyindən yaradır və imzalayır; nüsxəsi `external/<list_id>.jws`-dədir (ADR-0036 K1). LOTL-dakı
ölkə yerinin `pid_provider` rolu dəyişmir (RESERVED); bağ xarici siyahının `territory` sahəsi ilə qurulur.

## K4 — Ayrı test kökləri

Hər orqanın öz test kökü, sənəd imza sertifikatı və ləğv siyahısı sertifikatı var (sandbox PKI-sı). Bunlar Tamga sandbox kökünə
bağlanmır: bir sənəd həm Tamga qurumu, həm xarici provayder kimi müəyyən edilə bilməsin (`oidf-test-pid` ilə eyni yol). Provayder
siyahısı orqanın test kökünü xidmət sertifikatı kimi göstərir. Test köklərinin şəxsi açarı serverə getmir; sənəd imza açarları
sandbox qurumlarınınkı kimi serverdədir (kənarlaşma S-1, yalnız sandbox).

## K5 — Sənəd: Aİ PID qaydalar kitabı

İki format: SD-JWT VC `urn:eudi:pid:1` (iç-içə seçici açıqlama: `address{…}`, `nationalities[]`; [[ADR-0036]] K6) və mdoc
`eu.europa.ec.eudi.pid.1`. Sahələr qaydalar kitabındakı adlarla, şəbəkənin xarici növ tərifinə (`packages/schemas` xarici
sxemləri) uyğundur. Dəyərlər uydurma şəxslərdən gəlir; şəxsi idarəetmə nömrəsi qəsdən etibarsızdır. Yaş atributları yoxdur
(qaydalar kitabı); yaş sualları Tamga şəxsiyyət sənədində və sürücülük vəsiqəsi məlumatında qalır ([[ADR-0092]]). Sənədin ləğv
siyahısı var (Token Status List; mdoc üçün CWT formatı).

## K6 — Sənədin verilməsi

PID-i platformanın sandbox xidmətləri verir (mühəndislik təklifi: host edilən sənəd verənin üç sandbox tenantı; dəqiq yer kodda
müəyyən edilir). Şəxsiyyət sübutu aparılmır: sandbox-ın saxta şəxsiyyət səhifəsindəki kimi şəxs siyahıdan seçilir. Sənəd alma
axını OpenID4VCI-dır; cüzdan sübutu qaydaları digər sandbox sənədləri ilə eynidir.

## K7 — Yoxlama

Yoxlayan tərəfin kodu dəyişmir: [[ADR-0036]] K5 yolu istifadə edilir. Sandbox-dakı şəxsiyyət soruşan yoxlayan tərəflərin
siyasətləri (Sikke Bank, Gecekonak Otel) Tamga şəxsiyyət sənədinə əlavə olaraq PID-i də qəbul edir; şəxs hansını göstərəcəyini
cüzdanda seçir. Yoxlayan tərəfin nəticəsində qurum xarici provayder kimi görünür (`issuer.state_code` siyahının `territory`-si).

## K8 — Cüzdan

Cüzdan imzalı LOTL-da sabitlənmiş bir provayder siyahısındakı PID provayderindən sənəd alır və göstərir. Lazım gələrsə cüzdan
nüvəsində sənəd alma tərəfi əlavə edilir (xarici provayderin sənəd alarkən tanınması; ADR-0036 K5-in alma istiqaməti). Paket
versiyası və cüzdan yığması ayrıca təsdiqdir.

## K9 — Tamga şəxsiyyət sənədi ilə əlaqə

Tamga şəxsiyyət sənədi ([[ADR-0011]]) olduğu kimi qalır; PID onun yerinə keçmir və sandbox-da ikisi yan-yana durur. Real
şəbəkədə dövlət PID-i gələndə Tamga şəxsiyyət sənədinin `successor_id` ilə əvəzlənməsi (TL8) ayrı qərardır.

# Əsaslandırma / alternativlər

- **Milli siyahıda `pid_providers[]` doldurmaq — rədd edildi.** TL8-i və siyahı formatını dəyişir, yoxlayan tərəfdə yeni bir
  müəyyənetmə yolu tələb edir; Aİ də PID provayderlərini etibar siyahısında deyil, ayrı provayder siyahısında dərc edir.
- **Üç orqan üçün tək ortaq siyahı — ikinci seçim.** Aİ-də Komissiya bütün PID provayderlərini tək siyahıda dərc edir; bu da
  tətbiq edilə bilər. Ölkə başına siyahı təklif edilir, çünki hər ölkənin öz provayderini bildirdiyi düzəni və bir siyahının
  köhnəlməsinin yalnız həmin ölkəyə təsir etməsini (FD3) daha aydın göstərir. Layihə rəhbərliyi tək siyahını seçərsə yalnız K3
  dəyişir.
- **Orqan sertifikatlarını Tamga sandbox kökünə bağlamaq — rədd edildi.** Eyni sənəd iki yoldan müəyyən edilə bilən hala gəlir.
- **Tamga şəxsiyyət sənədini "PID" adlandırmaq — rədd edildi.** [[ADR-0011]] K1: Tamga PID provayderi deyil.
- **Yaş sahələrini PID-ə əlavə etmək — rədd edildi.** Cari qaydalar kitabında yoxdur; əlavə etmək Aİ formatından kənarlaşmaq
  olar.

# Dəyişməzlər

| Kod | Qayda |
|---|---|
| PP1 | PID provayderi yalnız sandbox-da mövcuddur; real şəbəkənin LOTL-ında xarici PID siyahısı, milli siyahılarında `pid_providers[]` qeydi yoxdur (TL8). |
| PP2 | Təmsili PID provayderi sandbox LOTL-ında yalnız bir ETSI TS 119 602 provayder siyahısı ilə (ADR-0036 K1) göstərilir; qeydində dövlətin iştirak etmədiyi yazılır. |
| PP3 | Təmsili orqanın sertifikatları Tamga sandbox kökünə bağlanmır; öz test kökünə bağlanır. |
| PP4 | PID Aİ PID qaydalar kitabı formatındadır (`urn:eudi:pid:1`, `eu.europa.ec.eudi.pid.1`); dəyərlər uydurmadır, şəxsi idarəetmə nömrəsi etibarsızdır. |
| PP5 | PID Tamga şəxsiyyət sənədinin yerinə keçmir; sandbox siyasətləri ikisini seçim kimi qəbul edir. |

# Açıq suallar — qəbulla həll edildi (2026-11-21)

1. Ölkə başına bir provayder siyahısı (tək ortaq siyahı deyil).
2. Siyahı adları `sandbox-pid-tr`, `sandbox-pid-az`, `sandbox-pid-kz`.
3. PID-i Sikke Bank və Gecekonak Otel qəbul edir (şəxsiyyət soruşanlar); yaş soruşan yoxlayan tərəflər dəyişmir.

# Status

**Accepted — 2026-11-21** (layihə rəhbərliyinin təsdiqi; hərfi sitat xüsusi təsdiq qeydindədir). DECISIONS: D-ID-20. PP1–PP5
məcburidir. Tətbiq sırası: sandbox PKI (üç test kökü) → dərc edən (provayder siyahıları) → sənəd verən (PID) → yoxlayan tərəf
siyasətləri → cüzdan (lazım gələrsə, ayrıca paket versiyası ilə).

**Tətbiq qeydləri (2026-11-21).**

- K3: hər siyahının imzalayanı özü tərəfindən imzalanmış `pid-<cc>-list-signer`-dir; dərc edən siyahıları
  `pid-providers.source.json`-dan hər dərcdə yenidən yaradıb imzalayır, dərc ünvanına (`external-src/`) və yoxlanmış nüsxə
  qovluğuna (`external/`) yazır — özünün host etdiyi siyahı olduğu üçün `external-fetch` gözlənilmir. Test kökü siyahıda sənəd
  vermə xidmətinin, `pid-<cc>-status` ləğv xidmətinin sertifikatıdır. Siyahının sıra nömrəsi zamandan asılıdır və geri getmir
  (nüsxə silinsə belə oxuyucunun geri qaytarma yoxlaması ilişmir).
- K6: host edilən sənəd verəndə üç sandbox tenantı (`pid-tr`, `pid-az`, `pid-kz`; yalnız sandbox şəbəkəsində açılır); mənbə
  uydurma şəxslər faylıdır, orqan yalnız öz ölkəsinin şəxsinə verir. Ləğv siyahısı lövbərlənmir; iki PID siyasəti siyahını
  yoxlama anında, yalnız provayder siyahısındakı ləğv serverindən yükləyir. K5-in mdoc nüsxəsi də verilir (2026-11-22): eyni
  tokenlə ikinci konfiqurasiya (`eu.europa.ec.eudi.pid.1`, əhatə SD-JWT ilə eyni), eyni açara eyni ləğv indeksi, tək qeyd (ləğv
  iki formatı birlikdə bağlayır); mdoc nüsxələri ləğv siyahısının CWT təsvirinə bağlıdır. Cüzdan nüvəsi mdoc konfiqurasiyasını
  növün mdoc adı ilə tapır və iç-içə ünvanı müqayisə edir.
- K7: sorğu başına tək qeydiyyat sertifikatı gedir (ETSI TS 119 472-2) və bir qeydiyyatlı istifadə tək növdür; buna görə seçim
  tək sorğuda iki növ deyil, yoxlayan tərəfin səhifəsində iki ssenaridir (Tamga şəxsiyyət sənədi ilə / PID ilə:
  `bank-account-opening-pid`, `hotel-check-in-pid`, qeyddə ayrı istifadə). Yoxlama addımları dəyişmədi; yalnız nəticədəki
  `issuer.state_code` xarici qurumda artıq xarici siyahının `territory`-sidir (əvvəl siyasətin ölkəsi idi).
- K8: cüzdan nüvəsi alma istiqamətini (zəncir xarici siyahıdakı lövbərə, növ siyahının əhatəsində) və sənədin öz ləğv statusunu
  (imzalayan xarici siyahıdakı ləğv xidməti) qazandı; paket dərci və cüzdan yığması ayrıca təsdiqlərdir.
