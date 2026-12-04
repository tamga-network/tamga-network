---
document_id: ADR-0101
title: "Tarayıcıdan (DC API) yürüyen sunumu QR'ı gören biri reddettiremez"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-04
last_updated: 2026-12-04
summary: >
  Sayfa tarayıcının Digital Credentials API'siyle (ya da ISO 18013-7 Ek C ile) sunum açtığında yanında yedek olarak QR da gösterir.
  QR'daki isteği tek bir kez çeken biri — ekranı gören herhangi biri — sahte bir ret ya da beş bozuk yanıt göndererek bütün sunumu
  REJECTED yapabilir; kişi tarayıcıda onay verse de yanıtı geri çevrilir. ADR-0067 yarış durumunu kalan risk saymıştı; bu durumda
  yarış bile gerekmiyor. Karar: sunumun dalsız bir yanıt yolu (DC API, Ek C) varsa QR dalındaki ret ve deneme sınırı yalnız o
  dalı kapatır, sunumu kapatmaz. Kabul: 2026-12-04.
domain: Protocol
related: ["[[ADR-0067]]", "[[ADR-0017]]", "[[SPEC-PROTO-0002]]", "[[SPEC-API-0001]]"]
---

# Kısaca

Bilgisayarda "Tamga ile giriş" düğmesine basan kişi belgesini tarayıcıdan paylaşırken, ekranı gören biri yandaki QR'ı okutup
"reddediyorum" diyebiliyor; site kişinin reddettiğini sanıyor. Veri sızmıyor ama işlem bozuluyor. Karar: tarayıcı yolu açıkken
QR'dan gelen ret yalnız QR tarafını kapatır.

# Bağlam

- **Bugünkü kural.** [[ADR-0067]]: QR'daki istek adresinin her çekimi ayrı bir dal açar; cüzdanın reddi yalnız kendi dalını kapatır.
  Sunum yalnız tek çekim varsa ve o dal kapandıysa REJECTED olur (RQ2). Çözülmüş ama geçersiz yanıt yalnız kendi dalının denemesidir;
  beşinci denemede dal kapanır, tek çekimliyse sunum da (RQ4). Tarayıcı yolu (DC API) dal değildir (RQ6). "Kalan risk": saldırgan
  QR'ı gerçek cüzdandan önce çekip reddederse sunum REJECTED olur; RP yeni sunum açar.
- **Sorun.** Bir güvenlik incelemesi (2026-12) gösterdi ki sunum DC API ile açıldığında (sayfa kiti tarayıcı destekliyorsa bunu
  varsayılan yapar) gerçek kişi QR'ı hiç çekmez; yanıtı tarayıcı yolundan gelir. Bu yüzden ekranı gören birinin (ekran paylaşımı,
  görüntülü görüşme, kiosk) QR'ı bir kez çekmesi her zaman "tek çekim"dir: reddettiğinde sunum hemen REJECTED olur, kişinin
  tarayıcıdan gelen gerçek yanıtı geri çevrilir. Yarış kazanmak gerekmez. Aynı sonuç, saldırganın kendi dalına beş bozuk yanıt
  göndermesiyle de alınır. Kişinin verisi sızmaz; zarar, işlemin bozulması ve sitenin yanlış "kişi reddetti" kaydıdır. Tekrar
  denemede yeni QR da aynı yolla bozulabilir.
- Barındırılan doğrulayıcı tarayıcı yolunu zaten bozuk yanıtlara karşı korur; bu ret yoluna karşı korumaz.

# Karar

Seçilen seçenek **B — dalsız yol varken QR dalı sunumu kapatamaz**:

- **K1.** Sunum dalsız bir yanıt yoluyla da açıldıysa (DC API ya da Ek C), bir QR dalının reddi ya da deneme sınırı yalnız o dalı
  kapatır; sunum, çekim sayısından bağımsız olarak süresi bitene dek açık kalır ve ilk geçerli sunum kazanır (çok çekimli sunum gibi).
- **K2.** Dalsız yolun kendi reddi (tarayıcıdaki cüzdanın reddi, Ek C'de belgesiz yanıt) sunumu bugünkü gibi hemen REJECTED yapar:
  o yolun anahtarını yalnız sunumu açan sayfa bilir.
- **K3.** Bedeli: kişi QR'ı telefonuyla okutup telefonda reddederse sayfa sunumun reddedildiğini hemen görmez; sunum 5 dakikalık
  süre bitene dek açık kalır. Sayfa kiti kişiye kendi "vazgeç / yeniden dene" seçeneğini gösterir; RP bunu bilir.
- **K4.** Yalnız QR ile açılan sunumda (dalsız yol yok) [[ADR-0067]] aynen kalır.

**Değişecek kod:** `@tamga-network/verifier` (dal kümesi "dalsız yol var" bilgisini alır; ret ve deneme sınırı bu
durumda sunumu tamamlamaz), referans doğrulayıcı (DC API kökeniyle açılan sunumda bu bilgiyi verir), sayfa kiti (yeniden dene
seçeneği), testler; [[SPEC-PROTO-0002]] §7.4 ve [[SPEC-API-0001]] notları. Değişecek kural: [[ADR-0067]] RQ2 ve RQ4'ün "tek
çekimliyse sunum REJECTED" kısmı ("…ve sunumun dalsız yolu yoksa" eklenir); "Kalan risk" bölümüne not.

# Gerekçe / alternatifler

| Seçenek | Durum | Neden |
|---|---|---|
| A — Bugünkü gibi; "Kalan risk"e not | ret | Kodda değişiklik yok ama ekranı gören herkes her denemeyi bozabilir; yarış bile gerekmez |
| **B — Dalsız yol varken QR dalı sunumu kapatamaz** | **kabul** | Küçük değişiklik, standart içinde; gerçek kişinin tarayıcı yolu korunur. Bedeli K3 |
| B' — QR reddi yalnız sayfa tarayıcı yolunu başlattıktan sonra yok sayılır | ret | Saldırgan kişi düğmeye basmadan önce reddedebilir; açık kalır |
| C — Ret için oturum kanıtı (imzalı ret ya da ek bir sır) | ret | Standart dışı; [[ADR-0067]] imzalı reddi aynı gerekçeyle (OpenID4VP dışı, ARF gizlilik ilkesi) reddetmişti |

# Değişmezler

| Kod | Kural |
|---|---|
| BD1 | Dalsız bir yanıt yolu (DC API, Ek C) da olan sunumda bir QR dalının reddi ya da deneme sınırı yalnız o dalı kapatır; sunumu REJECTED yapmaz. |
| BD2 | Dalsız yolun kendi reddi sunumu REJECTED yapar. |

# Durum

**Accepted — 2026-12-04.** DECISIONS: D-PROTO-7. BD1–BD2 bağlayıcıdır. Bir güvenlik incelemesinin (2026-12) bulgusu üzerine
yazıldı; seçenek B kabul edildi. [[ADR-0067]] RQ2 ve RQ4'ün "tek çekimliyse sunum REJECTED" kısmı bu kararla daraldı: yalnız
sunumun dalsız yolu yoksa.

Uygulama sırası: doğrulayıcı paketi ve referans doğrulayıcı, sonra sayfa kiti.
