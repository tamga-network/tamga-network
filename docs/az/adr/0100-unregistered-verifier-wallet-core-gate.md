---
document_id: ADR-0100
title: "Qeydiyyat sertifikatı olmayan yoxlayan: rədd cüzdan nüvəsinin təsdiq qapısında"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-04
last_updated: 2026-12-04
summary: >
  Qayda belədir: qeydiyyat sertifikatı olmayan təqdimat sorğusu şəxsdən soruşulmadan rədd edilir (ADR-0056 K10/MR5). Lakin cüzdan
  nüvəsinin təsdiq qapısı (`checkRp`) etibar siyahısında olmayan yoxlayana da təsdiq verir; rədd cüzdanın ayrıca apardığı yoxlamaya
  qalır. Tamga Wallet bu yoxlamanı aparır; nüvədən istifadə edən başqa bir cüzdan quraşdırma bələdçisinə əməl etsə, aparmır.
  Qərar: rədd nüvənin özünə köçürülür (yaxın məsafə yolunda olduğu kimi); təsdiq sorğuya aid etibarlı qeydiyyat sertifikatı
  yoxlaması olmadan verilmir; ötürmək yalnız açıq "yoxlama" dəyəri ilə, yerli inkişafda mümkündür. Qəbul: 2026-12-04.
domain: Wallet
related: ["[[ADR-0056]]", "[[ADR-0026]]", "[[ADR-0017]]", "[[ADR-0046]]", "[[SPEC-PROTO-0002]]", "[[SPEC-WALLET-0001]]"]
translation_of: ADR-0100
source_version: "1.0.0"
---

# Qısaca

Qeydiyyatsız yoxlayana şəxsi məlumat getməməlidir; qayda bunu onsuz da deyir. Lakin bu qaydanı tətbiq edən yoxlama açıq mənbəli
cüzdan nüvəsinin içində deyil, ondan istifadə edən tətbiqdədir. Tamga Wallet yoxlamanı aparır; başqa bir cüzdan aparmağı unutsa,
qayda işləmir. Qərar: yoxlama nüvənin içinə alınır, unutmaq "rədd" deməkdir.

# Kontekst

- **Qaydalar.** [[ADR-0056]] K8: cüzdan yalnız `checkRp`-nin verdiyi təsdiqlə təqdimat edir; etibar siyahısında olmayan yoxlayana
  xəbərdarlıqla paylaşım təsdiqlidir ([[SPEC-PROTO-0002]] PV2). [[ADR-0056]] K10/MR5: qeydiyyat sertifikatı olmayan sorğu
  (cüzdandan cüzdana yaxın məsafə istisna olmaqla) şəxsdən soruşulmadan rədd edilir. [[ADR-0056]] MR1: qəbul qərarına təsir edən
  yoxlamanı unutmaq rədd deməkdir.
- **"Qeydiyyatsız" iki mənada.** (1) Etibar siyahısında qeydi yoxdur (K8: qırmızı xəbərdarlıq, şəxs qərar verir). (2) Etibarlı
  qeydiyyat sertifikatı yoxdur (K10: şəxsdən soruşulmadan rədd). Qeydiyyat sertifikatını yalnız siyahıdakı qeydiyyat qurumu verir;
  siyahıda olmayan yoxlayanların çoxunun sertifikatı da yoxdur.
- **Problem.** Bir təhlükəsizlik yoxlaması (2026-12) göstərdi ki, nüvənin uzaqdan (OpenID4VP) və brauzer (ISO 18013-7 Əlavə C)
  yollarında təsdiq qapısı qeydiyyat sertifikatına baxmır: siyahıda olmayan yoxlayana təsdiq verir. K10 yalnız cüzdan ayrıca
  qeydiyyat sertifikatı yoxlamasını çağırıb nəticəsinə əməl etdikdə işləyir. Nüvənin cüzdan quraşdırma bələdçisi bu addımı
  göstərmir; bələdçiyə əməl edən cüzdan özü imzalanmış sertifikatlı saxta yoxlayana, şəxs xəbərdarlığa baxmayaraq təsdiq edərsə,
  şəxsiyyət sahələrini göndərə bilər. Yaxın məsafə yolunda isə nüvə bunu öz içində rədd edir.
- **Tamga Wallet bu gün.** Sertifikatsız sorğunu şəxsdən soruşmadan rədd edir (K10 tətbiq olunur). Qırmızı "qeydiyyatsız yoxlayan"
  xəbərdarlığı yalnız dar bir halda görünür: siyahıda qeydi olmayan, lakin siyahıdakı qeydiyyat qurumunun etibarlı sertifikatını
  daşıyan sorğu.
- Şəbəkə hələ pilotdan əvvəlki mərhələdədir; nüvədən istifadə edən kənar cüzdan məlum deyil. Uyğunluğu pozan paket dəyişikliyi bu
  mərhələdə sərbəstdir.

# Qərar

Seçilən variant **B — nüvə defolt olaraq rədd edir**:

- **K1 — Təsdiq qeydiyyat sertifikatı yoxlamasına bağlanır.** Uzaqdan və Əlavə C yollarında `checkRp` (və ya `respond`) bu sorğuya
  aid, etibarlı və imzalayan giriş sertifikatına bağlanmış qeydiyyat sertifikatı yoxlamasının nəticəsi olmadan təsdiq vermir.
  Nəticə etibarsızdırsa (sertifikat yoxdur, müddəti bitib, ləğv edilib, imzalayana bağlana bilmir) təsdiq yoxdur və səbəb
  qaytarılır (`registration_missing` və s.). Yaxın məsafə yolu bu gün onsuz da belədir; cüzdandan cüzdana yaxın məsafə istisnası
  olduğu kimi qalır.
- **K2 — Ötürmək yalnız açıq şəkildə.** Yoxlamanı ötürmək yalnız açıq "yoxlama" dəyəri ilə mümkündür ([[ADR-0056]] MR1 nümunəsi);
  bu dəyər yalnız yerli inkişaf və testlər üçündür, mağaza versiyasında istifadə edilmir.
- **K3 — Siyahıda olmayan, lakin sertifikatlı sorğu.** Etibarlı qeydiyyat sertifikatı daşıyan, etibar siyahısında qeydi olmayan
  sorğu bugünkü kimi qırmızı xəbərdarlıqla şəxsdən soruşulur (K8/PV2 olduğu kimi qalır).
- **K4 — Bələdçi.** Cüzdan quraşdırma bələdçisi qeydiyyat sertifikatı yoxlamasını axının məcburi addımı kimi göstərir.

**Dəyişəcək kod:** `@tamga-network/wallet-core` (təsdiq qapısı yoxlama nəticəsini tələb edir; uzaqdan və Əlavə C cavab
funksiyaları), testlər və nümunələr, cüzdan quraşdırma bələdçisi, [[SPEC-PROTO-0002]] §7.5 qeydi; nüvənin növbəti (uyğunluğu
pozan) versiyası. Tamga Wallet-in davranışı eyni qalır; yalnız yeni nüvə versiyasına uyğunlaşdırılır. Dəyişəcək qayda:
[[ADR-0056]] K8 mətni ("qeydiyyatsız yoxlayana xəbərdarlıqla paylaşım təsdiqlidir" → yalnız etibarlı qeydiyyat sertifikatı
varsa).

# Əsaslandırma / alternativlər

| Variant | Status | Səbəb |
|---|---|---|
| A — Bugünkü kimi; rədd tətbiqin işidir, bələdçi düzəldilir | rədd | Kodda dəyişiklik yoxdur, lakin MR1-ə zidd qalır: yoxlamanı unudan cüzdan səssizcə paylaşır |
| **B — Nüvə defolt olaraq rədd edir, ötürmək yalnız açıq şəkildə** | **qəbul** | K10 tək yerdə və hər cüzdanda tətbiq olunur; yaxın məsafə ilə eyni nümunə; Tamga Wallet-in davranışı eyni qalır |
| C — B-yə əlavə: şəxsiyyət və sağlamlıq kimi həssas növlər yalnız siyahıda qeydiyyatlı yoxlayana | rədd (hələlik) | K3-dəki dar halı da bağlayır, lakin növ siyahısı yeni qayda tələb edir; real şəbəkədə şəxsiyyət sənədi bu gün verilmir. İstənilsə, ayrı qərar |
| D — Siyahıda olmayan hər sorğu rədd edilir (xəbərdarlıq yolu qaldırılır) | rədd | Başqa siyahıdakı qeydiyyatlı yoxlayanı da kəsir; PV2-ni ləğv edir |

# Dəyişməzlər

| Kod | Qayda |
|---|---|
| UR1 | Cüzdan nüvəsi uzaqdan və Əlavə C yollarında sorğuya aid etibarlı qeydiyyat sertifikatı yoxlamasının nəticəsi olmadan təqdimat təsdiqi vermir (cüzdandan cüzdana yaxın məsafə istisna). |
| UR2 | Qeydiyyat sertifikatı yoxlamasını ötürmək yalnız açıq dəyərlə mümkündür; bu dəyər dərc edilən cüzdan versiyalarında istifadə edilmir. |
| UR3 | Etibar siyahısında qeydi olmayan, lakin etibarlı qeydiyyat sertifikatı daşıyan sorğu qırmızı xəbərdarlıqla şəxsdən soruşulur. |

# Status

**Accepted — 2026-12-04.** DECISIONS: D-API-4. UR1–UR3 məcburidir. Bir təhlükəsizlik yoxlamasının (2026-12) tapıntısı əsasında
yazıldı; B variantı qəbul edildi. [[ADR-0056]] K8-in "qeydiyyatsız yoxlayana xəbərdarlıqla paylaşım təsdiqlidir" müddəası bu
qərarla daraldı: xəbərdarlıqla paylaşım yalnız etibarlı qeydiyyat sertifikatı varsa (UR3).

Tətbiq ardıcıllığı: nüvənin növbəti (uyğunluğu pozan) versiyası, testlər, nümunələr və cüzdan quraşdırma bələdçisi; Tamga Wallet
eyni versiya ilə uyğunlaşdırılır.
