---
document_id: ADR-0108
title: "Kimlik doğrulama metinlerinin ADR-0098 sonrası hâle getirilmesi"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-25
last_updated: 2026-12-26
summary: >
  [[ADR-0098]] gerçek ağda kimlik belgesini ve sağlayıcılı uzaktan kimlik doğrulamayı kaldırdı, ama kimlik doğrulama
  şartnamesi, Kimlik kural kitabı ve [[ADR-0043]] eski yolu şimdiki zamanda anlatıyordu. Karar: (K1) [[ADR-0043]] K1'in "şart
  kimlik doğrulamasıdır" cümlesi kalkar, cüzdan kimlik belgesi olmadan kurulur ve kullanılır; (K2) bugün uygulanacağı bir
  sağlayıcı bağlantısı olmayan dokuz kural (şartnamenin sekiz kuralı ve RB-AP-24) askıya alınır, silinmez, kodları yeniden kullanılmaz; yasaklar ve veri koruma kuralları
  yürürlükte kalır; (K3) şartname ve kural kitabında bu bölümler "tasarım (bugün yalnız sandbox)" diye yeniden yazılır, bugünkü
  gerçek ağ akışı öne alınır; (K4) daha önce verilmiş, süresi dolmamış kimlik belgeleri için geçerli kalan kurallar tek yerde
  sayılır. Kabul: 2026-12-25. Düzeltme: 2026-12-26 (IDT3 daraltıldı, yenileme istisnası yazıldı, RB-AP-24 askıda).
domain: Identity
related: ["[[ADR-0098]]", "[[ADR-0043]]", "[[ADR-0107]]", "[[ADR-0011]]", "[[ADR-0020]]", "[[ADR-0033]]", "[[ADR-0083]]", "[[ADR-0089]]", "[[ADR-0040]]", "[[ADR-0080]]", "[[SPEC-ID-0003]]", "[[FW-RB-0001]]", "[[FW-RB-0003]]", "[[FW-RB-0005]]"]
---

# Kısaca

Gerçek ağda bugün kimlik belgesi verilmiyor ve kimlik servisi hiçbir kimlik doğrulama sağlayıcısına bağlı değil ([[ADR-0098]]).
Buna karşın üç belge eski yolu bugün işliyormuş gibi anlatıyordu. Bu karar hangi cümlenin kalktığını, hangi kuralın askıya
alındığını ve hangisinin yürürlükte kaldığını tek tek sayar.

# Bağlam

[[ADR-0098]] (kabul 2026-11-25) beş şeye karar verdi: sağlayıcıyla konuşan kod ve ayarlar kaldırılır (K1); gerçek ağda kimlik
belgesi, takma ad tohumu ve sürücü belgesi bilgisi verilmez, daha önce verilmiş kimlik belgeleri süreleri dolana kadar geçerli kalır
(K2); sandbox'ta tek yol örnek kişidir (K3); çip yolu kapalı kalır (K4); cüzdan kimlik belgesi olmadan kurulur ve kullanılır, kurum
belgeleri bu süre içinde yalnız kimlik gerektirmeyen yollarla verilir (K5).

Karardan sonra ilgili belgelere tarihli notlar eklendi, ama gövde metinleri yerinde kaldı. Okur notu atlayıp gövdeyi okursa yanlış
sonuca varırdı. [[SPEC-ID-0003]]'ün 2026-11-25 tarihli notu ayrıca "§3'ün genel kuralları bir sağlayıcı kullanan her belge veren için
geçerli kalır" der; oysa bugün ne kimlik servisi ne de başka bir belge veren bir sağlayıcıya bağlıdır (`ADR-0098/IDR1`, IDP3). K2 bu
cümlenin yerine geçer. Bu karardan önce eski yolu şimdiki zamanda anlatan yerler (tablolar kabul günündeki metni gösterir):

**[[SPEC-ID-0003]] (kimlik doğrulama şartnamesi) — 11 yer**

| # | Yer | Metin ne diyordu |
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

| # | Yer | Metin ne diyordu |
|---|---|---|
| 1 | §4.2 "Ön koşul" satırı | Kimlik belgesinin ön koşulunu §4.3'teki kimlik doğrulaması olarak yazar |
| 2 | §4.3 tablo ve "Kurallar" paragrafı | İlk satır belge, canlılık ve yüz yoludur; paragraf sağlayıcının karar ucunu, bildirimini ve kesintisini bugünkü kural diye anlatır |
| 3 | §4.3 son paragraf | "Şart geçerli bir kimlik belgesiyle kimlik doğrulamasıdır" |

**[[ADR-0043]] (yaş sınırı yok) — 6 yer**

| # | Yer | Metin ne diyordu |
|---|---|---|
| 1 | Ön bilgi özeti | "Cüzdanı ağda kullanmanın şartı geçerli bir kimlik belgesiyle kimlik doğrulamasıdır" |
| 2 | "Kısaca" | Aynı şart |
| 3 | Bağlam, 2. madde | "Ağda bir cüzdanı kullanmak … kimlik doğrulaması gerektirir" |
| 4 | K1, son cümle | "Şart, geçerli bir kimlik belgesiyle kimlik doğrulamasıdır" |
| 5 | Gerekçe tablosu, kabul satırı | "Şart kimlik doğrulamasıdır" |
| 6 | "Sonraki iş — sağlayıcı sınırı" | Bağlı bir sağlayıcının küçükler için sınırının teyit edileceğini yazar |

[[FW-RB-0001]] (Tamga Rulebook) gövdesinde ayrı bir anlatım yoktur; yalnız kural satırları vardır (RB-AP-23, RB-AP-24, RB-AP-25, RB-AP-ID-01…13,
RB-RP-ID-01). Bunların durumu K2'de sayılır.

Proje yönetiminin yönü: kimliği devlet ya da devletin yetkilendirdiği kurum verir; o yol açılana kadar belgeler bugünü doğru
anlatmalı, eski yolun kuralları da kaybolmamalıdır.

# Karar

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
Bu, [[SPEC-ID-0003]]'ün 2026-11-25 tarihli notundaki "§3'ün genel kuralları … geçerli kalır" cümlesinin yerine geçer; not buna
göre düzeltilir. Kurallar üç kümeye ayrılır:

| Küme | Kodlar | Durum |
|---|---|---|
| (a) Canlı bir sağlayıcı bağlantısının işleyişi (beklenen kimlik bilgisi, bildirim, karar ucu, ret ve kesinti, ayar) | [[SPEC-ID-0003]] §3: IP3, IP6, IP7, IP8, IP9, IP10 · §8: IDP5, IDP8 · [[FW-RB-0001]]: RB-AP-24 (yalnız sağlayıcı sonucunu seviyeye eşleyen kısmı; "seviye doğrulayıcıya taşınmaz" kısmı yürürlükte kalır) | **Askıda** (9 kural: şartnamenin sekiz kuralı ve RB-AP-24) |
| (b) Yasaklar ve veri koruma kuralları | [[SPEC-ID-0003]] §3: IP1, IP2, IP4, IP5, IP11 · §8: IDP1, IDP2, IDP3, IDP4, IDP6, IDP7, IDP9, IDP10, IDP11 · [[FW-RB-0001]]: RB-AP-23, RB-AP-25 (anahtar güvenliği), RB-AP-ID-01, RB-AP-ID-02, RB-AP-ID-03, RB-RP-ID-01 | **Yürürlükte**; askıya alınmaz |
| (c) Tür kuralları | [[FW-RB-0001]]: RB-AP-ID-04…RB-AP-ID-13 | **Yürürlükte**; gerçek ağda yeni belge verilmediği için (`ADR-0098/IDR2`) yalnız daha önce verilmiş belgelere ve sandbox'a uygulanır |

(b) kümesinde üç kural bir sağlayıcıya bağlıdır ve bugün şöyle uygulanır: IP2 ve IDP6 (sağlayıcıya yalnız opak referans gider)
sandbox'ın örnek kişi sağlayıcısında; IP5 (sağlayıcıdaki saklama süresi) kaldırılan sağlayıcıda daha önceki oturumlardan kalan
veri için, ilişki sonlanana kadar. IP4 ve RB-AP-23 daha önce verilmiş belgelerin sonuç özetleri için geçerlidir.

Sandbox'ın örnek kişili akışı için işaretler: (a) kümesinden IP7 ile IDP5'in "karar, karar ucundan teyit edilir" yarısı sandbox'ta
örnek kişi sağlayıcısıyla uygulanır. IP10'un arayüz yarısı sandbox'ta daha dar biçimde uygulanır; sağlayıcı ve iş akışı ayarı yarısı
uygulanmaz. IP8'in ilk yarısı uygulanır (örnek kişi onaylanmazsa kod ve belge üretilmez); ikinci yarısı da uygulanır: kimlik servisi
örnek kişi sağlayıcısının durumunu cüzdana aktarmaz (2026-12-26 düzeltmesi, madde 6). RB-AP-24'ün
eşleme yarısı sandbox'ta [[SPEC-ID-0003]] §5 tablosuyla uygulanmaz: kimlik servisi örnek kişinin onayını bir T seviyesi alanına
yazmaz, yalnız doğrulama yöntemini ve yolunu kaydeder; kimlik belgesinin sunumunu kabul eden belge verme servisi bağlamayı kendi
kaydında T2 diye işaretler. Seviye belgeye yazılmaz ve doğrulayıcıya taşınmaz. Kalanların sandbox'taki karşılığı şartnamede (§3, §8)
tek tek işaretlidir. (b) ve (c) kümeleri sandbox'ta aynen uygulanır (aydınlatma ve açık rıza, kişi alanlarını saklamama, kimlik numarasının yalnız kimlik
belgesinde taşınması, kopyalar, iptal). Sandbox'ta gerçek kişinin belgesi ya da yüzü işlenmez (`ADR-0098/IDR3`).

Sürücü belgesi bilgisi (DL1…) ve çip yolu (CV1…) kuralları bu kararın kapsamı dışındadır; durumları [[ADR-0098]] K2 ve K4'te
yazılıdır. [[SPEC-ID-0003]] §4, §5 ve §6 kod taşımaz; §4 ve §5 bugün de "tarihsel" diye işaretlidir ve öyle kalır, §6 arayüzü sağlayıcılı yolun
tasarımı olarak kalır; sandbox'ın örnek kişi sağlayıcısı daha dar bir arayüz uygular.

**K3 — Şartname ve kural kitabı yeniden yazılır.** Bağlam'da sayılan yerler şu düzenle yeniden yazılır:

1. Öne bugünkü gerçek ağ akışı gelir: kimlik servisi gerçek ağda bugün yeni belge olarak yalnız e-posta belgesini verir; telefon
   belgesi tanımlıdır, henüz açılmamıştır ([[FW-RB-0005]]). Bunun dışında yalnız mağaza inceleme kodu yolu ([[ADR-0033]]) ve daha
   önce verilmiş kimlik kayıtlarının kopya yenilemesi ([[ADR-0089]] K3) çalışır. Kurum belgeleri kimlik gerektirmeyen yollarla verilir (PIN'li teklif ve bilet, [[ADR-0098]] K5); kimliğe bağlı teklif ve kişinin başlattığı
   sorgu yolu ([[ADR-0020]] K3, K4) yalnız sandbox'ta çalışır.
2. Sağlayıcılı uzaktan doğrulamayı ve kimlik belgesi akışını anlatan bölümler "tasarım (bugün yalnız sandbox)" başlığı altına
   alınır ve geçmiş ya da koşullu kiple yazılır.
3. Askıdaki kurallar tablolarında "askıda" diye işaretlenir (K2); metinleri aynen korunur.
4. Bölüm numaraları ve kodlar korunur; başka belgelerdeki atıflar bozulmaz.

Bu bir metin düzeltmesidir: kimlik servisinin, cüzdanın ya da doğrulayıcının davranışı aynı kalır; kod değişikliği gerekmez.

**K4 — Daha önce verilmiş kimlik belgeleri için geçerli kalan kurallar.** Gerçek ağda [[ADR-0098]]'den önce verilmiş, süresi
dolmamış kimlik belgeleri için şu kurallar yürürlüktedir ve yeniden yazılan metinde tek yerde sayılır ([[SPEC-ID-0003]] §9.4):

1. **Geçerlilik.** Belge, kimlik kaydının bitişine kadar geçerlidir; kayıt yenilenmez ([[ADR-0098]] K2). "Yenilenmez" kaydı
   anlatır: kaydın kopyaları kayıt bitişine kadar yenilenmeye devam eder ([[ADR-0089]] K3; bugünkü davranış); kimlik doğrulama
   yeniden yapılmaz. Cüzdan sağlayıcısı listede askıdayken yenileme durur; sağlayıcı iptal edilmiş, emekli edilmiş ya da listede
   yoksa kayıt iptal edilir ([[ADR-0089]] K5).
2. **Veri sorumluluğu.** Bu veri için veri sorumlusu ağdır ([[ADR-0011]] K4, [[FW-RB-0003]] §4.4).
3. **Görüntü saklamama.** Belge görüntüsü, özçekim, video ve OCR ham verisi saklanmaz; belge verildikten sonra kişi alanları
   tutulmaz (IP4, IDP4, IDP9, RB-AP-23, RB-AP-ID-03).
4. **Silme talebinde iptal.** Kişinin silme isteği kaydın bütün kopyalarını iptal eder, kaydı ve ona bağlı günlük satırlarını
   siler ([[SPEC-ID-0003]] §9.1). Sağlayıcıdaki oturumun silinmesi artık servis üzerinden istenemez; yanıtta bu `provider:
   "partial"` olarak görünür. Kaldırılan sağlayıcıda kalan oturum verisinin silinmesi, sağlayıcıyla hesap ve sözleşme ilişkisi
   sonlandırılırken ([[ADR-0098]] K1) sağlayıcıdan yazılı olarak istenir.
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
| **Yalnız bugün uygulanacağı bir sağlayıcı bağlantısı olmayan kuralları askıya almak, metni bugüne göre yeniden yazmak** | **kabul** | Belgeler bugünü doğru anlatır; kurallar ve kodlar kaybolmaz; yasaklar gevşemez |

# Değişmezler

| Kod | Kural |
|---|---|
| IDT1 | Cüzdan kimlik belgesi olmadan kurulur ve kullanılır; ağ, cüzdanı kullanmak için kimlik doğrulaması şartı koymaz. |
| IDT2 | Askıya alınan bir kural silinmez ve kodu yeniden kullanılmaz; yalnız bir sağlayıcıyı ya da gerçek bir kimlik yolunu açan karar onu yeniden yürürlüğe alır ya da değiştirir. |
| IDT3 | Askı, yasakları ve veri koruma kurallarını kapsamaz: uzaktan kimlik doğrulama sağlayıcısıyla yalnız kimlik servisi konuşur, görüntü ve ham veri saklanmaz, kimlik numarası yalnız kimlik belgesinde taşınır. |
| IDT4 | Daha önce verilmiş kimlik belgesi kimlik kaydının bitişine kadar geçerlidir; cüzdan sağlayıcısının listede askıya alınması, iptali, emekli edilmesi ya da listede bulunmaması hâlleri saklıdır ([[ADR-0089]] K5). Kişinin silme isteği bütün kopyalarını iptal eder ve kaydı siler. |

# Uygulama sırası

1. [[ADR-0043]]: K1 ve şartı yineleyen yerler için tarihli not (karar metni yerinde kalır); "sağlayıcı sınırı" sonraki işine
   kapanış notu; 2026-12-25 tarihli durum notundaki atıf bu karara çevrilir.
2. [[SPEC-ID-0003]]: ön bilgi özeti ve 2026-11-25 tarihli not, §1 (T2 satırı ve ETSI notu), §2, §3 ve §8 (askı işaretleri), §7,
   §9 ve tabloları, §9.1, §9.3, güvenlik ve mahremiyet notları, açık konular 3 ve 4; K4 listesi §9'a eklenir (§9.4).
3. [[FW-RB-0003]]: §4.2 "Ön koşul" satırı, §4.3 (tablo, kurallar paragrafı, yaş paragrafı), §4.4 (K4 ile aynı sözler); §6.1 süre
   tablosu (takma ad tohumu satırı; 2026-12-26 düzeltmesi). Aynı satır [[FW-POL-0001]] §2 tablosunda da düzeltilir.
4. [[FW-RB-0001]]: kural satırları aynen kalır; RB-AP-ID-01 ve RB-AP-23 için "bugün bağlı sağlayıcı yok" notu. RB-AP-24 satırına
   askı işareti (2026-12-26 düzeltmesi).
5. İngilizce ve Azerbaycanca çeviriler; ARF sitesinin İngilizce sayfaları ve yayın arşivi.
6. Kural dizini yeniden üretilir; değişiklik günlüğü ve karar kütüğü güncellenir.
7. [[ADR-0040]] ve [[ADR-0080]]: bağlamdaki geniş cümle için tarihli not (2026-12-26 düzeltmesi).

Bu bir metin kararıdır; kod değişikliği yoktur.

# Durum

**Accepted — 2026-12-25.** DECISIONS: D-ID-23.

**Düzeltme — 2026-12-26 (proje yönetimi onayıyla).** Kabulden sonraki okumada üç yer düzeltildi, aynı onayın tutarlılık sonucu olarak altı
yer daha (aşağıda 4–9); yukarıdaki karar metni buna göre değiştirildi. Davranış değişmedi; kod değişikliği yoktur.

1. **IDT3 daraltıldı.** Eski metin "kimlik doğrulama yalnız kimlik servisinde yapılır" diyordu; bu, kurumların kendi kimlik
   doğrulama yollarını (e-posta ve SMS, kayıt masası) da yasaklıyor gibi okunuyordu. Yeni metin yasağı olduğu gibi yazar: uzaktan
   kimlik doğrulama sağlayıcısıyla yalnız kimlik servisi konuşur (RB-AP-ID-01, [[SPEC-ID-0003]] §8).
2. **K4 madde 1'e yenileme istisnası yazıldı.** Cüzdan sağlayıcısı listede askıdayken yenileme durur; sağlayıcı iptal edilmiş, emekli
   edilmiş ya da listede yoksa kayıt iptal edilir ([[ADR-0089]] K5). Kural yeni değildir; K4 listesinde eksikti.
3. **RB-AP-24 askıya alındı.** [[FW-RB-0001]]'in bu kuralının sağlayıcı sonucunu seviyeye eşleyen kısmı (a) kümesine eklendi;
   "seviye doğrulayıcıya taşınmaz" kısmı yürürlükte kalır. Aynı bölümdeki öteki kural, API anahtarının güvenliği, (b) kümesine
   yazıldı ve yürürlüktedir. Askıdaki kural sayısı böylece dokuzdur: [[SPEC-ID-0003]]'ün sekiz kuralı ve RB-AP-24.

Aynı onayın tutarlılık sonuçları olarak aynı gün şu yerler de düzeltildi:

4. **IDT4 yenileme istisnasını anar.** Kural "kayıt bitişine kadar geçerlidir" diyordu ve K4 madde 1'deki istisnayı taşımıyordu.
   Eklendi: cüzdan sağlayıcısının listede askıya alınması, iptali, emekli edilmesi ya da listede bulunmaması hâlleri saklıdır
   ([[ADR-0089]] K5).
5. **K2'nin sandbox işaretleri şartnameyle eşitlendi.** Eski metin "IP10 sandbox'ta uygulanır" ve "§6 arayüzü sandbox'ta kullanıldığı
   için kalır" diyordu. Yeni metin: IP10'un arayüz yarısı sandbox'ta daha dar biçimde uygulanır, sağlayıcı ve iş akışı ayarı yarısı
   uygulanmaz; §6 arayüzü sağlayıcılı yolun tasarımı olarak kalır, sandbox'ın örnek kişi sağlayıcısı daha dar bir arayüz uygular.
6. **IP8'in ikinci yarısının sandbox durumu yazıldı.** "Ret gerekçesi sağlayıcı dilinde aktarılmaz" yarısı sandbox'ta uygulanmaz:
   örnek kişi sağlayıcısının durumu hata açıklamasında cüzdana aktarılır. Gerçek bir sağlayıcı bağlanırsa IP8 uygulanmalıdır.
   (2026-12-26, aynı gün: uygulama düzeltildi; kimlik servisi sağlayıcının durumunu cüzdana aktarmaz, IP8 sandbox'ta da uygulanır.)
7. **RB-AP-24'ün sandbox durumu yazıldı.** Kimlik servisi örnek kişinin onayını bir T seviyesi alanına yazmaz; yöntemi ve yolu
   kaydeder. Kimlik belgesinin sunumunu kabul eden belge verme servisi bağlamayı kendi kaydında T2 diye işaretler. Seviye belgeye
   yazılmaz ve doğrulayıcıya taşınmaz.
8. **Takma ad tohumunun geçerlilik satırı düzeltildi** ([[FW-RB-0003]] §6.1; aynı satır [[FW-POL-0001]] §2). Eski metin "kimlik belgesiyle birlikte yenilenir"
   diyordu. Tohum kimlik belgesi ilk verildiğinde bir kez verilir; kopya yenilemesinde yeniden verilmez. Gerçek ağda bugün yeni
   kimlik belgesi ve tohum verilmez ([[ADR-0098]]; mağaza inceleme kodu yolu ayrıdır, [[ADR-0033]]).
9. **Eski kararlardaki geniş cümleye not düşüldü.** [[ADR-0040]] bağlamındaki "kimlik doğrulama yalnız kimlik servisinde yapılır" ve
   [[ADR-0080]] bağlamındaki "kimlik doğrulama yalnız kimlik servisindedir" cümlelerinin kapsamı 1. maddedeki daraltmayla aynıdır;
   iki karara tarihli not eklendi.
