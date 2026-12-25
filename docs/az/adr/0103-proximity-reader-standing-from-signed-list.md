---
document_id: ADR-0103
title: "Yaxın məsafədə oxuyucunun yoxlayan qeydi imzalı siyahıdan: dayandırılmış yoxlayan oflayn da rədd edilir"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-04
last_updated: 2026-12-04
summary: >
  Yaxın məsafədə (QR + Bluetooth) cüzdan oxuyucunun giriş sertifikatını siyahıdakı kök CA-lara bağlayaraq qəbul edir, lakin
  oxuyucunun aid olduğu yoxlayan qeydinin statusuna baxmır. Qeydiyyat sertifikatının status siyahısı təzə deyilsə, dayandırılmış və
  ya ləğv edilmiş yoxlayan yalnız "status yoxlanıla bilmədi" xəbərdarlığı ilə keçir. Qərar: cüzdan nüvəsi cüzdanın onsuz da
  saxladığı imzalı siyahıdan oxuyucunun yoxlayan qeydini tapır və qeyd ACTIVE deyilsə sorğunu rədd edir (uzaqdan axındakı
  yoxlamanın eynisi). Ləğv siyahısı (CRL) çəkilmir; ADR-0087 AR5 eyni qalır. Status siyahısı yoxlanıla bilmirsə, xəbərdarlıq qaydası
  (ADR-0068 WRS4) eyni qalır. Qəbul: 2026-12-04.
domain: Wallet
related: ["[[ADR-0026]]", "[[ADR-0056]]", "[[ADR-0058]]", "[[ADR-0068]]", "[[ADR-0069]]", "[[ADR-0087]]", "[[SPEC-WALLET-0001]]", "[[SPEC-TRUST-0001]]"]
translation_of: ADR-0103
source_version: "1.0.0"
---

# Qısaca

Yoxlayan dayandırılanda bu məlumat imzalı etibar siyahısına dərhal daxil olur və cüzdanda oflayn da qalır. Yaxın məsafədə cüzdan
bu məlumata bu gün baxmır. Qərar: cüzdan bu məlumata baxır; dayandırılmış və ya qeydi olmayan oxuyucuya məlumat getmir.

# Kontekst

- Uzaqdan axında (OpenID4VP) cüzdan nüvəsi yoxlayanın siyahıdakı qeydini tapır; qeyd ACTIVE deyilsə sorğunu bloklayır
  ([[ADR-0056]]).
- Yaxın məsafədə (ISO 18013-5) oxuyucu özünü giriş sertifikatı ilə tanıdır və qeydiyyat sertifikatını ([[ADR-0026]] K5) göndərir.
  Cüzdan sertifikatı iki yolla qəbul edir: barmaq izi siyahıdakı aktiv qeyddə durursa və ya zəncir siyahıdakı kök CA-ya
  bağlanırsa. İkinci yolda yoxlayan qeydinin statusuna baxılmır.
- Yoxlayan dayandırılanda naşir iki şey edir: qeydiyyat sertifikatını status siyahısında ləğv edir ([[ADR-0068]] WRS3) və giriş
  sertifikatını ləğv siyahısına (CRL) qoyur ([[ADR-0087]] AR1). Cüzdan status siyahısını yalnız təzədirsə (24 saat) görür; CRL-i
  heç çəkmir ([[ADR-0087]] K7, AR5: etibar imzalı siyahıdan alınır).
- Status siyahısı təzə deyilsə (cüzdan bir gündən artıq oflayndır, keş yoxdur) [[ADR-0068]] rədd etməyi deyil, xəbərdar etməyi
  seçdi ("oflayn və yaxın məsafədə lüzumsuz rədd"). Sertifikatda status sahəsi ümumiyyətlə yoxdursa, xəbərdarlıq da çıxmır.
- Bir təhlükəsizlik yoxlaması (2026-12) göstərdi ki, buna görə dayandırılmış yoxlayan giriş açarını və müddəti bitməmiş qeydiyyat
  sertifikatını (ən çox 12 ay) əlində saxladıqca yaxın məsafədə qeydiyyatlı və adı təsdiqlənmiş tərəf kimi görünə bilər. Məlumat
  yenə şəxsin təsdiqi ilə gedir.
- Eyni yoxlama sertifikatın etibarlılıq müddətinin yoxlanılmadığını da aşkar etdi; bu, kodda düzəldildi (zəncirdəki hər sertifikat
  müddəti daxilində olmalıdır) və qərar tələb etmir.

# Qərar

- **K1 — Oxuyucunun qeydi siyahıdan.** Cüzdan nüvəsi yaxın məsafə sorğusunda oxuyucunun aid olduğu yoxlayan qeydini cüzdanın
  saxladığı imzalı siyahıdan tapır: əvvəlcə giriş sertifikatının barmaq izi; barmaq izi heç bir qeyddə yoxdursa, sertifikatdakı
  qurum identifikatoru (qeydiyyat sertifikatının bağlandığı dəyər) qeydlərin qeydiyyat məlumatlarındakı qurum identifikatorları ilə
  tutuşdurulur. Giriş cihazları üçün giriş qrupunun bağlı olduğu qeyd istifadə edilir ([[ADR-0069]]). Bir neçə qeyd uyğun gələrsə,
  qeyd tapılmamış sayılır.
- **K2 — Aktiv deyilsə rədd.** Qeydin statusu ACTIVE deyilsə (SUSPENDED, REVOKED, RETIRED kimi) cüzdan sorğuya məlumat göndərmir;
  şəxsə "bu yoxlayanın qeydi aktiv deyil" deyir. Bu, uzaqdan axındakı yoxlamanın eynisidir. Qeydiyyat sertifikatı daşıyan sorğuda
  oxuyucunun qeydi heç tapılmazsa, oxuyucu qeydiyyatlı sayılmır və sorğu bugünkü "etibar edilməyən oxuyucu sertifikatı" qaydası ilə
  rədd edilir.
- **K2a — Oxuyucudan istifadə edən yoxlayanın qeydində qurum identifikatoru məcburidir.** Bu gün siyahıda hər yoxlayanın tək bir
  giriş sertifikatı barmaq izi var; qeydiyyat məlumatlarındakı qurum identifikatoru sahəsi istəyə bağlıdır. Buna görə öz oxuyucu
  sertifikatından istifadə edən yoxlayan, qeydinə qurum identifikatoru yazılmadıqca, yaxın məsafədə rədd edilərdi. Yaxın məsafədə
  oxuyucudan istifadə edən yoxlayanın qeydində qurum identifikatoru məcburidir; naşir qurum identifikatorunun oxuyucu
  sertifikatındakı formatla eyni yazıldığını yoxlayır (YO4).
- **K3 — Oflayn da işləyir.** Yoxlama şəbəkə sorğusu etmir; cüzdanın sonuncu yoxladığı imzalı siyahı istifadə edilir. Siyahı
  köhnəlibsə, bugünkü köhnəlmiş siyahı qaydası qüvvədədir. Dayandırma siyahının növbəti dərcində (eyni dərcdə, [[ADR-0087]] AR1)
  bütün cüzdanlara çatır; xəbərdarlıq pəncərəsi 12 aydan siyahı yeniləmə intervalına enir.
- **K4 — CRL çəkilmir.** Giriş sertifikatının ləğvi CRL ilə eyni məlumatı daşıyan imzalı siyahıdan oxunur; [[ADR-0087]] AR5 eyni
  qalır. Qeydiyyat sertifikatının status siyahısı təzə deyilsə, xəbərdarlıq qaydası ([[ADR-0068]] WRS4) eyni qalır; ləğv qəti rədd
  olmaqda davam edir.
- **K5 — Hansı kod dəyişir.** Cüzdan nüvəsinin yaxın məsafə yoxlaması (siyahı mənbəyini və ya qeyd axtarış funksiyasını alır, qeyd
  ACTIVE deyilsə rədd), siyahı naşiri (K2a-dakı qurum identifikatoru yoxlaması), paket sənədi və testləri (dayandırılmış qeyd,
  qeydi olmayan oxuyucu, köhnəlmiş status siyahısı). Tamga Wallet yeni nüvə versiyasını alır; təsdiq ekranına yeni rədd mesajı
  əlavə edilir. Cüzdanlar arası paylaşım (oxuyucu sertifikatı yoxdur) təsirlənmir.

# Əsaslandırma / alternativlər

| Variant | Status | Səbəb |
|---|---|---|
| Bugünkü vəziyyət: xəbərdarlıq kifayətdir, əsaslandırma yazılır | rədd | Dayandırma məlumatı cüzdanda durduğu halda istifadə edilmir; uzaqdan axın ilə yaxın məsafə fərqli davranır |
| Cüzdan giriş sertifikatının CRL-ini də çəkir | rədd | Eyni məlumat imzalı siyahıdadır; əlavə şəbəkə sorğusu və "hansı yoxlayanla danışılır" sızması; AR5 və [[ADR-0087]] K7 dəyişməli olur |
| Status yoxlanıla bilmirsə, yalnız şəxsiyyət məlumatı üçün rədd | rədd (bu gün) | Dayandırmanı tutmur, yalnız oflayn şəxsi cəzalandırır; K1–K2 problemi bütün sənədlər üçün həll edir |
| **Oxuyucunun yoxlayan qeydi imzalı siyahıdan, ACTIVE deyilsə rədd (bu qərar)** | **qəbul** | Əlavə şəbəkə sorğusu yoxdur; uzaqdan axınla eyni qayda; AR5 və WRS4 qorunur |

# Dəyişməzlər

| Kod | Qayda |
|---|---|
| YO1 | Yaxın məsafədə cüzdan oxuyucunun aid olduğu yoxlayan qeydini imzalı siyahıdan tapır; qeyd yoxdursa və ya ACTIVE deyilsə məlumat göndərmir. |
| YO2 | Bu yoxlama şəbəkə sorğusu etmir; cüzdanın sonuncu yoxladığı imzalı siyahı istifadə edilir. |
| YO3 | Oxuyucu sertifikatının siyahıdakı kökə bağlanması təkbaşına qeydiyyatlı sayılmaq üçün kifayət etmir; oxuyucunun ACTIVE yoxlayan qeydi olmalıdır və zəncirdəki hər sertifikat müddəti daxilində olmalıdır. |
| YO4 | Yaxın məsafədə öz oxuyucu sertifikatından istifadə edən yoxlayanın qeydi oxuyucu sertifikatındakı formatla eyni qurum identifikatorunu daşıyır. |

# Status

**Accepted — 2026-12-04.** DECISIONS: D-PROX-4. YO1–YO4 məcburidir. Bir təhlükəsizlik yoxlamasının (2026-12) tapıntısı əsasında
yazıldı; K2a-da qurum identifikatoru məcburiyyəti qəbul edildi. Bağlanmış qayda dəyişmədi: [[ADR-0068]] WRS4 və [[ADR-0087]] AR5
olduğu kimi qüvvədədir. [[SPEC-WALLET-0001]] yaxın məsafə bölməsinə və [[ADR-0068]] variantlar cədvəlinə qeyd əlavə edildi.

Tətbiq ardıcıllığı: cüzdan nüvəsi və siyahı naşiri (YO4 yoxlaması), növbəti paket versiyası ilə; ardınca Tamga Wallet.
