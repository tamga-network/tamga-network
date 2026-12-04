---
document_id: ADR-0099
title: "Güven kararlarının zaman tabanı: belgenin kendi tarihi ve ele geçirilmiş anahtar"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-04
last_updated: 2026-12-04
summary: >
  Doğrulamada kurumun sertifikası, güven listesindeki durumu, ele geçirilme tarihi (`invalidates_from`) ve tür yetkisi belgenin
  kendi verilme anına (`iat`, mdoc'ta `validityInfo.signed`) göre değerlendirilir; bu tarihi belgeyi imzalayan seçer. Anahtarı
  elinde tutan biri belgeyi geriye tarihleyerek ele geçirilme tarihini, kurumun çıkarılmasını, tür yetkisinin geri alınmasını ve
  sertifika süresinin dolmasını aşabilir. Karar (karma): ele geçirilmede tarihe güvenilmez — sert iptal o kaydın bütün belgelerini
  düşürür, meşru belgeler yeni anahtarla yeniden verilir; öteki durumlarda verilme anı kuralı aynen kalır, kalan risk yazılır,
  çıkışta eski anahtarın imhası istenir; bağımsız verilme kanıtı (zaman damgası) ayrı ADR ile değerlendirilir. Zincir tarafı
  zincir açılınca aynı kurala uyar. Kabul: 2026-12-04.
domain: Trust
related: ["[[ADR-0009]]", "[[ADR-0073]]", "[[ADR-0088]]", "[[ADR-0002]]", "[[SPEC-TRUST-0001]]", "[[SPEC-API-0001]]", "[[SPEC-BC-0001]]", "[[FW-POL-0001]]"]
---

# Kısaca

Bir belgenin "ne zaman verildiği" bilgisini belgeyi imzalayan kurum kendisi yazar. Bugün doğrulayıcı güven kararlarını bu tarihe
göre verir. Anahtar çalınırsa hırsız tarihi geriye alarak "anahtar şu tarihten sonra geçersiz" kuralını aşabilir. Karar: anahtar
çalındığında tarihe hiç bakılmaz, o anahtarın bütün belgeleri düşer; öteki durumlarda bugünkü kural sürer ve riski açıkça yazılır.

# Bağlam

- **Bugünkü kural.** Doğrulayıcı imza sertifikasının, kurumun güven listesindeki durumunun (C1) ve tür yetkisinin (C2) belgenin
  verilme anında geçerli olup olmadığına bakar ([[ADR-0009]] D-BC-3, [[ADR-0073]] K5/CE5, [[ADR-0088]] SI3). Bu bilinçli bir
  seçimdir: diploma gibi kalıcı belgeler, kurum kapansa ya da ağdan çıksa da geçerli kalsın diye ([[ADR-0088]] K3). Tek istisna
  askıdır: askıdaki kurumun belgeleri doğrulama anına göre reddedilir ([[ADR-0088]] SI1).
- **Sorun.** Bir güvenlik incelemesi (2026-12) gösterdi ki bu tarih imzalayanın beyanıdır; ağın bağımsız bir kanıtı yoktur.
  Doğrulayıcı yalnız tarihin gelecekte olmadığına bakar. Bu yüzden imza anahtarını elinde tutan biri:
  - anahtar çalındığı için kurum sert iptal edilmişse (`invalidates_from`), belgeyi o tarihten hemen önceye tarihler ve belge kabul
    edilir — kurum rehberindeki "belirtilen tarihten itibaren verilen belgeler düşer" sözü anahtar sahibine karşı tutmaz;
  - ağdan çıkarılmış, emekli ya da kayıt süresi dolmuş bir kurumun anahtarıyla, çıkıştan önceye tarihli yeni belge verebilir;
  - bir türün yetkisi geri alınmış kurum, o türden geri alma öncesine tarihli belge verebilir;
  - süresi dolmuş bir imza sertifikasının anahtarıyla, sertifikanın geçerli olduğu döneme tarihli belge verebilir.
- **Neden kolay çözülmez.** Kurum kaydı bir anahtara bağlıdır (kurum kimliği imza sertifikasından türetilir). Geriye tarihlemeyi
  yalnız iki şey durdurur: kararı doğrulama anına göre vermek ya da imzalayanın sonradan üretemeyeceği bir verilme kanıtı. X.509'da
  sertifika olağan olarak doğrulama anında denetlenir; geçmiş bir anda denetlemek güvenilir bir zaman damgası ister. Ağın saatlik
  çapa günlüğü iptal listelerinin özetini tutar ama tek tek belgenin verildiğini kanıtlamaz (iptal listesinde boş bir sıra ile
  geçerli bir belgenin sırası ayırt edilemez). AB çerçevesinde iptal edilmiş sağlayıcının belgeleri zaten kabul edilmez
  ([[ADR-0088]] K3 tablosu; Tamga'da bu bilinçli bir farktır).

# Karar

Seçilen seçenek **C (karma)**:

- **K1 — Ele geçirilmede tarihe güvenilmez.** Kurum kaydı ele geçirilme nedeniyle sert iptal edilince (`invalidates_from` yazılı
  `REVOKED`) o kaydın verdiği **bütün** belgeler, verilme anına bakılmadan reddedilir (C1 `NO`). `invalidates_from` yalnız kayıt
  bilgisi olarak kalır. Meşru belgeler kurumun yeni anahtarıyla (yeni kurum kaydı) yeniden verilir; kurum rehberi ve iptal
  politikası ([[FW-POL-0001]]) bunu adım olarak yazar.
- **K2 — Öteki durumlarda verilme anı kuralı aynen kalır.** Yumuşak iptal, emeklilik, kayıt süresinin dolması, tür yetkisinin geri
  alınması ve sertifika süresinin dolmasında kalıcı belgeler korunur. Kalan risk (eski anahtarı elinde tutanın geriye tarihli belge
  verebilmesi) kurum rehberinde ve güven listesi belgesinde açıkça yazılır.
- **K3 — Çıkışta eski anahtarın imhası.** Kurum ağdan çıkarken, kayıt süresi biterken ya da imza sertifikasını yenilerken eski
  anahtarın imha edildiğini beyan eder; beyan kayıt gerekçesine girer. Eski anahtarın sonradan çalındığı anlaşılırsa yol K1'dir.
- **K4 — Bağımsız verilme kanıtı sonra.** İmzalayanın sonradan üretemeyeceği bir verilme kanıtı (ör. güvenilir bir zaman
  damgası) K2'deki kalan riski kapatır. Büyük bir değişiklik olduğu ve belge ya da belge özeti ağın günlüklerine yazılamadığı için
  ayrı bir ADR ile değerlendirilir.

**Değişecek kod:** `@tamga-network/trust` (C1'de ele geçirilme denetimi `iat`'tan bağımsız olur), güven listesi
yayıncısı (sert iptalde uyarı metni), testler. Zincir kontratı ve indeksleyici (aynı cevap, [[ADR-0073]] CE6 ve [[ADR-0088]] SI4
eşdeğerliği; VT3) bir proje kararıyla donduruldu: zincir tarafı zincir açılınca bu kurala uyarlanır; o güne kadar zincir
doğrulama kararı vermez ([[ADR-0084]]). Değişecek kurallar: [[ADR-0073]] CE2 ("`iat` bu tarihe eşit ya da sonraysa" kısmı), [[ADR-0088]] SI3
("`invalidates_from`'dan itibaren" kısmı); [[SPEC-TRUST-0001]], [[SPEC-API-0001]] C1 açıklaması ve kurum rehberi.

# Gerekçe / alternatifler

| Durum | A — bugünkü kural + yazılı risk | B — her şey doğrulama anında | **C — karma (kabul)** |
|---|---|---|---|
| Çalındığı bildirilen anahtar | Geriye tarihle aşılır | Kapanır | **Kapanır** |
| Ağdan çıkarılan kurumun eski anahtarı | Açık | Kapanır | Açık (yazılı risk, K3) |
| Tür yetkisi geri alınan kurum | Açık | Kapanır | Açık (yazılı risk) |
| Süresi dolmuş sertifikanın anahtarı | Açık | Kapanır | Açık; çalındıysa K1 |
| Kurum kapanınca diplomalar | Korunur | **Düşer** | Korunur |
| Çalınmadan önce verilmiş meşru belgeler | Korunur | Düşer | Yeniden verilmeleri gerekir |

- **A (ret):** kodda değişiklik yok ama kurum rehberinin ele geçirilme vaadi doğru olmaz; anahtar çalındığında ağın elinde etkili bir
  araç kalmaz.
- **B (ret):** AB'ye en yakın ve en güvenli seçenek, ama [[ADR-0088]] K3'ün kalıcı belge gerekçesini tersine çevirir:
  sertifika her yenilendiğinde ya da kurum kapandığında bütün diplomaların yeniden verilmesi gerekir; bunun için yenileme düzeni yok.
- **C (kabul):** en ağır durumu (çalınan anahtar) kodla kapatır, kalıcı belge ilkesini korur; kalan riski hesap verebilir bir
  tarafa (eski kurumun kendisi) ya da bildirilmemiş bir hırsızlığa daraltır.

# Değişmezler

| Kod | Kural |
|---|---|
| VT1 | Ele geçirilme nedeniyle sert iptal edilmiş (`invalidates_from` yazılı `REVOKED`) kurum kaydının hiçbir belgesi kabul edilmez; belgenin verilme anı sonucu değiştirmez. |
| VT2 | Yumuşak iptal, emeklilik, kayıt süresinin dolması, tür yetkisinin geri alınması ve sertifika süresinin dolmasında verilme anı kuralı sürer; bu durumda verilme anının imzalayanın beyanı olduğu belgelerde yazılıdır. |
| VT3 | Liste kaynağı, zincir kontratı ve zincir güven kaynağı VT1'de aynı cevabı verir. |

# Durum

**Accepted — 2026-12-04.** DECISIONS: D-TRUST-10. VT1–VT3 bağlayıcıdır. Bir güvenlik incelemesinin (2026-12) bulgusu üzerine
yazıldı; seçenek C kabul edildi. [[ADR-0073]] CE2 ve [[ADR-0088]] SI3'ün ele geçirilme hükmü bu kararla değişti.

Uygulama sırası: önce `@tamga-network/trust` ve testler, sonra yayıncı ve belgeler (kurum rehberi, [[FW-POL-0001]]). Zincir
kontratı ve indeksleyici bir proje kararıyla dondurulduğu için bu turda değişmez; VT3 zincir açılınca uygulanır.
