---
document_id: ADR-0091
title: "Aİ uyğunluq xəritələməsi 2026-11: qaydalar kitabı bağlantısı, uzunömürlü açarla şifrələmə, PID sahələri, əməliyyat məlumatı"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-11-18
last_updated: 2026-12-09
summary: >
  Aİ texniki spesifikasiyaları (TS3, TS7, TS8, TS10, TS11), ARF 3.0.0 §4.4.3 və ECCG Agreed Cryptographic Mechanisms v2 ilə
  bənd-bənd xəritələmənin qərar tələb edən dörd nəticəsi. K1: sxem kataloqu qeydi insan tərəfindən oxunan qaydalar kitabına Aİ
  TS11 adı ilə (`rulebookURI`) bağlanır; növ metadata-sı və xülasələri dəyişmir. K2: eyni açarın təkrar-təkrar istifadə edildiyi
  iki AES-GCM yerində hər şifrələmə birdəfəlik açarla aparılır (cüzdan anbarı `tws2`, şəxsiyyət xidmətinin ZK yeniləmə tokeni
  `A256KW`). K3: şəxsiyyət sənədi Aİ PID-in `place_of_birth` (yalnız mənbə sənəd daşıyırsa) və `issuing_authority` sahələrini
  daşıyır. K4: OpenID4VP 1.0 əməliyyat məlumatı (`transaction_data`) mexanizmi paketlərə daxil olur; şəbəkə əməliyyat növü
  müəyyən etmir, cüzdanın tanıdığı növ siyahısı boş başlayır və əməliyyat məlumatı daşıyan sorğu rədd edilir. Qəbul: 2026-11-18.
domain: Protocol
related: ["[[ADR-0010]]", "[[ADR-0011]]", "[[ADR-0029]]", "[[ADR-0044]]", "[[ADR-0045]]", "[[ADR-0089]]", "[[SPEC-PROTO-0002]]", "[[SPEC-SCHEMA-0001]]", "[[SPEC-WALLET-0001]]", "[[FW-RB-0003]]"]
translation_of: ADR-0091
source_version: "1.0.0"
---

# Qısaca

Aİ-nin texniki spesifikasiyalarını və alqoritm siyahısını bənd-bənd kodla müqayisə etdik. Kodla düzələn çatışmazlıqlar (silmə
tələbində istənilən sahələrin jurnala yazılması, vasitəçi yoxlayan tərəfin jurnalda və şikayət faylında görünməsi, e-poçt
mövzuları) qərar tələb etmədi. Dörd nəticə bağlanmış qərarlara toxunduğu və ya yeni qayda gətirdiyi üçün bu qeyddə toplandı.

# Kontekst

- **Aİ TS11** (kataloq) hər sənəd növü üçün insan tərəfindən oxunan qaydalar kitabının ünvanını `rulebookURI` adı ilə tələb
  edir; ARF R27 eyni bağı tələb edir. Tamga kataloqunda bu bağ yox idi.
- **ECCG ACM v2** (aprel 2025, qüvvədə olan versiya) §3.5 Note 23/25: AES-GCM-də 96 bitlik IV, 128 bitlik etiket və NIST SP
  800-38D §8.2.1 deterministik IV quruluşu. Tamga-da iki yerdə eyni açarla təkrar-təkrar və təsadüfi IV ilə şifrələnirdi: cüzdan
  anbarı (`tws1`) və şəxsiyyət xidmətinin ZK yeniləmə tokeni (JWE `dir` + A256GCM, [[ADR-0044]]). Qurumlara gedən şifrəli
  cavablar, TS10 köçürmə faylı və yaxın məsafə sessiyası hər dəfə yeni açar və ya sayğac istifadə edir; problem yalnız bu iki
  yerdədir.
- **CIR 2026/1731** PID qaydası `place_of_birth` sahəsini (`country`, `region`, `locality`; ən azı biri) və `issuing_authority`
  üst məlumatını məcburi edir. Tamga şəxsiyyət sənədi PID deyil ([[ADR-0011]]) və [[ADR-0045]] bu iki sahəni nəzərdən
  keçirməmişdi; dövlət PID provayderinə ötürmədə sahə çoxluğu fərqi açıq qalırdı.
- **OpenID4VP 1.0 §5.1, §8.4, Əlavə B.3.3**: yoxlayan tərəf sorğuya əməliyyat məlumatı qoya bilər; dəstəkləməyən cüzdan sorğunu
  rədd etməyə borcludur. Tamga cüzdan nüvəsi sahəni səssizcə nəzərə almırdı. ARF R36 ödəniş təsdiqi və kvalifikasiyalı imza
  üçün bu mexanizmi tələb edir.
- Layihə rəhbərliyi 2026-11-18-də dörd bəndin istiqamətini seçdi: alt açar törətmək, iki PID sahəsini əlavə etmək, əməliyyat
  məlumatını indi paketə qoymaq, qaydalar kitabı bağlantısını Aİ adı ilə əlavə etmək.

# Qərar

## K1 — Kataloq qeydində `rulebookURI`

- `catalogue.json` qeydi `rulebookURI` daşıyır: Tamga ARF saytındakı qaydalar kitabının ünvanı (`https://arf.tamga.network/...`).
  Öz qaydalar kitabı olmayan növ əsas Tamga Rulebook-a bağlanır; uyğunlaşdırması olmayan növ kataloqun yaradılmasını dayandırır.
- Sahə adı Aİ TS11-dən götürülür (yeni ad deyil). Yalnız kataloq qeydindədir: növ metadata-sına və imzalı siyahıya
  (`lotl.schemas[]`) daxil olmur; `content_hash` dəyərləri dəyişmir.

## K2 — Uzunömürlü açarla AES-GCM: hər şifrələmə birdəfəlik açarla

- **Cüzdan anbarı (`tws2`):** hər yazmada 32 baytlıq təsadüfi duzla əsas açardan HKDF-SHA-256 ilə həmin yazmaya məxsus alt açar
  törədilir; alt açar bir dəfə istifadə edildiyi üçün IV sabitdir (12 sıfır bayt). Format `tws2.` + base64url(duz ‖ şifrəli
  mətn ‖ etiket). Köhnə `tws1.` qeydləri yalnız oxunur (telefonlardakı mövcud məlumat); növbəti yazmada `tws2`-yə keçir.
- **ZK yeniləmə tokeni:** JWE `A256KW` + A256GCM; hər token öz təsadüfi məzmun açarı ilə şifrələnir və həmin açar şəxsiyyət
  xidmətinin açarından HKDF ilə ayrıca törədilən bükmə açarı ilə bükülür (AES-KW, ACM §3.6). Token başına IV yenə təsadüfidir;
  açar birdəfəlik olduğu üçün IV təkrarı eyni açar altında yaranmır. Bu qərardan əvvəl verilmiş `dir` tokenləri yalnız açılır;
  token hər istifadədə yeniləndiyi üçün bu oxuma yolu ən geci köhnə tokenlərin ömrü bitəndə (2028-11-18) ləğv edilir. Anbarda
  duz yazmadan əvvəl uzunluq və sıfır yoxlamasından keçir (sabit IV-nin təhlükəsizliyi duzun təkliyindən asılıdır).
- İstifadə edilən bütün tikinti blokları (HKDF-SHA-256, AES-256-GCM, AES-KW) ACM v2-də "recommended"dir.

## K3 — Şəxsiyyət sənədində `place_of_birth` və `issuing_authority`

- `place_of_birth`: Aİ PID quruluşu `{country?, region?, locality?}` (ən azı biri; mətn ≤ 150 simvol, ölkə ISO 3166-1 alpha-2).
  Yalnız mənbə sənəd doğum yerini daşıyırsa yazılır: şəxsiyyətin yoxlanılması provayderinin və ya çipin (ICAO 9303 DG11 `5F11`)
  verdiyi sərbəst mətn `locality` kimi; idarəetmə və format simvolları (istiqamət idarəsi, sıfır en) təmizlənir, kəsmə kod
  nöqtəsi ilə aparılır. Çipdə bu sahə oxuna bilmirsə yalnız sahə buraxılır. Mənbədə yoxdursa sahə yazılmır və sənəd yenə verilir
  (Türkiyə şəxsiyyət vəsiqəsində çox vaxt yoxdur).
- `issuing_authority`: sənədi verən müvəqqəti operatorun adı, `Tamga Network (provisional)`. Hər buraxılışda və hər nüsxə
  yeniləməsində yazılır; sahədən əvvəl verilmiş nüsxələr yenilənəndə alır.
- Hər ikisi seçici açıqlanandır; mdoc nüsxəsində eyni adla daşınır ([[ADR-0089]]). ZK nüsxəsinin minimal elementlərinə,
  uyğunlaşdırma açarlarına və qeydlərə daxil olmur.
- Sxem inkişaf mərhələsi qaydası ilə yerində düzəldilir ([[ADR-0029]]); hər iki sahə sxemdə ixtiyaridir. Növ metadata-sı
  dəyişdiyi üçün `vct#integrity` xülasəsi dəyişir: köhnə nüsxələr yoxlayan tərəfin kataloq addımında yenilənənədək rədd edilir
  (nüsxələr qısaömürlüdür və yeniləmə bu addımdan istifadə etmir). Yayım sırası: sxem kataloqu → imzalı siyahı
  (`lotl.schemas[]`) → şəxsiyyət xidməti; sıra tərsdirsə cüzdan yeni nüsxəni kataloq addımında rədd edir. mdoc-da yer CBOR
  xəritəsidir; oxuyucular onu düz obyektə çevirir və iki nüsxəni açar sırasından asılı olmayaraq müqayisə edir.

## K4 — Əməliyyat məlumatı (`transaction_data`)

- **Cüzdan nüvəsi:** hər element base64url JSON obyekti kimi yoxlanılır: `type` və boş olmayan `credential_ids` məcburidir; hər
  identifikator sorğudakı bir `dc+sd-jwt` sorğusuna aid olmalıdır və həmin sorğu kriptoqrafik sahib bağını söndürə bilməz;
  `transaction_data_hashes_alg` verilibsə `sha-256` ehtiva etməlidir. Tanınmayan tək bir növ belə sorğunu rədd edir
  (`invalid_transaction_data`). Tanınan növlər çağıranın verdiyi siyahıdır və **defolt olaraq boşdur**.
- Şəxsə göstərilməmiş əməliyyat məlumatı imzalanmır: təqdimat yalnız çağıran şəxsə göstərdiyi elementlərlə təsdiqi qeyd edərsə
  (`confirmTransactionData`) və bu elementlər sorğudakı elementlərlə eynidirsə yaradılır. Hər element seçilmiş ilk uyğun SD-JWT VC
  təqdimatına bağlanır (OpenID4VP §5.1: bir neçə `credential_ids` varsa yalnız biri istifadə edilir); bağlana bilməyən element
  varsa təqdimat aparılmır. Ölçü hədləri: ən çox 10 element, element başına 8 KB, təkrarlanan element rədd edilir. Bir növ
  əlavə edilərkən növün qayda sənədi "ekranda göstərilməyən sahə varsa rədd et" qaydasını daşıyır.
- **KB-JWT:** `transaction_data_hashes` = sorğuda gələn sətirlərin (base64url açılmadan) SHA-256 xülasələri; sorğu
  `transaction_data_hashes_alg` veribsə KB-JWT `transaction_data_hashes_alg: "sha-256"` daşıyır (yoxlayan tərəf bu halda sahəni
  məcburi edir).
- **Yoxlayan tərəf:** sorğu qurucusu `transaction_data` qoya bilər; yoxlamada eyni sətirlər verilir, xülasələr əskiksiz və
  artıqsız uyğun gəlməlidir. Gözlənilməyən xülasə də rədd edilir; əməliyyat məlumatı gözlənilib KB-JWT yoxdursa təqdimat rədd
  edilir. Tamga profilində mdoc təqdimatına əməliyyat məlumatı bağlanmır (OpenID4VP mdoc üçün ayrı bir yol müəyyən edir; Tamga
  ondan istifadə etmir). Cavab səviyyəsində "hər element ən azı bir təqdimata bağlandı" yoxlaması və DC API yolunda növ siyahısı
  ilk növ əlavə edilərkən yazılır.
- Şəbəkə əməliyyat növü müəyyən etmir. Bir növ (məs. Aİ-nin ödəniş və ya kvalifikasiyalı imza növləri) ayrıca qərarla və layihə
  rəhbərliyinin ad təsdiqi ilə əlavə edilir.

# Nəzərdən keçirilən seçimlər

| Seçim | Niyə seçilmədi |
|---|---|
| Qaydalar kitabı bağlantısını növ metadata-sına qoymaq | Bütün `content_hash` dəyərləri dəyişərdi; TS11 sahəni kataloq qeydində müəyyən edir. |
| Təsadüfi IV-ni olduğu kimi saxlamaq | Praktikada təhlükəsizdir, lakin ACM v2 Note 23/25-ə hərfi uyğun deyil. |
| Anbar üçün sayğaclı IV | Sayğacın hər yazmada daimi saxlanması lazım olardı; ehtiyat nüsxədən qayıdışda təkrar riski. |
| `place_of_birth`-i məcburi etmək | Mənbə sənəddə yoxdursa şəxsiyyət sənədi heç verilə bilməzdi. |
| Əməliyyat məlumatını e-imza işi ilə birlikdə etmək | Layihə rəhbərliyi indi paketə qoymağı seçdi; bundan əlavə bugünkü "səssizcə nəzərə almama" davranışı OpenID4VP-yə zidd idi. |

# Dəyişməzlər

| Kod | Qayda |
|---|---|
| EA1 | Kataloqdakı hər növün `rulebookURI`-si var; sahə növ metadata-sına daxil olmur. |
| EA2 | Eyni uzunömürlü açarla AES-GCM şifrələməsi aparılmır: hər şifrələmə birdəfəlik (törədilmiş və ya bükülmüş) açarla aparılır. |
| EA3 | `place_of_birth` yalnız mənbə sənəddən gəlir, təxmin edilmir; `issuing_authority` hər şəxsiyyət sənədi nüsxəsində olur. |
| EA4 | Əməliyyat məlumatı daşıyan sorğuda cüzdan tanımadığı növü rədd edir; şəxsə göstərilməmiş əməliyyat məlumatı imzalanmır; şəbəkə əməliyyat növü müəyyən etmir. |

# Nəticələr

- Paketlər (`schemas`, `sd-jwt`, `verifier`, `wallet-core`) və şəxsiyyət xidməti yenilənir. Tamga Wallet yeni davranışları
  növbəti paket versiyası ilə alır.
- [[SPEC-SCHEMA-0001]] kataloq sahəsi, [[SPEC-PROTO-0002]] əməliyyat məlumatı bölməsi, [[FW-RB-0003]] §4.6 xəritələmə cədvəli və
  [[ADR-0044]] token tərifi bu qərara istinad alır.
- Məxfilik mətnlərində şəxsiyyət sənədinin məlumat kateqoriyalarına "doğum yeri (sənəddə varsa)" əlavə edilir.

# Status

**Accepted — 2026-11-18.** DECISIONS: D-ID-18, D-PROTO-6.

**Qeyd (2026-12-09):** K2-dəki köhnə `tws1.` qeydlərinin oxunması cüzdan nüvəsindən çıxarıldı (inkişaf mərhələsi, geriyə
uyğunluq yoxdur — [[ADR-0029]]; layihə rəhbərliyi). Qərarın məzmunu dəyişmədi.
