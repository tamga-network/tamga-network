---
document_id: ADR-0102
title: "Kayıt makamı rolü denetimi her ülke listesinde"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-04
last_updated: 2026-12-04
summary: >
  ADR-0093'ün uygulama notuna (K3) göre bir ülke listesi doğrulayıcı kaydını ancak LOTL'daki kayıt makamı rolü etkinse (ACTIVE ya da PROVISIONAL)
  taşıyabilir. Yükleyici bu kuralı bugün yalnız "isteğe bağlı" sayılan listelere uygular; istemci zorunlu listeleri belirtmeden
  birden çok liste yüklediğinde (ek ülke listesi istemek, bir klasördeki bütün listeleri okumak, yükleyiciyi doğrudan çağırmak)
  denetim hiç çalışmaz. Karar: kural, listenin nasıl yüklendiğinden bağımsız olarak her ülke listesine uygulanır; kuralı çiğneyen
  liste yüklenmez, liste zorunluysa yükleme durur. Aynı yerdeki "kurum yalnız kendi listesinin kök CA'sına bağlanır" denetimi de
  her listeye taşınır. Gerçek ağda bugün etkisi yoktur; kural uygulama notundan bağlayıcı kurala çıkar. Kabul: 2026-12-04.
domain: Trust
related: ["[[ADR-0093]]", "[[ADR-0075]]", "[[ADR-0069]]", "[[ADR-0056]]", "[[SPEC-TRUST-0001]]", "[[SPEC-ID-0002]]"]
---

# Kısaca

Bir ülkenin doğrulayıcı kaydedebilmesi LOTL'daki kayıt makamı rolüne bağlıdır. Bu bağ bugün yalnız bazı yükleme biçimlerinde
denetleniyor. Karar: her ülke listesinde, her yükleme biçiminde denetlenir.

# Bağlam

- [[ADR-0093]] cüzdan ve doğrulayıcının birden çok ülke listesini yüklemesini getirdi. Uygulama notu (K3) şöyle der: "isteğe bağlı
  bir liste doğrulayıcıyı ancak LOTL'daki kayıt makamı rolü etkinse taşıyabilir". Amaç, kayıt makamı olmayan bir ülkenin listesinin
  doğrulayıcı uydurmasını ya da başka bir ülkenin doğrulayıcısının adını (alan adı, kapı grubu) gölgelemesini önlemektir.
- Yükleyici bir listeyi yalnız istemci zorunlu listeleri adıyla verdiğinde "isteğe bağlı" sayar. Zorunlu listeler verilmediğinde
  her liste "zorunlu" sayılır ve rol denetimi atlanır. Bu şu durumlarda olur: paket istemcisinin ek ülke listesi istemesi, bir
  klasördeki bütün listelerin okunması, yükleyicinin doğrudan çağrılması (ör. katılım denetimi).
- Bir güvenlik incelemesi (2026-12) gösterdi ki bu yollarda kayıt makamı rolü RESERVED olan bir ülke listesinin imzacısı listeye
  doğrulayıcı kaydı yazarsa, kayıt geçerli görünür ve başka ülkenin doğrulayıcısı belirsiz hâle gelip çözülemez olabilir.
- Bugünkü etki: gerçek ağda yalnız TR listesi ACTIVE ve kayıt makamı rolü var. Sandbox'ta AZ ve KZ listeleri ACTIVE, kayıt makamı
  rolleri RESERVED; imzacıları ağ işleticisindedir. Tamga Wallet ve Tamga Verify denetlenen yolu kullanır. Risk, paketi başka
  biçimde kullanan entegratörler ve ileride katılacak ülkeler içindir.
- LOTL kaydında `roles` nesnesi hiç yoksa rol "etkin değil" sayılır. Gerçek, sandbox ve test kayıt defterlerinde TR'nin kayıt makamı
  rolü PROVISIONAL'dır; kayıt makamı rolü olmayan ülkelerin listeleri doğrulayıcı taşımaz.

# Karar

- **K1 — Her liste denetlenir.** Bir ülke listesi doğrulayıcı kaydı (ve ona bağlı kapı grupları) taşıyorsa, o ülkenin LOTL'daki
  kayıt makamı rolü ACTIVE ya da PROVISIONAL olmalıdır. Bu, listenin zorunlu, isteğe bağlı ya da istemcinin kendi ülke listesi
  olmasından bağımsızdır.
- **K2 — Çiğneyen liste.** Kuralı çiğneyen isteğe bağlı liste yüklenmez; o ülkenin kurumları ve doğrulayıcıları UNKNOWN olur
  (ADR-0093 UL2 ile aynı sonuç). Kuralı çiğneyen zorunlu liste (istemcinin kendi ülkesi dahil) yüklemeyi durdurur: istemci eksik
  ya da şüpheli bir güven kaynağıyla çalışmaz.
- **K3 — Rol nesnesi yoksa.** LOTL kaydında `roles` nesnesi yoksa kayıt makamı rolü etkin değildir. Geriye uyum istisnası
  açılmaz (geliştirme evresinde şemalar yerinde düzeltilir); doğrulayıcı taşıyan bir ülkenin kaydına rol yazılır.
- **K4 — Kök CA bağı da her listede.** Aynı yerde duran "listedeki kurum yalnız o listenin kendi kök CA'sına bağlanır" denetimi de
  her listeye uygulanır. Bugün kazancı küçüktür (liste imzacısı kendi kökünü zaten yönetir), ama iki kural aynı yerde ve aynı
  biçimde çalışır; ileride yanlış okunmaz.
- **K5 — Hangi kod değişir.** Güven paketinin yükleyicisi (rol ve kök denetimi her listede; hata iletileri), paket belgesi (ek ülke
  listesi ve klasörden yükleme için açıklama), yükleyici testleri (ek liste ve klasör yolu için rolü RESERVED liste reddedilir) ve
  gerekirse test verileri. Liste yayıncısı aynı kuralı yayından önce de uygular: rolü etkin olmayan ülkenin listesine doğrulayıcı
  yazılmaz, yayın durur. Cüzdan ve doğrulayıcı servisinde değişiklik yoktur (zaten denetlenen yolu kullanırlar); yeni paket
  sürümüyle gelir.

# Gerekçe / alternatifler

| Seçenek | Durum | Neden |
|---|---|---|
| Bugünkü hâl + belgeye "yalnız isteğe bağlı listede" yazmak | ret | Rol sınırı LOTL'dan gelir; istemcinin listeyi nasıl işaretlediğine bağlı olmamalı. Entegratör farkı bilmeden açık kalır |
| Yalnız ek istenen listelere uygulamak, klasör ve doğrudan çağrıyı bırakmak | ret | Aynı açık iki yolda kalır; kuralın üç farklı davranışı olur |
| **Her listeye uygulamak (bu karar)** | **kabul** | Tek kural, tek davranış; bugün gerçek ağda ve sandbox'ta hiçbir listeyi kırmaz |

# Değişmezler

| Kod | Kural |
|---|---|
| LR1 | Bir ülke listesi doğrulayıcı kaydı ya da kapı grubu taşıyorsa o ülkenin LOTL'daki kayıt makamı rolü ACTIVE ya da PROVISIONAL'dır; bu, listenin nasıl yüklendiğinden bağımsız denetlenir. |
| LR2 | Kuralı çiğneyen isteğe bağlı liste yüklenmez (o ülke UNKNOWN); zorunlu liste yüklemeyi durdurur. |
| LR3 | LOTL kaydında `roles` yoksa kayıt makamı rolü etkin değildir. |
| LR4 | Ülke listesindeki kurum yalnız o listenin kendi kök CA'sına bağlanır; her listede denetlenir. |

# Durum

**Accepted — 2026-12-04.** DECISIONS: D-TRUST-11. LR1–LR4 bağlayıcıdır. Bir güvenlik incelemesinin (2026-12) bulgusu üzerine
yazıldı. [[ADR-0093]] uygulama notundaki (K3) "isteğe bağlı liste" ifadesi bu kurala bağlandı ve [[SPEC-TRUST-0001]] yükleyici
bölümüne not düşüldü.

Uygulama sırası: güven paketi ve liste yayıncısı, sonraki paket sürümüyle.
