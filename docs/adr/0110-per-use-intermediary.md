---
document_id: ADR-0110
title: "Aracı bilgisi kullanım başına yazılır: bir doğrulayıcı aracılı ve aracısız yolu birlikte kullanabilir"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-26
last_updated: 2026-12-26
summary: >
  Bu karardan önce bir doğrulayıcının "aracı kullanır" bilgisi yalnız kaydının kökündeydi ve yayıncı bu doğrulayıcının bütün kullanımlarının kayıt
  sertifikasına aracıyı yazardı. Cüzdan aracılı sertifikayı doğrudan (aracısız) istekte kabul etmediği için bir kurum aynı anda hem
  aracı üzerinden hem kendi yazılımıyla doğrulama yapamıyordu. Karar: (K1) aracı ilişkisi kökte kalır, hangi kullanımın hangi
  aracıyla yapıldığı kullanım kaydına `via_intermediary` alanıyla yazılır; alan yoksa kullanım aracısızdır; (K2) bir kullanım tek
  yoldur; (K3) yayıncı aracısız kullanımın sertifikasına aracı yazmaz; (K4) cüzdan, barındırılan doğrulayıcı ve doğrulama hattı
  kapsamı isteğin yoluna göre hesaplar; (K5) aracılı istekte aracısız sertifika açık kuralla reddedilir; (K6) kayıt aracı ve yayıncı
  denetimleri; (K7) sandbox örneği ve uçtan uca sahne. Kurallar IU1–IU6.
domain: Trust
related: ["[[ADR-0017]]", "[[ADR-0024]]", "[[ADR-0026]]", "[[ADR-0029]]", "[[ADR-0034]]", "[[ADR-0046]]", "[[ADR-0056]]", "[[ADR-0074]]", "[[ADR-0097]]", "[[ADR-0100]]", "[[ADR-0103]]", "[[ADR-0104]]", "[[ADR-0109]]", "[[SPEC-TRUST-0001]]", "[[SPEC-PROTO-0002]]", "[[SPEC-API-0001]]", "[[GUIDE-0008]]"]
---

# Kısaca

Bir kurum doğrulamayı iki yoldan yapabilir: bir aracının (örneğin barındırılan doğrulayıcının) hizmetiyle ya da kendi yazılımıyla.
Bu karardan önce kayıt "bu kurum aracı kullanır" bilgisini kurumun bütününe yazıyordu; bu yüzden kurum iki yolu birlikte
kullanamıyordu. Karar: bu bilgi her kullanım için ayrı yazılır. Bir kullanım ya aracısızdır ya da adı yazılı tek bir aracıyla yapılır. Aracının yetkisi
genişlemez: aracı yalnız kendisine bağlanmış kullanımların alanlarını isteyebilir.

# Bağlam

**Karardan önceki durum.** Aracı modeli [[ADR-0017]] K7 ile kuruldu: aracı doğrulayıcı bir doğrulayıcı adına istek açar
(`tamga_on_behalf_of`); cüzdan asıl doğrulayıcının adını gösterir. İlişki iki kayıtta da yazılıdır: asıl doğrulayıcı aracıyı
`uses_intermediaries` alanında, aracı asıl doğrulayıcıyı `served_relying_parties` alanında listeler (`SPEC-PROTO-0002/PV14`). İki
alan da doğrulayıcı kaydının kökündedir ([[SPEC-TRUST-0001]]; `packages/trust/src/types.ts`).

| Yer | Karardan önceki davranış |
|---|---|
| Yayıncı (`apps/trust-publisher/src/wrprc.ts`) | Kökte `uses_intermediaries` doluysa doğrulayıcının **her** kullanımının kayıt sertifikasına `intermediary` (aracının kimliği ve adı) yazar; listedeki etkin ve ilişkiyi karşılıklı yazmış **ilk** aracıyı alır. Aracı etkin değilse ya da ilişki karşılıklı değilse o doğrulayıcıya sertifika üretmez. |
| Cüzdan çekirdeği, kayıt sertifikası denetimi (`packages/wallet-core/src/wrprc.ts`) | Sertifikayı isteği imzalayan erişim sertifikasına kurum kimlik numarasıyla bağlar: aracılı sertifikada `intermediary.sub`, aracısız sertifikada `sub` imzalayanın numarasına eşit olmalıdır. `intermediary` taşıyan sertifika kimse adına yapılmayan (doğrudan) istekte sayılmaz. Aracılı istekte `sub` asıl doğrulayıcının güven listesindeki kimlik numarasından türetilen değere eşit olmalıdır ([[ADR-0104]] IB1). |
| Cüzdan çekirdeği, kayıt denetimi (`packages/wallet-core/src/oid4vp.ts`) | Aracılı istekte ilişkinin iki kayıtta karşılıklı yazılı olduğuna bakar; kapsamı asıl doğrulayıcının o belge türündeki **bütün** geçerli kullanımlarının birleşiminden hesaplar. |
| Barındırılan doğrulayıcı (`apps/verify`, AP6) ve doğrulama hattı (`packages/verifier`, E3) | Kapsamı aynı biçimde, doğrulayıcının o türdeki bütün geçerli kullanımlarının birleşiminden hesaplar. E3 kayıt sertifikasına bakmaz. |

**Sorun.** Kökte aracı yazılı bir doğrulayıcının bütün sertifikaları aracılıdır; cüzdan bunları doğrudan istekte reddeder. Sonuç:

1. Bir kurum aynı anda hem aracı üzerinden hem kendi yazılımıyla doğrulama yapamaz. İkisini istiyorsa ikinci bir alan adı ve ikinci
   bir kayıt açmak zorundadır.
2. Kayıt sertifikasına yalnız ilk aracı yazıldığı için bir kurum farklı işleri için farklı aracılar da kullanamaz.
3. [[ADR-0109]] K1'in davranışı ("kapsam dışı istekte cüzdan uyarır; kişi yine de paylaşırsa doğrulama hattı E3 adımında
   reddeder") uçtan uca bir sahnede gösterilemiyor: kapsamı aşan isteği ancak kendi yazılımını çalıştıran bir doğrulayıcı
   gönderebilir (barındırılan doğrulayıcı böyle bir isteği oluşturmaz, AP6); sandbox'taki örnek doğrulayıcıların hepsi aracılıdır.

**Avrupa Birliği çerçevesi.** Uygulama Tüzüğü (AB) 2025/848 Ek I, doğrulayıcının kayıt verisinde iki maddeyi sayar: aracıya
dayandığının belirtilmesi (madde 14) ve dayandığı aracıyla ilişkisi (madde 15). Kayıt sertifikasının bu bilgiyi taşımasını Tüzüğün Ek V 3(j) maddesi ister; ARF'nin RPRC_04 gereksinimi, sertifikanın konusu aracı kullanıyorsa bu ilişkinin neyden oluştuğunu belirler (aracının benzersiz kimliği ve aracının hizmet kimliği); ETSI TS 119 475 bunun için
`intermediary` alanını tanımlar ([[ADR-0026]], [[ADR-0097]]). ARF'nin aracılara ilişkin gereksinimleri (RPI_05, RPI_06) asıl
doğrulayıcının, aracının isteğe ekleyeceği tek kayıt sertifikasını belirtmesini (RPI_05) ve aracının, asıl doğrulayıcının istemiyle sunum istemesini ve isteğe kendi erişim sertifikası ile asıl doğrulayıcının belirttiği kayıt sertifikasını koymasını (RPI_06) konu alır; RPRC_19 her istekte, o anki hizmet ve kullanıma ait tek bir kayıt sertifikası bulunmasını ister. Kayıt sertifikası her kullanım ve hizmet birleşimi için ayrı verilir (RPRC_09); ETSI TS 119 475 her aracı için ayrı sertifika öngörür ve doğrudan iletişimde `intermediary` alanının yazılmayacağını belirtir. Aracı bilgisinin kullanım başına ayrılması bu çerçeveyle çelişmez; ancak AB kaynakları bu bilgiyi kullanım kaydında tanımlamaz (Tüzük güvenen taraf, teknik şartname hizmet düzeyinde tutar), yani bu karar AB'nin yazdığının ötesinde bir ayrıntıdır. Kayıt düzeyindeki beyan yerinde kalır: doğrulayıcının kaydı için Ek I madde 14–15, aracının kaydı için (AB) 2026/1730 ile eklenen madde 16.

**Proje yönetiminin yönü (2026-12-26).** Kayıtta kullanım başına "bu kullanım aracısızdır / şu aracıyla yapılır" ayrımı açılsın;
bir kurum iki yolu birlikte kullanabilsin.

# Karar

**K1 — İlişki kökte kalır; yol kullanım kaydına yazılır.** Doğrulayıcı kaydının kökündeki `uses_intermediaries` ve aracının
kaydındaki `served_relying_parties` aynen kalır: "bu doğrulayıcı şu aracılarla çalışır" beyanıdır ve iki tarafça yazılır
(PV14, [[ADR-0017]] K7; doğrulayıcının kaydı için Ek I madde 14–15, aracının kaydı için (AB) 2026/1730 ile eklenen madde 16). Kullanım kaydına (`scopes[]`) isteğe bağlı `via_intermediary` alanı eklenir; değeri
o kullanımı yürüten aracının kalıcı kimliğidir (`dns_name`, [[ADR-0034]]).

- Alan **yoksa** kullanım **aracısızdır**: istek doğrulayıcının kendi erişim sertifikasıyla imzalanır.
- Alan **varsa** kullanım yalnız o aracıyla yapılır. Değer, kökteki `uses_intermediaries` listesinde bulunmak zorundadır.

Metnin devamında "kullanımın aracı alanı" `via_intermediary` alanıdır. Miras yoktur: kökte aracı yazılı olsa da alanı taşımayan
kullanım aracısızdır.

Geliştirme evresinde geriye uyum yazılmaz ([[ADR-0029]]): "kökte aracı varsa bütün kullanımlar aracılıdır" kuralı kalkar; mevcut
kayıtlar yerinde düzeltilir (aracılı kalacak her kullanıma alan eklenir).

**K2 — Bir kullanım tek yoldur.** Bir kullanım ya aracısızdır ya da tek bir aracıya bağlıdır. Aynı iş iki yoldan da yapılacaksa
iki ayrı kullanım kaydedilir (iki `scope_id`, iki kayıt sertifikası); ikisi aynı hizmette (`service_id`) toplanabilir
([[ADR-0046]]). Bir doğrulayıcı farklı kullanımlarını farklı aracılara bağlayabilir; "kayıt sertifikasına yalnız ilk aracı yazılır"
sınırı böylece kalkar.

**K3 — Yayıncı sertifikayı kullanımın yoluna göre üretir.**

- Aracısız kullanım: sertifikada `intermediary` yoktur. Sertifikanın `sub`'ı doğrulayıcının kendi erişim sertifikasındaki kurum
  kimlik numarasıyla aynı olmalıdır ([[ADR-0026]] K3); değilse sertifika üretilmez.
- Aracılı kullanım: `intermediary` kullanımın aracı alanındaki aracıdan yazılır (bugünkü biçim: `sub`, `sname`). Aracı etkin
  değilse ya da ilişki iki kayıtta karşılıklı yazılı değilse **yalnız o kullanımın** sertifikası üretilmez; doğrulayıcının öteki
  kullanımları etkilenmez. Kurum kimlik numarası denetimi aracının erişim sertifikasına göre yapılır (bugünkü gibi).

Kayıt sertifikasının biçimi değişmez; yalnız hangi sertifikaya `intermediary` yazılacağı değişir.

**K4 — Kapsam, isteğin yoluna göre hesaplanır; aracının yetkisi genişlemez.** Karardan önce kapsam üç yerde doğrulayıcının o türdeki bütün
kullanımlarının birleşimiydi. Yalnız yayıncı değişirse aracı, doğrulayıcının aracısız kullanımına kayıtlı alanları da isteyebilir
(ve tersi). Bu yüzden üç yer de isteğin yoluna bakar:

| Yer | Aracısız istek | Aracılı istek |
|---|---|---|
| Cüzdan çekirdeği (kayıt denetimi: ad, amaç, kapsam, fazla istek) | Yalnız aracı alanı **olmayan** kullanımlar sayılır | Yalnız aracı alanı **isteği imzalayan aracıyı** gösteren kullanımlar sayılır |
| Barındırılan doğrulayıcı (AP6: politika kapsam denetimi ve isteğe eklenecek kayıt sertifikasının seçimi) | — (barındırılan doğrulayıcı kendi kaydıyla açtığı istekte kendi aracısız kullanımlarını sayar) | Yalnız aracı alanı **kendisini** gösteren kullanımlar sayılır; başka kullanımın sertifikası isteğe eklenmez |
| Doğrulama hattı (E3) | Yalnız aracı alanı olmayan kullanımlar sayılır | Çağıran, sunumu hangi aracının açtığını bildirir; yalnız o aracıya bağlı kullanımlar sayılır |

Sayılacak kullanım yoksa kapsam boştur: cüzdanda istenen her alan kapsam dışıdır ([[ADR-0109]] K1 uyarısı), AP6 isteği
oluşturmaz, E3 reddeder. Doğrulayıcının o yolda hiç kullanımı yoksa o yol için kayıt sertifikası da yoktur; istek geçerli bir
sertifika taşıyamaz ve cüzdan onu uyarmadan reddeder ([[ADR-0100]]).
E3'ün girdisindeki "sunumu açan aracı" bilgisi (`@tamga-network/verifier` doğrulama girdisinde isteğe bağlı `viaIntermediary`;
değeri aracının `dns_name`'i) verilmezse istek aracısız sayılır (kapalı güvenli: aracılı kullanımın alanları sayılmaz).

İlişkinin iki kayıtta karşılıklı yazılı olması koşulu (PV14) aynen kalır; K4 onun üstüne kullanım düzeyinde bir süzgeç ekler.
[[ADR-0017]] HV6 ("cüzdan kapsamı asıl doğrulayıcının kaydına göre denetler") daralır: asıl doğrulayıcının kaydının **o aracıya
bağlı kullanımlarına** göre.

**K5 — Aracılı istekte yalnız aracılı sertifika sayılır.** Karardan önce iki yön farklı korunuyordu:

- Aracılı sertifika, doğrudan istekte: açık kuralla reddedilir ([[ADR-0104]] bağlamında düzeltilmişti).
- Aracısız sertifika, aracının imzaladığı istekte: **dolaylı** olarak reddedilirdi. Aracısız sertifikanın `sub`'ı asıl
  doğrulayıcının numarasıdır; isteği imzalayan aracının erişim sertifikasındaki numarayla eşleşmez. Aracı ile asıl doğrulayıcı
  aynı kurum kimlik numarasını taşıyorsa (aynı tüzel kişinin iki alan adı) bu dolaylı koruma çalışmaz.

Kural açık yazılır. Bir doğrulayıcı adına yapılan istekte (`tamga_on_behalf_of`) kayıt sertifikası `intermediary` taşımak
zorundadır ve `intermediary.sub` isteği imzalayanın kurum kimlik numarasına eşit olmalıdır; taşımıyorsa sertifika bu isteğe ait
sayılmaz ve istek reddedilir ([[ADR-0056]] K10). Böylece iki yön simetrik olur: her sertifika yalnız üretildiği yolda geçerlidir.

**K6 — Kayıt aracı ve yayıncı denetimleri.**

| # | Denetim | Nerede | Sonuç |
|---|---|---|---|
| 1 | Kullanımın aracı alanı kayıt kaynağının izinli alanları arasındadır (bilinmeyen alan yayımlanmaz, TL11) | yayıncı, katılım aracı | alan tanınır |
| 2 | Değer liste biçiminde bir `dns_name`'dir ve doğrulayıcının kendi adı değildir | kayıt aracı, yayıncı | başvuru reddedilir / yayın durur |
| 3 | Değer kökteki `uses_intermediaries` listesinde vardır | kayıt aracı, yayıncı | başvuru reddedilir / yayın durur |
| 4 | Kökteki her aracı en az bir kullanımda geçer (kullanılmayan beyan kalmaz) | kayıt aracı, yayıncı | başvuru reddedilir / yayın durur |
| 5 | Adı geçen aracı kayıtlı ve etkindir; ilişkiyi karşılıklı yazmıştır | kayıt aracı (bugünkü denetim), yayıncı (K3) | başvuru reddedilir / o kullanımın sertifikası üretilmez |
| 6 | Aracısız kullanımı olan doğrulayıcının kendi erişim sertifikası kurum kimlik numarasını taşır ve kayıttaki numarayla aynıdır | kayıt aracı (bugünkü denetim), yayıncı (K3) | başvuru reddedilir / sertifika üretilmez |

**K7 — Sandbox örneği ve uçtan uca sahne.** Sandbox listesindeki örnek doğrulayıcıların aracılı kullanımlarına aracı alanı eklenir
(davranış aynı kalır). Kurgusal işverene (işe alım örneği) aynı belge türünde **aracısız ikinci bir kullanım** eklenir; bu
kullanımın sertifikası `intermediary` taşımaz. İşe alım sahnesine (uçtan uca sahne 17) şu adım eklenir:

1. İşveren kendi erişim sertifikasıyla, aracısız kullanımının kayıt sertifikasını ekleyerek doğrudan bir istek gönderir; istek,
   kaydındaki hiçbir kullanımda bulunmayan ama belgede bulunan bir alanı da ister.
2. Cüzdan çekirdeği isteği reddetmez; kapsam dışı alanı fazla istek olarak bildirir ([[ADR-0109]] K1: uyarı, varsayılan
   paylaşmamak).
3. Kişi uyarıya rağmen paylaşır.
4. Doğrulama hattı sunumu E3 adımında reddeder ("scope exceeded").

Böylece [[ADR-0109]] K1 birim testlerinin yanında uçtan uca da kanıtlanır. Sahnenin bugünkü adımları (aracılı istek, dört alan,
sonucu yalnız işverenin okuması, `policy_exceeds_scope`) aynen kalır.

## Değişmeyenler

- Güven listesinde `uses_intermediaries` ve `served_relying_parties` alanları, PV14 ve [[ADR-0104]] IB1–IB2.
- Kayıt sertifikasının biçimi ve alan adları ([[ADR-0026]], [[ADR-0097]]); kayıt sertifikası durum listesi.
- Cüzdanın onay ekranı kuralları: aracılı istekte asıl doğrulayıcının adı gösterilir; kapsam dışı istekte uyarı ([[ADR-0109]]).
- Yakın alan ([[ADR-0103]]): okuyucu kendi sertifikasıyla imzalar; "bir doğrulayıcı adına" istek yoktur. Okuyucunun kayıt
  sertifikası denetimi bu kararla değişmez (bkz. kapatılan soru 6).
- Zincir projeksiyonu ([[ADR-0074]]): doğrulayıcı profilindeki aracı listesi kökteki ilişkiden türetilir; kök aynı kaldığı için
  değişmez. Kullanım düzeyindeki yol bilgisinin projeksiyona girip girmeyeceği zincir açılırken ayrıca ele alınır.

## Kapatılan sorular (proje yönetimi kararı, 2026-12-26)

Taslaktaki altı açık soru kabulle birlikte kapatıldı:

1. **Alanın adı:** `via_intermediary`. "Bu kullanım şu aracı üzerinden" diye okunur ve kayıt sertifikasındaki `intermediary`
   nesnesiyle karışmaz. Öteki adaylar (`intermediary`, `intermediated_by`) seçilmedi.
2. **Alan yoksa anlamı:** kullanım aracısızdır. Kökteki aracı kullanıma miras kalmaz; özel bir "aracısız" değeri yoktur.
3. **Kullanılmayan kök beyanı (K6/4):** yayın durur (yalnız uyarı seçeneği seçilmedi).
4. **Doğrulama hattının girdisi (K4, E3):** `@tamga-network/verifier` doğrulama girdisinde isteğe bağlı `viaIntermediary` (değeri
   sunumu açan aracının `dns_name`'i). Aynı bilgi politika kapsam denetimine ve kayıt sertifikası seçimine isteğe bağlı son
   parametre olarak verilir. Yeni paket, alt yol ya da kategori açılmadı.
5. **Sandbox'taki ikinci kullanım (K7):** kurgusal işverenin aracısız kullanımı `hiring-direct-1` (hizmet `hiring`); aynı belge
   türü ve aynı dört alan; amaç metni "kendi yazılımıyla" doğrulamayı belirtir.
6. **Yakın alanda aracılı sertifika:** bu kararla değişmedi. Yakın alanda yalnız aracısız kullanımın sertifikasının sayılması ayrı
   bir karar konusudur.

# Gerekçe / alternatifler

| Seçenek | Durum | Neden |
|---|---|---|
| **A — İlişki kökte, yol kullanım kaydında; alan yoksa aracısız** | **kabul** | Kök alanlar, PV14 ve Ek I madde 14–16 eşlemesi aynı kalır; tek yeni alan; her sertifika tek yola bağlı; birden çok aracı da çözülür |
| B — Kökte varsayılan, kullanımda geçersiz kılma | ret | Mevcut kayıtlar değişmezdi; ama "aracısız" için özel bir değer ve iki katmanlı kural gerekir |
| C — Kök alan kaldırılır, ilişki yalnız kullanımlardan okunur | ret | PV14'ü, yayımlanmış kayıt türünü, kayıt aracını ve zincir projeksiyonunu değiştirir; Ek I madde 14'ün kayıt düzeyindeki beyanı türetilen bir değere döner; kazanç yok |
| D — İkinci alan adı ve ikinci kayıt (aracısız yol için ayrı doğrulayıcı kaydı) | ret | Karardan önce tek çıkış yolu buydu. Aynı kurum cüzdanda iki ayrı doğrulayıcı gibi görünür; site başına takma ad ve geçmiş ikiye bölünür; ikinci erişim sertifikası ve ikinci kayıt bakımı gerekir; kurumun gerçek durumunu (tek kurum, iki yol) anlatmaz |
| E — Sahnede aracısız isteği barındırılan doğrulayıcının kendi kaydıyla benzetmek | ret | Sahne işverenin değil aracının kaydını sınar; asıl sorunu (bir kurumun iki yolu birlikte kullanamaması) çözmez; barındırılan doğrulayıcı kapsamını aşan isteği zaten oluşturmaz (AP6), bu yüzden sahne için bu kuralı delmek gerekir |
| F — Cüzdan aracılı sertifikayı doğrudan istekte de kabul etsin | ret | [[ADR-0104]] bağlamında kapatılan açığı yeniden açar: sertifikanın hangi yolda geçerli olduğu belirsizleşir |
| G — Yalnız yayıncı değişsin; kapsam hesabı aynı kalsın | ret | Aracı, doğrulayıcının aracısız kullanımına kayıtlı alanları AP6 ve E3'ten geçirebilir (E3 sertifikaya bakmaz); "aracının yetkisi genişlemez" hedefi tutmaz |

**Güvenlik sonuçları.**

- Aracının yetki alanı daralır, genişlemez: karardan önce aracı, asıl doğrulayıcının o türdeki bütün kullanımlarının alanlarını
  isteyebiliyordu; bu kararla yalnız kendisine bağlanmış kullanımlarınkini (K4).
- Her sertifika tek yolda geçerlidir (K5): aracılı sertifika doğrudan istekte, aracısız sertifika aracının isteğinde sayılmaz.
- Aracısız yol yeni bir güven varsayımı getirmez: doğrulayıcının kendi erişim sertifikası zaten kaydındadır ve kayıt sırasında
  kurum kimlik numarasına bağlanır (K6/6).
- Kişiye gösterilen ad değişmez: iki yolda da asıl doğrulayıcının kayıtlı adı görünür.

# Değişmezler

| Kod | Kural |
|---|---|
| IU1 | Bir kullanım ya aracısızdır ya da tek bir aracıya bağlıdır; bağ kullanım kaydında yazılır. Alan yoksa kullanım aracısızdır. |
| IU2 | Kullanımın gösterdiği aracı, doğrulayıcının kökteki aracı listesinde bulunur; ilişki iki kayıtta karşılıklı yazılıdır (PV14). |
| IU3 | Yayıncı aracısız kullanımın kayıt sertifikasına `intermediary` yazmaz; aracılı kullanımınkine yalnız o kullanımın aracısını yazar. |
| IU4 | Kapsam isteğin yoluna göre hesaplanır: aracısız istekte yalnız aracısız kullanımlar, aracılı istekte yalnız o aracıya bağlı kullanımlar sayılır (cüzdan, AP6, E3). |
| IU5 | Bir doğrulayıcı adına yapılan istekte yalnız `intermediary` taşıyan ve `intermediary.sub`'ı isteği imzalayana ait olan kayıt sertifikası sayılır; kimse adına yapılmayan istekte `intermediary` taşıyan sertifika sayılmaz. |
| IU6 | Doğrulama hattına sunumu açan aracı bildirilmezse istek aracısız sayılır. |

# Etki

- **Kod:** `packages/trust` (kullanım şeması), `apps/trust-publisher` (sertifika üretimi, kayıt kaynağı alan listesi, kayıt aracı
  denetimleri, sandbox kayıt kaynağı), `packages/onboard` (kullanım alan listesi), `packages/wallet-core` (kayıt denetiminde
  kullanım süzgeci; K5 kuralı), `packages/verifier` (AP6, sertifika seçimi, E3 girdisi), `apps/verify` (isteği açarken yolu
  bildirir) ve testler.
- **Belgeler:** [[SPEC-TRUST-0001]] (kullanım kaydı alanı), [[SPEC-PROTO-0002]] (kayıt sertifikası bölümü, aracılı istek),
  [[SPEC-API-0001]] (AP6, E3), [[ADR-0017]] uygulama notu (HV6'nın daralması), [[GUIDE-0008]] (kayıt kılavuzu: iki yol),
  çerçeve belgelerinde aracı modelini anlatan bölümler.
- **Yayın sırası:** paketler → barındırılan doğrulayıcı ve yayıncı → sandbox listesi. Cüzdan çekirdeğinin eski sürümü kökteki
  ilişkiye bakmayı sürdürür; aracılı kullanımlar onun için aynı çalışır.

# Durum

**Accepted — 2026-12-26.** DECISIONS: D-REG-9. Proje yönetimi kararı kabul etti ve açık soruları kapattı (alan adı
`via_intermediary`; alan yoksa kullanım aracısızdır; ötekiler taslaktaki önerilen hâliyle). Kod, şartnameler ve sandbox kayıt
kaynağı aynı gün güncellendi; gerçek ağın kayıt defterinde katılmış doğrulayıcı olmadığından oraya yalnız şema ve denetimler girdi.

**Uygulama notu — 2026-12-26 (K6).** Kayıt silinmediği için süresi bitmiş kullanımlar ve kapanmış kayıtlar kaynakta kalır; bu
yüzden iki zorunlu açıklama: (1) süresi bitmiş bir kullanımın aracısı artık kökteki listede yazılı olmayabilir — K6/3 yalnız süresi
bitmemiş kullanımlarda aranır (biçim ve "kendi adı değil" denetimi, K6/2, bitmiş kullanımda da uygulanır; şema her kullanımı
sınar). (2) Kapanmış kayıtta (`REVOKED` / `RETIRED`) bütün kullanımlar kapanmıştır ve kayıt artık değişmez — K6/4 orada aranmaz.
K6/4'te yalnız geçerli (süresi bitmemiş) kullanımlar sayılır: kökte yazılı bir aracı yalnız bitmiş kullanımlarda geçiyorsa yayın
durur (kapatılan soru 3); beyan kökten kaldırılır ya da aracıya bağlı geçerli bir kullanım yazılır. Kayıt aracının `end-use` komutu, biten kullanım aracının son geçerli kullanımıysa beyanı iki kayıttan da kaldırır; süresi kendiliğinden bitmiş kullanımda da aynı komut kullanılır.

**Uygulama notu — 2026-12-26 (sertifika ile kullanımın bağı; K4–K5 ve IU4–IU5'in uygulaması).** Kayıt sertifikasının isteğe
bağlandığı kurum kimlik numarası tek başına yolu ayırmaz: aracı ile kurum, ya da iki aracı aynı numarayı taşıyabilir. Cüzdan
çekirdeği bu yüzden sertifikanın kullanım kimliğini (`intended_use_id`) kayıtla karşılaştırır: doğrudan istekte imzalayanın
aracısız bir kullanımının, aracılı istekte asıl doğrulayıcının isteği imzalayan aracıya bağlı bir kullanımının kimliği olmalıdır;
değilse sertifika geçersizdir ve onay verilmez. İmzalayan listede kayıtlı değilse karşılaştırılacak kayıt yoktur ve bağ aranmaz
([[ADR-0100]] UR3 değişmez). Gömülü açıklama politikası da aynı ayrımı uygular: bir doğrulayıcı adına yapılan istekte
`intermediary` taşımayan sertifika izin taşımaz. İşlem günlüğünün dışa aktarımında amaç ve gizlilik politikası isteğin
yolundaki kullanımdan alınır.

**Uygulama notu — 2026-12-26 (doğrulayıcı tarafı; K4 ve IU4, IU6'nın uygulaması).** Barındırılan doğrulayıcı başkası adına
açtığı sunumda kapsamı yalnız kendi kaydı etkin ve ilişki iki kayıtta karşılıklı yazılıysa hesaplar ([[ADR-0017]] K7); değilse
doğrulayıcı kayıtsız sayılır (AP6 ve E3 kapalı kalır). Doğrulama hattı, sunumun hedefi bir sertifika kimliğiyken
(`x509_hash:`) verilen kayıt o kimliğe ait değilse ve aracı bildirilmemişse sunumu E3'te reddeder: aracı, asıl doğrulayıcının
kaydını verip yolu bildirmeyi unutursa aracısız kapsam kabul edilmez. Kayıt aracı K6/5'i başvuruda ve yeni kullanımda arar.
