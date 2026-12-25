---
document_id: ADR-0107
title: "Şəbəkədəki cüzdan öz minimum istifadəçi yaşını müəyyən edə bilər"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-22
last_updated: 2026-12-22
summary: >
  Şəbəkə yaş həddi qoymamaqda davam edir ([[ADR-0043]] K1 dəyişmir). Dəyişən yalnız K2-dir: şəbəkədə siyahıya alınan cüzdan,
  hüququ məcbur etməsə də, öz minimum istifadəçi yaşını müəyyən edə bilər. Bu yaş həmin cüzdanın öz qaydasıdır, şəbəkənin qaydası
  sayılmır; cüzdan onu istifadəçilərinə açıq yazır. Sənədi verən qurumlar və yoxlayan tərəflər cüzdanın yaş qaydasından şəxsin yaşı barədə
  nəticə çıxarmır. Qəbul: 2026-12-22.
domain: Identity
related: ["[[ADR-0043]]", "[[ADR-0042]]", "[[ADR-0032]]", "[[ADR-0098]]"]
translation_of: ADR-0107
source_version: "1.0.0"
---

# Qısaca

Tamga Network yaş həddi qoymur və qoymayacaq. Bu qərar yalnız bunu əlavə edir: şəbəkədəki cüzdan istəsə, öz tətbiqi üçün minimum
yaş (məsələn 13) müəyyən edə bilər və bunu istifadəçilərinə açıq yazır.

# Kontekst

- [[ADR-0043]] K2-nin ilk mətni şəbəkədə siyahıya alınan cüzdanların "öz hüquqları başqa cür tələb etmədikcə" yaş həddi
  qoymayacağını deyirdi.
- Cüzdanı şəbəkə idarə etmir, cüzdanın öz operatoru idarə edir ([[ADR-0042]]). Tətbiqin kimə yönəldiyini operator müəyyən edir və
  tətbiq mağazalarına özü bəyan edir. Hədəf auditoriyaya kiçik uşaqları daxil etmək mağazada uşaq tətbiqlərinə xas əlavə qaydaları
  işə sala bilər. Bu, hüquqi məcburiyyət deyil; K2-nin ilk mətni belə seçimə yer qoymurdu.
- Şəbəkənin ilk cüzdanı Tamga Wallet minimum istifadəçi yaşını 13 olaraq müəyyən etdi və məxfilik mətninə yazdı. K2-nin ilk mətni
  ilə bu seçim uyğun gəlmirdi.

# Qərar

**K1 — Şəbəkənin qaydası dəyişmir.** Şəbəkə cüzdanların etibar siyahısına qeydiyyatı və şəxsiyyət xidməti üçün minimum yaş qoymur ([[ADR-0043]] K1, YS1).
Cüzdanın minimum yaş müəyyən etmiş olması və ya olmaması siyahıya qeydiyyatına təsir etmir.

**K2 — Cüzdan öz minimum yaşını müəyyən edə bilər.** [[ADR-0043]] K2-ni əvəz edir: şəbəkədə siyahıya alınan cüzdan, hüququ tələb etdiyi
üçün və ya öz seçimi ilə, tətbiqinin minimum istifadəçi yaşını müəyyən edə bilər. Bu yaş həmin cüzdanın öz qaydasıdır; şəbəkənin qaydası
sayılmır və digər cüzdanlar üçün məcburi deyil. Müəyyən etməyən cüzdan üçün yaş həddi yoxdur.

**K3 — Açıq yazılır.** Cüzdan müəyyən etdiyi yaşı və bu yaşı yoxlayıb-yoxlamadığını istifadəçi mətnlərində yazır; həddi şəbəkənin və ya
Aİ-nin qaydası kimi göstərmir.

**K4 — Cüzdanın yaşı sübut deyil.** Sənədi verən və ya yoxlayan şəxsin müəyyən cüzdandan istifadə etməsindən onun yaşı barədə nəticə
çıxarmır. Yaş lazımdırsa, yalnız lazım olan məlumat istənilir (məs. `age_over_18`, [[ADR-0032]]); [[ADR-0043]] K3 və YS2 olduğu kimi qüvvədədir.

# Əsaslandırma / alternativlər

| Variant | Nəticə | Səbəb |
|---|---|---|
| K2 olduğu kimi qalsın, cüzdan yaş həddini qaldırsın | rədd | Tətbiqin hədəf auditoriyasını müəyyən etmək operatorun işidir; şəbəkə cüzdan idarə etmir ([[ADR-0042]]). |
| Şəbəkə üzrə 13 yaş həddi | rədd | [[ADR-0043]]-ün əsaslandırması qüvvədədir: Aİ çərçivəsində minimum yaş yoxdur, həddi qoymaq şəbəkənin işi deyil. |
| **Şəbəkə hədd qoymur, cüzdan istəsə öz yaşını müəyyən edir** | **qəbul** | Şəbəkənin prinsipi qorunur; məsuliyyət tətbiqi idarə edəndə qalır. |

# Dəyişməzlər

| Kod | Qayda |
|---|---|
| YS3 | Şəbəkədə siyahıya alınan cüzdan öz minimum istifadəçi yaşını müəyyən edə bilər; bunu öz qaydası kimi istifadəçi mətnlərində yazır. Şəbəkə bu yaşı qeydiyyat şərti saymır. |
| YS4 | Şəxsin müəyyən cüzdandan istifadə etməsi onun yaşının sübutu sayılmır. |

# Nəticələr və açıq məsələlər

- Kod və sxem dəyişikliyi lazım deyil.
- [[ADR-0043]]-ə bu qərara aparan qeyd əlavə edildi; K2 bu qərarla oxunur, [[ADR-0043]]-ün qalan hissəsi qüvvədə qalır.
- Valideyn razılığı məsələsi [[ADR-0043]]-dəki kimi hüquqi araşdırmaya bağlı ayrı işdir; bu qərar onu həll etmir.
- [[ADR-0043]] cüzdandan istifadənin şərti kimi şəxsiyyətin təsdiqini yazır. [[ADR-0098]]-dən sonra real şəbəkədə şəxsiyyət sənədi
  verilmədiyi üçün bu cümlənin yenilənməsi ayrıca nəzərdən keçirilir.

# Status

**Accepted — 2026-12-22.** DECISIONS: D-ID-22.
