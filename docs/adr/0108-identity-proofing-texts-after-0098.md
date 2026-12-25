---
document_id: ADR-0108
title: "Kimlik doğrulama metinlerinin ADR-0098 sonrası hâle getirilmesi"
status: Proposed
review_status: Draft
version: 0.1.0
created: 2026-12-25
last_updated: 2026-12-25
summary: >
  TASLAK — kabul edilmedi. [[ADR-0098]] gerçek ağda kimlik belgesini ve sağlayıcılı uzaktan kimlik doğrulamayı kaldırdı, ama
  kimlik doğrulama şartnamesi, Kimlik kural kitabı ve [[ADR-0043]] eski yolu hâlâ şimdiki zamanda anlatıyor. Öneri: (K1)
  [[ADR-0043]] K1'in "şart kimlik doğrulamasıdır" cümlesi kalkar, cüzdan kimlik belgesi olmadan kurulur ve kullanılır; (K2)
  bugün uygulanacağı bir sağlayıcı bağlantısı olmayan sekiz kural askıya alınır, silinmez, kodları yeniden kullanılmaz; yasaklar
  ve veri koruma kuralları yürürlükte kalır; (K3) şartname ve kural kitabında bu bölümler "tasarım (bugün yalnız sandbox)" diye yeniden
  yazılır, bugünkü gerçek ağ akışı öne alınır; (K4) daha önce verilmiş, süresi dolmamış kimlik belgeleri için geçerli kalan
  kurallar tek yerde sayılır.
domain: Identity
related: ["[[ADR-0098]]", "[[ADR-0043]]", "[[ADR-0107]]", "[[ADR-0011]]", "[[ADR-0020]]", "[[ADR-0033]]", "[[ADR-0083]]", "[[ADR-0089]]", "[[SPEC-ID-0003]]", "[[FW-RB-0001]]", "[[FW-RB-0003]]", "[[FW-RB-0005]]"]
---

# Kısaca

Gerçek ağda bugün kimlik belgesi verilmiyor ve kimlik servisi hiçbir kimlik doğrulama sağlayıcısına bağlı değil ([[ADR-0098]]).
Buna karşın üç belge eski yolu bugün işliyormuş gibi anlatıyor. Bu taslak hangi cümlenin kalkacağını, hangi kuralın askıya
alınacağını ve hangisinin yürürlükte kalacağını tek tek sayar. Kabul edilene kadar hiçbir kural değişmiş sayılmaz.

# Bağlam

[[ADR-0098]] (kabul 2026-11-25) beş şeye karar verdi: sağlayıcıyla konuşan kod ve ayarlar kaldırılır (K1); gerçek ağda kimlik
belgesi, takma ad tohumu ve sürücü belgesi bilgisi verilmez, daha önce verilmiş kimlik belgeleri süreleri dolana kadar geçerli kalır
(K2); sandbox'ta tek yol örnek kişidir (K3); çip yolu kapalı kalır (K4); cüzdan kimlik belgesi olmadan kurulur ve kullanılır, kurum
belgeleri bu süre içinde yalnız kimlik gerektirmeyen yollarla verilir (K5).

Karardan sonra ilgili belgelere tarihli notlar eklendi, ama gövde metinleri yerinde kaldı. Okur notu atlayıp gövdeyi okursa yanlış
sonuca varır. [[SPEC-ID-0003]]'ün 2026-11-25 tarihli notu ayrıca "§3'ün genel kuralları bir sağlayıcı kullanan her belge veren için
geçerli kalır" der; oysa bugün ne kimlik servisi ne de başka bir belge veren bir sağlayıcıya bağlıdır (`ADR-0098/IDR1`, IDP3). K2 bu
cümlenin yerine geçer. Eski yolu şimdiki zamanda anlatan yerler:

**[[SPEC-ID-0003]] (kimlik doğrulama şartnamesi) — 11 yer**

| # | Yer | Bugünkü metin ne diyor |
|---|---|---|
| 1 | Ön bilgi özeti | Şartnamenin konusunu "uzaktan kimlik doğrulama sağlayıcısı entegrasyonunun protokol düzeyi kuralları" diye sayar |
| 2 | §1 tablo, T2 satırı | (a) yolu olarak "lisanslı uzaktan kimlik doğrulama"yı ve yer olarak sağlayıcıyı gösterir |
| 3 | §1 ETSI TS 119 461 notu | "Bugünkü belge fotoğrafı yolu" der; bu yol bugün yoktur |
| 4 | §2 akış çizimi | Sağlayıcıda oturum açma, belge ve özçekim sayfası, geri dönüş ve bildirim adımlarını bugünkü akış diye çizer |
| 5 | §7 hata tablosu | Sağlayıcı kesintisi, bildirim imzası ve bildirimin gelmemesi satırları |
| 6 | §9 giriş paragrafı | "Uzaktan kimlik doğrulama Tamga'nın kimlik servisinde yapılır ve sonucu bir belge olarak cüzdana verilir" |
| 7 | §9 tablo | "Seviye", "Veri sorumlusu" (sağlayıcıda oturum silme ve saklama hedefi), "Webhook" ve "Yaş" satırları; "Uygulama" satırı; `issuing_country` notu |
| 8 | §9.1 silme isteği | "Etki" ve "Yanıt" satırları sağlayıcıdaki oturumun silinmesini bugünkü adım olarak yazar |
| 9 | §9.3 sürücü belgesi bilgisi | Giriş cümlesi ile "Akış", "Sağlayıcıdan okunan" ve "Ret" satırları |
| 10 | Güvenlik ve mahremiyet notları | 2. ve 3. madde (sağlayıcı kişinin belgesini ve yüzünü görür; beklenen ad, soyad ve doğum tarihi sağlayıcıya verilir) |
| 11 | Açık konular | 3. madde (ikinci sağlayıcı bağdaştırıcısı) ve 4. maddenin ikinci yarısı (sağlayıcının küçükler için sınırı) |

**[[FW-RB-0003]] (Kimlik kural kitabı) — 3 yer**

| # | Yer | Bugünkü metin ne diyor |
|---|---|---|
| 1 | §4.2 "Ön koşul" satırı | Kimlik belgesinin ön koşulunu §4.3'teki kimlik doğrulaması olarak yazar |
| 2 | §4.3 tablo ve "Kurallar" paragrafı | İlk satır belge, canlılık ve yüz yoludur; paragraf sağlayıcının karar ucunu, bildirimini ve kesintisini bugünkü kural diye anlatır |
| 3 | §4.3 son paragraf | "Şart geçerli bir kimlik belgesiyle kimlik doğrulamasıdır" |

**[[ADR-0043]] (yaş sınırı yok) — 6 yer**

| # | Yer | Bugünkü metin ne diyor |
|---|---|---|
| 1 | Ön bilgi özeti | "Cüzdanı ağda kullanmanın şartı geçerli bir kimlik belgesiyle kimlik doğrulamasıdır" |
| 2 | "Kısaca" | Aynı şart |
| 3 | Bağlam, 2. madde | "Ağda bir cüzdanı kullanmak … kimlik doğrulaması gerektirir" |
| 4 | K1, son cümle | "Şart, geçerli bir kimlik belgesiyle kimlik doğrulamasıdır" |
| 5 | Gerekçe tablosu, kabul satırı | "Şart kimlik doğrulamasıdır" |
| 6 | "Sonraki iş — sağlayıcı sınırı" | Bağlı bir sağlayıcının küçükler için sınırının teyit edileceğini yazar |

[[FW-RB-0001]] (Tamga Rulebook) gövdesinde ayrı bir anlatım yoktur; yalnız kural satırları vardır (RB-AP-23, RB-AP-ID-01…13,
RB-RP-ID-01). Bunların durumu K2'de sayılır.

Proje yönetiminin yönü: kimliği devlet ya da devletin yetkilendirdiği kurum verir; o yol açılana kadar belgeler bugünü doğru
anlatmalı, eski yolun kuralları da kaybolmamalıdır.

# Önerilen karar

**K1 — [[ADR-0043]] K1'in şart cümlesi kalkar.** "Şart, geçerli bir kimlik belgesiyle kimlik doğrulamasıdır" cümlesi ve aynı
şartı yineleyen cümleler (Bağlam'daki [[ADR-0043]] 1–5, [[SPEC-ID-0003]] §9 "Yaş" satırı, [[FW-RB-0003]] §4.3 son paragraf)
yürürlükten kalkar. Yerine geçen kural: cüzdan kimlik belgesi olmadan kurulur ve kullanılır ([[ADR-0098]] K5). Ağ yaş sınırı
koymaz; bu kural aynen kalır ([[ADR-0043]] K1'in ilk cümlesi, K3, YS1, YS2). Ağdaki bir cüzdan kendi en düşük kullanıcı yaşını
belirleyebilir ([[ADR-0107]] K2, YS3, YS4). [[ADR-0043]]'ün "sağlayıcı sınırı" sonraki işi kapanır: bağlı bir sağlayıcı yoktur
(`ADR-0098/IDR1`); bir sağlayıcıyı ya da gerçek bir kimlik yolunu açan karar küçükler için koşulu kendisi yazar. Veli onayı
sonraki işi açık kalır.

**K2 — Bugün uygulanacağı bir sağlayıcı bağlantısı olmayan kurallar askıya alınır.** "Askıda" şu demektir: kuralın metni ve kodu belgede kalır, kod
başka bir kural için yeniden kullanılmaz; kural bugün uygulanmaz, çünkü uygulanacağı bir sağlayıcı bağlantısı yoktur. Askı bir
yasağı gevşetmez: bir sağlayıcıyı ya da gerçek bir kimlik yolunu yeniden bağlamak yine ayrı bir karar ister (`ADR-0098/IDR1`,
`IDR2`) ve o karar askıdaki kuralları ya yeniden yürürlüğe alır ya da değiştirir. Ölçüt tektir: kuralın bugün uygulanacağı bir şey var mı?
Kurallar üç kümeye ayrılır:

| Küme | Kodlar | Durum |
|---|---|---|
| (a) Canlı bir sağlayıcı bağlantısının işleyişi (beklenen kimlik bilgisi, bildirim, karar ucu, ret ve kesinti, ayar) | [[SPEC-ID-0003]] §3: IP3, IP6, IP7, IP8, IP9, IP10 · §8: IDP5, IDP8 | **Askıda** (8 kural) |
| (b) Yasaklar ve veri koruma kuralları | [[SPEC-ID-0003]] §3: IP1, IP2, IP4, IP5, IP11 · §8: IDP1, IDP2, IDP3, IDP4, IDP6, IDP7, IDP9, IDP10, IDP11 · [[FW-RB-0001]]: RB-AP-23, RB-AP-ID-01, RB-AP-ID-02, RB-AP-ID-03, RB-RP-ID-01 | **Yürürlükte**; askıya alınmaz |
| (c) Tür kuralları | [[FW-RB-0001]]: RB-AP-ID-04…RB-AP-ID-13 | **Yürürlükte**; gerçek ağda yeni belge verilmediği için (`ADR-0098/IDR2`) yalnız daha önce verilmiş belgelere ve sandbox'a uygulanır |

(b) kümesinde üç kural bir sağlayıcıya bağlıdır ve bugün şöyle uygulanır: IP2 ve IDP6 (sağlayıcıya yalnız opak referans gider)
sandbox'ın örnek kişi sağlayıcısında; IP5 (sağlayıcıdaki saklama süresi) kaldırılan sağlayıcıda daha önceki oturumlardan kalan
veri için, ilişki sonlanana kadar. IP4 ve RB-AP-23 daha önce verilmiş belgelerin sonuç özetleri için geçerlidir.

Sandbox'ın örnek kişili akışı için işaretler: (a) kümesinden IP7 ile IDP5'in "karar, karar ucundan teyit edilir" yarısı ve IP10
(bağdaştırıcı arayüzü) sandbox'ta örnek kişi sağlayıcısıyla uygulanır; kalanların sandbox'taki karşılığı yeniden yazım sırasında
tek tek işaretlenir. (b) ve (c) kümeleri sandbox'ta aynen uygulanır (aydınlatma ve açık rıza, kişi alanlarını saklamama, kimlik numarasının yalnız kimlik
belgesinde taşınması, kopyalar, iptal). Sandbox'ta gerçek kişinin belgesi ya da yüzü işlenmez (`ADR-0098/IDR3`).

Sürücü belgesi bilgisi (DL1…) ve çip yolu (CV1…) kuralları bu kararın kapsamı dışındadır; durumları [[ADR-0098]] K2 ve K4'te
yazılıdır. [[SPEC-ID-0003]] §4, §5 ve §6 kod taşımaz; §4 ve §5 bugün de "tarihsel" diye işaretlidir ve öyle kalır, §6 arayüzü sandbox'ta
kullanıldığı için kalır.

**K3 — Şartname ve kural kitabı yeniden yazılır.** Bağlam'da sayılan yerler şu düzenle yeniden yazılır:

1. Öne bugünkü gerçek ağ akışı gelir: kimlik servisi gerçek ağda yeni belge olarak yalnız iletişim belgelerini verir
   ([[FW-RB-0005]]); bunun dışında yalnız mağaza inceleme kodu yolu ([[ADR-0033]]) ve daha önce verilmiş kimlik kayıtlarının
   kopya yenilemesi ([[ADR-0089]] K3) çalışır. Kurum belgeleri kimlik gerektirmeyen yollarla verilir (PIN'li teklif ve bilet, [[ADR-0098]] K5); kimliğe bağlı teklif ve kişinin başlattığı
   sorgu yolu ([[ADR-0020]] K3, K4) yalnız sandbox'ta çalışır.
2. Sağlayıcılı uzaktan doğrulamayı ve kimlik belgesi akışını anlatan bölümler "tasarım (bugün yalnız sandbox)" başlığı altına
   alınır ve geçmiş ya da koşullu kiple yazılır.
3. Askıdaki kurallar tablolarında "askıda" diye işaretlenir (K2); metinleri aynen korunur.
4. Bölüm numaraları ve kodlar korunur; başka belgelerdeki atıflar bozulmaz.

Bu bir metin düzeltmesidir: kimlik servisinin, cüzdanın ya da doğrulayıcının davranışı aynı kalır; kod değişikliği gerekmez.

**K4 — Daha önce verilmiş kimlik belgeleri için geçerli kalan kurallar.** Gerçek ağda [[ADR-0098]]'den önce verilmiş, süresi
dolmamış kimlik belgeleri için şu kurallar yürürlüktedir ve yeniden yazılan metinde tek yerde sayılır:

1. **Geçerlilik.** Belge, kimlik kaydının bitişine kadar geçerlidir; kayıt yenilenmez ([[ADR-0098]] K2). Kaydın kopyalarının
   teknik yenilemesi ([[ADR-0089]] K3) kayıt bitişine kadar sürer; kimlik doğrulama yeniden yapılmaz.
2. **Veri sorumluluğu.** Bu veri için veri sorumlusu ağdır ([[ADR-0011]] K4, [[FW-RB-0003]] §4.4).
3. **Görüntü saklamama.** Belge görüntüsü, özçekim, video ve OCR ham verisi saklanmaz; belge verildikten sonra kişi alanları
   tutulmaz (IP4, IDP4, IDP9, RB-AP-23, RB-AP-ID-03).
4. **Silme talebinde iptal.** Kişinin silme isteği kaydın bütün kopyalarını iptal eder, kaydı ve ona bağlı günlük satırlarını
   siler ([[SPEC-ID-0003]] §9.1). Sağlayıcıdaki oturumun silinmesi artık servis üzerinden istenemez; yanıtta bu `provider:
   "partial"` olarak görünür. **Öneri (yeni):** sağlayıcıda kalan verinin silinmesi, sağlayıcıyla hesap ve sözleşme ilişkisi
   sonlandırılırken ([[ADR-0098]] K1) proje yönetimince istenir; bugün bunu yazan bir kural yoktur.
5. **Zaman temelli imha.** Süresi dolan ya da iptal edilen kayıt en geç 30 gün sonra, olay günlüğü satırları 365 gün sonra
   silinir ([[SPEC-ID-0003]] §9 "Veri sorumlusu" satırı).
6. **İptal ve bağlı belgeler.** Cüzdan birimi iptal edilince kayda bağlı kopyalar en geç 24 saat içinde iptal edilir
   (RB-AP-ID-12); kimlik türlerinde askı yoktur, iptal kalıcıdır (RB-AP-ID-13); bağlı sürücü belgesi bilgisi kimlik belgesiyle
   birlikte iptal edilir ya da silinir (RB-AP-ID-10).
7. **Kimlik numarası.** Ulusal kimlik numarası yalnız kimlik belgesinde ve seçici açıklamayla taşınır; alan kurum eşleştirme
   anahtarlarını saklamaz ve günlüğe yazmaz (IDP10, RB-AP-ID-04, RB-RP-ID-01).
8. **Doğrulama.** Güven listesindeki kimlik servisi kaydı yerinde kalır; süresi dolmamış belgeler doğrulanmaya devam eder
   ([[ADR-0098]] K2).

# Gerekçe / alternatifler

| Seçenek | Sonuç | Neden |
|---|---|---|
| Hiçbir şey yapmamak (tarihli notlar yeter) | ret | Gövde ile not çelişiyor; okur gerçek ağda uzaktan kimlik doğrulama yapıldığını sanabilir. [[ADR-0043]]'ün şart cümlesi [[ADR-0098]] K5 ile açıkça çelişiyor |
| Sağlayıcı kurallarını silmek | ret | Kodlar başka belgelerde anılıyor; silinen kod yeniden kullanılabilir ve eski atıflar yanlış kurala gider. Gerçek bir kimlik yolu açılırsa aynı kurallar (bildirim imzası, karar ucundan teyit, opak referans) yeniden gerekir |
| Bütün kimlik kurallarını topluca askıya almak | ret | Yasaklar ve veri koruma kuralları da askıya girerdi; bunlar daha önce verilmiş belgeler ve sandbox için bugün de gereklidir |
| **Yalnız bugün uygulanacağı bir sağlayıcı bağlantısı olmayan kuralları askıya almak, metni bugüne göre yeniden yazmak** | **önerilen** | Belgeler bugünü doğru anlatır; kurallar ve kodlar kaybolmaz; yasaklar gevşemez |

# Önerilen kurallar (kabul edilirse bağlayıcı tabloya taşınır)

| Kod | Kural |
|---|---|
| IDT1 | Cüzdan kimlik belgesi olmadan kurulur ve kullanılır; ağ, cüzdanı kullanmak için kimlik doğrulaması şartı koymaz. |
| IDT2 | Askıya alınan bir kural silinmez ve kodu yeniden kullanılmaz; yalnız bir sağlayıcıyı ya da gerçek bir kimlik yolunu açan karar onu yeniden yürürlüğe alır ya da değiştirir. |
| IDT3 | Askı, yasakları ve veri koruma kurallarını kapsamaz: kimlik doğrulama yalnız kimlik servisinde yapılır, görüntü ve ham veri saklanmaz, kimlik numarası yalnız kimlik belgesinde taşınır. |
| IDT4 | Daha önce verilmiş kimlik belgesi kimlik kaydının bitişine kadar geçerlidir; kişinin silme isteği bütün kopyalarını iptal eder ve kaydı siler. |

# Uygulama sırası (kabulden sonra)

1. [[ADR-0043]]: K1 ve şartı yineleyen yerler için tarihli not (karar metni yerinde kalır); "sağlayıcı sınırı" sonraki işine
   kapanış notu; 2026-12-25 tarihli durum notundaki atıf bu karara çevrilir.
2. [[SPEC-ID-0003]]: ön bilgi özeti, §1 (T2 satırı ve ETSI notu), §2, §3 ve §8 (askı işaretleri), §7, §9 ve tabloları, §9.1,
   §9.3, güvenlik ve mahremiyet notları, açık konular 3 ve 4; K4 listesi §9'a eklenir.
3. [[FW-RB-0003]]: §4.2 "Ön koşul" satırı, §4.3 (tablo, kurallar paragrafı, yaş paragrafı), §4.4 (K4 ile aynı sözler).
4. [[FW-RB-0001]]: kural satırları aynen kalır; RB-AP-ID-01 ve RB-AP-23 için "bugün bağlı sağlayıcı yok" notu.
5. İngilizce ve Azerbaycanca çeviriler; ARF sitesinin İngilizce sayfaları ve yayın arşivi.
6. Kural dizini yeniden üretilir; değişiklik günlüğü ve karar kütüğü güncellenir.

# Kararı bekleyen sorular (proje yönetimi)

1. K4 madde 1: [[ADR-0098]] K2 "yenilenmez" der; bugünkü uygulamada kaydın kopyaları kayıt bitişine kadar yenilenir, kayıt
   yenilenmez. Bu okuma doğru mu, yoksa kopya yenilemesi de dursun mu?
2. K4 madde 4: sağlayıcıda kalan oturum verisinin silinmesi nasıl izlenecek (sözleşme kapanışında toplu silme mi, kişi isteğinde
   tek tek mi)?
3. K2, [[SPEC-ID-0003]]'ün 2026-11-25 tarihli notundaki "§3 geçerli kalır" cümlesinin yerine geçer: §3'ten altı kural (IP3, IP6,
   IP7, IP8, IP9, IP10) askıya girer. Uygun mu, yoksa §3 bütünüyle yürürlükte mi kalsın?
4. Önerilen kural kodları (IDT1–IDT4) uygun mu?

# Durum

**Proposed — 2026-12-25.** Taslak; proje yönetiminin kabulünü bekler. Kabul edilene kadar hiçbir kural değişmiş sayılmaz ve
yukarıdaki belgelerde değişiklik yapılmaz.
