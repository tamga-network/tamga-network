---
document_id: ADR-0095
title: "Sandbox-da əlaqə sənədinin mənbəyi: operator telefon, e-poçt provayderi e-poçt sənədi verir"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-11-21
last_updated: 2026-11-21
summary: >
  Bu gün yoxlanmış e-poçt və telefon sənədini (urn:tamga:contact:EmailAddress:1, PhoneNumber:1) yalnız Tamga şəxsiyyət xidməti,
  birdəfəlik kodla verir (ADR-0021, FW-RB-0005). Sandbox-da iki uydurma qurum eyni növləri öz qeydindən verir: Sinyalnet Mobil
  (mobil operator) telefon nömrəsi sənədini abunəçisinə, Postakuş (e-poçt xidməti) e-poçt sənədini istifadəçisinə. Sahiblik
  sübutu birdəfəlik kod deyil, qurumun öz hesabına girişdir (sandbox-da şəxs siyahıdan seçilir). Sənədin formatı, müddəti, ləğv
  və məxfilik qaydaları ADR-0021 ilə eynidir. Real şəbəkə dəyişmir. Qəbul: 2026-11-21.
domain: Credentials
related: ["[[ADR-0021]]", "[[ADR-0038]]", "[[ADR-0093]]", "[[FW-RB-0005]]", "[[ADR-0010]]"]
translation_of: ADR-0095
source_version: "1.0.0"
---

# Qısaca

Bir telefon nömrəsinin kimə aid olduğunu ən yaxşı operator, bir e-poçt ünvanının kimə aid olduğunu ən yaxşı e-poçt xidməti
bilir. Bu gün Tamga-da bu iki sənədi yalnız Tamga-nın şəxsiyyət xidməti verir; şəxsə kod göndərib düzgün daxil edildikdə. Bu
qərar sandbox-da sənədin əsl mənbəyindən də gələ biləcəyini göstərməyi təklif edir: uydurma operator Sinyalnet Mobil abunəçisinə
telefon nömrəsi sənədi, uydurma e-poçt xidməti Postakuş istifadəçisinə e-poçt sənədi verir. Real şəbəkə dəyişmir.

# Kontekst

- **ADR-0021.** İki əlaqə sənədi müəyyən edilib: `urn:tamga:contact:EmailAddress:1` (`email`) və
  `urn:tamga:contact:PhoneNumber:1` (`phone_number`, E.164). Sahiblik birdəfəlik kodla sübut edilir (CT1); məlumat yalnız axın
  müddətində yaddaşdadır (CT2); sənəddə şəxsiyyət məlumatı və `category` yoxdur (CT3). Rulebook ([[FW-RB-0005]]) sənədi
  verən qurumu "yalnız Tamga Network şəxsiyyət xidməti" kimi yazır.
- **Aİ çərçivəsi.** eIDAS 2.0 və ARF əlaqə məlumatı üçün ayrı növ müəyyən etmir; bu məlumatlar kvalifikasiyalı olmayan EAA kimi
  istənilən provayderdən gələ bilər. Brauzer dünyasındakı e-poçt yoxlaması layihəsində ünvanı e-poçt provayderi imzalayır
  ([[ADR-0021]] Kontekst). Yəni əsl mənbə operator və e-poçt xidmətidir.
- **Sandbox nümayiş şəbəkəsi.** Ad siyahısında (layihə rəhbərliyinin təsdiqi, 2026-11-19) iki qurum var: Sinyalnet Mobil
  (`sinyalnet`, telefon nömrəsi sənədi) və Postakuş (`postakus`, e-poçt sənədi). İkisi "sənədi verən xidmətdə kod lazımdır" deyə
  təxirə salınmışdı. Sandbox-dakı uydurma şəxslərin nömrələri bədii istifadə üçün ayrılmış `+44 7700 900xxx` aralığında,
  e-poçtları `@ornek.example`-dadır: bu ünvanlara kod göndərilə bilməz.

# Qərar

## K1 — Yalnız sandbox

Qərar yalnız sandbox üçündür ([[ADR-0038]]). Real şəbəkədə əlaqə sənədini yenə yalnız Tamga şəxsiyyət xidməti verir; ADR-0021-in
və rulebook-un real şəbəkə üçün yazdığı hər şey olduğu kimi qalır.

## K2 — İki uydurma mənbə qurum

| Qurum | Ünvan | Verdiyi | Kimə |
|---|---|---|---|
| Sinyalnet Mobil | `sinyalnet` | `urn:tamga:contact:PhoneNumber:1` | abunəçisinə, qeydiyyatdakı nömrəsi üçün |
| Postakuş | `postakus` | `urn:tamga:contact:EmailAddress:1` | istifadəçisinə, qeydiyyatdakı ünvanı üçün |

İkisi TR ölkə siyahısında birər sənədi verən qurum qeydidir: `category: OTHER` (qapalı çoxluqda telekom və ya e-poçt kateqoriyası
yoxdur; yeni kateqoriya ayrıca qərardır), `class: EAA`, `assurance: I1` (şəxsiyyət yoxlanılması yoxdur). Sxem səlahiyyəti yalnız
öz növləri üçündür. "(TEST)" işarəsi sistem tərəfindən qoyulur (SB4).

## K3 — Sahiblik sübutu: qurumun öz hesabı

Mənbə qurum şəxsə kod göndərmir; şəxs qurumun öz hesabına daxil olur və qurum qeydiyyatdakı nömrəni və ya ünvanı sənədə yazır.
Şəxs sənədə başqa bir nömrə və ya ünvan yazdıra bilməz. Sandbox-da hesaba giriş yoxdur: şəxs sandbox-ın saxta şəxsiyyət
səhifəsindəki kimi siyahıdan seçilir; qurumun qeydi uydurma şəxslərin faylından gəlir. CT1 (kodla sübut) şəxsiyyət xidməti üçün
olduğu kimi qalır; mənbə qurum üçün sübut qurumun öz qeydidir.

## K4 — Format və qaydalar ADR-0021 ilə eyni

Növ, sahələr, yalnız SD-JWT VC, müddət ən çox 1 il, ləğv siyahısı, `category` claim-i yoxdur (CT3), ünvan və nömrənin jurnala
yazılmaması (CT2) olduğu kimi qüvvədədir. Yoxlayan tərəf və cüzdan üçün sənəd şəxsiyyət xidmətinin verdiyindən fərqli deyil;
yalnız sənədi verən qurum fərqlidir və yoxlama nəticəsində qurumun adı görünür.

## K5 — Kod

Host edilən sənədi verən əlaqə növlərini sandbox tenantlarına açır: tenant parametrində növ və qeyd sahəsi (`phone_number` /
`email`) göstərilir, şəxsin qeydi uydurma şəxslərin faylından uyğunlaşdırılır. Şəxsiyyət xidmətinin kod axını dəyişmir.

# Əsaslandırma / alternativlər

- **Sandbox-da da kodla sübut — rədd edildi.** Uydurma ünvanlara kod göndərilə bilməz; göndərilə bilən bir test gələnlər qutusu
  (`email-relay`) da mənbənin kim olduğunu göstərmir.
- **Real şəbəkədə də mənbə qurumlar — bu qərarın əhatəsindən kənarda.** Real bir operatorun iştirakı, hüquqi mövqe və
  kateqoriya məsələsi (telekom) ayrıca qərardır; sandbox sınağı ona giriş məlumatı olur.
- **Yeni kateqoriya (`TELECOM`) — hələlik yox.** Qapalı çoxluğa dəyər əlavə etmək ayrıca ADR tələb edir; sandbox üçün `OTHER`
  kifayətdir.

# Dəyişməzlər

| Kod | Qayda |
|---|---|
| CS1 | Mənbə qurumun əlaqə sənədi yalnız sandbox-da verilir; real şəbəkədə əlaqə sənədini yalnız şəxsiyyət xidməti verir. |
| CS2 | Mənbə qurum sənədə yalnız öz qeydindəki nömrəni və ya ünvanı yazır; şəxs başqa dəyər yazdıra bilməz. |
| CS3 | Mənbə qurumun sənədi ADR-0021-in format, müddət, ləğv və məxfilik qaydalarına (CT2, CT3) uyğundur. |

# Açıq suallar — qəbulla həll edildi (2026-11-21)

1. Kateqoriya `OTHER`; telekom kateqoriyası real bir operator qoşulmaq istəsə ayrıca qərar.
2. 74 uydurma şəxsin hamısı Sinyalnet abunəçisi və Postakuş istifadəçisidir.

# Status

**Accepted — 2026-11-21** (layihə rəhbərliyinin təsdiqi; hərfi sitat xüsusi təsdiq qeydindədir). DECISIONS: D-CONTACT-2. CS1–CS3
məcburidir. Tətbiq sırası: sandbox PKI (iki qurum sertifikatı) → TR sandbox siyahısına iki qeyd → host edilən sənədi verəndə
əlaqə növləri → portal səhifəsi.

**Tətbiq (2026-11-22).** Dörd addım da yerinə yetirildi: sandbox PKI-da iki qurumun sənəd və ləğv siyahısı sertifikatları; TR
sandbox siyahısında iki qeyd (`OTHER`, `EAA`, `I1`, səlahiyyət yalnız öz növü); host edilən sənədi verəndə tenant parametri
`contact_provider` (`claim`: `phone_number` və ya `email`; real şəbəkədə tenant açılmır — CS1; dəyər qurumun qeydindən — CS2;
yeniləmə tokeni və cüzdanın başlatdığı yol yoxdur, yenidən almaq yeni təklifdir); portalda şəxs səhifəsində "Sinyalnet Mobil
verir" / "Postakuş verir" düymələri (şəxsiyyət xidməti yolu da qalır; dayandırma yoxdur, yalnız ləğv). Qeyd: kataloqdakı əlaqə
növlərinin məlumat xarakterli `tamga` bloku sənədi verən qurumu `IDENTITY` və ən azı `I2` kimi göstərir və təsviri SMS/e-poçt kodundan
bəhs edir; bu sahələr kodda məcbur edilmir, əlaqə sənədi istəyən bir yoxlama siyasəti yoxdur. Kataloq dəyişdirilmədi (bütövlük
xülasəsi dəyişərdi); real bir mənbə qurum qoşularsa ayrıca qərarla nəzərdən keçirilir.
