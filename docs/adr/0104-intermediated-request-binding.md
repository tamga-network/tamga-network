---
document_id: ADR-0104
title: "Aracılı istekte kayıt sertifikasının asıl doğrulayıcıya bağlanması"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-04
last_updated: 2026-12-04
summary: >
  Aracı doğrulayıcı, hizmet verdiği bir doğrulayıcı adına istek açar ve isteğe o doğrulayıcının aracılı kayıt sertifikasını ekler.
  Cüzdan çekirdeği sertifikanın isteğe bağını yalnız aracının kurum kimliğiyle kurar; sertifikanın asıl doğrulayıcısı ile isteğin
  adına yapıldığı doğrulayıcının aynı olduğunu denetlemez. Aracı, B adına açtığı isteğe A'nın sertifikasını ekleyerek belge verenin
  yalnız A'ya izin veren paylaşım kuralını B için de "izinli" gösterebilir. Karar: cüzdan, asıl doğrulayıcının güven listesindeki
  kimlik numarasından (zaten listede) sertifikanın beklenen kimliğini türetir ve karşılaştırır; uymazsa sertifika bu isteğe ait
  sayılmaz. Kabul: 2026-12-04.
domain: Protocol
related: ["[[ADR-0017]]", "[[ADR-0024]]", "[[ADR-0026]]", "[[ADR-0046]]", "[[ADR-0056]]", "[[ADR-0097]]", "[[SPEC-TRUST-0001]]", "[[SPEC-PROTO-0002]]"]
---

# Kısaca

Bir aracı firma birkaç siteye doğrulama hizmeti veriyorsa, B sitesi adına açtığı isteğe A sitesinin "izin belgesini" ekleyebiliyor.
Cüzdan bunu fark etmiyor ve belge verenin "yalnız A'ya göster" kuralını geçmiş sayıyor. Karar: cüzdan izin belgesindeki sitenin,
isteğin adına yapıldığı siteyle aynı olduğunu güven listesinden denetler.

# Bağlam

- **Aracı modeli.** [[ADR-0017]] K7: aracı doğrulayıcı bir doğrulayıcı adına istek açar (`tamga_on_behalf_of`); cüzdan asıl
  doğrulayıcının kayıtlı adını gösterir ve kapsamı onun kaydına göre denetler. İlişki iki kayıtta da yazılı olmalıdır (asıl
  doğrulayıcı aracıyı, aracı asıl doğrulayıcıyı listeler).
- **Aracılı kayıt sertifikası** ([[ADR-0026]], [[ADR-0097]]): `sub` asıl doğrulayıcının kurum kimliği, `intermediary.sub`
  aracınınkidir. Yayıncı `sub`'ı doğrulayıcının güven listesindeki kimlik numarasından (`identifiers[]`, [[ADR-0024]]) türetir.
- **Sorun.** Bir güvenlik incelemesi (2026-12) gösterdi ki cüzdan çekirdeği aracılı sertifikayı isteğe yalnız `intermediary.sub`
  ile (isteği imzalayan aracının kimliği) bağlıyor; `sub`'ı isteğin adına yapıldığı doğrulayıcıyla karşılaştırmıyor. Sonuç:
  A ve B'ye hizmet veren kayıtlı bir aracı, B adına açtığı isteğe A'nın sertifikasını ekleyebilir. Belge verenin paylaşım kuralı
  ([[ADR-0046]]) yalnız A'ya izin veriyorsa cüzdan bunu B için de "izinli" sayar, kırmızı uyarı ve varsayılan "Paylaşma" görünmez;
  amaç metni ve izinli alanlar da A'nın sertifikasından okunur.
- **Zaten düzeltilen kısım.** Aracının bu sertifikayı kendi adına açtığı isteğe eklemesi artık sayılmıyor (aracılı sertifika
  yalnız bir doğrulayıcı adına yapılan istekte değerlendirilir). Kalan durum yalnız "B adına istek, A'nın sertifikası"dır.
- **Sınır.** Bunu yapabilen yalnız kayıtlı, iki tarafça da listelenmiş bir aracıdır; kişi yine onay verir. Risk düşük ama paylaşım
  kuralının amacını boşa çıkarır.

# Karar

Seçilen seçenek **A — cüzdan beklenen kimliği güven listesinden türetip karşılaştırır**:

- **K1.** Aracılı istekte cüzdan çekirdeği, asıl doğrulayıcının güven listesi kaydındaki kimlik numarasından (`identifiers[]`) yayıncının
  kullandığı kuralla beklenen kurum kimliğini türetir. Kayıt sertifikasının `sub`'ı buna eşit değilse sertifika bu isteğe ait
  sayılmaz: kayıt sertifikası denetimi geçersizdir ve istek reddedilir ([[ADR-0056]] K10).
- **K2.** Asıl doğrulayıcının kaydında kimlik numarası yoksa aracılı sertifika kabul edilmez (yayıncı zaten böyle kayda sertifika
  üretmez).
- **K3.** Türetme kuralı tek yerde tutulur: yayıncı ve cüzdan çekirdeği aynı işlevi kullanır (ortak pakette).
- **K4.** Güven listesinin biçimi aynı kalır: alan zaten listede ve imzalıdır.

**Değişecek kod:** `@tamga-network/wallet-core` (doğrulayıcı kaydı türüne kimlik numarası; aracılı sertifika
bağında `sub` karşılaştırması; paylaşım kuralı değerlendirmesi aynı sonucu kullanır), türetme işlevinin yayıncıdan ortak bir pakete
taşınması, testler; [[SPEC-PROTO-0002]] kayıt sertifikası bölümüne bir satır. Kapatılmış hiçbir kural değiştirilmez; mevcut kurala
(sertifika isteğe ait olmalı) eksik bir denetim eklenir.

# Gerekçe / alternatifler

| Seçenek | Durum | Neden |
|---|---|---|
| **A — Kimliği listeden türet, karşılaştır** | **kabul** | Liste biçimi aynı kalır; ARF aracı modeli korunur; açık tamamen kapanır |
| B — Bugünkü gibi; karşılıklı listeleme yeter ([[ADR-0017]] K7) | ret | Kodda değişiklik yok; aracı hesap verebilir ama paylaşım kuralı aracının hizmet verdiği her doğrulayıcıya sızar |
| C — Aracılı istekte hassas türler ya da kısıtlı paylaşım kurallı belgeler hiç verilmez | ret | Açığı kapatır ama aracı modelini daraltır; meşru aracılı kullanım da kesilir |
| D — Asıl doğrulayıcının kimliği aracının erişim sertifikasına ya da isteğe yazılır | ret | Yeni alan ve sertifika profili ister; A aynı sonucu var olan veriyle verir |

# Değişmezler

| Kod | Kural |
|---|---|
| IB1 | Aracılı kayıt sertifikası yalnız `sub`'ı isteğin adına yapıldığı doğrulayıcının güven listesindeki kimlik numarasından türetilen kimliğe eşitse o isteğe ait sayılır. |
| IB2 | Kimlik numarası olmayan doğrulayıcı adına yapılan aracılı istekte kayıt sertifikası geçersizdir. |

# Durum

**Accepted — 2026-12-04.** DECISIONS: D-REG-8. IB1–IB2 bağlayıcıdır. Bir güvenlik incelemesinin (2026-12) bulgusu üzerine
yazıldı; seçenek A kabul edildi. Kapatılmış bir kural değişmedi; mevcut kurala (sertifika isteğe ait olmalı) eksik denetim eklendi.

Uygulama sırası: türetme işlevi ortak pakete, ardından cüzdan çekirdeğinin bir sonraki sürümü ve testler.
