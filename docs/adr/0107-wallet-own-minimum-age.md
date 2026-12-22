---
document_id: ADR-0107
title: "Ağdaki bir cüzdan kendi en düşük kullanıcı yaşını belirleyebilir"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-22
last_updated: 2026-12-22
summary: >
  Ağ yaş sınırı koymamayı sürdürür ([[ADR-0043]] K1 değişmez). Değişen yalnız K2'dir: ağda listelenen bir cüzdan, hukuku
  zorunlu kılmasa da kendi en düşük kullanıcı yaşını belirleyebilir. Bu yaş o cüzdanın kendi kuralıdır, ağın kuralı sayılmaz;
  cüzdan onu kullanıcılarına açıkça yazar. Belge verenler ve doğrulayıcılar cüzdanın yaş kuralından bir kişinin yaşı hakkında
  sonuç çıkarmaz. Kabul: 2026-12-22.
domain: Identity
related: ["[[ADR-0043]]", "[[ADR-0042]]", "[[ADR-0032]]", "[[ADR-0098]]"]
---

# Kısaca

Tamga Network yaş sınırı koymaz ve koymayacak. Bu karar yalnız şunu ekler: ağdaki bir cüzdan isterse kendi uygulaması için bir en
düşük yaş (örneğin 13) belirleyebilir ve bunu kullanıcılarına açıkça yazar.

# Bağlam

- [[ADR-0043]] K2'nin ilk metni, ağda listelenen cüzdanların "kendi hukukları başka türlüsünü gerektirmedikçe" yaş sınırı
  koymayacağını söylüyordu.
- Cüzdanı ağ işletmez, cüzdanın kendi işletmecisi işletir ([[ADR-0042]]). Uygulamanın kime yönelik olduğunu işletmeci belirler ve
  uygulama mağazalarına kendisi beyan eder. Hedef kitleye küçük çocukları katmak, mağazada çocuk uygulamalarına özgü ek kuralları
  devreye sokabilir. Bu bir hukuk zorunluluğu değildir; K2'nin ilk metni böyle bir tercihe yer bırakmıyordu.
- Ağın ilk cüzdanı Tamga Wallet en düşük kullanıcı yaşını 13 olarak belirledi ve gizlilik metnine yazdı. K2'nin ilk metniyle bu
  tercih uyuşmuyordu.

# Karar

**K1 — Ağın kuralı değişmez.** Ağ, cüzdanların güven listesine kaydı ve kimlik servisi için asgari yaş koymaz ([[ADR-0043]] K1, YS1).
Bir cüzdanın en düşük yaş belirlemiş olması ya da olmaması listeye kaydını etkilemez.

**K2 — Cüzdan kendi en düşük yaşını belirleyebilir.** [[ADR-0043]] K2'nin yerine geçer: ağda listelenen bir cüzdan, hukuku gerektirdiği
için ya da kendi tercihiyle, uygulamasının en düşük kullanıcı yaşını belirleyebilir. Bu yaş o cüzdanın kendi kuralıdır; ağın kuralı
sayılmaz ve öteki cüzdanları bağlamaz. Belirlemeyen cüzdan için yaş sınırı yoktur.

**K3 — Açıkça yazılır.** Cüzdan belirlediği yaşı ve bu yaşı doğrulayıp doğrulamadığını kullanıcı metinlerinde yazar; sınırı ağın ya da
AB'nin kuralı gibi göstermez.

**K4 — Cüzdanın yaşı kanıt değildir.** Belge veren ya da doğrulayıcı, bir kişinin belli bir cüzdanı kullanmasından yaşı hakkında sonuç
çıkarmaz. Yaş gerekiyorsa yalnız gereken bilgi istenir (ör. `age_over_18`, [[ADR-0032]]); [[ADR-0043]] K3 ve YS2 aynen geçerlidir.

# Gerekçe / alternatifler

| Seçenek | Sonuç | Neden |
|---|---|---|
| K2 olduğu gibi kalsın, cüzdan yaş sınırını kaldırsın | ret | Uygulamanın hedef kitlesini belirlemek işletmecinin işidir; ağ cüzdan işletmez ([[ADR-0042]]). |
| Ağ genelinde 13 yaş sınırı | ret | [[ADR-0043]]'ün gerekçesi sürer: AB çerçevesinde asgari yaş yoktur, sınırı koymak ağın işi değildir. |
| **Ağ sınır koymaz, cüzdan isterse kendi yaşını belirler** | **kabul** | Ağın ilkesi korunur; sorumluluk uygulamayı işletende kalır. |

# Değişmezler

| Kod | Kural |
|---|---|
| YS3 | Ağda listelenen bir cüzdan kendi en düşük kullanıcı yaşını belirleyebilir; bunu kendi kuralı olarak kullanıcı metinlerinde yazar. Ağ bu yaşı kayıt şartı saymaz. |
| YS4 | Bir kişinin belli bir cüzdanı kullanması yaşının kanıtı sayılmaz. |

# Sonuçlar ve açık konular

- Kod ve şema değişikliği gerekmez.
- [[ADR-0043]]'e bu karara giden bir not eklendi; K2 bu kararla okunur, [[ADR-0043]]'ün geri kalanı geçerli kalır.
- Veli onayı konusu [[ADR-0043]]'teki gibi hukuki incelemeye bağlı ayrı bir iştir; bu karar onu çözmez.
- [[ADR-0043]] cüzdanı kullanmanın şartı olarak kimlik doğrulamasını yazar. [[ADR-0098]]'den sonra gerçek ağda kimlik belgesi
  verilmediği için bu cümlenin güncellenmesi ayrıca ele alınır.

# Durum

**Accepted — 2026-12-22.** DECISIONS: D-ID-22.
