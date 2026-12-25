---
document_id: ADR-0105
title: "Sandbox-da ədalətli pay: test qurumu yerləri, təklif və nümunə yoxlama səhifələri"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-04
last_updated: 2026-12-04
summary: >
  Sandbox-ın hamıya açıq üç işi tək bir müştərinin əlində kilidlənə bilir: "Qurumunu sına" (30 yer və servis üzrə 10 dəqiqədə
  10 açılış), nümunə şəxslərin sənəd təklifi və nümunə yoxlama səhifələri. Qərar iki hissəlidir. (1) Ədalətli pay serverin
  qarşısındakı proksidədir: ünvan başına limit ortaq limitin ən çox üçdə biridir; ünvan yalnız proksinin yaddaşında durur, tətbiqə
  keçmir, heç bir jurnala yazılmır. Proksinin ən kiçik vahidi dəqiqədə 1 olduğundan ortaq açılış kvotası 10 dəqiqədə 30-a qalxır.
  (2) Yerlər dövr edir: 30 yer doludursa, 2 saatdır fəaliyyəti olmayan ən köhnə test qurumu da (qeydi olsa belə) yer açmaq üçün
  silinir. ADR-0041 K7-ni və TI6-nın ifadəsini dəyişir. İş sübutu və ya birdəfəlik token bu gün əlavə edilmir. Qəbul: 2026-12-04.
domain: Services
related: ["[[ADR-0038]]", "[[ADR-0041]]", "[[ADR-0016]]", "[[ADR-0019]]"]
translation_of: ADR-0105
source_version: "1.0.0"
---

# Qısaca

Sandbox hamıya açıqdır və belə qalmalıdır. Lakin bir şəxs bütün yerləri və ya bütün kvotanı tutub başqalarını kənarda qoya
bilməməlidir. Qərar: hər kəsə kiçik bir pay, boş duran yerlər geri qayıdır; heç kimdən şəxsiyyət və ya şəxs məlumatı istənilmir.

# Kontekst

- [[ADR-0041]] K7: eyni anda ən çox 30 test qurumu, servis üzrə 10 dəqiqədə ən çox 10 açılış. 30 yer dolanda yalnız **boş**
  (qeydi və verilmiş sənədi olmayan, ən azı 30 dəqiqəlik) qurum yer açmaq üçün silinir. TI6: limitlər IP ünvanından istifadə
  edilmədən tətbiq olunur. Məqsəd "limit hamı tərəfindən tükədilib kilidlənmir" idi.
- Bir təhlükəsizlik yoxlaması (2026-12) aşağıdakı zəiflikləri göstərdi:
  1. Tək bir qeyd qurumu "boş olmayan" edir və silinməkdən qoruyur. Yerləri dolduran şəxs gecə sıfırlanmasına qədər başqalarının
     test qurumu açmasına mane ola bilər.
  2. Proksidəki ünvan başına açılış limiti servis üzrə ortaq kvotadan genişdir; tək ünvan ortaq kvotanı daim dolu saxlaya bilər.
     Anonim təqdimat açmada tərs nisbət onsuz da tətbiq olunur (ünvan başına limit ortaq vedrənin ən çox dörddə biridir).
  3. Portal nümunə şəxs təklifləri üçün gözləyən təkliflərin sayını məhdudlaşdırmır; hər gözləyən təklif sənədi verən servisə
     müntəzəm status sorğusu etdirir.
  4. Portalın nümunə yoxlama səhifəsi hər açılışda yoxlayanda yeni təqdimat açır; bu yol anonim təqdimat açma limitindən kənarda
     qalır və yalnız portalın ümumi limitinə tabedir.
- Yalnız sandbox-ın əlçatanlığı təsirlənir; məlumat sızmır, real şəbəkənin siyahıları və sənədləri təsirlənmir.
- Proksi bu gün də hamıya açıq uc nöqtələrində ünvan başına limit tətbiq edir; ünvan yalnız proksinin yaddaşındadır, giriş jurnalı ünvan
  yazmır (G2: heç bir Tamga infrastrukturu IP ünvanını jurnala yazmır). Proksinin limit vahidi ən kiçik "dəqiqədə 1"dir.

# Qərar

- **K1 — Ədalətli pay proksidə.** Hamıya açıq və ortaq kvota xərcləyən hər uc nöqtəsində ünvan başına limit ortaq limitin ən çox üçdə
  biridir (IPv6-da /64 başına). Dəyərlər:
  - test qurumu açma: ünvan başına dəqiqədə 1 (ani 2); ortaq açılış kvotası 10 dəqiqədə 10-dan 30-a qalxır, beləliklə bir ünvan
    ortaq kvotanın ən çox üçdə birini istifadə edir. Kvotanın artması siyahı naşirini daha tez-tez işlədir; tətbiqdən əvvəl ölçülür;
  - nümunə şəxs təklifi: ünvan başına dəqiqədə 6; portal ən çox 2000 gözləyən təklifi izləyir (bir ünvan 30 dəqiqəlik təklif
    ömründə ən çox 180, yəni onda birindən az);
  - nümunə yoxlama səhifəsi: ünvan başına dəqiqədə 10; yoxlayanın təqdimat açma vedrəsi dəqiqədə 120 dolduğundan bir ünvan onun
    onda birindən azını istifadə edir.
- **K2 — Ünvan yalnız proksinin yaddaşında.** Tətbiqlər müştəri ünvanını görmür, saxlamır, limit açarı kimi istifadə etmir. Proksi
  ünvandan yalnız yaddaşdakı sayğac üçün istifadə edir; nə giriş jurnalına, nə də xəta jurnalına (limit səbəbi ilə rədd edilən
  sorğunun sətri daxil olmaqla) ünvan yazılır. TI6-dakı "IP ünvanından istifadə edilmədən" tətbiq qatı üçündür; proksinin
  yaddaşdakı sayğacı buna zidd deyil.
- **K3 — Yerlər dövr edir ([[ADR-0041]] K7 dəyişir).** 30 yer dolu ikən yeni açılış gələrsə, silinəcək qurum belə seçilir: əvvəlcə
  ən köhnə boş qurum (bugünkü kimi, ən azı 30 dəqiqəlik); yoxdursa, son fəaliyyəti (konsola giriş, qeyd dəyişikliyi, təklif, sənəd
  vermə) 2 saatdan köhnə olanların ən köhnəsi. Silinən qurumun verdiyi sənədlər sandbox-da yoxlanıla bilməyən olur; gecə
  sıfırlanmasının nəticəsi ilə eynidir. Uyğun qurum yoxdursa, istifadəçiyə gözləməsi bildirilir.
- **K4 — Portal öz yükünü məhdudlaşdırır.** Gözləyən təkliflərin və təqdimatların sayının yuxarı həddi var; hədd dolanda ən
  köhnəsinin izlənməsi dayandırılır. Status sorğusu üst-üstə düşmür və hər turda qurum başına bir dəfə edilir. Eyni brauzer
  sessiyasındakı gözləyən təqdimat yenidən istifadə edilir.
- **K5 — Hansı kod dəyişir.** Proksi konfiqurasiyası (yeni limit zonaları; rədd edilən sorğunun xəta jurnalına ünvanlı sətir
  yazmaması), sənədi verən servisin sandbox test qurumu modulu (ortaq kvota, son fəaliyyət vaxtı, K3-dəki seçim), sandbox portalı
  (K4) və [[ADR-0041]] ilə sandbox bələdçisindəki limit təsviri.

# Əsaslandırma / alternativlər

| Variant | Status | Səbəb |
|---|---|---|
| Yalnız proksidə ədalətli pay | natamam | Tək ünvanı dayandırır; çox ünvanlı müştəri 30 yeri yenə doldurub qeydlə kilidləyir |
| Yalnız yerlərin dövr etməsi | natamam | Yerlər dövr edir, lakin tək ünvan ortaq açılış kvotasını yenə daim dolu saxlayır |
| Tətbiqə ünvandan törəyən müvəqqəti açar ötürmək (ortaq kvotanı eyni saxlayıb ünvan payını tətbiqdə saymaq) | rədd (bu gün) | Dəqiq nisbət verir, lakin ünvandan törəyən dəyəri tətbiqə daxil edir; TI6-nı zəiflədir. K1 kifayət etməzsə, yenidən baxılır |
| İş sübutu (brauzerdə hesablama tapmacası) və ya birdəfəlik token | rədd (bu gün) | Telefonda yavaşdır, əlçatanlığı azaldır; kənar doğrulama xidməti şəxs məlumatı daşıyır |
| E-poçt və ya hesabla açılış | rədd | [[ADR-0041]] şəxsi məlumat toplamamağı seçdi |
| **Ədalətli pay + yerlərin dövr etməsi + portal limitləri (bu qərar)** | **qəbul** | Şəxs məlumatı istəmir; tək müştəri kilidləyə bilmir; ünvan tətbiqə və jurnala daxil olmur |

# Dəyişməzlər

| Kod | Qayda |
|---|---|
| SY1 | Sandbox-da ortaq kvota xərcləyən hamıya açıq hər uc nöqtəsində ünvan başına limit ortaq limitin ən çox üçdə biridir. |
| SY2 | Müştəri ünvanı yalnız proksinin yaddaşındakı sayğacda istifadə edilir; tətbiqə keçmir və heç bir jurnala (rədd edilən sorğu sətirləri daxil olmaqla) yazılmır. |
| SY3 | 30 yer dolu ikən ən köhnə boş test qurumu, yoxdursa 2 saatdır fəaliyyəti olmayan ən köhnə test qurumu yer açmaq üçün silinir. |
| SY4 | Sandbox portalı gözləyən təkliflərin və təqdimatların sayını məhdudlaşdırır; status sorğusu üst-üstə düşmür. |

# Status

**Accepted — 2026-12-04.** DECISIONS: D-TRUST-12. SY1–SY4 məcburidir. Bir təhlükəsizlik yoxlamasının (2026-12) tapıntıları
əsasında yazıldı; rəqəmlər (üçdə bir, 10 dəqiqədə 30 açılış, 2 saat, 2000) təklif edildiyi kimi qəbul edildi. [[ADR-0041]] K7
(ortaq açılış kvotası; "yalnız boş qurum silinir") bu qərarla dəyişdi və TI6-nın ifadəsi "tətbiq qatında IP ünvanından istifadə
edilmir; proksi yalnız yaddaşda sayır" oldu.

Tətbiq ardıcıllığı: proksi konfiqurasiyası və sandbox servisləri (sənədi verən servisin test qurumu modulu, sandbox portalı), yalnız
sandbox-da; ardınca sandbox bələdçisindəki limit təsviri.
