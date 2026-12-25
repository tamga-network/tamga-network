---
document_id: ADR-0092
title: "Yaş həddi `age_over_21`: şəxsiyyət sənədi və sürücülük vəsiqəsi məlumatı"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-11-20
last_updated: 2026-11-21
summary: >
  Şəxsiyyət sənədinin qapalı yaş həddi çoxluğuna 21 əlavə edilir: {15, 18, 21}. Sürücülük vəsiqəsi məlumatı da `age_over_18` ilə
  yanaşı `age_over_21` daşıyır; avtomobil icarəsi kimi sürücülük vəsiqəsi ilə aparılan yoxlamalar tək təqdimatda 21 yaşı soruşa
  bilsin deyə. Ad və məxfilik ADR-0064 ilə eynidir: ISO/IEC 18013-5 `age_over_NN` nümunəsi, iki formatda eyni ad, dəyər
  buraxılışda doğum tarixindən törədilir, seçici açıqlanır, doğum tarixi açılmır, siyasətlər tək hədd istəyir. ZK nüsxəsi
  dəyişmir (15 və 18). Əvvəl verilmiş sənədlər sahəni yenidən veriləndə alır (ADR-0029). Qəbul: 2026-11-20.
domain: Identity
related: ["[[ADR-0011]]", "[[ADR-0026]]", "[[ADR-0029]]", "[[ADR-0032]]", "[[ADR-0039]]", "[[ADR-0043]]", "[[ADR-0044]]", "[[ADR-0064]]", "[[ADR-0089]]", "[[FW-RB-0003]]", "[[SPEC-ID-0003]]"]
translation_of: ADR-0092
source_version: "1.0.0"
---

# Qısaca

Şəxsiyyət sənədi və sürücülük vəsiqəsi məlumatı artıq "21 yaşdan yuxarıdırmı" sualına da bəli/xeyr cavabı verir: `age_over_21`.
Bir çox ölkədə 21 mühüm həddir (avtomobil icarəsi, bəzi ölkələrdə alkoqol). Yoxlayan tərəf yalnız bəli/xeyr görür; doğum tarixi
paylaşılmır. Yaş hədləri yenə qapalı çoxluqdur; bundan sonrakı hədd də ayrıca qərarla əlavə edilir.

# Kontekst

- **Bu gün.** Şəxsiyyət sənədi (`urn:tamga:id:IdentityAttestation:1`, [[ADR-0011]]) iki törəmə yaş sahəsi daşıyır: `age_over_15`
  və `age_over_18`; çoxluq qapalıdır və yeni hədd yalnız ADR ilə əlavə edilir ([[ADR-0064]] K2). Sürücülük vəsiqəsi məlumatı
  (`urn:tamga:id:DrivingLicenceAttestation:1`, [[ADR-0039]]) yalnız `age_over_18` daşıyır.
- **Ehtiyac.** 21 yaş avtomobil icarəsində və bəzi ölkələrdə alkoqol satışında istifadə edilən geniş yayılmış həddir; ISO/IEC
  18013-5 sürücülük vəsiqəsi də `age_over_21`-i məlum element kimi istifadə edir. Sandbox-dakı nümunə avtomobil icarəsi yoxlayan
  tərəfi bu gün 18-i soruşmağa məcbur qalır.
- **Tək təqdimat, tək sənəd.** Yoxlayan tərəf bir təqdimatda tək sənəd yoxlayır. Avtomobil icarəsi sürücülük vəsiqəsi
  məlumatını istəyir; yaş sualına eyni sənəddə cavab verilə bilməsi üçün həddin sürücülük vəsiqəsi məlumatında da olması
  lazımdır.
- **Layihə rəhbərliyinin istiqaməti (2026-11-20):** 21 əlavə edilsin; başqa hədlər (məs. 13, 16, 65) ehtiyac yarandıqda ayrıca
  əlavə edilir.

# Qərar

## K1 — `age_over_21` şəxsiyyət sənədində

- Şəxsiyyət sənədi `age_over_21` (boolean) daşıyır: SD-JWT VC-də claim, mdoc-da `tamga.id.1` ad sahəsində element, iki formatda
  eyni ad.
- Törətmə qaydası `age_over_18` ilə eynidir ([[ADR-0064]] K1): şəxsiyyət xidmətinin saatına görə UTC təqvim günü; şəxs 21-ci
  doğum gününün başladığı gün həddi keçir; 29 fevralda doğulanlar uzun olmayan illərdə 1 martda. 21 yaşdan kiçik şəxsdə dəyər
  `false`-dur. Nüsxələr yenilənərkən yenidən hesablanır ([[ADR-0089]]).
- Sahə seçici açıqlanır (`sd: always`), törəmə sahələr siyahısındadır, sxemdə məcburi deyil.
- Şəxsiyyət sənədinin hədd çoxluğu: **{15, 18, 21}**. Yeni hədd yenə yalnız ADR ilə əlavə edilir.

## K2 — `age_over_21` sürücülük vəsiqəsi məlumatında

- Sürücülük vəsiqəsi məlumatı `age_over_18` ilə yanaşı `age_over_21` daşıyır; ad, kodlaşdırma və törətmə qaydası K1 ilə
  eynidir, dəyər kartdakı doğum tarixindən törədilir ([[ADR-0039]] K3).
- Sürücülük vəsiqəsi məlumatının hədd çoxluğu: **{18, 21}**; qapalıdır, yalnız ADR ilə dəyişir. [[ADR-0064]] K2-dəki
  "sürücülük vəsiqəsi məlumatı yalnız `age_over_18` daşıyır" müddəası bu qərarla dəyişir.

## K3 — Məxfilik və siyasətlər

- Məxfilik [[ADR-0064]] K3 ilə eynidir: hər hədd ayrıca açıqlanır, cüzdan yalnız istənilən həddi göstərir, doğum tarixi açılmır.
- Şəbəkənin siyasətləri tək hədd istəyir; iki həddi birlikdə istəmək yaş aralığını üzə çıxarır. 21 yaşı soruşan siyasət 18-i
  ayrıca istəmir.
- **Dəyişiklik qeydi (2026-11-21, layihə rəhbərliyi):** avtomobil icarəsində aşağı yaş həddi ölkədən ölkəyə dəyişir (Türkiyədə
  18, bəzi ölkələrdə 21). Tamga Verify-da iki siyasət var: `car-rental-driving-18` və `car-rental-driving-21`; hər biri tək hədd
  istəyir. Köhnə `car-rental-driving` ləğv edildi; sandbox-dakı `car-rental-driving-1` əhatəsinin müddəti bitdi, yerinə
  `car-rental-driving-18-1` və `car-rental-driving-21-1` gəldi (sandbox-dakı nümunə avtomobil icarəsi yoxlayan tərəfi 21-dən
  istifadə edir). Real şəbəkədə avtomobil icarəsi əhatəsi yoxdur: Tamga Verify-ın tanıtım qeydi `car-rental-driving-1`
  2026-10-04-də başa çatmışdı; ilk variantda bu müddəti keçmiş qeyd səhvən 21-ə çevrilmişdi, köhnə mətninə qayıtdı. Aşağıdakı
  ilk variant tarixçədir.
- İlk variant: bu qərar yeni ümumi siyasət açmır. Tamga Verify-ın avtomobil icarəsi siyasəti (`car-rental-driving`) 18 əvəzinə
  21-i soruşur; real şəbəkə və sandbox qeydlərindəki `car-rental-driving-1` əhatəsi buna uyğun yenilənir. Əhatənin adı dəyişmir:
  inkişaf mərhələsində qeydlər yerində düzəldilir ([[ADR-0029]]); əhatənin qeydiyyat sertifikatı yeni sahə çoxluğu ilə yenidən
  yaradılır ([[ADR-0026]]).

## K4 — ZK nüsxəsi dəyişmir

- ZK nüsxəsi ([[ADR-0044]]) bu gün olduğu kimi `age_over_18` və `age_over_15` daşıyır; `age_over_21` əlavə edilmir. Bərabərlik
  sxemi 21-i də sübut edə bilər ([[ADR-0064]] K4); ZK nüsxəsinə əlavə edilməsi ayrı bir işdir.

## K5 — Keçid yoxdur

- Növ, `vct`, mdoc docType və ad sahəsi dəyişmir. Sxem metadata-sı inkişaf mərhələsi qaydası ilə yerində düzəldilir
  ([[ADR-0029]]); `vct#integrity` dəyəri dəyişir.
- Əvvəl verilmiş sənədlər `age_over_21` daşımır; şəxs sənədi yenidən alanda və ya nüsxəsi yenilənəndə sahə gəlir. Keçid kodu
  yazılmır.

# Nəzərdən keçirilən seçimlər

| Seçim | Nəticə | Səbəb |
|---|---|---|
| **21-i şəxsiyyət sənədinə və sürücülük vəsiqəsi məlumatına əlavə etmək** | **qəbul** | Geniş yayılmış hədd; avtomobil icarəsi tək təqdimatda sürücülük vəsiqəsi ilə soruşa bilər. |
| Yalnız şəxsiyyət sənədinə əlavə etmək ([[ADR-0064]] kimi) | rədd | Avtomobil icarəsi sürücülük vəsiqəsini istəyir; bir təqdimatda tək sənəd yoxlanılır, 21 soruşula bilməz. |
| 13, 16, 21 və 65-i birlikdə əlavə etmək | təxirə salındı | Bu gün ehtiyac yalnız 21-dir; hər hədd açıqlana bilən sahə və baxım deməkdir. Ehtiyac yarandıqda ayrıca ADR. |
| Yoxlayan tərəfin doğum tarixindən hesablaması | rədd | Doğum tarixi açılır; yaş yoxlamasında ən az məlumat prinsipinə ziddir. |

# Dəyişməzlər

| Kod | Qayda |
|---|---|
| YE4 | Şəxsiyyət sənədinin yaş həddi çoxluğu {15, 18, 21}, sürücülük vəsiqəsi məlumatınınkı {18, 21}-dir; hər ikisi qapalıdır və yalnız ADR ilə dəyişir. Sahələr ISO/IEC 18013-5 `age_over_NN` adı ilə, iki formatda eyni adla, buraxılışda doğum tarixindən törədilib seçici açıqlanır. |

# Nəticələr

- Sxem kataloqu: şəxsiyyət sənədi və sürücülük vəsiqəsi məlumatı növlərinə `age_over_21` (`packages/schemas`).
- Şəxsiyyət xidməti: şəxsiyyət sənədində, sürücülük vəsiqəsi məlumatında və yeniləmədə törətmə.
- Tamga Verify: avtomobil icarəsi siyasətləri 18 və 21 (2026-11-21 qeydi); sandbox qeydlərindəki əhatələr.
- Cüzdan: sahə adı (tr, en, tk).
- Sənədlər: şəxsiyyət qaydalar kitabı ([[FW-RB-0003]]) və bələdçilər.
- Sonrakı iş: ZK nüsxəsində 21; başqa hədlər ehtiyac yarandıqda ayrıca ADR ilə.

# Status

**Accepted — 2026-11-20** (layihə rəhbərliyinin təsdiqi; hərfi sitat xüsusi təsdiq qeydindədir). DECISIONS: D-ID-19. YE4
məcburidir; [[ADR-0064]] K2-nin sürücülük vəsiqəsi müddəası bu qərarla dəyişdi.
