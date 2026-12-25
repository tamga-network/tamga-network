---
document_id: ADR-0093
title: "Bir neçə ölkə siyahısı: qurum identifikatoru qurumun ölkəsi ilə, cüzdan bütün aktiv siyahıları yükləyir, sandbox-da təmsili AZ və KZ"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-11-21
last_updated: 2026-12-04
summary: >
  Sərhədlərarası yoxlama bu gün işləmir: yoxlayan tərəf və cüzdan qurum identifikatorunu (issuerId) öz ölkə kodu ilə hesablayır,
  halbuki SPEC-ID-0002 qurumun ölkəsini tələb edir. Qərar: issuerId sertifikatdan və qurumun ölkəsindən törədilir; yüklənmiş ölkə
  siyahılarında tam bir uyğunluq axtarılır, bir neçə uyğunluq rədd edilir, iss heç vaxt mənbə deyil. Cüzdan və yoxlayan tərəf
  LOTL-dakı bütün aktiv ölkə siyahılarını yükləyir; öz ölkəsindən kənar bir siyahının çatışmaması və ya köhnəlməsi yalnız həmin
  ölkənin qurumlarını UNKNOWN edir. Sandbox-da Azərbaycan və Qazaxıstan üçün təmsili test siyahıları açılır (öz imzalayanları
  ilə, eyni sandbox kökü, qeydiyyat orqanı yoxdur); sandbox-da TR, AZ və KZ bir-birini tanıyır. Real şəbəkədə AZ və KZ yerləri
  RESERVED qalır. Qəbul: 2026-11-21.
domain: Trust
related: ["[[ADR-0009]]", "[[ADR-0035]]", "[[ADR-0036]]", "[[ADR-0038]]", "[[ADR-0070]]", "[[ADR-0026]]", "[[SPEC-ID-0002]]", "[[SPEC-API-0001]]", "[[SPEC-TRUST-0001]]"]
translation_of: ADR-0093
source_version: "1.0.0"
---

> **Qeyd (2026-12-04, [[ADR-0102]]):** tətbiq qeydlərindəki "ixtiyari bir siyahı yoxlayan tərəfi yalnız LOTL-dakı qeydiyyat
> orqanı rolu aktivdirsə daşıya bilər" qaydası məcburi qaydaya çevrildi: hər ölkə siyahısına, yükləmə formasından asılı
> olmayaraq tətbiq edilir; pozan məcburi siyahı yükləməni dayandırır; kök CA bağı yoxlaması da hər siyahıda (LR1–LR4).

# Qısaca

Türk dünyası üçün qurulan şəbəkənin əsas işi bir ölkənin qurumunun verdiyi sənədin başqa bir ölkədə yoxlanılmasıdır. Bu gün bu
işləmir: yoxlayan tərəf qurumun identifikatorunu öz ölkəsinin kodu ilə hesabladığı üçün Azərbaycandakı bir universitetin
diplomunu Türkiyədəki bir işəgötürən heç tapa bilmir. Bu qərar xətanı spesifikasiyaya görə düzəldir, cüzdanın və yoxlayan
tərəfin bir neçə ölkə siyahısını yükləməsini qaydaya bağlayır və bunu sınamaq üçün sandbox-da Azərbaycan və Qazaxıstan adından
təmsili test siyahıları açır.

# Kontekst

- **Spesifikasiya.** [[SPEC-ID-0002]] §2: `issuerId = keccak256(stateCode, SHA-256(DER(issuerCert)))`; `stateCode` qurumun bağlı
  olduğu ölkədir ("TR", "AZ", "KZ"). Siyahı dərc edən qeydi buna görə yazır.
- **Kod.** Yoxlayan tərəf (`@tamga-network/verifier`, A3b) `stateCode` kimi siyasətin ölkəsini, cüzdan nüvəsi defolt "TR"-ni
  istifadə edir. Türkiyədəki bir yoxlayan tərəf Azərbaycan qurumunun sənədi üçün siyahıda olmayan bir identifikator hesablayır;
  sənəd C1-də rədd edilir, tanınma yoxlamasına ([[ADR-0035]]) heç çatılmır. Bu gün tək aktiv ölkə siyahısı TR olduğundan xəta
  görünmürdü.
- **Yükləmə.** `@tamga-network/trust` bir neçə ölkə siyahısını yükləyə bilir (`additionalStates`); cüzdan nüvəsi yalnız tək
  siyahını yükləyir.
- **Siyahı dərc edən** tək ölkə siyahısı (TR) fərz edir.
- **Sandbox.** Nümayiş şəbəkəsi planı (layihə rəhbərliyi, 2026-11-19) Azərbaycan və Qazaxıstanı təmsili ölkələr kimi, Günəşli və
  Dalaqala universitetlərini də onların qurumları kimi nəzərdə tutur; ssenari: Qazaxıstan diplomunu Türkiyə işəgötürəni
  yoxlayır. Layihə rəhbərliyinin istiqaməti (2026-11-21): tam yol — siyahılar, dərc edən, cüzdan nüvəsi və yoxlayan tərəf.

# Qərar

## K1 — Qurum identifikatoru qurumun ölkəsi ilə (A3b tətbiq qeydi)

- Yoxlayan tərəf və cüzdan `issuerId`-ni sənədin imza sertifikatından törədir: yüklənmiş hər ölkə siyahısı `cc` üçün
  `keccak256(cc, SHA-256(DER))` hesablanır və həmin siyahıda qeydiyyatda olub-olmadığına baxılır.
- Tam bir uyğunluq varsa identifikator odur; sonrakı bütün addımlar (C1–C4, ləğv siyahısı lövbəri, tanınma) bu identifikatorla
  gedir.
- Heç bir uyğunluq yoxdursa qurum siyahılarda yoxdur (C1 RƏDD). Bir neçə uyğunluq (eyni sertifikat iki ölkənin siyahısında)
  RƏDD-dir.
- `iss` heç vaxt identifikatorun mənbəyi deyil; uyğunluq yoxlaması ([[SPEC-API-0001]] A3b) dəyişmir.
- Bu, [[SPEC-ID-0002]]-nin dediyidir; bağlanmış qərar dəyişmir, kod spesifikasiyaya uyğunlaşır. [[SPEC-API-0001]] §1.2-yə tətbiq
  qeydi əlavə edilir.

## K2 — Cüzdan və yoxlayan tərəf bütün aktiv ölkə siyahılarını yükləyir

- Cüzdan nüvəsi və yoxlayan tərəf LOTL-dakı `ACTIVE` ölkə siyahılarının hamısını yükləyə bilir (`nationalLists: "all-active"`);
  hansı siyahıların yüklənəcəyinə imzası yoxlanmış LOTL qərar verir.
- Öz ölkəsinin siyahısı (yoxlayan tərəfdə siyasətin ölkəsi, cüzdanda şəbəkənin əsas siyahısı) məcburidir; o çatışmırsa və ya
  köhnəlibsə bu günkü kimi heç bir suala cavab verilmir.
- Başqa bir ölkənin siyahısı çatışmırsa, köhnəlibsə və ya yoxlana bilmirsə yalnız həmin ölkənin qurumlarına dair suallar UNKNOWN
  qaytarır; digər siyahılar təsirlənmir ([[ADR-0036]] FD3 ilə eyni prinsip). Geri qaytarma qoruması hər siyahı üçün ayrıdır.

## K3 — Sandbox-da təmsili Azərbaycan və Qazaxıstan siyahıları

- Yalnız sandbox LOTL-ında AZ və KZ yerləri `ACTIVE` olur; siyahılar `tl-az`, `tl-kz`. Operator "Tamga Network Sandbox
  (TEST)"-dir; `on_behalf_of` bunların təmsili test yerləri olduğunu və müvafiq dövlətlərin iştirakı və ya təsdiqi olmadığını
  açıq yazır.
- Hər siyahı öz imzalayanı ilə imzalanır ([[SPEC-TRUST-0001]] TL7): `tl-signer-az-1`, `tl-signer-kz-1` (sertifikat adında
  "(TEST)", [[ADR-0038]] SB1). Sandbox kökü və LOTL imzalayanı dəyişmir; cüzdanlardakı sabit dəyərlər eyni qalır.
- `national_root_ca` sandbox köküdür (yeni kök açılmır). Qeydiyyat orqanı və giriş sertifikatı orqanı rolları `RESERVED`-dir;
  yoxlayan tərəflər TR siyahısında qalır, AZ və KZ siyahılarında yoxlayan tərəf yoxdur.
- Real şəbəkədə AZ və KZ yerləri `RESERVED` qalır ([[ADR-0009]] K5); bir dövlətin siyahısı yalnız həmin dövlətlə razılaşma ilə
  açılır.

## K4 — Sandbox-da tanınma

- Sandbox-da TR, AZ və KZ bir-birini tanıyır (`recognition.recognizes`). Beləliklə Türkiyədəki bir yoxlayan tərəf siyasəti
  (`require_recognition`) Qazaxıstandakı universitetin diplomunu qəbul edə bilər.
- Real şəbəkənin tanınma qaydaları dəyişmir ([[ADR-0035]]): tanınma razılaşma tələb edir və bu gün yalnız TR özünü tanıyır.

## K5 — Sandbox qurumları və görünən işarə

- Günəşli Texniki Universiteti (`gunesli`, AZ) və Dalaqala Universiteti (`dalaqala`, KZ) öz ölkə siyahılarında tələbə sənədi və
  diplom verir. Qurum adları uydurmadır; sandbox səhifələri ölkələrin təmsili olduğunu yazır ([[ADR-0038]] SB4).

## K6 — Versiya və keçid

- Paketlər yeni versiya ilə dərc edilir (nüvə, etibar, SD-JWT, yoxlayan tərəf, cüzdan nüvəsi). Köhnə versiyalı cüzdan və
  yoxlayan tərəf yalnız TR siyahısını yükləyir: TR sənədləri üçün heç nə dəyişmir, AZ və KZ sənədləri onlarda C1-də rədd edilir.
- Dərc sırası: əvvəl dərc edən və sandbox siyahıları (yeni yerin faylı olmadan LOTL-a daxil olması hər şeyi UNKNOWN edir), sonra
  yoxlayan tərəf və sənədi verən xidmət, ən sonda cüzdan.

# Nəzərdən keçirilən seçimlər

| Seçim | Nəticə | Səbəb |
|---|---|---|
| **issuerId-ni yüklənmiş siyahılarda qurumun ölkəsi ilə uyğunlaşdırmaq** | **qəbul** | Spesifikasiyaya uyğundur; identifikator yenə sertifikatdan, `iss`-dən deyil. |
| issuerId-ni `iss` sahəsindəki ünvandan və ya başlıqdakı bir ölkə sahəsindən tapmaq | rədd | İmzalanan məzmun identifikatoru seçir; A3b-nin bağladığı hücumu yenidən açır. |
| Bir ölkə siyahısı pozulanda bütün etibarı dayandırmaq | rədd | Qazaxıstan siyahısının köhnəlməsi Türkiyə sənədlərinin yoxlanılmasını dayandırmamalıdır; FD3 ilə eyni prinsip. |
| Sandbox-da AZ/KZ qurumlarını TR siyahısına yazmaq | rədd | Federasiyanı göstərmir; sərhədlərarası tanınma sınana bilmir. |
| AZ və KZ üçün ayrı sandbox kökləri | rədd | Cüzdanlardakı sabit kök dəyərləri dəyişir; təmsili siyahılar üçün lazımsızdır. |

# Dəyişməzlər

| Kod | Qayda |
|---|---|
| UL1 | `issuerId` sənədin imza sertifikatından və qurumun qeydiyyatda olduğu ölkə siyahısının ölkə kodundan törədilir; yüklənmiş siyahılarda tam bir uyğunluq axtarılır, bir neçə uyğunluq RƏDD-dir, `iss` identifikatorun mənbəyi ola bilməz. |
| UL2 | Öz ölkəsindən kənar bir ölkə siyahısının çatışmaması, köhnəlməsi və ya yoxlana bilməməsi yalnız həmin ölkənin qurumlarına dair sualları UNKNOWN edir; öz ölkə siyahısı məcburidir. |
| UL3 | Təmsili ölkə siyahıları yalnız sandbox-dadır; hər biri öz imzalayanı ilə imzalanır və dövlət iştirakının olmadığını operator sahəsində göstərir. Real şəbəkədə bir ölkənin siyahısı yalnız həmin ölkə ilə razılaşma ilə `ACTIVE` olur. |

# Nəticələr

- `@tamga-network/trust`: sertifikatdan qurum identifikatorunun müəyyən edilməsi; LOTL-dakı bütün aktiv siyahıların yüklənməsi,
  ölkə başına UNKNOWN.
- `@tamga-network/sd-jwt`, `@tamga-network/verifier`, mdoc yolu: qurum identifikatoru etibar mənbəyindən.
- `@tamga-network/wallet-core`: bütün aktiv siyahılar; sənəd alarkən qurum identifikatoru etibar mənbəyindən.
- Siyahı dərc edən: qeyd qovluğundakı hər `tl-*.source.json` üçün ayrı siyahı, hər biri öz imzalayanı ilə; qeydiyyat
  sertifikatları və giriş sertifikatı işləri qeydiyyat orqanı olan siyahıda qalır.
- Sandbox: yeni imzalayanlar və qurum açarları, AZ və KZ siyahıları, Günəşli və Dalaqala, AZ/KZ şəxsləri.
- Tamga Wallet: yeni nüvə versiyası və yeni yığma.
- Sənədlər: [[SPEC-API-0001]] §1.2 tətbiq qeydi; [[ADR-0038]]-ə qeyd.

# Status

**Accepted — 2026-11-21** (layihə rəhbərliyinin təsdiqi; hərfi sitat xüsusi təsdiq qeydindədir). DECISIONS: D-TRUST-9. UL1–UL3
məcburidir.

**Tətbiq qeydləri (2026-11-21):**

- Siyahılararası təcrid: yükləyici hər qeydin identifikatorunun siyahının öz ölkə kodu ilə törədildiyini yoxlayır
  ([[SPEC-ID-0002]]); bir siyahı başqa bir siyahının qurum (identifikator və ya imza sertifikatı), kök, yoxlayan tərəf və ya sxem
  qeydinin (şəbəkə sxemləri daxil olmaqla) yerinə keçə bilməz — belə siyahı yüklənmir; məcburi siyahılar əvvəl yükləndiyindən öz
  ölkəsinin qeydləri həmişə qorunur. Dərc edən də eyni qurum sertifikatını iki ölkə siyahısına yazmır (UL1), hər siyahını öz
  imzalayanı ilə imzalayır (imzalayanlar barmaq izi ilə müqayisə edilir) və bütün yoxlamalar (imza açarlarının yüklənməsi daxil
  olmaqla) heç bir siyahı yazılmadan bitir.
- Yoxlayan tərəf qeydi ([[ADR-0075]]): ixtiyari bir siyahı yoxlayan tərəfi yalnız LOTL-dakı qeydiyyat orqanı rolu aktivdirsə
  daşıya bilər (K3 yükləyicidə də məcbur edilir); istifadə edilə bilməyən (köhnəlmiş, geri qaytarılmış) siyahının yoxlayan
  tərəf, qapı qrupu və qurum kataloqu qeydləri etibarlı sayılmır. Eyni müştəri identifikatoru iki siyahıda ola bilmədiyindən
  ölkələrarası ötürmə yeni ölkənin giriş sertifikatı ilə aparılır.
- Zəncir addımı: zəncir yüklənmiş köklərdən heç birinə bağlanmırkən yüklənə bilməyən bir ölkə siyahısı varsa INDETERMINATE
  (`A3`); sxem addımında da qeydiyyatsız növ istifadə edilə bilməyən siyahının milli sxemi ola bilirsə INDETERMINATE (`B2`).
  Şüurlu olaraq geniş saxlanıldı (FD3 ilə eyni prinsip); kök çoxluğunun ölkə siyahılarından qurulması sonrakı işdir.
- Zəncir indeksləyicisinin etibar mənbəyi hələ qurumu ölkəsi ilə müəyyən etmir (zəncir bağlıdır); zəncir açılmazdan əvvəl
  ekvivalent hala gətirilir.
- Tamga Wallet-in yeni nüvəsi paketlərin yeni versiyası ilə gəlir (K6); o vaxta qədər cüzdan yalnız TR siyahısını yükləyir.
