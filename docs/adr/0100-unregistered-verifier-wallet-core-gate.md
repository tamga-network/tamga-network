---
document_id: ADR-0100
title: "Kayıt sertifikası olmayan doğrulayıcı: ret cüzdan çekirdeğinin onay kapısında"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-04
last_updated: 2026-12-04
summary: >
  Kural, kayıt sertifikası olmayan sunum isteğinin kişiye sorulmadan reddedilmesidir (ADR-0056 K10/MR5). Ancak cüzdan
  çekirdeğinin onay kapısı (`checkRp`) güven listesinde olmayan doğrulayıcıya da onay verir; ret, cüzdanın ayrıca yaptığı bir
  denetime kalır. Tamga Wallet bu denetimi yapıyor; çekirdeği kullanan başka bir cüzdan, kurulum rehberini izlerse yapmıyor.
  Karar: ret çekirdeğin kendisine taşınır (yakın alan yolunda olduğu gibi); onay, isteğe bağlı geçerli bir kayıt sertifikası
  denetimi olmadan verilmez; atlamak yalnız açık bir "denetleme" değeriyle, yerel geliştirmede mümkündür. Kabul: 2026-12-04.
domain: Wallet
related: ["[[ADR-0056]]", "[[ADR-0026]]", "[[ADR-0017]]", "[[ADR-0046]]", "[[SPEC-PROTO-0002]]", "[[SPEC-WALLET-0001]]"]
---

# Kısaca

Kayıtsız bir doğrulayıcıya kişisel veri gitmemeli; kural bunu zaten söylüyor. Ama bu kuralı uygulayan denetim, açık kaynak cüzdan
çekirdeğinin içinde değil, onu kullanan uygulamada. Tamga Wallet denetimi yapıyor; başka bir cüzdan yapmayı unutursa kural
işlemez. Karar: denetim çekirdeğin içine alınır, unutmak "red" anlamına gelir.

# Bağlam

- **Kurallar.** [[ADR-0056]] K8: cüzdan yalnız `checkRp`'nin verdiği onayla sunum yapar; güven listesinde olmayan doğrulayıcıya
  uyarıyla paylaşım onaylıdır ([[SPEC-PROTO-0002]] PV2). [[ADR-0056]] K10/MR5: kayıt sertifikası olmayan istek (cüzdandan cüzdana
  yakın alan dışında) kişiye sorulmadan reddedilir. [[ADR-0056]] MR1: kabul kararını etkileyen bir denetimi unutmak red demektir.
- **"Kayıtsız" iki anlamda.** (1) Güven listesinde kaydı yok (K8: kırmızı uyarı, kişi karar verir). (2) Geçerli kayıt sertifikası
  yok (K10: kişiye sorulmadan ret). Kayıt sertifikasını yalnız listedeki kayıt kurumu verir; listede olmayan doğrulayıcının çoğunun
  sertifikası da yoktur.
- **Sorun.** Bir güvenlik incelemesi (2026-12) gösterdi ki çekirdeğin uzaktan (OpenID4VP) ve tarayıcı (ISO 18013-7 Ek C) yollarında
  onay kapısı kayıt sertifikasına bakmaz: listede olmayan doğrulayıcıya onay verir. K10 ancak cüzdan ayrıca kayıt sertifikası
  denetimini çağırıp sonucuna uyarsa işler. Çekirdeğin cüzdan kurulum rehberi bu adımı göstermiyor; rehberi izleyen bir cüzdan
  kendinden imzalı sertifikalı bir sahte doğrulayıcıya, kişi uyarıya rağmen onaylarsa, kimlik alanlarını gönderebilir. Yakın alan
  yolunda ise çekirdek bunu kendi içinde reddeder.
- **Tamga Wallet bugün.** Sertifikasız isteği kişiye sormadan reddeder (K10 uygulanıyor). Kırmızı "kayıtsız doğrulayıcı" uyarısı
  yalnız dar bir durumda görünür: listede kaydı olmayan ama listedeki bir kayıt kurumunun geçerli sertifikasını taşıyan istek.
- Ağ henüz pilot öncesidir; çekirdeği kullanan dış cüzdan bilinmiyor. Kırıcı paket değişikliği bu evrede serbesttir.

# Karar

Seçilen seçenek **B — çekirdek varsayılan olarak reddeder**:

- **K1 — Onay, kayıt sertifikası denetimine bağlanır.** Uzaktan ve Ek C yollarında `checkRp` (ya da `respond`) bu isteğe ait,
  geçerli ve imzalayan erişim sertifikasına bağlanmış bir kayıt sertifikası denetimi sonucu olmadan onay vermez. Sonuç geçersizse
  (sertifika yok, süresi dolmuş, iptal edilmiş, imzalayana bağlanamıyor) onay yoktur ve neden döner (`registration_missing` vb.).
  Yakın alan yolu bugün zaten böyledir; cüzdandan cüzdana yakın alan istisnası aynen kalır.
- **K2 — Atlamak yalnız açıkça.** Denetimi atlamak yalnız açık bir "denetleme" değeriyle mümkündür ([[ADR-0056]] MR1 kalıbı);
  bu değer yalnız yerel geliştirme ve testler içindir, mağaza sürümünde kullanılmaz.
- **K3 — Listede olmayan ama sertifikalı istek.** Geçerli kayıt sertifikası taşıyan, güven listesinde kaydı olmayan istek bugünkü
  gibi kırmızı uyarıyla kişiye sorulur (K8/PV2 aynen kalır).
- **K4 — Rehber.** Cüzdan kurulum rehberi kayıt sertifikası denetimini akışın zorunlu adımı olarak gösterir.

**Değişecek kod:** `@tamga-network/wallet-core` (onay kapısı denetim sonucunu ister; uzaktan ve Ek C yanıt işlevleri),
testler ve örnekler, cüzdan kurulum rehberi, [[SPEC-PROTO-0002]] §7.5 notu; çekirdeğin bir sonraki (kırıcı) sürümü. Tamga Wallet
davranışı aynı kalır; yalnız yeni çekirdek sürümüne uyarlanır. Değişecek kural: [[ADR-0056]] K8 metni ("kayıtsız doğrulayıcıya
uyarıyla paylaşım onaylıdır" → yalnız geçerli kayıt sertifikası varsa).

# Gerekçe / alternatifler

| Seçenek | Durum | Neden |
|---|---|---|
| A — Bugünkü gibi; ret uygulamanın işi, rehber düzeltilir | ret | Kodda değişiklik yok ama MR1'e aykırı kalır: denetimi unutan cüzdan sessizce paylaşır |
| **B — Çekirdek varsayılan olarak reddeder, atlamak yalnız açıkça** | **kabul** | K10 tek yerde ve her cüzdanda uygulanır; yakın alanla aynı kalıp; Tamga Wallet'ın davranışı aynı kalır |
| C — B'ye ek: kimlik ve sağlık gibi hassas türler yalnız listede kayıtlı doğrulayıcıya | ret (şimdilik) | K3'teki dar durumu da kapatır ama tür listesi yeni bir kural ister; gerçek ağda kimlik belgesi bugün verilmiyor. İstenirse ayrı karar |
| D — Listede olmayan her istek reddedilir (uyarı yolu kalkar) | ret | Başka bir listedeki kayıtlı doğrulayıcıyı da keser; PV2'yi kaldırır |

# Değişmezler

| Kod | Kural |
|---|---|
| UR1 | Cüzdan çekirdeği uzaktan ve Ek C yollarında, isteğe ait geçerli bir kayıt sertifikası denetimi sonucu olmadan sunum onayı vermez (cüzdandan cüzdana yakın alan hariç). |
| UR2 | Kayıt sertifikası denetimini atlamak yalnız açık bir değerle mümkündür; bu değer yayımlanan cüzdan sürümlerinde kullanılmaz. |
| UR3 | Güven listesinde kaydı olmayan ama geçerli kayıt sertifikası taşıyan istek kırmızı uyarıyla kişiye sorulur. |

# Durum

**Accepted — 2026-12-04.** DECISIONS: D-API-4. UR1–UR3 bağlayıcıdır. Bir güvenlik incelemesinin (2026-12) bulgusu üzerine
yazıldı; seçenek B kabul edildi. [[ADR-0056]] K8'in "kayıtsız doğrulayıcıya uyarıyla paylaşım onaylıdır" hükmü bu kararla
daraldı: uyarıyla paylaşım yalnız geçerli bir kayıt sertifikası varsa (UR3).

Uygulama sırası: çekirdeğin bir sonraki (kırıcı) sürümü, testler, örnekler ve cüzdan kurulum rehberi; Tamga Wallet aynı sürümle
uyarlanır.
