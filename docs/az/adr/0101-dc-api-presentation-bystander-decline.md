---
document_id: ADR-0101
title: "Brauzerdən (DC API) gedən təqdimatı QR-ı görən kənar şəxs rədd etdirə bilməz"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-04
last_updated: 2026-12-04
summary: >
  Səhifə brauzerin Digital Credentials API-si ilə (və ya ISO 18013-7 Əlavə C ilə) təqdimat açanda yanında ehtiyat kimi QR da
  göstərir. QR-dakı sorğunu cəmi bir dəfə çəkən şəxs — ekranı görən istənilən kəs — saxta imtina və ya beş pozuq cavab göndərməklə
  bütün təqdimatı REJECTED edə bilər; şəxs brauzerdə təsdiq versə də, cavabı geri qaytarılır. ADR-0067 yarış vəziyyətini qalan
  risk saymışdı; bu halda yarış belə lazım deyil. Qərar: təqdimatın qolsuz cavab yolu (DC API, Əlavə C) varsa, QR qolundakı imtina
  və cəhd həddi yalnız həmin qolu bağlayır, təqdimatı bağlamır. Qəbul: 2026-12-04.
domain: Protocol
related: ["[[ADR-0067]]", "[[ADR-0017]]", "[[SPEC-PROTO-0002]]", "[[SPEC-API-0001]]"]
translation_of: ADR-0101
source_version: "1.0.0"
---

# Qısaca

Kompüterdə "Tamga ilə giriş" düyməsini basan şəxs sənədini brauzerdən paylaşarkən, ekranı görən biri yandakı QR-ı oxudub "imtina
edirəm" deyə bilir; sayt şəxsin imtina etdiyini zənn edir. Məlumat sızmır, lakin əməliyyat pozulur. Qərar: brauzer yolu açıq ikən
QR-dan gələn imtina yalnız QR tərəfini bağlayır.

# Kontekst

- **Bugünkü qayda.** [[ADR-0067]]: QR-dakı sorğu ünvanının hər çəkilişi ayrı qol açır; cüzdanın imtinası yalnız öz qolunu bağlayır.
  Təqdimat yalnız tək çəkiliş varsa və o qol bağlanıbsa REJECTED olur (RQ2). Açılmış, lakin etibarsız cavab yalnız öz qolunun
  cəhdidir; beşinci cəhddə qol bağlanır, tək çəkilişlidirsə təqdimat da (RQ4). Brauzer yolu (DC API) qol deyil (RQ6). "Qalan risk":
  hücumçu QR-ı həqiqi cüzdandan əvvəl çəkib imtina edərsə, təqdimat REJECTED olur; RP yeni təqdimat açır.
- **Problem.** Bir təhlükəsizlik yoxlaması (2026-12) göstərdi ki, təqdimat DC API ilə açılanda (səhifə dəsti brauzer dəstəkləyirsə
  bunu defolt edir) həqiqi şəxs QR-ı heç çəkmir; cavabı brauzer yolundan gəlir. Buna görə ekranı görən birinin (ekran
  paylaşımı, video zəng, köşk) QR-ı bir dəfə çəkməsi həmişə "tək çəkiliş"dir: imtina etdikdə təqdimat dərhal REJECTED olur, şəxsin
  brauzerdən gələn həqiqi cavabı geri qaytarılır. Yarışı udmaq lazım deyil. Eyni nəticə hücumçunun öz qoluna beş pozuq cavab
  göndərməsi ilə də alınır. Şəxsin məlumatı sızmır; zərər əməliyyatın pozulması və saytın yanlış "şəxs imtina etdi" qeydidir.
  Təkrar cəhddə yeni QR da eyni yolla pozula bilər.
- Host edilən yoxlayan brauzer yolunu pozuq cavablara qarşı onsuz da qoruyur; bu imtina yoluna qarşı qorumur.

# Qərar

Seçilən variant **B — qolsuz yol olduqda QR qolu təqdimatı bağlaya bilməz**:

- **K1.** Təqdimat qolsuz cavab yolu ilə də açılıbsa (DC API və ya Əlavə C), bir QR qolunun imtinası və ya cəhd həddi yalnız həmin
  qolu bağlayır; təqdimat, çəkiliş sayından asılı olmayaraq, müddəti bitənədək açıq qalır və ilk etibarlı təqdimat qalib gəlir
  (çox çəkilişli təqdimat kimi).
- **K2.** Qolsuz yolun öz imtinası (brauzerdəki cüzdanın imtinası, Əlavə C-də sənədsiz cavab) təqdimatı bugünkü kimi dərhal REJECTED
  edir: həmin yolun açarını yalnız təqdimatı açan səhifə bilir.
- **K3.** Əvəzi: şəxs QR-ı telefonu ilə oxudub telefonda imtina edərsə, səhifə təqdimatın rədd edildiyini dərhal görmür; təqdimat
  5 dəqiqəlik müddət bitənədək açıq qalır. Səhifə dəsti şəxsə öz "ləğv et / yenidən cəhd et" seçimini göstərir; RP bunu bilir.
- **K4.** Yalnız QR ilə açılan təqdimatda (qolsuz yol yoxdur) [[ADR-0067]] olduğu kimi qalır.

**Dəyişəcək kod:** `@tamga-network/verifier` (qol çoxluğu "qolsuz yol var" məlumatını alır; imtina və cəhd həddi bu halda
təqdimatı tamamlamır), istinad yoxlayan (DC API mənşəyi ilə açılan təqdimatda bu məlumatı verir), səhifə dəsti (yenidən cəhd
seçimi), testlər; [[SPEC-PROTO-0002]] §7.4 və [[SPEC-API-0001]] qeydləri. Dəyişəcək qayda: [[ADR-0067]] RQ2 və RQ4-ün "tək
çəkilişlidirsə təqdimat REJECTED" hissəsi ("…və təqdimatın qolsuz yolu yoxdursa" əlavə edilir); "Qalan risk" bölməsinə qeyd.

# Əsaslandırma / alternativlər

| Variant | Status | Səbəb |
|---|---|---|
| A — Bugünkü kimi; "Qalan risk"ə qeyd | rədd | Kodda dəyişiklik yoxdur, lakin ekranı görən hər kəs hər cəhdi poza bilər; yarış belə lazım deyil |
| **B — Qolsuz yol olduqda QR qolu təqdimatı bağlaya bilməz** | **qəbul** | Kiçik dəyişiklik, standart daxilində; həqiqi şəxsin brauzer yolu qorunur. Əvəzi K3 |
| B' — QR imtinası yalnız səhifə brauzer yolunu başlatdıqdan sonra nəzərə alınmır | rədd | Hücumçu şəxs düyməni basmazdan əvvəl imtina edə bilər; boşluq qalır |
| C — İmtina üçün sessiya sübutu (imzalı imtina və ya əlavə sirr) | rədd | Standartdan kənar; [[ADR-0067]] imzalı imtinanı eyni əsasla (OpenID4VP-dən kənar, ARF məxfilik prinsipi) rədd etmişdi |

# Dəyişməzlər

| Kod | Qayda |
|---|---|
| BD1 | Qolsuz cavab yolu (DC API, Əlavə C) da olan təqdimatda bir QR qolunun imtinası və ya cəhd həddi yalnız həmin qolu bağlayır; təqdimatı REJECTED etmir. |
| BD2 | Qolsuz yolun öz imtinası təqdimatı REJECTED edir. |

# Status

**Accepted — 2026-12-04.** DECISIONS: D-PROTO-7. BD1–BD2 məcburidir. Bir təhlükəsizlik yoxlamasının (2026-12) tapıntısı əsasında
yazıldı; B variantı qəbul edildi. [[ADR-0067]] RQ2 və RQ4-ün "tək çəkilişlidirsə təqdimat REJECTED" hissəsi bu qərarla daraldı:
yalnız təqdimatın qolsuz yolu yoxdursa.

Tətbiq ardıcıllığı: yoxlayan paketi və istinad yoxlayan, sonra səhifə dəsti.
