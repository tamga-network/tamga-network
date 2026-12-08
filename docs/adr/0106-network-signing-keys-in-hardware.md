---
document_id: ADR-0106
title: "Ağın imza anahtarları donanımda: kök iki USB HSM'de, çevrim içi anahtarlar AB bölgesinde bulut anahtar hizmetinde"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-08
last_updated: 2026-12-08
summary: >
  Gerçek ağın imza anahtarları bugün dosyadır: kök CA anahtarı işletmecinin bilgisayarında, liste imzacısı, kayıt makamı, kimlik
  servisinin belge ve durum anahtarları ile referans doğrulayıcının anahtarı sunucuda. Karar melezdir. (1) Kök CA anahtarı iki USB
  HSM'de üretilir (biri yedek, şifreli ve parçalı yedek anahtarıyla), yalnız çevrim dışı bir törende kullanılır. (2) Çevrim içi
  imza anahtarları AB bölgesinde, FIPS 140-3 Seviye 3 doğrulamalı bir bulut anahtar hizmetinde üretilir ve dışarı çıkarılamaz;
  servis yalnız "imzala" ister, anahtarı görmez. (3) Kodda imza her yerde değiştirilebilir bir imzacı arayüzünden geçer; gerçek
  ağda dosya anahtarı reddedilir. (4) Özel kuruluş numarası gerekmez; politika OID'leri UUID tabanlıdır ([[ADR-0068]]). Kabul: 2026-12-07.
domain: Trust
related: ["[[ADR-0068]]", "[[ADR-0087]]", "[[ADR-0090]]", "[[ADR-0034]]", "[[ADR-0038]]", "[[ADR-0042]]", "[[ADR-0057]]", "[[FW-TF-0001]]", "[[SPEC-TRUST-0001]]"]
---

# Kısaca

Ağın bütün güveni birkaç imza anahtarına dayanır. Sunucuya giren biri dosyadaki anahtarla sahte bir liste imzalayabilir. Bu karar
anahtarları dosyadan çıkarır: en üstteki kök anahtar kasada duran iki USB HSM'ye, her gün çalışan anahtarlar AB'deki bir bulut
anahtar hizmetine taşınır. Anahtarların hiçbiri bir daha dosya olarak var olmaz.

# Bağlam

- [[FW-TF-0001]] liste imza anahtarı için "KMS ya da HSM, en az iki kaydırmalı sertifika", kök sertifika için "çevrim dışı tören
  (iki kişi, tutanak), parmak izi kalıcı bir sayfada yayımlanır" der. Bugünkü kurulum buna uymaz (sapma S-6: tek liste imzacısı).
- Bugün gerçek ağda (hepsi ECDSA P-256 / ES256):

| Anahtar | İmzaladığı | Bugün nerede |
|---|---|---|
| Kök CA | CA ve uç sertifikaları, kök CRL'i ([[ADR-0090]]) | Dosya, çevrim dışı |
| Liste imzacısı | LOTL, ülke listeleri, LoTE, çapa günlüğü, TS 119 612 XML listesi | Dosya |
| Kayıt makamı | Kayıt sertifikaları (JWT, CWT) ve durum listesi ([[ADR-0068]]) | Dosya |
| Kimlik servisinin belge ve durum anahtarları | Kimlik servisinin verdiği belgeler ve durum listesi | Dosya |
| Referans doğrulayıcı | İstek nesneleri, yakın alanda okuyucu kimliği ([[ADR-0034]]) | Dosya |
| Erişim sertifikası makamı ([[ADR-0087]]) | Erişim sertifikaları ve CRL'i | Henüz yok; kök töreninde verilecek |

- Dosyadaki bir anahtarı, o dosyayı okuyabilen her süreç ve kişi kopyalayabilir; kopyalandığı da anlaşılmaz.
- Cüzdan kök CA'yı değil liste imzacısının sertifikasını sabitler (parmak izi listesi). Kök CA cüzdana imzalı listenin içinde
  ulaşır.
- Kurumların kendi anahtarları Tamga'da durmaz; uzaktan imza ([[ADR-0057]]) zaten vardır.

# Karar

**K1 — Kök CA iki USB HSM'de, çevrim dışı.** Kök anahtar sertifikalı güvenli çipi olan bir USB HSM'nin içinde üretilir ve oradan
çıkmaz. İkinci HSM yedektir: anahtar ona yalnız şifreli olarak, parçalara bölünmüş bir yedek anahtarıyla (en az iki parça; parçalar
ayrı kişilerde ve yerlerde) aktarılır. İki HSM ayrı yerlerde saklanır. Kök yalnız internete bağlı olmayan bir bilgisayarda, bir
törende kullanılır: alt CA ve uç sertifikalarını, erişim sertifikası makamını ve kök CRL'ini imzalamak için. Tören iki kişiyle
yapılır, tutanak tutulur; kök sertifikanın parmak izi kalıcı bir sayfada yayımlanır ([[FW-TF-0001]]).

**K2 — Çevrim içi anahtarlar AB bölgesinde bulut anahtar hizmetinde.** Liste imzacısı (JSON ve XML), kayıt makamı, kimlik
servisinin belge ve durum anahtarları, referans doğrulayıcı ve erişim sertifikası makamı AB bölgesindeki, FIPS 140-3 Seviye 3
doğrulamalı bir bulut anahtar hizmetinde üretilir; anahtar dışarı aktarılamaz (ilk seçim: AB'de Frankfurt bölgesi). Servisin
kimliği yalnız kendi anahtarlarında "imzala" ve "açık anahtarı oku" yetkisine sahiptir; anahtar oluşturma, silme ve yetki
değiştirme yönetici hesabındadır ve servisin elinde değildir. Her imza isteği hizmetin kendi denetim kaydına düşer. Ağın hesabı
cüzdan sağlayıcının hesabından ayrıdır ([[ADR-0042]]).

**K3 — Anahtarlar yeniden üretilir; eski dosyalar silinir.** Bugünkü anahtarlar dosya olarak bulunduğu için kopyalanmadıkları
kanıtlanamaz; bu yüzden donanıma aktarılmaz, bütün anahtarlar donanımın içinde yeniden üretilir. Sıra: yeni kök (K1) → alt anahtarlar bulutta (K2) → kökün onlara sertifika vermesi → listede `national_root_cas` ve imzacı
kaydının yenilenmesi → yeni liste imzacısının parmak izinin cüzdana sabitlenmesi (eski ve yeni parmak izi bir süre birlikte) →
referans doğrulayıcının yeni istemci kimliği ([[ADR-0034]]) → eski anahtar dosyalarının sunucudan, işletmecinin bilgisayarından ve
yedekten silinmesi. Bu iş ilk kurum ağa girmeden önce yapılır; bugün gerçek kullanıcı olmadığından eski sertifikalar için uzun bir
geçiş süresi gerekmez.

**K4 — Kodda tek imzacı arayüzü; gerçek ağda dosya anahtarı yok.** Liste, kayıt sertifikası, CRL, belge, durum listesi ve istek
nesnesi imzaları anahtarın kendisini değil bir imzacıyı alır (bugünkü `Signer` / `IssuerSigner` biçimi). Anahtar başvurusu dosya
(`dev-pki`) ya da bulut anahtarı (`kms:`) olabilir. Ham özel anahtar değerini dosyadan çıkaran yollar imzacıya çevrilir. Gerçek ağda
dosya anahtarı reddedilir (kurum belge veren servisinde olduğu gibi). Geliştirme ve sandbox kendi dosya PKI'sıyla kalır
([[ADR-0038]]).

**K5 — Politika OID'si.** Kayıt sertifikası politikası [[ADR-0068]]'deki UUID tabanlı OID olarak kalır; özel kuruluş numarası
başvurusu gerekmez. Erişim sertifikalarının ([[ADR-0087]]) bir politika OID'si taşıması gerekip gerekmediği tören hazırlığında
belirlenir; gerekirse aynı yöntemle (UUID tabanlı) üretilir.

# Gerekçe / alternatifler

- **Her şey bulutta (kök dahil):** kök çevrim içi bir hesaba bağlanır; [[FW-TF-0001]] kökü çevrim dışı ister. Reddedildi.
- **Her şey USB HSM'de (sunucuya takılı):** sanal sunucuya fiziksel cihaz takılamaz; tek cihaz tek arıza noktasıdır. Reddedildi.
- **Ayrılmış bulut HSM kümesi:** güvence aynı düzeyde, maliyet ve işletme yükü bu ölçek için orantısız. Reddedildi; nitelikli
  hizmet gerekince yeniden bakılır.
- **Dosya + sıkı izinler (bugünkü hâl):** sunucuda kod çalıştıran biri anahtarı okuyabilir; [[FW-TF-0001]]'e aykırı. Reddedildi.

# Değişmezler

| Kod | Kural |
|---|---|
| KH1 | Gerçek ağın kök CA özel anahtarı yalnız HSM içinde bulunur; yalnız çevrim dışı bir törende, iki kişiyle ve tutanakla kullanılır. |
| KH2 | Gerçek ağın çevrim içi imza anahtarları dışarı aktarılamayan bir anahtar hizmetinde (AB bölgesi) ya da HSM'de bulunur; dosya olarak bulunmaz. |
| KH3 | Servisin kimliği anahtar hizmetinde yalnız kendi anahtarlarıyla imzalayabilir ve açık anahtar okuyabilir; anahtar oluşturamaz, silemez, yetki değiştiremez. |
| KH4 | Gerçek ağda servisler dosya anahtarı başvurusunu reddeder; dosya anahtarı yalnız geliştirme ve sandbox içindir. |

# Durum

**Accepted — 2026-12-07.** DECISIONS: D-TRUST-13. KH1–KH4 göç bitince bağlayıcıdır; o güne kadar sapma S-6 açık kalır. Proje
yönetimi üç seçenek (yalnız HSM, yalnız bulut anahtar hizmeti, melez) arasından melezi seçti.

Uygulama sırası: (1) imzacı arayüzü ve bulut imzacısı (kodda, testlerle; gerçek hesaba bağlanmadan); (2) bulut hesabı ve
anahtarlar; (3) kök töreni ve sertifikalar; (4) dağıtım, cüzdan sabitlemesi; (5) eski dosyaların silinmesi ve S-6'nın kapanması.
