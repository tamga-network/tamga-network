---
document_id: SPEC-WALLET-0001
title: "Rəqəmsal cüzdan qaydaları"
status: Active
version: 1.0.0
created: 2026-09-09
last_updated: 2026-12-26
summary: >
  Rəqəmsal cüzdanın açar, yerli yaddaş, cihaz dəyişməsi və təsdiq dizaynını müəyyən edir. Mərkəzi nəticə bir ZİDDİYYƏTİN həllidir: [[SPEC-CRED-0001]] §3 sənəd sahibi açarının təhlükəsiz zonadan çıxa bilməyəcəyini bildirir, lakin layihə qeydlərindəki "24 sözlük seed ilə ehtiyat nüsxə" dizaynı açarın bərpa oluna biləcəyini nəzərdə tuturdu. İkisi eyni anda doğru ola bilməz — seed-dən törədilə bilən sənəd sahibi açarı isə rəqəmsal sənədi ÖTÜRÜLƏ BİLƏN edərək holder binding boşluğunu arxa qapıdan geri qaytarır. Qərar: açarlar seed-dən törədilmir; cüzdan sənədlərin ehtiyat nüsxəsini almır, cihaz dəyişdikdə sənədlərin YENİDƏN VERİLMƏSİ tələb olunur; cihazdan kənara daşınan yeganə şey şəxsin başlatdığı köçürmə faylıdır ([[ADR-0078]]). Bundan əlavə, toplu verilən nüsxələrin hər yoxlayan tərəf üçün sabit ("yapışqan") istifadəsi iki açıq məsələni birdən bağlayır.
translation_of: SPEC-WALLET-0001
source_version: "1.0.0"
---

# Qısaca

Bu sənəd Tamga Network ilə uyğun hər bir rəqəmsal cüzdanın daxilində riayət etməli olduğu qaydaları izah edir: açarlar, telefondakı qeyd,
cihaz dəyişməsi, təsdiq ekranı və sənəd nüsxələri. Oxucusu cüzdan tərtibatçılarıdır; Tamga Wallet (ayrıca repozitoriya) bu qaydaların istinad
tətbiqidir.

**Nə vaxt oxunmalıdır**

- Əvvəlcə [Məxfilik](/concepts/privacy) və [Sənədin təqdim edilməsi](/concepts/presentation) konsepsiya səhifələrini oxuyun.
- Koda keçərkən [[GUIDE-0005]] bu qaydaları `@tamga-network/wallet-core` ilə necə yerinə yetirəcəyinizi göstərir.
- Cüzdanın qurum və [[t:verifier|yoxlayan tərəflə]] əlaqə saxladığı protokollar burada deyil: [[SPEC-PROTO-0001]] və [[SPEC-PROTO-0002]].

**Sadə izah**

Sənədə bağlı açarlar telefonun təhlükəsiz aparat hissəsində yaradılır və oradan heç vaxt çıxmır; buna görə ehtiyat nüsxəyə düşmür, telefon
dəyişdikdə sənədlər qurumdan yenidən alınır. Şəxs hər paylaşımda nəyin kimə getdiyini görür və təsdiqləyir; lazım olandan artıq
məlumat istəyən sayt üçün ayrıca xəbərdarlıq göstərilir. Cüzdan eyni sənədin bir neçə nüsxəsini saxlayır: eyni sayta həmişə eyni nüsxəni, fərqli
saytlara fərqli nüsxələri təqdim edir; beləliklə saytlar şəxsi bir-biri ilə uyğunlaşdıra bilmir. "Tamga ilə daxil ol" funksiyasında hər sayt üçün
ayrıca psevdonim istifadə olunur. Şəxs istəsə, cüzdanı sıfırlayaraq məlumatlarını həm Tamga xidmətlərindən, həm də telefondan silə bilər.

---

# Əhatə dairəsi

Cüzdanın **daxili** dizaynı: açarların idarə edilməsi, yerli yaddaş, cihaz dəyişməsi və köçürmə,
təsdiq interfeysi, sənəd nüsxələrinin istifadəsi, sxem keşi.

Protokollar [[SPEC-PROTO-0001]] və [[SPEC-PROTO-0002]] sənədlərində verilir. [[t:WIA]] və [[t:key-attestation]]
[[ADR-0025]] sənədindədir; bu sübutları [[t:wallet-provider|cüzdan provayderi]] verir.

---

# 1. Həll edilən ziddiyyət — Açarın ehtiyat nüsxəsi çıxarıla bilərmi?

Bu bölmə sənədin ən vacib hissəsidir, çünki **mövcud iki dizayn qərarı
bir-birinə zidd idi.**

## 1.1 Ziddiyyət

[[SPEC-CRED-0001]] §3 deyir:

> Açar cihazın secure element-ində yaradılır (Secure Enclave/StrongBox), heç vaxt
> ixrac edilə bilməz → **sənəd ötürülə bilməz.**

Layihə qeydlərindəki ehtiyat nüsxə dizaynı isə bunu nəzərdə tuturdu:

> 24 sözlük toxum + məcburi PIN; serverdə şifrələnmiş ehtiyat nüsxə (server onu deşifrə edə bilməz).

Əgər toxum cüzdanı **istifadəyə yararlı** vəziyyətdə bərpa edirsə, deməli [[t:holder|sənəd sahibi]] açarını
da bərpa edir. Lakin sənəd sahibi açarı təhlükəsiz zonadan çıxa bilmirsə,
toxum onu bərpa edə bilməz.

**İkisi eyni anda doğru ola bilməz.**

## 1.2 Açar nə üçün toxumdan törədilə bilməz

Cəlbedici variant belədir: sənəd sahibi açarlarını toxumdan törət, proqram təminatında saxla, hər
yerdə bərpa oluna bilsin.

Bu variant **rədd edilmişdir**, çünki [[t:holder-binding]] sənədini bütövlükdə puça çıxarır:

| | Nəticə |
|---|---|
| Toxum → sənəd sahibi açarı törədilə bilər | Toxum paylaşıla bilər |
| Toxum paylaşıla bilər | Sənəd **ötürülə bilər** |
| Sənəd ötürülə bilər | [[SPEC-CRED-0001]] §3-dəki boşluq geri qayıdır |

Həmin sənədin öz ifadəsi ilə: "tələbə sənədini dostunun cüzdanına
yüklədir" hücumu sənəd verilərkən bağlanır, lakin **bərpa zamanı** yenidən
açılmış olur. Arxa qapı ön qapıdan daha təhlükəlidir, çünki ora heç kim
baxmır.

## 1.3 Qərar

**Dəyişməz qayda WL1:** Sənəd sahibi açarları **seed-dən törədilmir** və cihazın təhlükəsiz
zonasından **heç vaxt çıxmır.**

**Dəyişməz qayda WL2:** Cüzdan sənədlərin **ehtiyat nüsxəsini almır**: sənədlər
cihazdakı aparat açarına bağlıdır və daşınmır. Yeni cihazda sənədin yenidən
verilməsi tələb olunur. Cüzdanın cihazdan kənara daşıdığı yeganə şey şəxsin
başlatdığı köçürmə faylıdır (§7.5); fayl sənəd dəyəri, nüsxə və açar ehtiva
etmir. (Bu qayda 2026-11-12-yə qədər "ehtiyat nüsxə sənədləri və manifesti
daşıyır" deyirdi; belə ehtiyat nüsxə heç vaxt hazırlanmadı — [[ADR-0078]].)

Bu, qəbul edilmiş istifadəçi təcrübəsi bədəlidir. Alternativi sistemin
əsas təhlükəsizlik xüsusiyyətini itirməkdir.

## 1.3b Qiymətləndirilmiş üçüncü yol (review R10)

Qərar iki variant arasında verilmişdi; üçüncü variant da var və açıq şəkildə
rədd edilməlidir: **platforma ilə sinxronlaşdırılan açarlar** (iCloud Keychain /
Google Password Manager tipli, aparat dəstəkli, lakin cihazlar arasında daşına bilən
açar sinifləri).

| | Qiymətləndirmə |
|---|---|
| Üstünlük | Cihaz dəyişdikdə sənədlərin yenidən verilməsi tələb olunmur; istifadəçi təcrübəsi ən yaxşısıdır |
| Çatışmazlıq 1 | Etibar Tamga-dan **Apple/Google-a** keçir — açarın hara getdiyini onlar müəyyən edir |
| Çatışmazlıq 2 | Eyni hesabdakı başqa cihaz açarı əldə edir → "sənəd ötürülə bilməz" prinsipi (WL1) hesab səviyyəsində pozulur |
| Çatışmazlıq 3 | EUDI ARF bu sinfi W3 (sertifikatlı WSCD) hesab etmir; dövlət mərhələsində dövlət uyğunluğu riskə düşür |

**Rədd edildi.** Lakin genişlənmə mərhələsində W2 səviyyəsi üçün isteğe bağlı "asan
bərpa" rejimi kimi yenidən nəzərdən keçirilə bilər — əgər istifadəçi şüurlu şəkildə
aşağı təminat səviyyəsini seçirsə. Hazırda bu, məhsulun mürəkkəbləşməsinə dəyməz.

## 1.4 Toxum və ehtiyat nüsxə yoxdur ([[ADR-0078]])

İlk dizayn 24 sözlük toxumdan törəyən açarla şifrələnmiş ehtiyat nüsxə nəzərdə
tuturdu: sənədlərin özü, "manifest" (hansı qurumdan hansı tip) və ayarlar. Bu
ehtiyat nüsxə hazırlanmadı və hazırlanmır:

| | |
|---|---|
| Bərpa ediləcək bir şey yoxdur | Bərpa edilən sənəd oxuna bilir, lakin təqdim edilə bilmir; açarı köhnə cihazda qalır |
| Bədəli var | Sənəd dəyərlərinin cihazdan kənarda nüsxəsi yaranır; şifrələnmiş olsa belə, sızma səthidir |
| Onu əvəz edən var | "Hansı sənədləri yenidən almalıyam" siyahısı köçürmə faylındadır (§7.5) |

Cüzdanda toxum sözləri və şəxsdən saxlaması tələb olunan bərpa ifadəsi yoxdur.
Cüzdanın daşıdığı yeganə şey şəxsin öz parolu ilə şifrələdiyi köçürmə faylıdır.
Sayt psevdonimlərinin toxumu ayrı şeydir: şəxsiyyət xidmətindən gəlir, cihazın
təhlükəsiz anbarında qalır və daşınmır (§5.4, WL15).

---

# 2. Açar arxitekturası

## 2.1 Açar növləri

| Açar | Harada | İxrac edilə bilər | Ömür |
|---|---|---|---|
| **Sənəd sahibi açarları** (bir alışda N ədəd) | Secure Enclave / StrongBox | **Xeyr** | Sənədin ömrü |
| **Cüzdan nümunəsi açarı** | Təhlükəsiz zona | Xeyr | Quraşdırmanın ömrü |

## 2.2 Cüzdan təminat səviyyələri

[[PM-ASSUR-0001]] A oxunun cüzdan tərəfindəki komponenti:

| Səviyyə | Açar yaddaşı | Faza |
|---|---|---|
| **W1** | Proqram təminatı (təhlükəsiz zona yoxdur) | Dəstəklənmir (sandbox siyahısındakı şəbəkənin öz sınaq ssenariləri üçün test açarı istisna olmaqla — [[ADR-0042]] K5) |
| **W2** | Cihazın təhlükəsiz zonası (Secure Enclave / StrongBox) | **ilk mərhələ üçün minimum** |
| **W3** | Sertifikatlı WSCD | Dövlət mərhələsi |

**Dəyişməz qayda WL3:** W1 cüzdan dəstəklənmir (sandbox siyahısındakı şəbəkənin öz sınaq ssenariləri üçün test açarı istisna olmaqla — [[ADR-0042]] K5). Təhlükəsiz zonası olmayan cihazda
Tamga Wallet quraşdırılmır — istifadəçiyə aydın xəbərdarlıqla rədd edilir.

## 2.3 PIN

Yoxlayan tərəfə təqdimat üçün təhlükəsiz zonadakı açara çıxışın şərti **istifadəçinin doğrulanmasıdır**; doğrulama açarı şifrələmir (bunu aparat təminatı edir).
Doğrulamanın yolu açarın harada saxlandığından asılıdır:

- **Təhlükəsiz aparat açarı olan cihazda** sənəd açarı telefonun kilidinə bağlıdır: yalnız kilid açıq olduqda və cihazın
  biometriyası və ya cihaz parolu ilə istifadə olunur. Təqdimat təsdiqi bu əməliyyat sistemi sorğusudur (tək sorğu); tətbiqin ayarları
  onu söndürə bilməz. Bu yolda tətbiq PIN-i və tətbiqdaxili biometriya yalnız cüzdanın kilidini açır.
- **Proqram açarı yolunda** (təhlükəsiz aparatdan istifadə edə bilməyən mühit; yalnız inkişaf yığımında və sandbox-da keçərli müvəqqəti kənarlaşma) təqdimat təsdiqi tətbiq PIN-i və ya
  tətbiqdaxili biometriyadır.

| Qayda | Dəyər |
|---|---|
| Uzunluq (tətbiq PIN-i) | Ən azı 6 rəqəm |
| Biometriya | PIN-in **əvəzinə** deyil, onunla yanaşı (ehtiyat variant PIN-dir) |
| Cəhd | Ardıcıl 5-ci səhv cəhddən sonra 30 san gözləmə; sonrakı hər səhv cəhddə gözləmə iki dəfə artır (1 dəq, 2 dəq, …), ən çoxu 1 saat. Sayğac cihazda daimidir: tətbiqi bağlamaq və ya saatı geri çəkmək gözləməni qısaltmır; düzgün PIN sayğacı sıfırlayır. Rəqəmsal cüzdan səhv cəhdlərə görə öz-özünə silinmir. Unudulmuş PIN üçün bərpa yoxdur: şəxs cüzdanı özü sıfırlayır (telefonun öz kilidi ilə təsdiqləyir) və sənədləri yenidən alır (§7.6) |
| Təqdimatın təsdiqi | Yoxlayan tərəfə hər təqdimatda istifadəçinin doğrulanması **məcburidir**: təhlükəsiz aparatda cihaz biometriyası və ya cihaz parolu; proqram açarı yolunda PIN və ya biometriya |
| Ehtiyat variant | Əməliyyat sisteminin sorğusu texniki və ya müvəqqəti səbəbdən göstərilə bilmirsə (ön planda pəncərə yoxdur, doğrulama xidməti əlçatan deyil), tətbiq PIN-i soruşulur. İstifadəçi sorğudan **imtina edərsə**, ehtiyat variant yoxdur: təqdimat edilmir |

**Təqdimatın təsdiqi sətri vacibdir:** Yoxlayan tərəfə təqdimat istifadəçinin şüurlu hərəkəti olmalıdır. Açıq
rəqəmsal cüzdanın arxa planda səssizcə təqdimat etməsinin qarşısı alınır. Şəxsin başlatmadığı axınlar (keçid kartının yenilənməsi, nüsxənin
yenilənməsi) sorğu göstərmir; doğrulama tələb olunursa, həmin dövr ötürülür.

**Keçid kartı icazəsinin müddəti (WL13).** Keçid kartı hər göstərişdə istifadəçi doğrulaması tələb etməyən yeganə axındır; buna
görə qeydiyyat zamanı verilən razılıq müddətlə məhdudlaşdırılır. Rəqəmsal cüzdan müddəti 6 ayı (184 gün) keçən icazəni (`exp` − `iat` və
`exp` − indi) saxlamır. Yeganə istisna birdəfəlik biletdir (`single_use`): icazənin `exp` dəyəri tədbirin sonudur
([[ADR-0012]] K4) və bilet ilk keçiddə tükənir; tədbir 6 aydan sonrakı tarixdə ola bildiyi üçün bu icazə 6 aylıq həddə tabe
deyil. İcazənin digər yoxlamaları (qeydiyyatda olan RP/terminal qrupu, əhatə, geri götürmə) birdəfəlik biletdə də eyni qaydada
tətbiq olunur.

---

# 3. Yerli yaddaş

```
┌──────────────────────────────────────┐
│ Secure area (hardware)               │
│   holder keys — cannot leave         │
├──────────────────────────────────────┤
│ Encrypted local database             │
│   credentials    SD-JWT strings      │
│   batch_state    copy ledger         │
│   verifier_map   sticky mapping      │
│   schema_cache   Type Metadata       │
│   presentation_log  presentation log │
│   settings                           │
└──────────────────────────────────────┘
```

**Dəyişməz qayda WL4:** `presentation_log` avtomatik olaraq və ya serverə **heç bir halda** çıxmır; yalnız şəxsin özünün başlatdığı, öz parolu ilə şifrələnmiş ixracda (Aİ TS10, [[ADR-0027]]) cihazdan çıxır —
ehtiyat nüsxəyə də daxil edilmir ([[SPEC-PROTO-0002]]/PV8). Ehtiyat nüsxəyə daxil edilsəydi, cihaz dəyişdikdə
şifrələnmiş şəkildə də olsa serverə yüklənər və davranış profili
mərkəzləşmiş olardı.

İstifadəçi bu qeydi görə və silə bilər.

---

# 4. Sənəd nüsxələrinin idarə edilməsi

> Bu bölmə [[SPEC-PROTO-0001]] Açıq Məsələ 1 və [[SPEC-CRED-0002]] Açıq Məsələ 3-ü
> bağlayır.

## 4.1 Sabit nüsxə qaydası

**Dəyişməz qayda WL5:** Yoxlayan tərəfə **həmişə eyni** nüsxə təqdim edilir.
Fərqli yoxlayan tərəflərə **fərqli** nüsxələr təqdim edilir.

```
verifier_map: (verifier_id, vct) → copy_index
```

Əsaslandırma iki istiqamətli məntiqə söykənir:

| İstiqamət | Səbəb |
|---|---|
| **Eyni yoxlayan tərəfə eyni nüsxə** | Yoxlayan tərəf onsuz da şəxsin kim olduğunu bilir (müraciət adlıdır). Fərqli nüsxə təqdim etmək korrelyasiyaya qarşı qazanc vermir, yalnız nüsxə sərf edir. |
| **Fərqli yoxlayan tərəfə fərqli nüsxə** | İki yoxlayan tərəf əməkdaşlıq etsə, `cnf` və `idx` vasitəsilə uyğunlaşdırma apara bilməz ([[SPEC-CRED-0003]] §9.4). |

`verifier_id` yoxlayan tərəfin etibar siyahısındakı **daimi kimliyidir**: qeydiyyatdakı domen adı (`dns_name`; [[ADR-0034]] CI4).
Sorğudakı [[t:x509_hash]] client identifier-i ([[SPEC-PROTO-0002]] §2.1) giriş sertifikatı yeniləndikdə dəyişir; buna görə
uyğunlaşdırmanın açarı o deyil. Yalnız qeydiyyatı tapılmayan (qeydiyyatsız) yoxlayan tərəfdə, domen adı məlum olmadığı üçün onun
yerinə istifadə olunur.

**Nüsxə nə vaxt istifadə olunmuş sayılır:** təqdimat cihazdan çıxdığı anda. Cüzdan nüsxəni göndərmədən **əvvəl** daimi olaraq
işarələyir. Yoxlayan tərəf təqdimatı alıb xəta qaytarsa və ya cavab yolda itsə də, nüsxə həmin yoxlayan tərəfə aid qalır; başqa
yoxlayan tərəfə "istifadə olunmamış" kimi verilmir.

**Yaxın məsafə və cüzdandan cüzdana:** oxuyucunun sessiyalar arasında daimi kimliyi yoxdur (sessiya açarı hər dəfə yenidir).
Buna görə hər yaxın məsafə sessiyası **yeni nüsxə** istifadə edir.

Nüsxələrin bitməsi şəxsi qapıda saxlamamalıdır. **Hədəf davranış** (qərar 2026-11-12; **cüzdan nüvəsi: hazırdır**
(`@tamga-network/wallet-core` 0.8.4), **tətbiq ekranları: yazılıb, cihazda hələ sınaqdan keçirilməyib**):

| Vəziyyət | Cüzdanın davranışı |
|---|---|
| İstifadə olunmamış nüsxə azalıb | Arxa planda yeniləyir (yeniləmə tokeni olan sənədlərdə; WL7 və [[ADR-0023]] şərtləri ilə) |
| Nüsxə bitib, cihaz onlayndır | Təqdimatdan əvvəl dərhal yeniləyir və yeni nüsxə ilə təqdim edir |
| Nüsxə bitib, cihaz oflayndır | Şəxsə xəbərdarlıq göstərir (bu təqdimat əvvəlki ilə əlaqələndirilə bilər); şəxs qəbul edərsə **son nüsxəni** təkrar istifadə edir |

Oflayn təkrar istifadə səssiz edilmir: xəbərdarlıq və şəxsin razılığı şərtdir. Cihaz onlayn olanda nüsxələr yenilənir.

**Cüzdan nüvəsində (0.8.4).** Nüvə yalnız qərarı və vəziyyəti verir; yeniləmə çağırışı və xəbərdarlıq ekranı tətbiqin işidir:

- `planProximityCopy` təqdimatdan əvvəl cədvəldəki sətri qaytarır (təqdim et · əvvəlcə yenilə · xəbərdarlıqla təkrar istifadə
  et) və nüsxə azalıbsa arxa planda yeniləmə lazım olduğunu bildirir; `proximityCopies` qalan nüsxə sayını, həddən aşağı
  olduğunu və bitdiyini verir.
- Yaxın məsafə və cüzdandan cüzdana təqdimat nüsxə vəziyyətini təsdiq ekranına və nəticəyə daşıyır.
- Son nüsxə **yalnız** tətbiq açıq şəkildə istədikdə (`reuseLastCopy`; şəxs xəbərdarlığı qəbul edib) təkrar istifadə olunur.
  Təkrar istifadə həmişə eyni nüsxədə toplanır və cihazdakı təqdimat jurnalında işarələnir ("təkrar istifadə olundu").
- Seçim verilməzsə davranış dəyişmir: istifadə olunmamış nüsxə qalmayıbsa, təqdimat edilmir, nüsxə təkrar istifadə olunmur.

**Bugünkü tətbiq (Tamga Wallet):** xəbərdarlıq ekranı və təqdimatdan əvvəl yeniləmə tətbiqdə yazılıb; cihazda hələ sınaqdan keçirilməyib.

## 4.2 Ardıcıl açıqlama dəsti

**Dəyişməz WL6:** Eyni yoxlayan tərəfə eyni `vct` üçün edilən təkrar təqdimatlarda
rəqəmsal cüzdan **eyni açıqlama dəstindən** istifadə edir.

Səbəb [[SPEC-SCHEMA-0002]] Təhlükəsizlik Qeydlərində göstərilib: dəyişən dəst hansı
sahələrin gizlədildiyi barədə məlumat verir. Birinci təqdimatda 8, ikincisində 6
sahə açıqlanarsa, yoxlayan tərəf ikisi arasındakı fərqi çıxara bilər.

Yoxlayan tərəf daha az sahə istəsə, rəqəmsal cüzdan **artığını təqdim etmir** — kəsişmə deyil,
yeni sorğunun özü əsas götürülür; lakin istifadəçiyə "bu yoxlayan tərəfə əvvəllər bu
sahələri vermişdiniz" məlumatı göstərilir.

**Tətbiq qeydi.** Əvvəlki paylaşım haqqında bildiriş Tamga Wallet-də yazılıb, cihazda hələ sınaqdan keçirilməyib:
təsdiq ekranında "bu yoxlayan tərəflə əvvəllər bunları paylaşmısınız" sətri və bu dəfə yeni istənilən sahələrin
vurğulanması. Cüzdan nüvəsi bunun məlumatını hazır verir (`sharedBefore`, 0.8.4): cihazdakı təqdimat jurnalından, yoxlayan
tərəfin daimi kimliyinə görə, yalnız sahə adları və tarixlər — dəyər yoxdur. Qaydanın mətni dəyişmədi.

## 4.3 Tükənmə

| Qalan nüsxə | Rəqəmsal cüzdanın davranışı |
|---|---|
| 3 | Səssiz — parametrlərdə görünür |
| 2 | İstifadəçiyə bildiriş: "Tələbə sənədiniz üçün 2 istifadə qaldı" |
| 0, **tanış** yoxlayan tərəf | Sabit eşləmə sayəsində mövcud nüsxədən istifadə olunur — problem yoxdur |
| 0, **yeni** yoxlayan tərəf | İstifadəçiyə seçim: (a) yenilə, (b) mövcud nüsxəni təkrar istifadə et — **korrelyasiya xəbərdarlığı ilə** |

**Dəyişməz WL7:** İstifadəçi əməliyyatı olmadan yeniləmə yalnız [[ADR-0023]] AR1–AR5 şərtləri daxilində aparılır.
Yeniləmə tokeni olan qurum sənədləri qurumun
elan etdiyi həddə, tətbiq ön planda və kilid açıq olduqda, təsadüfi gecikmə ilə yenilənir; şəxsiyyət və əlaqə sənədlərində yeniləmə
istifadəçi əməliyyatıdır (yeganə istisna §4.5-dəki ZK nüsxələridir). İstifadəçi bunu parametrlərdən söndürə bilər.

## 4.4 Diplom

[[SPEC-PROTO-0001]] §8.5-ə əsasən diplom da digər qurum sənədləri kimi **10 nüsxə** şəklində verilir (2026-10-08; əvvəlki qərara görə
pilotda bir nüsxə idi). Sabit eşləmə tətbiq olunur: hər yoxlayan tərəfə ayrıca nüsxə gedir. Nüsxələr tükəndikdə rəqəmsal cüzdan yenidən
imzalatdırır; istifadəçi eyni nüsxəni bilərəkdən təkrar istifadə edərsə, rəqəmsal cüzdan bunun əlaqələndirilə bilmə (linkability) yaratdığını göstərir.

## 4.5 ZK nüsxələri ([[ADR-0044]])

Sıfır bilik sübutu ilə təqdimat (`mso_mdoc_zk`, [[ADR-0032]]) ləğv siyahısındakı mövqeyi açıqlamır. Buna görə ZK ilə şəxsiyyət sənədinin
özü deyil, şəxsiyyət xidmətinin ayrıca verdiyi **qısa ömürlü ZK nüsxəsi** göstərilir:

| Mövzu | Qayda |
|---|---|
| Növ | `urn:tamga:id:ShortLivedIdentityAttestation:1` (yalnız ISO 18013-5 mdoc; ad sahəsi `tamga.id.1`). Sübut növü bağladığı üçün yoxlayan tərəf qısa ömrü görür |
| Məzmun | Yalnız ZK ilə sübut edilə bilən elementlər (şəxsiyyət sənədinin yaş sahələri `age_over_18`, `age_over_15`; [[ADR-0064]]); ad, doğum tarixi, şəxsiyyət nömrəsi yoxdur |
| Etibarlılıq | Ən çox 24 saat (və əsas sənədin bitmə tarixindən sonra deyil); ləğv siyahısında qeyd yoxdur (ARF VCR_01) |
| Paket | Kiçik paket (3 nüsxə); hər nüsxə öz cihaz açarına bağlıdır |
| Alınma | Şəxsiyyət sənədi ilə birlikdə gələn yeniləmə tokeni ilə (OpenID4VCI `grant_type=refresh_token`, DPoP + WIA); token birdəfəlikdir, hər istifadədə dəyişir; məzmunu rəqəmsal cüzdan üçün qapalıdır |
| Yeniləmə | Son nüsxənin bitməsinə 8 saat qalmış pəncərə açılır, təsadüfi gecikmə ilə (ən çox 6 saat) səssizcə yenilənir; etibarlı nüsxə yoxdursa, dərhal və ya ZK sorğusu gəldikdə. [[ADR-0023]] K1 şərtləri və "nüsxələri avtomatik yenilə" parametri qüvvədədir: parametr söndürülübsə, ZK nüsxəsi alınmır və ZK təqdimatı edilmir |
| Ləğv | Əsas sənəd ləğv edilib və ya dayandırılıbsa, şəxsiyyət xidməti yeni nüsxə vermir (`invalid_grant`); rəqəmsal cüzdan bağlantını və nüsxələri silir. Əldə qalan nüsxə ən geci 24 saat ərzində etibarsız olur |
| Təqdimat | ZK sorğusu yalnız etibarlı ZK nüsxəsi ilə cavablandırılır; əsas sənədin nüsxələri ZK-da istifadə olunmur. Nüsxə yoxdursa, sorğu cavablandırılmır və klassik variant (`mso_mdoc` / `dc+sd-jwt`) seçilir (ZK5). ZK sübutu əlaqələndirilə bilmədiyi üçün sabit nüsxə (WL5) tələb olunmur |

Kod: `@tamga-network/wallet-core` `refreshZkCopies`, `scheduleZkRefreshes`, `selectZkCopy`; şəxsiyyət xidmətinin son nöqtəsi
[[SPEC-PROTO-0001]] §4.1.

---

## 4.6 Sənədin etibarlılıq statusu

Cüzdan nüvəsi hər saxlanılan sənəd üçün göstərilmə statusunu hesablayır (`credentialValidity`; şəbəkə sorğusu yoxdur).
Prioritet sırası ilə:

| Status | Nə vaxt | Təqdim edilir |
|---|---|---|
| `revoked` | Ləğv siyahısında və ya lokal olaraq ləğv edilib | xeyr |
| `expired` | `exp` keçib | xeyr |
| `issuer_suspended` | Sənədi verən qurum etibar siyahısında hazırda dayandırılıb ([[ADR-0088]]); sənəd silinmir, kartda xəbərdarlıq; dayandırma qaldırılanda yenidən `valid` | xeyr |
| `suspended` | Ləğv siyahısında dayandırılıb | xeyr |
| `not_yet_valid` | Etibarlılığın başlanğıcı (`nbf`) gələcəkdədir (ARF "Issued"); sənəd alınır və saxlanılır, kartda başlanğıc tarixi | xeyr |
| `valid` | — | bəli |

Gələcək tarixli sənəd alınarkən rədd edilmir; mdoc nüsxəsi başlanğıc anına görə yoxlanılır. Təqdimat seçimi başlanğıcı gəlməmiş
sənədi təklif etmir. Dayandırılmış qurumdan yeni sənəd alınmır (C1).

# 5. Təsdiq interfeysi

## 5.1 Təqdimatın təsdiq ekranı

Minimal məzmun, bu ardıcıllıqla:

1. **Kim istəyir** — yoxlayan tərəfin [[t:trust-list|etibar siyahısında]] qeydə alınmış adı + qeydiyyatda olub-olmaması işarəsi
2. **Nə üçün** — `purpose` mətni ([[SPEC-API-0001]] §4.1)
3. **Nə paylaşılacaq** — dəyərləri ilə birlikdə sahə-sahə siyahı
4. **Nə paylaşılmayacaq** — gizli qalan sahələrin **adları** (dəyərləri deyil)
5. Təsdiqlə / İmtina et

Dördüncü bənd qeyri-adidir və bilərəkdən əlavə edilib: istifadəçi [[t:selective-disclosure]]-ın
işlədiyini **görməlidir**. "Orta balınız paylaşılmayacaq" sətri
məhsulun dəyərini bir baxışda izah edir.

## 5.2 Həddindən artıq tələb xəbərdarlığı

> [[SPEC-PROTO-0002]] Açıq Mövzu 1-i bağlayır.

Dörd vəziyyət, fərqli vizual çəkilər:

| Vəziyyət | Təqdimat |
|---|---|
| Qeydiyyatda + scope daxilində | Adi ekran, xəbərdarlıq yoxdur |
| Qeydiyyatda + **scope xaricində sahə var** | Scope xaricindəki sahələr siyahıda **ayrıca blokda**, fərqli rəngdə, "bu yoxlayan tərəf bu sahələri istəməyə səlahiyyətli deyil" başlığı ilə göstərilir. Təsdiq düyməsi **3 saniyə gecikmə ilə** aktivləşir. Əsas düymə "Paylaşma"dır; sorğu rədd edilmir, qərar şəxsə məxsusdur ([[ADR-0109]]). |
| **Qeydiyyat sertifikatı yoxdur və ya etibarsızdır** | Şəxsdən soruşulmadan rədd ([[ADR-0056]] K10, [[ADR-0100]] UR1). |
| **Siyahıda qeydi yoxdur, etibarlı qeydiyyat sertifikatı var** (uzaqdan) | Qırmızı xəbərdarlıq: "Bu yoxlayan tərəf Tamga-da qeydiyyatda deyil. Onun kim olduğunu yoxlaya bilmirik." Standart seçim "Paylaşma" ([[ADR-0100]] UR3). Yaxın məsafədə rədd ([[ADR-0103]]). |

**Xəbərdarlıq yorğunluğuna qarşı tədbir:** Xəbərdarlıq yalnız **həqiqətən anormal** vəziyyətdə
göstərilir. Adi axında heç bir xəbərdarlıq yoxdur. Xəbərdarlığı hər təqdimata əlavə etsək,
o görünməz olar.

**Dəyişməz WL8:** Həddindən artıq tələb xəbərdarlığı təsdiq düyməsinin yanındakı mətn
deyil; ayrıca vizual blok və gecikməli düymə tələb edir. Standart seçim paylaşmamaqdır ([[ADR-0109]]).

## 5.3 Təkrarlanan fərqli sorğular

[[SPEC-PROTO-0002]] Təhlükəsizlik Qeydləri: yoxlayan tərəf fərqli sorğular göndərərək
istifadəçinin hansı sənədlərə malik olduğunun xəritəsini çıxara bilər.

Eyni yoxlayan tərəfdən **24 saat ərzində 3-dən çox fərqli sorğu** gəldikdə rəqəmsal cüzdan
istifadəçini məlumatlandırır: "Bu yoxlayan tərəf bu gün 4 fərqli sənəd soruşdu."

## 5.4 Hər sayt üçün psevdonim ([[ADR-0031]])

"Tamga ilə daxil ol" hesab açarı kimi sənəd dəyərindən deyil, **hər sayt üçün ayrıca [[t:pseudonym|psevdonimdən]]** istifadə edir ([[t:ARF]]
Topic 11).

| Addım | Rəqəmsal cüzdan nə edir |
|---|---|
| Toxum (seed) | Şəxsiyyət sənədindən sonra eyni giriş tokeni ilə ayrıca konfiqurasiya kimi istənən ([[ADR-0061]]) `urn:tamga:id:PseudonymSeed:1` sənədini yoxlayır (şəxsiyyət sənədi ilə eyni imzalayan, 0 nömrəli nüsxənin açarı) və toxumu təhlükəsiz anbara yerləşdirir (Keychain / Keystore; mağaza versiyasında aparat səviyyəsində qorunan). Toxum sənəd siyahısında görünmür, heç bir DCQL sorğusuna təklif edilmir (PS3). |
| Sorğu | DCQL-də `format: "tamga-pseudonym"` sorğusu (`meta.mode`: `single` / `multiple`). Sənəd sorğusu yoxdursa, sorğu yalnız psevdonimlə girişə (sənədsiz) uyğun gəlir. |
| Təsdiq ekranı | "Bu sayta məxsus psevdoniminiz" kartı: yenidir, yoxsa əvvəl istifadə olunub (dəyər göstərilmir). `multiple` saytda istifadəçi mövcud psevdonimlərindən birini və ya yenisini seçir. Psevdonim yalnız etibar siyahısında qeydiyyatda olan sayta verilir. |
| Törətmə | PIN/biometrik təsdiqdən sonra: `k = HKDF-SHA256(tohum, "tamga-pseudonym-v1\|" + site + "\|" + sıra)` → P-256 açarı; psevdonim = açıq açarın RFC 7638 barmaq izi. Sayt = əsas RP-nin qeydiyyatdakı daimi kimliyi (`dns_name`; vasitəçi olduqda əsas RP; ADR-0017 K7); müştəri identifikatoru (`x509_hash`) ilə törətmə rədd edilir (wallet-core 0.7.1). Açar yalnız yaddaşda saxlanılır, imzadan sonra silinir. |
| Təqdimat | vp_token-də psevdonim sorğusunun id-si ilə `tamga-pseudonym+jwt`: başlıqda açıq açar, gövdədə `aud` = client_id, `nonce`, `rp`, bu əməliyyat üçün yeni WIA və PoP. |
| Psevdonimlərim | Parametrlər: sayt adı, yaradılma / son istifadə tarixi, istifadəçinin verdiyi ad (sayta göndərilmir), sil. Silinmiş sıra nömrəsi həmin saytda bir daha törədilmir; yenidən qeydiyyat yeni sıra nömrəsi açır. Jurnala yalnız sayt adı və hadisə yazılır, psevdonimin dəyəri yazılmır. |

Yeni telefonda şəxsiyyət yenidən doğrulandıqda eyni toxum gəlir → eyni psevdonimlər → saytlardakı (yoxlayan tərəflərdəki) hesablar tanınır. Köçürmə faylı
(§7.5) toxumu və açarı daşımır (LX2).

---

## 5.5 Sənədi verən qurumun paylaşım qaydası — daxili açıqlama siyasəti ([[ADR-0046]], 2026-10-11; kod 0.5.0)

Qurum müəyyən qurum sənədi növünün yalnız müəyyən yoxlayan tərəflərə göstərilməsini istəyə bilər (ARF Mövzu 43). Qayda imzalı Credential
Issuer metadata-sında `credential_metadata.embedded_disclosure_policy` kimi gəlir ([[SPEC-PROTO-0001]] §2.1).

- **Saxlama (EDP_10):** cüzdan sənədi qəbul edərkən siyasəti imzası yoxlanmış metadata-dan oxuyur, formatını yoxlayır və sənədin
  yanında saxlayır. Formatı pozulmuş siyasət sənədin qəbulunu dayandırmır; "qiymətləndirilə bilməz" kimi saxlanılır.
- **Qiymətləndirmə (EDP_02/03/06):** təqdimat zamanı, qeydiyyat sertifikatı yoxlandıqdan sonra, şəbəkə sorğusu etmədən:
  `authorized_relying_parties` → qeydiyyat sertifikatının `sub`-i (və varsa xidmət identifikatoru) `relying_parties` elementinə, giriş
  sertifikatının subyekt adı (RFC 4514 üzrə normallaşdırılmış) `subject_dns` elementinə və ya qeydiyyat sertifikatının səlahiyyətlərindən biri
  `entitlements` elementinə bərabərdirsə, keçir; `specific_roots_of_trust` → qeydiyyat və ya giriş sertifikatı zəncirindəki sertifikatlardan birinin
  (verənin adı, seriya nömrəsi) cütü siyahıdadırsa, keçir. Vasitəçi sorğuda vasitəçilik edilən yoxlayan tərəf əsas götürülür: `rp_id` qeydiyyat
  sertifikatının `sub`-idir və giriş sertifikatının subyekt adı (vasitəçinin adı) uyğunluq sayılmır. Qeydiyyat sertifikatı yoxdursa
  (yaxın məsafə, cüzdandan cüzdana) qiymətləndirmə aparıla bilmir və uğursuz sayılır.
- **Müqayisə təfərrüatı:** xidmət identifikatoru qeydiyyat sertifikatının `serviceIdentifier` üzvüdür (ARF RPRC_17a, AB TS5 adı, [[ADR-0097]]; siyahı dərcçisi
  istifadənin `service_id`-ni, yoxdursa `scope_id`-nu yazır); `service_id` olmayan element yoxlayan tərəfin bütün istifadələrini əhatə edir. Ad
  müqayisəsində atribut növləri OID-ə çevrilir (ETSI TS 119 472-3: `ORGID` = organizationIdentifier, `SN` =
  serialNumber), dəyərlərdə böyük-kiçik hərf və artıq boşluqlar nəzərə alınmır, RDN sırası nəzərə alınmır; bütün atributlar tam eyni
  olmalıdır. Etibar kökü elementi seriya nömrəsi uyğun gələn və `issuer_dn`-i sertifikatın verən adına bərabər olan sertifikatla uyğunlaşır
  (IssuerSerial; özünü imzalayan kökdə verənin adı subyekt adı ilə eynidir; subyekt adı ilə uyğunlaşma yoxdur). Ad və seriya nömrəsi
  kopyalana bildiyi üçün yalnız imza zənciri yarpaqdan həmin sertifikata qədər yoxlanmış və etibara bağlanmış sertifikatlar sayılır:
  qeydiyyat sertifikatı zənciri imzalı siyahıdakı qeydiyyat orqanının açarından başlayır (onu birbaşa imzalayan özünü imzalayan kök də
  sayılır); giriş sertifikatı zənciri yalnız imzalı siyahıdan gələn etibarlı CA barmaq izinə çatdıqda sayılır. Element yalnız
  yoxlanıla bilməyən sertifikatla uyğun gəlirsə, nəticə "qiymətləndirilə bilməz"dir (xəbərdarlıq, standart seçim "Paylaşma"), heç vaxt "keçdi"
  deyil. İstinad tətbiqi: `@tamga-network/wallet-core`
  `checkDisclosurePolicy` (nəticə `passed` / `failed` / `not_evaluable`, səbəb və `info_uri`).
- **Təsdiq ekranı (EDP_05/07):** uğursuz olduqda və ya qiymətləndirmə aparıla bilmədikdə ayrıca xəbərdarlıq bloku ("[qurum] bu sənədin yalnız icazə verdiyi qurumlara
  göstərilməsini istəyir"), `info_uri` varsa "Qaydanı oxu"; standart düymə **"Paylaşma"**, "Yenə də paylaş" gecikmə ilə aktivləşir (§5.2 nümunəsi).
  Qəti blok yoxdur; son qərar şəxsə məxsusdur.

**Dəyişməz EP2/EP3** ([[ADR-0046]]): siyasət sənəd qəbul edilərkən saxlanılır və təqdimat zamanı şəbəkə sorğusu etmədən qiymətləndirilir; uyğun gəlmirsə, ayrıca
xəbərdarlıq göstərilir, standart seçim paylaşmamaqdır.

## 5.6 Qurum üstünlükləri, xarici siyahılar, cüzdandan cüzdana (kod 0.5.0)

- **Qurumun cüzdan attestasiyası üstünlükləri (Aİ ARF WUA_05a, WUA_32):** cüzdan sənəd tələb edərkən qurumun metadata-sındakı
  `key_attestations_required` tələbini və `preferred_*` ləğv yoxlama müddəti üstünlüklərini oxuyur; tələbə cavab verməyən KA-nı göndərmir,
  yoxlama müddəti qısa qalan WIA və KA əvəzinə provayderdən daha uzun müddətlisini istəyir ([[SPEC-PROTO-0001]]).
- **Xarici siyahılar (ADR-0036; ARF ISSU_10b):** cüzdan LOTL-dakı xarici siyahıları (ETSI TS 119 602 LoTE və ETSI TS 119 612 TL) imzaçıları
  LOTL-da sabitlənmiş şəkildə yükləyə bilər; xarici siyahılardan biri yoxlanıla bilmirsə, yalnız o yüklənmir.
- **İki ləğv mexanizmi (ARF VCR_10):** cüzdan yoxlayan tərəf rolunda (cüzdandan cüzdana) Status List-i və Attestation Revocation
  List-i yoxlayır.
- **Cüzdandan cüzdana (ARF Mövzu 30):** protokol nüvədədir (`wallet-core`); hansı növün və sahələrin göstərilə biləcəyi cüzdanın
  qərarıdır. Sənədi verən qurumun paylaşım qaydası ilə məhdudlaşdırılmış sənəd cüzdandan cüzdana göstərilmir; yaxın məsafədən təqdimatda təsdiq ekranı
  qaydanın qiymətləndirilə bilmədiyini bildirir ([[ADR-0046]] Nəticələr).

## 5.7 Aİ ilə uyğunlaşdırma (kod 0.6.0)

- **Qeydiyyat sertifikatı olmayan sorğu ([[ADR-0026]] K5; [[ADR-0056]] K10):** şəxsdən soruşulmadan rədd edilir (`registration_missing`;
  təfərrüat [[SPEC-PROTO-0002]] §7.5); cüzdandan cüzdana yaxın məsafə istisnadır. Yaxın məsafədə qeydiyyat sertifikatı `requestInfo.euWrprc` ilə gəlir
  və uzaqdan axında olduğu kimi yoxlanılır; etibarsızdırsa, cüzdan şəxsdən soruşmadan rədd edir (`presentProximity` `registrarKeys`).
- **Qeydiyyat sertifikatının ləğv statusu ([[ADR-0068]] K5):** sertifikat `status.status_list` daşıyırsa cüzdan qeydiyyat orqanının ləğv
  siyahısını alır (imzalayan LOTL-dakı qeydiyyat orqanı açarıdır; `fetchRegistrationStatuses`), yoxlanmış siyahını keşə yazır və şəbəkə
  olmadıqda müddəti bitməmiş nüsxədən istifadə edir. Ləğv edilmiş sertifikat → sorğu etibarsızdır, məlumat göndərilmir; sənədi verən qurum
  üçün sənəd istənmir. Status yoxlana bilmirsə `registration_status_unknown` xəbərdarlığı. Xarab `status` və ya `policy_id` → sertifikat etibarsızdır.
- **Cüzdandan cüzdana təqdimat təklifi (Aİ TS9 v1.1):** təqdim edən tərəf icazə siyahısında olan və sənədində mövcud olan sahələri QR-dakı
  DeviceEngagement-ə (`-1`) təklif kimi yerləşdirir. Təklifdən kənar və ya saxlama niyyətli sorğuda heç bir sahə göndərmədən
  `DeviceResponse.status = 10` ilə dayandırır; cavab sorğunun alınmasından sabit müddət sonra göndərilir (cavab müddəti sənəddən asılı
  deyil). Yoxlayan tərəf yalnız təklifdəki sahələri tələb edə bilər. Sahə siyahısını göstərməzdən əvvəl şəxsin doğrulanması (STS9_13)
  cüzdanın vəzifəsidir.
- **Jurnal hadisələri (DASH_02, DASH_03b):** `issuance_failed` (qurum, növ, səbəb kodu), `reissued`, `w2w_verified` (yoxlayan tərəf
  rejimində yalnız vaxt, sənəd növü və nəticə — sahə və dəyər yoxdur). **Saxlama müddəti (DASH_02a):** şəxs 30 / 90 / 180 / 365 gün
  seçə bilər (standart olaraq müddətsiz); müddəti bitən qeydlər silinməzdən əvvəl cüzdan xəbərdarlıq edir (`upcomingLogDeletions`) və şəxs təxirə salarsa,
  silinmir (`applyLogRetention` çəngəli).
- **"Tamga Network-də siyahıdadır" göstəricisi ([[ADR-0049]]):** cüzdan yoxlanmış etibar siyahısındakı öz provayder qeydini
  `walletProviderListing(providerId, { solutionId, unitRevoked })` ilə oxuyur; qeyd və həll `ACTIVE`, siyahı aktual və real şəbəkənin
  siyahısıdırsa, vahid ləğv edilməyibsə, göstərici görünür və toxunduqda rəsmi ad, status, barmaq izi və siyahının vaxtı göstərilir.
- **Ləğv siyahısı:** şəxsiyyət sənədlərində dayandırma yoxdur (`bits = 1`); mdoc nüsxəsinin siyahısı CWT təqdimatıdır ([[ADR-0048]]).

# 6. Sxem keşi

[[ARCH-0003]]/CMP8-in tətbiqi.

| Qayda | Dəyər |
|---|---|
| Nə vaxt yüklənir | Quraşdırma zamanı və **yeni növ sənəd qəbul edildikdə** |
| Necə | Toplu şəkildə — bütün müvafiq Type Metadata + `extends` zənciri |
| Nə vaxt yüklənmir | **Təqdimat anında** |
| Etibarlılıq | Müddətsiz — `vct#integrity` məzmunu müəyyən edir ([[SPEC-SCHEMA-0001]] §7.1) |

**Dəyişməz WL9:** Cüzdan təqdimat anında `schemas.tamga.network`-ə sorğu göndərmir.
Göndərsəydi, sxem serveri "kim hansı növ sənədi nə vaxt istifadə etdi" məlumatını
toplayardı.

Keşdə olmayan növ təqdim edilmək istənərsə, istifadəçiyə "bu sənəd növü
hələ yoxlanıla bilmir, internet bağlantısı tələb olunur" deyilir və **yükləmə
istifadəçinin təsdiqi ilə** aparılır.

---

# 7. Cihaz dəyişməsi və köçürmə

## 7.1 Ehtiyat nüsxə yoxdur

Cüzdan sənədlərin, nüsxələrin və ya açarların ehtiyat nüsxəsini almır; nə cihazdan
kənara, nə də serverə (WL2, [[ADR-0078]]). Cüzdan öz məlumatını əməliyyat
sisteminin cihaz ehtiyat nüsxəsindən də kənarda saxlayır.

Cihazdan kənara çıxa bilən yeganə daimi məlumat şəxsin başlatdığı köçürmə faylıdır (§7.5):

| Köçürmə faylında var | Yoxdur |
|---|---|
| Yenidən alınacaq sənədlərin siyahısı (tip, qurum, qurumun ünvanı) | Sənəd dəyərləri və nüsxələr (LX2) |
| Şəxs istəsə əməliyyat jurnalı ([[ADR-0027]]) | Sənəd sahibinin açarları (WL1) |
| | `verifier_map`, psevdonim toxumu (WL15) |

`verifier_map` niyə daxil deyil: yeni cihazda onsuz da yeni nüsxələr alınacaq, köhnə
uyğunlaşdırmanın mənası yoxdur. Bundan əlavə, o, hansı yoxlayan tərəflərə təqdimat edildiyini daşıyır — WL4 ilə
eyni əsaslandırma.

## 7.2 Server tərəfi

Yoxdur. Cüzdanın məlumatı heç bir serverə yüklənmir: şəbəkə cüzdan xidməti idarə etmir
([[ADR-0042]]) və cüzdan provayderi sənəd, jurnal və ya köçürmə faylı saxlamır.
Köçürmə faylı paylaşım menyusu ilə şəxsin seçdiyi yerə gedir ([[ADR-0027]] LX1).

## 7.3 Cihaz dəyişmə axını

```
1. On the old device: Settings → Move to a new phone → set a passphrase → migration file (§7.5)
2. Install on the new device + set a new PIN
3. Open the migration file (passphrase)
4. The list is shown:
     ┌──────────────────────────────────────────┐
     │ 4 of your credentials must be re-issued  │
     │                                          │
     │ ☑ Diploma — Example University           │
     │ ☑ Student certificate — Example Univ.    │
     │ ☐ Driving licence — (state stage)            │
     │                                          │
     │ [ Request the selected ones again ]      │
     └──────────────────────────────────────────┘
5. An OID4VCI flow for each (SPEC-PROTO-0001)
     → new holder keys, new cnf, new idx
```

**İstifadəçiyə açıq şəkildə bildirilir:** sənədlər daşınmır; yeni telefonda qurumlardan
yenidən alınır. Bunu gizlətmək təqdimat anında uğursuzluqla üzləşməkdən daha pisdir.

## 7.4 Cihazın itirilməsi

Cihaz itirilərsə, sənədlər geri qaytarıla bilməz; köçürmə faylı varsa, yalnız
"hansı sənədlər" siyahısı hazırdır. İstifadəçi hər quruma **yenidən müraciət edir**
və şəxsiyyətini qurumun öz proseduru ilə sübut edir ([[SPEC-PROTO-0001]] §11 —
üzbəüz bağlama).

Bu fəlakət deyil: sənədlər onsuz da qurumda yenidən yaradıla bilən
məlumatlardır. İtirilən **giriş imkanıdır**, məlumat deyil.

**Dəyişməz WL10:** Tamga heç bir halda istifadəçi adından bərpa açarı
saxlamır. Saxlasaydı, bütün cüzdanları aça biləcək mərkəz yaranardı.

## 7.5 Aİ TS10 köçürmə faylı

Cüzdan Aİ TS10 formatında köçürmə faylı yaradır (Parametrlər → Yeni telefona köçür):

- **Məzmun:** `MigrationData`, yəni yenidən alınacaq sənədlərin siyahısı (`listOfCredentials`: vct, qurum, qurumun ünvanı).
  Cihaza bağlı olmayan sənəd yoxdur.
- **Şifrələmə:** şəxsin parolu ilə JWE `PBES2-HS256+A128KW` + `A128GCM` (TS10 §5).
- **Paylaşım:** paylaşım menyusu vasitəsilə şəxsin seçdiyi yerə göndərilir; Tamga-ya göndərilmir.
- **Yeni cüzdanda:** şəxs faylı açır, siyahı "yenidən al" düymələri ilə qurumun səhifəsinə yönləndirir (WL2).

Sənəd dəyərləri, nüsxələr və açarlar fayla daxil edilmir. Əməliyyat jurnalı fayla daxil edilir ([[ADR-0027]]); idxal zamanı şəxsdən
jurnalın bərpa edilib-edilməməsi soruşulur. Jurnal həmçinin ayrıca şifrələnmiş fayl kimi ixrac edilə bilər (TS10 §4.1).

## 7.6 Cüzdanı sıfırla və məlumatlarımı sil

Parametrlər → **Cüzdanı sıfırla və məlumatlarımı sil** (mağaza qaydaları: tətbiqin daxilindən silmə; KVKK m. 7). Ardıcıllıq:

1. **Şəxsiyyət xidməti** — şəxsiyyət xidmətindən alınmış hər rəqəmsal sənəd üçün sahə açmadan təqdimat (SD-JWT VC + KB-JWT; aud = yoxlayan tərəf kimi xidmət,
   nonce = xidmətin `/nonce`-ı) → `POST {id}/erasure`. Xidmət rəqəmsal sənədi öz imzasından, sahibliyi isə `cnf` açarından
   tanıyır; qeydi və hadisə sətirlərini silir, bütün nüsxələri ləğv edir; uzaqdan şəxsiyyət doğrulaması provayderindən
   istifadə edilibsə, oradakı sessiyanı və təsvirləri sildirir ([[SPEC-ID-0003]] §9.1; bu gün provayder yoxdur, [[ADR-0098]]).
2. **Cüzdan provayderi** — cüzdan vahidinin açarı ilə imzalanmış `POST {wp}/units/delete`: cüzdan vahidi ləğv edilir (WIA bitləri), sonra qeyd
   (açıq açar, versiya, cihaz attestasiyası məlumatı) silinir ([[ADR-0025]]).
3. **Cihaz** — bütün rəqəmsal sənədlər və açarlar, psevdonim toxumu, jurnal, PIN (WL1: bərpa yoxdur).

Şəbəkə olmasa da 3-cü addım yerinə yetirilir; 1–2 yerinə yetirilə bilmirsə, şəxsə bildirilir və e-poçt yolu göstərilir. Qurumların (sənədi verən qurum, yoxlayan tərəf) saxladığı
məlumatlar qurumdadır; yol TS7 silmə tələbidir (Tarixçə → "Məlumatlarımın silinməsini istə").

---

# 8. Dəyişməzlər

| # | Dəyişməz qayda |
|---|---|
| **WL1** | Sənəd sahibinin açarları seed-dən törədilmir; təhlükəsiz zonanı tərk etmir. |
| **WL2** | Cüzdan rəqəmsal sənədlərin ehtiyat nüsxəsini almır: rəqəmsal sənədlər cihazdakı aparat açarına bağlıdır və daşınmır; cihaz dəyişdikdə rəqəmsal sənədlər yenidən verilir. Cüzdanın cihazdan kənara daşıdığı yeganə şey şəxsin başlatdığı köçürmə faylıdır (Aİ TS10); fayl rəqəmsal sənəd dəyəri, nüsxə və açar ehtiva etmir ([[ADR-0078]]). |
| **WL3** | W1 (proqram açarlı) rəqəmsal cüzdan dəstəklənmir (sandbox siyahısındakı şəbəkənin öz sınaq ssenariləri üçün test açarı istisnadır — [[ADR-0042]] K5). |
| **WL4** | `presentation_log` heç bir halda serverə və avtomatik olaraq çıxmır; yalnız şəxsin özünün başlatdığı, şəxsin parolu ilə şifrələnmiş ixracda (TS10) cihazdan çıxır ([[ADR-0027]]). |
| **WL5** | Bir yoxlayan tərəfə həmişə eyni nüsxə; fərqli yoxlayan tərəfə fərqli nüsxə. |
| **WL6** | Eyni yoxlayan tərəf + eyni `vct` üçün disclosure dəsti ardıcıl qalır. |
| **WL7** | İstifadəçi əməliyyatı olmadan yeniləmə yalnız [[ADR-0023]] AR1–AR5 şərtlərində aparılır. |
| **WL8** | Həddindən artıq sorğu xəbərdarlığı ayrıca vizual blok + gecikdirilmiş düymə tələb edir. Standart seçim paylaşmamaqdır. |
| **WL9** | Təqdimat anında sxem serverinə sorğu göndərilmir. |
| **WL10** | Tamga istifadəçi adından bərpa açarı saxlamır. |
| **WL11** | Hər təqdimat istifadəçinin təsdiqlənməsini tələb edir: təhlükəsiz aparat açarı olan cihazda cihazın biometrikası və ya cihaz parolu (rəqəmsal sənəd açarı telefon kilidinə bağlıdır); proqram açarı yolunda (yalnız inkişaf mühiti və sandbox) tətbiq PIN-i və ya biometrika. Ehtiyat yol (fallback) və imtina §2.3-dədir. |
| **WL12** | Keçid kartı jetonu (`tamga-pass+jwt`) fərdi məlumatlar daşımır: yalnız `iss` (qeyri-şəffaf pass_id), `aud`, `iat` (≤ indi + 30 s), `exp` (ömrü ≤ 60 s; ≤ indi + 60 s + 30 s saat sürüşməsi tolerantlığı), `jti`; rəqəmsal sənədin məzmunu və claim-lər QR-a daxil olmur ([[ADR-0012]]). |
| **WL13** | Keçid kartı yalnız etibar siyahısında qeydiyyatda olan RP/terminal qrupu üçün yaradılır və qeydiyyat zamanı verilən razılıq müddətli (ən çoxu 6 ay — 184 gün) və əhatəsi müəyyən olunmuşdur; istifadəçi razılığı istədiyi an geri götürür (grant silinir). Birdəfəlik bilet (`single_use`) 6 aylıq həddən azaddır: icazəsi tədbirin sonunda bitir (`exp` = tədbirin sonu, [[ADR-0012]] K4) və ilk keçiddə tükənir. WL11-in yeganə istisnasıdır. |
| **WL14** | Keçid kartının hər göstərilməsi `presentation_log`-a yazılır (WL4 çərçivəsində, cihazda); Göstər ekranı canlı saatı və müddəti göstərir. |
| **WL15** | Sayt psevdonim açarları sənəd sahibinin açarı deyil: yalnız [[ADR-0031]] toxumundan sayt və sıra nömrəsi üzrə törədilir, daimi saxlanmır; toxum yalnız cihazın təhlükəsiz anbarında qalır, ehtiyat nüsxəyə, köçürmə faylına və heç bir təqdimata daxil olmur. |

---

# Təhlükəsizlik və məxfilik qeydləri

**Bərpa holder binding-in ən zəif nöqtəsidir.** §1.2-dəki mühakimə
təkrarlanmalıdır: asan bərpa tələb edən hər dizayn təklifi "bu, rəqəmsal sənədi
ötürülə bilən edirmi?" sualından keçməlidir. Cavab bəli olarsa, təklif rədd edilir.

**Sabit uyğunlaşdırma siyahı saxlayır.** `verifier_map` istifadəçinin hansı
yoxlayan tərəflərə təqdimat etdiyini ehtiva edir — `presentation_log` qədər həssasdır və
eyni qaydalara tabedir (cihazda qalır, köçürmə faylına daxil olmur).

**PIN gözləməsi məhdud DoS səthidir.** Cihazı ələ keçirən şəxs ardıcıl səhv
PIN daxil edərək rəqəmsal cüzdanın açılmasını ən çoxu 1 saat gecikdirə bilər; sənədləri silə bilməz.
Qəbul edilmiş riskdir — alternativi kobud güc hücumuna açıq qoymaqdır. Səhv cəhdlərdə
cüzdanı silmək bilərəkdən seçilmədi: bu, telefonu ələ keçirən hər kəsə şəxsin
sənədlərini məhv etmək yolu verərdi.

---

# Açıq məsələlər

1. Yeni cihazda rəqəmsal sənədlərin yenidən verilməsi qurumun həmin şəxsi hələ də tanımasını tələb edir.
   Məzun 10 il sonra cihazını dəyişsə, universitet nə edəcək? Qurumdaxili
   proses sualı → PM-GTM-0001.
2. W3 (sertifikatlı WSCD) dövlət mərhələsində necə müəyyən ediləcək — cihaz attestation-ı
   ilə, yoxsa ayrıca aparatla? → `SPEC-WALLET-0002`
3. ~~Ehtiyat nüsxənin sabit ölçüyə qədər doldurulması nə qədər bahalıdır?~~ — **bağlandı (2026-11-12, [[ADR-0078]]):** ehtiyat nüsxə yoxdur.
4. Çoxlu cihaz (planşet + telefon) dəstəklənirmi? Hazırda xeyr — hər cihaz
   ayrıca sənəd sahibi açarı deməkdir, deməli, hər cihaz üçün ayrıca rəqəmsal sənəd verilməsi. Toplu əldəetmə
   bunu qismən həll edə bilər, lakin dizayn edilməyib.
5. `verifier_map` istifadəçiyə göstərilməlidirmi? Şəffaflıq baxımından bəli, lakin
   "hansı işəgötürənlərə müraciət etmisiniz" siyahısı telefonu ələ keçirən şəxsə də görünür.

---

# Əlaqəli sənədlər

[[SPEC-CRED-0001]] · [[SPEC-CRED-0002]] · [[SPEC-CRED-0003]] ·
[[SPEC-PROTO-0001]] · [[SPEC-PROTO-0002]] · [[SPEC-SCHEMA-0001]] ·
[[SPEC-SCHEMA-0002]] · [[SPEC-API-0001]] · [[ARCH-0003]] · [[PM-ASSUR-0001]] ·
[[PM-GOV-0001]] · [[INVARIANTS]]

---

# Status

**Qüvvədədir** — versiya 1.0.0 (2026-10-02; son yenilənmə 2026-11-12).

**2026-11-12:** [[ADR-0078]] — ehtiyat nüsxə yoxdur, daşınan yeganə şey köçürmə faylıdır (WL2-nin mətni; §1.3, §1.4, §2.1, §7,
§8). Tətbiq qeydləri: WL6 əvvəlki paylaşım bildirişi (§4.2) və yaxın məsafədə nüsxə bitəndə hədəf davranış (§4.1):
cüzdan nüvəsi 0.8.4-də hazırdır; tətbiq ekranları yazılıb, cihazda hələ sınaqdan keçirilməyib.

