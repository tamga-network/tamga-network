---
document_id: ADR-0102
title: "Qeydiyyat orqanı rolunun yoxlanması hər ölkə siyahısında"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-04
last_updated: 2026-12-04
summary: >
  ADR-0093-ün tətbiq qeydinə (K3) görə ölkə siyahısı yoxlayan qeydini yalnız LOTL-dakı qeydiyyat orqanı rolu aktivdirsə (ACTIVE və ya PROVISIONAL)
  daşıya bilər. Yükləyici bu qaydanı bu gün yalnız "istəyə bağlı" sayılan siyahılara tətbiq edir; müştəri məcburi siyahıları
  göstərmədən bir neçə siyahı yüklədikdə (əlavə ölkə siyahısı istəmək, bir qovluqdakı bütün siyahıları oxumaq, yükləyicini birbaşa
  çağırmaq) yoxlama heç işləmir. Qərar: qayda siyahının necə yüklənməsindən asılı olmayaraq hər ölkə siyahısına tətbiq edilir;
  qaydanı pozan siyahı yüklənmir, siyahı məcburidirsə yükləmə dayanır. Eyni yerdəki "qurum yalnız öz siyahısının kök CA-sına
  bağlanır" yoxlaması da hər siyahıya köçürülür. Real şəbəkədə bu gün təsiri yoxdur; qayda tətbiq qeydindən məcburi qaydaya
  çevrilir. Qəbul: 2026-12-04.
domain: Trust
related: ["[[ADR-0093]]", "[[ADR-0075]]", "[[ADR-0069]]", "[[ADR-0056]]", "[[SPEC-TRUST-0001]]", "[[SPEC-ID-0002]]"]
translation_of: ADR-0102
source_version: "1.0.0"
---

# Qısaca

Bir ölkənin yoxlayan qeydə ala bilməsi LOTL-dakı qeydiyyat orqanı roluna bağlıdır. Bu bağ bu gün yalnız bəzi yükləmə üsullarında
yoxlanılır. Qərar: hər ölkə siyahısında, hər yükləmə üsulunda yoxlanılır.

# Kontekst

- [[ADR-0093]] cüzdanın və yoxlayanın bir neçə ölkə siyahısını yükləməsini gətirdi. Tətbiq qeydi (K3) belə deyir: "istəyə bağlı
  siyahı yoxlayanı yalnız LOTL-dakı qeydiyyat orqanı rolu aktivdirsə daşıya bilər". Məqsəd qeydiyyat orqanı olmayan ölkənin
  siyahısının yoxlayan uydurmasının və ya başqa ölkənin yoxlayanının adını (domen, giriş qrupu) kölgələməsinin qarşısını almaqdır.
- Yükləyici siyahını yalnız müştəri məcburi siyahıları adı ilə verdikdə "istəyə bağlı" sayır. Məcburi siyahılar verilmədikdə hər
  siyahı "məcburi" sayılır və rol yoxlaması ötürülür. Bu, aşağıdakı hallarda baş verir: paket müştərisinin əlavə ölkə siyahısı
  istəməsi, bir qovluqdakı bütün siyahıların oxunması, yükləyicinin birbaşa çağırılması (məs. qoşulma yoxlaması).
- Bir təhlükəsizlik yoxlaması (2026-12) göstərdi ki, bu yollarda qeydiyyat orqanı rolu RESERVED olan ölkə siyahısının imzalayıcısı
  siyahıya yoxlayan qeydi yazarsa, qeyd etibarlı görünür və başqa ölkənin yoxlayanı qeyri-müəyyən vəziyyətə düşüb həll edilə
  bilməyən ola bilər.
- Bugünkü təsir: real şəbəkədə yalnız TR siyahısı ACTIVE-dir və qeydiyyat orqanı rolu var. Sandbox-da AZ və KZ siyahıları ACTIVE,
  qeydiyyat orqanı rolları RESERVED-dir; imzalayıcıları şəbəkə operatorundadır. Tamga Wallet və Tamga Verify yoxlanılan yoldan
  istifadə edir. Risk paketdən başqa üsulla istifadə edən inteqratorlar və gələcəkdə qoşulacaq ölkələr üçündür.
- LOTL qeydində `roles` obyekti ümumiyyətlə yoxdursa, rol "aktiv deyil" sayılır. Real, sandbox və test reyestrlərində TR-nin
  qeydiyyat orqanı rolu PROVISIONAL-dır; qeydiyyat orqanı rolu olmayan ölkələrin siyahıları yoxlayan daşımır.

# Qərar

- **K1 — Hər siyahı yoxlanılır.** Ölkə siyahısı yoxlayan qeydi (və ona bağlı giriş qrupları) daşıyırsa, həmin ölkənin LOTL-dakı
  qeydiyyat orqanı rolu ACTIVE və ya PROVISIONAL olmalıdır. Bu, siyahının məcburi, istəyə bağlı və ya müştərinin öz ölkə siyahısı
  olmasından asılı deyil.
- **K2 — Qaydanı pozan siyahı.** Qaydanı pozan istəyə bağlı siyahı yüklənmir; həmin ölkənin qurumları və yoxlayanları UNKNOWN olur
  (ADR-0093 UL2 ilə eyni nəticə). Qaydanı pozan məcburi siyahı (müştərinin öz ölkəsi daxil olmaqla) yükləməni dayandırır: müştəri
  natamam və ya şübhəli etibar mənbəyi ilə işləmir.
- **K3 — Rol obyekti yoxdursa.** LOTL qeydində `roles` obyekti yoxdursa, qeydiyyat orqanı rolu aktiv deyil. Geriyə uyğunluq
  istisnası açılmır (inkişaf mərhələsində sxemlər yerində düzəldilir); yoxlayan daşıyan ölkənin qeydinə rol yazılır.
- **K4 — Kök CA bağı da hər siyahıda.** Eyni yerdə duran "siyahıdakı qurum yalnız həmin siyahının öz kök CA-sına bağlanır"
  yoxlaması da hər siyahıya tətbiq edilir. Bu gün qazancı kiçikdir (siyahı imzalayıcısı öz kökünü onsuz da idarə edir), lakin iki
  qayda eyni yerdə və eyni şəkildə işləyir; gələcəkdə yanlış oxunmur.
- **K5 — Hansı kod dəyişir.** Etibar paketinin yükləyicisi (rol və kök yoxlaması hər siyahıda; xəta mesajları), paket sənədi (əlavə
  ölkə siyahısı və qovluqdan yükləmə üçün izah), yükləyici testləri (əlavə siyahı və qovluq yolu üçün rolu RESERVED olan siyahı
  rədd edilir) və lazım gələrsə test məlumatları. Siyahı naşiri eyni qaydanı dərcdən əvvəl də tətbiq edir: rolu aktiv olmayan
  ölkənin siyahısına yoxlayan yazılmır, dərc dayanır. Cüzdanda və yoxlayan servisində dəyişiklik yoxdur (onsuz da yoxlanılan
  yoldan istifadə edirlər); yeni paket versiyası ilə gəlir.

# Əsaslandırma / alternativlər

| Variant | Status | Səbəb |
|---|---|---|
| Bugünkü vəziyyət + sənədə "yalnız istəyə bağlı siyahıda" yazmaq | rədd | Rol həddi LOTL-dan gəlir; müştərinin siyahını necə işarələməsindən asılı olmamalıdır. İnteqrator fərqi bilmədən boşluq qalır |
| Yalnız əlavə istənilən siyahılara tətbiq etmək, qovluğu və birbaşa çağırışı saxlamaq | rədd | Eyni boşluq iki yolda qalır; qaydanın üç fərqli davranışı olur |
| **Hər siyahıya tətbiq etmək (bu qərar)** | **qəbul** | Tək qayda, tək davranış; bu gün real şəbəkədə və sandbox-da heç bir siyahını pozmur |

# Dəyişməzlər

| Kod | Qayda |
|---|---|
| LR1 | Ölkə siyahısı yoxlayan qeydi və ya giriş qrupu daşıyırsa, həmin ölkənin LOTL-dakı qeydiyyat orqanı rolu ACTIVE və ya PROVISIONAL-dır; bu, siyahının necə yüklənməsindən asılı olmayaraq yoxlanılır. |
| LR2 | Qaydanı pozan istəyə bağlı siyahı yüklənmir (həmin ölkə UNKNOWN); məcburi siyahı yükləməni dayandırır. |
| LR3 | LOTL qeydində `roles` yoxdursa, qeydiyyat orqanı rolu aktiv deyil. |
| LR4 | Ölkə siyahısındakı qurum yalnız həmin siyahının öz kök CA-sına bağlanır; hər siyahıda yoxlanılır. |

# Status

**Accepted — 2026-12-04.** DECISIONS: D-TRUST-11. LR1–LR4 məcburidir. Bir təhlükəsizlik yoxlamasının (2026-12) tapıntısı əsasında
yazıldı. [[ADR-0093]] tətbiq qeydindəki (K3) "istəyə bağlı siyahı" ifadəsi bu qaydaya bağlandı və [[SPEC-TRUST-0001]] yükləyici
bölməsinə qeyd əlavə edildi.

Tətbiq ardıcıllığı: etibar paketi və siyahı naşiri, növbəti paket versiyası ilə.
