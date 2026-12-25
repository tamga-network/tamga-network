---
document_id: ADR-0099
title: "Etibar qərarlarının zaman əsası: sənədin öz tarixi və ələ keçirilmiş açar"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-04
last_updated: 2026-12-04
summary: >
  Yoxlamada qurumun sertifikatı, etibar siyahısındakı statusu, ələ keçirilmə tarixi (`invalidates_from`) və növ səlahiyyəti sənədin
  öz verilmə anına (`iat`, mdoc-da `validityInfo.signed`) görə qiymətləndirilir; bu tarixi sənədi imzalayan seçir. Açarı əlində
  saxlayan şəxs sənədi geriyə tarixləməklə ələ keçirilmə tarixini, qurumun çıxarılmasını, növ səlahiyyətinin geri alınmasını və
  sertifikat müddətinin bitməsini aşa bilər. Qərar (qarışıq): ələ keçirilmədə tarixə etibar edilmir — sərt ləğv həmin qeydin bütün
  sənədlərini düşürür, qanuni sənədlər yeni açarla yenidən verilir; digər hallarda verilmə anı qaydası olduğu kimi qalır, qalan
  risk yazılır, çıxışda köhnə açarın məhv edilməsi tələb olunur; müstəqil verilmə sübutu (zaman möhürü) ayrı ADR ilə
  qiymətləndirilir. Zəncir tərəfi zəncir açılanda eyni qaydaya uyğunlaşır. Qəbul: 2026-12-04.
domain: Trust
related: ["[[ADR-0009]]", "[[ADR-0073]]", "[[ADR-0088]]", "[[ADR-0002]]", "[[SPEC-TRUST-0001]]", "[[SPEC-API-0001]]", "[[SPEC-BC-0001]]", "[[FW-POL-0001]]"]
translation_of: ADR-0099
source_version: "1.0.0"
---

# Qısaca

Sənədin "nə vaxt verildiyi" məlumatını sənədi imzalayan qurum özü yazır. Bu gün yoxlayan etibar qərarlarını bu tarixə görə verir.
Açar oğurlansa, oğru tarixi geriyə çəkərək "açar bu tarixdən sonra etibarsızdır" qaydasını aşa bilər. Qərar: açar oğurlananda
tarixə heç baxılmır, həmin açarın bütün sənədləri düşür; digər hallarda bugünkü qayda qalır və riski açıq yazılır.

# Kontekst

- **Bugünkü qayda.** Yoxlayan imza sertifikatının, qurumun etibar siyahısındakı statusunun (C1) və növ səlahiyyətinin (C2) sənədin
  verilmə anında etibarlı olub-olmadığına baxır ([[ADR-0009]] D-BC-3, [[ADR-0073]] K5/CE5, [[ADR-0088]] SI3). Bu, şüurlu
  seçimdir: diplom kimi daimi sənədlər qurum bağlansa və ya şəbəkədən çıxsa da etibarlı qalsın deyə ([[ADR-0088]] K3). Yeganə
  istisna dayandırmadır: dayandırılmış qurumun sənədləri yoxlama anına görə rədd edilir ([[ADR-0088]] SI1).
- **Problem.** Bir təhlükəsizlik yoxlaması (2026-12) göstərdi ki, bu tarix imzalayanın bəyanıdır; şəbəkənin müstəqil sübutu yoxdur.
  Yoxlayan yalnız tarixin gələcəkdə olmadığına baxır. Buna görə imza açarını əlində saxlayan şəxs:
  - açar oğurlandığı üçün qurum sərt ləğv edilibsə (`invalidates_from`), sənədi həmin tarixdən bir az əvvələ tarixləyir və sənəd
    qəbul edilir — qurum bələdçisindəki "göstərilən tarixdən etibarən verilən sənədlər düşür" sözü açar sahibinə qarşı işləmir;
  - şəbəkədən çıxarılmış, təqaüdə çıxmış və ya qeydiyyat müddəti bitmiş qurumun açarı ilə çıxışdan əvvələ tarixlənmiş yeni sənəd
    verə bilər;
  - bir növün səlahiyyəti geri alınmış qurum həmin növdən geri alınmadan əvvələ tarixlənmiş sənəd verə bilər;
  - müddəti bitmiş imza sertifikatının açarı ilə sertifikatın etibarlı olduğu dövrə tarixlənmiş sənəd verə bilər.
- **Niyə asan həll olunmur.** Qurum qeydi bir açara bağlıdır (qurum identifikatoru imza sertifikatından törədilir). Geriyə
  tarixləməni yalnız iki şey dayandırır: qərarı yoxlama anına görə vermək və ya imzalayanın sonradan yarada bilməyəcəyi verilmə
  sübutu. X.509-da sertifikat adətən yoxlama anında yoxlanılır; keçmiş bir anda yoxlamaq etibarlı zaman möhürü tələb edir.
  Şəbəkənin saatlıq lövbər jurnalı ləğv siyahılarının xülasəsini saxlayır, lakin ayrı-ayrı sənədin verildiyini sübut etmir (ləğv
  siyahısında boş sıra ilə etibarlı sənədin sırası fərqləndirilə bilmir). Aİ çərçivəsində ləğv edilmiş təminatçının sənədləri onsuz
  da qəbul edilmir ([[ADR-0088]] K3 cədvəli; Tamga-da bu, şüurlu fərqdir).

# Qərar

Seçilən variant **C (qarışıq)**:

- **K1 — Ələ keçirilmədə tarixə etibar edilmir.** Qurum qeydi ələ keçirilmə səbəbi ilə sərt ləğv ediləndə (`invalidates_from`
  yazılmış `REVOKED`) həmin qeydin verdiyi **bütün** sənədlər verilmə anına baxılmadan rədd edilir (C1 `NO`). `invalidates_from`
  yalnız qeyd məlumatı kimi qalır. Qanuni sənədlər qurumun yeni açarı ilə (yeni qurum qeydi) yenidən verilir; qurum bələdçisi və
  ləğv siyasəti ([[FW-POL-0001]]) bunu addım kimi yazır.
- **K2 — Digər hallarda verilmə anı qaydası olduğu kimi qalır.** Yumşaq ləğv, təqaüdə çıxma, qeydiyyat müddətinin bitməsi, növ
  səlahiyyətinin geri alınması və sertifikat müddətinin bitməsində daimi sənədlər qorunur. Qalan risk (köhnə açarı əlində
  saxlayanın geriyə tarixlənmiş sənəd verə bilməsi) qurum bələdçisində və etibar siyahısı sənədində açıq yazılır.
- **K3 — Çıxışda köhnə açarın məhv edilməsi.** Qurum şəbəkədən çıxarkən, qeydiyyat müddəti bitərkən və ya imza sertifikatını
  yeniləyərkən köhnə açarın məhv edildiyini bəyan edir; bəyan qeydiyyat əsaslandırmasına daxil olur. Köhnə açarın sonradan
  oğurlandığı məlum olarsa, yol K1-dir.
- **K4 — Müstəqil verilmə sübutu sonra.** İmzalayanın sonradan yarada bilməyəcəyi verilmə sübutu (məs. etibarlı zaman möhürü)
  K2-dəki qalan riski bağlayır. Böyük dəyişiklik olduğu və sənəd, yaxud sənəd xülasəsi şəbəkənin jurnallarına yazıla bilmədiyi
  üçün ayrı ADR ilə qiymətləndirilir.

**Dəyişəcək kod:** `@tamga-network/trust` (C1-də ələ keçirilmə yoxlaması `iat`-dan asılı olmur), etibar siyahısı naşiri (sərt
ləğvdə xəbərdarlıq mətni), testlər. Zəncir kontraktı və indeksləyici (eyni cavab, [[ADR-0073]] CE6 və [[ADR-0088]] SI4
ekvivalentliyi; VT3) bir layihə qərarı ilə donduruldu: zəncir tərəfi zəncir açılanda bu qaydaya uyğunlaşdırılır; o günə qədər
zəncir yoxlama qərarı vermir ([[ADR-0084]]). Dəyişəcək qaydalar: [[ADR-0073]] CE2 ("`iat` bu tarixə bərabər və ya sonradırsa"
hissəsi), [[ADR-0088]] SI3 ("`invalidates_from`-dan etibarən" hissəsi); [[SPEC-TRUST-0001]], [[SPEC-API-0001]] C1 izahı və qurum
bələdçisi.

# Əsaslandırma / alternativlər

| Vəziyyət | A — bugünkü qayda + yazılı risk | B — hər şey yoxlama anında | **C — qarışıq (qəbul)** |
|---|---|---|---|
| Oğurlandığı bildirilən açar | Geriyə tarixləmə ilə aşılır | Bağlanır | **Bağlanır** |
| Şəbəkədən çıxarılan qurumun köhnə açarı | Açıq | Bağlanır | Açıq (yazılı risk, K3) |
| Növ səlahiyyəti geri alınan qurum | Açıq | Bağlanır | Açıq (yazılı risk) |
| Müddəti bitmiş sertifikatın açarı | Açıq | Bağlanır | Açıq; oğurlanıbsa K1 |
| Qurum bağlananda diplomlar | Qorunur | **Düşür** | Qorunur |
| Oğurlanmadan əvvəl verilmiş qanuni sənədlər | Qorunur | Düşür | Yenidən verilməlidir |

- **A (rədd):** kodda dəyişiklik yoxdur, lakin qurum bələdçisinin ələ keçirilmə vədi doğru olmur; açar oğurlananda şəbəkənin
  əlində təsirli alət qalmır.
- **B (rədd):** Aİ-yə ən yaxın və ən təhlükəsiz variant, lakin [[ADR-0088]] K3-ün daimi sənəd əsaslandırmasını tərsinə çevirir:
  sertifikat hər yeniləndikdə və ya qurum bağlandıqda bütün diplomların yenidən verilməsi lazım gəlir; bunun üçün yeniləmə
  qaydası yoxdur.
- **C (qəbul):** ən ağır halı (oğurlanan açar) kodla bağlayır, daimi sənəd prinsipini qoruyur; qalan riski məsuliyyət daşıyan
  tərəfə (köhnə qurumun özü) və ya bildirilməmiş oğurluğa daraldır.

# Dəyişməzlər

| Kod | Qayda |
|---|---|
| VT1 | Ələ keçirilmə səbəbi ilə sərt ləğv edilmiş (`invalidates_from` yazılmış `REVOKED`) qurum qeydinin heç bir sənədi qəbul edilmir; sənədin verilmə anı nəticəni dəyişmir. |
| VT2 | Yumşaq ləğv, təqaüdə çıxma, qeydiyyat müddətinin bitməsi, növ səlahiyyətinin geri alınması və sertifikat müddətinin bitməsində verilmə anı qaydası qalır; bu halda verilmə anının imzalayanın bəyanı olduğu sənədlərdə yazılıb. |
| VT3 | Siyahı mənbəyi, zəncir kontraktı və zəncir etibar mənbəyi VT1-də eyni cavabı verir. |

# Status

**Accepted — 2026-12-04.** DECISIONS: D-TRUST-10. VT1–VT3 məcburidir. Bir təhlükəsizlik yoxlamasının (2026-12) tapıntısı əsasında
yazıldı; C variantı qəbul edildi. [[ADR-0073]] CE2 və [[ADR-0088]] SI3-ün ələ keçirilmə müddəası bu qərarla dəyişdi.

Tətbiq ardıcıllığı: əvvəlcə `@tamga-network/trust` və testlər, sonra naşir və sənədlər (qurum bələdçisi, [[FW-POL-0001]]). Zəncir
kontraktı və indeksləyici bir layihə qərarı ilə dondurulduğu üçün bu turda dəyişmir; VT3 zəncir açılanda tətbiq edilir.
