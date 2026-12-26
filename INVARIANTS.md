---
document_id: INVARIANTS
title: Bağlayıcı kurallar
status: Active
version: 1.0.0
created: 2026-10-02
last_updated: 2026-12-26
summary: >
  Tüm spesifikasyon ve mimari dokümanlarındaki değişmezlerin (invariant) tek
  indeksi. ÜRETİLEN DOSYADIR — kaynak, her dokümanın kendi "Değişmezler"
  tablosudur (scripts/sync-invariants.mjs). Amacı iki: (1) kod çakışmalarını
  görünür kılmak, (2) bir kuralın hangi dokümanda tanımlandığını hızlıca bulmak.
  Çapraz atıf her zaman `DOC-ID/KOD` biçiminde yapılır.
priority: High
---

# Nasıl kullanılır

**Değişmez kodları doküman kapsamlıdır.** Farklı dokümanlarda aynı kod
bulunabilir — bu yüzden çapraz atıf **her zaman** doküman kimliğiyle yapılır:

```
✓ [[SPEC-CRED-0003]]/S1        doğru
✗ S1                            belirsiz
```

**Adım kodları değişmez değildir.** Doğrulama hattının `A1…E4` adım kodları
([[SPEC-API-0001]] §1) kanoniktir ve `failed_step` alanında kullanılır; değişmez
tablolarıyla karıştırılmamalıdır. Çerçeve belgelerinin (`docs/framework/`) RB-* kuralları
da değişmez değildir; kaynak koda atıf verirler (D-GOV-6).

**Bu dosya üretilir.** Bir değişmezi değiştirmek için kaynak dokümanı
değiştir, sonra `node scripts/sync-invariants.mjs` ile bu indeksi yeniden üret. Elle düzenleme yapılmaz.

**Toplam: 574 kodlanmış değişmez, 110 dokümanda.** Ayrıca bir Draft spec
(SPEC-ID-0001) doküman-kapsamlı **kısa kod atanmamış** numaralı değişmez listesi
taşır; [[SPEC-ID-0002]] ile superseded olduğu için kodlanmadı ve aşağıda
"Kodlanmamış Değişmez Listeleri" altında not olarak izlenir (sayıya dahil değil).

---


## ADR-0013

*"Kimlik belgesi için mdoc"*

| Kod | Açıklama |
|---|---|
| `ADR-0013/MD1` | mdoc yalnızca SD-JWT VC'nin ikinci temsilidir; SD-JWT VC birincil kalır (ADR-0006 değişmez). Bir tipin mdoc'u varsa alanları (veri; ad ve kodlama biçime göre AB PID tablosundan — [[ADR-0045]]), `iat/exp` ve belge sahibi anahtarı SD-JWT ile birebir aynıdır. |
| `ADR-0013/MD2` | mdoc `deviceKey` = SD-JWT `cnf.jwk` (aynı belge sahibi anahtarı, aynı cihaz bağlaması). Ayrı anahtar üretilmez. |
| `ADR-0013/MD3` | mdoc issuerAuth (COSE_Sign1) yalnızca ES256; belge veren sertifikası x5chain'de taşınır ve [[SPEC-TRUST-0001]] güven listesiyle (issuer_id) eşlenir — SD-JWT ile aynı güven çapası. |
| `ADR-0013/MD4` | Doğrulama üç değerli sonucu ([[SPEC-API-0001]]) korur; digest uyuşmazlığı/süre/iptal REJECTED, altyapı erişilemezliği INDETERMINATE. Sonuç nesnesinde ham CBOR ve açıklanmayan alan bulunmaz. |
| `ADR-0013/MD5` | mdoc kişisel veri değerini yalnızca IssuerSignedItem içinde taşır; MSO, çapa günlüğü ve loglar yalnızca digest/anahtar/tarih içerir (DP1/AP3 korunur). |


## ADR-0014

*"Etkinlik kategorisi"*

| Kod | Açıklama |
|---|---|
| `ADR-0014/IC1` | `IssuerCategory` kapalı kümedir; yeni değer yalnızca ADR ile ve enum'un **sonuna** eklenir (sıra numaraları değişmez). |
| `ADR-0014/IC2` | Kategori kaba filtredir, yetki değildir: bir belge verenin belgesinin kabulü `vct` + zaman pencereli şema yetkisiyle ([[SPEC-TRUST-0001]]) belirlenir; kategori tek başına kabul sebebi olamaz. |
| `ADR-0014/IC3` | Kategori değişikliği yeni bir güven listesi sürümüyle yayınlanır ve belgenin `iat`'ına göre değerlendirilen yetkiyi geriye dönük değiştirmez (D-BC-3). |


## ADR-0015

*"Tek güven arayüzü"*

| Kod | Açıklama |
|---|---|
| `ADR-0015/TS1` | Her istemci ve servis güven sorusunu yalnızca `TrustSource` arayüzünden sorar; liste/zincir biçimi arayüz dışında yorumlanmaz (BT4'ün istemcilere genişletilmesi). |
| `ADR-0015/TS2` | Liste doğrulama kuralları tek gerçeklemededir (`trust/core`); başka paket kopyasını tutmaz. |
| `ADR-0015/TS3` | İstemci güven sorusu için Tamga'ya kullanıcıya bağlanabilir çağrı yapmaz; listeler toplu çekilir. |


## ADR-0016

*"Barındırılan belge vermeye erişim"*

| Kod | Açıklama |
|---|---|
| `ADR-0016/HA1` | Dış erişim yalnızca kiracıya bağlı, kapsamlı API anahtarıyla; ortak yönetici anahtarı dışarı açılmaz. |
| `ADR-0016/HA2` | API anahtarı sunucuda yalnızca özetiyle saklanır; loglarda ve denetim kaydında anahtarın kendisi yer almaz. |
| `ADR-0016/HA3` | Bir anahtar yalnızca kendi `slug`'ının yollarında ve kapsamındaki işlemlerde geçerlidir. |


## ADR-0017

*"Doğrulama sonucuna erişim"*

| Kod | Açıklama |
|---|---|
| `ADR-0017/HV1` | Barındırılan doğrulayıcı değer döndüren her ucu yalnızca K1 beyanını doğrulanmış RP'ye açar. |
| `ADR-0017/HV2` | Sunum oluşturan `client_id` dışındaki bir RP sonuç ya da değer alamaz; cevap varlığı sızdırmaz (`404`). |
| `ADR-0017/HV3` | Değerler en fazla bir kez okunur ve sonuçtan en geç 5 dakika sonra bellekten silinir. |
| `ADR-0017/HV4` | Tarayıcıya giden hiçbir jeton ya da adres değer okuma yetkisi taşımaz. |
| `ADR-0017/HV6` | Aracı doğrulayıcı üzerinden gelen istekte cüzdan asıl RP'nin kayıtlı adını gösterir ve kapsamı onun kaydına göre denetler. |
| `ADR-0017/HV5` | RP beyanı: `exp − iat ≤ 60 s`, `jti` tekrar reddi, imzacı sertifika parmak izi güven listesindeki RP kaydıyla eşleşir. |


## ADR-0018

*"Belgelerin üç kapısı"*

| Kod | Açıklama |
|---|---|
| `ADR-0018/DY1` | Çerçeve belgelerinin (FW-*) kamuya açık tek yayın yeri Tamga ARF sitesidir; başka site kopyasını yayınlamaz, bağlantı verir. |
| `ADR-0018/DY2` | Tamga ARF'nin İngilizce çevirisi Türkçe kaynağın aynı sürümünü taşır; sürüm farkı varken yayın yapılmaz. |
| `ADR-0018/DY3` | Tamga ARF sayfaları özel depo yollarına, konuşmalara ya da kiracı verisine bağlantı vermez. |


## ADR-0019

*"Kurum Konsolu"*

| Kod | Açıklama |
|---|---|
| `ADR-0019/KC1` | Konsol kullanıcısı yalnızca bağlı olduğu kurumun verisini görür ve değiştirir. |
| `ADR-0019/KC2` | Konsola giriş passkey iledir; parola saklanmaz. Davet tek kullanımlıktır ve süreli; yalnızca özeti saklanır. |
| `ADR-0019/KC3` | Konsol ve veritabanı günlükleri kişisel veri, claim değeri, status `idx` içermez; kayıt defteri kişisel veriyi yalnızca kurum adına eşleştirme için tutar. |
| `ADR-0019/KC4` | Kayıt defteri "örnek kayıt defteri" olarak işaretlenir; kurumun kendi sistemi (API ya da kaynak bağlantısı) bağlanınca yerini ona bırakır. |


## ADR-0020

*"Yetkili kaynak kurumdadır"*

| Kod | Açıklama |
|---|---|
| `ADR-0020/AS1` | Barındırılan ihraçta belge bilgileri kalıcı olarak tutulmaz; imza anında yetkili kaynaktan okunur. Kalıcı olan yalnız kurumun opak kişi kimliği ve eşleştirme anahtarlarının anahtarlı özetidir. |
| `ADR-0020/AS2` | Kimliğe bağlı teklif, yalnızca sunulan kimlik belgesindeki eşleştirme anahtarları teklifteki özetle eşleşirse belgeye dönüşür. |
| `ADR-0020/AS3` | Tamga teklif için kişinin iletişim adresini almaz; bağlantıyı kurum iletir. |
| `ADR-0020/AS4` | `sandbox` kaynağı yalnız deneme içindir; gerçek kişi verisiyle kullanılmaz. |


## ADR-0021

*"E-posta ve telefon belgeleri"*

| Kod | Açıklama |
|---|---|
| `ADR-0021/CT1` | İletişim belgesi yalnızca kod doğru girildikten sonra verilir; kod tek kullanımlık, süreli ve deneme sınırlıdır. |
| `ADR-0021/CT2` | Adres, numara ve kod günlüğe, olay kaydına ya da veritabanına düz yazılmaz; yalnızca anahtarlı özet saklanır. |
| `ADR-0021/CT3` | İletişim belgesi kimlik bilgisi (ad, TCKN, doğum tarihi) taşımaz ve `category` claim'i içermez. |
| `ADR-0021/CT4` | Test gönderim yolları (`log`, `email-relay`) gerçek kullanıcıya açık ortamda kullanılmaz. |


## ADR-0022

*"Kimlik servisinin sınıfı"*

| Kod | Açıklama |
|---|---|
| `ADR-0022/IDC1` | Tamga'nın kendi işlettiği bir hizmet, bağımsız uygunluk değerlendirmesi olmadan güven listesinde QUALIFIED ya da I3 olarak kaydedilmez. |
| `ADR-0022/IDC2` | Kimlik belgesi `category` claim'i taşımaz; sınıf yükseltilene kadar hiçbir politika kimlik belgesi için I3 istemez. |


## ADR-0023

*"Otomatik kopya yenileme"*

| Kod | Açıklama |
|---|---|
| `ADR-0023/AR1` | Sessiz yenileme yalnız yenileme belirteci olan belgeler için, kurumun ilan ettiği eşikte, uygulama önde ve kilit açıkken ve rastgele gecikmeyle yapılır. |
| `ADR-0023/AR2` | Yenileme belirteci belge verme işlemindeki istemci örneği anahtarına (WIA `cnf`; [[ADR-0060]] RT1) bağlıdır, tek kullanımlıktır ve her kullanımda değişir; her yenilemede aynı örnek anahtarlı cüzdan onayı doğrulanır, DPoP anahtarı değişebilir (RT2). |
| `ADR-0023/AR3` | Kurum yenilemede öznitelikleri yetkili kaynaktan yeniden okur; kaynakta kayıt yoksa belge verilmez ve belirteç iptal edilir. |
| `ADR-0023/AR4` | Kişi alanlarını saklamayan servisler (kimlik, iletişim) yenileme belirteci vermez. Tek istisna ZK kopyası belirtecidir ([[ADR-0044]] ZC3: kişi alanları sunucuda saklanmaz). |
| `ADR-0023/AR5` | Kurum belgesinin sessiz yenilemesinde (kimlik belgesi yenilemesi, [[ADR-0089]], bu kuralın dışındadır) kullanıcı alanlarından biri değiştiyse yeni hâl kişi onaylamadan eski belgenin yerine geçmez ve sunulmaz; onay beklerken o belge için yeni sessiz yenileme yapılmaz. |


## ADR-0024

*"Katılımcı kayıt verisi"*

| Kod | Açıklama |
|---|---|
| `ADR-0024/RPR1` | Yeni ya da güncellenen her doğrulayıcı kaydı, her kullanım kapsamı için bir gizlilik politikası bağlantısı ve en az bir iletişim yolu taşır. |
| `ADR-0024/RPR2` | Doğrulayıcı ve belge veren kayıtları yalnız kurumlar içindir; kayıtta kişi adı ya da kişisel iletişim bilgisi bulunmaz. |
| `ADR-0024/RPR3` | Her doğrulayıcı kaydı yetkili veri koruma kurumunu ve ona ulaşma yolunu belirtir. |


## ADR-0025

*"Cüzdan ve anahtar kanıtı"*

| Kod | Açıklama |
|---|---|
| `ADR-0025/WIA1` | WIA'nın ömrü 24 saatten kısadır; her belge işleminde yeni PoP anahtarlı ve yeni iptal listesi girişli bir WIA kullanılır. |
| `ADR-0025/WIA2` | Cüzdan sağlayıcısı birim kaydında kişisel veri tutmaz; birim iptal edilince o birime verilmiş bütün WIA girişleri iptal olur. |
| `ADR-0025/WIA3` | KA'daki anahtar deposu seviyesi gerçeği söyler; doğrulanmamış bir beyan KA'ya yazılmaz. |
| `ADR-0025/WIA4` | Belge veren, iptal edilmiş bir WIA ya da KA ile belge vermez. |


## ADR-0026

*"Kayıt sertifikaları"*

| Kod | Açıklama |
|---|---|
| `ADR-0026/WRC1` | Kayıt sertifikası yalnız imzalı güven listesindeki kayıttan üretilir; listede olmayan alan ya da tür sertifikaya girmez. |
| `ADR-0026/WRC2` | Kayıt sertifikası kayıt birimi anahtarıyla imzalanır; bu anahtar liste imza anahtarından ayrıdır ve LOTL'de yayınlanır. |
| `ADR-0026/WRC3` | Kayıt sertifikasının geçerliliği en çok 12 aydır ve kaydın ya da kullanımın bitiş tarihini aşmaz. |
| `ADR-0026/WRC4` | Cüzdan, imzası, süresi ya da erişim sertifikası ile bağı doğrulanamayan kayıt sertifikası taşıyan isteğe veri göndermez. |


## ADR-0027

*"İşlem günlüğünü dışa aktarma"*

| Kod | Açıklama |
|---|---|
| `ADR-0027/LX1` | Günlük cihazdan yalnız kişinin başlattığı, kişinin parolasıyla şifreli (TS10 §5) dışa aktarmada çıkar; otomatik ya da sunucuya dışa aktarma yoktur. |
| `ADR-0027/LX2` | Dışa aktarılan günlükte ve taşıma dosyasında belge değeri, kopya ve anahtar bulunmaz. |


## ADR-0029

*"Geliştirme evresinde şemalar"*

| Kod | Açıklama |
|---|---|
| `ADR-0029/DS1` | `SCHEMA_STAGE = "development"` yalnız gerçek kullanıcıya belge verilmeyen evrede kullanılır; ilk gerçek kurum ya da kişi belgesinden önce `stable` yapılır. |


## ADR-0030

*"Ürün adları"*

| Kod | Açıklama |
|---|---|
| `ADR-0030/PN1` | Cüzdan uygulamasının adı her yerde **Tamga Wallet**'tır (tk: Tamga Wallet). |
| `ADR-0030/PN2` | Web sitesi giriş düğmesi ve akışı **"Tamga ile giriş yap"** / "Tamga ile kayıt ol" (en "Sign in with Tamga" / "Sign up with Tamga"; tk "Tamga bilen gir" / "Tamga bilen hasaba dur"). Düğmenin görünümü marka sayfasındadır (`tamga.network/brand`). |
| `ADR-0030/PN3` | Barındırılan doğrulayıcının (aracı doğrulayıcı, [[ADR-0017]]; `verify.tamga.network`) adı **Tamga Verify**'dır. |
| `ADR-0030/PN4` | "TamgaID" ürün adı olarak kullanılmaz. Kod ve veri tanımlayıcıları (`tamga-id` kiracısı, `id.tamga.network`, `urn:tamga:id:*`) değişmez; bunlar ad değil adrestir. |


## ADR-0031

*"Site başına takma ad"*

| Kod | Açıklama |
|---|---|
| `ADR-0031/PS1` | Cüzdan bir siteye yalnız o sitenin kayıtlı `rp_id`'sinden türetilen takma adı sunar; farklı sitelere aynı takma ad gitmez. |
| `ADR-0031/PS2` | Takma ad tohumu kimlik servisinde saklanmaz; ayrı anahtarla (`pseudonymKey`) her doğrulamada yeniden türetilir. |
| `ADR-0031/PS3` | Tohum taşıyan belge türü hiçbir RP'ye sunulmaz; güven listesinde hiçbir kapsamda yer alamaz. |
| `ADR-0031/PS4` | `site-signup` / `site-signin` ve benzeri giriş politikaları `document_number_hash` ya da kimlik numarası istemez. |
| `ADR-0031/PS5` | Takma ad sunumu takma ad anahtarıyla imzalıdır (`aud` = site, `nonce`) ve iptal edilmemiş wallet unit kanıtı taşır. |
| `ADR-0031/PS6` | Kullanıcının takma ada verdiği ad siteye gönderilmez. |


## ADR-0032

*"Sıfır bilgi ispatı (ZK)"*

| Kod | Açıklama |
|---|---|
| `ADR-0032/ZK1` | Kurum belgesinin biçimi ve imzası ZK sunumu için değiştirilmez; ZK yalnız cüzdanda ve doğrulayıcıda. |
| `ADR-0032/ZK2` | Doğrulayıcı yalnız imzalı güven listesinde yayımlanan ve durumu ACTIVE olan devre özetlerini kabul eder; bilinmeyen ya da etkin olmayan devre = RED. |
| `ADR-0032/ZK3` | ZK sunumu yalnız DCQL'de istenen alanları ispatlar; ispat dışı alan doğrulayıcıya gitmez. |
| `ADR-0032/ZK4` | ZK sunumunda iptal listesi indeksi açılmaz; ZK ile sunulan belgenin geçerlilik süresi kısa tutulur (K6). |
| `ADR-0032/ZK5` | ZK desteklenmezse sunum klasik kurallarla (WL5 dahil) yapılır; ispat hatası kullanıcıya "şu an bu yolla gösterilemiyor" diye yansır, veri sızdırmaz. |
| `ADR-0032/ZK6` | Bir belge türünde bir alan adı yalnız bir ad alanında bulunur (K8). |


## ADR-0033

*"Mağaza inceleme kodu"*

| Kod | Açıklama |
|---|---|
| `ADR-0033/RV1` | İnceleme kodu yalnız özetiyle saklanır, süreli (≤ 14 gün) ve tek kullanımlıktır; günlüğe düz yazılmaz. |
| `ADR-0033/RV2` | İnceleme koduyla verilen belge, kimlik servisinin gerçek imzacısıyla imzalanmaz ve yalnız inceleme politikalarında geçer. |
| `ADR-0033/RV3` | İnceleme kodu olmadan canlı kimlik servisi sahte doğrulama sağlayıcısına geçemez. |


## ADR-0034

*"HAIP 1.0 uyumu"*

| Kod | Açıklama |
|---|---|
| `ADR-0034/CI1` | Doğrulayıcı imzalı istekte yalnız `x509_hash` istemci kimliğini kullanır; değer erişim sertifikasından hesaplanır, ayardan okunmaz (HAIP 1.0 §5). |
| `ADR-0034/CI2` | Cüzdan yalnız `x509_hash` öneki kabul eder; özet yaprak sertifikayla eşleşmezse istek reddedilir. Yanıt adresinin alanı imzalayan sertifikanın SAN'ında olmalıdır (yerel geliştirme hariç). |
| `ADR-0034/CI3` | Güven listesi RP kaydında `client_id` yayıncı tarafından erişim sertifikasından hesaplanır; kalıcı kayıt kimliği `dns_name`'dir ve sertifikanın SAN'ında bulunmalıdır. |
| `ADR-0034/CI4` | Kopya ayrımı, takma ad türetme, sunum günlüğü ve aracı ilişkileri `dns_name`'e bağlanır; `x509_hash`'e bağlanmaz. |
| `ADR-0034/CI5` | Geçiş kartı jetonunun `aud`'u RP'nin `dns_name`'idir. |
| `ADR-0034/CI6` | WIA `sub`, aynı cüzdan çözümünü kullanan bütün örneklerde ortak değerdir; örneğe özgü tanımlayıcı taşımaz (HAIP 1.0 §4.4.1). |


## ADR-0035

*"Konumlanma"*

| Kod | Açıklama |
|---|---|
| `ADR-0035/PO1` | Tamga belge, protokol ve güven listesi biçimleri AB standartlarından ayrılmaz; Tamga'ya özgü her ek, standart bir uzantı noktasıyla yapılır ve standart istemcileri bozmaz. |
| `ADR-0035/PO2` | Tamga Network bir cüzdanı adına göre değil, yayınlanmış kurallara ve uyum testlerine göre tanır; kurallara uyan cüzdan sağlayıcısı listeye girebilir. |
| `ADR-0035/PO3` | Tamga'nın vekâleten üstlendiği devlet rolleri (liste işletmecisi, kayıt birimi, kök CA, geçici kimlik sağlayıcı) devredilebilir tasarlanır; devirde belge, cüzdan ve doğrulayıcı tarafında yalnız adres ve imzacı değişir. |
| `ADR-0035/PO4` | Kamuya açık metinlerde Tamga Wallet "EUDI Wallet" ya da "ulusal cüzdan" olarak sunulmaz; doğru ifade "AB uyumlu cüzdan"dır ve uyum test sonuçlarıyla desteklenir. |


## ADR-0036

*"Güven federasyonu"*

| Kod | Açıklama |
|---|---|
| `ADR-0036/FD1` | Dış liste yalnız Tamga imzalı LOTL'da adresi, sabitlenmiş imzacı parmak izi ve kapsamıyla gösterilir; imzacısı LOTL'dakiyle eşleşmeyen liste yüklenmez. |
| `ADR-0036/FD2` | Dış liste kapsamı dışındaki rollere ve belge türlerine kefil olamaz; kapsam dışı kayıtlar yok sayılır. |
| `ADR-0036/FD3` | Dış listenin eksik, bayat ya da doğrulanamaz olması Tamga listelerinin tazeliğini bozmaz; o listeye bağlı her soru UNKNOWN döner. |
| `ADR-0036/FD4` | Bir dış listenin LOTL'a girmesi, değişmesi ya da çıkması proje yönetimi onayıyla olur ve kayıt `approval` alanında belirtilir; yer tutucu içeren kayıt yayınlanmaz. |
| `ADR-0036/FD5` | Tamga türlerinde `vct#integrity` zorunludur; dış türlerde tür güveni dış listenin imzalı kaydından gelir. |


## ADR-0037

*"Tamga Network yalnızca bir ağdır"*

| Kod | Açıklama |
|---|---|
| `ADR-0037/PO5` | Tamga Network hizmet satmaz; ağın belgelerinde ve sitelerinde fiyat, satış ya da ticari hizmet anlatımı bulunmaz. Ticari hizmetler sağlayıcısının adıyla, ağın dışında sunulur. |
| `ADR-0037/PO6` | Ağın referans hizmetleri ve kayıt süreci bütün katılımcılara aynı koşullarla açıktır; hiçbir hizmet sağlayıcıya, Tamga ekibinin şirketi dahil, öncelik ya da ayrıcalık tanınmaz. |


## ADR-0038

*"Sandbox: test ağı"*

| Kod | Açıklama |
|---|---|
| `ADR-0038/SB1` | Sandbox kök sertifikası ve sandbox liste imzacıları gerçek ağın hiçbir listesinde yer almaz; gerçek ağın kök ve imza anahtarları sandbox'ta hiçbir şey imzalamaz. |
| `ADR-0038/SB2` | Sandbox listelerin listesi kendini test olarak işaretler; gerçek ağ için yapılandırılmış bir cüzdan ya da doğrulayıcı sandbox listesini kabul etmez. |
| `ADR-0038/SB3` | Sandbox'ta gerçek kişisel veri bulunmaz; kimlik doğrulama sahte sağlayıcıyla yapılır ve örnek kimlik numaraları geçersiz biçimdedir. |
| `ADR-0038/SB4` | Sandbox'ta verilen her belge ve sandbox'a bağlı her ekran test olduğunu görünür biçimde belirtir. |
| `ADR-0038/SB5` | Sandbox verileri her an sıfırlanabilir; sandbox'a bağlı hiçbir süreç kalıcılık varsaymaz. |


## ADR-0039

*"Doğrulanmış sürücü belgesi bilgisi"*

| Kod | Açıklama |
|---|---|
| `ADR-0039/DL1` | Tamga'nın sürücü belgesi bilgisi belgesi resmî mDL docType'ını ya da namespace'ini kullanmaz; metadata'sında, `not_official_licence` alanında, kartında ve doğrulama sonucunda resmî sürücü belgesi yerine geçmediğini yazar. |
| `ADR-0039/DL2` | Belge kimlik numarası, kısıtlama ya da sağlık kodu, fotoğraf ve adres taşımaz; belge numarası yalnız anahtarlı özet olarak bulunur; sağlayıcının not alanları okunmaz. |
| `ADR-0039/DL3` | Belgenin süresi kartın bitiş tarihini ve kartın incelendiği günden itibaren bir yılı geçmez; otomatik yenileme süreyi uzatmaz. |
| `ADR-0039/DL4` | Bir ülkenin yetkili makamı dijital sürücü belgesi vermeye başlayınca Tamga o ülke için bu türü yeniden vermez. |
| `ADR-0039/DL5` | Belge yalnız cüzdandaki etkin Tamga kimlik belgesinin sunumu üzerine ve karttaki ad ile doğum tarihi o kimlikle eşleşirse verilir; sınıflar okunamıyorsa ya da kart süresi geçmişse verilmez; bağlı kimlik belgesi iptal edilince, yeniden verilince ya da silinince bu belge de iptal edilir ya da silinir. |


## ADR-0041

*"Sandbox'ta kurum test hesapları"*

| Kod | Açıklama |
|---|---|
| `ADR-0041/TI1` | Test kurumu yalnız sandbox'ta vardır; yaprak sertifikalarını yalnız sandbox test kurumları ara sertifika makamı verir; sandbox kökünün özel anahtarı hiçbir sunucuda bulunmaz. |
| `ADR-0041/TI2` | Her test kurumu sandbox listesinde `test_institution: true` taşır ve görünen adı "(TEST)" ile biter. |
| `ADR-0041/TI3` | Sandbox'ta Kurum Konsolu yalnız test kurumlarına hizmet verir; gerçek ağda deneme kayıt defteri kipi açılamaz. |
| `ADR-0041/TI4` | Kimlik numarası sağlama kuralını geçen 11 haneli bir sayı taşıyan test kaydı reddedilir; her kayıt ekranı gerçek kişi verisi girilmemesi için uyarır. |
| `ADR-0041/TI5` | Test kurumları ve onlara ait hesap, kayıt, belge kaydı ve sertifikalar gece sıfırlamasında silinir ve sandbox listesinden çıkar. |
| `ADR-0041/TI6` | Test kurumu açma ve kullanma sınırları IP adresi kullanılmadan uygulanır. 2026-12-04'ten ([[ADR-0105]] SY2): uygulama katmanında IP adresi kullanılmaz; vekil adresi yalnız bellekteki sayaçta kullanır. |


## ADR-0042

*"Ağ ve cüzdanlar: ağ cüzdan işletmez"*

| Kod | Açıklama |
|---|---|
| `ADR-0042/NW1` | Ağ hiçbir cüzdanın uygulamasını, cüzdan sağlayıcısını ya da sitesini işletmez; cüzdanları yalnız güven listesindeki kayıtlarıyla tanır. |
| `ADR-0042/NW2` | Ağın alan adlarında cüzdana ait hizmet çalışmaz. |
| `ADR-0042/NW3` | Sandbox tek test ortamıdır; sandbox'ta cüzdan sağlayıcıyı cüzdan işletir ve sandbox listesine kaydolur. |
| `ADR-0042/NW4` | Ağın arayüzleri ve paketleri cüzdan adını sabit yazmaz; gerekirse güven listesindeki kayıt verisinden alır. |


## ADR-0043

*"Yaş sınırı yok: AB yaklaşımı"*

| Kod | Açıklama |
|---|---|
| `ADR-0043/YS1` | Ağ, cüzdanların güven listesine kaydı için ve kimlik servisinin kimlik belgesi vermesi için asgari yaş şartı koymaz. |
| `ADR-0043/YS2` | Bir belgeyi kimin alabileceğini o belgenin belge vereni belirler; yaşa bağlı doğrulama, doğrulayıcının yalnız gereken bilgiyi istemesiyle yapılır. |


## ADR-0044

*"ZK sunumu için kısa ömürlü kopyalar"*

| Kod | Açıklama |
|---|---|
| `ADR-0044/ZC1` | ZK sunumu yalnız ZK kopyasıyla yapılır; ZK kopyası en çok 24 saat geçerlidir ve iptal listesi taşımaz. |
| `ADR-0044/ZC2` | Ana kimlik belgesi iptal edilmiş ya da askıdaysa kimlik servisi yeni ZK kopyası vermez. |
| `ADR-0044/ZC3` | ZK kopyası yenilemesi kişi alanlarını sunucuda saklamaz; alanlar yalnız kimlik servisinin açabileceği biçimde belirteçte, cüzdanda durur. |
| `ADR-0044/ZC4` | Doğrulayıcı kısa ömür işaretini taşımayan ZK sunumunu, politika açıkça kabul etmedikçe DOĞRULANAMADI sayar. |


## ADR-0045

*"Kimlik belgesinin alan adları: AB PID kodlaması"*

| Kod | Açıklama |
|---|---|
| `ADR-0045/PD1` | Kimlik belgesinin alan adları ve kodlaması AB PID kodlamasına (Uygulama Tüzüğü (AB) 2026/1731: SD-JWT VC Tablo 7–8, mdoc Tablo 6) uyar; iki biçim aynı veriyi taşır. |
| `ADR-0045/PD2` | Dizi değerli alanların (`nationalities`) her öğesi ayrı ayrı seçici açıklanır (RFC 9901 §4.2.2). |


## ADR-0046

*"Gömülü açıklama politikası"*

| Kod | Açıklama |
|---|---|
| `ADR-0046/EP1` | Gömülü açıklama politikası yalnız imzalı Credential Issuer metadata'sında, kurum belgesi yapılandırmasında değer olarak taşınır; belgeye girmez ve doğrulayıcıya gönderilmez. |
| `ADR-0046/EP2` | Cüzdan politikayı belge alırken saklar ve gösterimde ağ isteği yapmadan, kayıt sertifikası ve erişim sertifikasıyla değerlendirir. |
| `ADR-0046/EP3` | Değerlendirme başarısızsa ya da yapılamıyorsa cüzdan onay ekranında ayrı bir uyarı gösterir; varsayılan seçim paylaşmamaktır, son karar kişinindir. |
| `ADR-0046/EP4` | Politika eklenen, değişen ya da kaldırılan yapılandırmanın geçerli belgeleri iptal edilir. |


## ADR-0047

*"Cüzdan birimi iptali, cüzdan dışı iptal yolu ve cihaz kanıtı"*

| Kod | Açıklama |
|---|---|
| `ADR-0047/WR1` | Cüzdan birimi iptali kurum belgelerini iptal etmez; kimlik servisi o birimdeki kendi belgelerini en geç 24 saat içinde iptal eder. |
| `ADR-0047/WR2` | Kurumun `revocation_policy_uri` sayfası ağın ortak iptal politikasına yalnız koşul ekler; ortak koşulları daraltamaz. |
| `ADR-0047/WR3` | Cüzdan sağlayıcısı telefon olmadan çalışan ve kullanıcı hesabı gerektirmeyen bir birim iptal yolu sunar. |
| `ADR-0047/WR4` | Cüzdan sağlayıcısı, kişinin birimin iptal edildiğini cüzdan dışından öğrenebileceği en az bir yol sunar. |
| `ADR-0047/WR5` | W3 seviyesi beyan eden KA yalnız platformun cihaz kanıtı doğrulanmış birime verilir. |


## ADR-0048

*"Kimlik servisinin belgelerinde askı yok; mdoc iptal listesi CWT"*

| Kod | Açıklama |
|---|---|
| `ADR-0048/SU1` | Kimlik servisinin türlerinde belge askıya alınmaz; durum yalnız geçerli ya da iptaldir ve bu türlerin iptal listeleri `bits = 1` ile yayımlanır. |
| `ADR-0048/SU2` | Askı (`0x02`) yalnız şeması `suspension_allowed: true` olan türlerde kullanılır; diğer türlerde belge veren askı değeri yazmaz. |
| `ADR-0048/SU3` | mdoc olarak da verilen türün iptal listesi JWT ve CWT olarak ayrı, opak adreslerde aynı bitlerle yayımlanır; mdoc kopyası CWT adresine, SD-JWT kopyası JWT adresine işaret eder. |


## ADR-0049

*"\"Tamga Network'te listeli\" göstergesi"*

| Kod | Açıklama |
|---|---|
| `ADR-0049/LI1` | Gösterge yalnız yazıdır ("Tamga Network'te listeli" / "Listed on Tamga Network"); logo, AB yıldızları ve renkleri, "güven işareti" ya da "trust mark" sözü kullanılmaz. |
| `ADR-0049/LI2` | Göstergeye dokunulunca imzası doğrulanmış güven listesindeki `wallet_providers[]` kaydı gösterilir. |
| `ADR-0049/LI3` | Cüzdan birimi iptal edilmişse, sağlayıcı ya da çözüm kaydı `ACTIVE` değilse, liste doğrulanamıyorsa ya da cüzdan yalnız sandbox'a bağlıysa gösterge gösterilmez. |


## ADR-0050

*"Kurum belge veren sertifika profili"*

| Kod | Açıklama |
|---|---|
| `ADR-0050/CP1` | Belge veren kurumun belge ve iptal listesi imza sertifikası konu alanında, kayıt sertifikasının `sub`'ıyla aynı `organizationIdentifier`'ı, kurumun resmî adını (`O`) ve ülkesini (`C`) taşır. |
| `ADR-0050/CP2` | Kurum sertifikasında anahtar kullanımı kritik ve yalnız `digitalSignature`'dır; SKI ve AKI zorunludur. |


## ADR-0051

*"Zincir, imzalı listelerin projeksiyonudur"*

| Kod | Açıklama |
|---|---|
| `ADR-0051/CH1` | Zincir imzalı listelerin ve çapa günlüğünün projeksiyonudur; çelişkide imzalı liste geçerlidir; zincir cevabı doğrulama için gerekli değildir ve `UNKNOWN` sonucu kötüleştirmez. |
| `ADR-0051/CH2` | Liste çapası kaydına yalnız liste sürümünün ve çapa günlüğü satırının özeti (hash, sürüm/sıra, zaman) yazılır; liste içeriği, kayıt, belge, belge özeti ya da kişisel veri yazılmaz. |
| `ADR-0051/CH3` | Bir çapa ancak onay eşiği kadar farklı yetkili yazıcı birebir aynı veriyi gönderince onaylıdır; üretimde eşik en az 2'dir. |
| `ADR-0051/CH4` | Liste başına sürüm monoton artar; açılmış sürüm için farklı özet ayrı aday olarak kaydedilir ve çift-konuşma işareti olarak olay yayar ([[ADR-0053]]/AC1–AC3); onaylı kayıt silinmez ve değiştirilmez. |
| `ADR-0051/CH5` | `TAMGA_CHAIN_ENABLED` kapalıyken zincire bağlanılmaz ve yazılmaz; üretimde bayrak ikinci bağımsız işletmeci ve eşik ≥ 2 olmadan açılmaz. |


## ADR-0052

*"Besu yerel izinlendirme"*

| Kod | Açıklama |
|---|---|
| `ADR-0052/LP1` | Zincir düğümlerinde izinlendirme yereldir (`permissions_config.toml`, düğüm ve hesap izin listesi açık); zincir üstü izin kontratı ve Tessera gizlilik grupları kullanılmaz. |
| `ADR-0052/LP2` | İzin listeleri zincirdeki kontrat durumundan türetilir; Governance'ta aktif olmayan validator ya da hiçbir kontratta yetkisi olmayan hesap listeye girmez; elle ekleme yoktur. |
| `ADR-0052/LP3` | Bütün validator'lar aynı hesap listesini ve aynı validator düğüm listesini taşır; fark işletme olayıdır ve giderilene kadar raporlanır. |
| `ADR-0052/LP4` | Yazma yetkisi kontratlarda denetlenir; izin listesi bu yetkiyi genişletmez ve onun yerine geçmez. |
| `ADR-0052/LP5` | Düğümün JSON-RPC ucu internete açılmaz; dış erişim yalnız mTLS'li ters vekil arkasından ve okuma/işlem ad alanlarıyla; `PERM`, `ADMIN`, `QBFT` yalnız yerelden. |


## ADR-0053

*"Liste çapasında rakip adaylar"*

| Kod | Açıklama |
|---|---|
| `ADR-0053/AC1` | Açılmış bir çapa sürümü için farklı veri reddedilmez, ayrı aday olarak kaydedilir; her yazıcı bir sürüm için yalnız bir adayı destekler. |
| `ADR-0053/AC2` | Bir sürüm, eşik kadar farklı ve hâlâ yetkili yazıcının desteklediği ilk aday olunca onaylanır; onaydan sonra kapanır, onaylı kayıt değişmez ve silinmez. |
| `ADR-0053/AC3` | Bir sürüm için ikinci ve sonraki her farklı aday zincirde çelişki olayı (`AnchorConflict`) yayar. |
| `ADR-0053/AC4` | Kümeden çıkarılan yazıcının desteği sayılmaz; eşik yazıcı sayısını aşacak biçimde ayarlanamaz. |


## ADR-0054

*"Zincirde şema ad alanı, devletler arası bağ ve kota kapsamı"*

| Kod | Açıklama |
|---|---|
| `ADR-0054/NS1` | Ulusal şemanın `vct`'si `urn:tamga:<cc>:<alan>:<Tür>:<ana sürüm>` biçimindedir ve `<cc>` kaydı yapan devletin kodudur; ağ şemasının `vct`'si bu biçimde olamaz. |
| `ADR-0054/NS2` | Kurumun kök sertifikası ve halefi kurumla aynı devlete aittir. |
| `ADR-0054/NS3` | Devlet başına günlük yazma tavanı her kayıt kontratında ayrı sayılır; durum listesi yayın tavanı liste başınadır; kurum başına günlük yeni liste kaydı sınırlıdır. |


## ADR-0055

*"Yönetişim: yükseltme bekleme süresi ve kayıt yönetimi önerileri"*

| Kod | Açıklama |
|---|---|
| `ADR-0055/GE1` | Protokol yükseltmesi eşik dolunca kuyruğa alınır ve en erken 7 gün sonra, eşik o anki ACTIVE üyelerden yeniden sayılarak uygulanır. |
| `ADR-0055/GE2` | Yükseltmeyle yapılan başlangıç çağrısı yalnız parametresiz bir fonksiyon seçicisidir; Governance önerileri serbest veri (`bytes`) taşımaz. |
| `ADR-0055/GE3` | Governance'ın kayıt yönetimi işlemleri yalnız türü belli önerilerle ve 2/3 oyla yapılır; genel çağrı önerisi yoktur. |


## ADR-0056

*"Paket API'lerinde güvenli varsayılanlar"*

| Kod | Açıklama |
|---|---|
| `ADR-0056/MR1` | Kabul kararını etkileyen bir güvenlik girdisi (güven çapası, dönüş adresi listesi, iptal sorgusu, RP kaydı, iptal listesi imzacısı) verilmezse işlev reddeder; atlamak yalnız açık `"none"` değeriyle mümkündür. |
| `ADR-0056/MR2` | İptal durumunu denetlemeyen başarılı sonuç bunu açıkça taşır (`statusChecked: false`, `clientStatus: "NOT_CHECKED"`). |
| `ADR-0056/MR3` | Cüzdan, `checkRp`'nin bu isteğe bağlı onayı olmadan sunum yanıtı göndermez. |
| `ADR-0056/MR4` | Geçiş kartı yalnız doğrulama hattının kabul çıktısından ve doğrulanan sunumun anahtarına verilir. |
| `ADR-0056/MR5` | Kayıt sertifikası olmayan istek (cüzdandan cüzdana yakın alan dışında) reddedilir. |
| `ADR-0056/MR6` | E4 yalnız denetim kaydı yazıldıysa `checks_performed`'tadır. |
| `ADR-0056/MR7` | Zaman girdileri birimiyle işaretlidir; yanlış birim hata verir, sessizce yorumlanmaz. |
| `ADR-0056/MR8` | Türü iptal listesi kullanan belgede iptal girişi yoksa doğrulama reddeder. |


## ADR-0057

*"Barındırılan belge vermede kurumun imza anahtarı: uzaktan imza (CSC API)"*

| Kod | Açıklama |
|---|---|
| `ADR-0057/RS1` | Barındırılan serviste kurumun belge ve iptal listesi imza anahtarı kurumda ya da kurumun güven hizmeti sağlayıcısında kalır; servis imzayı CSC API v2 ile ister. |
| `ADR-0057/RS2` | Uzaktan imza hizmetine yalnız imzalanacak verinin SHA-256 özeti gider; belge içeriği ve kişisel veri gitmez. |
| `ADR-0057/RS3` | Servis her uzaktan imzayı kurumun güven listesindeki sertifikasıyla doğrular; doğrulanmayan imzayla belge verilmez. |
| `ADR-0057/RS4` | Gerçek ağda kurum anahtarı servis sunucusunda dosyadan okunmaz. |


## ADR-0058

*"Erişim sertifikası profili (ETSI TS 119 411-8) ve kimlik servisi sertifikasının geçiş zamanı"*

| Kod | Açıklama |
|---|---|
| `ADR-0058/AC1` | Gerçek ağda erişim sertifikasının SAN'ı kayıttaki alan adını ve en az bir iletişim bilgisini (destek adresi) taşır. |
| `ADR-0058/AC2` | Hizmete bağlı erişim sertifikasında hizmet kimliği `OU` alanındadır ve kayıttaki hizmet kimliğiyle aynıdır. |
| `ADR-0058/AC3` | Erişim sertifikası, Tamga'nın beyan edemeyeceği bir AB sertifika politikası tanımlayıcısı taşımaz. |


## ADR-0059

*"Erişim belirteci ömrü içinde birden çok belge isteği"*

| Kod | Açıklama |
|---|---|
| `ADR-0059/AT1` | Erişim belirteciyle yalnız belirtecin kapsadığı belge yapılandırması istenebilir. |
| `ADR-0059/AT2` | Bir erişim belirteciyle verilen toplam kopya sayısı toplu ihraç büyüklüğünü (10) geçmez; sayaç eşzamanlı isteklerde de aşılamaz. Aşan istek HTTP 401 `invalid_token` + `WWW-Authenticate: DPoP` alır (RFC 6750 §3). |
| `ADR-0059/AT3` | Her belge isteği belirtecin bağlı olduğu DPoP anahtarıyla yapılır; belirteç ömrü (≤ 5 dk) yeniden kullanımla uzamaz. |
| `ADR-0059/AT4` | Kimlik servisinde aynı belirteçle sonraki istek ilk isteğin kaydına kopya ekler; önceki paketi iptal etmez; iptal edilmiş ya da silinmiş kayda kopya eklenmez. |
| `ADR-0059/AT5` | Kimlik servisi yetkilendirme kaydındaki kişi alanlarını belirtecin ömrü bitince ya da kopya hakkı dolunca siler. |


## ADR-0060

*"Yenileme belirteci istemci örneği anahtarına bağlı"*

| Kod | Açıklama |
|---|---|
| `ADR-0060/RT1` | Yenileme belirteci istemci örneği anahtarına (ihraçtaki WIA `cnf` parmak izi) bağlıdır; yenilemede aynı anahtarlı WIA zorunludur. |
| `ADR-0060/RT2` | Yenilemede DPoP kanıtı zorunludur; yeni erişim belirteci o istekteki DPoP anahtarına bağlanır. |
| `ADR-0060/RT3` | Cüzdan yenileme bağının örnek anahtarını yalnız o belgeyi veren kurumla kullanır; başka işlemlerde yeni WIA anahtarı kullanır. |


## ADR-0061

*"Takma ad tohumu ayrı belge yapılandırması olarak, standart belge isteğiyle"*

| Kod | Açıklama |
|---|---|
| `ADR-0061/SD1` | Takma ad tohumu belgesi yalnız kimlik belgesini veren erişim belirteciyle, kimlik belgesinden sonra ve bir kez verilir. |
| `ADR-0061/SD2` | Belge yanıtı OpenID4VCI 1.0 §8.3'te tanımlı olmayan üst düzey alan taşımaz. |


## ADR-0062

*"ZK kopyası yenileme belirteci yalnız ZK kopyası kapsamı istendiğinde"*

| Kod | Açıklama |
|---|---|
| `ADR-0062/ZS1` | Kimlik servisi ZK kopyası yenileme belirtecini yalnız yetki ZK kopyası kapsamını kimlik belgesi kapsamıyla birlikte içerdiğinde verir. |


## ADR-0063

*"Zincirdeki iptal listesi kaydı listenin kendi bit sayısını kabul eder"*

| Kod | Açıklama |
|---|---|
| `ADR-0063/BL1` | Zincirdeki iptal listesi kaydı listenin kendi `bits` değerini tutar; değer 1, 2, 4 ya da 8'dir, kayıtta bir kez yazılır ve listenin ömrü boyunca değişmez. |
| `ADR-0063/BL2` | İptal listesi kaydına belge türü, şema, iptal biti ya da kişisel veri yazılmaz; türe göre bit kuralı yayıncıda ve doğrulayıcıda uygulanır. |


## ADR-0064

*"Kimlik belgesinde yaş eşikleri: `age_over_15` ve `age_over_NN` deseni"*

| Kod | Açıklama |
|---|---|
| `ADR-0064/YE1` | Kimlik belgesinin yaş alanları ISO/IEC 18013-5 `age_over_NN` adıyla ve boolean değerle, SD-JWT VC'de ve mdoc'ta aynı adla taşınır. Eşik kümesi kapalıdır (bugün 15, 18 ve 21; [[ADR-0092]]); yeni eşik yalnız ADR ile eklenir. |
| `ADR-0064/YE2` | Yaş alanı ihraç anında kimlik servisinde doğum tarihinden türetilir ve seçici açıklanır; yaş doğrulaması doğum tarihini açmaz; ağın doğrulayıcı politikaları tek eşik ister. |
| `ADR-0064/YE3` | ZK kopyası kimlik belgesinin yaş alanlarından başka kişi alanı taşımaz; yeni bir yaş eşiği eşitlik devresiyle ispatlanır, devre kaydı değişmez. |


## ADR-0065

*"Kapı terminalleri doğrulama servisine kimlik gösterir: terminal anahtarı"*

| Kod | Açıklama |
|---|---|
| `ADR-0065/TK1` | `POST /terminal/verify` yalnız bir terminal grubuna bağlı terminal anahtarıyla (`Authorization: Bearer`) çalışır; anahtarsız ya da geçersiz anahtarlı istek 401 alır ve jeton okunmaz, tekrar listesine ve sayaçlara dokunulmaz. Gövdedeki `terminal_group` anahtarın grubundan farklıysa 403. |
| `ADR-0065/TK2` | Terminal anahtarlarını işletmeci doğrulayıcının yönetici uçlarından verir ve iptal eder; anahtar yalnız verildiği yanıtta görünür; grup yüklü bir politikanın terminal grubu olmalıdır. |
| `ADR-0065/TK3` | Doğrulayıcı anahtarın yalnız özetini saklar (kişisel veri yok) ve sabit zamanlı karşılaştırır; ortamdan yüklenen anahtar yalnız yerel geliştirme ve sandbox içindir. |


## ADR-0066

*"ETSI TS 119 612 XML liste görünümü"*

| Kod | Açıklama |
|---|---|
| `ADR-0066/TX1` | TS 119 612 XML, yalnız imzalanmış Tamga ülke listesinden ve LOTL'dan, aynı sürümle (`TSLSequenceNumber` = `version`) üretilir; XML'de JSON listesinde olmayan kayıt bulunamaz; çelişkide JSON geçerlidir. |
| `ADR-0066/TX2` | XML'de AB anlamında bildirilmiş ya da nitelikli olma iddiası taşıyan ETSI URI'si (`EUgeneric`, `EUappropriate`, `granted`, `recognisedatnationallevel`, `…/QC`) kullanılmaz; liste türü, durum ve kural URI'leri slot işletmecisinin köküdür. |
| `ADR-0066/TX3` | İmza XAdES-B-B, zarflanmış, Exclusive C14N; KeyInfo'da yalnız imzacı sertifikası; imzacı sertifikası TS 119 612 §5.7.1 profiline uyar. Gerçek ağda profile uymayan imzacıyla ya da eksik yayın verisiyle XML yayınlanmaz. |
| `ADR-0066/TX4` | Kayıt silinmez: etkin olmayan hizmet durumuyla ve geçmişiyle listede kalır; `RESERVED` / `PROVISIONAL` kayıt, doğrulayıcı ve kişisel veri XML'e girmez. |
| `ADR-0066/TX5` | Üretim bayrakla açılır (varsayılan kapalı); gerçek ağda açılış proje yönetimi onayıyla, sandbox ve bağımsız doğrulamadan sonra. |


## ADR-0067

*"İstek nesnesinin her çekimi ayrı dal, ret yalnız kendi dalını kapatır"*

| Kod | Açıklama |
|---|---|
| `ADR-0067/RQ1` | `request_uri`'nin her çekimi (GET ya da POST) yeni bir çekim dalı açar: taze `state` (≥ 128 bit; QR'da, `request_uri` ve `response_uri` yolunda yok), taze `nonce` ve taze efemer şifreleme anahtarıyla yeni imzalı istek nesnesi; sunum açılırken üretilen ilk nesne verilmez. POST çekimde `wallet_nonce` geri yazılır; GET desteklenir. |
| `ADR-0067/RQ2` | Cüzdanın hata yanıtı (şifresiz ya da şifreli) yalnız `state`'inin ait olduğu dalı kapatır; sunum yalnız tek çekimi varsa ve o dal kapandıysa REJECTED olur, yoksa süresi bitene dek açık kalır ve ilk geçerli sunum kazanır. Kapanmış dala gelen sunum kabul edilmez. Sunumun dalsız yolu (DC API, Ek C) varsa QR dalının reddi sunumu REJECTED yapmaz (2026-12-04, [[ADR-0101]] BD1). |
| `ADR-0067/RQ3` | Ret yanıtı 200'dür (OpenID4VP 1.0 §8.2); retin `redirect_uri`'si durum jetonu, kontrol görünümü anahtarı, yetki kodu ya da veriye erişim veren başka bir değer taşımaz. |
| `ADR-0067/RQ4` | Hiçbir dalın anahtarıyla çözülemeyen yanıt sunuma dokunmaz ve deneme sayılmaz; çözülmüş ama sahiplik kanıtına ulaşmayan yanıt yalnız kendi dalının denemesidir (5'te dal kapanır). Dalsız yolu olan sunumda deneme sınırı yalnız dalı kapatır (2026-12-04, [[ADR-0101]] BD1). |
| `ADR-0067/RQ5` | Meşru çekime sabit dal sınırıyla 429 verilmez; bellek sınırlıdır: dal imzalı nesneyi tutmaz, yumuşak sınırda (10) önce kapanmış, sonra hiç yanıt almamış ve yaşlı (≥ 120 sn) en eski dal atılır, sert tavanda (32) yaş koşulu düşer, ortak dal bütçesi bütün sunumları kapsar; yanıtı işlenmekte olan dal atılmaz. Çekim hız sınırı istemci adresi başınadır, sunum başına değil. Kapanmış ya da süresi geçmiş sunumda dal açılmaz. (Değişiklik notu 2026-10-29) |
| `ADR-0067/RQ6` | Digital Credentials API yolunun istek nesnesi bir dal değildir: `state`'iyle ret kabul edilmez, deneme sınırı bu yolda sunum başınadır. |


## ADR-0068

*"Kayıt sertifikası politikası ve durum listesi"*

| Kod | Açıklama |
|---|---|
| `ADR-0068/WRS1` | Kayıt sertifikası Tamga'nın kendi politika OID'ini ve politika belgesinin adresini taşır; ETSI'nin AB politika OID'i (`0.4.0.19475.3.1`) Tamga sertifikasına yazılmaz. |
| `ADR-0068/WRS2` | Kayıt kurumu kayıt sertifikaları için herkese açık, imzalı, 1 bitlik bir Token Status List yayımlar; liste LOTL'deki kayıt kurumu anahtarıyla imzalanır ve en geç 24 saatte bir yeniden imzalanır. |
| `ADR-0068/WRS3` | Kayıt ya da kullanım sona erince, askıya alınınca, iptal edilince veya sertifika içeriği değişince eski kayıt sertifikası aynı yayında iptal edilir; iptal edilen indeks yeniden kullanılmaz. |
| `ADR-0068/WRS4` | Cüzdan iptal edilmiş kayıt sertifikası taşıyan isteğe veri göndermez ve iptal edilmiş sertifikalı belge verenden belge istemez; durum denetlenemezse kişiyi uyarır. |


## ADR-0069

*"Kapı grupları güven listesinde: kurum, politika, sertifika; terminal anahtarı kurum adına"*

| Kod | Açıklama |
|---|---|
| `ADR-0069/TG1` | Kapı grubu doğrulayıcı kaydının `terminal_groups[]` öğesidir; `group_id` bütün listede tektir; etkin grup listede bulunan bir kuruma (`institution_id`) ve en az bir kapı politikasına bağlıdır; yayıncı bu koşulu sağlamayan grupla yayın yapmaz. |
| `ADR-0069/TG2` | Kurum adına terminal anahtarı yönetimi kuruma daraltılmış belirteçle yapılır: kurum yalnız imzalı listede kendisine bağlı etkin grubun anahtarını alır, yalnız kendi anahtarlarını görür ve iptal eder; anahtar kaydı grubun kurumunu taşır; anahtarın kendisi yalnız verildiği yanıtta görünür. |
| `ADR-0069/TG3` | Listede geri çekilmiş grubun ya da kurumu değişmiş grubun anahtarı kapıda geçmez (403, jetona dokunulmaz) ve bu gruba anahtar verilmez; grup listede yoksa [[ADR-0065]] TK1–TK3 geçerlidir. |


## ADR-0070

*"Geçici işletmeci zinciri: vakıf kurulana kadar ağın kendi hizmetleri Tamga Network adına geçici işletmecide"*

| Kod | Açıklama |
|---|---|
| `ADR-0070/OP1` | Liste işletmecisi ve şema sahibi adı "Tamga Network"tür (`status: provisional` vakıf kurulana kadar); geçici işletmecinin adı yalnız ağın kendi hizmet kayıtlarında, onların sertifikalarında ve tüzel kişi gerektiren belgelerde yer alır. |
| `ADR-0070/OP2` | Geçici işletmecinin adı, kimlik numarası ve adresi tek yapılandırma değerinden gelir; liste yayıncısı bu değerden farklı bilgi taşıyan kendi kaydıyla ya da "Tamga Network" dışında bir liste işletmecisi adıyla yayın yapmaz. Sandbox ortamı (`environment: "sandbox"`) açık istisnadır: sandbox'ta liste işletmecisi adı "(TEST)" ibaresi taşımak zorundadır ve liste "Tamga Network Sandbox (TEST)" adıyla yayımlanır; gerçek ağın adıyla sandbox listesi yayımlanmaz. |
| `ADR-0070/OP3` | Vakfa devir yalnız bu değeri ve ona bağlı kayıtları ve sertifikaları değiştirir; liste işletmecisi adı, `ca_id`, `vct` ve kurumların kalıcı kimlikleri değişmez. |


## ADR-0071

*"Geçici dönemde ağın finansmanı: hizmet ücreti yok; vakıf hibe ve devlet/üye katkısıyla"*

| Kod | Açıklama |
|---|---|
| `ADR-0071/FN1` | Geçici dönemde ağ hiçbir katılımcıdan liste kaydı, belge verme, doğrulama, kimlik servisi ya da liste hizmeti ücreti almaz; kişiler için ağ her zaman ücretsizdir. |
| `ADR-0071/FN2` | Mali katkı (hibe, bağış, devlet/üye katkısı, geçici işletmecinin giderleri karşılaması) kayıt kararına, güven listesindeki yere, katılım kapılarına ya da yönetişim oyuna etki etmez. |


## ADR-0072

*"Değer katmanı askıda: ADR-0003 kancaları araştırma yönü"*

| Kod | Açıklama |
|---|---|
| `ADR-0072/VL1` | Ağ token ihraç etmez; ödeme, mutabakat ya da değer aktarımı işlemez; değer katmanı yönetişim kurumunun kararı, bağımsız güvenlik incelemesi ve yeni bir ADR olmadan açılmaz. |


## ADR-0073

*"Zincir–liste eşdeğerliğinin uygulanabilirliği: göç kipi, sert iptal, şema sürümleri, doğrulayıcı kimliği, durum eşlemesi"*

| Kod | Açıklama |
|---|---|
| `ADR-0073/CE1` | Göç kipi her kayıt kontratında Governance önerisiyle bir kez açılır; pencere en çok 30 gündür ve süre dolunca kendiliğinden kapanır; kapanınca hiçbir yolla (yükseltme dahil) yeniden açılamaz. Kip açıkken geçmiş tarih yazılabilir ama hiçbir tarih blok zamanından ileri olamaz, kayıt başına sıra korunur ve günlük kotalar uygulanmaz; kip kapalıyken tarihler blok zamanıdır (CE2 hariç). |
| `ADR-0073/CE2` | Sert iptal tarihi (`invalidatesFrom`) kurumun geçerlilik başlangıcı ile iptal anı arasındadır; yazıldıktan sonra silinmez, yalnız geriye çekilebilir; `iat` bu tarihe eşit ya da sonraysa belge kabul edilmez. Değişti (2026-12-04, [[ADR-0099]] VT1): ele geçirilmede `iat`'a bakılmaz, kaydın hiçbir belgesi kabul edilmez; kontrat zincir açılınca uyarlanır. |
| `ADR-0073/CE3` | Şemanın `vctURI`'si ve yazılmış her içerik özeti değiştirilmez ve silinmez; yeni sürüm özeti yalnız eklenir. |
| `ADR-0073/CE4` | Doğrulayıcının zincir ve liste kimliği `keccak256(dns_name)`'dir; erişim sertifikasının yenilenmesi kimliği değiştirmez. |
| `ADR-0073/CE5` | Kontrat C1/C2/C3'ü belgenin `iat` anındaki duruma göre, yarı açık aralıklarla değerlendirir (askı kalkınca askıdan önceki belgeler geçerlidir; kurum askıdayken bütün belgeleri RED — [[ADR-0088]] SI1); liste durumları kontrata eşleme tablosuyla yazılır. |
| `ADR-0073/CE6` | Göç, `trust:chain-replay` eşdeğerlik testinde C1/C2/C3/D5 cevaplarında ACCEPTED/REJECTED farkı kalmadan kapanmaz. |


## ADR-0074

*"Projeksiyon kapsamı 0.8: imzalı listelerdeki bütün güven kayıtları zincirde"*

| Kod | Açıklama |
|---|---|
| `ADR-0074/PJ1` | İmzalı listelerde güven kararını etkileyen her kayıt zincirde bir kayda ya da çapaya eşlenir; liste kaynak kalır ve çelişkide liste geçerlidir. |
| `ADR-0074/PJ2` | Zincire kişisel veri ve serbest metin yazılmaz; kayıt ayrıntıları yalnız kanonik JSON özeti ve mevcut `metadataURI` ile temsil edilir; yeni `string` alanı ve serbest `bytes` eklenmez. |
| `ADR-0074/PJ3` | Ağ düzeyi kayıtlar (cüzdan sağlayıcı, ZK devresi, dış liste, belge kategorisi, liste imzacısı, liste işletmecisi, slot) yalnız Governance önerisiyle ya da göç kipinde göç yürütücüsüyle yazılır. |
| `ADR-0074/PJ4` | Sandbox listeleri ve çapa günlüğü üretim zincirine yazılmaz ve yeniden oynatılmaz. |
| `ADR-0074/PJ5` | Liste görünümleri ve kayıt sertifikası durum listesi çapa günlüğüne satır olarak girer ve zincirde kaynak sürümüyle çapalanır; görünüm kaynakla çelişirse kaynak geçerlidir. |


## ADR-0075

*"Doğrulayıcı alan adı kimliğinin sahipliği ve iptal sonrası yeniden kayıt"*

| Kod | Açıklama |
|---|---|
| `ADR-0075/RO1` | Doğrulayıcı kimliğinin (`rpId = keccak256(dns_name)`) sahibi devlet yalnız Governance'ın türü belli **devir** önerisiyle (2/3) değişir. Öneri, kayıtta önce sabitlenen içeriğin özetini (`stageId`) taşır; içerik kimliği, eski ve yeni devlet kodunu, yeni dönemin ad özetini ve erişim sertifikası parmak izini ve gerekçe özetini içerir (serbest metin yok, [[ADR-0074]] PJ2). Devir yalnız iptal edilmemiş kayda ve başka bir etkin üye devlete yapılır. |
| `ADR-0075/RO2` | `REVOKED` bir dönem için kesin kalır. Aynı kimliğin **yeniden kaydı** yalnız Governance'ın türü belli yeniden kayıt önerisiyle (2/3) ve yalnız iptal edilmiş kayıtta açılır (aynı ya da başka etkin üye devlet). |
| `ADR-0075/RO3` | Devir ve yeniden kayıt yeni bir **kayıt dönemi** başlatır (ACTIVE, yürütme anından). Kayıt silinmez; durum geçmişi ve dönem listesi yalnız eklenir; eski dönemin olayları ve kayıtları korunur. Yeni dönem eski dönemin kapsamlarını, kayıt verisini ve kapı gruplarını devralmaz; eski dönemin açık kapı grupları kapanır. `t` anındaki okumalar (`relyingPartyAt`, `isRelyingPartyAcceptableAt`) o andaki döneme göre cevap verir. |
| `ADR-0075/RO4` | Sabitlemeden sonra kayda başka bir dönem eklendiyse öneri bayattır, yazılmaz; öneri türü sabitlenen içeriğin türüyle aynı olmalıdır. |
| `ADR-0075/RO5` | İmzalı listede de aynı kural: `dns_name` durumu ne olursa olsun ikinci kez kaydedilmez; sahiplik değişimi ve iptal sonrası yeniden kayıt yalnız proje yönetimi onaylı açık işlemle yapılır. Yeniden kayıt aynı kayda yeni dönem olarak eklenir (`status_history` → `ACTIVE`, gerekçede onay kaydı); eski kullanımlar kapanmış hâlde kalır. Gerçek ağ kayıt defterine yazım ayrıca `TAMGA_CONFIRM_PROD` kapısından geçer. |


## ADR-0076

*"İki üyeli ağda çıkış ve yönetişimin sürekliliği"*

| Kod | Açıklama |
|---|---|
| `ADR-0076/GC1` | Tek taraflı çıkış (`Governance.withdraw`) yalnız ağda en az üç etkin üye varken geçer; etkin üye sayısı 2 ya da daha az iken reddedilir (`TooFewMembers`). Çıkış da çıkarma da etkin üye sayısını asgari mutlak oyun (2) altına indiremez: yönetişim her zaman karar alabilir durumda kalır. |
| `ADR-0076/GC2` | İki üyeli ağda çıkmak isteyen üyenin yolu sıralıdır: önce üçüncü bir üye kabul edilir (`proposeStateAdmission`, iki üyenin oyuyla), sonra üye `withdraw` ile çekilir; bu ikinci adım oy gerektirmez. Kabul gerçekleşene kadar üye validator'ını durdurabilir ve kayıt yazmayı bırakabilir; üyeliği sürer. |
| `ADR-0076/GC3` | [[ADR-0002]] #5 bu kayıtla okunur: çıkış hakkı kalkmaz, sıraya bağlanır. En az üç etkin üyeli ağda tek taraflıdır, oy gerektirmez ve kodla güvence altındadır. Çıkışın belgeler üzerindeki etkisi değişmez: verilmiş belgeler ve mevcut kayıtlar geçerli kalır ([[ADR-0002]] #4). |
| `ADR-0076/GC4` | Ağ en az iki kurucuyla kurulur: `Governance.initialize` ikiden az kurucuyu reddeder (`FounderMismatch`). Kurulum betikleri ve anahtar haritası aynı kuralı dağıtımdan önce denetler; tek kuruculu kurulum için bayrak ya da istisna yoktur. |


## ADR-0077

*"Zincir Cancun kural setiyle kurulur"*

| Kod | Açıklama |
|---|---|
| `ADR-0077/CR1` | Zincirin kural seti genesis'te açıkça yazılır ve ilk bloktan Cancun'dur (`shanghaiTime: 0`, `cancunTime: 0`); yerel geliştirme zinciri, test ağı ve gerçek ağ aynı kural setini kullanır. Başka bir kural setine geçiş yeni bir karar kaydı ister. |
| `ADR-0077/CR2` | Kontratların derleme hedefi ve kontrat testlerinin koştuğu ağın kural seti, zincirin kural setiyle aynıdır (`cancun`). |
| `ADR-0077/CR3` | Yükseltme önerisi yeni implementasyonun kod özetini sabitler ve yürütmede karşılaştırır; bu denetim kural setinden bağımsız olarak kalır. |


## ADR-0079

*"Başka devletin ulusal şemasına yetki: şema sahibi devletin onayı"*

| Kod | Açıklama |
|---|---|
| `ADR-0079/FS1` | Bir devlet, kendi kurumunu başka bir devletin ulusal şemasına ancak şema sahibi devletin o devlet için yazdığı, yürürlükteki onay kaydıyla yetkilendirebilir. Ağ şemaları ve devletin kendi ulusal şemaları bu kuralın dışındadır. |
| `ADR-0079/FS2` | Onay kaydını yalnız şema sahibi devlet yazar ve geri alır; kayıt şema ve yetki alan devlet başınadır, zaman penceresi taşır ve ancak şema sahibi devlet yetki alan devleti tanıyorken yürürlüktedir. |
| `ADR-0079/FS3` | Doğrulamada başka devletin ulusal şemasıyla verilmiş belge, belgenin `iat` anında hem kurumun şema yetkisi hem şema sahibinin onayı yürürlükteyse kabul edilir; onayın sonradan geri alınması daha önce verilmiş belgeleri geçersiz kılmaz. |


## ADR-0080

*"Kimlik doğrulama bağlantısının iletilmesine karşı iki katman: cüzdanda son onay ve doğrulama öncesi uyarı"*

| Kod | Açıklama |
|---|---|
| `ADR-0080/VL1` | Kimlik belgesi, akışı başlatan cüzdanda kişi doğrulanan kimliğin maskeli özetini görüp "bu benim" diye onaylamadan verilmez. Onay yoksa ya da kişi reddederse belge verilmez, akış kapanır ve sağlayıcıdaki oturum silinir. |
| `ADR-0080/VL2` | Maskeli özet yalnız adın ve soyadın baş harflerinden ve doğum yılından oluşur; yalnız akışı başlatan cüzdana, o cüzdanın anahtarına bağlı kanaldan döner; adrese, günlüğe ve denetim kaydına yazılmaz ve akış bitince tutulmaz. |
| `ADR-0080/VL3` | Kimlik doğrulama başlamadan önce, doğrulamayı yapan kişiye bu doğrulamanın hangi cüzdan için yapıldığı ve bağlantıyı kendisi açmadıysa devam etmemesi gerektiği gösterilir. Sağlayıcının sayfası bu metni taşıyamıyorsa kimlik servisinin kendi ara sayfası sağlayıcının önüne konur. |
| `ADR-0080/VL4` | Gerçek ağda kimlik doğrulama, VL1–VL3 uygulanmadan herkese açılmaz. |


## ADR-0081

*"Sınama kayıtlarının listeden çıkarılması"*

| Kod | Açıklama |
|---|---|
| `ADR-0081/RR1` | Gerçek ağın güven listesinden kayıt silinmez: belge veren, doğrulayıcı, kapı grubu, kök CA ve şema kaydı kapanınca durumu değişir, geçmişi listede kalır ([[SPEC-TRUST-0001]]/TL2). Gerçek bir kurumun kaydı için istisna yoktur. |
| `ADR-0081/RR2` | Listeden yalnız sınama kaydı çıkarılabilir: kurum katılımından önce sınama amacıyla konmuş, hiçbir gerçek kişiye belge vermemiş ve hiçbir gerçek sunum almamış kayıt. Çıkarma proje yönetiminin kararıyla yapılır; gerekçesi, kayıt sayıları ve karar tarihi herkese açık değişiklik günlüğüne ad ve kimlik taşımayan bir satırla yazılır. Yayıncı, sayıları birebir tutan onaylı çıkarma kaydı olmadan kayıt eksilten listeyi yayımlamaz. |
| `ADR-0081/RR3` | İstisna, ilk katılımcı kurum (sınama amacıyla konmamış ve ağın geçici işletmecisinin kendi servisi olmayan belge veren ya da doğrulayıcı) gerçek ağın listesine girdiği yayınla kapanır; sonrasında gerçek ağın listesinden hiçbir kayıt çıkarılmaz. Sınama yalnız sandbox'ta yapılır; gerçek ağın listesine sınama kaydı konmaz. |
| `ADR-0081/RR4` | Çıkarılan kayıtları taşıyan imzalı liste sürümleri arşivde kalır ve değiştirilmez; çıkarma sürüm numarasını ve özet zincirini kesmez. |


## ADR-0082

*"Düzeltilebilir kurum halefi ve devlet başına delege anahtarı"*

| Kod | Açıklama |
|---|---|
| `ADR-0082/IS1` | İptal edilmiş (`REVOKED`) bir kurumun halefini yalnız kurumun devleti sonradan yazar: düzeltir, değiştirir ya da kaldırır (`setIssuerSuccessor`). Halef iptaldeki kurallara uyar: aynı devletin o anda `ACTIVE` kurumu, kurumun kendisi değil ([[ADR-0054]] NS2); sıfır halefi kaldırır. İptal edilmemiş kurumda çağrı reddedilir (`IssuerNotRevoked`): halef iptalle birlikte gelir. |
| `ADR-0082/IS2` | Halef yalnız iptal listesi yayın yetkisini belirler ([[SPEC-BC-0001]] I4); belgelerin kabulünü (C1/C2), kurumun durum geçmişini ve iptal anını değiştirmez. Halef zinciri tek seviyede kalır: halef kapanırsa devlet yenisini yazar. Her değişiklik zincirde olayla görünür (`IssuerSuccessorSet`). |
| `ADR-0082/DK1` | Delege anahtarı eşlemesi devlet başınadır. Bir devletin delege listesini yazması ya da boşaltması yalnız o devletin eşlemesini değiştirir; başka devletin delege atamasını engelleyemez ve yetkisini düşüremez. `DelegateKeyInUse` kalkar. |
| `ADR-0082/DK2` | N1 aynen sürer: bir devletin kaydına yalnız o devletin delegesi yazar. Bir anahtar birden çok devletin listesinde bulunabilir; her devlet kendi listesinden sorumludur (başka devletin anahtarını listesine yazan devlet, o anahtara yalnız kendi kayıtları üzerinde yetki vermiş olur). Validator adresi için tek devlet kuralı (`ValidatorInUse`) değişmez. |


## ADR-0083

*"Kimlik belgesinin çipini kimlik servisi doğrular; cüzdan yalnız okuyucudur, yüz ve canlılık sağlayıcıda kalır"*

| Kod | Açıklama |
|---|---|
| `ADR-0083/CV1` | Çip verisi kimlik servisinde sunucu tarafında doğrulanır (pasif doğrulama ve varsa kopya denetimi); cüzdanın ya da telefonun bildirdiği doğrulama sonucu kabul edilmez. |
| `ADR-0083/CV2` | `document_chip_verified: true` yalnız pasif doğrulama, kopya denetimi (AA ya da CA) ve DG2 ile canlı yüz eşleşmesi birlikte başarılıysa yazılır; aksi hâlde `false`. |
| `ADR-0083/CV3` | Etkin doğrulama (AA) sınaması kimlik servisince üretilir, tek kullanımlıktır, akışa bağlıdır ve kısa ömürlüdür. |
| `ADR-0083/CV4` | Cüzdan çip verisini yalnız okur ve değiştirmeden kimlik servisine iletir; doğrulamaz, karar vermez, saklamaz, günlüğe yazmaz ve sağlayıcıyla konuşmaz. Çip erişim anahtarı (MRZ/CAN) telefondan çıkmaz. |
| `ADR-0083/CV5` | Ham çip verisi ve DG2 fotoğrafı belge verme anından sonra tutulmaz, günlüğe ve denetim kaydına yazılmaz. |
| `ADR-0083/CV6` | Yüz ve canlılık sağlayıcısı kimlik servisinde bir bağdaştırıcının arkasındadır; kimlik belgesine, güven listesine ve cüzdana sağlayıcıya özgü bir değer girmez. |
| `ADR-0083/CV7` | Çip yolu hukuki görüş olumlu gelmeden hiçbir ortamda açılmaz. Kodu yazılabilir, ama varsayılanı kapalı bir anahtarın arkasında durur: kimlik servisi anahtar açıkken sunucuda çalışmayı reddeder; cüzdanın mağaza derlemelerinde çip okuma bulunmaz; kod yalnız yerel testlerde sahte belge verisiyle çalışır. Bir ülkenin belgesi için çip yolu, o ülkenin kök sertifikası güvenilir kaynaktan alınmadan ve hukuki incelemesi olumlu sonuçlanmadan gerçek ağda açılmaz. |


## ADR-0084

*"Liste kaynak, zincir tanık"*

| Kod | Açıklama |
|---|---|
| `ADR-0084/LS1` | İmzalı güven listeleri ve çapa günlüğü ağın tek ve asıl güven kaynağıdır; zincir tanıktır. Bu yön bütün zincir aşamalarında geçerlidir; zinciri kaynak yapmak yeni bir karar kaydı ister. |
| `ADR-0084/LS2` | Doğrulama kararı (C1, C2, C3, D5 ve kayıtlara bakan öteki adımlar) yalnız imzalı listeden verilir; zincirden okuyan güven kaynağı hiçbir doğrulama kararında tüketilmez. |
| `ADR-0084/LS3` | Zincir okuması yalnız çapraz denetim ve şeffaflık içindir; doğrulama sonucunu hiçbir yönde değiştirmez ve doğrulama için hiçbir zaman gerekli değildir. |
| `ADR-0084/LS4` | Zincirin durması, erişilememesi, geride kalması ya da zincire yazımın düşmesi liste yayınını, iptal listelerini, doğrulamayı ve cüzdanları etkilemez; zincir işleri yayından sonra ve yayından bağımsız çalışır. |
| `ADR-0084/LS5` | Zincir ile liste arasındaki her fark alarm üretir ve şeffaflık raporuna girer; düzeltme listeden zincire doğrudur, zincir kaydı silinmez. |
| `ADR-0084/LS6` | Zincire geçiş sırası test ağı, sonra gerçek ağdır; gerçek ağ ikinci bağımsız işletmecinin yazılı kabulü, eşik ≥ 2, test ağında farksız eşdeğerlik, üretim anahtar yolu ve anahtar ayrımı kararları ve bağımsız güvenlik denetimi olmadan açılmaz. |


## ADR-0085

*"Zincire sürekli projeksiyon"*

| Kod | Açıklama |
|---|---|
| `ADR-0085/SP1` | Göç penceresi kapandıktan sonra her liste yayınından ve çapa satırından sonra son yansıtılan nokta ile şimdiki liste arasındaki fark, göçün plan motoruyla zincir işlemlerine çevrilir; fark listelerdeki bütün güven kayıtlarını kapsar, kişisel veri ve serbest metin içermez. |
| `ADR-0085/SP2` | Pencere dışında zincir tarihi blok anıdır (sert iptal ve iptal listesi yayın anı hariç); liste tarihi ile zincir tarihi arasındaki aralık eşdeğerlikte sorulmaz; yayından zincire gecikme iki saati aşarsa alarm üretir. |
| `ADR-0085/SP3` | Aynı kayda aynı koşuda düşen ara durumlardan yalnız son hâl yazılır; ileri tarihli kayıt zamanı geldikten sonraki ilk koşuda yazılır. |
| `ADR-0085/SP4` | Ağ düzeyi kayıtlar ve ağ şemaları pencere dışında yalnız Governance oyuyla yazılır; araç oyu atlamaz; oy bekleyen kayıt ulusal kayıtların yazımını bekletmez. |
| `ADR-0085/SP5` | Zincire yazım hatası liste yayınını durdurmaz ve yayın komutunun sonucunu değiştirmez; alarm üretir. Yalnız tam koşu projeksiyon noktasını ilerletir; eksik koşunun farkı sonraki koşuda yine denenir; yürütme zincirdeki son hâle bakarak kaldığı yerden sürer. |
| `ADR-0085/SP6` | Bir koşu yazım bütçesini aşmaz ve bir iptal listesi için en çok bir yayın yazar; kalan sonraki koşuya kalır. |
| `ADR-0085/SP7` | Sürekli projeksiyon yalnız `TAMGA_CHAIN_ENABLED=1` iken, göç farksız bittikten ve göç penceresi kapandıktan sonra çalışır; bayrak kapalıyken hiçbir şey yapmaz. Yazım yalnız yerel geliştirme ve test zincirine yapılır; gerçek ağa yazma yolu, gerçek ağın anahtar yolu ve [[ADR-0084]] LS6 koşulları karara bağlanmadan kurulmaz. |


## ADR-0086

*"Yönetişim ve düğüm anahtarı ayrımı"*

| Kod | Açıklama |
|---|---|
| `ADR-0086/KG1` | Her üyenin kaydında iki adres vardır: düğüm (QBFT) adresi ve yönetişim adresi; ikisi sıfır değildir ve farklıdır. Bir adres yalnız bir devlette ve yalnız bir rolde kullanılır; bırakılan adres o devlete bağlı kalır, başka devlete verilemez. |
| `ADR-0086/KG2` | Zincirdeki bütün yetki (öneri, oy, oy ve öneri geri çekme, delege listesi, çıkış, SchemaRegistry bağı) yalnız üyenin bugünkü yönetişim adresindedir; düğüm adresinin zincirde yetkisi yoktur ve hesap izin listesine girmez. Yürütmede oylar bugünkü yönetişim adresinden sayılır. |
| `ADR-0086/KG3` | Düğüm adresini üye kendi yönetişim anahtarıyla, oy gerekmeden değiştirir; doğrulayıcı kümesindeki değişiklik QBFT düzeyinde doğrulayıcıların oyuyla yapılır. |
| `ADR-0086/KG4` | Yönetişim anahtarı yalnız Governance önerisiyle değişir: etkin üyelerin 2/3'ü (en az 2) ve değişen üyenin bugünkü anahtarla verdiği destek oyu birlikte gerekir; yürütmede yeniden denetlenir; eski anahtarın yetkisi ve açık önerilerdeki oyları düşer. |
| `ADR-0086/KG5` | İki üyeli dönemde her üye yönetişim anahtarının ayrı yerde saklanan, sınanmış bir yedeğini tutar (geri yüklenen anahtarın adresi Governance'taki yönetişim adresiyle aynı, sınama imzası atılabilir); yönetişim anahtarı düğüm sunucusunda bulunmaz. |


## ADR-0087

*"Erişim sertifikası iptal listesi"*

| Kod | Açıklama |
|---|---|
| `ADR-0087/AR1` | Doğrulayıcının kaydı askıya alınınca, iptal edilince ya da sona erince erişim sertifikası aynı yayında CRL'e girer; askı için de kesin iptal kullanılır (`certificateHold` yok) ve iptal edilen sertifika listeden çıkmaz. |
| `ADR-0087/AR2` | Bu karardan sonra verilen erişim sertifikası verenin CRL'ini gösteren CRL Distribution Points uzantısını taşır; çevrim içi makamın CRL'i en geç 24 saatte bir yeniden imzalanır (nextUpdate ≤ 24 saat). |
| `ADR-0087/AR3` | Etkin bir doğrulayıcı kaydı iptal edilmiş bir erişim sertifikasını gösteremez; yayıncı bu durumda liste imzalanmadan yayını durdurur. |
| `ADR-0087/AR4` | Kayıt sertifikası CRL'e girmez; her sertifika türünün tek iptal yolu vardır (erişim sertifikası CRL, kayıt sertifikası [[ADR-0068]] durum listesi). |
| `ADR-0087/AR5` | Tamga cüzdan çekirdeği ve doğrulayıcı erişim sertifikasının güvenini imzalı listeden alır; CRL onlar için ek ya da alternatif bir güven kaynağı değildir. |


## ADR-0088

*"Askıdaki kurumun belgeleri"*

| Kod | Açıklama |
|---|---|
| `ADR-0088/SI1` | Belge veren kurum doğrulama anında güven listesinde `SUSPENDED` ise o kurumun verdiği hiçbir belge kabul edilmez (C1 `NO`; doğrulayıcı sonucu `REJECTED`, neden "issuer suspended"); belgenin verilme anı sonucu değiştirmez. |
| `ADR-0088/SI2` | Askı belgeleri iptal etmez: kurum yeniden `ACTIVE` olunca askıdan önce verilmiş belgeler yeniden kabul edilir; askı süresinde verilmiş belge hiçbir zaman kabul edilmez. |
| `ADR-0088/SI3` | İptal edilmiş (`REVOKED`), emekli (`RETIRED`) ve kayıt süresi dolmuş kurum için verilme anı kuralı sürer: önceden verilmiş belgeler kabul edilir, ele geçirilmede `invalidates_from`'dan itibaren verilmiş belgeler reddedilir. Değişti (2026-12-04, [[ADR-0099]] VT1): ele geçirilmede kaydın hiçbir belgesi kabul edilmez. |
| `ADR-0088/SI4` | Liste kaynağı, zincir kontratı ve zincir güven kaynağı askıda aynı cevabı verir. |


## ADR-0089

*"Kimlik belgesi: standart mdoc yapılandırması, kopyaların düzenli yenilenmesi, cüzdan sağlayıcısı askısı"*

| Kod | Açıklama |
|---|---|
| `ADR-0089/IR1` | Kimlik belgesinin mdoc kopyası metadata'da ilan edilen ayrı `mso_mdoc` yapılandırmasıyla standart belge isteğinden verilir; belge yanıtında standart dışı alan yoktur; tek yetki iki biçimi kapsar ve kopya hakkı yapılandırma başınadır. |
| `ADR-0089/IR2` | Yenileme belirteciyle verilen kimlik belgesinde her kopyanın teknik geçerliliği en çok 30 gündür ve kaydın idari bitişini aşmaz; idari bitiş her kopyada `date_of_expiry` (mdoc `expiry_date`) olarak taşınır. |
| `ADR-0089/IR3` | Kimlik belgesinin yenilenmesi kişi alanlarını sunucuda saklamadan yapılır: alanlar cüzdanın bu kayda ait, bütün alanları açık ve belge sahibi anahtarıyla bağlı kopya sunumundan okunur ve yalnız erişim belirtecinin ömrü içinde bellekte durur. |
| `ADR-0089/IR4` | Yenileme yalnız kayıt iptal edilmemiş, idari süresi dolmamış, bütün iptal bitleri 0 ve sağlayıcısı askıda değilken; aynı istemci örneği anahtarına verilmiş geçerli WIA ve tek kullanımlık, döndürülen yenileme belirteciyle yapılır. |
| `ADR-0089/IR5` | Yenilenen kopyada yaş alanları doğum tarihinden yenileme anında yeniden hesaplanır; öteki kişi alanları sunulan kopyadakiyle aynıdır. |
| `ADR-0089/IR6` | Cüzdan sağlayıcısı güven listesinde `REVOKED`, `RETIRED` ya da listede yoksa kimlik servisi o sağlayıcının birimlerine bağlı kayıtları iptal eder; `SUSPENDED` ise kayıtları askıya alır (yeni kopya, yenileme ve ZK kopyası yok) ve askı kalkınca yenileme sürer; liste okunamıyorsa hiçbir şey değişmez. |
| `ADR-0089/IR7` | Aynı erişim belirteciyle aynı anahtara verilen iki biçimin kopyası aynı iptal indeksini taşır; eşleşme yalnız belirtecin ömrü içinde bellekte yapılır, anahtar parmak izi kalıcı yazılmaz. |


## ADR-0090

*"CRL için ayrı alan adı: crl.tamga.network, http ve https"*

| Kod | Açıklama |
|---|---|
| `ADR-0090/CH1` | Erişim sertifikası ve makam sertifikasındaki dağıtım noktası iki adres taşır: önce `http://crl.<ağ>/<makam>.crl`, sonra aynı yolun `https://` adresi. |
| `ADR-0090/CH2` | CRL alan adı iki şemada aynı dosyayı yönlendirmesiz sunar ve CRL dışında içerik yayımlamaz; `https` sertifikası Tamga PKI'ından gelmez. |


## ADR-0091

*"AB uyum eşlemesi 2026-11: kural kitabı bağlantısı, uzun ömürlü anahtarla şifreleme, PID alanları, işlem verisi"*

| Kod | Açıklama |
|---|---|
| `ADR-0091/EA1` | Katalogdaki her türün `rulebookURI`'si vardır; alan tür metadata'sına girmez. |
| `ADR-0091/EA2` | Aynı uzun ömürlü anahtarla AES-GCM şifrelemesi yapılmaz: her şifreleme tek kullanımlık (türetilmiş ya da sarılmış) anahtarla yapılır. |
| `ADR-0091/EA3` | `place_of_birth` yalnız kaynak belgeden gelir, tahmin edilmez; `issuing_authority` her kimlik belgesi kopyasında bulunur. |
| `ADR-0091/EA4` | İşlem verisi taşıyan istekte cüzdan tanımadığı türü reddeder; kişiye gösterilmemiş işlem verisi imzalanmaz; ağ işlem türü tanımlamaz. |


## ADR-0092

*"Yaş eşiği `age_over_21`: kimlik belgesi ve sürücü belgesi bilgisi"*

| Kod | Açıklama |
|---|---|
| `ADR-0092/YE4` | Kimlik belgesinin yaş eşik kümesi {15, 18, 21}, sürücü belgesi bilgisininki {18, 21}'dir; ikisi de kapalıdır ve yalnız ADR ile değişir. Alanlar ISO/IEC 18013-5 `age_over_NN` adıyla, iki biçimde aynı adla, ihraçta doğum tarihinden türetilip seçici açıklanır. |


## ADR-0093

*"Birden çok ülke listesi: kurum kimliği kurumun ülkesiyle, cüzdan bütün etkin listeleri yükler, sandbox'ta temsili AZ ve KZ"*

| Kod | Açıklama |
|---|---|
| `ADR-0093/UL1` | `issuerId` belgenin imza sertifikasından ve kurumun kayıtlı olduğu ülke listesinin ülke kodundan türetilir; yüklenen listelerde tam bir eşleşme aranır, birden çok eşleşme RED'dir, `iss` kimliğin kaynağı olamaz. |
| `ADR-0093/UL2` | Kendi ülkesi dışındaki bir ülke listesinin eksik, bayat ya da doğrulanamaz olması yalnız o ülkenin kurumlarına dair soruları UNKNOWN yapar; kendi ülke listesi zorunludur. |
| `ADR-0093/UL3` | Temsili ülke listeleri yalnız sandbox'tadır; her biri kendi imzacısıyla imzalanır ve devlet katılımı olmadığını işletici alanında belirtir. Gerçek ağda bir ülkenin listesi ancak o ülkeyle anlaşmayla `ACTIVE` olur. |


## ADR-0094

*"Sandbox'ta temsili PID sağlayıcıları: AB PID biçimi, ülke başına dış sağlayıcı listesi"*

| Kod | Açıklama |
|---|---|
| `ADR-0094/PP1` | PID sağlayıcısı yalnız sandbox'ta bulunur; gerçek ağın LOTL'ında dış PID listesi, ulusal listelerinde `pid_providers[]` kaydı yoktur (TL8). |
| `ADR-0094/PP2` | Temsili PID sağlayıcısı sandbox LOTL'ında yalnız bir ETSI TS 119 602 sağlayıcı listesiyle (ADR-0036 K1) gösterilir; kaydında devletin katılmadığı yazılır. |
| `ADR-0094/PP3` | Temsili makamın sertifikaları Tamga sandbox köküne bağlanmaz; kendi test köküne bağlanır. |
| `ADR-0094/PP4` | PID AB PID kural kitabı biçimindedir (`urn:eudi:pid:1`, `eu.europa.ec.eudi.pid.1`); değerler uydurmadır, kişisel yönetim numarası geçersizdir. |
| `ADR-0094/PP5` | PID Tamga kimlik belgesinin yerine geçmez; sandbox politikaları ikisini seçenek olarak kabul eder. |


## ADR-0095

*"Sandbox'ta iletişim belgesinin kaynağı: operatör telefon, e-posta sağlayıcısı e-posta belgesi verir"*

| Kod | Açıklama |
|---|---|
| `ADR-0095/CS1` | Kaynak kurumun iletişim belgesi yalnız sandbox'ta verilir; gerçek ağda iletişim belgesini yalnız kimlik servisi verir. |
| `ADR-0095/CS2` | Kaynak kurum belgeye yalnız kendi kaydındaki numarayı ya da adresi yazar; kişi başka değer yazdıramaz. |
| `ADR-0095/CS3` | Kaynak kurumun belgesi ADR-0021'in biçim, süre, iptal ve gizlilik kurallarına (CT2, CT3) uyar. |


## ADR-0097

*"Kayıt sertifikası: hizmet kimliğinin AB adı (serviceIdentifier) ve kayıt kurumuna zincirle güven"*

| Kod | Açıklama |
|---|---|
| `ADR-0097/RG1` | Kayıt sertifikası ve durum listesi imzacısı yalnız LOTL'deki ülkenin etkin kayıt kurumu anahtarlarına bağlanır (sabit ya da zincir); başka çapa sayılmaz. |
| `ADR-0097/RG2` | Zincir yolunda yaprağın üstündeki her sertifika CA'dır (`cA=TRUE`, `keyCertSign`, `pathLen`); çapa dışındaki her sertifika süresi içindedir; zincir en çok 4 sertifikadır. |
| `ADR-0097/RG4` | Listeye kayıt kurumu CA'sı olarak yalnız kayıt kurumu imzacılarına ayrılmış bir CA girer (başka sertifika veren CA girmez). |
| `ADR-0097/RG3` | Kayıt sertifikasındaki hizmet kimliği `serviceIdentifier` adıyla taşınır. |


## ADR-0098

*"Ticari uzaktan kimlik doğrulama sağlayıcısı kaldırılır; gerçek ağda kimlik belgesi verilmez"*

| Kod | Açıklama |
|---|---|
| `ADR-0098/IDR1` | Kimlik servisi ticari bir uzaktan kimlik doğrulama sağlayıcısıyla konuşmaz; yeniden bağlamak ADR ister. |
| `ADR-0098/IDR2` | Gerçek ağda kimlik servisi `IdentityAttestation`, `PseudonymSeed` ve sürücü belgesi bilgisi vermez; açılış yalnız gerçek bir kimlik yolu ADR'siyle. |
| `ADR-0098/IDR3` | Sandbox'ta kimlik akışı yalnız sahte sağlayıcıyla çalışır; gerçek kişinin belgesi ya da yüzü işlenmez. |
| `ADR-0098/IDR4` | Çip yolu, hukuki görüş ve seçilmiş bir yüz eşleştirme yöntemi olmadan açılmaz. |


## ADR-0099

*"Güven kararlarının zaman tabanı: belgenin kendi tarihi ve ele geçirilmiş anahtar"*

| Kod | Açıklama |
|---|---|
| `ADR-0099/VT1` | Ele geçirilme nedeniyle sert iptal edilmiş (`invalidates_from` yazılı `REVOKED`) kurum kaydının hiçbir belgesi kabul edilmez; belgenin verilme anı sonucu değiştirmez. |
| `ADR-0099/VT2` | Yumuşak iptal, emeklilik, kayıt süresinin dolması, tür yetkisinin geri alınması ve sertifika süresinin dolmasında verilme anı kuralı sürer; bu durumda verilme anının imzalayanın beyanı olduğu belgelerde yazılıdır. |
| `ADR-0099/VT3` | Liste kaynağı, zincir kontratı ve zincir güven kaynağı VT1'de aynı cevabı verir. |


## ADR-0100

*"Kayıt sertifikası olmayan doğrulayıcı: ret cüzdan çekirdeğinin onay kapısında"*

| Kod | Açıklama |
|---|---|
| `ADR-0100/UR1` | Cüzdan çekirdeği uzaktan ve Ek C yollarında, isteğe ait geçerli bir kayıt sertifikası denetimi sonucu olmadan sunum onayı vermez (cüzdandan cüzdana yakın alan hariç). |
| `ADR-0100/UR2` | Kayıt sertifikası denetimini atlamak yalnız açık bir değerle mümkündür; bu değer yayımlanan cüzdan sürümlerinde kullanılmaz. |
| `ADR-0100/UR3` | Güven listesinde kaydı olmayan ama geçerli kayıt sertifikası taşıyan istek kırmızı uyarıyla kişiye sorulur. |


## ADR-0101

*"Tarayıcıdan (DC API) yürüyen sunumu QR'ı gören biri reddettiremez"*

| Kod | Açıklama |
|---|---|
| `ADR-0101/BD1` | Dalsız bir yanıt yolu (DC API, Ek C) da olan sunumda bir QR dalının reddi ya da deneme sınırı yalnız o dalı kapatır; sunumu REJECTED yapmaz. |
| `ADR-0101/BD2` | Dalsız yolun kendi reddi sunumu REJECTED yapar. |


## ADR-0102

*"Kayıt makamı rolü denetimi her ülke listesinde"*

| Kod | Açıklama |
|---|---|
| `ADR-0102/LR1` | Bir ülke listesi doğrulayıcı kaydı ya da kapı grubu taşıyorsa o ülkenin LOTL'daki kayıt makamı rolü ACTIVE ya da PROVISIONAL'dır; bu, listenin nasıl yüklendiğinden bağımsız denetlenir. |
| `ADR-0102/LR2` | Kuralı çiğneyen isteğe bağlı liste yüklenmez (o ülke UNKNOWN); zorunlu liste yüklemeyi durdurur. |
| `ADR-0102/LR3` | LOTL kaydında `roles` yoksa kayıt makamı rolü etkin değildir. |
| `ADR-0102/LR4` | Ülke listesindeki kurum yalnız o listenin kendi kök CA'sına bağlanır; her listede denetlenir. |


## ADR-0103

*"Yakın alanda okuyucunun doğrulayıcı kaydı imzalı listeden: askıdaki doğrulayıcı çevrimdışı da reddedilir"*

| Kod | Açıklama |
|---|---|
| `ADR-0103/YO1` | Yakın alanda cüzdan okuyucunun ait olduğu doğrulayıcı kaydını imzalı listeden bulur; kayıt yoksa ya da ACTIVE değilse veri göndermez. |
| `ADR-0103/YO2` | Bu denetim ağ isteği yapmaz; cüzdanın son doğruladığı imzalı liste kullanılır. |
| `ADR-0103/YO3` | Okuyucu sertifikasının listedeki bir köke bağlanması tek başına kayıtlı sayılmak için yetmez; okuyucunun ACTIVE bir doğrulayıcı kaydı olmalı ve zincirdeki her sertifika süresi içinde olmalıdır. |
| `ADR-0103/YO4` | Yakın alanda kendi okuyucu sertifikasını kullanan doğrulayıcının kaydı, okuyucu sertifikasındaki biçimle aynı kurum kimliğini taşır. |


## ADR-0104

*"Aracılı istekte kayıt sertifikasının asıl doğrulayıcıya bağlanması"*

| Kod | Açıklama |
|---|---|
| `ADR-0104/IB1` | Aracılı kayıt sertifikası yalnız `sub`'ı isteğin adına yapıldığı doğrulayıcının güven listesindeki kimlik numarasından türetilen kimliğe eşitse o isteğe ait sayılır. |
| `ADR-0104/IB2` | Kimlik numarası olmayan doğrulayıcı adına yapılan aracılı istekte kayıt sertifikası geçersizdir. |


## ADR-0105

*"Sandbox'ta adil pay: test kurumu yerleri, teklif ve örnek doğrulama sayfaları"*

| Kod | Açıklama |
|---|---|
| `ADR-0105/SY1` | Sandbox'ta ortak kota harcayan herkese açık her uçta adres başına sınır ortak sınırın en çok üçte biridir. |
| `ADR-0105/SY2` | İstemci adresi yalnız vekilin belleğindeki sayaçta kullanılır; uygulamaya geçmez ve hiçbir günlüğe (reddedilen istek satırları dahil) yazılmaz. |
| `ADR-0105/SY3` | 30 yer doluyken en eski boş test kurumu, yoksa 2 saattir etkinliği olmayan en eski test kurumu yer açmak için kaldırılır. |
| `ADR-0105/SY4` | Sandbox portalı bekleyen teklif ve sunum sayısını sınırlar; durum sorgusu üst üste binmez. |


## ADR-0106

*"Ağın imza anahtarları donanımda: kök iki USB HSM'de, çevrim içi anahtarlar AB bölgesinde bulut anahtar hizmetinde"*

| Kod | Açıklama |
|---|---|
| `ADR-0106/KH1` | Gerçek ağın kök CA özel anahtarı yalnız HSM içinde bulunur; yalnız çevrim dışı bir törende, iki kişiyle ve tutanakla kullanılır. |
| `ADR-0106/KH2` | Gerçek ağın çevrim içi imza anahtarları dışarı aktarılamayan bir anahtar hizmetinde (AB bölgesi) ya da HSM'de bulunur; dosya olarak bulunmaz. |
| `ADR-0106/KH3` | Servisin kimliği anahtar hizmetinde yalnız kendi anahtarlarıyla imzalayabilir ve açık anahtar okuyabilir; anahtar oluşturamaz, silemez, yetki değiştiremez. |
| `ADR-0106/KH4` | Gerçek ağda servisler dosya anahtarı başvurusunu reddeder; dosya anahtarı yalnız geliştirme ve sandbox içindir. |


## ADR-0107

*"Ağdaki bir cüzdan kendi en düşük kullanıcı yaşını belirleyebilir"*

| Kod | Açıklama |
|---|---|
| `ADR-0107/YS3` | Ağda listelenen bir cüzdan kendi en düşük kullanıcı yaşını belirleyebilir; bunu kendi kuralı olarak kullanıcı metinlerinde yazar. Ağ bu yaşı kayıt şartı saymaz. |
| `ADR-0107/YS4` | Bir kişinin belli bir cüzdanı kullanması yaşının kanıtı sayılmaz. |


## ADR-0108

*"Kimlik doğrulama metinlerinin ADR-0098 sonrası hâle getirilmesi"*

| Kod | Açıklama |
|---|---|
| `ADR-0108/IDT1` | Cüzdan kimlik belgesi olmadan kurulur ve kullanılır; ağ, cüzdanı kullanmak için kimlik doğrulaması şartı koymaz. |
| `ADR-0108/IDT2` | Askıya alınan bir kural silinmez ve kodu yeniden kullanılmaz; yalnız bir sağlayıcıyı ya da gerçek bir kimlik yolunu açan karar onu yeniden yürürlüğe alır ya da değiştirir. |
| `ADR-0108/IDT3` | Askı, yasakları ve veri koruma kurallarını kapsamaz: uzaktan kimlik doğrulama sağlayıcısıyla yalnız kimlik servisi konuşur, görüntü ve ham veri saklanmaz, kimlik numarası yalnız kimlik belgesinde taşınır. |
| `ADR-0108/IDT4` | Daha önce verilmiş kimlik belgesi kimlik kaydının bitişine kadar geçerlidir; cüzdan sağlayıcısının listede askıya alınması, iptali, emekli edilmesi ya da listede bulunmaması hâlleri saklıdır ([[ADR-0089]] K5). Kişinin silme isteği bütün kopyalarını iptal eder ve kaydı siler. |


## ADR-0109

*"Kayıtlı kapsam dışı alan isteğinde cüzdan uyarır, karar kişinindir"*

| Kod | Açıklama |
|---|---|
| `ADR-0109/OA1` | Kimliği doğrulanmış, kaydı etkin bir doğrulayıcının kayıtlı kapsamı dışında alan istemesi cüzdanda ret nedeni değildir; cüzdan kapsam dışı alanları ayrı bir uyarıyla gösterir. |
| `ADR-0109/OA2` | Kapsam dışı alan isteğinde varsayılan seçim paylaşmamaktır; son karar kişinindir. |
| `ADR-0109/OA3` | Tamga'nın işlettiği doğrulayıcı uçları (barındırılan doğrulayıcı ve belge verme servisinin kimlik sunumu isteği) kayıtlı kapsamı aşan isteği oluşturmaz. |
| `ADR-0109/OA4` | Uzaktan sunumda ve tarayıcı yolunda taklit, etkin olmayan kayıt, doğrulanmamış aracı ilişkisi ve geçerli kayıt sertifikası bulunmaması ret nedenidir; kişiye sorulmaz. Cüzdandan cüzdana yakın alan bu kuralın dışındadır; okuyuculu yakın alanda ADR-0103 geçerlidir. |


## ADR-0110

*"Aracı bilgisi kullanım başına yazılır: bir doğrulayıcı aracılı ve aracısız yolu birlikte kullanabilir"*

| Kod | Açıklama |
|---|---|
| `ADR-0110/IU1` | Bir kullanım ya aracısızdır ya da tek bir aracıya bağlıdır; bağ kullanım kaydında yazılır. Alan yoksa kullanım aracısızdır. |
| `ADR-0110/IU2` | Kullanımın gösterdiği aracı, doğrulayıcının kökteki aracı listesinde bulunur; ilişki iki kayıtta karşılıklı yazılıdır (PV14). |
| `ADR-0110/IU3` | Yayıncı aracısız kullanımın kayıt sertifikasına `intermediary` yazmaz; aracılı kullanımınkine yalnız o kullanımın aracısını yazar. |
| `ADR-0110/IU4` | Kapsam isteğin yoluna göre hesaplanır: aracısız istekte yalnız aracısız kullanımlar, aracılı istekte yalnız o aracıya bağlı kullanımlar sayılır (cüzdan, AP6, E3). |
| `ADR-0110/IU5` | Bir doğrulayıcı adına yapılan istekte yalnız `intermediary` taşıyan ve `intermediary.sub`'ı isteği imzalayana ait olan kayıt sertifikası sayılır; kimse adına yapılmayan istekte `intermediary` taşıyan sertifika sayılmaz. |
| `ADR-0110/IU6` | Doğrulama hattına sunumu açan aracı bildirilmezse istek aracısız sayılır. |


## ARCH-0003

*"Bileşen mimarisi"*

| Kod | Açıklama |
|---|---|
| `ARCH-0003/CMP1` | Doğrulayıcı servisi zinciri doğrudan sorgulamaz; indeksleyiciden okur (§2.1). |
| `ARCH-0003/CMP2` | İndeksleyici bilinmeyen bir implementasyon sürümü görünce **durur ve alarm verir** (§2.2). |
| `ARCH-0003/CMP3` | İndeksleyici kişisel veri saklamaz (§2.4). |
| `ARCH-0003/CMP4` | Bayat indeksleyici `INDETERMINATE` üretir, `REJECTED` değil (§2.5). |
| `ARCH-0003/CMP5` | OBS adaptörü eşlemede karşılığı olmayan veri için belge vermeyi durdurur; tahmin üretmez (§3.2). |
| `ARCH-0003/CMP6` | Status yayını değişiklik olmasa da sabit aralıkta çalışır (§3.4). |
| `ARCH-0003/CMP7` | Doğrulayıcı doğrulama başına status çekmez; ön çekim kullanır (§4.2). |
| `ARCH-0003/CMP8` | Cüzdan şemaları toplu çeker, kullanım anında değil (§6). |
| `ARCH-0003/K1` | Belge ve status imzalama anahtarları ayrıdır (§8). |
| `ARCH-0003/CMP9` | Doğrulama sonucu üç değerlidir: ACCEPTED / REJECTED / INDETERMINATE. |


## SPEC-AGENT-0001

*"Ajan yetkilendirme (zincir aşaması)"*

| Kod | Açıklama |
|---|---|
| `SPEC-AGENT-0001/AG1` | Agent'ın kendi kimliği yoktur; yalnızca türetilmiş işlemsel yetkisi vardır. |
| `SPEC-AGENT-0001/AG2` | Süresiz delegasyon yoktur; her delegasyon `validUntil` taşır. |
| `SPEC-AGENT-0001/AG3` | Delegasyon koşulsuz ve anında iptal edilebilir (kill switch); iptal ileriye dönük kesindir, geçmiş işlemleri geri almaz. |
| `SPEC-AGENT-0001/AG4` | Delegasyon sorumluluğu velide (principal) kalır. |
| `SPEC-AGENT-0001/AG5` | Her agent işlemi delegasyon referansıyla loglanır. |
| `SPEC-AGENT-0001/AG6` | Agent kimlik credential'ı sunamaz; yalnızca işlemsel yetki taşır. |
| `SPEC-AGENT-0001/AG7` | `scope` genişletilebilir tasarlanır; `pay:*` Faz 0'da tanımlı değildir. |
| `SPEC-AGENT-0001/AG8` | Faz 0'da zincir üstü credential-gating yoktur; hiçbir kontrat bir credential'ın geçerliliğini zincirde kontrol etmez. |
| `SPEC-AGENT-0001/AG9` | Zincir bir credential'ın iptal durumunu göremez ([[ADR-0008]], [[SPEC-CRED-0003]]/S1); gating "credential doğrulama" olarak zincirde uygulanamaz. |
| `SPEC-AGENT-0001/AG10` | Gelecekte gating açılırsa zincir credential'ı doğrulamaz; yalnızca kayıtlı bir verifier'ın imzalı beyanına güvenir (güven kayması dokümante edilir). |
| `SPEC-AGENT-0001/AG11` | Beyanı üreten verifier RelyingPartyRegistry'de `ACTIVE` olmalıdır; beyan verifier'ın kayıtlı sertifikasıyla (`accessCertFingerprint`) doğrulanır. |
| `SPEC-AGENT-0001/AG12` | Beyan taze olmalıdır (azami yaş, ör. ≤ 15 dk) ve tek kullanımlık nonce taşır; nonce tüketimi atomiktir. |


## SPEC-API-0001

*"Doğrulama hattı ve API"*

| Kod | Açıklama |
|---|---|
| `SPEC-API-0001/AP1` | Adım kodunun anlamı asla değişmez; kaldırılan kod yeniden kullanılmaz. |
| `SPEC-API-0001/AP2` | `INDETERMINATE`, `REJECTED` ile aynı kovaya konmaz. |
| `SPEC-API-0001/AP3` | Sonuç nesnesi claim değerlerini değil adlarını taşır. |
| `SPEC-API-0001/AP4` | `idx` hiçbir API yanıtında veya kayıtta bulunmaz. |
| `SPEC-API-0001/AP5` | HTTP durum kodu doğrulama sonucunu kodlamaz. |
| `SPEC-API-0001/AP6` | Politikanın `required_claims`'i RP'nin güven listesindeki kaydının scope'unu aşamaz. Kapsam isteğin yolundaki kullanımlardan hesaplanır ([[ADR-0110]] IU4). |
| `SPEC-API-0001/AP7` | Hata `detail` alanı kişisel veri içermez. |
| `SPEC-API-0001/AP8` | `C2` (şema yetkisi) hiçbir yapılandırmayla atlanamaz. |
| `SPEC-API-0001/AP11` | `C1` ve `C2` belgenin `iat`'ını alır; belge verme zamanı sorguları doğrulamada kullanılmaz. İstisna: ZK sunumunda (`mso_mdoc_zk`) belgenin imza anı ispatta gizlidir; `C1` ve `C2` ispatın zaman damgasını alır (§1.1, [[ADR-0032]]). Ele geçirilme nedeniyle sert iptal edilmiş kurumun belgesi `iat`'tan bağımsız reddedilir ([[ADR-0099]] VT1). |
| `SPEC-API-0001/AP12` | `issuerId` `x5c` yaprak parmak izinden türetilir, `iss` claim'inden değil. |
| `SPEC-API-0001/AP13` | Geçiş kartı jetonu doğrulaması ([[ADR-0012]] B): imza `pass_grant`'taki kopya anahtarıyla, `aud` = doğrulayıcının kalıcı kimliği (güven listesindeki kaydının `dns_name`'i; sertifika yenilense de değişmez, [[ADR-0034]]), ömür (`exp` − `iat`) ≤ 60 s, `iat` ≤ şimdi + 30 s, `exp` ≤ şimdi + 60 s + 30 s (saat kayması toleransı), `jti` tekrar listesi (terminal grubu içinde çevrim içi paylaşılır); jetondan kişisel veri çıkarılmaz ve loglanmaz. Kapı isteği terminal anahtarıyla gelir; anahtarsız istek jetona dokunmaz ([[ADR-0065]] TK1). |
| `SPEC-API-0001/AP9` | `E4` (denetim kaydı) reddedilen doğrulamalarda da çalışır (denetim kaydı yeri olan doğrulayıcıda; barındırılan doğrulayıcıda her zaman). |
| `SPEC-API-0001/AP10` | `tx_code` yanıt dışında hiçbir yerde saklanmaz. |


## SPEC-BC-0001

*"Güven katmanı kontratları"*

| Kod | Açıklama |
|---|---|
| `SPEC-BC-0001/N1` | Namespace sahibi olmayan çağıran yazamaz; tek istisna `Governance` yürütmesi (NETWORK şeması, yükseltme, kayıt yönetimi önerileri). |
| `SPEC-BC-0001/GV1` | Çıkarma/çıkış mevcut kayıtları ve credential'ları geçersiz kılmaz. |
| `SPEC-BC-0001/GV2` | NETWORK şeması yalnızca `Governance` üzerinden kaydedilir. |
| `SPEC-BC-0001/CA1` | `certFingerprint` bir kez yazılır; yeni sertifika = yeni `caId`. |
| `SPEC-BC-0001/CA2` | `RETIRED` CA: operasyon ve eski credential'lar sürer; `REVOKED` CA: credential'lar düşer, operasyon sürer. |
| `SPEC-BC-0001/CA3` | Yeni issuer yalnızca `ACTIVE` CA'ya bağlanabilir. |
| `SPEC-BC-0001/I1` | Şema yetkisi allowlist'tir; varsayılan `false`. |
| `SPEC-BC-0001/I2` | Doğrulama `isCredentialAcceptable(id, iat)` kullanır; `isValidIssuer` yalnızca ihraçtır. |
| `SPEC-BC-0001/I3` | Şema yetkisi zaman penceresidir; doğrulama `iat`'a göre bakar. |
| `SPEC-BC-0001/I4` | `REVOKED` issuer'ın listesini halefi yayınlayabilir. Halefi yalnız kurumun devleti yazar; iptalden sonra da düzeltebilir ([[ADR-0082]]/IS1). |
| `SPEC-BC-0001/SC1` | Şemanın `vctURI`'si ve yazılmış her içerik özeti asla güncellenmez ya da silinmez; yeni sürüm özeti yalnız eklenir. |
| `SPEC-BC-0001/SC3` | `DEPRECATED` şema, kullanımdan kaldırılmadan önce verilmiş belgeler için doğrulanabilir kalır. |
| `SPEC-BC-0001/L1` | Status list `version` monoton artar. |
| `SPEC-BC-0001/L2` | `listSize >= 100.000`. |
| `SPEC-BC-0001/L3` | `bitsPerEntry ∈ {1, 2, 4, 8}`, listenin kendi değeri, değişmez ([[ADR-0063]]). |
| `SPEC-BC-0001/R1` | Issuer delegate anahtarı ulusal kayıtlara yazamaz. |
| `SPEC-BC-0001/R2` | Askıya alınmış issuer status list yayınlayamaz. |
| `SPEC-BC-0001/GA1` | Ücretsiz gas, maliyet yokluğu değildir. |
| `SPEC-BC-0001/GV3` | Asgari mutlak oy 2; iki üyeli ağda çıkarma imkânsızdır. |
| `SPEC-BC-0001/GV4` | Çıkarılmış/çekilmiş devlet yeniden kabul edilebilir. |
| `SPEC-BC-0001/DP1` | Hiçbir kontrat kişisel veri, credential içeriği veya credential hash'i saklamaz. |


## SPEC-BC-0002

*"Emanet ve hesap verebilir açıklama"*

| Kod | Açıklama |
|---|---|
| `SPEC-BC-0002/GD1` | **Zincirde sır yok:** kişisel veri, eşleştirme, pay, ciphertext, düz-metin sonuç asla zincirde — yalnızca commitment/hash, kompozisyon, policy, denetim izi. |
| `SPEC-BC-0002/GD2` | **Devlet-bazlı anahtar:** bir devletin seti yalnızca kendi vatandaşını çözer (kriptografik); başka devletin anahtarı çözemez. |
| `SPEC-BC-0002/GD3` | **3-of-5 + yürütme-dışı:** `threshold ≥ 3`, `size = 5`, `executiveSeats ≤ threshold−1`, her `execute`'ta `nonExecutiveApprovals ≥ 1`. |
| `SPEC-BC-0002/GD4` | **Egemenlik:** seti yalnızca home-state kurar/günceller (`onlyOwnerState`, [[ADR-0002]]); kompozisyon on-chain yayınlanır. |
| `SPEC-BC-0002/GD5` | **DKG + threshold:** anahtar hiç yeniden kurulmaz; merkezî üretim yok. |
| `SPEC-BC-0002/GD6` | **Escrow-geçerlilik:** escrow makbuzu olmayan pseudonym ağ-geçersiz; escrow verifiable-encryption ile doğrulanır. |
| `SPEC-BC-0002/GD7` | **Yasal tetik zorunlu:** geçerli court token olmadan `execute` yok; hukuki + kriptografik kenetli. |
| `SPEC-BC-0002/GD8` | **Mutlak ret / temyiz yok:** subjectState gerekçesiz reddedebilir; ağ seviyesinde üst merci yoktur. |
| `SPEC-BC-0002/GD9` | **Dar kapsam:** yalnızca pseudonym↔kimlik; credential/geçmiş/canlı-izleme yok. |
| `SPEC-BC-0002/GD10` | **Silinemez iz + bildirim:** her talep/onay/ret/açma append-only; bildirim tavanı kontratta sabit (2/3 ile değişir). |


## SPEC-CRED-0002

*"SD-JWT VC profili"*

| Kod | Açıklama |
|---|---|
| `SPEC-CRED-0002/C1` | `alg` her zaman `ES256`. |
| `SPEC-CRED-0002/C2` | `_sd_alg` her zaman `sha-256`, açıkça yazılır. |
| `SPEC-CRED-0002/C3` | Salt ≥ 128 bit, her disclosure için benzersiz. |
| `SPEC-CRED-0002/C4` | Digest, disclosure **dizesinin** hash'idir; yeniden serileştirme yapılmaz. |
| `SPEC-CRED-0002/C5` | `_sd` dizisi sıralıdır. |
| `SPEC-CRED-0002/C6` | Decoy digest kullanılmaz. |
| `SPEC-CRED-0002/C7` | `x5c` zorunlu; kök sertifika dahil edilmez. |
| `SPEC-CRED-0002/C8` | KB-JWT istisnasız zorunlu. |
| `SPEC-CRED-0002/C9` | `sd_hash`, sunulan set üzerinden ve sondaki `~` dahil hesaplanır. |
| `SPEC-CRED-0002/C10` | Eşleşmeyen disclosure reddedilir. |
| `SPEC-CRED-0002/C11` | İç içe seçici açıklama en fazla 2 seviye. |
| `SPEC-CRED-0002/C12` | Gizlemek = dizeden çıkarmak; JWT hiçbir zaman yeniden imzalanmaz. |
| `SPEC-CRED-0002/C13` | `typ` her zaman `dc+sd-jwt`; Tamga belge verenlerinden `vc+sd-jwt` kabul edilmez. |
| `SPEC-CRED-0002/C14` | Doğrulayıcı disclosure'ı çözüp yeniden serileştirmez (§3.5). |
| `SPEC-CRED-0002/C15` | `issuerId` yaprak sertifika parmak izinden türetilir; `iss` yalnızca tutarlılık kontrolüdür. |
| `SPEC-CRED-0002/C16` | `cnf` claim'i olmayan SD-JWT VC reddedilir. |
| `SPEC-CRED-0002/C17` | KB-JWT `iat` penceresi ±300 saniyedir. |
| `SPEC-CRED-0002/C18` | `category` claim'i yalnızca kayıt sınıfı PUB/QUALIFIED olan belge verenlerde ve yalnızca `urn:tamga:eaa:pub|qualified` değerleriyle bulunur; AB URN'leri (`urn:etsi:esi:eaa:eu:*`) kullanılmaz; belge sahibi assurance hiçbir claim'de taşınmaz ([[ADR-0010]] K5). |


## SPEC-CRED-0003

*"İptal ve durum listesi"*

| Kod | Açıklama |
|---|---|
| `SPEC-CRED-0003/S1` | Zincirde hiçbir iptal biti yoktur; yalnızca çapa. |
| `SPEC-CRED-0003/S2` | Kurum listelerinde `bits` `2`'dir ve askı değeri yalnız `suspension_allowed: true` türlerde yazılır; kimlik servisinin listelerinde `bits` `1`'dir ([[ADR-0048]]). |
| `SPEC-CRED-0003/S3` | `version` monoton artar; azalan sürüm reddedilir. |
| `SPEC-CRED-0003/S4` | Yayın CDN'e yazıldıktan **sonra** zincire kaydedilir (§5.2). |
| `SPEC-CRED-0003/S5` | Değişiklik olmasa da sabit aralıkta yayınlanır (§5.1). |
| `SPEC-CRED-0003/S6` | Aralık dışı ("acil") yayın yapılmaz. Tek istisna: servis yeniden başladığında yayımlı belirteç yoksa ya da süresinin dolmasına bir aralıktan az kalmışsa hemen yeniden yayınlanır — içerik değişmez ve zamanlama bir iptal olayına bağlı değildir, bu yüzden S6'nın koruduğu bilgi (iptal anı) sızmaz. |
| `SPEC-CRED-0003/S7` | `idx` rastgele tahsis edilir; sıralı sayaç kullanılmaz (§6.1). |
| `SPEC-CRED-0003/S8` | Liste URI'si opaktır; yıl, bölüm, kohort kodlamaz (§6.3). |
| `SPEC-CRED-0003/S9` | Listeler tip dışında hiçbir ölçütle bölünmez (§6.4). |
| `SPEC-CRED-0003/S10` | Liste kapasitesi ≥ 100.000; doluluk ≤ %80. |
| `SPEC-CRED-0003/S11` | Status anahtarı, belge imzalama anahtarından ayrıdır (§3.4). Status anahtarının sertifika parmak izi güven listesinde kurum kaydının `delegate_keys[]` alanında `purpose: "status_list"` ile yayınlanır; doğrulayıcı D3'te token imzacısını bu kayıtla eşler (kayıt yoksa INDETERMINATE, eşleşmezse REJECTED; imzacı kayıtlı ama geçerlilik penceresi dışındaki bir anahtarsa INDETERMINATE); paketlerde imzacı doğrulama girdisidir (`expectedSignerFingerprints`, zorunlu — [[ADR-0056]] K6). Liste dışı `idx` geçerli okunmaz (D6 RED). |
| `SPEC-CRED-0003/S12` | Doğrulayıcı doğrulama başına çekim yapmaz; toplu ön çekim kullanır (§9.1). |
| `SPEC-CRED-0003/S13` | `exp`/`ttl` claim'leri HTTP önbellek başlıklarını geçersiz kılar. |
| `SPEC-CRED-0003/S14` | "Geçersiz" ile "doğrulanamadı" kullanıcıya farklı gösterilir (§7.1). |


## SPEC-ID-0002

*"Kurum kimliği (X.509)"*

| Kod | Açıklama |
|---|---|
| `SPEC-ID-0002/XC1` | Kurumsal kimlik daima devletinin çıpalı kök CA'sına zincirlenir. |
| `SPEC-ID-0002/XC2` | `issuerId` sertifika fingerprint'ine bağlıdır; sertifika değişince kimlik yeni `issuerId` + `successorId` ile devam eder. |
| `SPEC-ID-0002/XC3` | Zincir yalnızca kişisel-olmayan veri tutar (kök/kurum public anahtarı, durum). |
| `SPEC-ID-0002/XC4` | Vatandaşın küresel tanımlayıcısı yoktur (yalnızca pairwise takma ad). |
| `SPEC-ID-0002/XC5` | Entity↔kimlik bağı yalnızca accountable disclosure eşiğiyle çözülür. |
| `SPEC-ID-0002/XC6` | Belge veren kurumun belge ve iptal listesi imza sertifikası konu alanında kayıt sertifikasının `sub`'ıyla aynı `organizationIdentifier`'ı taşır; anahtar kullanımı kritik ve yalnız `digitalSignature`'dır; SKI ve AKI zorunludur ([[ADR-0050]]). |


## SPEC-ID-0003

*"Kimlik doğrulama"*

| Kod | Açıklama |
|---|---|
| `SPEC-ID-0003/IDP1` | Belge sahibinin kimlik doğrulama seviyesi ve yolu belgeye yazılmaz; yalnızca belge verenin denetim kaydında tutulur. |
| `SPEC-ID-0003/IDP2` | Tipin asgari seviyesi sağlanmadan teklif üretilmez; seviye tahminle yükseltilmez. |
| `SPEC-ID-0003/IDP3` | IDV sağlayıcı entegrasyonu yalnızca **Tamga kimlik attestation servisindedir** (`id.tamga.network`, [[ADR-0011]]); kurumların belge verme servisleri, cüzdan ve doğrulayıcı sağlayıcıyla konuşmaz. Cüzdan, akışı başlatan cihazda belge çipini okuyup ham veriyi değiştirmeden kimlik servisine iletebilir ([[ADR-0083]]); çip verisini doğrulamaz ve kimlik doğrulama kararı vermez. |
| `SPEC-ID-0003/IDP4` | Belge veren, IDV sonucundan yalnızca özet kaydı saklar; belge görüntüsü, portre, video, OCR ham verisi saklanmaz. |
| `SPEC-ID-0003/IDP5` | Webhook imza ve zaman damgası doğrulanmadan işlenmez; karar her zaman decision API'den teyit edilir. *Askıda ([[ADR-0108]]).* |
| `SPEC-ID-0003/IDP6` | `vendor_data`/`metadata` alanlarına kişisel veri yazılmaz; yalnızca opak referans. |
| `SPEC-ID-0003/IDP7` | T3 hiçbir uzaktan IDV sonucuyla verilmez; T3 imza (NES/mobil imza) veya PID gerektirir ve pre-authorized akışla bağdaşmaz. |
| `SPEC-ID-0003/IDP8` | Sağlayıcı kesintisi seviyeyi düşürmez; o seviyeyi gerektiren belge verme durur. *Askıda ([[ADR-0108]]).* |
| `SPEC-ID-0003/IDP9` | Kimlik servisi IDV sonucundan kişi alanlarını yalnızca belge verme anına kadar tutar; belge verildikten sonra yalnızca opak `subject_ref`, belge numarası hash'i, süre ve status indeksleri kalır; görüntü, selfie, video, OCR ham verisi Tamga'da hiç saklanmaz (K4). |
| `SPEC-ID-0003/IDP10` | Ulusal kimlik numarası (`personal_administrative_number`) yalnızca `urn:tamga:id:IdentityAttestation:1` tipinde ve selective disclosure ile taşınır; başka hiçbir tipe yazılmaz; kurum eşleştirmeden sonra saklamaz ve loglamaz. |
| `SPEC-ID-0003/IDP11` | Kimlik attestation'ı verilmeden önce aydınlatma metni gösterilir ve açık rıza alınır; rıza verilmeyen oturumda IDV başlatılmaz (`access_denied`). |


## SPEC-PROTO-0001

*"OpenID4VCI profili"*

| Kod | Açıklama |
|---|---|
| `SPEC-PROTO-0001/PR1` | Pre-authorized akışta `tx_code` atlanamaz. |
| `SPEC-PROTO-0001/PR2` | Metadata'daki her `vct`, belge verenin zincirde yetkilendirildiği bir şemadır. |
| `SPEC-PROTO-0001/PR3` | Belge teklifi URI tek kullanımlık; ömrü teklif sınıfına göre (§3.3: 5 dk / ≤ 72 saat / 7 gün). |
| `SPEC-PROTO-0001/PR4` | `c_nonce` tüketimi atomiktir. |
| `SPEC-PROTO-0001/PR5` | Kanıt ve belge imzası yalnızca `ES256`. |
| `SPEC-PROTO-0001/PR6` | Batch'teki her kopya **farklı cihaz anahtarına** bağlanır. |
| `SPEC-PROTO-0001/PR7` | Bağlama yöntemi denetim kaydına yazılır, belgeye yazılmaz. |
| `SPEC-PROTO-0001/PR8` | Hata yanıtları kişisel veri içermez. |
| `SPEC-PROTO-0001/PR9` | Erişim belirteci ömrü ≤ 5 dakika. |
| `SPEC-PROTO-0001/PR10` | Kopya↔indeks eşlemesi belge verende kalır, asla dışarı çıkmaz. |
| `SPEC-PROTO-0001/PR11` | İhraçtan önce Wallet Unit Attestation + PoP doğrulanır; WUA imzacısı güven listesindeki cüzdan sağlayıcısı anahtarlarından biridir; `key_storage` kiracı politikasını karşılamıyorsa belge verilmez (§11.1). |
| `SPEC-PROTO-0001/PR12` | `out-of-band` offer'da `tx_code` offer ile **farklı kanaldan** iletilir; üç yanlış deneme offer'ı geçersiz kılar; kanal adresi yalnızca kurumun kayıtlı verisinden gelir (§3.3). |
| `SPEC-PROTO-0001/PR13` | Authorization code akışında PAR ve PKCE (S256) zorunludur; istemci kimliği Wallet Unit Attestation'dır (`client_secret` yok); `redirect_uri` PAR'da bağlanır ve `/authorize`'da değiştirilemez; `redirect_uri` istemcinin kayıtlı adresleriyle birebir eşleşmelidir (izin listesi; aksi hâlde PAR `invalid_request` ile reddedilir — RFC 9126 §2.1); token isteği PAR'daki `redirect_uri`'yi ve aynı `client_id`'yi (WUA `sub`) taşımalıdır (aksi hâlde `invalid_grant`); cüzdan token ucunu yetkilendirme sunucusunun meta verisinden (`token_endpoint`, RFC 8414) alır; code tek kullanımlık ve ≤ 60 s (§11.2). Paketlerde `createPar` izin listesini (`allowedRedirectUris`) zorunlu alır; istemcinin kayıtlı adresi yoksa PAR reddedilir ([[ADR-0056]] K2). |
| `SPEC-PROTO-0001/PR14` | Kurumun belge verme servisi cüzdanın başlattığı belge vermede kimliği yalnızca **kimlik attestation'ının sunumu** ile ve tam doğrulama hattından (T0 + A–E) geçerek eşler; eşleştirme anahtarları (TCKN, doğum tarihi) saklanmaz ve loglanmaz; eşleşmezse belge verilmez (§11.2, [[ADR-0011]] K3/K6). |
| `SPEC-PROTO-0001/PR15` | Cüzdan kurum dizinini yalnızca güven listesinden alır; listede olmayan belge verene PAR göndermez (§11.2). |
| `SPEC-PROTO-0001/PR17` | Erişim belirteci DPoP'a bağlıdır (RFC 9449): `/token` geçerli bir DPoP kanıtı olmadan belirteç vermez; `/credential` yalnızca `Authorization: DPoP` ve aynı anahtarla, bu uç ve bu belirteç (`ath`) için üretilmiş, daha önce görülmemiş kanıtla çalışır (§4, §7.1). |
| `SPEC-PROTO-0001/PR18` | Yenileme belirteci tek kullanımlıktır, her kullanımda yenilenir, belge verme işlemindeki istemci örneği anahtarına (WIA `cnf`) bağlıdır, DPoP anahtarı değişebilir ([[ADR-0060]]); belge veren yenilemede kaydı yetkili kaynaktan yeniden okur ve kayıt yoksa belge vermez ([[ADR-0023]] AR2–AR3, §4.1). |
| `SPEC-PROTO-0001/PR19` | WIA ile gelen istekte `client_status` iptal edilmişse belge verilmez; KA'lı proof'ta KA sağlayıcı imzalı, iptal edilmemiş, proof `attested_keys[0]` ile imzalı ve nonce geçerli olmalıdır; anahtar deposu alt sınırı KA seviyesine göre uygulanır ([[ADR-0025]], §11.1.1). |
| `SPEC-PROTO-0001/PR16` | ~~Kimlik attestation'ının mdoc'u SD-JWT yanıtında standart dışı `mso_mdoc` alanıyla~~ — **2026-11-16'da kalktı ([[ADR-0089]] IR1):** kimlik belgesinin mdoc kopyası metadata'daki ayrı `mso_mdoc` yapılandırmasıyla, aynı yetki ve erişim belirteciyle standart belge isteğinden verilir; belge yanıtında standart dışı alan yoktur; aynı anahtara verilen iki biçim aynı iptal indeksini taşır; cüzdan mdoc'u SD-JWT kopyasıyla çapraz doğrulamadan (aynı belge veren sertifikası, aynı alanlar, `deviceKey` = `cnf`) saklamaz ([[ADR-0013]] MD1–MD3). |


## SPEC-PROTO-0002

*"OpenID4VP profili"*

| Kod | Açıklama |
|---|---|
| `SPEC-PROTO-0002/PV1` | `presentation_definition` (PE) reddedilir; yalnızca DCQL. |
| `SPEC-PROTO-0002/PV2` | Cüzdan, client identifier'ı zincir kaydına çözmeyi dener (§2.3). |
| `SPEC-PROTO-0002/PV3` | Şifresiz yanıt modu kullanılmaz. |
| `SPEC-PROTO-0002/PV4` | `origin` prefix'i istek içinde client identifier olarak kabul edilmez. |
| `SPEC-PROTO-0002/PV5` | Ret sebebi doğrulayıcıya sızmaz. |
| `SPEC-PROTO-0002/PV6` | İstek nesnesi imzalı olmalıdır; `redirect_uri` prefix'i reddedilir. |
| `SPEC-PROTO-0002/PV7` | KB-JWT `aud` değeri client identifier'ın tamamıdır (prefix dahil); Digital Credentials API yolunda imzalı istekte de `origin:` + sayfa kökenidir (OpenID4VP 1.0 Ek A.4). |
| `SPEC-PROTO-0002/PV8` | Sunum kaydı cihazda kalır; sunucuya gönderilmez. |
| `SPEC-PROTO-0002/PV9` | Bir istekte en fazla 3 belge, 2 `credential_sets`. |
| `SPEC-PROTO-0002/PV10` | `nonce` tek kullanımlıktır; doğrulayıcı tekrar kabul etmez. |
| `SPEC-PROTO-0002/PV11` | `mso_mdoc` sunumunda cihaz imzası, client identifier'ın tamamını (prefix dahil), `nonce`'u, `response_uri`'yi ve yanıtın şifrelendiği anahtarın parmak izini bağlayan SessionTranscript (OpenID4VPHandover) üzerindedir; başka bir isteğe taşınan DeviceResponse A6'da reddedilir. |
| `SPEC-PROTO-0002/PV12` | Cüzdan, istenen alanlardan birini taşımayan belgeyi göndermez (`claim_sets` yoksa bütün alanlar, varsa seçilen kombinasyonun bütün alanları belgede olmalıdır); isteğe bağlı alan `claim_sets` ile istenir. |
| `SPEC-PROTO-0002/PV13` | Cüzdan imzalı istek nesnesini zamanla ve hedefle denetler: `exp` zorunludur ve geçmiş olamaz, `iat` 60 sn'den fazla ileri tarihli olamaz (saat kayması toleransı 60 sn), `aud` verilmişse `https://self-issued.me/v2` olmalıdır; aksi hâlde istek reddedilir. `dc+sd-jwt` sorgusu türü `meta.vct_values` ile belirtmelidir (türsüz sorgu reddedilir). |
| `SPEC-PROTO-0002/PV14` | Aracı doğrulayıcı ([[ADR-0017]] K7) bir RP adına ancak ilişki iki kayıtta da yazılıysa istek gönderebilir: asıl RP aracıyı `uses_intermediaries`'te, aracı asıl RP'yi `served_relying_parties`'te listeler; tek taraflı beyanda cüzdan isteği reddeder. Hangi kullanımın o aracıyla yapıldığı kullanım kaydındadır (`scopes[].via_intermediary`); aracı yalnız kendisine bağlı kullanımların alanlarını isteyebilir ([[ADR-0110]] IU2, IU4). |
| `SPEC-PROTO-0002/PV15` | `request_uri`'nin her çekimi taze `state` (≥ 128 bit, gizli), taze `nonce` ve taze efemer şifreleme anahtarıyla ayrı bir çekim dalıdır; cüzdanın hata yanıtı yalnız kendi dalını kapatır ve sunum ancak tek çekimi varsa ve dalsız yolu (DC API, Ek C) yoksa REJECTED olur ([[ADR-0067]] RQ1–RQ6; [[ADR-0101]] BD1). |


## SPEC-SCHEMA-0001

*"Şema kataloğu"*

| Kod | Açıklama |
|---|---|
| `SPEC-SCHEMA-0001/D1` | Yayınlanmış bir Type Metadata / JSON Schema dosyasının (`metadata_url`) içeriği asla değişmez; minor/patch yeni `metadata_url` + hash, major yeni `vct` URN'i ([[ADR-0010]] K7). |
| `SPEC-SCHEMA-0001/D2` | `contentHash` (zincir) = `vct#integrity` (belge) = SHA-256(yayınlanan baytlar). |
| `SPEC-SCHEMA-0001/D3` | Type Metadata içindeki `vct`, belgedeki `vct` ile aynı olmalıdır. |
| `SPEC-SCHEMA-0001/D4` | Kök tip dışında her tipte `extends` + `extends#integrity` bulunur. |
| `SPEC-SCHEMA-0001/D5` | `extends` zinciri döngüsüzdür ve en fazla 5 seviyedir. |
| `SPEC-SCHEMA-0001/D6` | Hiçbir kişisel veri alanı `sd: "never"` olamaz. |
| `SPEC-SCHEMA-0001/D7` | Her NETWORK şeması en az `tr-TR` ve `en-US` `display` taşır. |
| `SPEC-SCHEMA-0001/D8` | Zincir kaydı, CDN yayınından sonra yapılır (§6 sıra kuralı). |
| `SPEC-SCHEMA-0001/D9` | `isAuthorizedForSchema` varsayılanı `false`'tur (allowlist). |


## SPEC-SCHEMA-0002

*"Eğitim şemaları"*

| Kod | Açıklama |
|---|---|
| `SPEC-SCHEMA-0002/E1` | Ulusal kimlik numarası bu iki NETWORK şemasında yer almaz (§1.2). |
| `SPEC-SCHEMA-0002/E2` | `grade` ve `thesis_title` her zaman `sd: always`'tir (§3.3). |
| `SPEC-SCHEMA-0002/E3` | `is_graduate` sabit `true`'dur; `false` bir diploma anlamsızdır. |
| `SPEC-SCHEMA-0002/E4` | `StudentCredential` `exp` taşır; `DiplomaCredential` taşımaz. |
| `SPEC-SCHEMA-0002/E5` | `DiplomaCredential` `status` taşır; `StudentCredential` taşımaz. |
| `SPEC-SCHEMA-0002/E6` | Her iki şemada `additionalProperties: false`. |
| `SPEC-SCHEMA-0002/E7` | `isced_f_code` her iki şemada zorunludur; 2, 3 veya 4 hane olabilir. |
| `SPEC-SCHEMA-0002/E8` | Her `LangString` alanı en az kurumun resmî dilini içerir. |
| `SPEC-SCHEMA-0002/E9` | `StudentCredential.exp - iat` ≤ 90 gün (tavan, §2.1.2). |
| `SPEC-SCHEMA-0002/E10` | Hiçbir NETWORK eğitim şeması ulusal kimlik numarası alanı içermez (§1.2). |
| `SPEC-SCHEMA-0002/E11` | Eşleme tablosunda karşılığı olmayan program için belge verme durur; tahmini kod üretilmez (§6.4.2). |


## SPEC-SCHEMA-0003

*"Sektör şemaları"*

| Kod | Açıklama |
|---|---|
| `SPEC-SCHEMA-0003/SK1` | Yedi koşullu kontrol listesi tamamlanmadan domain açılmaz. |
| `SPEC-SCHEMA-0003/SK2` | `health` domaininde hiçbir kişisel veri alanı `sd: "never"` olamaz. |
| `SPEC-SCHEMA-0003/SK3` | mDL, SD-JWT VC'ye çevrilmez; mdoc olarak kalır. |
| `SPEC-SCHEMA-0003/SK4` | Devredilebilir ticaret belgeleri normal belge olamaz; ayrı ilkel gerekir. |
| `SPEC-SCHEMA-0003/SK5` | Bir tüzel kişi kendi LE belgesini kendine veremez. |
| `SPEC-SCHEMA-0003/SK6` | Kimlik numarası hiçbir NETWORK şemasında yer almaz — domain fark etmez. |
| `SPEC-SCHEMA-0003/SG1` | Uluslararası referans model seçilmiş ve [[RS-SCHEMA-0001]] benzeri bir araştırmayla gerekçelendirilmiş | Sıfırdan uydurmak tanınırlığı öldürür |
| `SPEC-SCHEMA-0003/SG2` | Taşıyıcı format kararı verilmiş (SD-JWT VC / mdoc / karma) | Format sonradan değişirse tüm şema yeniden yazılır |
| `SPEC-SCHEMA-0003/SG3` | Türetilmiş boolean claim seti tanımlanmış | `age_over_NN` deseni sonradan eklenemez ([[RS-SCHEMA-0001]] §4) |
| `SPEC-SCHEMA-0003/SG4` | Selective disclosure politikası (`sd: always` olacak alanlar) belirlenmiş | Yanlış `never`, `REVOKED` + yeniden belge verme gerektirir |
| `SPEC-SCHEMA-0003/SG5` | TTL ve iptal listesi kullanımı kararlaştırılmış | [[SPEC-CRED-0003]] Alt. C — kısa ömür mü iptal mi |
| `SPEC-SCHEMA-0003/SG6` | Asgari belge veren kategorisi ve assurance seviyesi belirlenmiş | Kategori aşımını önler ([[ADR-0007]] K6) |
| `SPEC-SCHEMA-0003/SG7` | Sektöre özgü hukuki inceleme yapılmış | Sağlık, finans ve kimlik verisi ek mevzuata tabidir |


## SPEC-TRUST-0001

*"Güven listeleri"*

| Kod | Açıklama |
|---|---|
| `SPEC-TRUST-0001/TL1` | Her listede `operator.status` vardır ve liste aşaması boyunca `"provisional"`dır; `on_behalf_of` boş bırakılmaz. |
| `SPEC-TRUST-0001/TL2` | Liste ve çapa günlüğü sürümleri monoton artar; her sürüm bir öncekinin hash'ini taşır; hiçbir satır/kayıt silinmez (statü değişikliği `status_history`'ye eklenir). Tek istisna, ilk katılımcı kurum listeye girmeden önce çıkarılan sınama kayıtlarıdır ([[ADR-0081]]). |
| `SPEC-TRUST-0001/TL3` | Liste ve çapa imzası ≥2 kaydırmalı sertifikayla yapılır; rotasyon ≥30 gün önce duyurulur; yeni anahtar eskisiyle imzalanır. (Bugün liste imzacısı tek sertifikadır; rotasyon duyurusu ve yeni anahtarın eskisiyle imzalanması henüz uygulanmıyor. Bu sapma beyan edilmiştir.) |
| `SPEC-TRUST-0001/TL4` | `TrustSource` dışında hiçbir bileşen liste dosyalarını yorumlamaz. |
| `SPEC-TRUST-0001/TL5` | `next_update` geçmiş veya erişilemeyen liste ile doğrulama **INDETERMINATE** üretir; asla ACCEPTED, asla REJECTED. |
| `SPEC-TRUST-0001/TL6` | Bilinmeyen `list_format_version` gören yükleyici durur ve alarm verir; kabul etmez. |
| `SPEC-TRUST-0001/TL7` | Ulusal listeyi yalnızca o namespace'in imza anahtarı imzalar; operatör vekâleti `operator.on_behalf_of` ile beyan edilir. |
| `SPEC-TRUST-0001/TL8` | Tamga PID vermez; `pid_providers[]` liste aşaması boyunca boştur. Tamga'nın geçici kimlik attestation'ı ([[ADR-0011]]) bir `issuers[]` kaydıdır (`category: IDENTITY`, `class: EAA`, `assurance: I2`; [[ADR-0022]]) ve devlet PID sağlayıcısı atanınca `successor_id` ile süpersede edilir. |
| `SPEC-TRUST-0001/TL9` | Şema `registered_at` ve `status_history.since` kalıcıdır; yeniden derleme bunları değiştiremez (ilk çapa zamanı). |
| `SPEC-TRUST-0001/TL10` | Zincire geçiş, liste arşivinin replay'i ve eşdeğerlik testi geçmeden tamamlanmış sayılmaz. |
| `SPEC-TRUST-0001/TL11` | Hiçbir liste, çapa günlüğü veya değişiklik günlüğü kişisel veri, belge veya belge hash'i içermez. |
| `SPEC-TRUST-0001/TL12` | Çapa günlüğü yalnızca imzalı `checkpoint` ile arşivlenir: arşivlenen satırlar `archive/` altında kalır (silinmez), kontrol noktası `previous_hash` ile arşivin son satırına, `archive.sha256` ile arşiv dosyasına bağlanır ve arşive giden satırların ürettiği **son durumu (`state`)** taşır; yükleyici ilk satırdaki kontrol noktasının imzasını, `seq = seq_to + 1` koşulunu ve `state`'in varlığını doğrulamadan zinciri sürdürmez; arşivleme bir listenin ya da şemanın bilinirliğini asla düşürmez; tam geçmiş her zaman arşivlerden yeniden kurulabilir (TL10). |


## SPEC-WALLET-0001

*"Cüzdan kuralları"*

| Kod | Açıklama |
|---|---|
| `SPEC-WALLET-0001/WL1` | Belge sahibi anahtarları seed'den türetilmez; güvenli bölgeden çıkmaz. |
| `SPEC-WALLET-0001/WL2` | Cüzdan belgelerin yedeğini almaz: belgeler cihazdaki donanım anahtarına bağlıdır ve taşınmaz; cihaz değişiminde belgeler yeniden verilir. Cüzdanın cihaz dışına taşıdığı tek şey kişinin başlattığı taşıma dosyasıdır (AB TS10); dosya belge değeri, kopya ve anahtar içermez ([[ADR-0078]]). |
| `SPEC-WALLET-0001/WL3` | W1 (yazılım anahtarlı) cüzdan desteklenmez (sandbox listesindeki ağın kendi deneme sahneleri için test anahtarı hariç — [[ADR-0042]] K5). |
| `SPEC-WALLET-0001/WL4` | `presentation_log` sunucuya ve otomatik olarak hiçbir koşulda çıkmaz; yalnız kişinin başlattığı, kişinin parolasıyla şifreli dışa aktarmada (TS10) cihazdan çıkar ([[ADR-0027]]). |
| `SPEC-WALLET-0001/WL5` | Bir doğrulayıcıya her zaman aynı kopya; farklı doğrulayıcıya farklı kopya. |
| `SPEC-WALLET-0001/WL6` | Aynı doğrulayıcı + aynı `vct` için disclosure seti tutarlıdır. |
| `SPEC-WALLET-0001/WL7` | Kullanıcı eylemi olmadan yenileme yalnızca [[ADR-0023]] AR1–AR5 koşullarında yapılır. |
| `SPEC-WALLET-0001/WL8` | Aşırı talep uyarısı ayrı görsel blok + gecikmeli düğme gerektirir. Varsayılan seçim paylaşmamaktır. |
| `SPEC-WALLET-0001/WL9` | Sunum anında şema sunucusuna istek yapılmaz. |
| `SPEC-WALLET-0001/WL10` | Tamga kullanıcı adına kurtarma anahtarı tutmaz. |
| `SPEC-WALLET-0001/WL11` | Her sunum kullanıcı doğrulaması gerektirir: güvenli donanım anahtarı olan cihazda cihazın biyometrisi ya da cihaz parolası (belge anahtarı telefon kilidine bağlıdır); yazılım anahtarı yolunda (yalnız geliştirme ve sandbox) uygulama PIN'i ya da biyometri. Geri düşüş ve vazgeçme §2.3'te. |
| `SPEC-WALLET-0001/WL12` | Geçiş kartı jetonu (`tamga-pass+jwt`) kişisel veri taşımaz: yalnızca `iss` (opak pass_id), `aud`, `iat` (≤ şimdi + 30 s), `exp` (ömür ≤ 60 s; ≤ şimdi + 60 s + 30 s saat kayması toleransı), `jti`; belge içeriği ve claim'ler QR'a girmez ([[ADR-0012]]). |
| `SPEC-WALLET-0001/WL13` | Geçiş kartı yalnızca güven listesinde kayıtlı bir RP/terminal grubu için üretilir ve kayıt anında verilen rıza süreli (en çok 6 ay — 184 gün) ve kapsamlıdır; kullanıcı rızayı istediği an geri alır (grant silinir). Tek kullanımlık bilet (`single_use`) 6 aylık tavandan muaftır: izni etkinlik bitişinde sona erer (`exp` = etkinlik bitişi, [[ADR-0012]] K4) ve ilk geçişte tükenir. WL11'in tek istisnasıdır. |
| `SPEC-WALLET-0001/WL14` | Her geçiş kartı gösterimi `presentation_log`'a yazılır (WL4 kapsamında, cihazda); Göster ekranı canlı saat ve süre gösterir. |
| `SPEC-WALLET-0001/WL15` | Site takma ad anahtarları belge sahibi anahtarı değildir: yalnız [[ADR-0031]] tohumundan site ve sıra başına türetilir, kalıcı saklanmaz; tohum yalnız cihazın güvenli deposunda durur, yedeğe, taşıma dosyasına ve hiçbir sunuma girmez. |
| `SPEC-WALLET-0001/W1` | Yazılım (güvenli bölge yok) | Desteklenmez (sandbox listesindeki ağın kendi deneme sahneleri için test anahtarı hariç — [[ADR-0042]] K5) |
| `SPEC-WALLET-0001/W2` | Cihaz güvenli bölgesi (Secure Enclave / StrongBox) | **ilk aşama asgarisi** |
| `SPEC-WALLET-0001/W3` | Sertifikalı WSCD | Devlet aşaması |


---

# Kodlanmamış Değişmez Listeleri

| Doküman | Konum | Değişmez sayısı | Not |
|---|---|---|---|
| `SPEC-ID-0001` | §7 Değişmezler | 5 | **Superseded, kodlanmadı.** Entity profili [[SPEC-ID-0002]] ile superseded; kod ataması yapılmaz. Atıf madde numarasıyla yapılır (ör. `SPEC-ID-0001` §7/2). |

---

# Kod Çakışmaları

Şu an **çakışma yok**. 574 kodlanmış değişmezin `DOC-ID/KOD` uzayında yinelenen giriş yoktur
(üretici aynı dokümanda aynı kodu iki kez kabul etmez). Prefix uzayı (doküman kapsamlı):
AC, AG, AP, AR, AS, AT, BD, BL, C, CA, CE, CH, CI, CMP, CP, CR, CS, CT, CV, D, DK, DL, DP, DS, DY, E, EA, EP, FD, FN, FS, GA, GC, GD, GE, GV, HA, HV, I, IB, IC, IDC, IDP, IDR, IDT, IR, IS, IU, K, KC, KG, KH, L, LI, LP, LR, LS, LX, MD, MR, N, NS, NW, OA, OP, PD, PJ, PN, PO, PP, PR, PS, PV, R, RG, RO, RPR, RQ, RR, RS, RT, RV, S, SB, SC, SD, SG, SI, SK, SP, SU, SY, TG, TI, TK, TL, TS, TX, UL, UR, VL, VT, W, WIA, WL, WR, WRC, WRS, XC, YE, YO, YS, ZC, ZK, ZS.

---

# Durum

**Üretilen dosya** — 2026-12-26 (`scripts/sync-invariants.mjs`). Toplam 574 kodlanmış değişmez, 110 dokümanda.
