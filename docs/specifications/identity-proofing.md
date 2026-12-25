---
document_id: SPEC-ID-0003
title: "Kimlik doğrulama"
status: Active
version: 1.0.0
created: 2026-09-24
last_updated: 2026-12-25
summary: >
  Belge verenin, belge vermeden önce uyguladığı kimlik doğrulama (identity proofing) yollarını
  tanımlar: her yolun ürettiği belge sahibi seviyesi (T1–T3), ETSI TS 119 461 karşısındaki durumu,
  hangi belge tipinin hangi seviyeyi gerektirdiği, sonucun nerede tutulacağı (belge verenin
  denetim kaydı; belgede asla) ve uzaktan kimlik doğrulama sağlayıcısı (referans
  adaptör) entegrasyonunun protokol düzeyi kuralları: oturum oluşturma, sonuç
  alma, webhook doğrulama, veri minimizasyonu, hata ve zaman aşımı davranışı.
  D-ID-2'nin uygulamasıdır. Seviye tablosu D-ASSUR-2 ile karara bağlandı (2026-09-26);
  ETSI TS 119 461 notu 2026-11-24'te düzeltildi (ADR-0083 eki).
---

# Kısaca


> **Not (2026-11-25, [[ADR-0098]]):** Tamga kimlik servisinin ticari uzaktan kimlik doğrulama sağlayıcısıyla çalışan yolu
> kaldırıldı. Gerçek ağda bugün kimlik belgesi, takma ad tohumu ve sürücü belgesi bilgisi verilmez; gerçek bir kimlik yolu
> (devletin PID'i, nitelikli e-imza sertifikasıyla kimlik ya da kimlik kartı çipi) ayrı bir kararla açılana kadar. Sandbox'ta kimlik
> adımı örnek kişiyle yapılır. §3'ün genel kuralları bir sağlayıcı kullanan her belge veren için geçerli kalır; §4–§5 tarihseldir.

Bu belge, bir kurumun belge vermeden önce kişinin gerçekten o kişi olduğunu nasıl doğruladığını ([[t:identity-proofing|kimlik doğrulama]])
anlatır. Okuru [[t:issuer|belge veren]] kurumlar ve ileride bir kimlik doğrulama sağlayıcısıyla bağlantı kuracak geliştiricilerdir.

**Ne zaman okunur**

- Önce [Belge verme](/concepts/issuance) kavram sayfasını ve [[GUIDE-0003]] rehberini okuyun.
- Belgenin cüzdana nasıl bağlandığı burada değil: [[SPEC-CRED-0002]].
- Tamga'nın kimlik belgesi servisi için doğrudan §9'a gidin (gerçek ağda bugün kimlik belgesi verilmez).

**Sade anlatım**

Her belge türü bir asgari güvence düzeyi ([[t:LoA]]) ister: öğrenci belgesi için e-posta ve SMS yeterlidir, diploma için daha güçlü bir
doğrulama gerekir (örneğin kimlik kartı + canlılık testi + yüz eşleştirmesi ya da kurumun kayıt masası). Kurum bu düzeyi
belgeyi vermeden önce sağlar; sağlayamıyorsa belge vermez.
Uzaktan doğrulama için bir sağlayıcı kullanan kurum yalnızca sonucun kısa özetini saklar; kimlik görüntüleri saklanmaz ve
düzey belgenin içine yazılmaz. Tamga'nın kimlik servisi bugün gerçek ağda kimlik belgesi vermez: devletin kimlik verisi (PID)
gibi gerçek bir kimlik yolu açılana kadar kimlik adımı yalnız sandbox'ta, örnek kişiyle denenir.

---

# Kapsam

Bu şartname **kurum tarafındaki** kimlik doğrulamayı kapsar: "bu teklifi alan kişi gerçekten
belgenin öznesi mi?" sorusunun belge vermeden önce nasıl cevaplandığı. Kapsam dışı: cüzdana bağlama
(`cnf`/[[t:KB-JWT]] — [[SPEC-CRED-0002]]), [[t:verifier|doğrulayıcı]] tarafında yüz eşleştirme ([[t:RP]] sorumluluğu), [[t:PID]]
verme (Tamga PID vermez, BT8).

İlke ([[PM-ASSUR-0001]]; [[t:eIDAS]] modeli): **[[t:holder|belge sahibinin]] seviyesi [[t:credential|belgeye]] yazılmaz**; belge tipi
bir asgari seviyeyi ön koşul olarak taşır; kurum, seviyeyi belge vermeden önce sağlar ve bağlama
yolunu **denetim kaydına** yazar ([[SPEC-PROTO-0001]]/PR7).

---

# 1. Seviyeler ve yollar

| Seviye | eIDAS LoA | ETSI TS 119 461 | Yol | Nerede |
|---|---|---|---|---|
| **T0** | — | — | Cihaz anahtarı + e-posta/telefon OTP; kimlik iddiası yok | Anonim / takma adlı senaryolar (beta'da kullanılmaz) |
| **T1** | Low | — | (a) e-postayla teklif + **farklı kanaldan** SMS `tx_code`; (b) OBS ekranında teklif (tek faktör); (c) banka mikro-transfer / GSM hat sahipliği | Belge veren / portal |
| **T2** | Substantial | — (aşağıdaki nota bakın) | (a) **Lisanslı uzaktan kimlik doğrulama** (kimlik belgesi OCR/NFC + canlılık + yüz eşleştirme) — bu belgede "IDV sağlayıcı"; (b) OBS + MFA ekranında teklif; (c) kurum **kayıt masası** (yüz yüze, personel onayı) | IDV sağlayıcı / portal / masa |
| **T3** | High | — | NES / Mobil İmza ile nonce imzalama (ilk aşamadan itibaren); devlet aşamasında PID | Yalnızca authorization code veya yüz yüze; **pre-authorized ile yasak** (ETSI TS 119 472-3 GEN-REQ-4.1) |

> **ETSI TS 119 461 notu (2026-11-24, [[ADR-0083]] eki).** ETSI TS 119 461 V2.1.1 yalnız iki kimlik doğrulama düzeyi tanımlar:
> Baseline ve Extended; "Substantial" ya da "High" adlı bir düzeyi yoktur. Uygulama Tüzüğü (AB) 2026/798 bu düzeylerle eIDAS
> güvence düzeyleri arasında denklik kurmaz; bu yüzden tablo T1–T3 için TS 119 461 düzeyi yazmaz. Kimlik servisinde TS 119 461
> uyum hedefi kimlik belgesi çipi yoludur (standardın tam otomatik, çip doğrulamalı kullanım durumu, TS 119 461 §9.2.3.4; [[ADR-0083]], açılışı
> hukuki görüşten sonra). Bugünkü belge fotoğrafı yolu standardın hiçbir kullanım durumuna oturmaz: **standart dışı yedek yoldur**
> (çipsiz belgeler ve NFC'si olmayan telefonlar için) ve bu yol için TS 119 461 düzeyi (Baseline / Extended) iddia edilmez.

**Tip ↔ asgari seviye** [[t:rulebook]]'larda: Education Rulebook — öğrenci belgesi T1, diploma T2
([[FW-RB-0002]] §4.4). Kurum, tipin seviyesini sağlayamıyorsa teklif **üretmez** (belge verme durur; tahmin/yükseltme yok).

---

# 2. Akış — kimlik doğrulama, belge verme zincirinde nerede

```
Portal/OBS oturumu (kişi)                        Issuer servisi
   │  "Diplomamı cüzdanıma al"                       │
   ├── tip = Diploma → gerekli seviye T2 ────────────▶│ mevcut seviye? (oturum tipi, önceki proofing kaydı ≤ 12 ay)
   │                                                  │
   │  ◀── yetersizse: IDV oturumu başlat (T2a)  ──────┤  POST /v3/session  → url
   │  IDV sağlayıcı sayfası: belge + selfie           │
   │  ──▶ tamamlandı (callback / webhook) ───────────▶│ decision → T seviyesi + kayıt
   │  ◀── offer (QR + tx_code)  ──────────────────────┤ PR7: audit {path:"idv:<provider>", level:"T2", session_ref}
   ▼                                                  ▼
Cüzdan OpenID4VCI (SPEC-PROTO-0001) — değişmez
```

Kimlik doğrulama **teklif üretiminden önce** biter; teklifin kendisi ve `tx_code` kuralları değişmez
(PR1, PR3). Sonuç 12 ay boyunca aynı kişi için yeniden kullanılabilir (süre öneridir, karar bekler); assurance decay
kuralları geçerlidir ([[PM-ASSUR-0001]] §Decay).

---

# 3. Uzaktan kimlik doğrulama sağlayıcısı — genel kurallar

| # | Kural |
|---|---|
| IP1 | Sağlayıcı sonucu **yalnızca** belge veren tarafında değerlendirilir; cüzdan ve doğrulayıcı sağlayıcıyla konuşmaz. |
| IP2 | Belge veren, sağlayıcı oturumunu **kendi öznesine** bağlar: `vendor_data` = belge verenin iç opak referansı (öğrenci kaydının rastgele token'ı); **kimlik numarası, ad, e-posta `vendor_data`'ya yazılmaz**. |
| IP3 | Beklenen kimlik (ad, soyad, doğum tarihi) sağlayıcıya **expected_details** olarak verilebilir; sağlayıcı eşleştirme yapar; belge veren sonucu ayrıca kaynak veriyle karşılaştırır (ad-soyad + doğum tarihi tam eşleşme; fark → İnceleme). |
| IP4 | Belge verenin sisteminde saklanan şey **sonuç özetidir**: `{provider, session_ref, level, decided_at, checks:[id_document, liveness, face_match], expires_at}`. Belge görüntüsü, portre, OCR ham verisi, video **saklanmaz** ([[FW-RB-0001]] RB-AP-23). |
| IP5 | Sağlayıcı tarafındaki saklama süresi sözleşmeyle asgariye çekilir; KVKK aydınlatma metni sağlayıcıyı **veri işleyen** olarak adlandırır. |
| IP6 | Webhook **MUST** imza + zaman damgası ile doğrulanmak; imzasız/eski (> 300 s) webhook reddedilir; `event_id` ile tekilleştirme. |
| IP7 | Webhook yalnızca **tetikleyicidir**; karar her zaman sağlayıcının **decision API**'sinden çekilerek teyit edilir (webhook gövdesine güvenilmez). |
| IP8 | "In Review" / "Declined" / "Expired" → teklif üretilmez; kişiye sağlayıcı sonucu değil, "kurum kayıt masasına başvurun" yolu gösterilir. Ret gerekçesi kişiye sağlayıcı dilinde aktarılmaz. |
| IP9 | Sağlayıcı kesintisinde diploma verilmesi **durur** (T1'e düşürülmez); öğrenci belgesi (T1) etkilenmez. |
| IP10 | Sağlayıcı ve iş akışı kimliği (`workflow_id`) kiracı yapılandırmasındadır; kod sağlayıcıya özel değil, **adaptör** arayüzü üzerinden çalışır (`IdvProvider` — §6). |
| IP11 | Log: olay türü + `session_ref` + seviye; kişi adı, belge numarası, skor **yazılmaz** (AP3 ruhu). |

---

# 4. Referans sağlayıcı — protokol eşlemesi

> **Tarihsel (2026-11-25, [[ADR-0098]]):** referans sağlayıcı bağdaştırıcısı kaldırıldı; bu bölüm bilgi için kalır.

Referans adaptör, bir uzaktan kimlik doğrulama sağlayıcısının barındırılan doğrulama akışını kullanır. Sağlayıcının adı, API
adresleri ve ayar adları işletmecinin yapılandırma belgesindedir; bu şartname yalnız sağlayıcıdan bağımsız kuralları tutar.
Sağlayıcı değişirse adaptör değişir, aşağıdaki kurallar değişmez.

| Adım | Sağlayıcıdan beklenen | Tamga kullanımı |
|---|---|---|
| Kimlik doğrulama | API anahtarı | Kiracı gizli değeri; işletmecinin ayar dosyasında, asla depoda |
| Oturum oluştur | İş akışı kimliği, opak müşteri verisi, dönüş adresi, dil, beklenen ad/soyad/doğum tarihi | Müşteri verisi = opak `subject_ref`; dönüş = `https://id.tamga.network/idv/return?r=<akış>`; dil `tr`; beklenen değerler ad/soyad/doğum tarihi (IP3); ek meta veri **boş** |
| Yanıt | Oturum kimliği ve barındırılan doğrulama adresi | Adrese yönlendir; oturum kimliği = `session_ref` |
| Sonuç | Karar ucu: genel durum, belge, canlılık ve yüz eşleştirme alt kontrolleri, okunan ad/soyad/doğum tarihi | Yalnızca durumlar + ad/soyad/doğum tarihi **eşleşme sonucu** (boolean) tutulur; görüntü ve video alanları **okunur ama saklanmaz** |
| Webhook | İmzalı olay bildirimi (HMAC-SHA256, zaman damgalı) | İmza + zaman damgası (±300 s) doğrulanır; olay kimliğiyle tekilleştirme; sonra karar ucundan teyit (IP7). Uç nokta hızlı 200 döner, işlem kuyruğa |
| İş akışı | Belge + canlılık + yüz eşleştirme (+ NFC isteğe bağlı) | Tamga iş akışı: **kimlik belgesi + pasif canlılık + yüz eşleştirme**; AML **kapalı** (amaç sınırlaması); telefon/e-posta **kapalı** (T1 zaten SMS ile) |
| Kanal | Barındırılan adres (yönlendirme) | Bugün (liste aşaması): **barındırılan adres** (kimlik servisi `id.tamga.network` üzerinden, masaüstü/mobil tarayıcı). Cüzdan içi SDK **kullanılmaz** (kimlik ispatı kurumun işidir, cüzdanın değil) |
| Deneme ortamı | Sağlayıcının deneme senaryoları | Demo: deneme senaryolarıyla; e2e testte sahte adaptör |


---

# 5. Sonuç → seviye eşlemesi

| Sağlayıcı `status` | Alt kontroller | Ad/soyad/doğum tarihi eşleşmesi | Tamga sonucu |
|---|---|---|---|
| `Approved` | `id_verifications[].status = Approved` ∧ `liveness_checks[].status = Approved` ∧ `face_matches[].status = Approved` | Tam eşleşme | **T2** (`path: "idv:<sağlayıcı>"`) |
| `Approved` | NFC `Approved` (çipli belge) | Tam | **T2** (not: `nfc: true`; T3 **değil** — T3 için imza gerekir) |
| `Approved` | herhangi biri `Approved` değil | — | **Yetersiz** → masa |
| `Approved` | hepsi Approved | Eşleşmiyor | **İnceleme** (personel kararı; otomatik T2 yok) |
| `In Review` | — | — | Bekle (≤ 24 s); sonra personel |
| `Declined`, `Expired`, `Kyc Expired`, `Abandoned` | — | — | Yetersiz; yeni oturum ≤ 3 deneme / 24 s |
| `Not Started`, `In Progress`, `Awaiting User`, `Resubmitted` | — | — | Devam ediyor |

Belge türü kısıtı: `expected_document_types = ["ID", "P"]` (TC kimlik kartı, pasaport);
`issuing_state` kurum ülkesiyle veya öğrencinin uyruğuyla uyumlu olmalı (uyruk kaynak veride yoksa
kısıt uygulanmaz).

---

# 6. Adaptör arayüzü (uygulama sözleşmesi)

```ts
interface IdvProvider {
  readonly id: string;               // sağlayıcı kimliği (ayarda)
  createSession(input: {
    subjectRef: string;                 // opak, kişi verisi değil
    expected: { givenName: string; familyName: string; birthDate: string };
    locale: "tr" | "en";
    returnUrl: string;
  }): Promise<{ sessionRef: string; url: string; expiresAt: number }>;
  fetchDecision(sessionRef: string): Promise<IdvDecision>;
  verifyWebhook(rawBody: Uint8Array, headers: Record<string, string>): { ok: boolean; eventId?: string; sessionRef?: string };
}
type IdvDecision =
  | { state: "PENDING" }
  | { state: "REVIEW" }
  | { state: "FAILED"; reason: "declined" | "expired" | "abandoned" | "mismatch" | "incomplete" }
  | { state: "PASSED"; level: "T2"; checks: { idDocument: true; liveness: true; faceMatch: true; nfc?: boolean }; decidedAt: number; expiresAt: number };
```

Saklanan kayıt (belge veren servis `data/<slug>/state.json › proofing[subjectRef]`):
`{ provider, sessionRef, level, checks, decidedAt, expiresAt }` — başka alan yok.

---

# 7. Hata ve sınır davranışı

| Durum | Davranış |
|---|---|
| Sağlayıcı 5xx / zaman aşımı | Diploma teklif üretilmez; kişiye "şu an kimlik doğrulama yapılamıyor" + masa seçeneği |
| Webhook imzası geçersiz | 400; olay kütüğü; işlem yok |
| Webhook gelmedi | Portal `return` sayfası decision API'yi sorgular (polling ≤ 10 dk, 15 s aralık) |
| Kişi 3 kez başarısız | 24 saat kilit; masa yolu |
| Sonuç 12 ayı geçti | Yeniden ispat (decay) |
| Kayıt masası yolu | Personel paneli: "kimliği gördüm" onayı → `path: "desk"`, `level: T2`, personel kimliği denetim kaydında |

---

# 8. Değişmezler

| # | Değişmez |
|---|---|
| **IDP1** | Belge sahibinin kimlik doğrulama seviyesi ve yolu belgeye yazılmaz; yalnızca belge verenin denetim kaydında tutulur. |
| **IDP2** | Tipin asgari seviyesi sağlanmadan teklif üretilmez; seviye tahminle yükseltilmez. |
| **IDP3** | IDV sağlayıcı entegrasyonu yalnızca **Tamga kimlik attestation servisindedir** (`id.tamga.network`, [[ADR-0011]]); kurumların belge verme servisleri, cüzdan ve doğrulayıcı sağlayıcıyla konuşmaz. Cüzdan, akışı başlatan cihazda belge çipini okuyup ham veriyi değiştirmeden kimlik servisine iletebilir ([[ADR-0083]]); çip verisini doğrulamaz ve kimlik doğrulama kararı vermez. |
| **IDP4** | Belge veren, IDV sonucundan yalnızca özet kaydı saklar; belge görüntüsü, portre, video, OCR ham verisi saklanmaz. |
| **IDP5** | Webhook imza ve zaman damgası doğrulanmadan işlenmez; karar her zaman decision API'den teyit edilir. |
| **IDP6** | `vendor_data`/`metadata` alanlarına kişisel veri yazılmaz; yalnızca opak referans. |
| **IDP7** | T3 hiçbir uzaktan IDV sonucuyla verilmez; T3 imza (NES/mobil imza) veya PID gerektirir ve pre-authorized akışla bağdaşmaz. |
| **IDP8** | Sağlayıcı kesintisi seviyeyi düşürmez; o seviyeyi gerektiren belge verme durur. |
| **IDP9** | Kimlik servisi IDV sonucundan kişi alanlarını yalnızca belge verme anına kadar tutar; belge verildikten sonra yalnızca opak `subject_ref`, belge numarası hash'i, süre ve status indeksleri kalır; görüntü, selfie, video, OCR ham verisi Tamga'da hiç saklanmaz (K4). |
| **IDP10** | Ulusal kimlik numarası (`personal_administrative_number`) yalnızca `urn:tamga:id:IdentityAttestation:1` tipinde ve selective disclosure ile taşınır; başka hiçbir tipe yazılmaz; kurum eşleştirmeden sonra saklamaz ve loglamaz. |
| **IDP11** | Kimlik attestation'ı verilmeden önce aydınlatma metni gösterilir ve açık rıza alınır; rıza verilmeyen oturumda IDV başlatılmaz (`access_denied`). |

---

# 9. Tamga kimlik belgesi servisi

> **Not (2026-11-25, [[ADR-0098]]):** gerçek ağda bu servis bugün kimlik belgesi, takma ad tohumu ve sürücü belgesi bilgisi
> vermez; bu türlerin isteği açık bir hatayla reddedilir (`ADR-0098/IDR2`). İletişim belgeleri ve mağaza inceleme kodu yolu (§9.2)
> etkilenmez. Daha önce verilmiş kimlik belgeleri süreleri dolana kadar geçerlidir; yenilenmez. Sandbox'ta servis örnek kişilerle
> çalışır.

Devlet PID sağlayıcısı atanana kadar uzaktan kimlik doğrulama **Tamga'nın kimlik servisinde** yapılır ve sonucu bir
belge olarak cüzdana verilir. Bu belge PID değil, Tamga'nın belge veren olarak (`category: IDENTITY`, `class: EAA`,
I2; belgede `category` claim'i yok — [[ADR-0022]]) verdiği nitelikli olmayan bir [[t:EAA]]'dır; `pid_providers[]` boş kalır (TL8).

| Öğe | Değer |
|---|---|
| `vct` | `urn:tamga:id:IdentityAttestation:1` (katalog: `id/IdentityAttestation/1.0.0`) |
| Claim'ler | `given_name`, `family_name`, `birthdate`, `nationalities` (dizi; her öğe ayrı açıklanır), `personal_administrative_number` (TCKN), `document_type`, `document_number_hash` (anahtarlı SHA-256 / HMAC; 1.0.1), `issuing_country`, `document_chip_verified`, `verification_method` (`remote-document-liveness-face` \| `remote-nfc-liveness-face` \| `in-person`), `age_over_18`, `age_over_15`, `age_over_21` ([[ADR-0064]], [[ADR-0092]]: ISO/IEC 18013-5 `age_over_NN`, kapalı küme), `place_of_birth` (koşullu: yalnız doğrulanan belge taşıyorsa), `issuing_authority` (`Tamga Network (provisional)`), `date_of_expiry` (idari bitiş) ([[ADR-0091]], [[ADR-0089]]; 2026-11-19) — tümü selective disclosure ile; portre yok; LoA claim'i yok (PR7) |
| Süre / status | `exp` kopyanın teknik geçerliliğidir (≤ 30 gün); idari bitiş `date_of_expiry` = kimlik kaydının bitişi (belge verme + ≤ 730 gün), her kopyada aynı ([[ADR-0089]]; 2026-11-19); Token Status List (`https://id.tamga.network/status/{listId}`); aynı belge yeniden doğrulanınca eskisi iptal (K6) |
| Akış | Cüzdan: PAR (WUA) → tarayıcı `/authorize` (**KVKK aydınlatma + açık rıza**) → sağlayıcı (bugün yalnız sandbox'ın sahte sağlayıcısı, örnek kişiyle) → `/idv/return` karar sorgulama (webhook yalnızca tetik, IDP5) → `code` → token (PKCE + WUA) → 10 kopya |
| Kurumda kullanım | Kurumun belge veren servisi belge verilirken kimlik belgesinin **gösterilmesini** ister (DCQL: TCKN, doğum tarihi, ad, soyad), T0 + A–E doğrular, kayıtla eşler (TCKN + doğum tarihi; ad normalize uyarı) — [[SPEC-PROTO-0001]] §11.2 |
| Seviye | Uzaktan belge + canlılık + yüz = **T2** (ETSI TS 119 461'e göre standart dışı yedek yol; TS 119 461 düzeyi iddia edilmez — §1 notu); NFC çip = `document_chip_verified: true` yalnız pasif doğrulama, kopya denetimi (AA ya da CA) ve çipteki fotoğrafla canlı yüz eşleşmesi birlikte başarılıysa ([[ADR-0083]]/CV2; TS 119 461 uyum hedefi bu yoldur, TS 119 461 §9.2.3.4; hukuken T3 = NES/Mobil İmza, IDP7) |
| Veri sorumlusu | Tamga Network (K4): saklama kayıt + hash; silme talebi = §9.1 (kayıt silinir, kopyalar iptal, sağlayıcıda oturumun silinmesi istenir); sağlayıcı sözleşmesinde ≤ 30 gün görüntü saklama hedefi. **Zaman temelli imha (2026-10-28):** süresi dolan ya da iptal edilen kayıt en geç 30 gün sonra sağlayıcı oturumuyla, olay günlüğü satırları 365 gün sonra kendiliğinden silinir (`TAMGA_ID_RECORD_RETENTION_DAYS`, `TAMGA_ID_EVENT_LOG_DAYS`; süreler politika seçimi, hukuki teyit bekliyor) |
| Webhook | Tek hedef `https://id.tamga.network/idv/webhook`, olay `status.updated`; kurum başına webhook yoktur |
| Yaş | Asgari yaş yok (2026-10-08, [[ADR-0043]]); şart geçerli bir kimlik belgesiyle kimlik doğrulamasıdır. Veli onayı akışı ve sağlayıcının küçükler için sınırı açık konudur |

Uygulama: `apps/id` (operatör deposu) (ayar, sağlayıcı adaptörü, kayıt, uygulama), `IdvProvider` arayüzü §6 ile aynı (referans sağlayıcı adaptörü ve `FakeIdvProvider`).

> **`issuing_country` (2026-10-11, proje yönetimi kararı).** Alanın anlamı AB PID'deki anlamdır: belgeyi veren kimlik
> sağlayıcısının ülkesi (Uygulama Tüzüğü (AB) 2026/1731). Bugün belgeyi Tamga'nın kimlik servisi, taranan bir kimlik belgesine
> dayanarak kendisi verdiği için değer **taranan kimlik belgesini veren ülkeyi** yansıtır. Bir devletin PID sağlayıcısı PID verdiğinde
> alan AB anlamını taşır ve belgeler alanı AB'nin tanımıyla anlatır. Kod ve şema bugün değişmez.

## 9.1 Kişinin silme isteği — `POST /erasure`

Kişi hesabı yoktur; istek servisin verdiği belgelerin gösterilmesiyle kanıtlanır.

| Öğe | Değer |
|---|---|
| İstek | `{ "presentations": [ SD-JWT VC + KB-JWT, … ] }` (1–20); hiçbir alan açılmaz; KB-JWT `aud` = servis adresi, `nonce` = `POST /nonce` (tek kullanımlık) |
| Doğrulama | imza bu servisin (`issuerId`), sahiplik KB-JWT `cnf` anahtarıyla; kayıt iptal listesi indeksinden bulunur; süresi geçmiş ya da iptal edilmiş belge de kabul edilir (kaydı tutulduğu sürece kişinin verisidir) |
| Etki | kaydın bütün kopyaları INVALID; kayıt ve ona bağlı olay günlüğü satırları silinir; sağlayıcı oturumunun silinmesi `privacy_erasure` ile istenir (`IdvProvider.deleteSession`; sağlayıcı hesabında silme yetkisi yoksa yanıt `provider: "partial"`) |
| Yanıt | `{ erased, rejected, provider: "deleted" | "partial" }`; tutulan bir şey yoksa 404 |
| Günlük | yalnız sayılar (`erasure`: kayıt sayısı, sağlayıcı sonucu); kayıt kimliği ve `subject_ref` yazılmaz |

[[t:status-list|İptal listesinde]] yalnız bitler kalır (kişi verisi değil). [[t:pseudonym|Takma ad]] tohumu servis tarafında saklanmadığı için silinecek bir şey
yoktur (PS2); kişi kimliğini yeniden doğrularsa aynı tohum yeniden türer ([[ADR-0031]]).

## 9.2 Mağaza incelemesi — tek kullanımlık inceleme kodu ([[ADR-0033]])

| Öğe | Değer |
|---|---|
| Kod | Operatör üretir (`ops/review-code.ts create`); 26 karakter (130 bit), en çok 14 gün, tek kullanımlık, aynı anda en çok 3 etkin; veritabanında yalnız HMAC özeti (`review_codes`; RV1) |
| Giriş | `/authorize` aydınlatma sayfasında "İnceleme kodu" alanı (`POST /authorize/consent`, `review_code`); boşsa akış değişmez |
| Etki | Geçerli kodla yalnız o PAR için deneme doğrulaması (`/review-idv/{oturum}`, gerçek sağlayıcıya istek yok); kişi koda özgü DEMO kişi (ad "DEMO", soyad "App Reviewer") |
| İmza | Ayrı DEMO imzacısı `tamga-id-review` (güven listesinde I1); gerçek imzacı kullanılmaz (RV2). İptal listesi kimlik servisinin listesi |
| Belge | `verification_method: review-demo`, en çok 7 gün; takma ad tohumu ayrı anahtardan (gerçek tohumlarla çakışmaz) |
| Kabul | I2 isteyen hiçbir politikada geçmez; yalnız Tamga Verify `review-*` politikaları (I1) |
| Sınır | PAR başına 5 hatalı deneme; servis geneli 10 dakikada 20 hatada 15 dakika kilit (IP kullanılmaz); nginx `/authorize/consent` hız sınırı |
| Kapalı | DEMO anahtarı yoksa ya da güven listesi `tamga-id-review`'ı tanımıyorsa kod girilse de "etkin değil" (503) |
| Günlük | `review_code.accepted` / `.used` (kod kimliği), `.rejected` (ayrıntısız); kod ve özeti asla |

## 9.3 Sürücü belgesi bilgisi — `urn:tamga:id:DrivingLicenceAttestation:1` ([[ADR-0039]])

Aynı servis, kişinin fiziksel sürücü belgesini sağlayıcıda **ayrı bir akışla** (yalnız sürücü belgesi kabul eden) inceler ve
karttaki sınıfları ve tarihleri verir. Resmî sürücü belgesi / mDL değildir (DL1); belge bunu her zaman açık
`not_official_licence: true` alanıyla söyler.

| Öğe | Değer |
|---|---|
| Ön koşul | PAR'da `identity_presentation`: cüzdandaki Tamga kimlik belgesinin SD-JWT VC + KB-JWT sunumu (`aud` = servis, `nonce` = `POST /nonce`, tek kullanımlık; `given_name`, `family_name`, `birthdate` ve belgede varsa `personal_administrative_number` açılır — numara yalnız kart eşleşmesi için, ADR-0039 açık soru 1). Servis imzayı, kaydın etkin olduğunu ve bu alanlar dışında alan açılmadığını denetler; akış kaydında kişi alanı değil anahtarlı **eşleşme özetleri** (HMAC; anahtar belge numarası özetinin anahtarından türetilmiş ayrı alt anahtar, günlüğe yazılmaz) ve bağlı kimlik kaydının kimliği durur |
| Akış | `/authorize` sürücü belgesine özel aydınlatma + açık rıza (inceleme kodu alanı yok) → sağlayıcıda sürücü belgesi akışı (ayar: ayrı akış kimliği; ayarsızsa tür ilan edilmez) → `/idv/return`: belge türü sürücü belgesi mi, kart süresi geçmiş mi, sınıf okunmuş mu, karttaki ad + doğum tarihi özete eşleşiyor mu, kartta kimlik numarası varsa (bugün TR, 11 hane) numara özeti de eşleşiyor mu (kimlik sunumunda numara açılmadıysa belge verilmez; numarasız kartta ad + doğum tarihi eşleşmesi yeter) → `code` → token → 10 kopya |
| Sağlayıcıdan okunan | ad, soyad, doğum tarihi, veren ülke, belge numarası (yalnız HMAC özeti kalır), TR kartında kimlik numarası (yalnız eşleşme için bellekte; belgeye yazılmaz, saklanmaz — DL2), veriliş/bitiş tarihi, süresi geçmiş olgusu, sınıf başına başlangıç/bitiş (`extra_fields.dl_class_code_<sınıf>_from/_to`). **Okunmayan:** `_notes` alanları, kısıtlama kodları, görüntü, skor |
| Claim'ler | `given_name`, `family_name`, `birth_date`, `issuing_country`, `document_number_hash`, `driving_privileges[]`, `licence_issue_date?`, `licence_expiry_date`, `verified_at`, `verification_method` (`remote-document-liveness-face`), `age_over_18`, `not_official_licence` |
| Ret | `access_denied`: sürücü belgesi değil · kart süresi geçmiş · sınıf okunamadı · bütün sınıfların süresi geçmiş (süresi geçmiş sınıflar belgeye girmez) · ad ya da veren ülke okunamadı (tahmin yok) · kimlikle eşleşmiyor · bağlı kimlik artık etkin değil (PAR'dan sonra iptal / yeniden verme / silme; `/idv/return` ve `/credential`'da yeniden denetlenir). Açıklamada kişi verisi yok; günlüğe yalnız neden kodu. Belge verilmeyen her sonuçta (sağlayıcı reddi/incelemesi dahil) sağlayıcıdaki oturum (kart görüntüsü, özçekim) hemen silinir; yarım kalan akışların oturumu çöp toplamada, kimliği unutulmadan önce silinir |
| Süre / iptal | `exp` = min(kart bitişi, inceleme + 1 yıl, bağlı kimlik belgesinin bitişi; DL3/DL5); yalnız SD-JWT VC; status list; kayıt `parentId` ile kimlik kaydına bağlı — kimlik iptal/yeniden verme/silme bağlı belgeyi de kapsar; silme, daha önce iptal edilmiş bağlı kayıtları ve sağlayıcı oturumlarını da siler (DL5) |

# Güvenlik ve Mahremiyet Notları

- Kimlik doğrulama **amaç sınırlıdır**: yalnızca belge vermenin ön koşulu; AML/PEP taraması kapalı.
- Sağlayıcı, kişinin belgesini ve yüzünü görür; bu, KVKK aydınlatma metninde açıkça yazılır ve
  sağlayıcı seçimi (veri lokasyonu, saklama süresi, alt işleyenler) sözleşmeyle bağlanır.
- `expected_details` sağlayıcıya ad/soyad/doğum tarihi verir (kaynak veriden); bu, eşleşme
  kalitesini artırır ama veri paylaşımıdır; alternatif (sağlayıcıdan gelen ad ile kurumda
  eşleştirme) IP3'te tanımlıdır ve kiracı tercihine bırakılır (öneri: varsayılan olarak paylaşmamak; karar bekler).
- Demo'da sandbox; gerçek kişi verisi işlenmez (GT1).

# Açık Konular

1. Sonuç yeniden kullanım süresi (12 ay) ve deneme sınırları — sayılar öneridir, karar bekler.
2. Cüzdan içi IDV (SDK) hiçbir zaman mı? Devlet aşamasında PID ile gereksizleşir; şimdilik hayır.
3. Sağlayıcı çeşitliliği: ikinci adaptör (yerli sağlayıcı / e-Devlet) — tedarikçi kilidi tripwire'ı.
4. Küçükler ([[ADR-0043]]): veli onayı akışı (GDPR m. 8; Türk hukukunda 18 yaş altı sınırlı ehliyet — hukuki inceleme) ve
   sağlayıcının küçük yaştaki kişiler için sınırı ya da koşulu (henüz teyit edilmedi).

# İlgili Dokümanlar

[[PM-ASSUR-0001]] · [[PM-ID-0001]] · [[SPEC-PROTO-0001]] · [[SPEC-CRED-0002]] · [[SPEC-WALLET-0001]] ·
[[FW-RB-0001]] · [[FW-RB-0002]] · [[ADR-0005]] · [[ADR-0011]] · [[ADR-0022]]

# Durum

**Yürürlükte** — sürüm 1.0.0 (2026-10-02).

**Sürüm notu (2026-11-19; denetim turu — sürüm 1.0 kalır).** §9 tablosu kimlik servisinin bugünkü davranışına göre düzeltildi, davranış değişmedi: claim listesine `place_of_birth` (koşullu), `issuing_authority` ve `date_of_expiry` eklendi ([[ADR-0091]]); süre satırında kopyanın teknik `exp`'i (≤ 30 gün) ile idari bitiş `date_of_expiry` ayrıldı ([[ADR-0089]]).

**Sürüm notu (2026-11-16, ikinci).** §9.3 sürücü belgesi bilgisi: D-ID-8 notunun (2026-10-30, [[ADR-0039]] açık soru 1, adaş
riski) uygulaması — kimlik sunumunda belgede varsa `personal_administrative_number` de açılır; kartta kimlik numarası varsa
(bugün TR) numaranın anahtarlı özeti de eşleşmeli, açılmadıysa belge verilmez. Numara belgeye yazılmaz, saklanmaz, günlüğe
girmez (DL2, PR14); eşleşme özetleri ayrı alt anahtarla.

**Sürüm notu (2026-11-16; proje yönetimi onayıyla).** [[ADR-0089]] kabul edildi: kimlik kaydı mantıksal belgedir, bitişi idari
geçerliliktir (730 gün, ISSU_12c sınırıyla) ve her kopyada `date_of_expiry` olarak taşınır; kopyaların teknik geçerliliği en çok 30
gündür ve cüzdan kopyaları bu kaydın bir kopyasını bütün alanlarıyla sunarak sessizce yeniler — kişi alanları yine saklanmaz (IDP9),
yalnız yenileme erişim belirtecinin ömründe bellekte durur; yaş alanları yenilemede yeniden hesaplanır. Kimliğin mdoc kopyası ayrı
standart yapılandırmayla verilir. Kimlik servisi kayda ihraçtaki WIA'yı imzalayan cüzdan sağlayıcısının liste kimliğini yazar ve
6 saatlik birim denetiminde önce onun listedeki durumuna bakar: `REVOKED` / `RETIRED` / listede yok → kayıt iptal
(`wallet-provider-invalid`); `SUSPENDED` → askı (yeni kopya, yenileme, ZK yok; askı kalkınca sürer); liste okunamıyor → değişiklik
yok (IR6).

**Sürüm notu (2026-11-23).** Çip yolu `/chip/submit` sözleşmesi (kapalı yol; bugünkü davranış değişmedi). Yanıt `{ result, next }`; `result` değeri `verified`, `fallback` ya da `rejected`. `verified` ve `fallback`: `next` yetkilendirme sunucusundadır ve tarayıcı görünümünde açılır. `rejected`: akış kapanır, `code` sabit ret kodudur ve cüzdan akışı kendisi bitirir; `next`i (kendi dönüş adresine hata yönlendirmesi) izlemez. Çip okunmadıysa (vazgeçme, okuyucu yok, NFC kapalı, okuma hatası, ekran kapandı) cüzdan aynı cüzdan kanıtıyla (WIA + PoP) ve çip verisi olmadan `{ handle, fallback: <neden> }` gönderir; tutamaç tükenir, yanıt `fallback`, kod `wallet_<neden>`. Fotoğraf yoluna anahtarsız bir giriş yoktur.

**Sürüm notu (2026-11-13, ikinci; proje yönetimi onayıyla).** [[ADR-0083]] K11 ve CV7 değişti: çip yolunun kodu şimdi yazılır,
ama varsayılanı kapalı bir anahtarın arkasında durur — kimlik servisi anahtar açıkken sunucuda (gerçek ağ ve sandbox) çalışmayı
reddeder, cüzdanın mağaza derlemelerinde çip okuma bulunmaz, kod yalnız yerel testlerde sahte belge verisiyle çalışır. Çip yolu
hukuki görüş olumlu gelmeden hiçbir ortamda açılmaz. Arayüz adları: `/chip/read`, `/chip/submit`, `/chip/continue`; PAR alanı
`chip_reader` (`icao9303`). Bugünkü davranış değişmedi.

**Sürüm notu (2026-11-13; proje yönetimi onayıyla).** [[ADR-0083]] kabul edildi: IDP3 daraltıldı (cüzdan belge çipini okuyup ham
veriyi değiştirmeden kimlik servisine iletebilir; doğrulamaz, karar vermez, sağlayıcıyla konuşmaz) ve §9'da
`document_chip_verified: true`'nun koşulu yazıldı (CV2). Çip yolunun akışı ve açık arayüzü (ADR-0083 K10) uygulamayla bu belgeye
eklenir; uygulama hukuki görüşten sonradır (CV7). Bugünkü davranış değişmedi: kimlik doğrulama belge fotoğrafı yolundan yapılır.

