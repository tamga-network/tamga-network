---
document_id: ADR-0103
title: "Yakın alanda okuyucunun doğrulayıcı kaydı imzalı listeden: askıdaki doğrulayıcı çevrimdışı da reddedilir"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-04
last_updated: 2026-12-04
summary: >
  Yakın alanda (QR + Bluetooth) cüzdan okuyucunun erişim sertifikasını listedeki kök CA'lara bağlayarak kabul ediyor, ama okuyucunun
  ait olduğu doğrulayıcı kaydının durumuna bakmıyor. Kayıt sertifikasının durum listesi taze değilse askıya alınmış ya da iptal
  edilmiş bir doğrulayıcı yalnız "durum denetlenemedi" uyarısıyla geçiyor. Karar: cüzdan çekirdeği, cüzdanın zaten tuttuğu imzalı
  listeden okuyucunun doğrulayıcı kaydını bulur ve kayıt ACTIVE değilse isteği reddeder (uzaktan akıştaki denetimin aynısı). İptal
  listesi (CRL) çekilmez; ADR-0087 AR5 aynı kalır. Durum listesi denetlenemezse uyarı kuralı (ADR-0068 WRS4) aynı kalır.
  Kabul: 2026-12-04.
domain: Wallet
related: ["[[ADR-0026]]", "[[ADR-0056]]", "[[ADR-0058]]", "[[ADR-0068]]", "[[ADR-0069]]", "[[ADR-0087]]", "[[SPEC-WALLET-0001]]", "[[SPEC-TRUST-0001]]"]
---

# Kısaca

Doğrulayıcı askıya alınınca bu bilgi imzalı güven listesine hemen girer ve cüzdanda çevrimdışı da durur. Yakın alanda cüzdan bu
bilgiye bugün bakmıyor. Karar: cüzdan bu bilgiye bakar; askıdaki ya da kaydı olmayan okuyucuya veri gitmez.

# Bağlam

- Uzaktan akışta (OpenID4VP) cüzdan çekirdeği doğrulayıcının listedeki kaydını bulur; kayıt ACTIVE değilse isteği engeller
  ([[ADR-0056]]).
- Yakın alanda (ISO 18013-5) okuyucu kendini erişim sertifikasıyla tanıtır ve kayıt sertifikasını ([[ADR-0026]] K5) gönderir.
  Cüzdan sertifikayı iki yoldan kabul eder: parmak izi listedeki etkin bir kayıtta duruyorsa ya da zincir listedeki bir kök CA'ya
  bağlanıyorsa. İkinci yolda doğrulayıcı kaydının durumuna bakılmaz.
- Doğrulayıcı askıya alınınca yayıncı iki şey yapar: kayıt sertifikasını durum listesinde iptal eder ([[ADR-0068]] WRS3) ve erişim
  sertifikasını iptal listesine (CRL) koyar ([[ADR-0087]] AR1). Cüzdan durum listesini ancak tazeyse (24 saat) görür; CRL'i hiç
  çekmez ([[ADR-0087]] K7, AR5: güven imzalı listeden alınır).
- Durum listesi taze değilse (cüzdan bir günden uzun çevrimdışı, önbellek yok) [[ADR-0068]] reddetmeyi değil uyarmayı seçti
  ("çevrimdışı ve yakın alanda gereksiz ret"). Sertifikada durum alanı hiç yoksa uyarı da çıkmaz.
- Bir güvenlik incelemesi (2026-12) gösterdi ki bu yüzden askıya alınmış bir doğrulayıcı, erişim anahtarını ve süresi dolmamış kayıt
  sertifikasını (en çok 12 ay) elinde tuttukça, yakın alanda kayıtlı ve adı doğrulanmış bir taraf gibi görünebilir. Veri yine
  kişinin onayıyla gider.
- Aynı inceleme sertifika geçerlilik süresinin denetlenmediğini de buldu; bu kodda düzeltildi (zincirdeki her sertifika süresi
  içinde olmalı) ve karar gerektirmez.

# Karar

- **K1 — Okuyucunun kaydı listeden.** Cüzdan çekirdeği yakın alan isteğinde okuyucunun ait olduğu doğrulayıcı kaydını, cüzdanın
  tuttuğu imzalı listeden bulur: önce erişim sertifikasının parmak izi; parmak izi bir kayıtta yoksa sertifikadaki kurum kimliği
  (kayıt sertifikasının bağlandığı değer), kayıtların kayıt verisindeki kurum kimlikleriyle eşleştirilir. Kapı aygıtları için
  kapı grubunun bağlı olduğu kayıt kullanılır ([[ADR-0069]]). Birden çok kayıt eşleşirse kayıt bulunmamış sayılır.
- **K2 — Etkin değilse ret.** Kaydın durumu ACTIVE değilse (SUSPENDED, REVOKED, RETIRED gibi) cüzdan isteğe veri göndermez;
  kişiye "bu doğrulayıcının kaydı etkin değil" der. Bu, uzaktan akıştaki denetimin aynısıdır. Kayıt sertifikası taşıyan bir istekte
  okuyucunun kaydı hiç bulunamazsa okuyucu kayıtlı sayılmaz ve istek bugünkü "güvenilmeyen okuyucu sertifikası" kuralıyla reddedilir.
- **K2a — Okuyucu kullanan doğrulayıcının kaydında kurum kimliği zorunlu.** Bugün listede her doğrulayıcının tek bir erişim
  sertifikası parmak izi var; kayıt verisindeki kurum kimliği alanı isteğe bağlı. Bu yüzden kendi okuyucu sertifikasını kullanan
  bir doğrulayıcı, kaydına kurum kimliği yazılmadıkça yakın alanda reddedilirdi. Yakın alanda okuyucu kullanan doğrulayıcının
  kaydında kurum kimliği zorunludur; yayıncı kurum kimliğinin okuyucu sertifikasındaki biçimle aynı yazıldığını denetler (YO4).
- **K3 — Çevrimdışı da çalışır.** Denetim ağ isteği yapmaz; cüzdanın son doğruladığı imzalı liste kullanılır. Liste bayatsa
  bugünkü bayat liste kuralı geçerlidir. Askı, listenin bir sonraki yayınında (aynı yayında, [[ADR-0087]] AR1) bütün cüzdanlara
  ulaşır; uyarı penceresi 12 aydan liste yenileme aralığına iner.
- **K4 — CRL çekilmez.** Erişim sertifikasının iptali CRL ile aynı bilgiyi taşıyan imzalı listeden okunur; [[ADR-0087]] AR5 aynı
  kalır. Kayıt sertifikası durum listesi taze değilse uyarı kuralı ([[ADR-0068]] WRS4) aynı kalır; iptal kesin ret olmayı sürdürür.
- **K5 — Hangi kod değişir.** Cüzdan çekirdeğinin yakın alan denetimi (liste kaynağını ya da kayıt arama işlevini alır, kayıt
  ACTIVE değilse ret), liste yayıncısı (K2a'daki kurum kimliği denetimi), paket belgesi ve testleri (askıdaki kayıt, kaydı olmayan okuyucu, bayat durum listesi). Tamga Wallet yeni
  çekirdek sürümünü alır; onay ekranına yeni ret iletisi eklenir. Cüzdanlar arası paylaşım (okuyucu sertifikası yok) etkilenmez.

# Gerekçe / alternatifler

| Seçenek | Durum | Neden |
|---|---|---|
| Bugünkü hâl: uyarı yeter, gerekçe yazılır | ret | Askı bilgisi cüzdanda dururken kullanılmıyor; uzaktan akışla yakın alan farklı davranıyor |
| Cüzdan erişim sertifikası CRL'ini de çeker | ret | Aynı bilgi imzalı listede; ek ağ isteği ve "hangi doğrulayıcıyla konuşuluyor" sızıntısı; AR5 ve [[ADR-0087]] K7 değişmek zorunda kalır |
| Durum denetlenemezse yalnız kimlik verisi için ret | ret (bugün) | Askıyı yakalamaz, yalnız çevrimdışı kişiyi cezalandırır; K1–K2 sorunu bütün belgeler için çözer |
| **Okuyucunun doğrulayıcı kaydı imzalı listeden, ACTIVE değilse ret (bu karar)** | **kabul** | Ek ağ isteği yok; uzaktan akışla aynı kural; AR5 ve WRS4 korunur |

# Değişmezler

| Kod | Kural |
|---|---|
| YO1 | Yakın alanda cüzdan okuyucunun ait olduğu doğrulayıcı kaydını imzalı listeden bulur; kayıt yoksa ya da ACTIVE değilse veri göndermez. |
| YO2 | Bu denetim ağ isteği yapmaz; cüzdanın son doğruladığı imzalı liste kullanılır. |
| YO3 | Okuyucu sertifikasının listedeki bir köke bağlanması tek başına kayıtlı sayılmak için yetmez; okuyucunun ACTIVE bir doğrulayıcı kaydı olmalı ve zincirdeki her sertifika süresi içinde olmalıdır. |
| YO4 | Yakın alanda kendi okuyucu sertifikasını kullanan doğrulayıcının kaydı, okuyucu sertifikasındaki biçimle aynı kurum kimliğini taşır. |

# Durum

**Accepted — 2026-12-04.** DECISIONS: D-PROX-4. YO1–YO4 bağlayıcıdır. Bir güvenlik incelemesinin (2026-12) bulgusu üzerine
yazıldı; K2a'da kurum kimliği zorunluluğu kabul edildi. Kapatılmış bir kural değişmedi: [[ADR-0068]] WRS4 ve [[ADR-0087]] AR5
aynen geçerlidir. [[SPEC-WALLET-0001]] yakın alan bölümüne ve [[ADR-0068]] seçenekler tablosuna not düşüldü.

Uygulama sırası: cüzdan çekirdeği ve liste yayıncısı (YO4 denetimi), sonraki paket sürümüyle; ardından Tamga Wallet.
