---
document_id: ADR-0026
title: "Kayıt sertifikaları"
status: Active
version: 1.0.0
created: 2026-09-29
last_updated: 2026-12-04
summary: >
  Tamga, geçici kayıt birimi olarak her doğrulayıcı kullanımı ve her belge veren için ETSI TS 119 475 kayıt sertifikası (WRPRC,
  `rc-wrp+jwt`) üretir; içerik yalnız imzalı güven listesindeki kayıttan gelir ve ayrı bir kayıt birimi anahtarıyla imzalanır. Doğrulayıcı
  sertifikayı OpenID4VP isteğinde `verifier_info` (`registration_cert`) ile gönderir; cüzdan imzayı, süreyi, access
  certificate'taki kurum kimlik numarasıyla eşleşmeyi ve istenen alanları denetler. Erişim sertifikaları kurum kimlik
  numarasını (`organizationIdentifier`) taşır.
domain: Trust
---

# Bağlam

[[ADR-0024]] [[t:verifier]] ve [[t:issuer]] kayıtlarına AB ortak veri setini ekledi ve [[t:registration-certificate|kayıt sertifikasını]] (WRPRC)
sonraki adım olarak bıraktı. AB boşluk analizinde (H1, P2) bu madde açık kaldı: [[t:ARF]] konu 44, RPA_02, RPA_06.

AB modelinde:

- **[[t:access-certificate]]** ([[t:WRPAC]]) doğrulayıcının kim olduğunu söyler; konu alanında kurum kimlik numarası
  (ETSI EN 319 412-1 semantik tanımlayıcı, ör. `VATTR-1234567890`) bulunur.
- **Kayıt sertifikası** ([[t:WRPRC]], ETSI TS 119 475 v1.2.1) doğrulayıcının **neyi, hangi amaçla istemek üzere kayıtlı
  olduğunu** söyler. Ulusal kayıt birimi imzalar; `typ` `rc-wrp+jwt`; JAdES B-B imzası; en çok 12 ay geçerli; kullanım başına ayrı
  sertifika.
- Doğrulayıcı bunu [[t:OpenID4VP]] isteğinde `verifier_info: [{"format": "registration_cert", "data": "<jwt>"}]` ile taşır
  (ETSI TS 119 472-2). Kayıt sertifikası AB'de isteğe bağlıdır; kayıt birimi verirse cüzdan doğrular.

Tamga cüzdanı aynı bilgiyi imzalı [[t:trust-list|güven listesinden]] okuyor. Kayıt sertifikası, AB cüzdanlarının Tamga doğrulayıcılarını ve
belge verenlerini kendi bildikleri biçimde tanıyabilmesi için gerekir. Proje yönetimi H1 planını (P2) onayladı ve sıradaki işlere
geçilmesini istedi.

# Karar

## K1 — Kayıt birimi ve imza anahtarı

Tamga, Türkiye adına **geçici kayıt birimidir** ([[t:LOTL]] `roles.registrar`, PROVISIONAL). Kayıt sertifikaları ayrı bir
**kayıt birimi anahtarıyla** imzalanır (liste imza anahtarından ayrı). Anahtarın parmak izi LOTL'de `roles.registrar.signing_keys`
altında yayınlanır; cüzdan kayıt birimi anahtarını buradan tanır (LOTL uygulamaya gömülü parmak iziyle doğrulanmıştır).

## K2 — Üretim: yalnız güven listesindeki kayıttan

Liste yayıncısı her yayında şunları üretir:

| Kimin için | Kaç sertifika | Önemli alanlar |
|---|---|---|
| Doğrulayıcı | her kullanım (`scopes[]`) için bir | `purpose`, `credentials` (vct + istenebilecek alanlar), `privacy_policy`, `intended_use_id` = `scope_id` |
| Belge veren | kurum başına bir | `provides_attestations` (yetkili olduğu türler), `entitlements` |

Ortak alanlar: `name` (ticari ad), `sub_ln` (resmî ad), `sub` (semantik tanımlayıcı), `country`, `registry_uri` (imzalı ulusal
liste adresi), `entitlements` (ETSI TS 119 475 Ek A URI'leri), `srv_description`, `info_uri`, `support_uri`,
`supervisory_authority`, `public_body`, `iat`, `exp`.

- `sub` kaydın `identifiers[]` alanından türetilir: `TR-VKN` → `VATTR-<numara>`, `TR-MERSIS` → `NTRTR-<numara>`.
  **Kimlik numarası olmayan kayıt için sertifika üretilmez** (yayıncı uyarı verir).
- `exp` en çok 12 ay; kullanım ya da kaydın bitiş tarihi daha yakınsa o.
- Aracı üzerinden gelen istek ([[ADR-0017]]) için `intermediary {sub, sname}` doldurulur.
- Sertifikalar `trust.tamga.network/wrprc/` altında yayınlanır (dizin: `wrprc/index.json`). Kişisel veri içermez.

## K3 — Erişim sertifikasında kurum kimlik numarası

Erişim sertifikaları (`pki:issue`) konu alanında `organizationIdentifier` (OID 2.5.4.97) taşır. Değer registration
certificate'ın `sub`'ıyla aynıdır. Geliştirme sertifikaları bu alanı taşımaz; kimlik numarası kayda girildiğinde sertifika
yenilenir.

## K4 — Doğrulayıcı

Doğrulayıcı, isteğin kullanımına ait kayıt sertifikası varsa istek nesnesine
`verifier_info: [{"format": "registration_cert", "data": "<jwt>"}]` ekler. Yoksa istek sertifikasız gider.

**2026-10-13 değişikliği** (aşağıda "Değişiklik"): istek başına tek kayıt sertifikası, `credential_ids` yok, `registrar_dataset`
kullanılmaz.

## K5 — Cüzdan

İstekte `registration_cert` varsa cüzdan sırayla denetler:

1. `typ` `rc-wrp+jwt`; imza `x5c` sertifikasıyla geçerli; bu sertifikanın parmak izi LOTL'deki kayıt birimi anahtarlarından biri.
2. `iat` ≤ şimdi < `exp`.
3. `sub` (aracılı istekte `intermediary.sub`) isteği imzalayan erişim sertifikasındaki `organizationIdentifier` ile aynı.
4. İstenen alanların tamamı sertifikanın `credentials` listesinde. Fazlası **fazla istek** sayılır (onay ekranında uyarı).

1–3'ten biri tutmazsa istek **reddedilir** ve kullanıcıya "kayıt sertifikası geçersiz" gösterilir. Kayıt sertifikası yoksa
ya da geçerliyse cüzdan güven listesi denetimine devam eder. İki kaynak çelişirse daha kısıtlayıcı olan uygulanır.

**2026-10-13 değişikliği** (aşağıda "Değişiklik"): kayıt sertifikası olmayan istekte uyarı ve varsayılan "Paylaşma"; 2028-08-11'den
sonra ret. Yakın alanda kayıt sertifikası `euWrprc` ile gelir.

# Değerlendirilen seçenekler

| Seçenek | Sonuç | Neden |
|---|---|---|
| Kayıt sertifikası üretmemek (AB'de isteğe bağlı) | ret | AB cüzdanları Tamga doğrulayıcılarının neyi istemeye kayıtlı olduğunu bilemez |
| Liste imza anahtarıyla imzalamak | ret | Anahtar ayrımı: liste imzası ile kayıt beyanı ayrı roller |
| Kullanım başına değil, doğrulayıcı başına tek sertifika | ret | TS 119 475 ve TS5 kullanım başına sertifika öngörür |
| Kimlik numarası yokken yer tutucu `sub` | ret | Erişim sertifikası ile eşleşme anlamsız olur; sahte güven üretir |

# Değişmezler

| Kod | Kural |
|---|---|
| WRC1 | Kayıt sertifikası yalnız imzalı güven listesindeki kayıttan üretilir; listede olmayan alan ya da tür sertifikaya girmez. |
| WRC2 | Kayıt sertifikası kayıt birimi anahtarıyla imzalanır; bu anahtar liste imza anahtarından ayrıdır ve LOTL'de yayınlanır. |
| WRC3 | Kayıt sertifikasının geçerliliği en çok 12 aydır ve kaydın ya da kullanımın bitiş tarihini aşmaz. |
| WRC4 | Cüzdan, imzası, süresi ya da erişim sertifikası ile bağı doğrulanamayan kayıt sertifikası taşıyan isteğe veri göndermez. |

# Sonuçlar

- `apps/trust-publisher`: kayıt sertifikası üretimi (`wrprc.ts`), LOTL'de kayıt birimi anahtarı; `ops/gen-pki.ts` kayıt birimi
  anahtarı; `ops/pki-issue.ts --org-id`.
- `@tamga-network/verifier`: `createPresentationRequest({ registrationCert })`; `apps/verify` kullanıma ait sertifikayı ekler.
- `@tamga-network/wallet-core`: kayıt sertifikası doğrulaması; onay ekranında sonuç.
- Pilot öncesi: kayıtlara kimlik numaraları girilir, erişim sertifikaları `organizationIdentifier` ile yenilenir; kayıt birimi
  rolü ulusal makama devredildiğinde anahtar LOTL'de değişir.

# Değişiklik — 2026-10-13 (ilk AB uyum turu)

Uygulama Tüzüğü (AB) 2026/1731, ETSI TS 119 472-2'nin kayıt sertifikası kurallarını değiştirerek bağladı (RO-02…RO-16) ve cüzdanda
kayıt sertifikası doğrulamasını 2028-08-11'den itibaren zorunlu kıldı. K4 ve K5 buna göre değişir; K1–K3 ve WRC1–WRC4 aynen geçerlidir.

**K4 (doğrulayıcı) — yeni metin.**
- Doğrulayıcı her istekte isteğin kullanımına (`scope_id`) ait **tek** kayıt sertifikasını `verifier_info` içinde
  `{"format": "registration_cert", "data": "<jwt>"}` olarak gönderir (RO-13…RO-16). `data` kayıt sertifikasının kendisidir;
  RO-16'daki "base64url" JWT'nin compact biçimi (base64url parçalardan oluşan JWS) olarak okunur, ayrıca kodlanmaz.
- Öğe `credential_ids` **taşımaz**; bir istekte birden çok kayıt sertifikası gönderilmez. Sertifika bütün isteği kapsar; istenen
  belgeler o kullanımın kaydındadır.
- `registrar_dataset` biçimi (kayıt verisinin istekte açıkça gönderilmesi) **kullanılmaz**; tüzük bu yolu kaldırdı (RO-02…RO-12).
- Kullanımın kayıt sertifikası yoksa (ör. kimlik numarası henüz kayda girmemiş doğrulayıcı) istek sertifikasız gider; cüzdan K5'e
  göre davranır.
- Uygulama: paketlerin 0.5.2 sürümü (`credential_ids` kaldırılır).

**K5 (cüzdan) — eklenen kurallar.**
- **Kayıt sertifikası olmayan istek:** cüzdan bugünden onay ekranında ayrı bir uyarı gösterir ("Bu doğrulayıcı kayıt sertifikası
  göndermedi") ve varsayılan seçim **"Paylaşma"**dır; kişi yine de paylaşabilir. Güven listesi denetimi değişmez.
- **2028-08-11'den sonra** kayıt sertifikası olmayan istek **reddedilir** (Uygulama Tüzüğü (AB) 2026/1731'in cüzdanda kayıt
  sertifikası doğrulamasını zorunlu kıldığı tarih). Tarih kodda sabittir; ayarla değiştirilmez.
- **Yakın alan (ISO/IEC 18013-5):** mdoc isteğinde kayıt sertifikası `requestInfo.euWrprc` ile gelir. Cüzdan onu uzaktan akıştaki
  1–4. adımlarla doğrular; 3. adımdaki bağ, okuyucunun kimlik doğrulama sertifikasıyla kurulur. Yakın alanda da uyarı ve
  2028-08-11 kuralı aynıdır. Doğrulayıcı tarafında `euWrprc` gönderimi ve cüzdanda okunması paketlerin 0.6.0 sürümünde.
- Uyarı ve varsayılan "Paylaşma" paketlerin 0.6.0 sürümünde (`wallet-core`); ret tarihi aynı sürümde kodda.

# Değişiklik — 2026-10-19 ([[ADR-0056]])

K5'in 2026-10-13 değişikliğindeki geçiş kaldırıldı: kayıt sertifikası olmayan istek (uzaktan ve yakın alanda) **bugünden reddedilir**;
cüzdan kişiye sormadan durur. 2028-08-11 tarihi ve uyarı + "Paylaşma" yolu yoktur. Cüzdandan cüzdana yakın alan değişmez. Önkoşul:
canlı doğrulayıcıların kayıtlarına kimlik numarası girilir ve yayıncı her kullanım için kayıt sertifikası üretir (K4).

# Değişiklik — 2026-12-04 (belge istemeyen istek)

Yalnız siteye özel takma ad isteyen, hiçbir belge istemeyen istek ([[ADR-0031]]; ör. "Tamga ile giriş yap") bir kullanıma
eşlenmez; K4'ün ilk metniyle sertifikasız gidiyor ve 2026-10-19 değişikliğinden beri cüzdanda reddediliyordu. K4'e eklenir:

- Belge istemeyen istekte doğrulayıcı, kaydının (aracılı istekte asıl doğrulayıcının kaydının) **ACTIVE** olması koşuluyla,
  **şu an geçerli kullanımlarından birinin** kayıt sertifikasını gönderir (kayıt sırasıyla, sertifikası olan ilk kullanım). İstekte
  istenen alan yoktur; her kullanım onu kapsar. Sertifika doğrulayıcının kayıtlı olduğunu kanıtlar; cüzdan K5 1–3'ü aynen uygular.
- Belge isteyip hiçbir kullanıma eşlenmeyen istek bu kurala girmez; bugünkü gibi sertifikasız gider (cüzdan reddeder).
- Cüzdan bu yolda sertifikanın amaç metnini onay ekranında göstermez (sertifika başka bir kullanıma aittir).
- Hiç kullanımı olmayan (yalnız takma adla giriş için kayıtlı) doğrulayıcının sertifikası yoktur; böyle bir kayıt türü ayrı karar
  ister.

# Durum

**Accepted — 2026-09-29.** Proje yönetimi onayıyla (H1 planı, P2). DECISIONS: D-REG-2.

> **Değişiklik (2026-10-13):** K4 ve K5 yukarıdaki "Değişiklik" bölümüne göre değişti (istek başına tek kayıt sertifikası,
> `credential_ids` ve `registrar_dataset` yok; sertifikasız istekte uyarı + "Paylaşma", 2028-08-11'den sonra ret; yakın alanda
> `euWrprc`). Proje yönetimi onayıyla (ilk AB uyum turu, karar 14).

> **Değişiklik (2026-10-19):** K5'in 2028-08-11'e kadarki uyarı geçişi kaldırıldı; sertifikasız istek bugünden reddedilir
> ([[ADR-0056]] K10, D-API-3). Proje yönetimi onayıyla (güvenlik turu 2026-10-19).

> **Değişiklik (2026-12-04):** belge istemeyen (yalnız takma ad) istek, doğrulayıcının geçerli kullanımlarından birinin kayıt
> sertifikasını taşır (K4'e ek; yukarıdaki "Değişiklik — 2026-12-04"). Proje yönetimi onayıyla (güvenlik düzeltme turu 2026-12-04).
