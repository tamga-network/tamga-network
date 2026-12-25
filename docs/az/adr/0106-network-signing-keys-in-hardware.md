---
document_id: ADR-0106
title: "Şəbəkənin imza açarları aparatda: kök iki USB HSM-də, onlayn açarlar Aİ regionunda bulud açar xidmətində"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-08
last_updated: 2026-12-08
summary: >
  Real şəbəkənin imza açarları bu gün fayldır: kök CA açarı operatorun kompüterində, siyahı imzalayıcısı, qeydiyyat orqanı,
  şəxsiyyət xidmətinin sənəd və status açarları ilə istinad yoxlayanın açarı serverdədir. Qərar hibriddir. (1) Kök CA açarı iki USB
  HSM-də yaradılır (biri ehtiyatdır, şifrələnmiş və hissələrə bölünmüş ehtiyat açarı ilə), yalnız oflayn mərasimdə istifadə edilir.
  (2) Onlayn imza açarları Aİ regionunda, FIPS 140-3 Səviyyə 3 üzrə təsdiqlənmiş bulud açar xidmətində yaradılır və kənara çıxarıla
  bilmir; servis yalnız "imzala" istəyir, açarı görmür. (3) Kodda imza hər yerdə dəyişdirilə bilən imzalayıcı interfeysindən keçir;
  real şəbəkədə fayl açarı rədd edilir. (4) Xüsusi təşkilat nömrəsi lazım deyil; siyasət OID-ləri UUID əsaslıdır ([[ADR-0068]]). Qəbul: 2026-12-07.
domain: Trust
related: ["[[ADR-0068]]", "[[ADR-0087]]", "[[ADR-0090]]", "[[ADR-0034]]", "[[ADR-0038]]", "[[ADR-0042]]", "[[ADR-0057]]", "[[FW-TF-0001]]", "[[SPEC-TRUST-0001]]"]
translation_of: ADR-0106
source_version: "1.0.0"
---

# Qısaca

Şəbəkənin bütün etibarı bir neçə imza açarına söykənir. Serverə daxil olan şəxs fayldakı açarla saxta siyahı imzalaya bilər. Bu
qərar açarları fayldan çıxarır: ən yuxarıdakı kök açar seyfdə duran iki USB HSM-ə, hər gün işləyən açarlar Aİ-dəki bulud açar
xidmətinə köçürülür. Açarların heç biri bir daha fayl kimi mövcud olmur.

# Kontekst

- [[FW-TF-0001]] siyahı imza açarı üçün "KMS və ya HSM, ən azı iki növbələşən sertifikat", kök sertifikat üçün "oflayn mərasim
  (iki nəfər, protokol), barmaq izi daimi səhifədə dərc edilir" deyir. Bugünkü quraşdırma buna uyğun deyil (kənarlaşma S-6: tək
  siyahı imzalayıcısı).
- Bu gün real şəbəkədə (hamısı ECDSA P-256 / ES256):

| Açar | İmzaladığı | Bu gün harada |
|---|---|---|
| Kök CA | CA və son sertifikatlar, kök CRL-i ([[ADR-0090]]) | Fayl, oflayn |
| Siyahı imzalayıcısı | LOTL, ölkə siyahıları, LoTE, lövbər jurnalı, TS 119 612 XML siyahısı | Fayl |
| Qeydiyyat orqanı | Qeydiyyat sertifikatları (JWT, CWT) və status siyahısı ([[ADR-0068]]) | Fayl |
| Şəxsiyyət xidmətinin sənəd və status açarları | Şəxsiyyət xidmətinin verdiyi sənədlər və status siyahısı | Fayl |
| İstinad yoxlayan | Sorğu obyektləri, yaxın məsafədə oxuyucu identifikasiyası ([[ADR-0034]]) | Fayl |
| Giriş sertifikatı orqanı ([[ADR-0087]]) | Giriş sertifikatları və CRL-i | Hələ yoxdur; kök mərasimində veriləcək |

- Fayldakı açarı həmin faylı oxuya bilən hər proses və şəxs kopyalaya bilər; kopyalandığı da bilinmir.
- Cüzdan kök CA-nı deyil, siyahı imzalayıcısının sertifikatını sabitləyir (barmaq izi siyahısı). Kök CA cüzdana imzalı siyahının
  içində çatır.
- Qurumların öz açarları Tamga-da durmur; məsafədən imza ([[ADR-0057]]) onsuz da mövcuddur.

# Qərar

**K1 — Kök CA iki USB HSM-də, oflayn.** Kök açar sertifikatlı təhlükəsiz çipi olan USB HSM-in içində yaradılır və oradan çıxmır.
İkinci HSM ehtiyatdır: açar ona yalnız şifrələnmiş şəkildə, hissələrə bölünmüş ehtiyat açarı ilə (ən azı iki hissə; hissələr ayrı
şəxslərdə və yerlərdədir) ötürülür. İki HSM ayrı yerlərdə saxlanılır. Kök yalnız internetə qoşulmayan kompüterdə, mərasimdə
istifadə edilir: alt CA və son sertifikatları, giriş sertifikatı orqanını və kök CRL-ini imzalamaq üçün. Mərasim iki nəfərlə
keçirilir, protokol tutulur; kök sertifikatın barmaq izi daimi səhifədə dərc edilir ([[FW-TF-0001]]).

**K2 — Onlayn açarlar Aİ regionunda bulud açar xidmətində.** Siyahı imzalayıcısı (JSON və XML), qeydiyyat orqanı, şəxsiyyət
xidmətinin sənəd və status açarları, istinad yoxlayan və giriş sertifikatı orqanı Aİ regionundakı, FIPS 140-3 Səviyyə 3 üzrə
təsdiqlənmiş bulud açar xidmətində yaradılır; açar kənara ötürülə bilmir (ilk seçim: Aİ-də Frankfurt regionu). Servisin
identifikatoru yalnız öz açarlarında "imzala" və "açıq açarı oxu" səlahiyyətinə malikdir; açar yaratma, silmə və səlahiyyət
dəyişdirmə inzibatçı hesabındadır və servisin əlində deyil. Hər imza sorğusu xidmətin öz audit qeydinə düşür. Şəbəkənin hesabı
cüzdan təminatçısının hesabından ayrıdır ([[ADR-0042]]).

**K3 — Açarlar yenidən yaradılır; köhnə fayllar silinir.** Bugünkü açarlar fayl kimi mövcud olduğu üçün kopyalanmadıqları sübut
edilə bilmir; buna görə aparata köçürülmür, bütün açarlar aparatın içində yenidən yaradılır. Ardıcıllıq: yeni kök (K1) → alt açarlar buludda (K2) → kökün onlara sertifikat verməsi → siyahıda `national_root_cas` və imzalayıcı
qeydinin yenilənməsi → yeni siyahı imzalayıcısının barmaq izinin cüzdana sabitlənməsi (köhnə və yeni barmaq izi bir müddət birlikdə) →
istinad yoxlayanın yeni müştəri identifikatoru ([[ADR-0034]]) → köhnə açar fayllarının serverdən, operatorun kompüterindən və
ehtiyat nüsxədən silinməsi. Bu iş ilk qurum şəbəkəyə daxil olmazdan əvvəl görülür; bu gün real istifadəçi olmadığından köhnə
sertifikatlar üçün uzun keçid müddəti lazım deyil.

**K4 — Kodda tək imzalayıcı interfeysi; real şəbəkədə fayl açarı yoxdur.** Siyahı, qeydiyyat sertifikatı, CRL, sənəd, status
siyahısı və sorğu obyekti imzaları açarın özünü deyil, imzalayıcını alır (bugünkü `Signer` / `IssuerSigner` forması). Açar istinadı
fayl (`dev-pki`) və ya bulud açarı (`kms:`) ola bilər. Xam məxfi açar dəyərini fayldan çıxaran yollar imzalayıcıya çevrilir. Real
şəbəkədə fayl açarı rədd edilir (qurumun sənəd verən servisində olduğu kimi). İnkişaf və sandbox öz fayl PKI-si ilə qalır
([[ADR-0038]]).

**K5 — Siyasət OID-i.** Qeydiyyat sertifikatı siyasəti [[ADR-0068]]-dəki UUID əsaslı OID kimi qalır; xüsusi təşkilat nömrəsi üçün
müraciət lazım deyil. Giriş sertifikatlarının ([[ADR-0087]]) siyasət OID-i daşımasının lazım olub-olmadığı mərasim hazırlığında
müəyyən edilir; lazım gələrsə, eyni üsulla (UUID əsaslı) yaradılır.

# Əsaslandırma / alternativlər

- **Hər şey buludda (kök daxil):** kök onlayn hesaba bağlanır; [[FW-TF-0001]] kökü oflayn tələb edir. Rədd edildi.
- **Hər şey USB HSM-də (serverə taxılı):** virtual serverə fiziki cihaz taxıla bilmir; tək cihaz tək nasazlıq nöqtəsidir. Rədd edildi.
- **Ayrılmış bulud HSM klasteri:** təminat eyni səviyyədədir, xərc və istismar yükü bu miqyas üçün qeyri-mütənasibdir. Rədd edildi;
  kvalifikasiyalı xidmət lazım olanda yenidən baxılır.
- **Fayl + sərt icazələr (bugünkü vəziyyət):** serverdə kod işlədən şəxs açarı oxuya bilər; [[FW-TF-0001]]-ə ziddir. Rədd edildi.

# Dəyişməzlər

| Kod | Qayda |
|---|---|
| KH1 | Real şəbəkənin kök CA məxfi açarı yalnız HSM daxilində olur; yalnız oflayn mərasimdə, iki nəfərlə və protokolla istifadə edilir. |
| KH2 | Real şəbəkənin onlayn imza açarları kənara ötürülə bilməyən açar xidmətində (Aİ regionu) və ya HSM-də olur; fayl kimi mövcud olmur. |
| KH3 | Servisin identifikatoru açar xidmətində yalnız öz açarları ilə imzalaya və açıq açarı oxuya bilər; açar yarada, silə, səlahiyyət dəyişdirə bilməz. |
| KH4 | Real şəbəkədə servislər fayl açarı istinadını rədd edir; fayl açarı yalnız inkişaf və sandbox üçündür. |

# Status

**Accepted — 2026-12-07.** DECISIONS: D-TRUST-13. KH1–KH4 köç bitəndə məcburidir; o günə qədər kənarlaşma S-6 açıq qalır. Layihə
rəhbərliyi üç variant (yalnız HSM, yalnız bulud açar xidməti, hibrid) arasından hibridi seçdi.

Tətbiq ardıcıllığı: (1) imzalayıcı interfeysi və bulud imzalayıcısı (kodda, testlərlə; real hesaba qoşulmadan); (2) bulud hesabı və
açarlar; (3) kök mərasimi və sertifikatlar; (4) yayım, cüzdan sabitləməsi; (5) köhnə faylların silinməsi və S-6-nın bağlanması.
