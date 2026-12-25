---
document_id: ADR-0109
title: "Kayıtlı kapsam dışı alan isteğinde cüzdan uyarır, karar kişinindir"
status: Proposed
review_status: Draft
version: 0.1.0
created: 2026-12-26
last_updated: 2026-12-26
summary: >
  Education Rulebook §4.5 "doğrulayıcı kayıtlı kapsamının dışında alan isterse istek reddedilir" der; cüzdan çekirdeği ise böyle
  bir isteği reddetmez, kişiyi uyarır ve kararı ona bırakır. Öneri: kural koda uyar. (K1) Kapsam dışı alan isteğinde cüzdan kişiyi
  açıkça uyarır, varsayılan seçim paylaşmamaktır, son karar kişinindir; (K2) barındırılan doğrulayıcı kapsamı aşan isteği
  oluşturmaz, bu kural aynen kalır; (K3) doğrulayıcının kimliği ya da kaydı doğrulanamıyorsa hangi hâlde ret, hangi hâlde uyarı
  olduğu tek yerde sayılır; (K4) etkilenen metinler eski ve yeni hâlleriyle listelenir. Taslaktır; kabul edilmeden kural metinleri
  değişmez.
domain: Wallet
related: ["[[ADR-0026]]", "[[ADR-0046]]", "[[ADR-0056]]", "[[ADR-0068]]", "[[ADR-0100]]", "[[ADR-0103]]", "[[ADR-0104]]", "[[ADR-0017]]", "[[FW-RB-0001]]", "[[FW-RB-0002]]", "[[FW-RB-0003]]", "[[FW-TF-0001]]", "[[FW-RISK-0001]]", "[[SPEC-WALLET-0001]]", "[[SPEC-PROTO-0002]]", "[[SPEC-API-0001]]", "[[GUIDE-0002]]", "[[GUIDE-0008]]", "[[GUIDE-0012]]"]
---

# Kısaca

Bir doğrulayıcı, güven listesindeki kaydının izin verdiğinden fazla alan isterse ne olur? Bir kural kitabı "istek reddedilir"
diyor; cüzdan ise reddetmiyor, kişiyi açıkça uyarıyor ve kararı ona bırakıyor. Bu taslak kuralı bugünkü davranışa göre yazmayı
önerir ve reddin hangi hâllerde sürdüğünü tek tek sayar.

# Bağlam

**Kural ile kod arasındaki fark.** [[FW-RB-0002]] (Education Rulebook) §4.5 şöyle der: "`grade`, `thesis_title` ya da `birth_date`
isteyen doğrulayıcıya karşı cüzdan aşırı talep uyarısı gösterir; bu alanlar kapsamda yoksa istek reddedilir." Kod üç yerde şöyle
davranır:

| Yer | Bugünkü davranış |
|---|---|
| Cüzdan çekirdeği (`packages/wallet-core/src/oid4vp.ts`, `checkRp`) | Kapsam dışı alanları `overAsk` listesinde döndürür; bu liste engelleyici durumlar arasında değildir. Kayıt etkinse ve kayıt sertifikası denetimi geçtiyse onay belgesi üretilir; sunum yapılabilir. |
| Cüzdan uygulaması (onay ekranı) | Kapsam dışı alanları ayrı bir uyarı bloğunda gösterir; isteği "riskli" sayar: birincil düğme "Paylaşma"dır, "Paylaş" ikincildir ve gecikmeli açılır. Karar kişinindir. |
| Barındırılan doğrulayıcı (`apps/verify`, `createPresentation` → `policyScopeViolations`) | Politika, sunumu açan doğrulayıcının etkin kaydının kapsamını aşıyorsa istek hiç oluşturulmaz: `400 policy_exceeds_scope` (`SPEC-API-0001/AP6`). Kayıt yoksa ya da etkin değilse de aynı sonuç döner. |

Yani "reddedilir" hükmü cüzdanda uygulanmıyor; barındırılan doğrulayıcıda ise istek cüzdana varmadan duruyor. Kendi yazılımını
çalıştıran bir doğrulayıcı kapsamını aşan bir istek gönderebilir; onu durduran cüzdan değil, kişinin kararı ve doğrulayıcının
yükümlülüğüdür (RB-RP-01: kapsamını aşan alan istemez).

**Aynı hükmün geçtiği yerler.** Kural kitapları, şartnameler, kılavuzlar ve kararlar tarandı. "Kapsam aşılırsa cüzdan reddeder"
hükmü iki belgede vardır:

| # | Belge ve yer | Metin |
|---|---|---|
| 1 | [[FW-RB-0002]] §4.5, üçüncü madde (Türkçe, İngilizce, Azerbaycanca) | "… bu alanlar kapsamda yoksa istek reddedilir." |
| 2 | [[GUIDE-0002]] "Nasıl çalışır", 1. adım (Türkçe, İngilizce, Azerbaycanca) | "İsteğiniz bu kapsamı aşarsa cüzdan reddeder." |

Öteki belgeler aynı durumu uyarı olarak yazar ve kodla uyumludur: [[SPEC-PROTO-0002]] §6.1 ("kullanıcı yine de onaylayabilir") ve
§6.2, [[SPEC-WALLET-0001]] §5.2 ve WL8, [[FW-RB-0001]] RB-WP-04 ve RB-H-02, [[ADR-0026]] K5 (fazla istek, onay ekranında uyarı),
[[FW-RB-0003]] §4.5 ("cüzdan kapsam dışı talebi uyarır"), [[GUIDE-0008]] ve cüzdan yazma kılavuzu. [[SPEC-API-0001]] §4.4 ve AP6
barındırılan doğrulayıcının reddini anlatır; o hüküm doğrudur ve K2'de aynen kalır.

Tarama sırasında K3'ün konusuna giren dört cümle daha görüldü; bunlar kapsam aşımını değil, kayıtsız doğrulayıcıyı anlatır ve
bugünkü davranışla tam örtüşmez ([[ADR-0056]] K10 ve [[ADR-0100]] öncesi tasarım):

| # | Belge ve yer | Metin | Bugünkü davranış |
|---|---|---|---|
| 3 | [[SPEC-WALLET-0001]] §5.2 tablo, "Kayıtsız doğrulayıcı" satırı | "Akışı kesen ayrı ekran … → Devam / İptal" | Kayıt sertifikası taşımayan istek kişiye sorulmadan reddedilir; "Devam" yalnız geçerli kayıt sertifikası varsa sunulur |
| 4 | [[GUIDE-0008]] "Ne zaman okunur", ilk madde | "Kayıtsız bir doğrulayıcının istediği her alan, kişiye ayrı bir uyarıyla … gösterilir" | Aynı |
| 5 | [[GUIDE-0012]] cüzdan tablosu, "kayıtlı kapsamın dışında" satırı | Neden: "Doğrulayıcı kayıtlı değil ya da kapsamı dışında alan istiyor" | Aynı |
| 6 | [[FW-RISK-0001]] TR51, önlem sütunu | "askıdaki ya da kayıtsız doğrulayıcıya sunum yok" | Askıdaki doğrulayıcıya sunum yoktur; güven listesinde kaydı olmayan ama geçerli kayıt sertifikası taşıyan doğrulayıcıda kişi kırmızı uyarıyla karar verir |

**Genel ilke.** Avrupa Birliği'nin dijital kimlik cüzdanı çerçevesi de aynı yolu izler: doğrulayıcı hangi alanları isteyeceğini
kayıt sırasında bildirir; cüzdan bir istekte kayıtta olmayan alan görürse kullanıcıyı bilgilendirir. Bilgilendirme zorunludur;
ondan sonraki adım cüzdan sağlayıcısına bırakılır ve kararı kullanıcıya bırakmak izin verilen yollardan biridir. Kayıt bir ön izin
değil, şeffaflık aracıdır.

**Proje yönetiminin yönü (2026-12-26).** Kural koda uysun: cüzdan uyarır; paylaşıp paylaşmamak kişinin kararıdır.

# Önerilen karar

**K1 — Kapsam dışı alan isteğinde cüzdan uyarır; karar kişinindir.** Kayıtlı ve etkin bir doğrulayıcı, güven listesindeki
kaydının ya da kayıt sertifikasının izin verdiğinden fazla alan isterse cüzdan isteği reddetmez. Onay ekranı kapsam dışı alanları
ayrı bir görsel blokta, tek tek ve açıkça gösterir (WL8, RB-WP-04). Varsayılan seçim paylaşmamaktır: birincil düğme "Paylaşma"dır,
paylaşma düğmesi ikincildir ve gecikmeli açılır. Son karar kişinindir. Kapsam aşımı sunum sonucunu ve doğrulayıcının göreceği
yanıtı değiştirmez; cüzdan kişi onaylarsa yalnız onaylanan alanları gönderir.

**K2 — Barındırılan doğrulayıcı kapsamı aşan isteği oluşturmaz; bu kural aynen kalır.** Politika, sunumu açan doğrulayıcının
etkin kaydının kapsamını aşıyorsa `POST /presentations` `400 policy_exceeds_scope` döner ve istek nesnesi üretilmez
(`SPEC-API-0001/AP6`, [[ADR-0017]] K2). Doğrulayıcının kapsamını aşan alan istememe yükümlülüğü de aynen kalır (RB-RP-01); K1 bu
yükümlülüğü gevşetmez, yalnız cüzdanın ihlal karşısındaki davranışını yazar. Kapsamını aşan istek gönderen doğrulayıcı hakkında
şikâyet ve sonradan denetim yolu açıktır ([[FW-TF-0001]]).

**K3 — Doğrulayıcının kimliği ya da kaydı doğrulanamıyorsa: ret ve uyarı ayrılır.** K1 yalnız kimliği doğrulanmış, kaydı etkin
doğrulayıcının kapsam aşımı içindir. Öteki hâllerde bugünkü davranış aşağıdadır (cüzdan çekirdeğinin onay kapısı; uzaktan sunum ve
tarayıcı yolu) ve bu karar onu değiştirmez, yalnız tek yerde sayar:

| Hâl | Davranış | Dayanak |
|---|---|---|
| İstek kayıtlı bir doğrulayıcının kimliğini kullanıyor ama kayıttaki erişim sertifikasıyla imzalanmamış (taklit) | **Ret**; kişiye sorulmaz, kayıtlı ad gösterilmez | [[ADR-0056]] K8 |
| Doğrulayıcının güven listesinde kaydı var ama etkin değil (askıda, iptal edilmiş, emekli) | **Ret**; kişiye sorulmaz | [[ADR-0056]] K8, [[ADR-0103]] |
| Aracılı istekte aracı ya da asıl doğrulayıcı kayıtsız, ilişki iki kayıtta karşılıklı yazılı değil ya da ikisinden biri etkin değil | **Ret**; asıl doğrulayıcının adı gösterilmez | [[ADR-0017]] K7, [[ADR-0104]] |
| İstek kayıt sertifikası taşımıyor; sertifika geçersiz, iptal edilmiş, isteği imzalayan erişim sertifikasına bağlanamıyor ya da bu isteğe ait değil | **Ret**; kişiye sorulmaz | [[ADR-0056]] K10, [[ADR-0100]] UR1, [[ADR-0068]] K5 |
| Doğrulayıcının güven listesinde kaydı yok, ama istek geçerli ve imzalayana bağlı bir kayıt sertifikası taşıyor | **Uyarı** (kırmızı); varsayılan seçim paylaşmamaktır, karar kişinindir | [[ADR-0100]] UR3 |
| Kayıt sertifikasının iptal durumu denetlenemedi (liste alınamadı ya da doğrulanamadı) | **Uyarı**; varsayılan seçim paylaşmamaktır, karar kişinindir | [[ADR-0068]] K5 |
| Kimliği doğrulanmış, kaydı etkin doğrulayıcı kapsam dışı alan istiyor | **Uyarı** (K1) | bu karar |

Ret hâllerinde onay belgesi üretilmez; onay belgesi olmadan sunum yapılamaz ([[ADR-0056]] K8). Yakın alanda okuyucunun kaydı için
[[ADR-0103]] geçerlidir; cüzdandan cüzdana yakın alan bu kapıdan geçmez.

**K4 — Etkilenen metinler.** Kabul edilirse aşağıdaki metinler değişir (üç dilde; İngilizce kural kitabı ARF sitesindedir):

| # | Yer | Eski | Yeni |
|---|---|---|---|
| 1 | [[FW-RB-0002]] §4.5, üçüncü madde | "… isteyen doğrulayıcıya karşı cüzdan **aşırı talep uyarısı** gösterir; bu alanlar kapsamda yoksa istek reddedilir." | "… isteyen doğrulayıcının kaydında bu alanlar yoksa cüzdan **aşırı talep uyarısı** gösterir; varsayılan seçim paylaşmamaktır, son karar kişinindir (RB-WP-04). Barındırılan doğrulayıcı kapsamını aşan isteği oluşturmaz (AP6)." |
| 2 | [[GUIDE-0002]] 1. adım | "İsteğiniz bu kapsamı aşarsa cüzdan reddeder." | "İsteğiniz bu kapsamı aşarsa cüzdan kişiyi açıkça uyarır ve varsayılan seçim paylaşmamaktır; barındırılan doğrulayıcı böyle bir isteği hiç oluşturmaz (`policy_exceeds_scope`)." |
| 3 | [[FW-RB-0001]] RB-WP-04 | "Onay ekranı istenen alanları **tek tek** gösterir; doğrulayıcının kapsamını aşan ya da aşırı taleplerde ayrı bir görsel blok ve gecikmeli düğme **MUST**." | Aynı cümle + "Kapsam aşımında istek reddedilmez; varsayılan seçim paylaşmamaktır, son karar kişinindir ([[ADR-0109]])." |
| 4 | [[SPEC-WALLET-0001]] §5.2 tablo, ikinci satır ve WL8 | "… Onay düğmesi **3 saniye gecikmeli** etkinleşir." | Aynı + "Birincil düğme 'Paylaşma'dır; istek reddedilmez, karar kişinindir." |
| 5 | [[SPEC-WALLET-0001]] §5.2 tablo, "Kayıtsız doğrulayıcı" satırı | "Akışı kesen ayrı ekran … → Devam / İptal" | K3 tablosunun ret ve uyarı satırları (kayıt sertifikası yoksa ret; listede kayıt yok ama geçerli kayıt sertifikası varsa kırmızı uyarı) |
| 6 | [[SPEC-PROTO-0002]] §6.1 tablo, ikinci satır | "… kullanıcı yine de onaylayabilir" | Aynı + "varsayılan seçim paylaşmamaktır" |
| 7 | [[GUIDE-0008]] "Ne zaman okunur", ilk madde | "Kayıtsız bir doğrulayıcının istediği her alan, kişiye ayrı bir uyarıyla 'kayıtlı kapsamın dışında' diye gösterilir …" | "Kayıt sertifikası taşımayan istek kişiye sorulmadan reddedilir. Güven listesinde kaydı olmayan ama geçerli kayıt sertifikası taşıyan doğrulayıcının istediği her alan ayrı bir uyarıyla gösterilir …" |
| 8 | [[GUIDE-0012]] "kayıtlı kapsamın dışında" satırı, neden sütunu | "Doğrulayıcı kayıtlı değil ya da kapsamı dışında alan istiyor" | "Doğrulayıcı kapsamı dışında alan istiyor ya da güven listesinde kaydı yok (geçerli kayıt sertifikasıyla)" |
| 9 | [[FW-RISK-0001]] TR51, önlem sütunu | "… askıdaki ya da kayıtsız doğrulayıcıya sunum yok." | "… askıdaki doğrulayıcıya ve kayıt sertifikası taşımayan isteğe sunum yok; listede kaydı olmayan ama geçerli kayıt sertifikası taşıyan doğrulayıcıda kırmızı uyarı." |

1 ve 2 bu kararın asıl konusudur. 3, 4 ve 6 varsayılan seçimi kurala yazar. 5, 7, 8 ve 9 kapsam aşımıyla ilgili değildir; K3'ün
saydığı bugünkü davranışa göre düzeltilir.

# Gerekçe / alternatifler

| Seçenek | Sonuç | Neden |
|---|---|---|
| Kapsam dışı her isteği reddetmek (kuralı olduğu gibi bırakıp kodu değiştirmek) | önerilmiyor | Cüzdan kişinin aracıdır, bekçisi değil ([[SPEC-PROTO-0002]] §6.2). Güven listesi ile doğrulayıcının güncel ihtiyacı arasında gecikme olabilir (kapsam genişletme başvurusu yayımlanmadan gelen istek); ret, kişiyi kendi isteğiyle yapacağı bir paylaşımdan alıkoyar. Kayıtsız ama geçerli kayıt sertifikalı doğrulayıcıya uyarıyla izin verilirken (UR3) kayıtlı doğrulayıcının fazla alanını reddetmek tutarsız olurdu. Avrupa Birliği çerçevesi uyarıyı zorunlu tutar, reddi zorunlu tutmaz. |
| Yalnız hassas alanlarda reddetmek (örneğin kimlik numarası, sağlık verisi), ötekilerde uyarmak | önerilmiyor | "Hassas alan" için tür başına kapalı bir liste gerekir; listeyi kim tutar ve her yeni türde nasıl güncellenir sorusu yeni bir yönetişim işi açar. Belge veren, türünün yalnız belirli doğrulayıcılara gösterilmesini isterse bunu gömülü açıklama politikasıyla zaten yazabilir ([[ADR-0046]]); orada da sonuç uyarıdır (EP3). İleride ayrı bir kararla yeniden ele alınabilir. |
| Hiçbir şey yapmamak (kural "reddedilir" der, kod uyarır) | önerilmiyor | Kural ile davranış çelişir; doğrulayıcı kılavuzu yanlış beklenti verir; uyum denetimi neyi sınayacağını bilemez. |
| **Kuralı koda uydurmak: uyarı, varsayılan seçim paylaşmamak, karar kişinin; barındırılan doğrulayıcının reddi aynen kalır** | **öneri** | Bugünkü davranışı yazar; kişi kararını korur; gömülü açıklama politikasıyla aynı desendir ([[ADR-0046]] EP3); doğrulayıcının yükümlülüğü (RB-RP-01) ve barındırılan doğrulayıcının denetimi (AP6) gevşemez. |

# Önerilen kurallar (kabul edilirse bağlayıcı tabloya taşınır)

Kodlar öneridir.

| Kod | Kural |
|---|---|
| OA1 | Kimliği doğrulanmış, kaydı etkin bir doğrulayıcının kayıtlı kapsamı dışında alan istemesi cüzdanda ret nedeni değildir; cüzdan kapsam dışı alanları ayrı bir uyarıyla gösterir. |
| OA2 | Kapsam dışı alan isteğinde varsayılan seçim paylaşmamaktır; son karar kişinindir. |
| OA3 | Barındırılan doğrulayıcı, sunumu açan doğrulayıcının etkin kaydının kapsamını aşan isteği oluşturmaz. |
| OA4 | Taklit, etkin olmayan kayıt, doğrulanmamış aracı ilişkisi ve geçerli kayıt sertifikası bulunmaması ret nedenidir; bu hâllerde kişiye sorulmaz. |

# Uygulama sırası (kabul edilirse)

1. [[FW-RB-0002]] §4.5 ve [[GUIDE-0002]] 1. adım yeni ifadeyle yazılır (K4 satır 1 ve 2); bugün eklenen tarihli taslak notları kalkar.
2. [[FW-RB-0001]] RB-WP-04, [[SPEC-WALLET-0001]] §5.2 ve WL8, [[SPEC-PROTO-0002]] §6.1 varsayılan seçimi alır (K4 satır 3, 4, 6).
3. [[SPEC-WALLET-0001]] §5.2 "Kayıtsız doğrulayıcı" satırı, [[GUIDE-0008]], [[GUIDE-0012]] ve [[FW-RISK-0001]] TR51 K3'e göre
   düzeltilir (K4 satır 5, 7, 8, 9).
4. İngilizce ve Azerbaycanca çeviriler; ARF sitesinin İngilizce sayfaları.
5. Kural dizini yeniden üretilir; karar kütüğü ve değişiklik günlüğü güncellenir.
6. Kod: cüzdan çekirdeğinde ve barındırılan doğrulayıcıda davranış değişikliği gerekmez. Cüzdan kontrol listesine ve uyum
   testlerine "kapsam aşımında varsayılan seçim paylaşmamaktır" maddesi eklenir.

# Durum

**Proposed — 2026-12-26.** Proje yönetiminin kabulünü bekliyor. Kabul edilene kadar kural metinleri değişmez; [[FW-RB-0002]] §4.5
ve [[GUIDE-0002]] 1. adımda bu taslağa işaret eden tarihli not vardır.
