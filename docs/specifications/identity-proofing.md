---
document_id: SPEC-ID-0003
title: "Kimlik doğrulama"
status: Active
version: 1.0.0
created: 2026-09-24
last_updated: 2026-12-26
summary: >
  Belge verenin, belge vermeden önce uyguladığı kimlik doğrulama (identity proofing) yollarını
  tanımlar: her yolun ürettiği belge sahibi seviyesi (T1–T3), ETSI TS 119 461 karşısındaki durumu,
  hangi belge tipinin hangi seviyeyi gerektirdiği, sonucun nerede tutulacağı (belge verenin
  denetim kaydı; belgede asla) ve uzaktan kimlik doğrulama sağlayıcısı entegrasyonunun
  protokol düzeyi kuralları (tasarım: bugün bağlı sağlayıcı yoktur, akış yalnız sandbox'ta
  örnek kişiyle çalışır; sağlayıcı bağlantısına bağlı sekiz kural askıdadır — ADR-0108).
  Gerçek ağda kimlik servisi bugün yeni belge olarak yalnız e-posta belgesini verir; daha önce
  verilmiş kimlik belgeleri için geçerli kurallar §9.4'tedir. D-ID-2'nin uygulamasıdır. Seviye
  tablosu D-ASSUR-2 ile karara bağlandı (2026-09-26); ETSI TS 119 461 notu 2026-11-24'te
  düzeltildi (ADR-0083 eki).
---

# Kısaca


> **Not (2026-11-25, [[ADR-0098]]):** Tamga kimlik servisinin ticari uzaktan kimlik doğrulama sağlayıcısıyla çalışan yolu
> kaldırıldı. Gerçek ağda bugün kimlik belgesi, takma ad tohumu ve sürücü belgesi bilgisi verilmez; gerçek bir kimlik yolu
> (devletin PID'i, nitelikli e-imza sertifikasıyla kimlik ya da kimlik kartı çipi) ayrı bir kararla açılana kadar. Sandbox'ta kimlik
> adımı örnek kişiyle yapılır. §4–§5 tarihseldir.
>
> **Not (2026-12-25, [[ADR-0108]]):** bu belge bugünkü duruma göre yeniden düzenlendi. Öne "Bugün (gerçek ağ)" bölümü geldi;
> sağlayıcılı uzaktan doğrulamayı ve kimlik belgesi akışını anlatan bölümler "tasarım (bugün yalnız sandbox)" diye işaretlendi.
> §3 ve §8'de bir sağlayıcı bağlantısının işleyişine bağlı sekiz kural askıdadır (IP3, IP6, IP7, IP8, IP9, IP10, IDP5, IDP8):
> metinleri ve kodları kalır, bugün uygulanmazlar. Yasaklar ve veri koruma kuralları yürürlüktedir. Bu not, önceki nottan çıkarılan "§3'ün
> genel kuralları … geçerli kalır" cümlesinin yerine geçer.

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

# Bugün (gerçek ağ)

Gerçek ağda bugün kimlik belgesi verilmez ve kimlik servisi hiçbir kimlik doğrulama sağlayıcısına bağlı değildir ([[ADR-0098]],
[[ADR-0108]]). Bugün çalışan akış:

| Konu | Bugün gerçek ağda |
|---|---|
| Cüzdan | Kimlik belgesi olmadan kurulur ve kullanılır; ağ, cüzdanı kullanmak için kimlik doğrulaması şartı koymaz (`ADR-0108/IDT1`) |
| Kimlik servisinin verdiği yeni belge | Yalnız e-posta belgesi; telefon belgesi tanımlıdır, henüz açılmamıştır ([[FW-RB-0005]]) |
| Kimlik belgesi, takma ad tohumu, sürücü belgesi bilgisi | Verilmez; bu türlerin isteği açık bir hatayla reddedilir (`ADR-0098/IDR2`) |
| Mağaza inceleme kodu yolu | §9.2 ([[ADR-0033]]): ayrı deneme imzacısı, gerçek kişi yok; deneme imzacısı güven listesinde tanınmıyorsa yol kapalıdır |
| Daha önce verilmiş kimlik belgeleri | Kimlik kaydının bitişine kadar geçerlidir; kayıt yenilenmez, kopyaları kayıt bitişine kadar yenilenir ([[ADR-0089]] K3). Cüzdan sağlayıcısı listede askıdayken yenileme durur; sağlayıcı iptal edilmiş, emekli edilmiş ya da listede yoksa kayıt iptal edilir ([[ADR-0089]] K5). Geçerli kurallar §9.4'te |
| Kurum belgeleri | Kimlik gerektirmeyen yollarla verilir: PIN'li teklif ve bilet ([[ADR-0098]] K5). Kimliğe bağlı teklif ve kişinin başlattığı sorgu yolu ([[ADR-0020]] K3, K4) yalnız sandbox'ta çalışır |
| Sandbox | Kimlik adımı örnek kişiyle yapılır; gerçek kişinin belgesi ya da yüzü işlenmez (`ADR-0098/IDR3`) |

Aşağıdaki bölümlerin bugünkü durumu:

| Bölüm | Durum |
|---|---|
| §1 | Seviye tablosu yürürlükte; T2'nin (a) yolu tasarım (bugün yalnız sandbox) |
| §2, §6, §7'nin sağlayıcı satırları | Tasarım (bugün yalnız sandbox) |
| §3, §8 | Kurallar: sekizi askıda (IP3, IP6, IP7, IP8, IP9, IP10, IDP5, IDP8), kalanı yürürlükte |
| §4, §5 | Tarihsel |
| §9, §9.3 | Kimlik belgesi ve sürücü belgesi bilgisi: tasarım (bugün yalnız sandbox); daha önce verilmiş belgeler için §9.4 |
| §9.1, §9.2, §9.4 | Yürürlükte |

---

# 1. Seviyeler ve yollar

| Seviye | eIDAS LoA | ETSI TS 119 461 | Yol | Nerede |
|---|---|---|---|---|
| **T0** | — | — | Cihaz anahtarı + e-posta/telefon OTP; kimlik iddiası yok | Anonim / takma adlı senaryolar (beta'da kullanılmaz) |
| **T1** | Low | — | (a) e-postayla teklif + **farklı kanaldan** SMS `tx_code`; (b) OBS ekranında teklif (tek faktör); (c) banka mikro-transfer / GSM hat sahipliği | Belge veren / portal |
| **T2** | Substantial | — (aşağıdaki nota bakın) | (a) **Lisanslı uzaktan kimlik doğrulama** (kimlik belgesi OCR/NFC + canlılık + yüz eşleştirme) — bu belgede "IDV sağlayıcı"; tasarım: bugün bağlı sağlayıcı yoktur, yol yalnız sandbox'ta örnek kişiyle çalışır ([[ADR-0108]]); (b) OBS + MFA ekranında teklif; (c) kurum **kayıt masası** (yüz yüze, personel onayı) | IDV sağlayıcı / portal / masa |
| **T3** | High | — | NES / Mobil İmza ile nonce imzalama (tasarım; gerçek ağda bugün bu yol yoktur, [[ADR-0098]] K2); devlet aşamasında PID | Yalnızca authorization code veya yüz yüze; **pre-authorized ile yasak** (ETSI TS 119 472-3 GEN-REQ-4.1) |

> **ETSI TS 119 461 notu (2026-11-24, [[ADR-0083]] eki).** ETSI TS 119 461 V2.1.1 yalnız iki kimlik doğrulama düzeyi tanımlar:
> Baseline ve Extended; "Substantial" ya da "High" adlı bir düzeyi yoktur. Uygulama Tüzüğü (AB) 2026/798 bu düzeylerle eIDAS
> güvence düzeyleri arasında denklik kurmaz; bu yüzden tablo T1–T3 için TS 119 461 düzeyi yazmaz. Kimlik servisinde TS 119 461
> uyum hedefi kimlik belgesi çipi yoludur (standardın tam otomatik, çip doğrulamalı kullanım durumu, TS 119 461 §9.2.3.4; [[ADR-0083]], açılışı
> hukuki görüşten sonra). Belge fotoğrafı yolu standardın hiçbir kullanım durumuna oturmuyordu: **standart dışı yedek yoldu**
> (çipsiz belgeler ve NFC'si olmayan telefonlar için) ve bu yol için TS 119 461 düzeyi (Baseline / Extended) iddia edilmedi. Bu yol
> gerçek ağda kaldırıldı ([[ADR-0098]]); cümlenin kipi 2026-12-25'te düzeltildi ([[ADR-0108]]).

**Tip ↔ asgari seviye** [[t:rulebook]]'larda: Education Rulebook — öğrenci belgesi T1, diploma T2
([[FW-RB-0002]] §4.4). Kurum, tipin seviyesini sağlayamıyorsa teklif **üretmez** (belge verme durur; tahmin/yükseltme yok).

---

# 2. Akış — kimlik doğrulama, belge verme zincirinde nerede

> **Tasarım (bugün yalnız sandbox) — [[ADR-0108]]:** aşağıdaki çizim sağlayıcılı uzaktan doğrulama yolunun tasarımıdır. Gerçek
> ağda bugün bağlı bir sağlayıcı yoktur ve bu akış çalışmaz; sandbox'ta sağlayıcının yerinde örnek kişi sağlayıcısı durur. Bir
> sağlayıcı ya da gerçek bir kimlik yolu ayrı bir kararla açılırsa akış o kararla yeniden yazılır.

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

> **Tasarım (bugün yalnız sandbox) — [[ADR-0108]]:** gerçek ağda bugün bağlı bir sağlayıcı yoktur. "Askıda" işaretli kurallar
> gerçek ağda bugün uygulanmaz; sandbox'taki durumları tablonun altında yazılıdır. İşaretsiz kurallar yürürlüktedir.

| # | Kural |
|---|---|
| IP1 | Sağlayıcı sonucu **yalnızca** belge veren tarafında değerlendirilir; cüzdan ve doğrulayıcı sağlayıcıyla konuşmaz. |
| IP2 | Belge veren, sağlayıcı oturumunu **kendi öznesine** bağlar: `vendor_data` = belge verenin iç opak referansı (öğrenci kaydının rastgele token'ı); **kimlik numarası, ad, e-posta `vendor_data`'ya yazılmaz**. |
| IP3 | Beklenen kimlik (ad, soyad, doğum tarihi) sağlayıcıya **expected_details** olarak verilebilir; sağlayıcı eşleştirme yapar; belge veren sonucu ayrıca kaynak veriyle karşılaştırır (ad-soyad + doğum tarihi tam eşleşme; fark → İnceleme). *Askıda ([[ADR-0108]]).* |
| IP4 | Belge verenin sisteminde saklanan şey **sonuç özetidir**: `{provider, session_ref, level, decided_at, checks:[id_document, liveness, face_match], expires_at}`. Belge görüntüsü, portre, OCR ham verisi, video **saklanmaz** ([[FW-RB-0001]] RB-AP-23). |
| IP5 | Sağlayıcı tarafındaki saklama süresi sözleşmeyle asgariye çekilir; KVKK aydınlatma metni sağlayıcıyı **veri işleyen** olarak adlandırır. |
| IP6 | Webhook **MUST** imza + zaman damgası ile doğrulanmak; imzasız/eski (> 300 s) webhook reddedilir; `event_id` ile tekilleştirme. *Askıda ([[ADR-0108]]).* |
| IP7 | Webhook yalnızca **tetikleyicidir**; karar her zaman sağlayıcının **decision API**'sinden çekilerek teyit edilir (webhook gövdesine güvenilmez). *Askıda ([[ADR-0108]]).* |
| IP8 | "In Review" / "Declined" / "Expired" → teklif üretilmez; kişiye sağlayıcı sonucu değil, "kurum kayıt masasına başvurun" yolu gösterilir. Ret gerekçesi kişiye sağlayıcı dilinde aktarılmaz. *Askıda ([[ADR-0108]]).* |
| IP9 | Sağlayıcı kesintisinde diploma verilmesi **durur** (T1'e düşürülmez); öğrenci belgesi (T1) etkilenmez. *Askıda ([[ADR-0108]]).* |
| IP10 | Sağlayıcı ve iş akışı kimliği (`workflow_id`) kiracı yapılandırmasındadır; kod sağlayıcıya özel değil, **adaptör** arayüzü üzerinden çalışır (`IdvProvider` — §6). *Askıda ([[ADR-0108]]).* |
| IP11 | Log: olay türü + `session_ref` + seviye; kişi adı, belge numarası, skor **yazılmaz** (AP3 ruhu). |

**Askı ([[ADR-0108]] K2).** IP3, IP6, IP7, IP8, IP9 ve IP10 askıdadır: metinleri ve kodları kalır, kodlar başka bir kural için
yeniden kullanılmaz; bugün uygulanmazlar, çünkü uygulanacakları bir sağlayıcı bağlantısı yoktur. Yalnız bir sağlayıcıyı ya da
gerçek bir kimlik yolunu açan karar onları yeniden yürürlüğe alır ya da değiştirir (`ADR-0108/IDT2`). Sandbox'ta IP7'nin "karar,
karar ucundan teyit edilir" yarısı ve IP10'un bağdaştırıcı arayüzü yarısı (§6'dakinden daha dar bir arayüzle) örnek kişi sağlayıcısıyla
uygulanır; IP7'nin bildirim yarısı, IP10'un sağlayıcı ve iş akışı kimliği ayarı yarısı, IP3 ve IP6 uygulanmaz (örnek
kişi sağlayıcısına beklenen kimlik verilmez, bildirim yoktur). IP8'in ilk yarısı sandbox'ta uygulanır: örnek kişi onaylanmazsa kod ve
belge üretilmez, cüzdana `access_denied` döner; "kurum kayıt masasına başvurun" yönlendirmesi sandbox'ta gösterilmez. IP8'in ikinci yarısı
("ret gerekçesi sağlayıcı dilinde aktarılmaz") sandbox'ta da uygulanır: kimlik servisi örnek kişi sağlayıcısının durumunu cüzdana
aktarmaz, hata açıklaması sabit bir metindir; durum yalnız sunucu günlüğüne yazılır. IP9
sandbox'ta sınanmaz: örnek kişi sağlayıcısı kimlik servisinin içinde çalışır, sağlayıcı kesintisi oluşmaz.

**Yürürlükte kalanlar.** IP1, IP2, IP4, IP5 ve IP11 askıya girmez (`ADR-0108/IDT3`). IP2 bugün sandbox'ın örnek kişi
sağlayıcısında uygulanır; IP4 daha önce verilmiş belgelerin sonuç özetleri için geçerlidir; IP5 kaldırılan sağlayıcıda daha önceki
oturumlardan kalan veri için, ilişki sonlanana kadar geçerlidir.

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
| Kanal | Barındırılan adres (yönlendirme) | Kaldırılmadan önce: **barındırılan adres** (kimlik servisi `id.tamga.network` üzerinden, masaüstü/mobil tarayıcı). Cüzdan içi SDK **kullanılmaz** (kimlik ispatı kurumun işidir, cüzdanın değil) |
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

> **Tasarım (bugün yalnız sandbox) — [[ADR-0108]]:** aşağıdaki arayüz sağlayıcılı yolun tasarımıdır. Sandbox'ın örnek kişi
> sağlayıcısı daha dar bir arayüz uygular (oturum açma, karar çekme, oturum silme); beklenen kimlik ve bildirim doğrulaması yoktur.
> Gerçek ağda arkasında bir sağlayıcı yoktur.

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

> **Tasarım (bugün yalnız sandbox) — [[ADR-0108]]:** ilk üç satır (sağlayıcı kesintisi, bildirim imzası, bildirimin gelmemesi)
> sağlayıcılı yolun tasarımıdır ve askıdaki IP6, IP7, IP9, IDP5 ve IDP8 ile birlikte okunur; gerçek ağda bugün bağlı sağlayıcı
> olmadığı için uygulanmaz. Kalan satırlar yürürlüktedir.

| Durum | Davranış |
|---|---|
| Sağlayıcı 5xx / zaman aşımı *(tasarım)* | Diploma teklif üretilmez; kişiye "şu an kimlik doğrulama yapılamıyor" + masa seçeneği |
| Webhook imzası geçersiz *(tasarım)* | 400; olay kütüğü; işlem yok |
| Webhook gelmedi *(tasarım)* | Portal `return` sayfası decision API'yi sorgular (polling ≤ 10 dk, 15 s aralık) |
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
| **IDP5** | Webhook imza ve zaman damgası doğrulanmadan işlenmez; karar her zaman decision API'den teyit edilir. *Askıda ([[ADR-0108]]).* |
| **IDP6** | `vendor_data`/`metadata` alanlarına kişisel veri yazılmaz; yalnızca opak referans. |
| **IDP7** | T3 hiçbir uzaktan IDV sonucuyla verilmez; T3 imza (NES/mobil imza) veya PID gerektirir ve pre-authorized akışla bağdaşmaz. |
| **IDP8** | Sağlayıcı kesintisi seviyeyi düşürmez; o seviyeyi gerektiren belge verme durur. *Askıda ([[ADR-0108]]).* |
| **IDP9** | Kimlik servisi IDV sonucundan kişi alanlarını yalnızca belge verme anına kadar tutar; belge verildikten sonra yalnızca opak `subject_ref`, belge numarası hash'i, süre ve status indeksleri kalır; görüntü, selfie, video, OCR ham verisi Tamga'da hiç saklanmaz (K4). |
| **IDP10** | Ulusal kimlik numarası (`personal_administrative_number`) yalnızca `urn:tamga:id:IdentityAttestation:1` tipinde ve selective disclosure ile taşınır; başka hiçbir tipe yazılmaz; kurum eşleştirmeden sonra saklamaz ve loglamaz. |
| **IDP11** | Kimlik attestation'ı verilmeden önce aydınlatma metni gösterilir ve açık rıza alınır; rıza verilmeyen oturumda IDV başlatılmaz (`access_denied`). |

**Askı ([[ADR-0108]] K2).** IDP5 ve IDP8 askıdadır: metinleri ve kodları kalır, bugün uygulanmazlar (bağlı sağlayıcı yoktur).
Sandbox'ta IDP5'in "karar, karar ucundan teyit edilir" yarısı örnek kişi sağlayıcısıyla uygulanır, bildirim yarısı uygulanmaz (bildirim yoktur); IDP8 sandbox'ta sınanmaz
(örnek kişi sağlayıcısı kimlik servisinin içinde çalışır, sağlayıcı kesintisi oluşmaz). Kalan kurallar yürürlüktedir
(`ADR-0108/IDT3`); IDP6 bugün sandbox'ın örnek kişi sağlayıcısında uygulanır.

---

# 9. Tamga kimlik belgesi servisi

> **Not (2026-11-25, [[ADR-0098]]):** gerçek ağda bu servis bugün kimlik belgesi, takma ad tohumu ve sürücü belgesi bilgisi
> vermez; bu türlerin isteği açık bir hatayla reddedilir (`ADR-0098/IDR2`). E-posta belgesi ve mağaza inceleme kodu yolu (§9.2)
> etkilenmez (telefon belgesi tanımlıdır, henüz açılmamıştır). Daha önce verilmiş kimlik belgeleri kimlik kaydının bitişine kadar
> geçerlidir; kayıt yenilenmez, kopyaları kayıt bitişine kadar yenilenir (§9.4). Sandbox'ta servis örnek kişilerle çalışır.
>
> **Tasarım (bugün yalnız sandbox) — [[ADR-0108]]:** bu bölümün kimlik belgesi akışı gerçek ağda bugün çalışmaz; sandbox'ta
> örnek kişiyle çalışır. Daha önce verilmiş kimlik belgeleri için geçerli kurallar §9.4'tedir.

Tasarımda, devlet PID sağlayıcısı atanana kadar uzaktan kimlik doğrulama **Tamga'nın kimlik servisinde** yapılacak ve sonucu bir
belge olarak cüzdana verilecekti; gerçek ağda bu yol [[ADR-0098]] ile kaldırıldı. Bu belge PID değil, Tamga'nın belge veren olarak (`category: IDENTITY`, `class: EAA`,
I2; belgede `category` claim'i yok — [[ADR-0022]]) verdiği nitelikli olmayan bir [[t:EAA]]'dır; `pid_providers[]` boş kalır (TL8).

| Öğe | Değer |
|---|---|
| `vct` | `urn:tamga:id:IdentityAttestation:1` (katalog: `id/IdentityAttestation/1.0.0`) |
| Claim'ler | `given_name`, `family_name`, `birthdate`, `nationalities` (dizi; her öğe ayrı açıklanır), `personal_administrative_number` (TCKN), `document_type`, `document_number_hash` (anahtarlı SHA-256 / HMAC; 1.0.1), `issuing_country`, `document_chip_verified`, `verification_method` (`remote-document-liveness-face` \| `remote-nfc-liveness-face` \| `in-person`), `age_over_18`, `age_over_15`, `age_over_21` ([[ADR-0064]], [[ADR-0092]]: ISO/IEC 18013-5 `age_over_NN`, kapalı küme), `place_of_birth` (koşullu: yalnız doğrulanan belge taşıyorsa), `issuing_authority` (`Tamga Network (provisional)`), `date_of_expiry` (idari bitiş) ([[ADR-0091]], [[ADR-0089]]; 2026-11-19) — tümü selective disclosure ile; portre yok; LoA claim'i yok (PR7) |
| Süre / status | `exp` kopyanın teknik geçerliliğidir (≤ 30 gün); idari bitiş `date_of_expiry` = kimlik kaydının bitişi (belge verme + ≤ 730 gün), her kopyada aynı ([[ADR-0089]]; 2026-11-19); Token Status List (`https://id.tamga.network/status/{listId}`); aynı belge yeniden doğrulanınca eskisi iptal (K6) |
| Akış | Cüzdan: PAR (WUA) → tarayıcı `/authorize` (**KVKK aydınlatma + açık rıza**) → sağlayıcı (bugün yalnız sandbox'ın sahte sağlayıcısı, örnek kişiyle) → `/idv/return` karar sorgulama (karar, karar ucundan teyit edilir: IDP5'in sandbox'ta uygulanan yarısı) → `code` → token (PKCE + WUA) → 10 kopya |
| Kurumda kullanım | Kurumun belge veren servisi belge verilirken kimlik belgesinin **gösterilmesini** ister (DCQL: TCKN, doğum tarihi, ad, soyad), T0 + A–E doğrular, kayıtla eşler (TCKN + doğum tarihi; ad normalize uyarı) — [[SPEC-PROTO-0001]] §11.2 (bugün yalnız sandbox, [[ADR-0098]] K5) |
| Seviye | Tasarım: uzaktan belge + canlılık + yüz = **T2** (kaldırılan yol; ETSI TS 119 461'e göre standart dışı yedek yoldu, TS 119 461 düzeyi iddia edilmedi — §1 notu); NFC çip = `document_chip_verified: true` yalnız pasif doğrulama, kopya denetimi (AA ya da CA) ve çipteki fotoğrafla canlı yüz eşleşmesi birlikte başarılıysa ([[ADR-0083]]/CV2; TS 119 461 uyum hedefi bu yoldur, TS 119 461 §9.2.3.4; hukuken T3 = NES/Mobil İmza, IDP7) |
| Veri sorumlusu | Tamga Network (K4): saklama kayıt + hash; silme talebi = §9.1 (kayıt silinir, kopyalar iptal; kaldırılan sağlayıcıdaki oturumun silinmesi artık servis üzerinden istenemez — §9.4 madde 4); kaldırılan sağlayıcıyla sözleşmede görüntü saklama hedefi ≤ 30 gündür (IP5; ilişki sonlanana kadar geçerli). **Zaman temelli imha (2026-10-28):** süresi dolan ya da iptal edilen kayıt en geç 30 gün sonra (sandbox'ta örnek kişi sağlayıcısındaki oturumuyla birlikte), olay günlüğü satırları 365 gün sonra kendiliğinden silinir (`TAMGA_ID_RECORD_RETENTION_DAYS`, `TAMGA_ID_EVENT_LOG_DAYS`; süreler politika seçimi, hukuki teyit bekliyor) |
| Webhook | Tasarım (askıda: IP6, IDP5): tek hedef `https://id.tamga.network/idv/webhook`, olay `status.updated` idi; kurum başına webhook yoktu. Bugün bildirim adresi yoktur ([[ADR-0098]]) |
| Yaş | Asgari yaş yok (2026-10-08, [[ADR-0043]]). Cüzdan kimlik belgesi olmadan kurulur ve kullanılır; ağ, cüzdanı kullanmak için kimlik doğrulaması şartı koymaz ([[ADR-0108]] K1, IDT1). Veli onayı akışı açık konudur |

Uygulama: `apps/id` (operatör deposu) (ayar, kayıt, uygulama). Bugün yalnız sandbox'ın örnek kişi sağlayıcısı (`FakeIdvProvider`) vardır ve §6'daki tasarımdan daha dar bir arayüz uygular (oturum açma, karar çekme, oturum silme); referans sağlayıcı adaptörü kaldırıldı ([[ADR-0098]]).

> **`issuing_country` (2026-10-11, proje yönetimi kararı).** Alanın anlamı AB PID'deki anlamdır: belgeyi veren kimlik
> sağlayıcısının ülkesi (Uygulama Tüzüğü (AB) 2026/1731). Daha önce verilmiş belgelerde değer **taranan kimlik belgesini veren
> ülkeyi** yansıtır: belgeyi Tamga'nın kimlik servisi, taranan bir kimlik belgesine dayanarak kendisi vermişti (gerçek ağda bugün
> yeni kimlik belgesi verilmez, [[ADR-0098]]). Bir devletin PID sağlayıcısı PID verdiğinde
> alan AB anlamını taşır ve belgeler alanı AB'nin tanımıyla anlatır. Kod ve şema bugün değişmez.

## 9.1 Kişinin silme isteği — `POST /erasure`

Kişi hesabı yoktur; istek servisin verdiği belgelerin gösterilmesiyle kanıtlanır.

| Öğe | Değer |
|---|---|
| İstek | `{ "presentations": [ SD-JWT VC + KB-JWT, … ] }` (1–20); hiçbir alan açılmaz; KB-JWT `aud` = servis adresi, `nonce` = `POST /nonce` (tek kullanımlık) |
| Doğrulama | imza bu servisin (`issuerId`), sahiplik KB-JWT `cnf` anahtarıyla; kayıt iptal listesi indeksinden bulunur; süresi geçmiş ya da iptal edilmiş belge de kabul edilir (kaydı tutulduğu sürece kişinin verisidir) |
| Etki | kaydın bütün kopyaları INVALID; kayıt ve ona bağlı olay günlüğü satırları silinir; sağlayıcı oturumunun silinmesi istenir (`IdvProvider.deleteSession`): sandbox'ta örnek kişi sağlayıcısındaki oturum silinir; gerçek ağda kaldırılan sağlayıcıdaki eski oturumlar servis üzerinden silinemez, yanıt `provider: "partial"` olur (§9.4 madde 4) |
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

> **Tasarım (bugün yalnız sandbox) — [[ADR-0108]]:** kartı inceleyen sağlayıcı akışı kaldırıldı ([[ADR-0098]]). Gerçek ağda bu
> belge verilmez; sandbox'ta örnek kişi sağlayıcısının örnek kart verisiyle verilir. Aşağıdaki "Akış", "Sağlayıcıdan okunan" ve
> "Ret" satırları sağlayıcılı yolun tasarımını anlatır.

Tasarımda aynı servis, kişinin fiziksel sürücü belgesini sağlayıcıda **ayrı bir akışla** (yalnız sürücü belgesi kabul eden)
inceliyor ve karttaki sınıfları ve tarihleri veriyordu. Resmî sürücü belgesi / mDL değildir (DL1); belge bunu her zaman açık
`not_official_licence: true` alanıyla söyler.

| Öğe | Değer |
|---|---|
| Ön koşul | PAR'da `identity_presentation`: cüzdandaki Tamga kimlik belgesinin SD-JWT VC + KB-JWT sunumu (`aud` = servis, `nonce` = `POST /nonce`, tek kullanımlık; `given_name`, `family_name`, `birthdate` ve belgede varsa `personal_administrative_number` açılır — numara yalnız kart eşleşmesi için, ADR-0039 açık soru 1). Servis imzayı, kaydın etkin olduğunu ve bu alanlar dışında alan açılmadığını denetler; akış kaydında kişi alanı değil anahtarlı **eşleşme özetleri** (HMAC; anahtar belge numarası özetinin anahtarından türetilmiş ayrı alt anahtar, günlüğe yazılmaz) ve bağlı kimlik kaydının kimliği durur |
| Akış *(tasarım)* | `/authorize` sürücü belgesine özel aydınlatma + açık rıza (inceleme kodu alanı yok) → sağlayıcıda sürücü belgesi akışı (ayar: ayrı akış kimliği; ayarsızsa tür ilan edilmez) → `/idv/return`: belge türü sürücü belgesi mi, kart süresi geçmiş mi, sınıf okunmuş mu, karttaki ad + doğum tarihi özete eşleşiyor mu, kartta kimlik numarası varsa (bugün TR, 11 hane) numara özeti de eşleşiyor mu (kimlik sunumunda numara açılmadıysa belge verilmez; numarasız kartta ad + doğum tarihi eşleşmesi yeter) → `code` → token → 10 kopya |
| Sağlayıcıdan okunan *(tasarım)* | ad, soyad, doğum tarihi, veren ülke, belge numarası (yalnız HMAC özeti kalır), TR kartında kimlik numarası (yalnız eşleşme için bellekte; belgeye yazılmaz, saklanmaz — DL2), veriliş/bitiş tarihi, süresi geçmiş olgusu, sınıf başına başlangıç/bitiş (`extra_fields.dl_class_code_<sınıf>_from/_to`). **Okunmayan:** `_notes` alanları, kısıtlama kodları, görüntü, skor |
| Claim'ler | `given_name`, `family_name`, `birth_date`, `issuing_country`, `document_number_hash`, `driving_privileges[]`, `licence_issue_date?`, `licence_expiry_date`, `verified_at`, `verification_method` (`remote-document-liveness-face`), `age_over_18`, `not_official_licence` |
| Ret *(tasarım)* | `access_denied`: sürücü belgesi değil · kart süresi geçmiş · sınıf okunamadı · bütün sınıfların süresi geçmiş (süresi geçmiş sınıflar belgeye girmez) · ad ya da veren ülke okunamadı (tahmin yok) · kimlikle eşleşmiyor · bağlı kimlik artık etkin değil (PAR'dan sonra iptal / yeniden verme / silme; `/idv/return` ve `/credential`'da yeniden denetlenir). Açıklamada kişi verisi yok; günlüğe yalnız neden kodu. Belge verilmeyen her sonuçta (sağlayıcı reddi/incelemesi dahil) sağlayıcıdaki oturum (kart görüntüsü, özçekim) hemen silinir; yarım kalan akışların oturumu çöp toplamada, kimliği unutulmadan önce silinir |
| Süre / iptal | `exp` = min(kart bitişi, inceleme + 1 yıl, bağlı kimlik belgesinin bitişi; DL3/DL5); yalnız SD-JWT VC; status list; kayıt `parentId` ile kimlik kaydına bağlı — kimlik iptal/yeniden verme/silme bağlı belgeyi de kapsar; silme, daha önce iptal edilmiş bağlı kayıtları ve sağlayıcı oturumlarını da siler (DL5) |

## 9.4 Daha önce verilmiş kimlik belgeleri için geçerli kurallar ([[ADR-0108]] K4)

Gerçek ağda [[ADR-0098]]'den önce verilmiş, süresi dolmamış kimlik belgeleri için şu kurallar yürürlüktedir:

1. **Geçerlilik.** Belge, kimlik kaydının bitişine kadar geçerlidir; kayıt yenilenmez ([[ADR-0098]] K2). Kaydın kopyaları kayıt
   bitişine kadar yenilenmeye devam eder ([[ADR-0089]] K3); kimlik doğrulama yeniden yapılmaz.
   Cüzdan sağlayıcısı listede askıdayken yenileme durur; sağlayıcı iptal edilmiş, emekli edilmiş ya da listede yoksa kayıt iptal
   edilir ([[ADR-0089]] K5).
2. **Veri sorumluluğu.** Bu veri için veri sorumlusu ağdır ([[ADR-0011]] K4, [[FW-RB-0003]] §4.4).
3. **Görüntü saklamama.** Belge görüntüsü, özçekim, video ve OCR ham verisi saklanmaz; belge verildikten sonra kişi alanları
   tutulmaz (IP4, IDP4, IDP9, RB-AP-23, RB-AP-ID-03).
4. **Silme talebinde iptal.** Kişinin silme isteği kaydın bütün kopyalarını iptal eder, kaydı ve ona bağlı günlük satırlarını
   siler (§9.1). Sağlayıcıdaki oturumun silinmesi artık servis üzerinden istenemez; yanıtta bu `provider: "partial"` olarak
   görünür. Kaldırılan sağlayıcıda kalan oturum verisinin silinmesi, sağlayıcıyla hesap ve sözleşme ilişkisi sonlandırılırken
   ([[ADR-0098]] K1) sağlayıcıdan yazılı olarak istenir.
5. **Zaman temelli imha.** Süresi dolan ya da iptal edilen kayıt en geç 30 gün sonra, olay günlüğü satırları 365 gün sonra
   silinir (§9 "Veri sorumlusu" satırı).
6. **İptal ve bağlı belgeler.** Cüzdan birimi iptal edilince kayda bağlı kopyalar en geç 24 saat içinde iptal edilir
   (RB-AP-ID-12); kimlik türlerinde askı yoktur, iptal kalıcıdır (RB-AP-ID-13); bağlı sürücü belgesi bilgisi kimlik belgesiyle
   birlikte iptal edilir ya da silinir (RB-AP-ID-10).
7. **Kimlik numarası.** Ulusal kimlik numarası yalnız kimlik belgesinde ve seçici açıklamayla taşınır; alan kurum eşleştirme
   anahtarlarını saklamaz ve günlüğe yazmaz (IDP10, RB-AP-ID-04, RB-RP-ID-01).
8. **Doğrulama.** Güven listesindeki kimlik servisi kaydı yerinde kalır; süresi dolmamış belgeler doğrulanmaya devam eder
   ([[ADR-0098]] K2).

# Güvenlik ve Mahremiyet Notları

- Kimlik doğrulama **amaç sınırlıdır**: yalnızca belge vermenin ön koşulu; AML/PEP taraması kapalı.
- Tasarım (bugün bağlı sağlayıcı yok, [[ADR-0108]]): sağlayıcılı yolda sağlayıcı, kişinin belgesini ve yüzünü görürdü; bu,
  KVKK aydınlatma metninde açıkça yazılırdı ve sağlayıcı seçimi (veri lokasyonu, saklama süresi, alt işleyenler) sözleşmeyle
  bağlanırdı. Sandbox'ta gerçek kişinin belgesi ya da yüzü işlenmez (`ADR-0098/IDR3`).
- Tasarım (IP3 askıda, [[ADR-0108]]): `expected_details` sağlayıcıya ad/soyad/doğum tarihi verirdi (kaynak veriden); bu, eşleşme
  kalitesini artırır ama veri paylaşımıdır; alternatif (sağlayıcıdan gelen ad ile kurumda eşleştirme) IP3'te tanımlıdır. Hangisinin
  seçileceğine, bir sağlayıcıyı ya da gerçek bir kimlik yolunu açan karar karar verir. (Öneri: varsayılan olarak paylaşmamak; karar
  bekler.)
- Demo'da sandbox; gerçek kişi verisi işlenmez (GT1).

# Açık Konular

1. Sonuç yeniden kullanım süresi (12 ay) ve deneme sınırları — sayılar öneridir, karar bekler.
2. Cüzdan içi IDV (SDK) hiçbir zaman mı? Devlet aşamasında PID ile gereksizleşir; şimdilik hayır.
3. Sağlayıcı çeşitliliği (ikinci adaptör): bugün bağlı sağlayıcı yoktur ([[ADR-0098]]); konu, bir sağlayıcıyı ya da gerçek bir
   kimlik yolunu açan kararda ele alınır ([[ADR-0108]]).
4. Küçükler ([[ADR-0043]]): veli onayı akışı (GDPR m. 8; Türk hukukunda 18 yaş altı sınırlı ehliyet — hukuki inceleme) açıktır.
   Sağlayıcının küçük yaştaki kişiler için sınırı konusu kapandı: bağlı sağlayıcı yoktur; bir sağlayıcıyı ya da gerçek bir kimlik
   yolunu açan karar küçükler için koşulu kendisi yazar ([[ADR-0108]] K1).

# İlgili Dokümanlar

[[PM-ASSUR-0001]] · [[PM-ID-0001]] · [[SPEC-PROTO-0001]] · [[SPEC-CRED-0002]] · [[SPEC-WALLET-0001]] ·
[[FW-RB-0001]] · [[FW-RB-0002]] · [[ADR-0005]] · [[ADR-0011]] · [[ADR-0022]] · [[ADR-0098]] · [[ADR-0108]]

# Durum

**Yürürlükte** — sürüm 1.0.0 (2026-10-02).

**Karar notu (2026-12-25; proje yönetimi onayıyla — sürüm 1.0 kalır).** [[ADR-0108]] kabul edildi: belge bugünkü duruma göre
yeniden düzenlendi, davranış değişmedi. Öne "Bugün (gerçek ağ)" bölümü geldi; §2, §3, §6, §7, §9 ve §9.3 "tasarım (bugün yalnız
sandbox)" diye işaretlendi; IP3, IP6, IP7, IP8, IP9, IP10, IDP5 ve IDP8 askıya alındı (metin ve kod kalır); daha önce verilmiş
kimlik belgeleri için geçerli kurallar §9.4'te toplandı; "şart kimlik doğrulamasıdır" cümlesi kalktı (§9 "Yaş" satırı); açık
konular 3 ve 4 güncellendi. Bölüm numaraları ve kodlar aynıdır. 2026-12-26: askıdaki IP8, IP9 ve IDP8'in sandbox'taki karşılığı
§3 ve §8'de işaretlendi. Aynı gün ([[ADR-0108]] düzeltmesi): yenileme istisnası "Bugün (gerçek ağ)" tablosuna ve §9.4 madde 1'e yazıldı
([[ADR-0089]] K5); §3 notu askının gerçek ağ için olduğunu söyler ve askıdaki her kuralın sandbox'taki durumu yazıldı; §6 notu
sandbox'ın daha dar arayüzünü anlatır; §1 T3 satırı ve §4 "Kanal" satırı bugünkü duruma göre düzeltildi; veri paylaşımı önerisi
güvenlik notlarına geri yazıldı; IP8'in ikinci yarısının sandbox durumu §3'e yazıldı. Aynı gün uygulama düzeltildi: kimlik servisi
sağlayıcının durumunu cüzdana aktarmaz, IP8'in ikinci yarısı sandbox'ta da uygulanır.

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

