---
document_id: SPEC-ID-0003
title: "Şəxsiyyətin yoxlanılması"
status: Active
version: 1.0.0
created: 2026-09-24
last_updated: 2026-12-26
summary: >
  Sənədi verən qurumun rəqəmsal sənədi verməzdən əvvəl tətbiq etdiyi şəxsiyyətin yoxlanılması (identity proofing) yollarını müəyyən edir: hər yolun təmin etdiyi sənəd sahibi səviyyəsi (T1–T3), onun ETSI TS 119 461 qarşısındakı vəziyyəti, hansı sənəd növünün hansı səviyyəni tələb etdiyi, nəticənin harada saxlanılacağı (sənədi verən qurumun audit qeydi; heç vaxt rəqəmsal sənədin özündə deyil) və uzaqdan şəxsiyyət yoxlama provayderi inteqrasiyasının protokol səviyyəsində qaydaları (dizayn: bu gün bağlı provayder yoxdur, axın yalnız sandbox-da nümunə şəxslə işləyir; provayder bağlantısına bağlı səkkiz qayda dayandırılıb — ADR-0108). Real şəbəkədə şəxsiyyət xidməti bu gün yeni sənəd kimi yalnız e-poçt sənədini verir; əvvəl verilmiş şəxsiyyət sənədləri üçün qüvvədə olan qaydalar §9.4-dədir. D-ID-2-nin tətbiqidir. Səviyyə cədvəli D-ASSUR-2 ilə qərara alınıb (2026-09-26); ETSI TS 119 461 qeydi 2026-11-24-də düzəldilib (ADR-0083 əlavəsi).
translation_of: SPEC-ID-0003
source_version: "1.0.0"
---

# Qısaca


> **Qeyd (2026-11-25, [[ADR-0098]]):** Tamga şəxsiyyət xidmətinin kommersiya məqsədli məsafədən şəxsiyyət yoxlaması provayderi
> ilə işləyən yolu çıxarıldı. Real şəbəkədə bu gün şəxsiyyət sənədi, psevdonim toxumu və sürücülük vəsiqəsi məlumatları verilmir;
> real şəxsiyyət yolu (dövlətin PID-i, ixtisaslaşdırılmış e-imza sertifikatı ilə şəxsiyyət və ya şəxsiyyət vəsiqəsinin çipi) ayrıca
> qərarla açılana qədər. Sandbox-da şəxsiyyət addımı nümunə şəxslə aparılır. §4–§5 tarixidir.
>
> **Qeyd (2026-12-25, [[ADR-0108]]):** bu sənəd bugünkü vəziyyətə görə yenidən quruldu. Önə "Bu gün (real şəbəkə)" bölməsi gəldi;
> provayderli məsafədən yoxlamanı və şəxsiyyət sənədi axınını təsvir edən bölmələr "dizayn (bu gün yalnız sandbox)" kimi
> işarələndi. §3 və §8-də provayder bağlantısının işləməsinə bağlı səkkiz qayda dayandırılıb (IP3, IP6, IP7, IP8, IP9, IP10, IDP5,
> IDP8): mətnləri və kodları qalır, bu gün tətbiq edilmir. Qadağalar və məlumatların qorunması qaydaları qüvvədədir. Bu qeyd
> əvvəlki qeyddən çıxarılmış "§3-ün ümumi qaydaları … qüvvədə qalır" cümləsinin yerini tutur.

Bu sənəd qurumun rəqəmsal sənədi verməzdən əvvəl şəxsin həqiqətən həmin şəxs olduğunu necə yoxladığını ([[t:identity-proofing|şəxsiyyətin yoxlanılması]])
izah edir. Oxucuları [[t:issuer|sənədi verən]] qurumlar və gələcəkdə şəxsiyyət yoxlama provayderi ilə inteqrasiya quracaq tərtibatçılardır.

**Nə vaxt oxunmalıdır**

- Əvvəlcə [Rəqəmsal sənədin verilməsi](/concepts/issuance) konsepsiya səhifəsini və [[GUIDE-0003]] bələdçisini oxuyun.
- Rəqəmsal sənədin rəqəmsal cüzdana necə bağlandığı burada izah edilmir: [[SPEC-CRED-0002]].
- Tamga-nın şəxsiyyət sənədi xidməti üçün birbaşa §9-a keçin (real şəbəkədə bu gün şəxsiyyət sənədi verilmir).

**Sadə izah**

Hər sənəd növü minimum etibarlılıq səviyyəsi ([[t:LoA]]) tələb edir: tələbə sənədi üçün e-poçt və SMS kifayətdir, diplom üçün daha güclü
yoxlama lazımdır (məsələn, şəxsiyyət vəsiqəsi + canlılıq testi + üz uyğunlaşdırması və ya qurumun qeydiyyat masası). Qurum bu səviyyəni
rəqəmsal sənədi verməzdən əvvəl təmin edir; təmin edə bilmirsə, sənədi vermir.
Uzaqdan yoxlama üçün provayderdən istifadə edən qurum yalnız nəticənin qısa xülasəsini saxlayır; şəxsiyyət təsvirləri saxlanılmır və
səviyyə rəqəmsal sənədin içinə yazılmır. Tamga-nın şəxsiyyət xidməti bu gün real şəbəkədə şəxsiyyət sənədi vermir: dövlətin şəxsiyyət məlumatı (PID)
kimi real şəxsiyyət yolu açılana qədər şəxsiyyət addımı yalnız sandbox-da, nümunə şəxslə sınaqdan keçirilir.

---

# Əhatə dairəsi

Bu spesifikasiya **qurum tərəfindəki** şəxsiyyət yoxlamasını əhatə edir: "bu təklifi alan şəxs həqiqətən
rəqəmsal sənədin subyektidirmi?" sualının sənəd verilməzdən əvvəl necə cavablandırıldığı. Əhatə dairəsindən kənar: rəqəmsal cüzdana bağlama
(`cnf`/[[t:KB-JWT]] — [[SPEC-CRED-0002]]), [[t:verifier|yoxlayan tərəf]] tərəfində üz uyğunlaşdırması ([[t:RP]] məsuliyyəti), [[t:PID]]
verilməsi (Tamga PID vermir, BT8).

Prinsip ([[PM-ASSUR-0001]]; [[t:eIDAS]] modeli): **[[t:holder|sənəd sahibinin]] səviyyəsi [[t:credential|rəqəmsal sənədə]] yazılmır**; sənəd növü
minimum səviyyəni ilkin şərt kimi daşıyır; qurum səviyyəni sənədi verməzdən əvvəl təmin edir və bağlama
yolunu **audit qeydinə** yazır ([[SPEC-PROTO-0001]]/PR7).

---

# Bu gün (real şəbəkə)

Real şəbəkədə bu gün şəxsiyyət sənədi verilmir və şəxsiyyət xidməti heç bir şəxsiyyət yoxlaması provayderinə bağlı deyil
([[ADR-0098]], [[ADR-0108]]). Bu gün işləyən axın:

| Mövzu | Bu gün real şəbəkədə |
|---|---|
| Cüzdan | Şəxsiyyət sənədi olmadan qurulur və istifadə edilir; şəbəkə cüzdanı istifadə etmək üçün şəxsiyyət yoxlaması şərti qoymur (`ADR-0108/IDT1`) |
| Şəxsiyyət xidmətinin verdiyi yeni sənəd | Yalnız e-poçt sənədi; telefon sənədi müəyyən edilib, hələ açılmayıb ([[FW-RB-0005]]) |
| Şəxsiyyət sənədi, psevdonim toxumu, sürücülük vəsiqəsi məlumatı | Verilmir; bu növlər üçün sorğu aydın xəta ilə rədd edilir (`ADR-0098/IDR2`) |
| Mağaza yoxlama kodu yolu | §9.2 ([[ADR-0033]]): ayrıca sınaq imzaçısı, real şəxs yoxdur; etibar siyahısı sınaq imzaçısını tanımırsa yol bağlıdır |
| Əvvəl verilmiş şəxsiyyət sənədləri | Şəxsiyyət qeydinin bitməsinə qədər etibarlıdır; qeyd yenilənmir, nüsxələri qeydin bitməsinə qədər yenilənir ([[ADR-0089]] K3). Cüzdan provayderi siyahıda dayandırılmış olduqda yeniləmə dayanır; provayder ləğv edilmiş, təqaüdə çıxmış (`RETIRED`) və ya siyahıda yoxdursa, qeyd ləğv edilir ([[ADR-0089]] K5). Qüvvədə olan qaydalar §9.4-dədir |
| Qurum sənədləri | Şəxsiyyət tələb etməyən yollarla verilir: PIN-li təklif və bilet ([[ADR-0098]] K5). Şəxsiyyətə bağlı təklif və şəxsin başlatdığı sorğu yolu ([[ADR-0020]] K3, K4) yalnız sandbox-da işləyir |
| Sandbox | Şəxsiyyət addımı nümunə şəxslə aparılır; real şəxsin sənədi və ya üzü emal edilmir (`ADR-0098/IDR3`) |

Aşağıdakı bölmələrin bugünkü vəziyyəti:

| Bölmə | Vəziyyət |
|---|---|
| §1 | Səviyyə cədvəli qüvvədədir; T2-nin (a) yolu dizayndır (bu gün yalnız sandbox) |
| §2, §6, §7-nin provayder sətirləri | Dizayn (bu gün yalnız sandbox) |
| §3, §8 | Qaydalar: səkkizi dayandırılıb (IP3, IP6, IP7, IP8, IP9, IP10, IDP5, IDP8), qalanı qüvvədədir |
| §4, §5 | Tarixi |
| §9, §9.3 | Şəxsiyyət sənədi və sürücülük vəsiqəsi məlumatı: dizayn (bu gün yalnız sandbox); əvvəl verilmiş sənədlər üçün §9.4 |
| §9.1, §9.2, §9.4 | Qüvvədədir |

---

# 1. Səviyyələr və yollar

| Səviyyə | eIDAS LoA | ETSI TS 119 461 | Yol | Harada |
|---|---|---|---|---|
| **T0** | — | — | Cihaz açarı + e-poçt/telefon OTP; şəxsiyyət iddiası yoxdur | Anonim / psevdonimli ssenarilər (beta-da istifadə olunmur) |
| **T1** | Low | — | (a) e-poçtla təklif + **fərqli kanaldan** SMS `tx_code`; (b) OBS ekranında təklif (tək faktor); (c) bank mikro-köçürməsi / GSM xətt sahibliyi | Sənədi verən qurum / portal |
| **T2** | Substantial | — (aşağıdakı qeydə baxın) | (a) **Lisenziyalı uzaqdan şəxsiyyət yoxlaması** (şəxsiyyət sənədi OCR/NFC + canlılıq + üz uyğunlaşdırması) — bu sənəddə "IDV provayderi"; dizayn: bu gün bağlı provayder yoxdur, yol yalnız sandbox-da nümunə şəxslə işləyir ([[ADR-0108]]); (b) OBS + MFA ekranında təklif; (c) qurumun **qeydiyyat masası** (üzbəüz, əməkdaş təsdiqi) | IDV provayderi / portal / masa |
| **T3** | High | — | NES / Mobil İmza ilə nonce-un imzalanması (dizayn; real şəbəkədə bu gün bu yol yoxdur, [[ADR-0098]] K2); dövlət mərhələsində PID | Yalnız authorization code və ya üzbəüz; **pre-authorized ilə qadağandır** (ETSI TS 119 472-3 GEN-REQ-4.1) |

> **ETSI TS 119 461 qeydi (2026-11-24, [[ADR-0083]] əlavəsi).** ETSI TS 119 461 V2.1.1 şəxsiyyətin yoxlanılmasının yalnız iki
> səviyyəsini müəyyən edir: Baseline və Extended; "Substantial" və ya "High" adlı səviyyəsi yoxdur. İcra Reqlamenti (Aİ) 2026/798
> bu səviyyələrlə eIDAS təminat səviyyələri arasında bərabərlik qurmur; buna görə cədvəl T1–T3 üçün TS 119 461 səviyyəsi yazmır.
> Şəxsiyyət xidmətində TS 119 461 uyğunluq hədəfi şəxsiyyət sənədinin çip yoludur (standartın tam avtomatik, çip yoxlamalı istifadə
> halı, TS 119 461 §9.2.3.4; [[ADR-0083]], hüquqi rəydən sonra açılır). Sənəd fotoşəkli yolu standartın heç bir istifadə halına uyğun
> gəlmirdi: **standartdan kənar ehtiyat yol idi** (çipsiz sənədlər və NFC-si olmayan telefonlar üçün) və bu yol üçün TS 119 461
> səviyyəsi (Baseline / Extended) iddia edilmədi. Bu yol real şəbəkədə ləğv edildi ([[ADR-0098]]); cümlənin zamanı 2026-12-25-də
> düzəldildi ([[ADR-0108]]).

**Növ ↔ minimum səviyyə** [[t:rulebook]]-larda: Education Rulebook — tələbə sənədi T1, diplom T2
([[FW-RB-0002]] §4.4). Qurum növün səviyyəsini təmin edə bilmirsə, təklif **yaratmır** (sənədin verilməsi dayanır; təxmin/yüksəltmə yoxdur).

---

# 2. Axın — şəxsiyyətin yoxlanılması rəqəmsal sənədin verilməsi zəncirində harada yerləşir

> **Dizayn (bu gün yalnız sandbox) — [[ADR-0108]]:** aşağıdakı sxem provayderli məsafədən yoxlama yolunun dizaynıdır. Real
> şəbəkədə bu gün bağlı provayder yoxdur və bu axın işləmir; sandbox-da provayderin yerində nümunə şəxs provayderi durur.
> Provayder və ya real bir şəxsiyyət yolu ayrıca qərarla açılsa, axın həmin qərarla yenidən yazılır.

```
Portal / SIS session (person)                    Issuer service
   │  "Add my diploma to my wallet"                 │
   ├── type = Diploma → required level T2 ─────────▶│ current level? (session type, earlier proofing record ≤ 12 months)
   │                                                  │
   │  ◀── if insufficient: start IDV session (T2a) ──┤  POST /v3/session  → url
   │  IDV provider page: document + selfie            │
   │  ──▶ completed (callback / webhook) ────────────▶│ decision → T level + record
   │  ◀── offer (QR + tx_code)  ──────────────────────┤ PR7: audit {path:"idv:<provider>", level:"T2", session_ref}
   ▼                                                  ▼
Wallet OpenID4VCI (SPEC-PROTO-0001) — unchanged
```

Şəxsiyyətin yoxlanılması **təklif yaradılmazdan əvvəl** başa çatır; təklifin özü və `tx_code` qaydaları dəyişmir
(PR1, PR3). Nəticə 12 ay ərzində eyni şəxs üçün təkrar istifadə oluna bilər (müddət təklifdir, qərar gözləyir); assurance decay
qaydaları qüvvədədir ([[PM-ASSUR-0001]] §Decay).

---

# 3. Uzaqdan şəxsiyyət yoxlama provayderi — ümumi qaydalar

> **Dizayn (bu gün yalnız sandbox) — [[ADR-0108]]:** real şəbəkədə bu gün bağlı provayder yoxdur. "Dayandırılıb" işarəli qaydalar
> real şəbəkədə bu gün tətbiq edilmir; sandbox-dakı vəziyyətləri cədvəlin altında yazılıb. İşarəsiz qaydalar qüvvədədir.

| # | Qayda |
|---|---|
| IP1 | Provayderin nəticəsi **yalnız** sənədi verən qurum tərəfində qiymətləndirilir; rəqəmsal cüzdan və yoxlayan tərəf provayderlə əlaqə qurmur. |
| IP2 | Sənədi verən qurum provayder sessiyasını **öz subyektinə** bağlayır: `vendor_data` = sənədi verən qurumun daxili opaq istinadı (tələbə qeydinin təsadüfi token-i); **şəxsiyyət nömrəsi, ad, e-poçt `vendor_data`-ya yazılmır**. |
| IP3 | Gözlənilən şəxsiyyət məlumatları (ad, soyad, doğum tarixi) provayderə **expected_details** kimi ötürülə bilər; provayder uyğunlaşdırma aparır; sənədi verən qurum nəticəni əlavə olaraq mənbə məlumatları ilə müqayisə edir (ad-soyad + doğum tarixi tam uyğunluq; fərq → Baxış). *Dayandırılıb ([[ADR-0108]]).* |
| IP4 | Sənədi verən qurumun sistemində saxlanılan **nəticənin xülasəsidir**: `{provider, session_ref, level, decided_at, checks:[id_document, liveness, face_match], expires_at}`. Sənədin təsviri, portret, OCR xam məlumatları, video **saxlanılmır** ([[FW-RB-0001]] RB-AP-23). |
| IP5 | Provayder tərəfində saxlama müddəti müqavilə ilə minimuma endirilir; KVKK məlumatlandırma mətni provayderi **məlumat emal edən** kimi göstərir. |
| IP6 | Webhook imza + vaxt damğası ilə yoxlanılmalıdır (**MUST**); imzasız/köhnə (> 300 san) webhook rədd edilir; `event_id` ilə dublikatlar aradan qaldırılır. *Dayandırılıb ([[ADR-0108]]).* |
| IP7 | Webhook yalnız **tətikdir**; qərar həmişə provayderin **decision API**-sindən çəkilərək təsdiqlənir (webhook gövdəsinə etibar edilmir). *Dayandırılıb ([[ADR-0108]]).* |
| IP8 | "In Review" / "Declined" / "Expired" → təklif yaradılmır; şəxsə provayderin nəticəsi deyil, "qurumun qeydiyyat masasına müraciət edin" yolu göstərilir. İmtina səbəbi şəxsə provayderin dilində çatdırılmır. *Dayandırılıb ([[ADR-0108]]).* |
| IP9 | Provayderdə fasilə zamanı diplomun verilməsi **dayanır** (T1-ə endirilmir); tələbə sənədi (T1) təsirlənmir. *Dayandırılıb ([[ADR-0108]]).* |
| IP10 | Provayder və iş axını identifikatoru (`workflow_id`) tenant konfiqurasiyasındadır; kod provayderə xas deyil, **adapter** interfeysi vasitəsilə işləyir (`IdvProvider` — §6). *Dayandırılıb ([[ADR-0108]]).* |
| IP11 | Log: hadisə növü + `session_ref` + səviyyə; şəxsin adı, sənəd nömrəsi, skor **yazılmır** (AP3 ruhunda). |

**Dayandırma ([[ADR-0108]] K2).** IP3, IP6, IP7, IP8, IP9 və IP10 dayandırılıb: mətnləri və kodları qalır, kodlar başqa qayda üçün
yenidən istifadə edilmir; bu gün tətbiq edilmir, çünki tətbiq ediləcəyi provayder bağlantısı yoxdur. Onları yalnız provayderi və
ya real bir şəxsiyyət yolunu açan qərar yenidən qüvvəyə mindirir və ya dəyişdirir (`ADR-0108/IDT2`). Sandbox-da IP7-nin "qərar
qərar ucundan təsdiqlənir" yarısı və IP10-un adapter interfeysi yarısı (§6-dakından daha dar interfeyslə) nümunə şəxs provayderi ilə tətbiq
edilir; IP7-nin bildiriş yarısı, IP10-un provayder və iş axını identifikatoru parametri yarısı, IP3 və IP6 tətbiq
edilmir (nümunə şəxs provayderinə gözlənilən şəxsiyyət məlumatı verilmir, bildiriş yoxdur). IP8-in birinci yarısı sandbox-da tətbiq
edilir: nümunə şəxs təsdiqlənmədikdə kod və sənəd yaradılmır, cüzdana `access_denied` qayıdır; "qurumun qeydiyyat masasına müraciət
edin" yönləndirməsi sandbox-da göstərilmir. IP8-in ikinci yarısı ("imtina səbəbi provayderin dilində çatdırılmır") sandbox-da da tətbiq
edilir: şəxsiyyət xidməti nümunə şəxs provayderinin vəziyyətini cüzdana ötürmür, xəta təsviri sabit mətndir; vəziyyət yalnız server
jurnalına yazılır. IP9 sandbox-da sınanmır: nümunə şəxs provayderi şəxsiyyət xidmətinin daxilində işləyir,
provayder kəsintisi yaranmır.

**Qüvvədə qalanlar.** IP1, IP2, IP4, IP5 və IP11 dayandırılmır (`ADR-0108/IDT3`). IP2 bu gün sandbox-ın nümunə şəxs provayderində
tətbiq edilir; IP4 əvvəl verilmiş sənədlərin nəticə xülasələri üçün qüvvədədir; IP5 ləğv edilmiş provayderdə əvvəlki
sessiyalardan qalan məlumat üçün, münasibət bitənə qədər qüvvədədir.

---

# 4. İstinad provayderi — protokol uyğunlaşdırması

> **Tarixi (2026-11-25, [[ADR-0098]]):** istinad provayderi adapteri çıxarıldı; bu bölmə məlumat üçün qalır.

İstinad adapteri uzaqdan şəxsiyyət yoxlaması provayderinin yerləşdirilmiş yoxlama axınından istifadə edir. Provayderin adı, API
ünvanları və parametr adları operatorun konfiqurasiya sənədindədir; bu spesifikasiya yalnız provayderdən asılı olmayan qaydaları
saxlayır. Provayder dəyişsə, adapter dəyişir; aşağıdakı qaydalar dəyişmir.

| Addım | Provayderdən gözlənilən | Tamga-da istifadə |
|---|---|---|
| Autentifikasiya | API açarı | Tenant gizli dəyəri; operatorun parametr faylında, heç vaxt repozitoriyada deyil |
| Sessiya yarat | İş axını identifikatoru, qeyri-şəffaf müştəri məlumatı, qayıdış ünvanı, dil, gözlənilən ad/soyad/doğum tarixi | Müştəri məlumatı = qeyri-şəffaf `subject_ref`; qayıdış = `https://id.tamga.network/idv/return?r=<axın>`; dil `tr`; gözlənilən dəyərlər ad/soyad/doğum tarixi (IP3); əlavə metaməlumat **boş** |
| Cavab | Sessiya identifikatoru və yerləşdirilmiş yoxlama ünvanı | Ünvana yönləndir; sessiya identifikatoru = `session_ref` |
| Nəticə | Qərar ucu: ümumi status, sənəd, canlılıq və üz uyğunlaşdırması alt yoxlamaları, oxunan ad/soyad/doğum tarixi | Yalnız statuslar + ad/soyad/doğum tarixi **uyğunluq nəticəsi** (boolean) saxlanılır; təsvir və video sahələri **oxunur, lakin saxlanılmır** |
| Webhook | İmzalı hadisə bildirişi (HMAC-SHA256, vaxt möhürlü) | İmza + vaxt möhürü (±300 s) yoxlanılır; hadisə identifikatoru ilə təkrarların aradan qaldırılması; sonra qərar ucundan təsdiq (IP7). Uc nöqtə tez 200 qaytarır, emal növbəyə alınır |
| İş axını | Sənəd + canlılıq + üz uyğunlaşdırması (+ NFC istəyə bağlı) | Tamga iş axını: **şəxsiyyət sənədi + passiv canlılıq + üz uyğunlaşdırması**; AML **söndürülüb** (məqsəd məhdudiyyəti); telefon/e-poçt **söndürülüb** (T1 artıq SMS ilə) |
| Kanal | Yerləşdirilmiş ünvan (yönləndirmə) | Ləğv edilməzdən əvvəl: **yerləşdirilmiş ünvan** (şəxsiyyət xidməti `id.tamga.network` vasitəsilə, masaüstü/mobil brauzer). Cüzdandaxili SDK **istifadə olunmur** (şəxsiyyətin sübutu qurumun işidir, cüzdanın deyil) |
| Sınaq mühiti | Provayderin sınaq ssenariləri | Demo: sınaq ssenariləri ilə; e2e testdə saxta adapter |


---

# 5. Nəticə → səviyyə uyğunlaşdırması

| Provayder `status` | Alt yoxlamalar | Ad/soyad/doğum tarixi uyğunluğu | Tamga nəticəsi |
|---|---|---|---|
| `Approved` | `id_verifications[].status = Approved` ∧ `liveness_checks[].status = Approved` ∧ `face_matches[].status = Approved` | Tam uyğunluq | **T2** (`path: "idv:<provayder>"`) |
| `Approved` | NFC `Approved` (çipli sənəd) | Tam | **T2** (qeyd: `nfc: true`; T3 **deyil** — T3 üçün imza tələb olunur) |
| `Approved` | hər hansı biri `Approved` deyil | — | **Kifayət deyil** → masa |
| `Approved` | hamısı Approved | Uyğun gəlmir | **Baxış** (əməkdaşın qərarı; avtomatik T2 yoxdur) |
| `In Review` | — | — | Gözlə (≤ 24 saat); sonra əməkdaş |
| `Declined`, `Expired`, `Kyc Expired`, `Abandoned` | — | — | Kifayət deyil; yeni sessiya ≤ 3 cəhd / 24 saat |
| `Not Started`, `In Progress`, `Awaiting User`, `Resubmitted` | — | — | Davam edir |

Sənəd növü məhdudiyyəti: `expected_document_types = ["ID", "P"]` (TC şəxsiyyət vəsiqəsi, pasport);
`issuing_state` qurumun ölkəsi və ya tələbənin vətəndaşlığı ilə uyğun olmalıdır (vətəndaşlıq mənbə məlumatlarında yoxdursa,
məhdudiyyət tətbiq edilmir).

---

# 6. Adapter interfeysi (tətbiq müqaviləsi)

> **Dizayn (bu gün yalnız sandbox) — [[ADR-0108]]:** aşağıdakı interfeys provayderli yolun dizaynıdır. Sandbox-ın nümunə şəxs
> provayderi daha dar interfeys tətbiq edir (sessiyanın açılması, qərarın alınması, sessiyanın silinməsi); gözlənilən şəxsiyyət və
> bildiriş yoxlaması yoxdur. Real şəbəkədə arxasında provayder yoxdur.

```ts
interface IdvProvider {
  readonly id: string;               // provayder identifikatoru (parametrdən)
  createSession(input: {
    subjectRef: string;                 // opaque, not personal data
    expected: { givenName: string; familyName: string; birthDate: string };
    locale: "tr" | "en";
    returnUrl: string;
  }): Promise<{ sessionRef: string; url: string; expiresAt: number }>;
  fetchDecision(sessionRef: string): Promise<IdvDecision>;
  verifyWebhook(rawBody: Uint8Array, headers: Record<string, string>): { ok: boolean; eventId?: string; sessionRef?: string };
}
type IdvDecision =
  | { state: "PENDING" }
  | { state: "REVIEW" }
  | { state: "FAILED"; reason: "declined" | "expired" | "abandoned" | "mismatch" | "incomplete" }
  | { state: "PASSED"; level: "T2"; checks: { idDocument: true; liveness: true; faceMatch: true; nfc?: boolean }; decidedAt: number; expiresAt: number };
```

Saxlanılan qeyd (sənədi verən qurumun xidməti `data/<slug>/state.json › proofing[subjectRef]`):
`{ provider, sessionRef, level, checks, decidedAt, expiresAt }` — başqa sahə yoxdur.

---

# 7. Xəta və hədd davranışı

> **Dizayn (bu gün yalnız sandbox) — [[ADR-0108]]:** ilk üç sətir (provayderdə fasilə, bildiriş imzası, bildirişin gəlməməsi)
> provayderli yolun dizaynıdır və dayandırılmış IP6, IP7, IP9, IDP5 və IDP8 ilə birlikdə oxunur; real şəbəkədə bu gün bağlı provayder
> olmadığı üçün tətbiq edilmir. Qalan sətirlər qüvvədədir.

| Vəziyyət | Davranış |
|---|---|
| Provayder 5xx / vaxt aşımı *(dizayn)* | Diplom üçün təklif yaradılmır; şəxsə "hazırda şəxsiyyəti yoxlamaq mümkün deyil" + masa seçimi |
| Webhook imzası etibarsızdır *(dizayn)* | 400; hadisə jurnalı; heç bir əməliyyat aparılmır |
| Webhook gəlmədi *(dizayn)* | Portalın `return` səhifəsi decision API-ni sorğulayır (polling ≤ 10 dəq, 15 san interval) |
| Şəxs 3 dəfə uğursuz oldu | 24 saatlıq blok; masa yolu |
| Nəticə 12 ayı keçib | Yenidən sübut (decay) |
| Qeydiyyat masası yolu | Əməkdaş paneli: "şəxsiyyəti gördüm" təsdiqi → `path: "desk"`, `level: T2`, əməkdaşın identifikatoru audit qeydində |

---

# 8. Dəyişməzlər

| # | Dəyişməz qayda |
|---|---|
| **IDP1** | Sənəd sahibinin şəxsiyyətinin doğrulanma səviyyəsi və üsulu sənədə yazılmır; yalnız sənədi verən qurumun audit qeydində saxlanılır. |
| **IDP2** | Növün minimum səviyyəsi təmin edilmədən təklif yaradılmır; səviyyə ehtimal əsasında yüksəldilmir. |
| **IDP3** | IDV provayderi inteqrasiyası yalnız **Tamga şəxsiyyət attestation xidmətindədir** (`id.tamga.network`, [[ADR-0011]]); qurumların sənəd vermə xidmətləri, rəqəmsal cüzdan və yoxlayan tərəf provayderlə əlaqə qurmur. Cüzdan axını başladan cihazda sənədin çipini oxuyub xam məlumatı dəyişdirmədən şəxsiyyət xidmətinə ötürə bilər ([[ADR-0083]]); çip məlumatını yoxlamır və şəxsiyyətin yoxlanılması barədə qərar vermir. |
| **IDP4** | Sənədi verən qurum IDV nəticəsindən yalnız xülasə qeydini saxlayır; sənədin təsviri, portret, video, OCR xam məlumatları saxlanılmır. |
| **IDP5** | Webhook imzası və zaman damğası yoxlanılmadan emal edilmir; qərar həmişə decision API vasitəsilə təsdiqlənir. *Dayandırılıb ([[ADR-0108]]).* |
| **IDP6** | `vendor_data`/`metadata` sahələrinə fərdi məlumatlar yazılmır; yalnız qeyri-şəffaf (opaque) istinad. |
| **IDP7** | T3 heç bir məsafədən IDV nəticəsi ilə verilmir; T3 imza (NES/mobil imza) və ya PID tələb edir və pre-authorized axınla uyğun gəlmir. |
| **IDP8** | Provayderdəki fasilə səviyyəni aşağı salmır; həmin səviyyəni tələb edən sənəd vermə dayanır. *Dayandırılıb ([[ADR-0108]]).* |
| **IDP9** | Şəxsiyyət xidməti IDV nəticəsindən şəxsə aid sahələri yalnız sənədin verilməsi anınadək saxlayır; sənəd verildikdən sonra yalnız qeyri-şəffaf `subject_ref`, sənəd nömrəsinin hash-i, müddət və status indeksləri qalır; təsvir, selfi, video, OCR xam məlumatları Tamga-da ümumiyyətlə saxlanılmır (K4). |
| **IDP10** | Milli şəxsiyyət nömrəsi (`personal_administrative_number`) yalnız `urn:tamga:id:IdentityAttestation:1` növündə və seçici paylaşım ilə ötürülür; başqa heç bir növə yazılmır; qurum uyğunlaşdırmadan sonra onu saxlamır və loglamır. |
| **IDP11** | Şəxsiyyət attestation-ı verilməzdən əvvəl məlumatlandırma mətni göstərilir və açıq razılıq alınır; razılıq verilməyən sessiyada IDV başladılmır (`access_denied`). |

**Dayandırma ([[ADR-0108]] K2).** IDP5 və IDP8 dayandırılıb: mətnləri və kodları qalır, bu gün tətbiq edilmir (bağlı provayder
yoxdur). Sandbox-da IDP5-in "qərar qərar ucundan təsdiqlənir" yarısı nümunə şəxs provayderi ilə tətbiq edilir, bildiriş yarısı tətbiq edilmir (bildiriş yoxdur); IDP8 sandbox-da sınanmır
(nümunə şəxs provayderi şəxsiyyət xidmətinin daxilində işləyir, provayder kəsintisi yaranmır). Qalan qaydalar
qüvvədədir (`ADR-0108/IDT3`); IDP6 bu gün sandbox-ın nümunə şəxs provayderində tətbiq edilir.

---

# 9. Tamga şəxsiyyət sənədi xidməti

> **Qeyd (2026-11-25, [[ADR-0098]]):** real şəbəkədə bu xidmət bu gün şəxsiyyət sənədi, psevdonim toxumu və sürücülük vəsiqəsi
> məlumatları vermir; bu növlər üçün sorğu aydın xəta ilə rədd edilir (`ADR-0098/IDR2`). E-poçt sənədi və mağaza yoxlama kodu
> yolu (§9.2) təsirlənmir (telefon sənədi müəyyən edilib, hələ açılmayıb). Əvvəl verilmiş şəxsiyyət sənədləri şəxsiyyət qeydinin
> bitməsinə qədər etibarlıdır; qeyd yenilənmir, nüsxələri qeydin bitməsinə qədər yenilənir (§9.4). Sandbox-da xidmət nümunə
> şəxslərlə işləyir.
>
> **Dizayn (bu gün yalnız sandbox) — [[ADR-0108]]:** bu bölmənin şəxsiyyət sənədi axını real şəbəkədə bu gün işləmir; sandbox-da
> nümunə şəxslə işləyir. Əvvəl verilmiş şəxsiyyət sənədləri üçün qüvvədə olan qaydalar §9.4-dədir.

Dizaynda dövlət PID provayderi təyin edilənədək məsafədən şəxsiyyətin yoxlanılması **Tamga-nın şəxsiyyət xidmətində** aparılmalı
və nəticəsi rəqəmsal sənəd kimi rəqəmsal cüzdana verilməli idi; real şəbəkədə bu yol [[ADR-0098]] ilə ləğv edildi. Bu rəqəmsal
sənəd PID deyil, Tamga-nın sənədi verən qurum kimi (`category: IDENTITY`, `class: EAA`,
I2; rəqəmsal sənəddə `category` claim-i yoxdur — [[ADR-0022]]) verdiyi kvalifikasiyasız [[t:EAA]]-dır; `pid_providers[]` boş qalır (TL8).

| Element | Dəyər |
|---|---|
| `vct` | `urn:tamga:id:IdentityAttestation:1` (kataloq: `id/IdentityAttestation/1.0.0`) |
| Claim-lər | `given_name`, `family_name`, `birthdate`, `nationalities` (massiv; hər element ayrıca açıqlanır), `personal_administrative_number` (TCKN), `document_type`, `document_number_hash` (açarlı SHA-256 / HMAC; 1.0.1), `issuing_country`, `document_chip_verified`, `verification_method` (`remote-document-liveness-face` \| `remote-nfc-liveness-face` \| `in-person`), `age_over_18`, `age_over_15`, `age_over_21` ([[ADR-0064]], [[ADR-0092]]: ISO/IEC 18013-5 `age_over_NN`, qapalı çoxluq), `place_of_birth` (şərti: yalnız yoxlanılan sənəd daşıyırsa), `issuing_authority` (`Tamga Network (provisional)`), `date_of_expiry` (inzibati bitmə tarixi) ([[ADR-0091]], [[ADR-0089]]; 2026-11-19) — hamısı seçici paylaşım ilə; portret yoxdur; LoA claim-i yoxdur (PR7) |
| Müddət / status | `exp` nüsxənin texniki etibarlılığıdır (≤ 30 gün); inzibati bitmə tarixi `date_of_expiry` = şəxsiyyət qeydinin bitməsi (verilmə + ≤ 730 gün), hər nüsxədə eyni ([[ADR-0089]]; 2026-11-19); Token Status List (`https://id.tamga.network/status/{listId}`); eyni rəqəmsal sənəd yenidən yoxlandıqda köhnəsi ləğv edilir (K6) |
| Axın | Rəqəmsal cüzdan: PAR (WUA) → brauzer `/authorize` (**KVKK üzrə məlumatlandırma + açıq razılıq**) → provayder (bu gün yalnız sandbox-un saxta provayderi, nümunə şəxslə) → `/idv/return` qərar sorğusu (qərar qərar ucundan təsdiqlənir: IDP5-in sandbox-da tətbiq edilən yarısı) → `code` → token (PKCE + WUA) → 10 nüsxə |
| Qurumda istifadə | Sənədi verən qurumun xidməti rəqəmsal sənədi verərkən şəxsiyyət sənədinin **təqdim edilməsini** tələb edir (DCQL: TCKN, doğum tarixi, ad, soyad), T0 + A–E yoxlayır, qeydlə uyğunlaşdırır (TCKN + doğum tarixi; adın normallaşdırılması ilə bağlı xəbərdarlıq) — [[SPEC-PROTO-0001]] §11.2 (bu gün yalnız sandbox, [[ADR-0098]] K5) |
| Səviyyə | Dizayn: məsafədən sənəd + canlılıq + üz = **T2** (ləğv edilmiş yol; ETSI TS 119 461-ə görə standartdan kənar ehtiyat yol idi, TS 119 461 səviyyəsi iddia edilmədi — §1 qeydi); NFC çip = `document_chip_verified: true` yalnız passiv autentifikasiya, surət yoxlaması (AA və ya CA) və canlı üzün çipdəki fotoşəkillə uyğunluğu birlikdə uğurlu olduqda ([[ADR-0083]]/CV2; TS 119 461 uyğunluq hədəfi bu yoldur, TS 119 461 §9.2.3.4; hüquqi baxımdan T3 = NES/Mobil İmza, IDP7) |
| Məlumat nəzarətçisi | Tamga Network (K4): saxlanılan qeyd + hash; silinmə tələbi = §9.1 (qeyd silinir, nüsxələr ləğv edilir; ləğv edilmiş provayderdəki sessiyanın silinməsi artıq xidmət vasitəsilə tələb edilə bilmir — §9.4 bənd 4); ləğv edilmiş provayderlə müqavilədə təsvirlərin saxlanması hədəfi ≤ 30 gündür (IP5; münasibət bitənə qədər qüvvədədir). **Vaxta əsaslanan silinmə (2026-10-28):** müddəti bitmiş və ya ləğv edilmiş qeyd ən gec 30 gün sonra (sandbox-da nümunə şəxs provayderindəki sessiyası ilə birlikdə), hadisə jurnalı sətirləri 365 gün sonra avtomatik silinir (`TAMGA_ID_RECORD_RETENTION_DAYS`, `TAMGA_ID_EVENT_LOG_DAYS`; müddətlər siyasət seçimidir, hüquqi təsdiq gözləyir) |
| Webhook | Dizayn (dayandırılıb: IP6, IDP5): yeganə hədəf `https://id.tamga.network/idv/webhook`, hadisə `status.updated` idi; qurum üzrə ayrıca webhook yox idi. Bu gün bildiriş ünvanı yoxdur ([[ADR-0098]]) |
| Yaş | Minimum yaş yoxdur (2026-10-08, [[ADR-0043]]). Cüzdan şəxsiyyət sənədi olmadan qurulur və istifadə edilir; şəbəkə cüzdanı istifadə etmək üçün şəxsiyyət yoxlaması şərti qoymur ([[ADR-0108]] K1, IDT1). Valideyn razılığı axını açıq məsələdir |

Tətbiq: `apps/id` (operator repozitoriyası) (parametrlər, qeyd, tətbiq). Bu gün yalnız sandbox-ın nümunə şəxs provayderi (`FakeIdvProvider`) var və §6-dakı dizayndan daha dar interfeys tətbiq edir (sessiyanın açılması, qərarın alınması, sessiyanın silinməsi); istinad provayder adapteri ləğv edildi ([[ADR-0098]]).

> **`issuing_country` (2026-10-11, layihə rəhbərliyinin qərarı).** Sahənin mənası Aİ PID-dəki mənadır: sənədi verən şəxsiyyət
> provayderinin ölkəsi (İcra Reqlamenti (Aİ) 2026/1731). Əvvəl verilmiş sənədlərdə dəyər **skan edilmiş şəxsiyyət sənədini
> verən ölkəni** əks etdirir: sənədi Tamga-nın şəxsiyyət xidməti skan edilmiş şəxsiyyət sənədinə əsaslanaraq özü vermişdi (real
> şəbəkədə bu gün yeni şəxsiyyət sənədi verilmir, [[ADR-0098]]). Hər hansı dövlətin PID provayderi PID verdikdə
> sahə Aİ mənasını daşıyır və dokumentasiya sahəni Aİ-nin tərifi ilə izah edir. Kod və sxem bu gün dəyişmir.

## 9.1 Şəxsin silmə sorğusu — `POST /erasure`

Şəxs üçün hesab yoxdur; sorğu xidmətin verdiyi sənədlərin təqdim edilməsi ilə sübut olunur.

| Element | Dəyər |
|---|---|
| Sorğu | `{ "presentations": [ SD-JWT VC + KB-JWT, … ] }` (1–20); heç bir sahə açılmır; KB-JWT `aud` = xidmət ünvanı, `nonce` = `POST /nonce` (birdəfəlik) |
| Yoxlama | imza bu xidmətə məxsusdur (`issuerId`), sahiblik KB-JWT `cnf` açarı ilə; qeyd ləğv siyahısı indeksindən tapılır; müddəti bitmiş və ya ləğv edilmiş sənəd də qəbul edilir (qeyd saxlandığı müddətcə şəxsin məlumatıdır) |
| Təsir | qeydin bütün nüsxələri INVALID olur; qeyd və ona bağlı hadisə jurnalı sətirləri silinir; provayder sessiyasının silinməsi tələb olunur (`IdvProvider.deleteSession`): sandbox-da nümunə şəxs provayderindəki sessiya silinir; real şəbəkədə ləğv edilmiş provayderdəki köhnə sessiyalar xidmət vasitəsilə silinə bilmir, cavab `provider: "partial"` olur (§9.4 bənd 4) |
| Cavab | `{ erased, rejected, provider: "deleted" | "partial" }`; saxlanılan heç nə yoxdursa 404 |
| Jurnal | yalnız saylar (`erasure`: qeydlərin sayı, provayderin nəticəsi); qeydin identifikatoru və `subject_ref` yazılmır |

[[t:status-list|Ləğv siyahısında]] yalnız bitlər qalır (fərdi məlumatlar deyil). [[t:pseudonym|Psevdonim]] toxumu xidmət tərəfində saxlanılmadığı üçün silinəcək heç nə
yoxdur (PS2); şəxsiyyət yoxlayan tərəf tərəfindən yenidən təsdiqlənərsə, eyni toxum yenidən törədilir ([[ADR-0031]]).

## 9.2 Mağaza yoxlaması — birdəfəlik yoxlama kodu ([[ADR-0033]])

| Element | Dəyər |
|---|---|
| Kod | Operator yaradır (`ops/review-code.ts create`); 26 simvol (130 bit), ən çox 14 gün, birdəfəlik, eyni anda ən çox 3 aktiv; verilənlər bazasında yalnız HMAC xülasəsi (`review_codes`; RV1) |
| Daxiletmə | `/authorize` məlumatlandırma səhifəsində "Yoxlama kodu" sahəsi (`POST /authorize/consent`, `review_code`); boşdursa, axın dəyişmir |
| Təsir | Etibarlı kodla yalnız həmin PAR üçün sınaq doğrulaması (`/review-idv/{oturum}`, real provayderə sorğu yoxdur); şəxs koda xas DEMO şəxsdir (ad "DEMO", soyad "App Reviewer") |
| İmza | Ayrıca DEMO imzaçısı `tamga-id-review` (etibar siyahısında I1); real imzaçı istifadə olunmur (RV2). Ləğv siyahısı şəxsiyyət xidmətinin siyahısıdır |
| Sənəd | `verification_method: review-demo`, ən çox 7 gün; psevdonim toxumu ayrıca açardan (real toxumlarla toqquşmur) |
| Qəbul | I2 tələb edən heç bir siyasətdə keçmir; yalnız Tamga Verify `review-*` siyasətləri (I1) |
| Limit | PAR üzrə 5 uğursuz cəhd; bütün xidmət üzrə 10 dəqiqədə 20 xəta olduqda 15 dəqiqəlik bloklama (IP istifadə olunmur); nginx `/authorize/consent` sürət limiti |
| Söndürülmüş | DEMO açarı yoxdursa və ya etibar siyahısı `tamga-id-review`-u tanımırsa, kod daxil edilsə belə "aktiv deyil" (503) |
| Jurnal | `review_code.accepted` / `.used` (kodun identifikatoru), `.rejected` (təfərrüatsız); kod və onun xülasəsi heç vaxt yazılmır |

## 9.3 Sürücülük vəsiqəsi (rəqəmsal sənəd) məlumatı — `urn:tamga:id:DrivingLicenceAttestation:1` ([[ADR-0039]])

> **Dizayn (bu gün yalnız sandbox) — [[ADR-0108]]:** kartı yoxlayan provayder axını ləğv edildi ([[ADR-0098]]). Real şəbəkədə bu
> sənəd verilmir; sandbox-da nümunə şəxs provayderinin nümunə kart məlumatı ilə verilir. Aşağıdakı "Axın", "Provayderdən oxunan"
> və "İmtina" sətirləri provayderli yolun dizaynını təsvir edir.

Dizaynda eyni xidmət şəxsin fiziki sürücülük vəsiqəsini provayderdə **ayrıca axınla** (yalnız sürücülük vəsiqəsini qəbul edən)
yoxlayır və kartdakı kateqoriyaları və tarixləri verirdi. Bu, rəsmi sürücülük vəsiqəsi / mDL deyil (DL1); sənəd bunu həmişə açıq
`not_official_licence: true` sahəsi ilə bildirir.

| Element | Dəyər |
|---|---|
| Ön şərt | PAR-da `identity_presentation`: cüzdandakı Tamga şəxsiyyət sənədinin SD-JWT VC + KB-JWT təqdimatı (`aud` = xidmət, `nonce` = `POST /nonce`, birdəfəlik; `given_name`, `family_name`, `birthdate` və sənəddə varsa `personal_administrative_number` açılır — nömrə yalnız kartın uyğunlaşdırılması üçün, ADR-0039 açıq sual 1). Xidmət imzanı, qeydin aktiv olduğunu və bu sahələrdən başqa sahənin açılmadığını yoxlayır; axın qeydində şəxsə aid sahə deyil, açarlı **uyğunluq xülasələri** (HMAC; açar sənəd nömrəsi xülasəsinin açarından törədilmiş ayrıca alt açardır, jurnala yazılmır) və bağlı şəxsiyyət qeydinin identifikatoru saxlanılır |
| Axın *(dizayn)* | `/authorize` sürücülük vəsiqəsinə xas məlumatlandırma + açıq razılıq (yoxlama kodu sahəsi yoxdur) → provayderdə sürücülük vəsiqəsi axını (ayar: ayrıca axın identifikatoru; ayarlanmayıbsa, növ elan edilmir) → `/idv/return`: sənəd növü sürücülük vəsiqəsidirmi, kartın müddəti bitibmi, kateqoriya oxunubmu, kartdakı ad + doğum tarixi xülasəyə uyğun gəlirmi, kartda şəxsiyyət nömrəsi varsa (bu gün TR, 11 rəqəm) nömrə xülasəsi də uyğun gəlirmi (şəxsiyyət təqdimatında nömrə açılmayıbsa, sənəd verilmir; nömrəsiz kartda ad + doğum tarixi uyğunluğu kifayətdir) → `code` → token → 10 nüsxə |
| Provayderdən oxunan *(dizayn)* | ad, soyad, doğum tarixi, verən ölkə, sənəd nömrəsi (yalnız HMAC xülasəsi qalır), TR kartında şəxsiyyət nömrəsi (yalnız uyğunlaşdırma üçün yaddaşda; sənədə yazılmır, saxlanılmır — DL2), verilmə/bitmə tarixi, müddətin bitməsi faktı, kateqoriya üzrə başlanğıc/bitmə (`extra_fields.dl_class_code_<sınıf>_from/_to`). **Oxunmayan:** `_notes` sahələri, məhdudiyyət kodları, təsvir, bal |
| Claim-lər | `given_name`, `family_name`, `birth_date`, `issuing_country`, `document_number_hash`, `driving_privileges[]`, `licence_issue_date?`, `licence_expiry_date`, `verified_at`, `verification_method` (`remote-document-liveness-face`), `age_over_18`, `not_official_licence` |
| İmtina *(dizayn)* | `access_denied`: sürücülük vəsiqəsi deyil · kartın müddəti bitib · kateqoriya oxunmadı · bütün kateqoriyaların müddəti bitib (müddəti bitmiş kateqoriyalar sənədə daxil edilmir) · ad və ya verən ölkə oxunmadı (təxmin yoxdur) · şəxsiyyətlə uyğun gəlmir · bağlı şəxsiyyət artıq aktiv deyil (PAR-dan sonra ləğv / yenidən vermə / silmə; `/idv/return` və `/credential`-də yenidən yoxlanılır). İzahda fərdi məlumat yoxdur; jurnala yalnız səbəb kodu yazılır. Sənəd verilməyən hər nəticədə (provayderin imtinası/yoxlaması daxil olmaqla) provayderdəki sessiya (kart təsviri, selfi) dərhal silinir; yarımçıq qalan axınların sessiyası zibil toplama zamanı, identifikatoru unudulmazdan əvvəl silinir |
| Müddət / ləğv | `exp` = min(kartın bitməsi, yoxlama + 1 il, bağlı şəxsiyyət sənədinin bitməsi; DL3/DL5); yalnız SD-JWT VC; status list; qeyd `parentId` ilə şəxsiyyət qeydinə bağlıdır — şəxsiyyətin ləğvi/yenidən verilməsi/silinməsi bağlı sənədi də əhatə edir; silmə əvvəllər ləğv edilmiş bağlı qeydləri və provayder sessiyalarını da silir (DL5) |

## 9.4 Əvvəl verilmiş şəxsiyyət sənədləri üçün qüvvədə olan qaydalar ([[ADR-0108]] K4)

Real şəbəkədə [[ADR-0098]]-dən əvvəl verilmiş, müddəti bitməmiş şəxsiyyət sənədləri üçün bu qaydalar qüvvədədir:

1. **Etibarlılıq.** Sənəd şəxsiyyət qeydinin bitməsinə qədər etibarlıdır; qeyd yenilənmir ([[ADR-0098]] K2). Qeydin nüsxələri
   qeydin bitməsinə qədər yenilənməyə davam edir ([[ADR-0089]] K3); şəxsiyyət yoxlaması yenidən aparılmır.
   Cüzdan provayderi siyahıda dayandırılmış olduqda yeniləmə dayanır; provayder ləğv edilmiş, təqaüdə çıxmış (`RETIRED`) və ya
   siyahıda yoxdursa, qeyd ləğv edilir ([[ADR-0089]] K5).
2. **Məlumat məsuliyyəti.** Bu məlumat üçün məlumat nəzarətçisi şəbəkədir ([[ADR-0011]] K4, [[FW-RB-0003]] §4.4).
3. **Təsvirin saxlanmaması.** Sənədin təsviri, selfi, video və OCR xam məlumatı saxlanılmır; sənəd verildikdən sonra şəxsə aid
   sahələr saxlanılmır (IP4, IDP4, IDP9, RB-AP-23, RB-AP-ID-03).
4. **Silmə tələbində ləğv.** Şəxsin silmə sorğusu qeydin bütün nüsxələrini ləğv edir, qeydi və ona bağlı jurnal sətirlərini silir
   (§9.1). Provayderdəki sessiyanın silinməsi artıq xidmət vasitəsilə tələb edilə bilmir; cavabda bu `provider: "partial"` kimi
   görünür. Ləğv edilmiş provayderdə qalan sessiya məlumatının silinməsi provayderlə hesab və müqavilə münasibəti bitirilərkən
   ([[ADR-0098]] K1) provayderdən yazılı şəkildə tələb edilir.
5. **Vaxta əsaslanan silinmə.** Müddəti bitmiş və ya ləğv edilmiş qeyd ən gec 30 gün sonra, hadisə jurnalı sətirləri 365 gün
   sonra silinir (§9 "Məlumat nəzarətçisi" sətri).
6. **Ləğv və bağlı sənədlər.** Cüzdan vahidi ləğv edildikdə qeydə bağlı nüsxələr ən gec 24 saat ərzində ləğv edilir
   (RB-AP-ID-12); şəxsiyyət növlərində dayandırma yoxdur, ləğv qalıcıdır (RB-AP-ID-13); bağlı sürücülük vəsiqəsi məlumatı şəxsiyyət
   sənədi ilə birlikdə ləğv edilir və ya silinir (RB-AP-ID-10).
7. **Şəxsiyyət nömrəsi.** Milli şəxsiyyət nömrəsi yalnız şəxsiyyət sənədində və seçici paylaşım ilə daşınır; alan qurum
   uyğunlaşdırma açarlarını saxlamır və jurnala yazmır (IDP10, RB-AP-ID-04, RB-RP-ID-01).
8. **Yoxlama.** Etibar siyahısındakı şəxsiyyət xidməti qeydi yerində qalır; müddəti bitməmiş sənədlər yoxlanılmağa davam edir
   ([[ADR-0098]] K2).

# Təhlükəsizlik və məxfilik qeydləri

- Şəxsiyyətin doğrulanması **məqsədlə məhdudlaşdırılıb**: yalnız sənəd verməyin ön şərtidir; AML/PEP yoxlaması söndürülüb.
- Dizayn (bu gün bağlı provayder yoxdur, [[ADR-0108]]): provayderli yolda provayder şəxsin sənədini və üzünü görərdi; bu, KVKK
  məlumatlandırma mətnində açıq şəkildə yazılar və provayder seçimi (məlumatların yeri, saxlanma müddəti, sub-prosessorlar)
  müqavilə ilə tənzimlənərdi. Sandbox-da real şəxsin sənədi və ya üzü emal edilmir (`ADR-0098/IDR3`).
- Dizayn (IP3 dayandırılıb, [[ADR-0108]]): `expected_details` provayderə ad/soyad/doğum tarixini ötürərdi (mənbə məlumatlarından);
  bu, uyğunlaşdırma keyfiyyətini artırır, lakin məlumat paylaşımıdır; alternativ (provayderdən gələn adın qurumda
  uyğunlaşdırılması) IP3-də müəyyən edilib. Hansının seçiləcəyinə provayderi və ya real bir şəxsiyyət yolunu açan qərar qərar verir.
  (Təklif: standart olaraq paylaşmamaq; qərar gözləyir.)
- Demoda sandbox istifadə olunur; real fərdi məlumatlar emal edilmir (GT1).

# Açıq məsələlər

1. Nəticənin təkrar istifadə müddəti (12 ay) və cəhd limitləri — rəqəmlər təklifdir, qərar gözləyir.
2. Rəqəmsal cüzdan daxilində IDV (SDK) heç vaxt olmayacaqmı? Dövlət mərhələsində PID ilə lüzumsuz olur; hələlik yox.
3. Provayder müxtəlifliyi (ikinci adapter): bu gün bağlı provayder yoxdur ([[ADR-0098]]); məsələ provayderi və ya real bir
   şəxsiyyət yolunu açan qərarda həll edilir ([[ADR-0108]]).
4. Azyaşlılar ([[ADR-0043]]): valideyn razılığı axını (GDPR m. 8; Türkiyə hüququnda 18 yaşdan kiçiklərin məhdud fəaliyyət qabiliyyəti — hüquqi araşdırma) açıqdır.
   Provayderin azyaşlı şəxslər üçün həddi məsələsi bağlandı: bağlı provayder yoxdur; provayderi və ya real bir şəxsiyyət yolunu
   açan qərar azyaşlılar üçün şərti özü yazır ([[ADR-0108]] K1).

# Əlaqəli sənədlər

[[PM-ASSUR-0001]] · [[PM-ID-0001]] · [[SPEC-PROTO-0001]] · [[SPEC-CRED-0002]] · [[SPEC-WALLET-0001]] ·
[[FW-RB-0001]] · [[FW-RB-0002]] · [[ADR-0005]] · [[ADR-0011]] · [[ADR-0022]] · [[ADR-0098]] · [[ADR-0108]]

# Status

**Qüvvədədir** — versiya 1.0.0 (2026-10-02).

**Qərar qeydi (2026-12-25; layihə rəhbərliyinin təsdiqi ilə — versiya 1.0 qalır).** [[ADR-0108]] qəbul edildi: sənəd bugünkü
vəziyyətə görə yenidən quruldu, davranış dəyişmədi. Önə "Bu gün (real şəbəkə)" bölməsi gəldi; §2, §3, §6, §7, §9 və §9.3 "dizayn
(bu gün yalnız sandbox)" kimi işarələndi; IP3, IP6, IP7, IP8, IP9, IP10, IDP5 və IDP8 dayandırıldı (mətn və kod qalır); əvvəl
verilmiş şəxsiyyət sənədləri üçün qüvvədə olan qaydalar §9.4-də toplandı; "şərt şəxsiyyətin yoxlanılmasıdır" cümləsi qüvvədən
düşdü (§9 "Yaş" sətri); açıq məsələlər 3 və 4 yeniləndi. Bölmə nömrələri və kodlar eynidir. 2026-12-26:
dayandırılmış IP8, IP9 və IDP8-in sandbox-dakı qarşılığı §3 və §8-də işarələndi. Həmin gün ([[ADR-0108]] düzəlişi): yeniləmə
istisnası "Bu gün (real şəbəkə)" cədvəlinə və §9.4 bənd 1-ə yazıldı ([[ADR-0089]] K5); §3 qeydi dayandırmanın real şəbəkəyə aid
olduğunu bildirir və dayandırılmış hər qaydanın sandbox-dakı vəziyyəti yazıldı; §6 qeydi sandbox-ın daha dar interfeysini təsvir
edir; §1-in T3 sətri və §4-ün "Kanal" sətri bugünkü vəziyyətə görə düzəldildi; məlumat paylaşımı təklifi təhlükəsizlik qeydlərinə
qaytarıldı; IP8-in ikinci yarısının sandbox vəziyyəti §3-ə yazıldı. Həmin gün tətbiq düzəldildi: şəxsiyyət xidməti provayderin
vəziyyətini cüzdana ötürmür, IP8-in ikinci yarısı sandbox-da da tətbiq edilir.

**Versiya qeydi (2026-11-19; audit turu — versiya 1.0 qalır).** §9 cədvəli şəxsiyyət xidmətinin bugünkü davranışına uyğunlaşdırıldı, davranış dəyişmədi: claim siyahısına `place_of_birth` (şərti), `issuing_authority` və `date_of_expiry` əlavə edildi ([[ADR-0091]]); müddət sətrində nüsxənin texniki `exp`-i (≤ 30 gün) inzibati bitmə tarixi `date_of_expiry`-dən ayrıldı ([[ADR-0089]]).

**Versiya qeydi (2026-11-16, ikinci).** §9.3 sürücülük vəsiqəsi məlumatı: D-ID-8 qeydinin (2026-10-30, [[ADR-0039]] açıq sual 1,
adaş riski) tətbiqi — şəxsiyyət təqdimatında sənəddə varsa `personal_administrative_number` də açılır; kartda şəxsiyyət nömrəsi
varsa (bu gün TR) nömrənin açarlı xülasəsi də uyğun gəlməlidir, açılmayıbsa sənəd verilmir. Nömrə sənədə yazılmır, saxlanılmır,
jurnala düşmür (DL2, PR14); uyğunluq xülasələri ayrıca alt açarla.

**Versiya qeydi (2026-11-16; layihə rəhbərliyinin təsdiqi ilə).** [[ADR-0089]] qəbul edildi: şəxsiyyət qeydi məntiqi sənəddir,
bitməsi inzibati etibarlılıqdır (730 gün, ISSU_12c həddi ilə) və hər nüsxədə `date_of_expiry` kimi daşınır; nüsxələrin texniki
etibarlılığı ən çox 30 gündür və cüzdan nüsxələri bu qeydin bir nüsxəsini bütün sahələri ilə təqdim edərək səssizcə yeniləyir —
şəxsi sahələr yenə saxlanılmır (IDP9), yalnız yeniləmə giriş tokeninin ömrü ərzində yaddaşda qalır; yaş sahələri yeniləmədə yenidən
hesablanır. Şəxsiyyətin mdoc nüsxəsi ayrıca standart konfiqurasiya ilə verilir. Şəxsiyyət xidməti qeydə verilişdəki WIA-nı
imzalayan cüzdan provayderinin siyahı identifikatorunu yazır və 6 saatlıq vahid yoxlamasında əvvəlcə onun siyahıdakı statusuna
baxır: `REVOKED` / `RETIRED` / siyahıda yoxdur → qeyd ləğv edilir (`wallet-provider-invalid`); `SUSPENDED` → dayandırma (yeni
nüsxə, yeniləmə, ZK yoxdur; dayandırma götürüləndə davam edir); siyahı oxunmur → dəyişiklik yoxdur (IR6).

**Versiya qeydi (2026-11-23).** Çip yolunun `/chip/submit` müqaviləsi (bağlı yol; bugünkü davranış dəyişmədi). Cavab `{ result, next }`; `result` dəyəri `verified`, `fallback` və ya `rejected`. `verified` və `fallback`: `next` avtorizasiya serverindədir və brauzer görünüşündə açılır. `rejected`: axın bağlanır, `code` sabit rədd kodudur və cüzdan axını özü bitirir; `next`-ə (öz geri dönüş ünvanına xəta yönləndirməsi) keçmir. Çip oxunmadıqda (imtina, oxuyucu yoxdur, NFC bağlıdır, oxuma xətası, ekran bağlandı) cüzdan eyni cüzdan attestasiyası ilə (WIA + PoP) və çip məlumatı olmadan `{ handle, fallback: <səbəb> }` göndərir; tutacaq istifadə olunur, cavab `fallback`, kod `wallet_<səbəb>`. Foto yoluna açarsız giriş yoxdur.

**Versiya qeydi (2026-11-13, ikinci; layihə rəhbərliyinin təsdiqi ilə).** [[ADR-0083]] K11 və CV7 dəyişdi: çip yolunun kodu
indi yazılır, lakin standart olaraq bağlı açarın arxasında durur — açar açıq olduqda şəxsiyyət xidməti serverdə (real şəbəkə və
sandbox) işləməkdən imtina edir, cüzdanın mağaza yığımlarında çip oxuma olmur, kod yalnız yerli testlərdə saxta sənəd məlumatı
ilə işləyir. Müsbət hüquqi rəy gəlmədən çip yolu heç bir mühitdə açılmır. İnterfeys adları: `/chip/read`, `/chip/submit`,
`/chip/continue`; PAR sahəsi `chip_reader` (`icao9303`). Bugünkü davranış dəyişmədi.

**Versiya qeydi (2026-11-13; layihə rəhbərliyinin təsdiqi ilə).** [[ADR-0083]] qəbul edildi: IDP3 daraldıldı (cüzdan sənədin
çipini oxuyub xam məlumatı dəyişdirmədən şəxsiyyət xidmətinə ötürə bilər; yoxlamır, qərar vermir, provayderlə əlaqə qurmur) və
§9-da `document_chip_verified: true` üçün şərt yazıldı (CV2). Çip yolunun axını və açıq interfeysi (ADR-0083 K10) tətbiqlə bu
sənədə əlavə olunur; tətbiq hüquqi rəydən sonradır (CV7). Bugünkü davranış dəyişmədi: şəxsiyyətin yoxlanılması sənəd fotoşəkli
yolu ilə aparılır.

