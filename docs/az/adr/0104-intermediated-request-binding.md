---
document_id: ADR-0104
title: "Vasitəçili sorğuda qeydiyyat sertifikatının əsl yoxlayana bağlanması"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-04
last_updated: 2026-12-04
summary: >
  Vasitəçi yoxlayan xidmət göstərdiyi yoxlayanın adından sorğu açır və sorğuya həmin yoxlayanın vasitəçili qeydiyyat sertifikatını
  əlavə edir. Cüzdan nüvəsi sertifikatın sorğu ilə bağını yalnız vasitəçinin qurum identifikatoru ilə qurur; sertifikatın əsl
  yoxlayanı ilə sorğunun adından edildiyi yoxlayanın eyni olduğunu yoxlamır. Vasitəçi B adından açdığı sorğuya A-nın sertifikatını
  əlavə etməklə sənədi verən qurumun yalnız A-ya icazə verən paylaşım qaydasını B üçün də "icazəli" göstərə bilər. Qərar: cüzdan əsl
  yoxlayanın etibar siyahısındakı identifikasiya nömrəsindən (onsuz da siyahıdadır) sertifikatın gözlənilən identifikatorunu
  törədir və müqayisə edir; uyğun gəlməzsə, sertifikat bu sorğuya aid sayılmır. Qəbul: 2026-12-04.
domain: Protocol
related: ["[[ADR-0017]]", "[[ADR-0024]]", "[[ADR-0026]]", "[[ADR-0046]]", "[[ADR-0056]]", "[[ADR-0097]]", "[[SPEC-TRUST-0001]]", "[[SPEC-PROTO-0002]]"]
translation_of: ADR-0104
source_version: "1.0.0"
---

# Qısaca

Vasitəçi firma bir neçə sayta yoxlama xidməti göstərirsə, B saytı adından açdığı sorğuya A saytının "icazə sənədini" əlavə edə
bilir. Cüzdan bunu hiss etmir və sənədi verən qurumun "yalnız A-ya göstər" qaydasını keçilmiş sayır. Qərar: cüzdan icazə sənədindəki
saytın sorğunun adından edildiyi saytla eyni olduğunu etibar siyahısından yoxlayır.

# Kontekst

- **Vasitəçi modeli.** [[ADR-0017]] K7: vasitəçi yoxlayan bir yoxlayanın adından sorğu açır (`tamga_on_behalf_of`); cüzdan əsl
  yoxlayanın qeydiyyatlı adını göstərir və əhatəni onun qeydinə görə yoxlayır. Əlaqə hər iki qeyddə yazılmalıdır (əsl yoxlayan
  vasitəçini, vasitəçi əsl yoxlayanı siyahıya alır).
- **Vasitəçili qeydiyyat sertifikatı** ([[ADR-0026]], [[ADR-0097]]): `sub` əsl yoxlayanın qurum identifikatoru, `intermediary.sub`
  vasitəçininkidir. Naşir `sub`-ı yoxlayanın etibar siyahısındakı identifikasiya nömrəsindən (`identifiers[]`, [[ADR-0024]]) törədir.
- **Problem.** Bir təhlükəsizlik yoxlaması (2026-12) göstərdi ki, cüzdan nüvəsi vasitəçili sertifikatı sorğuya yalnız
  `intermediary.sub` ilə (sorğunu imzalayan vasitəçinin identifikatoru) bağlayır; `sub`-ı sorğunun adından edildiyi yoxlayanla
  müqayisə etmir. Nəticə: A və B-yə xidmət göstərən qeydiyyatlı vasitəçi B adından açdığı sorğuya A-nın sertifikatını əlavə edə
  bilər. Sənədi verən qurumun paylaşım qaydası ([[ADR-0046]]) yalnız A-ya icazə verirsə, cüzdan bunu B üçün də "icazəli" sayır, qırmızı
  xəbərdarlıq və defolt "Paylaşma" görünmür; məqsəd mətni və icazəli sahələr də A-nın sertifikatından oxunur.
- **Artıq düzəldilmiş hissə.** Vasitəçinin bu sertifikatı öz adından açdığı sorğuya əlavə etməsi artıq nəzərə alınmır (vasitəçili
  sertifikat yalnız bir yoxlayanın adından edilən sorğuda qiymətləndirilir). Qalan hal yalnız "B adından sorğu, A-nın
  sertifikatı"dır.
- **Hədd.** Bunu edə bilən yalnız qeydiyyatlı, hər iki tərəfcə siyahıya alınmış vasitəçidir; şəxs yenə təsdiq verir. Risk aşağıdır,
  lakin paylaşım qaydasının məqsədini heçə endirir.

# Qərar

Seçilən variant **A — cüzdan gözlənilən identifikatoru etibar siyahısından törədib müqayisə edir**:

- **K1.** Vasitəçili sorğuda cüzdan nüvəsi əsl yoxlayanın etibar siyahısı qeydindəki identifikasiya nömrəsindən (`identifiers[]`)
  naşirin istifadə etdiyi qayda ilə gözlənilən qurum identifikatorunu törədir. Qeydiyyat sertifikatının `sub`-ı buna bərabər
  deyilsə, sertifikat bu sorğuya aid sayılmır: qeydiyyat sertifikatı yoxlaması etibarsızdır və sorğu rədd edilir ([[ADR-0056]] K10).
- **K2.** Əsl yoxlayanın qeydində identifikasiya nömrəsi yoxdursa, vasitəçili sertifikat qəbul edilmir (naşir onsuz da belə qeydə
  sertifikat yaratmır).
- **K3.** Törətmə qaydası tək yerdə saxlanılır: naşir və cüzdan nüvəsi eyni funksiyadan istifadə edir (ortaq paketdə).
- **K4.** Etibar siyahısının formatı eyni qalır: sahə onsuz da siyahıdadır və imzalıdır.

**Dəyişəcək kod:** `@tamga-network/wallet-core` (yoxlayan qeydi tipinə identifikasiya nömrəsi; vasitəçili sertifikat bağında `sub`
müqayisəsi; paylaşım qaydasının qiymətləndirilməsi eyni nəticədən istifadə edir), törətmə funksiyasının naşirdən ortaq paketə
köçürülməsi, testlər; [[SPEC-PROTO-0002]] qeydiyyat sertifikatı bölməsinə bir sətir. Bağlanmış heç bir qayda dəyişdirilmir; mövcud
qaydaya (sertifikat sorğuya aid olmalıdır) çatışmayan yoxlama əlavə edilir.

# Əsaslandırma / alternativlər

| Variant | Status | Səbəb |
|---|---|---|
| **A — İdentifikatoru siyahıdan törət, müqayisə et** | **qəbul** | Siyahı formatı eyni qalır; ARF vasitəçi modeli qorunur; boşluq tamamilə bağlanır |
| B — Bugünkü kimi; qarşılıqlı siyahıya alma kifayətdir ([[ADR-0017]] K7) | rədd | Kodda dəyişiklik yoxdur; vasitəçi məsuliyyət daşıyır, lakin paylaşım qaydası vasitəçinin xidmət göstərdiyi hər yoxlayana sızır |
| C — Vasitəçili sorğuda həssas növlər və ya məhdud paylaşım qaydalı sənədlər ümumiyyətlə verilmir | rədd | Boşluğu bağlayır, lakin vasitəçi modelini daraldır; qanuni vasitəçili istifadə də kəsilir |
| D — Əsl yoxlayanın identifikatoru vasitəçinin giriş sertifikatına və ya sorğuya yazılır | rədd | Yeni sahə və sertifikat profili tələb edir; A eyni nəticəni mövcud məlumatla verir |

# Dəyişməzlər

| Kod | Qayda |
|---|---|
| IB1 | Vasitəçili qeydiyyat sertifikatı yalnız `sub`-ı sorğunun adından edildiyi yoxlayanın etibar siyahısındakı identifikasiya nömrəsindən törədilən identifikatora bərabərdirsə həmin sorğuya aid sayılır. |
| IB2 | İdentifikasiya nömrəsi olmayan yoxlayanın adından edilən vasitəçili sorğuda qeydiyyat sertifikatı etibarsızdır. |

# Status

**Accepted — 2026-12-04.** DECISIONS: D-REG-8. IB1–IB2 məcburidir. Bir təhlükəsizlik yoxlamasının (2026-12) tapıntısı əsasında
yazıldı; A variantı qəbul edildi. Bağlanmış qayda dəyişmədi; mövcud qaydaya (sertifikat sorğuya aid olmalıdır) çatışmayan yoxlama
əlavə edildi.

Tətbiq ardıcıllığı: törətmə funksiyası ortaq paketə, ardınca cüzdan nüvəsinin növbəti versiyası və testlər.
