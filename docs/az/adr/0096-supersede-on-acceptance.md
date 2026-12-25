---
document_id: ADR-0096
title: "Şəxsiyyət sənədi yenilənəndə köhnə qeydin ləğvi, yeni sənədin cüzdana əlavə edildiyi bildirildikdə"
status: Withdrawn
review_status: Draft
version: 0.1.0
created: 2026-11-23
last_updated: 2026-12-09
summary: >
  Bu gün şəxsiyyət xidməti eyni şəxsiyyət vəsiqəsi və ya pasport üçün yeni şəxsiyyət sənədi verdiyi anda əvvəlki aktiv qeydi (və
  ona bağlı sürücülük vəsiqəsi məlumatını, ADR-0039) ləğv edir. Şəxs cüzdanın ilkin baxışında "Əlavə etmə" desə yeni sənəd
  silinir, köhnəsi də etibarsız olmuşdur. Təklif: şəxsiyyət xidməti OpenID4VCI bildiriş ucunu (notification endpoint) açır;
  əvvəlki qeyd yalnız cüzdan "əlavə edildi" (credential_accepted) bildirdikdə ləğv edilir; "silindi" və ya "uğursuz" bildirilərsə
  yeni qeyd ləğv edilir, köhnəsi qalır. Bildiriş gəlməzsə əvvəlki qeyd 24 saat sonra bugünkü kimi ləğv edilir. Tətbiq mağazaya
  çıxışdan əvvəl.
domain: Identity
related: ["[[ADR-0039]]", "[[ADR-0059]]", "[[SPEC-PROTO-0001]]", "[[SPEC-ID-0003]]", "[[SPEC-WALLET-0001]]"]
translation_of: ADR-0096
source_version: "0.1.0"
---

# Qısaca

Şəxsiyyət sənədi yenilənəndə köhnə qeyd yeni sənəd cüzdana həqiqətən əlavə edildikdə ləğv edilsin. Cüzdan bunu standart
OpenID4VCI bildirişi ilə deyir. Bildiriş heç gəlməzsə müddət məhduddur: 24 saat sonra bugünkü qayda tətbiq edilir.

# Kontekst

Şəxsiyyət xidməti eyni sənəd (eyni sənəd xülasəsi, `doc_hash`) üçün tək aktiv şəxsiyyət qeydi saxlayır: yeni qeyd verildiyi anda
əvvəlki aktiv qeyd `re-issuance` səbəbi ilə ləğv edilir; əvvəlki şəxsiyyətə bağlı sürücülük vəsiqəsi məlumatı da ləğv olunur
(ADR-0039). Cüzdan isə sənədi saxlamazdan əvvəl şəxsə ilkin baxış göstərir (ISSU_11) və şəxs "Əlavə etmə" deyə bilər; o zaman
yeni sənəd və açarları silinir. Nəticə: şəxs yeni sənədi rədd etdikdə köhnə sənədi də etibarsız olmuşdur. Cüzdanın mətni bunu
2026-11-23-dən bəri açıq deyir (müvəqqəti həll). Layihə rəhbərliyinin istiqaməti: köhnə qeydin ləğvi şəxsin yeni sənədi qəbul
etdiyi ana təxirə salınsın.

OpenID4VCI 1.0 bu hal üçün bildiriş ucunu müəyyən edir: sənəd cavabı `notification_id` daşıyır; cüzdan sənədi saxladıqdan və ya
saxlamaqdan imtina etdikdən sonra eyni giriş tokeni ilə `credential_accepted`, `credential_deleted` və ya `credential_failure`
göndərir.

# Təklif olunan qərar

- **K1 — Bildiriş ucu.** Şəxsiyyət xidməti metadata-sında `notification_endpoint` dərc edir; şəxsiyyət sənədi cavabı
  `notification_id` daşıyır (bir vermə əməliyyatının bütün nüsxələri üçün tək identifikator). Sorğu sənədi alan giriş tokeni ilə
  və eyni DPoP açarı ilə autentifikasiya edilir; başqa tokenlə və ya başqa qeydə aid `notification_id` ilə gələn sorğu rədd
  edilir. Bildiriş bir dəfə emal edilir.
- **K2 — Əvvəlki qeydin ləğvi qəbula bağlanır.** Yeni qeyd veriləndə əvvəlki aktiv qeyd dərhal ləğv edilmir; "təhvil gözləyir"
  kimi işarələnir. `credential_accepted` gələndə əvvəlki qeyd `re-issuance` səbəbi ilə ləğv edilir (ADR-0039-dakı bağlı
  sürücülük vəsiqəsi məlumatı da eyni anda).
- **K3 — Rədd edilən yeni qeyd.** `credential_deleted` və ya `credential_failure` gələndə yeni qeyd ləğv edilir (səbəb:
  `holder-declined`); əvvəlki qeyd aktiv qalır.
- **K4 — Bildiriş gəlməzsə.** 24 saat ərzində bildiriş gəlməzsə əvvəlki qeyd bugünkü kimi ləğv edilir. Beləliklə eyni sənəd üçün
  iki aktiv qeyd ən çox 24 saat yan-yana durur; tək aktiv qeyd qaydası bu müddətlə məhdud olaraq yumşalır.
- **K5 — Cüzdan.** Cüzdan sənəd cavabında `notification_id` varsa ilkin baxış qərarından sonra bildirişi göndərir: saxlanıbsa
  `credential_accepted`, "Əlavə etmə" və ya nüsxə uyğunsuzluğunda `credential_deleted`. Bildiriş göndərilə bilməzsə yenidən
  cəhd edilir; sənədin saxlanma nəticəsi bildirişdən asılı deyil.
- **K6 — Əhatə.** Yalnız şəxsiyyət xidmətinin şəxsiyyət sənədi. Qurumların sənədləri bu qərardan təsirlənmir.

# Əsaslandırma / alternativlər

| Seçim | Vəziyyət | Səbəb |
|---|---|---|
| Bugünkü qayda + açıq mətn | müvəqqəti | Şəxs məlumatlandırılır, lakin yeni sənədi rədd edən şəxs köhnə sənədini itirir |
| Bildiriş ucu, qəbulda ləğv (bu təklif) | təklif edildi | Standart OpenID4VCI vasitəsi; şəxsin qərarı serverə çatır; müddət həddi tək aktiv qeyd qaydasını qoruyur |
| Bildiriş gəlməzsə köhnə qeydi heç ləğv etməmək | rədd | Hücumçu bildiriş göndərməyərək eyni sənəd üçün iki aktiv qeyd saxlaya bilərdi |
| Bildiriş gəlməzsə yeni qeydi ləğv etmək | rədd | Sənədi saxlayıb oflayn qalan şəxsin yeni sənədi etibarsız olardı |

# Təklif olunan qaydalar (qəbul edilərsə məcburi cədvələ köçürülür)

| Kod | Qayda |
|---|---|
| SA1 | Şəxsiyyət sənədi yenilənəndə əvvəlki aktiv qeyd yalnız `credential_accepted` bildirişi ilə və ya 24 saatlıq müddət bitəndə ləğv edilir. |
| SA2 | Bildiriş yalnız sənədi alan giriş tokeni və DPoP açarı ilə qəbul edilir; bir dəfə emal edilir. |
| SA3 | `credential_deleted` / `credential_failure` yeni qeydi ləğv edir, əvvəlki qeydi aktiv saxlayır. |

# Status

**Withdrawn — 2026-12-09** (layihə rəhbərliyi). Təklifin ilkin şərti — şəxsiyyət xidmətinin eyni sənəd üçün yeni şəxsiyyət sənədi
verməsi — [[ADR-0098]]-dən sonra qalmadı: real şəbəkədə şəxsiyyət sənədi verilmir, sandbox-da yalnız nümunə şəxs var. Real bir
şəxsiyyət yolu ayrıca qərarla açılanda mövzu lazım gələrsə yeni bir ADR ilə nəzərdən keçirilir. Aşağıdakı mətn tarixidir.

**Proposed — 2026-11-23.** Yoxlama tapıntısı (yeni sənədi rədd etmək köhnə şəxsiyyəti ləğv etdirir) əsasında yazıldı; layihə
rəhbərliyi istiqaməti təsdiqlədi, qayda təfərrüatları qəbul gözləyir. Tətbiq: şəxsiyyət xidməti (bildiriş ucu, təhvil gözləyən
qeyd, 24 saat işi), cüzdan nüvəsi (bildiriş göndərmə) və cüzdan (sonrakı paket versiyası ilə). Mağazaya çıxışdan əvvəl.
