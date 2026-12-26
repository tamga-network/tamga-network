---
document_id: ADR-0108
title: "Şəxsiyyət yoxlaması mətnlərinin ADR-0098-dən sonrakı vəziyyətə gətirilməsi"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-25
last_updated: 2026-12-26
summary: >
  [[ADR-0098]] real şəbəkədə şəxsiyyət sənədini və provayderli məsafədən şəxsiyyət yoxlamasını ləğv etdi, lakin şəxsiyyətin
  yoxlanılması spesifikasiyası, Identity Rulebook və [[ADR-0043]] köhnə yolu indiki zamanda təsvir edirdi. Qərar: (K1)
  [[ADR-0043]] K1-in "şərt şəxsiyyətin yoxlanılmasıdır" cümləsi qüvvədən düşür, cüzdan şəxsiyyət sənədi olmadan qurulur və
  istifadə edilir; (K2) bu gün tətbiq ediləcəyi provayder bağlantısı olmayan doqquz qayda (spesifikasiyanın səkkiz qaydası və RB-AP-24) dayandırılır, silinmir, kodları yenidən
  istifadə edilmir; qadağalar və məlumatların qorunması qaydaları qüvvədə qalır; (K3) spesifikasiyada və rulebook-da bu
  bölmələr "dizayn (bu gün yalnız sandbox)" kimi yenidən yazılır, bugünkü real şəbəkə axını önə çəkilir; (K4) əvvəl verilmiş,
  müddəti bitməmiş şəxsiyyət sənədləri üçün qüvvədə qalan qaydalar bir yerdə sadalanır. Qəbul: 2026-12-25. Düzəliş: 2026-12-26 (IDT3 daraldıldı, yeniləmə istisnası yazıldı, RB-AP-24 dayandırılıb).
domain: Identity
related: ["[[ADR-0098]]", "[[ADR-0043]]", "[[ADR-0107]]", "[[ADR-0011]]", "[[ADR-0020]]", "[[ADR-0033]]", "[[ADR-0083]]", "[[ADR-0089]]", "[[ADR-0040]]", "[[ADR-0080]]", "[[SPEC-ID-0003]]", "[[FW-RB-0001]]", "[[FW-RB-0003]]", "[[FW-RB-0005]]"]
translation_of: ADR-0108
source_version: "1.0.0"
---

# Qısaca

Real şəbəkədə bu gün şəxsiyyət sənədi verilmir və şəxsiyyət xidməti heç bir şəxsiyyət yoxlaması provayderinə bağlı deyil
([[ADR-0098]]). Buna baxmayaraq üç sənəd köhnə yolu bu gün işləyirmiş kimi təsvir edirdi. Bu qərar hansı cümlənin qüvvədən
düşdüyünü, hansı qaydanın dayandırıldığını və hansının qüvvədə qaldığını bir-bir sadalayır.

# Kontekst

[[ADR-0098]] (qəbul 2026-11-25) beş şeyi qərara aldı: provayderlə danışan kod və parametrlər silinir (K1); real şəbəkədə şəxsiyyət
sənədi, psevdonim toxumu və sürücülük vəsiqəsi məlumatı verilmir, əvvəl verilmiş şəxsiyyət sənədləri müddətləri bitənə qədər
etibarlı qalır (K2); sandbox-da tək yol nümunə şəxsdir (K3); çip yolu bağlı qalır (K4); cüzdan şəxsiyyət sənədi olmadan qurulur
və istifadə edilir, qurum sənədləri bu müddət ərzində yalnız şəxsiyyət tələb etməyən yollarla verilir (K5).

Qərardan sonra müvafiq sənədlərə tarixli qeydlər əlavə edildi, lakin əsas mətnlər yerində qaldı. Oxucu qeydi ötürüb əsas mətni
oxusaydı, yanlış nəticəyə gələrdi. [[SPEC-ID-0003]]-ün 2026-11-25 tarixli qeydi həmçinin "§3-ün ümumi qaydaları provayderdən
istifadə edən hər sənədi verən qurum üçün qüvvədə qalır" deyirdi; halbuki bu gün nə şəxsiyyət xidməti, nə də başqa bir sənədi verən qurum
provayderə bağlıdır (`ADR-0098/IDR1`, IDP3). K2 bu cümlənin yerini tutur. Bu qərardan əvvəl köhnə yolu indiki zamanda təsvir edən
yerlər (cədvəllər qəbul günündəki mətni göstərir):

**[[SPEC-ID-0003]] (şəxsiyyətin yoxlanılması spesifikasiyası) — 11 yer**

| # | Yer | Mətn nə deyirdi |
|---|---|---|
| 1 | Ön məlumat xülasəsi | Spesifikasiyanın mövzusunu "uzaqdan şəxsiyyət yoxlama provayderi inteqrasiyasının protokol səviyyəsində qaydaları" kimi sadalayır |
| 2 | §1 cədvəli, T2 sətri | (a) yolu kimi "lisenziyalı uzaqdan şəxsiyyət yoxlaması"nı və yer kimi provayderi göstərir |
| 3 | §1 ETSI TS 119 461 qeydi | "Bugünkü sənəd fotoşəkli yolu" deyir; bu yol bu gün yoxdur |
| 4 | §2 axın sxemi | Provayderdə sessiyanın açılmasını, sənəd və selfi səhifəsini, qayıdışı və bildirişi bugünkü axın kimi çəkir |
| 5 | §7 xəta cədvəli | Provayderdə fasilə, bildiriş imzası və bildirişin gəlməməsi sətirləri |
| 6 | §9 giriş abzası | "Məsafədən şəxsiyyətin yoxlanılması Tamga-nın şəxsiyyət xidmətində aparılır və nəticəsi rəqəmsal sənəd kimi cüzdana verilir" |
| 7 | §9 cədvəli | "Səviyyə", "Məlumat nəzarətçisi" (provayderdə sessiyanın silinməsi və saxlama hədəfi), "Webhook" və "Yaş" sətirləri; "Tətbiq" sətri; `issuing_country` qeydi |
| 8 | §9.1 silmə sorğusu | "Təsir" və "Cavab" sətirləri provayderdəki sessiyanın silinməsini bugünkü addım kimi yazır |
| 9 | §9.3 sürücülük vəsiqəsi məlumatı | Giriş cümləsi və "Axın", "Provayderdən oxunan" və "İmtina" sətirləri |
| 10 | Təhlükəsizlik və məxfilik qeydləri | 2-ci və 3-cü bənd (provayder şəxsin sənədini və üzünü görür; gözlənilən ad, soyad və doğum tarixi provayderə verilir) |
| 11 | Açıq məsələlər | 3-cü bənd (ikinci provayder adapteri) və 4-cü bəndin ikinci yarısı (provayderin azyaşlılar üçün həddi) |

**[[FW-RB-0003]] (Identity Rulebook) — 3 yer**

| # | Yer | Mətn nə deyirdi |
|---|---|---|
| 1 | §4.2 "Ön şərt" sətri | Şəxsiyyət sənədinin ön şərtini §4.3-dəki şəxsiyyət yoxlaması kimi yazır |
| 2 | §4.3 cədvəli və "Qaydalar" abzası | İlk sətir sənəd, canlılıq və üz yoludur; abzas provayderin qərar ucunu, bildirişini və fasiləsini bugünkü qayda kimi təsvir edir |
| 3 | §4.3 son abzas | "Şərt etibarlı şəxsiyyət sənədi ilə şəxsiyyətin yoxlanılmasıdır" |

**[[ADR-0043]] (yaş həddi yoxdur) — 6 yer**

| # | Yer | Mətn nə deyirdi |
|---|---|---|
| 1 | Ön məlumat xülasəsi | "Cüzdanı şəbəkədə istifadə etməyin şərti etibarlı şəxsiyyət sənədi ilə şəxsiyyətin yoxlanılmasıdır" |
| 2 | "Qısaca" | Eyni şərt |
| 3 | Kontekst, 2-ci bənd | "Şəbəkədə cüzdanı istifadə etmək … şəxsiyyətin yoxlanılmasını tələb edir" |
| 4 | K1, son cümlə | "Şərt etibarlı şəxsiyyət sənədi ilə şəxsiyyətin yoxlanılmasıdır" |
| 5 | Əsaslandırma cədvəli, qəbul sətri | "Şərt şəxsiyyətin yoxlanılmasıdır" |
| 6 | "Növbəti iş — provayderin həddi" | Bağlı provayderin azyaşlılar üçün həddinin təsdiqlənəcəyini yazır |

[[FW-RB-0001]] (Tamga Rulebook) mətnində ayrıca təsvir yoxdur; yalnız qayda sətirləri var (RB-AP-23, RB-AP-24, RB-AP-25, RB-AP-ID-01…13,
RB-RP-ID-01). Onların vəziyyəti K2-də sadalanır.

Layihə rəhbərliyinin istiqaməti: şəxsiyyəti dövlət və ya dövlətin səlahiyyət verdiyi qurum verir; o yol açılana qədər sənədlər
bu günü düzgün təsvir etməli, köhnə yolun qaydaları da itməməlidir.

# Qərar

**K1 — [[ADR-0043]] K1-in şərt cümləsi qüvvədən düşür.** "Şərt etibarlı şəxsiyyət sənədi ilə şəxsiyyətin yoxlanılmasıdır" cümləsi
və eyni şərti təkrarlayan cümlələr (Kontekstdəki [[ADR-0043]] 1–5, [[SPEC-ID-0003]] §9 "Yaş" sətri, [[FW-RB-0003]] §4.3 son
abzas) qüvvədən düşür. Yerini tutan qayda: cüzdan şəxsiyyət sənədi olmadan qurulur və istifadə edilir ([[ADR-0098]] K5). Şəbəkə
yaş həddi qoymur; bu qayda olduğu kimi qalır ([[ADR-0043]] K1-in ilk cümləsi, K3, YS1, YS2). Şəbəkədəki cüzdan öz minimum
istifadəçi yaşını müəyyən edə bilər ([[ADR-0107]] K2, YS3, YS4). [[ADR-0043]]-ün "provayderin həddi" növbəti işi bağlanır: bağlı
provayder yoxdur (`ADR-0098/IDR1`); provayderi və ya real bir şəxsiyyət yolunu açan qərar azyaşlılar üçün şərti özü yazır.
Valideyn razılığı növbəti işi açıq qalır.

**K2 — Bu gün tətbiq ediləcəyi provayder bağlantısı olmayan qaydalar dayandırılır.** "Dayandırılıb" bu deməkdir: qaydanın mətni
və kodu sənəddə qalır, kod başqa qayda üçün yenidən istifadə edilmir; qayda bu gün tətbiq edilmir, çünki tətbiq ediləcəyi
provayder bağlantısı yoxdur. Dayandırma heç bir qadağanı yumşaltmır: provayderi və ya real bir şəxsiyyət yolunu yenidən bağlamaq
yenə ayrıca qərar tələb edir (`ADR-0098/IDR1`, `IDR2`) və o qərar dayandırılmış qaydaları ya yenidən qüvvəyə mindirir, ya da
dəyişdirir. Meyar təkdir: qaydanın bu gün tətbiq ediləcəyi bir şey varmı? Bu, [[SPEC-ID-0003]]-ün 2026-11-25 tarixli qeydindəki
"§3-ün ümumi qaydaları … qüvvədə qalır" cümləsinin yerini tutur; qeyd buna uyğun düzəldilir. Qaydalar üç qrupa bölünür:

| Qrup | Kodlar | Vəziyyət |
|---|---|---|
| (a) Canlı provayder bağlantısının işləməsi (gözlənilən şəxsiyyət məlumatı, bildiriş, qərar ucu, imtina və fasilə, parametr) | [[SPEC-ID-0003]] §3: IP3, IP6, IP7, IP8, IP9, IP10 · §8: IDP5, IDP8 · [[FW-RB-0001]]: RB-AP-24 (yalnız provayderin nəticəsini səviyyəyə uyğunlaşdıran hissəsi; "səviyyə yoxlayan tərəfə ötürülmür" hissəsi qüvvədə qalır) | **Dayandırılıb** (9 qayda: spesifikasiyanın səkkiz qaydası və RB-AP-24) |
| (b) Qadağalar və məlumatların qorunması qaydaları | [[SPEC-ID-0003]] §3: IP1, IP2, IP4, IP5, IP11 · §8: IDP1, IDP2, IDP3, IDP4, IDP6, IDP7, IDP9, IDP10, IDP11 · [[FW-RB-0001]]: RB-AP-23, RB-AP-25 (açarın təhlükəsizliyi), RB-AP-ID-01, RB-AP-ID-02, RB-AP-ID-03, RB-RP-ID-01 | **Qüvvədədir**; dayandırılmır |
| (c) Növ qaydaları | [[FW-RB-0001]]: RB-AP-ID-04…RB-AP-ID-13 | **Qüvvədədir**; real şəbəkədə yeni sənəd verilmədiyi üçün (`ADR-0098/IDR2`) yalnız əvvəl verilmiş sənədlərə və sandbox-a tətbiq edilir |

(b) qrupunda üç qayda provayderə bağlıdır və bu gün belə tətbiq edilir: IP2 və IDP6 (provayderə yalnız qeyri-şəffaf istinad gedir)
sandbox-ın nümunə şəxs provayderində; IP5 (provayderdəki saxlama müddəti) ləğv edilmiş provayderdə əvvəlki sessiyalardan qalan
məlumat üçün, münasibət bitənə qədər. IP4 və RB-AP-23 əvvəl verilmiş sənədlərin nəticə xülasələri üçün qüvvədədir.

Sandbox-ın nümunə şəxsli axını üçün işarələr: (a) qrupundan IP7 ilə IDP5-in "qərar qərar ucundan təsdiqlənir" yarısı
sandbox-da nümunə şəxs provayderi ilə tətbiq edilir. IP10-un interfeys yarısı sandbox-da daha dar formada tətbiq edilir; provayder və
iş axını parametri yarısı tətbiq edilmir. IP8-in birinci yarısı tətbiq edilir (nümunə şəxs təsdiqlənməzsə kod və sənəd yaradılmır);
ikinci yarısı da tətbiq edilir: şəxsiyyət xidməti nümunə şəxs provayderinin vəziyyətini cüzdana ötürmür (2026-12-26 düzəlişi,
bənd 6). RB-AP-24-ün uyğunlaşdırma yarısı sandbox-da [[SPEC-ID-0003]] §5 cədvəli ilə tətbiq edilmir:
şəxsiyyət xidməti nümunə şəxsin təsdiqini T səviyyəsi sahəsinə yazmır, yalnız yoxlama üsulunu və yolunu qeyd edir; şəxsiyyət
sənədinin təqdimatını qəbul edən sənədi verən xidmət bağlamanı öz qeydində T2 kimi işarələyir. Səviyyə sənədə yazılmır və yoxlayan
tərəfə ötürülmür. Qalanların sandbox-dakı qarşılığı spesifikasiyada (§3, §8) bir-bir işarələnib. (b) və (c) qrupları sandbox-da olduğu kimi tətbiq edilir (məlumatlandırma və açıq razılıq, şəxsə aid
sahələri saxlamamaq, şəxsiyyət nömrəsinin yalnız şəxsiyyət sənədində daşınması, nüsxələr, ləğv). Sandbox-da real şəxsin sənədi
və ya üzü emal edilmir (`ADR-0098/IDR3`).

Sürücülük vəsiqəsi məlumatı (DL1…) və çip yolu (CV1…) qaydaları bu qərarın əhatə dairəsindən kənardır; vəziyyətləri [[ADR-0098]]
K2 və K4-də yazılıb. [[SPEC-ID-0003]] §4, §5 və §6 kod daşımır; §4 və §5 bu gün də "tarixi" kimi işarələnib və belə qalır, §6
interfeysi provayderli yolun dizaynı kimi qalır; sandbox-ın nümunə şəxs provayderi daha dar interfeys tətbiq edir.

**K3 — Spesifikasiya və rulebook yenidən yazılır.** Kontekstdə sadalanan yerlər bu qaydada yenidən yazılır:

1. Önə bugünkü real şəbəkə axını gəlir: şəxsiyyət xidməti real şəbəkədə bu gün yeni sənəd kimi yalnız e-poçt sənədini verir;
   telefon sənədi müəyyən edilib, hələ açılmayıb ([[FW-RB-0005]]). Bundan başqa yalnız mağaza yoxlama kodu yolu ([[ADR-0033]]) və
   əvvəl verilmiş şəxsiyyət qeydlərinin nüsxə yenilənməsi ([[ADR-0089]] K3) işləyir. Qurum sənədləri şəxsiyyət tələb etməyən
   yollarla verilir (PIN-li təklif və bilet, [[ADR-0098]] K5); şəxsiyyətə bağlı təklif və şəxsin başlatdığı sorğu yolu
   ([[ADR-0020]] K3, K4) yalnız sandbox-da işləyir.
2. Provayderli məsafədən yoxlamanı və şəxsiyyət sənədi axınını təsvir edən bölmələr "dizayn (bu gün yalnız sandbox)" başlığı
   altına alınır və keçmiş və ya şərt formasında yazılır.
3. Dayandırılmış qaydalar cədvəllərində "dayandırılıb" kimi işarələnir (K2); mətnləri olduğu kimi saxlanılır.
4. Bölmə nömrələri və kodlar saxlanılır; başqa sənədlərdəki istinadlar pozulmur.

Bu, mətn düzəlişidir: şəxsiyyət xidmətinin, cüzdanın və ya yoxlayanın davranışı eyni qalır; kod dəyişikliyi tələb olunmur.

**K4 — Əvvəl verilmiş şəxsiyyət sənədləri üçün qüvvədə qalan qaydalar.** Real şəbəkədə [[ADR-0098]]-dən əvvəl verilmiş, müddəti
bitməmiş şəxsiyyət sənədləri üçün bu qaydalar qüvvədədir və yenidən yazılan mətndə bir yerdə sadalanır ([[SPEC-ID-0003]] §9.4):

1. **Etibarlılıq.** Sənəd şəxsiyyət qeydinin bitməsinə qədər etibarlıdır; qeyd yenilənmir ([[ADR-0098]] K2). "Yenilənmir" qeydə
   aiddir: qeydin nüsxələri qeydin bitməsinə qədər yenilənməyə davam edir ([[ADR-0089]] K3; bugünkü davranış); şəxsiyyət yoxlaması
   yenidən aparılmır. Cüzdan provayderi siyahıda dayandırılmış olduqda yeniləmə dayanır; provayder ləğv edilmiş, təqaüdə çıxmış
   (`RETIRED`) və ya siyahıda yoxdursa, qeyd ləğv edilir ([[ADR-0089]] K5).
2. **Məlumat məsuliyyəti.** Bu məlumat üçün məlumat nəzarətçisi şəbəkədir ([[ADR-0011]] K4, [[FW-RB-0003]] §4.4).
3. **Təsvirin saxlanmaması.** Sənədin təsviri, selfi, video və OCR xam məlumatı saxlanılmır; sənəd verildikdən sonra şəxsə aid
   sahələr saxlanılmır (IP4, IDP4, IDP9, RB-AP-23, RB-AP-ID-03).
4. **Silmə tələbində ləğv.** Şəxsin silmə sorğusu qeydin bütün nüsxələrini ləğv edir, qeydi və ona bağlı jurnal sətirlərini silir
   ([[SPEC-ID-0003]] §9.1). Provayderdəki sessiyanın silinməsi artıq xidmət vasitəsilə tələb edilə bilmir; cavabda bu `provider:
   "partial"` kimi görünür. Ləğv edilmiş provayderdə qalan sessiya məlumatının silinməsi provayderlə hesab və müqavilə münasibəti
   bitirilərkən ([[ADR-0098]] K1) provayderdən yazılı şəkildə tələb edilir.
5. **Vaxta əsaslanan silinmə.** Müddəti bitmiş və ya ləğv edilmiş qeyd ən gec 30 gün sonra, hadisə jurnalı sətirləri 365 gün
   sonra silinir ([[SPEC-ID-0003]] §9 "Məlumat nəzarətçisi" sətri).
6. **Ləğv və bağlı sənədlər.** Cüzdan vahidi ləğv edildikdə qeydə bağlı nüsxələr ən gec 24 saat ərzində ləğv edilir
   (RB-AP-ID-12); şəxsiyyət növlərində dayandırma yoxdur, ləğv qalıcıdır (RB-AP-ID-13); bağlı sürücülük vəsiqəsi məlumatı şəxsiyyət
   sənədi ilə birlikdə ləğv edilir və ya silinir (RB-AP-ID-10).
7. **Şəxsiyyət nömrəsi.** Milli şəxsiyyət nömrəsi yalnız şəxsiyyət sənədində və seçici paylaşım ilə daşınır; alan qurum
   uyğunlaşdırma açarlarını saxlamır və jurnala yazmır (IDP10, RB-AP-ID-04, RB-RP-ID-01).
8. **Yoxlama.** Etibar siyahısındakı şəxsiyyət xidməti qeydi yerində qalır; müddəti bitməmiş sənədlər yoxlanılmağa davam edir
   ([[ADR-0098]] K2).

# Əsaslandırma / alternativlər

| Seçim | Qərar | Səbəb |
|---|---|---|
| Heç nə etməmək (tarixli qeydlər kifayətdir) | rədd | Əsas mətn qeydlə ziddiyyət təşkil edir; oxucu real şəbəkədə məsafədən şəxsiyyət yoxlaması aparıldığını düşünə bilər. [[ADR-0043]]-ün şərt cümləsi [[ADR-0098]] K5 ilə açıq ziddiyyətdədir |
| Provayder qaydalarını silmək | rədd | Kodlar başqa sənədlərdə xatırlanır; silinən kod yenidən istifadə edilə bilər və köhnə istinadlar yanlış qaydaya gedər. Real bir şəxsiyyət yolu açılsa, eyni qaydalar (bildiriş imzası, qərar ucundan təsdiq, qeyri-şəffaf istinad) yenidən lazım olar |
| Bütün şəxsiyyət qaydalarını birlikdə dayandırmaq | rədd | Qadağalar və məlumatların qorunması qaydaları da dayandırılardı; onlar əvvəl verilmiş sənədlər və sandbox üçün bu gün də lazımdır |
| **Yalnız bu gün tətbiq ediləcəyi provayder bağlantısı olmayan qaydaları dayandırmaq, mətni bu günə görə yenidən yazmaq** | **qəbul** | Sənədlər bu günü düzgün təsvir edir; qaydalar və kodlar itmir; qadağalar yumşalmır |

# Dəyişməzlər

| Kod | Qayda |
|---|---|
| IDT1 | Cüzdan şəxsiyyət sənədi olmadan qurulur və istifadə edilir; şəbəkə cüzdanı istifadə etmək üçün şəxsiyyət yoxlaması şərti qoymur. |
| IDT2 | Dayandırılmış qayda silinmir və kodu yenidən istifadə edilmir; onu yalnız provayderi və ya real bir şəxsiyyət yolunu açan qərar yenidən qüvvəyə mindirir və ya dəyişdirir. |
| IDT3 | Dayandırma qadağaları və məlumatların qorunması qaydalarını əhatə etmir: məsafədən şəxsiyyət yoxlama provayderi ilə yalnız şəxsiyyət xidməti əlaqə qurur, təsvir və xam məlumat saxlanılmır, şəxsiyyət nömrəsi yalnız şəxsiyyət sənədində daşınır. |
| IDT4 | Əvvəl verilmiş şəxsiyyət sənədi şəxsiyyət qeydinin bitməsinə qədər etibarlıdır; cüzdan provayderinin siyahıda dayandırılması, ləğvi, fəaliyyətinin başa çatdırılması və ya siyahıda olmaması halları istisnadır ([[ADR-0089]] K5). Şəxsin silmə sorğusu bütün nüsxələrini ləğv edir və qeydi silir. |

# Tətbiq ardıcıllığı

1. [[ADR-0043]]: K1 və şərti təkrarlayan yerlər üçün tarixli qeyd (qərar mətni yerində qalır); "provayderin həddi" növbəti işinə
   bağlanış qeydi; 2026-12-25 tarixli status qeydindəki istinad bu qərara çevrilir.
2. [[SPEC-ID-0003]]: ön məlumat xülasəsi və 2026-11-25 tarixli qeyd, §1 (T2 sətri və ETSI qeydi), §2, §3 və §8 (dayandırma
   işarələri), §7, §9 və cədvəlləri, §9.1, §9.3, təhlükəsizlik və məxfilik qeydləri, açıq məsələlər 3 və 4; K4 siyahısı §9-a
   əlavə edilir (§9.4).
3. [[FW-RB-0003]]: §4.2 "Ön şərt" sətri, §4.3 (cədvəl, qaydalar abzası, yaş abzası), §4.4 (K4 ilə eyni sözlər); §6.1 müddət
   cədvəli (psevdonim toxumu sətri; 2026-12-26 düzəlişi). Eyni sətir [[FW-POL-0001]] §2 cədvəlində də düzəldilir.
4. [[FW-RB-0001]]: qayda sətirləri olduğu kimi qalır; RB-AP-ID-01 və RB-AP-23 üçün "bu gün bağlı provayder yoxdur" qeydi.
   RB-AP-24 sətrinə dayandırma işarəsi (2026-12-26 düzəlişi).
5. İngilis və Azərbaycan dillərinə tərcümələr; ARF saytının ingiliscə səhifələri və buraxılış arxivi.
6. Qayda indeksi yenidən yaradılır; dəyişikliklər jurnalı və qərar reyestri yenilənir.
7. [[ADR-0040]] və [[ADR-0080]]: kontekstdəki geniş cümlə üçün tarixli qeyd (2026-12-26 düzəlişi).

Bu, mətn qərarıdır; kod dəyişikliyi yoxdur.

# Status

**Accepted — 2026-12-25.** DECISIONS: D-ID-23.

**Düzəliş — 2026-12-26 (layihə rəhbərliyinin təsdiqi ilə).** Qəbuldan sonrakı oxunuşda üç yer düzəldildi, eyni təsdiqin uyğunluq nəticəsi
kimi daha altı yer (aşağıda 4–9); yuxarıdakı qərar mətni buna uyğun dəyişdirildi. Davranış dəyişmədi; kod dəyişikliyi yoxdur.

1. **IDT3 daraldıldı.** Köhnə mətn "şəxsiyyət yoxlaması yalnız şəxsiyyət xidmətində aparılır" deyirdi; bu, qurumların öz şəxsiyyət
   yoxlama yollarını (e-poçt və SMS, qeydiyyat masası) da qadağan edirmiş kimi oxunurdu. Yeni mətn qadağanı olduğu kimi yazır:
   məsafədən şəxsiyyət yoxlama provayderi ilə yalnız şəxsiyyət xidməti əlaqə qurur (RB-AP-ID-01, [[SPEC-ID-0003]] §8).
2. **K4 bənd 1-ə yeniləmə istisnası yazıldı.** Cüzdan provayderi siyahıda dayandırılmış olduqda yeniləmə dayanır; provayder ləğv
   edilmiş, təqaüdə çıxmış (`RETIRED`) və ya siyahıda yoxdursa, qeyd ləğv edilir ([[ADR-0089]] K5). Qayda yeni deyil; K4 siyahısında
   çatışmırdı.
3. **RB-AP-24 dayandırıldı.** [[FW-RB-0001]]-in bu qaydasının provayderin nəticəsini səviyyəyə uyğunlaşdıran hissəsi (a) qrupuna
   əlavə edildi; "səviyyə yoxlayan tərəfə ötürülmür" hissəsi qüvvədə qalır. Həmin bölmənin digər qaydası, API açarının
   təhlükəsizliyi, (b) qrupuna yazıldı və qüvvədədir. Dayandırılmış qaydaların sayı beləliklə doqquzdur: [[SPEC-ID-0003]]-ün səkkiz
   qaydası və RB-AP-24.

Eyni təsdiqin ardıcıllıq nəticələri kimi həmin gün bu yerlər də düzəldildi:

4. **IDT4 yeniləmə istisnasını xatırladır.** Qayda "qeydin bitməsinə qədər etibarlıdır" deyirdi və K4 bənd 1-dəki istisnanı
   daşımırdı. Əlavə edildi: cüzdan provayderinin siyahıda dayandırılması, ləğvi, fəaliyyətinin başa çatdırılması və ya siyahıda
   olmaması halları istisnadır ([[ADR-0089]] K5).
5. **K2-nin sandbox işarələri spesifikasiya ilə uyğunlaşdırıldı.** Köhnə mətn "IP10 sandbox-da tətbiq edilir" və "§6 interfeysi
   sandbox-da istifadə edildiyi üçün qalır" deyirdi. Yeni mətn: IP10-un interfeys yarısı sandbox-da daha dar formada tətbiq edilir,
   provayder və iş axını parametri yarısı tətbiq edilmir; §6 interfeysi provayderli yolun dizaynı kimi qalır, sandbox-ın nümunə şəxs
   provayderi daha dar interfeys tətbiq edir.
6. **IP8-in ikinci yarısının sandbox vəziyyəti yazıldı.** "İmtina səbəbi provayderin dilində çatdırılmır" yarısı sandbox-da tətbiq
   edilmir: nümunə şəxs provayderinin vəziyyəti xəta təsvirində cüzdana ötürülür. Real provayder qoşularsa IP8 tətbiq edilməlidir.
   (2026-12-26, həmin gün: tətbiq düzəldildi; şəxsiyyət xidməti provayderin vəziyyətini cüzdana ötürmür, IP8 sandbox-da da tətbiq edilir.)
7. **RB-AP-24-ün sandbox vəziyyəti yazıldı.** Şəxsiyyət xidməti nümunə şəxsin təsdiqini T səviyyəsi sahəsinə yazmır; üsulu və yolu
   qeyd edir. Şəxsiyyət sənədinin təqdimatını qəbul edən sənədi verən xidmət bağlamanı öz qeydində T2 kimi işarələyir. Səviyyə
   sənədə yazılmır və yoxlayan tərəfə ötürülmür.
8. **Psevdonim toxumunun etibarlılıq sətri düzəldildi** ([[FW-RB-0003]] §6.1; eyni sətir [[FW-POL-0001]] §2). Köhnə mətn "şəxsiyyət sənədi ilə birlikdə yenilənir"
   deyirdi. Toxum şəxsiyyət sənədi ilk dəfə veriləndə bir dəfə verilir; nüsxələr yenilənəndə yenidən verilmir. Real şəbəkədə bu gün
   yeni şəxsiyyət sənədi və toxum verilmir ([[ADR-0098]]; mağaza baxış kodu yolu ayrıdır, [[ADR-0033]]).
9. **Əvvəlki qərarlardakı geniş cümləyə qeyd əlavə edildi.** [[ADR-0040]] və [[ADR-0080]] kontekstindəki "şəxsiyyətin yoxlanılması
   yalnız şəxsiyyət xidmətində aparılır" cümləsinin əhatəsi 1-ci bənddəki daraltma ilə eynidir; hər iki qərara tarixli qeyd əlavə edildi.
