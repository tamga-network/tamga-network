---
document_id: ADR-0097
title: "Qeydiyyat sertifikatı: xidmət identifikatorunun Aİ adı (serviceIdentifier) və qeydiyyat qurumuna zəncirlə etibar"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-11-24
last_updated: 2026-11-24
summary: >
  İki kiçik dəyişiklik. (1) Qeydiyyat sertifikatındakı (WRPRC) xidmət identifikatoru sahəsi Tamga-nın adı `service_id` əvəzinə
  Aİ-nin adı ilə `serviceIdentifier` yazılır (Aİ TS5 qeydiyyat məlumat modeli `services[].serviceIdentifier`; Aİ istinad alətləri
  bu adı oxuyur). Mənbə qeyddəki sahə və daxili açıqlama siyasətinin `(rp_id, service_id)` cütü dəyişmir. (2) Cüzdan qeydiyyat
  sertifikatını imzalayan sertifikatı iki yolla qəbul edir: barmaq izi siyahıdakı qeydiyyat qurumu açarı (bugünkü yol) və ya
  x5c-də yarpaqdan siyahıdakı bir qeydiyyat qurumu CA sertifikatına yoxlanmış zəncir, yarpaq etibarlılıq müddəti daxilində (ETSI
  TS 119 602 Əlavə G). Eynisi qeydiyyat sertifikatı status siyahısının imzalayanı üçün. Qeydiyyat qurumunun imzalayan sertifikatı
  `keys/` altında elan edilir. Qəbul: 2026-11-24.
domain: Trust
related: ["[[ADR-0026]]", "[[ADR-0046]]", "[[ADR-0068]]", "[[ADR-0029]]", "[[ADR-0091]]", "[[SPEC-TRUST-0001]]", "[[SPEC-WALLET-0001]]"]
translation_of: ADR-0097
source_version: "1.0.0"
---

# Qısaca

Qeydiyyat sertifikatı Aİ-nin sahə adını istifadə etsin (`serviceIdentifier`) və cüzdan qeydiyyat qurumunun açarını yalnız
tək-tək sabitləyərək deyil, siyahıdakı qeydiyyat qurumu CA-sına gedən zəncirlə də tanısın. Bugünkü Tamga qeydiyyat qurumu üçün
heç nə dəyişmir.

# Kontekst

- ARF RPRC_17a: cüzdan qeydiyyat sertifikatında və giriş sertifikatında eyni yoxlayan tərəf identifikatoru və eyni xidmət
  identifikatoru olduğunu yoxlayır. ETSI TS 119 475-də xidmət identifikatoru üçün sahə adı yoxdur; Aİ TS5 qeydiyyat məlumat
  modeli `services[].serviceIdentifier` istifadə edir. OpenID öz-testində Aİ aləti bu adı oxudu, bizim `service_id`-ni tanımadı.
- Bu gün cüzdan qeydiyyat sertifikatının imzalayanını yalnız barmaq izi ilə tanıyır (LOTL `roles.registrar.signing_keys`). ETSI
  TS 119 602 Əlavə G-də siyahıdakı sertifikatlar qeydiyyat sertifikatının imzasını yoxlamağa xidmət edir; bir ölkənin qeydiyyat
  qurumu imzalayan sertifikatlarını bir CA-dan verə bilər. Yalnız sabitləmə hər imzalayan dəyişikliyində siyahını yenidən dərc
  etməyi tələb edir.

# Qərar

## K1 — Xidmət identifikatorunun adı `serviceIdentifier`

- Dərc aləti qeydiyyat sertifikatına xidmət identifikatorunu `serviceIdentifier` adı ilə yazır (dəyər: istifadənin
  `service_id`-si, yoxdursa `scope_id` — [[ADR-0046]] kimi). Köhnə `service_id` yük sahəsi yazılmır və cüzdan onu oxumur
  (inkişaf mərhələsi, [[ADR-0029]]).
- Dəyişməyən: mənbə qeyddəki `scopes[].service_id` sahəsi, daxili açıqlama siyasətinin `relying_parties[].service_id` elementi
  (uyğunlaşdırma artıq sertifikatın `serviceIdentifier`-inə aparılır) və zəncir proyeksiyası.
- Giriş sertifikatında xidmət identifikatorunun yeri Aİ-də müəyyən edilməyib (ETSI TS 119 411-8 yalnız OU-dan bəhs edir);
  RPRC_17a-nın giriş sertifikatı tərəfi Aİ-ni gözləyir.

## K2 — Qeydiyyat qurumuna etibar: sabit imzalayan və ya zəncir

- Cüzdan (`wallet-core` `registrarSigned`) qeydiyyat sertifikatının (JWT və yaxın məsafə CWT formatı) və qeydiyyat sertifikatı
  status siyahısının imzalayanını bu iki yoldan biri ilə qəbul edir:
  1. **Sabit:** yarpağın SHA-256 barmaq izi LOTL-də ölkənin `roles.registrar.signing_keys`-indədir və `ACTIVE`-dir. Bu yol
     bugünkü davranışı qoruyur: sertifikatın müddətinə baxılmır, etibar siyahıdakı qeydlə (əlavə etmə / çıxarma) idarə olunur.
     Yalnız siyahıdakı bir CA sertifikatı birbaşa imzalayan kimi qəbul edilmir (`digitalSignature` daşımırsa).
  2. **Zəncir:** x5c-də (ən çox 4 sertifikat) yarpaqdan siyahıdakı (eyni `signing_keys`) bir sertifikata qədər hər imza
     yoxlanılır və adlar zəncirlənir; yarpaq CA deyil və açar istifadəsi varsa `digitalSignature` daşıyır; yarpağın üstündəki
     hər sertifikat (siyahıdakı CA daxil olmaqla) `cA=TRUE` və açar istifadəsində `keyCertSign` daşıyır (açar istifadəsi
     məcburidir), `pathLen`-ə uyğundur; tanınmayan kritik genişlənmə və ya təkrarlanan genişlənmə varsa zəncir rədd edilir;
     lövbərdən başqa hər sertifikat etibarlılıq müddəti daxilindədir. Beləliklə CA olmayan bir imzalayan açarı — müddəti bitmiş
     bir imzalayan və ya sabit imzalayanın özü — yeni imzalayan törədə bilməz.
- Lövbər yalnız qeydiyyat qurumu açarlarıdır; milli siyahının `root_cas`-ı və ya başqa bir lövbər qeydiyyat sertifikatı üçün
  sayılmır.
- Siyahıya yeni sahə əlavə edilmir: siyahıdakı barmaq izi imzalayanın özü də ola bilər, imzalayanı verən qeydiyyat qurumu CA-sı
  da.

## K3 — Elan

- Dərc aləti LOTL-dəki qeydiyyat qurumu imzalayan sertifikatlarını `keys/<ad>.cert.pem` kimi elan edir (barmaq izləri onsuz da
  LOTL-dədir).

# Əsaslandırma / alternativlər

- Ad: Aİ-nin öz adı seçildi. `service_id`-ni saxlayıb Aİ alətlərinə uyğunlaşdırma yazmaq fərqliliyi davam etdirərdi.
- Etibar: yalnız zəncir (sabitləməni ləğv etmək) bugünkü qeydiyyat qurumunu pozardı; yalnız sabitləmə Aİ modelindən fərqlənir.
  İkisi birlikdə, toplana bilən formada.

# Dəyişməzlər

| Kod | Qayda |
|---|---|
| RG1 | Qeydiyyat sertifikatı və status siyahısı imzalayanı yalnız LOTL-dəki ölkənin aktiv qeydiyyat qurumu açarlarına bağlanır (sabit və ya zəncir); başqa lövbər sayılmır. |
| RG2 | Zəncir yolunda yarpağın üstündəki hər sertifikat CA-dır (`cA=TRUE`, `keyCertSign`, `pathLen`); lövbərdən başqa hər sertifikat müddəti daxilindədir; zəncir ən çox 4 sertifikatdır. |
| RG4 | Siyahıya qeydiyyat qurumu CA-sı kimi yalnız qeydiyyat qurumu imzalayanlarına ayrılmış bir CA daxil olur (başqa sertifikat verən CA daxil olmur). |
| RG3 | Qeydiyyat sertifikatındakı xidmət identifikatoru `serviceIdentifier` adı ilə daşınır. |

# Nəticələr

- Qalan risk (şüurlu): sabit bir açar siyahıdan çıxarılaraq dərhal geri alınır; zəncirlə tanınan bir imzalayan isə CA siyahıdan
  çıxarılana və ya müddəti bitənə qədər etibarlıdır. Qeydiyyat qurumu CA-sı istifadə edən ölkə imzalayan sertifikatlarını
  qısaömürlü verir; qeydiyyat sertifikatlarının özü onsuz da status siyahısı ilə ləğv edilə bilər ([[ADR-0068]]).
- `@tamga-network/wallet-core` və dərc aləti dəyişir (CHANGELOG, növbəti npm versiyası). Sandbox və real şəbəkədəki qeydiyyat
  sertifikatları növbəti dərcdə yeni adla yenidən yaradılır.

# Status

**Accepted — 2026-11-24** (layihə rəhbərliyinin təsdiqi; hərfi sitat xüsusi təsdiq qeydindədir). DECISIONS: D-REG-7. RG1–RG4
məcburidir. Tətbiq eyni gün (təhlükəsizlik araşdırmasından sonra CA və müddət yoxlamaları ilə): `wallet-core` `registrarSigned`,
`certValidity`, `certUsage`; `verifyWrprc`, `verifyWrprcCwt`, status siyahısı imzalayanı; dərc aləti `serviceIdentifier` və
`keys/` elanı; testlər.
