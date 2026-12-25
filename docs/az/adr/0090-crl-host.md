---
document_id: ADR-0090
title: "CRL üçün ayrı domen: crl.tamga.network, http və https"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-11-18
last_updated: 2026-11-18
summary: >
  Giriş sertifikatı ləğv siyahıları (CRL, [[ADR-0087]]) etibar siyahısı domeninin altından çıxır, ayrı bir domenə köçürülür:
  real şəbəkə `crl.tamga.network`, sandbox `crl.sandbox.tamga.network`. Bu domen eyni DER faylını həm `http`, həm `https`
  üzərindən, yönləndirmə etmədən təqdim edir; sertifikatlardakı CRL Distribution Points genişlənməsi iki ünvan daşıyır: əvvəl
  `http://`, sonra `https://`. Əsaslandırma: ETSI EN 319 412-2 V2.5.1 GEN-4.3.11-4 paylama nöqtələrindən ən azı birinin `http`
  (və ya `ldap`) olmasını tələb edir və RFC 5280 §8 paylama nöqtəsində `https`-i tövsiyə etmir; Aİ istinad Android cüzdanı isə
  yalnız `http` göstərən sertifikatda CRL-i yükləmir. Etibar siyahısı domeni hər sorğunu `https`-ə yönləndirdiyi üçün iki sxem
  yalnız ayrı bir domendə birlikdə təqdim edilə bilər. ADR-0087 K3-ün ünvan qaydasını əvəz edir; CRL profili, təzəlik və ləğv
  tətikləri dəyişmir. Qəbul: 2026-11-18.
domain: Trust
related: ["[[ADR-0058]]", "[[ADR-0068]]", "[[ADR-0087]]", "[[SPEC-TRUST-0001]]"]
translation_of: ADR-0090
source_version: "1.0.0"
---

# Qısaca

Yoxlayan tərəflərin giriş sertifikatlarının ləğv siyahısı (CRL) öz domeninə köçürülür: `crl.tamga.network`. Siyahı orada həm
şifrəsiz (`http`), həm şifrəli (`https`) bağlantıdan, eyni fayl kimi təqdim edilir və sertifikatlar hər iki ünvanı göstərir. Aİ
standartı birinci ünvanı, Aİ istinad cüzdanı ikincisini tələb edir; ikisini birlikdə təqdim etməyin yeganə təmiz yolu ayrı bir
domendir.

# Kontekst

- [[ADR-0087]] K3 CRL-i yeni domen açmadan etibar siyahısı domeninin altına qoydu (`https://trust.tamga.network/crl/<orqan>.crl`)
  və sertifikatlara yalnız bu `https` ünvanını yazdı. Sandbox-da bu formada işləyir; real şəbəkədə giriş sertifikatı orqanı hələ
  qurulmayıb (açar mərasimi ilə birlikdə).
- **ETSI EN 319 412-2 V2.5.1 (2026-08) GEN-4.3.11-3/-4:** paylama nöqtəsi ən azı bir hamıya açıq CRL-i göstərməli və bu
  ünvanlardan ən azı biri `http` (RFC 9110) və ya `ldap` (RFC 4516) olmalıdır. TS 119 411-8 sertifikat profilini EN 319 411-1
  vasitəsilə bu sənədə bağlayır; hüquqi şəxs profili (EN 319 412-3) bu bəndi dəyişmir. Yalnız `https` göstərən bugünkü sertifikat
  bu bəndə uyğun deyil.
- **RFC 5280 §8:** paylama nöqtəsində `https` tövsiyə edilmir (dövri asılılıq); istifadə edilərsə serverin TLS sertifikatı həmin
  CRL-ə ehtiyac olmadan yoxlana bilməlidir. CRL imzalı olduğu üçün şifrəsiz daşıma bütövlüyü pozmur.
- **Aİ istinad cüzdanı:** Android tətbiqi şifrəsiz trafiki bağlayır və buraxılış bələdçisi yalnız `http` ünvanı verən
  sertifikatın CRL yoxlamasının həmişə uğursuz olacağını deyir; platformanın CRL yükləyicisi paylama nöqtəsindəki ünvanları
  sıra ilə sınayır. iOS-da da tətbiqin ötürmə təhlükəsizliyi `http` yükləməsinin qarşısını ala bilər.
- Etibar siyahısı domeninin server bloku hər `http` sorğusunu `https`-ə yönləndirir (HSTS ilə birlikdə); bu domendə eyni faylı
  iki sxemdən yönləndirməsiz təqdim etmək bütün etibar siyahısı domeninin qaydasını yumşaltmaq demək olardı.
- **Layihə rəhbərliyinin istiqaməti:** lazımdırsa yeni alt domen açmaqdan çəkinilmir; daha düzgün yanaşma seçilir.

# Qərar

## K1 — Ünvan

| Şəbəkə | Domen | Fayllar |
|---|---|---|
| Real şəbəkə | `crl.tamga.network` | `/access-ca-1.crl`, `/root-ca.crl` |
| Sandbox | `crl.sandbox.tamga.network` | `/access-ca-1.crl`, `/root-ca.crl` |

Yol domenin kökündə `/<orqan>.crl`-dir (kiçik hərf, rəqəm, defis). Orqan adları [[ADR-0087]] K2-dəki kimidir.

## K2 — İki sxem, yönləndirmə yoxdur

- Domen eyni DER faylını `http` və `https` üzərindən təqdim edir; `http` sorğusu `https`-ə yönləndirilmir, bu domendə HSTS yoxdur.
- Cavab tipi `application/pkix-crl`, hamıya açıq, CORS açıq; domendə CRL-dən başqa heç nə dərc edilmir (kök və naməlum yol
  404).
- `https` tərəfinin TLS sertifikatı Web PKI-dan gəlir; Tamga-nın giriş sertifikatı orqanından və ya kökündən gəlmir.
- Sorğu jurnalı aparılmır (ləğv siyahısının yüklənməsi kimin hansı yoxlayan tərəfi yoxladığını göstərə bilər).

## K3 — Sertifikatdakı paylama nöqtəsi

Hər giriş sertifikatı və giriş sertifikatı orqanının sertifikatı tək paylama nöqtəli, kritik olmayan CRL Distribution Points
genişlənməsi daşıyır; `fullName` daxilində iki ünvan, bu sıra ilə: `http://crl.<şəbəkə>/<orqan>.crl`,
`https://crl.<şəbəkə>/<orqan>.crl`. `cRLIssuer` və `reasons` yoxdur ([[ADR-0087]] K3-ün qalan hissəsi qüvvədədir).

## K4 — Keçid

- Real şəbəkədə giriş sertifikatı verilmədiyi üçün real şəbəkədə keçid yoxdur; ilk sertifikat bu qayda ilə verilir.
- Sandbox-da paylama nöqtəsi daşıyan sertifikat yalnız giriş sertifikatı orqanınınkıdır; eyni açarla, yeni paylama nöqtəsi ilə
  yenidən verilir (sandbox giriş sertifikatları [[ADR-0087]]-dən əvvəl verilib, paylama nöqtəsi daşımır; bundan sonra verilənlər
  bu qayda ilə). Köhnə `trust.sandbox.tamga.network/crl/` yolu ləğv edilir (inkişaf mərhələsi: geriyə uyğunluq yoxdur).
- Parametr reyestrindəki `roles.access_ca.crl.issuers[].uri` CRL-in `http` ünvanıdır (`http://crl.<şəbəkə>/<orqan>.crl`);
  `https` qarşılığı eyni domen və yoldan törədilir, beləliklə iki ad həmişə eyni faylı göstərir. Dərc edənin parametr yoxlaması
  sxemin `http`, domenin etibar siyahısı domeninə uyğun gələn CRL domeni və yolun domenin kökündə `/<ad>.crl` olduğunu yoxlayır.

# Nəzərdən keçirilən seçimlər

| Seçim | Niyə seçilmədi |
|---|---|
| Etibar siyahısı domeni altında, yalnız `https` (ADR-0087 K3) | EN 319 412-2 GEN-4.3.11-4-ə uyğun deyil; RFC 5280 §8 tövsiyə etmir. |
| Etibar siyahısı domeni altında, `http` üçün yönləndirmə istisnası | Etibar siyahısı domeninin HSTS və yönləndirmə qaydasını yumşaldır; HSTS-li domendə `http` brauzerlərdə onsuz da yüksəldilir. |
| Yalnız `http` | Aİ istinad Android cüzdanı yalnız `http` göstərən sertifikatda CRL-i yükləmir. |
| OCSP | [[ADR-0087]]-də nəzərdən keçirildi: CRL seçildi; OCSP sonrakı bir qərardır. |

# Dəyişməzlər

| Kod | Qayda |
|---|---|
| CH1 | Giriş sertifikatı və orqan sertifikatındakı paylama nöqtəsi iki ünvan daşıyır: əvvəl `http://crl.<şəbəkə>/<orqan>.crl`, sonra eyni yolun `https://` ünvanı. |
| CH2 | CRL domeni iki sxemdə eyni faylı yönləndirməsiz təqdim edir və CRL-dən başqa məzmun dərc etmir; `https` sertifikatı Tamga PKI-ından gəlmir. |

# Nəticələr

- Yeni DNS qeydləri: `crl.tamga.network`, `crl.sandbox.tamga.network` (eyni server).
- Siyahı dərc edənin parametr yoxlaması, PKI alətləri (`--crl-uri` iki ünvan), operator deposundakı server parametri və
  [[SPEC-TRUST-0001]] §2 bu qərara görə yenilənir; [[ADR-0087]] K3-ə bu qərara istinad əlavə edilir.
- Tamga cüzdan nüvəsi və yoxlayan tərəf üçün dəyişiklik yoxdur: etibarı imzalı siyahıdan alırlar, CRL yükləmirlər ([[ADR-0087]]
  AR5).

# Status

**Accepted — 2026-11-18.** DECISIONS: D-REG-6.
