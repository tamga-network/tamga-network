---
document_id: ADR-0098
title: "Kommersiya məsafədən şəxsiyyət yoxlaması provayderi ləğv edilir; real şəbəkədə şəxsiyyət sənədi verilmir"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-11-25
last_updated: 2026-11-25
summary: >
  Şəxsiyyət xidmətinin kommersiya məsafədən şəxsiyyət yoxlaması provayderi ilə (sənəd fotoşəkli + üz + canlılıq) işləyən yolu
  ləğv edilir: real şəbəkədə də, sandbox-da da. Real şəbəkədə şəxsiyyət xidməti şəxsiyyət sənədi, təxəllüs toxumu və sürücülük
  vəsiqəsi məlumatı vermir; real bir şəxsiyyət yolu (dövlətin PID-i, kvalifikasiyalı e-imza sertifikatı ilə şəxsiyyət və ya
  şəxsiyyət vəsiqəsinin çipi) ayrıca ADR ilə açılana qədər. Sandbox-da tək yol saxta şəxsdir (PID verilmiş və şəxsiyyət
  yoxlanmış sayılır). Əlaqə sənədləri və qurum sənədlərinin PIN-li təklifi təsirlənmir. Çip yolu bağlı qalır; açılış şərtinə üz
  uyğunlaşdırma üsulu əlavə edilir. ADR-0040 ləğv edilir; ADR-0011, ADR-0039 və ADR-0083-ü dəyişir. Qəbul: 2026-11-25.
domain: Identity
related: ["[[ADR-0011]]", "[[ADR-0020]]", "[[ADR-0021]]", "[[ADR-0022]]", "[[ADR-0031]]", "[[ADR-0038]]", "[[ADR-0039]]", "[[ADR-0040]]", "[[ADR-0080]]", "[[ADR-0083]]", "[[ADR-0094]]", "[[SPEC-ID-0003]]"]
translation_of: ADR-0098
source_version: "1.0.0"
---

# Qısaca

Şəxsin əsas şəxsiyyətini (PID) Aİ qaydasında yalnız dövlət və ya dövlətin səlahiyyət verdiyi qurum verir. Tamga-nın kommersiya
provayderi ilə sənəd fotoşəkli və üz skanı əsasında verdiyi müvəqqəti şəxsiyyət sənədi düzgün yol deyil: Aİ-nin məsafədən
şəxsiyyət yoxlaması standartına (ETSI TS 119 461) uyğun sayılmırdı və real şəbəkədə yalnız dəvətlə açıq idi. Bu yol ləğv edilir.
Real şəbəkədə real bir şəxsiyyət yolu gələnə qədər şəxsiyyət sənədi verilmir; sandbox-da hər şey saxta şəxslərlə sınanır.

# Kontekst

- [[ADR-0011]] Tamga-nı dövlətin PID provayderi olmadığı halda müvəqqəti şəxsiyyət sənədi verən qurum etdi; şəxsiyyət sübutu
  kommersiya məsafədən yoxlama provayderi ilə aparıldı. [[ADR-0040]] eyni provayderi sandbox-da istəyən hər kəsə açdı.
  [[ADR-0039]] sürücülük vəsiqəsi məlumatını eyni provayderin ayrı bir axınından aldı. [[ADR-0083]] K1(a) çip yolunda üz və
  canlılıq yoxlamasını da bu provayderə həvalə etdi.
- 2026-11-24 TS 119 461 xəritələməsi: fotoşəkilli yol standartın məsafədən yoxlama istifadə hallarına uyğun gəlmir; uyğunluq
  hədəfi çip yoludur. Layihə rəhbərliyi eyni gün fotoşəkilli yolu "standartdan kənar ehtiyat yol" kimi qiymətləndirdi.
- Real şəbəkədə qoşulmuş qurum yoxdur; şəxsiyyət sənədi yalnız dəvətlə, test məqsədilə verildi.
- Layihə rəhbərliyi (2026-11-25): şəxsiyyəti dövlət verməlidir; kommersiya provayderi yolu ləğv edilsin, düzgün yola çatmağa
  çalışılsın; o günə qədər real şəbəkədə şəxsiyyət sənədi verilməsin, sandbox-da saxta şəxslərlə irəlilənsin.

# Qərar

## K1 — Provayder yolu ləğv edilir

Şəxsiyyət xidmətinin kommersiya məsafədən şəxsiyyət yoxlaması provayderi ilə danışan bütün kodu və parametrləri ləğv edilir:
sessiyanın açılması, geri dönüş və webhook, dəvət yolu, provayder kvotaları, sürücülük vəsiqəsi axını, çip yolunun üz yoxlaması
komponenti, nəzərdən keçirmə növbəsi və saxlama işlərinin provayder tərəfi. Mənbə tarixçədə qalır; yenidən istifadə etmək yeni
ADR tələb edir. Provayderlə hesab və müqavilə münasibətinin sonlandırılması layihə rəhbərliyindədir.

## K2 — Real şəbəkədə şəxsiyyət sənədi verilmir

Real şəbəkədə şəxsiyyət xidməti bu növləri **vermir**: şəxsiyyət sənədi (`urn:tamga:id:IdentityAttestation:1`), təxəllüs toxumu
(`urn:tamga:id:PseudonymSeed:1`, [[ADR-0031]] — şəxsin şəxsiyyətindən törədilir) və sürücülük vəsiqəsi məlumatı ([[ADR-0039]]).
Xidmət bu növlərin sorğusunu açıq bir xəta ilə rədd edir; cüzdan şəxsiyyət ekranında real şəbəkədə "hələ verilmir" deyir. Yenidən
açılış yalnız real bir şəxsiyyət yolu ilə və ayrıca ADR ilə olur. Namizədlər:

1. dövlətin və ya səlahiyyət verdiyi qurumun PID-i (siyahıdakı `pid_providers[]`, bu gün boşdur);
2. kvalifikasiyalı e-imza sertifikatı ilə şəxsiyyət ([[ADR-0083]] K12, [[SPEC-ID-0003]] T3): şəxsi kvalifikasiyalı sertifikat
   provayderi qanuna uyğun müəyyən edib;
3. şəxsiyyət vəsiqəsinin çipi ([[ADR-0083]]), K4-dəki şərtlərlə.

Əvvəllər real şəbəkədə dəvətlə verilmiş şəxsiyyət sənədləri müddətləri bitənə qədər etibarlı qalır; yenilənmir (yeniləmə
şəxsiyyət yoxlamasını yenidən tələb edir). Real şəbəkənin etibar siyahısındakı şəxsiyyət xidməti qeydi yerində qalır (əlaqə
sənədləri və müddəti bitməmiş sənədlərin yoxlanılması üçün); yalnız səlahiyyətli mənbə təsviri provayderin adını çıxarır. Mağaza
yoxlama kodu yolu ([[ADR-0033]]: ayrı, saxta qeydli yoxlama qurumu, real şəxs yoxdur) bu qərardan təsirlənmir.

## K3 — Sandbox-da tək yol saxta şəxsdir

Sandbox-da şəxsiyyət axını yalnız saxta provayderlə işləyir ([[ADR-0038]] SB3): şəxs nümunə şəxslərdən birini seçir, PID verilmiş
və məsafədən şəxsiyyət yoxlaması aparılmış sayılır. "Real şəxsiyyətinlə təsdiqlə" seçimi və dəvət rejimi ləğv edilir;
[[ADR-0040]] ləğv edilir (Superseded). Sandbox-ın təmsili PID orqanları ([[ADR-0094]]), sürücülük vəsiqəsi sınaqları (saxta
provayderin nümunə məlumatı ilə) və "Bu sənsən?" son təsdiqi ([[ADR-0080]]) olduğu kimi qalır.

## K4 — Çip yolu bağlı qalır

Çip yolunun kodu ([[ADR-0083]] K11) bağlı açarın arxasında qalır. Çip kartın həqiqi olduğunu və dövlətin imzasını daşıdığını
sübut edir; kartı tutanın kartın sahibi olduğunu sübut etmir. Bu yoxlamanı aparan provayder ləğv edildiyi üçün açılış şərtinə bir
bənd əlavə edilir: hüquqi rəyə əlavə olaraq üz uyğunlaşdırma və canlılıq üsulu (provayder və ya başqa bir yol) ayrıca ADR ilə
seçilir. Üz yoxlaması interfeysi yalnız saxta tətbiqi ilə, lokal testlər üçün qalır.

## K5 — Qurum sənədləri şəxsiyyət sənədi olmadan

Cüzdan şəxsiyyət sənədi olmadan qurulur və istifadə edilir. Real şəbəkədə qurum sənədləri bu müddət ərzində yalnız şəxsiyyət
tələb etməyən yollarla verilir: PIN-li təklif ([[ADR-0020]] K3 bənd 6; PIN təklif keçidindən ayrı kanalla gedir) və bilet.
Şəxsiyyətə bağlı təklif ([[ADR-0020]] K3) və şəxsin başlatdığı sorğu yolu ([[ADR-0020]] K4) şəxsiyyət sənədi tələb edir; real
bir şəxsiyyət yolu açılana qədər yalnız sandbox-da işləyir. Qurum sorğu ucunun `fetch` əməliyyatı dəyişmir.

# Əsaslandırma / alternativlər

| Seçim | Qərar | Səbəb |
|---|---|---|
| Provayder yolunu real şəbəkədə dəvətlə davam etdirmək | rədd | Standartdan kənar; PID-in yerini tutmur; "hər şey realdır" prinsipinə zidd |
| Yerli bir provayderə keçmək | indi yox | Eyni sual (TS 119 461, biometriya hüququ) qalır; üsul K4-dəki ADR-də seçilir |
| Kodu silmədən bağlamaq | rədd | İstifadə edilməyən inteqrasiya baxım və gizli açar yükü daşıyır; tarixçədə durur |
| Ləğv etmək, real yolu ayrıca ADR ilə açmaq | **qəbul** | Düzgün yol dövlət PID-i və ya dövlətin nəzarət etdiyi bir müəyyənetmədir; sandbox sınağı daşıyır |

# Dəyişməzlər

| Kod | Qayda |
|---|---|
| IDR1 | Şəxsiyyət xidməti kommersiya məsafədən şəxsiyyət yoxlaması provayderi ilə danışmır; yenidən bağlamaq ADR tələb edir. |
| IDR2 | Real şəbəkədə şəxsiyyət xidməti `IdentityAttestation`, `PseudonymSeed` və sürücülük vəsiqəsi məlumatı vermir; açılış yalnız real bir şəxsiyyət yolu ADR-i ilə. |
| IDR3 | Sandbox-da şəxsiyyət axını yalnız saxta provayderlə işləyir; real şəxsin sənədi və ya üzü emal edilmir. |
| IDR4 | Çip yolu hüquqi rəy və seçilmiş bir üz uyğunlaşdırma üsulu olmadan açılmır. |

# Nəticələr

- Şəxsiyyət xidməti: provayder kodu, parametrləri və testləri silinir; real şəbəkədə yuxarıdakı növlər rədd edilir; sandbox
  saxta provayderlə olduğu kimi işləyir. Serverdəki provayder mühit dəyişənləri və webhook ünvanı ləğv edilir.
- Cüzdan: şəxsiyyət yoxlaması veb görünüşünün icazə siyahısından provayder ünvanları çıxır; real şəbəkədə şəxsiyyət ekranı "hələ
  verilmir" deyir. Şəxsiyyət sənədi olmadan quraşdırma dəyişmir.
- Sənədlər: [[SPEC-ID-0003]], Şəxsiyyət qaydalar kitabı, sandbox bələdçisi (real şəxsiyyətlə sınaq bölməsi), qurum bələdçiləri,
  çərçivə sənədləri və məlumatlandırma mətnləri provayderdən bəhs etməyəcək şəkildə yenilənir.
- Real şəbəkədə "Tamga ilə daxil ol" (təxəllüs) və şəxsiyyət uyğunlaşdırmalı qurum sənədləri real bir şəxsiyyət yolu gələnə
  qədər yoxdur.
- Dəyişdirilən qərarlar: [[ADR-0011]] (şəxsiyyət sübutu üsulu), [[ADR-0039]] (sürücülük vəsiqəsi mənbəyi), [[ADR-0040]] (ləğv
  edilir), [[ADR-0083]] K1(b) fotoşəkil yolu və K11 açılış şərti.

# Status

Qəbul: 2026-11-25, layihə rəhbərliyi.
