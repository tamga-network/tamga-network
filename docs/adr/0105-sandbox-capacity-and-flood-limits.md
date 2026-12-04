---
document_id: ADR-0105
title: "Sandbox'ta adil pay: test kurumu yerleri, teklif ve örnek doğrulama sayfaları"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-04
last_updated: 2026-12-04
summary: >
  Sandbox'ın herkese açık üç işi tek bir istemcinin elinde kilitlenebiliyor: "Kurumunu dene" (30 yer ve servis genelinde 10 dakikada
  10 açılış), örnek kişilerin belge teklifi ve örnek doğrulama sayfaları. Karar iki parçalı. (1) Adil pay sunucunun önündeki
  vekilde: adres başına sınır ortak sınırın en çok üçte biridir; adres yalnız vekilin belleğinde durur, uygulamaya geçmez, hiçbir
  günlüğe yazılmaz. Vekilin en küçük birimi dakikada 1 olduğundan ortak açılış kotası 10 dakikada 30'a çıkar. (2) Yerler döner:
  30 yer doluysa, 2 saattir etkinliği olmayan en eski test kurumu da (kaydı olsa bile) yer açmak için kaldırılır. ADR-0041 K7'yi ve
  TI6'nın ifadesini değiştirir. İş ispatı ya da tek kullanımlık belirteç bugün eklenmez. Kabul: 2026-12-04.
domain: Services
related: ["[[ADR-0038]]", "[[ADR-0041]]", "[[ADR-0016]]", "[[ADR-0019]]"]
---

# Kısaca

Sandbox herkese açıktır ve öyle kalmalı. Ama bir kişi bütün yerleri ya da bütün kotayı tutup başkalarını dışarıda bırakamamalı.
Karar: herkese küçük bir pay, boşta duran yerler geri döner; kimseden kimlik ya da kişi bilgisi istenmez.

# Bağlam

- [[ADR-0041]] K7: aynı anda en çok 30 test kurumu, servis genelinde 10 dakikada en çok 10 açılış. 30 yer dolunca yalnız **boş**
  (kaydı ve verilmiş belgesi olmayan, en az 30 dakikalık) kurum yer açmak için kaldırılır. TI6: sınırlar IP adresi kullanılmadan
  uygulanır. Amaç "sınır herkesçe tüketilip kilitlenmez" idi.
- Bir güvenlik incelemesi (2026-12) şu zayıflıkları gösterdi:
  1. Tek bir kayıt bir kurumu "boş olmayan" yapar ve kaldırılmaktan korur. Yerleri dolduran biri gece sıfırlamasına kadar
     başkalarının test kurumu açmasını engelleyebilir.
  2. Vekildeki adres başına açılış sınırı servis genelindeki ortak kotadan geniş; tek adres ortak kotayı sürekli dolu tutabilir.
     Anonim sunum açmada ters oran zaten uygulanıyor (adres başına sınır ortak kovanın en çok dörtte biri).
  3. Portal, örnek kişi teklifleri için bekleyen teklif sayısını sınırlamıyor; her bekleyen teklif belge veren servise düzenli
     durum sorgusu yaptırıyor.
  4. Portalın örnek doğrulama sayfası her açılışta doğrulayıcıda yeni bir sunum açıyor; bu yol anonim sunum açma sınırının dışında
     kalıyor ve yalnız portalın genel sınırına tabi.
- Yalnız sandbox'ın erişilebilirliği etkilenir; veri sızmaz, gerçek ağ listeleri ve belgeleri etkilenmez.
- Vekil bugün de herkese açık uçlarda adres başına sınır uygular; adres yalnız vekilin belleğindedir, erişim günlüğü adres
  yazmaz (G2: hiçbir Tamga altyapısı IP adresi loglamaz). Vekilin sınır birimi en küçük "dakikada 1"dir.

# Karar

- **K1 — Adil pay vekilde.** Herkese açık ve ortak kota harcayan her uçta adres başına sınır ortak sınırın en çok üçte biridir
  (IPv6'da /64 başına). Değerler:
  - test kurumu açma: adres başına dakikada 1 (anlık 2); ortak açılış kotası 10 dakikada 10'dan 30'a çıkar, böylece bir adres
    ortak kotanın en çok üçte birini kullanır. Kota artışı liste yayıncısını daha sık çalıştırır; uygulamadan önce ölçülür;
  - örnek kişi teklifi: adres başına dakikada 6; portal en çok 2000 bekleyen teklif izler (bir adres 30 dakikalık teklif
    ömründe en çok 180, yani onda birinden az);
  - örnek doğrulama sayfası: adres başına dakikada 10; doğrulayıcının sunum açma kovası dakikada 120 dolduğundan bir adres
    onun onda birinden azını kullanır.
- **K2 — Adres yalnız vekilin belleğinde.** Uygulamalar istemci adresini görmez, saklamaz, sınır anahtarı olarak kullanmaz. Vekil
  adresi yalnız bellekteki sayaç için kullanır; erişim günlüğüne de hata günlüğüne de (sınır yüzünden reddedilen isteğin satırı
  dahil) adres yazılmaz. TI6'daki "IP adresi kullanılmadan" uygulama katmanı içindir; vekilin bellekteki sayacı buna aykırı değildir.
- **K3 — Yerler döner ([[ADR-0041]] K7 değişir).** 30 yer doluyken yeni açılış gelirse kaldırılacak kurum şöyle seçilir: önce en
  eski boş kurum (bugünkü gibi, en az 30 dakikalık); yoksa son etkinliği (konsola giriş, kayıt değişikliği, teklif, belge verme)
  2 saatten eski olanların en eskisi. Kaldırılan kurumun verdiği belgeler sandbox'ta doğrulanamaz olur; gece sıfırlamasının
  sonucuyla aynıdır. Uygun kurum yoksa kullanıcıya beklemesi söylenir.
- **K4 — Portal kendi yükünü sınırlar.** Bekleyen teklif ve sunum sayısının üst sınırı vardır; sınır dolunca en eskinin izlenmesi
  bırakılır. Durum sorgusu üst üste binmez ve her turda kurum başına bir kez yapılır. Aynı tarayıcı oturumundaki bekleyen sunum
  yeniden kullanılır.
- **K5 — Hangi kod değişir.** Vekil ayarı (yeni sınır bölgeleri; reddedilen isteğin hata günlüğüne adresli satır yazmaması),
  belge veren servisin sandbox test kurumu modülü (ortak kota, son etkinlik zamanı, K3'teki seçim), sandbox portalı (K4) ve
  [[ADR-0041]] ile sandbox rehberindeki sınır anlatımı.

# Gerekçe / alternatifler

| Seçenek | Durum | Neden |
|---|---|---|
| Yalnız vekilde adil pay | eksik | Tek adresi durdurur; çok adresli istemci 30 yeri yine doldurup kayıtla kilitler |
| Yalnız yerlerin dönmesi | eksik | Yerler döner ama tek adres ortak açılış kotasını yine sürekli dolu tutar |
| Uygulamaya adresten türeyen geçici bir anahtar geçirmek (ortak kotayı aynı tutup adres payını uygulamada saymak) | ret (bugün) | Kesin oran verir ama adresten türeyen bir değeri uygulamaya sokar; TI6'yı gevşetir. K1 yetmezse yeniden bakılır |
| İş ispatı (tarayıcıda hesap bulmacası) ya da tek kullanımlık belirteç | ret (bugün) | Telefonda yavaş, erişilebilirliği düşürür; dış doğrulama hizmeti kişi verisi taşır |
| E-posta ya da hesapla açılış | ret | [[ADR-0041]] kişisel veri toplamamayı seçti |
| **Adil pay + yerlerin dönmesi + portal sınırları (bu karar)** | **kabul** | Kişi bilgisi istemez; tek istemci kilitleyemez; adres uygulamaya ve günlüğe girmez |

# Değişmezler

| Kod | Kural |
|---|---|
| SY1 | Sandbox'ta ortak kota harcayan herkese açık her uçta adres başına sınır ortak sınırın en çok üçte biridir. |
| SY2 | İstemci adresi yalnız vekilin belleğindeki sayaçta kullanılır; uygulamaya geçmez ve hiçbir günlüğe (reddedilen istek satırları dahil) yazılmaz. |
| SY3 | 30 yer doluyken en eski boş test kurumu, yoksa 2 saattir etkinliği olmayan en eski test kurumu yer açmak için kaldırılır. |
| SY4 | Sandbox portalı bekleyen teklif ve sunum sayısını sınırlar; durum sorgusu üst üste binmez. |

# Durum

**Accepted — 2026-12-04.** DECISIONS: D-TRUST-12. SY1–SY4 bağlayıcıdır. Bir güvenlik incelemesinin (2026-12) bulguları üzerine
yazıldı; sayılar (üçte bir, 10 dakikada 30 açılış, 2 saat, 2000) önerildiği gibi kabul edildi. [[ADR-0041]] K7 (ortak açılış
kotası; "yalnız boş kurum kaldırılır") bu kararla değişti ve TI6'nın ifadesi "uygulama katmanında IP adresi kullanılmaz; vekil
yalnız bellekte sayar" oldu.

Uygulama sırası: vekil ayarı ve sandbox servisleri (belge veren servisin test kurumu modülü, sandbox portalı), yalnız sandbox'ta;
ardından sandbox rehberindeki sınır anlatımı.
