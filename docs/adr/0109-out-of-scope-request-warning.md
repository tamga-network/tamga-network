---
document_id: ADR-0109
title: "Kayıtlı kapsam dışı alan isteğinde cüzdan uyarır, karar kişinindir"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-26
last_updated: 2026-12-26
summary: >
  Education Rulebook §4.5 "doğrulayıcı kayıtlı kapsamının dışında alan isterse istek reddedilir" diyordu; cüzdan çekirdeği ise böyle
  bir isteği reddetmez, kişiyi uyarır ve kararı ona bırakır. Karar: kural cüzdanın davranışına uyar. (K1) Kapsam dışı alan isteğinde
  cüzdan kişiyi açıkça uyarır, varsayılan seçim paylaşmamaktır, son karar kişinindir; doğrulayıcının doğrulama hattı kayıtlı kapsamı
  aşan alanı taşıyan sunumu yine reddeder (E3) ve cüzdanın uyarısı bunu da söyler; (K2) Tamga'nın işlettiği doğrulayıcı uçları
  kapsamı aşan isteği oluşturmaz, bu kural aynen kalır; (K3) doğrulayıcının kimliği ya da kaydı doğrulanamıyorsa hangi hâlde ret,
  hangi hâlde uyarı olduğu tek yerde sayılır; (K4) etkilenen metinler eski ve yeni hâlleriyle listelenir. Kurallar OA1–OA4.
domain: Wallet
related: ["[[ADR-0026]]", "[[ADR-0046]]", "[[ADR-0056]]", "[[ADR-0068]]", "[[ADR-0100]]", "[[ADR-0103]]", "[[ADR-0104]]", "[[ADR-0017]]", "[[FW-RB-0001]]", "[[FW-RB-0002]]", "[[FW-RB-0003]]", "[[FW-TF-0001]]", "[[FW-RISK-0001]]", "[[FW-REF-0001]]", "[[SPEC-WALLET-0001]]", "[[SPEC-PROTO-0002]]", "[[SPEC-API-0001]]", "[[GUIDE-0002]]", "[[GUIDE-0005]]", "[[GUIDE-0008]]", "[[GUIDE-0010]]", "[[GUIDE-0012]]"]
---

# Kısaca

Bir doğrulayıcı, güven listesindeki kaydının izin verdiğinden fazla alan isterse ne olur? Bir kural kitabı "istek reddedilir"
diyordu; cüzdan ise reddetmiyor, kişiyi açıkça uyarıyor ve kararı ona bırakıyor. Bu karar kuralı cüzdanın davranışına göre yazar:
cüzdan uyarır, varsayılan seçim paylaşmamaktır, karar kişinindir. Doğrulayıcı tarafındaki kural değişmez: doğrulama hattı kayıtlı
kapsamı aşan alanı taşıyan sunumu reddeder; cüzdanın uyarısı kişiye bunu da söyler. Reddin cüzdanda hangi hâllerde sürdüğü tek tek
sayılır.

# Bağlam

**Kural ile kod arasındaki fark.** [[FW-RB-0002]] (Education Rulebook) §4.5 şöyle diyordu: "`grade`, `thesis_title` ya da
`birth_date` isteyen doğrulayıcıya karşı cüzdan aşırı talep uyarısı gösterir; bu alanlar kapsamda yoksa istek reddedilir." Kod dört
yerde şöyle davranır:

| Yer | Bugünkü davranış |
|---|---|
| Cüzdan çekirdeği (`packages/wallet-core/src/oid4vp.ts`, `checkRp`) | Kapsam dışı alanları `overAsk` listesinde döndürür; bu liste engelleyici durumlar arasında değildir. `overAsk` yalnız güven listesindeki kaydın kapsamından hesaplanır. Kayıt sertifikasının izin verdiği alanlar ayrı gelir (`checkRegistrationCerts` sonucunun `allowedClaims` alanı); iki listeyi birleştirmek cüzdan uygulamasının işidir. Kayıt etkinse ve kayıt sertifikası denetimi geçtiyse onay belgesi üretilir; sunum yapılabilir. |
| Cüzdan uygulaması (onay ekranı) | İki kaynağı birleştirir (daha kısıtlayıcı olan geçerlidir: sertifikada olmayan alan da kapsam dışıdır). Kapsam dışı alanları ayrı bir uyarı bloğunda gösterir; isteği "riskli" sayar: birincil düğme "Paylaşma"dır, "Paylaş" ikincildir ve gecikmeli açılır. Karar kişinindir. |
| Barındırılan doğrulayıcı (`apps/verify`, `createPresentation` → `policyScopeViolations`) | Politika, sunumu açan doğrulayıcının etkin kaydının kapsamını aşıyorsa istek hiç oluşturulmaz: `400 policy_exceeds_scope` (`SPEC-API-0001/AP6`). Kayıt yoksa ya da etkin değilse de aynı sonuç döner. Belge verme servisinin kimlik sunumu isteği aynı denetimi yapar. |
| Kanonik doğrulama hattı (`packages/verifier`, E3 adımı) | Sunumda açıklanan alanlardan biri doğrulayıcının güven listesindeki kaydının kapsamında değilse sonuç RET'tir (`failed_step: E3`, "scope exceeded"). Kayıt verilmemişse, doğrulayıcı kayıtsızsa ya da kaydı etkin değilse sonuç yine RET'tir. Çağıran E3'ü yalnız açık bir değerle atlayabilir; atlanan adım sonuçta görünür ([[ADR-0056]] K4). E3 kayıt sertifikasına bakmaz, yalnız güven listesi kaydına bakar. |

Yani "istek reddedilir" hükmü cüzdanda uygulanmıyor; Tamga'nın işlettiği doğrulayıcı uçlarında istek cüzdana varmadan duruyor; kendi
yazılımını çalıştıran bir doğrulayıcı kapsamını aşan bir istek gönderebilir. Onu cüzdan durdurmaz. Kişi uyarıya rağmen paylaşırsa
kanonik doğrulama hattı sunumu E3'te reddeder; doğrulayıcının yükümlülüğü de sürer (RB-RP-01: kapsamını aşan alan istemez).

**Aynı hükmün geçtiği yerler.** Kural kitapları, şartnameler, kılavuzlar, kararlar ve mimari özeti tarandı. "Kapsam aşılırsa cüzdan
reddeder" hükmü üç belgede vardı:

| # | Belge ve yer | Metin |
|---|---|---|
| 1 | [[FW-RB-0002]] §4.5, üçüncü madde (Türkçe, İngilizce, Azerbaycanca) | "… bu alanlar kapsamda yoksa istek reddedilir." |
| 2 | [[GUIDE-0002]] "Nasıl çalışır", 1. adım (Türkçe, İngilizce, Azerbaycanca) | "İsteğiniz bu kapsamı aşarsa cüzdan reddeder." |
| 3 | Bağımsız inceleme için mimari özeti (`docs/audit/architecture.md`, İngilizce), "Relying parties" paragrafı | "the wallet accepts a request only if … whose registration certificate covers every requested claim; over-asking makes the request invalid." |

Öteki belgeler aynı durumu uyarı olarak yazar: [[SPEC-PROTO-0002]] §6.1 ("kullanıcı yine de onaylayabilir") ve §6.2,
[[SPEC-WALLET-0001]] §5.2 ve WL8, [[FW-RB-0001]] RB-WP-04 ve RB-H-02, [[ADR-0026]] K5 (fazla istek, onay ekranında uyarı),
[[FW-RB-0003]] §4.5 ("cüzdan kapsam dışı talebi uyarır") ve [[GUIDE-0008]]. [[SPEC-API-0001]] §4.4 ve AP6 barındırılan
doğrulayıcının reddini, E3 doğrulama hattının reddini anlatır; iki hüküm de doğrudur ve aynen kalır (K1, K2).

Cüzdan yazma kılavuzu ([[GUIDE-0005]]) kapsam aşımını uyarı olarak anlatır, ama üç yerde kodla uyuşmuyordu: §7'deki kod örneği
kayıt sertifikası denetiminin sonucunu (`checkRegistrationCerts`) `checkRp`'ye, `checkRp`'nin onay belgesini (`approval`) de
`respond`'a vermiyordu (bu hâliyle onay belgesi üretilmez ve sunum yapılamaz); §8 "kayıtlı değilse ya da kaydı etkin değilse bu
açıkça yazılır" diyordu, oysa etkin olmayan kayıt ret nedenidir ve onay ekranı açılmaz.

Tarama sırasında K3'ün konusuna giren altı yer daha görüldü; bunlar kapsam aşımını değil, kayıtsız doğrulayıcıyı anlatır ve
bugünkü davranışla tam örtüşmüyordu ([[ADR-0056]] K10 ve [[ADR-0100]] öncesi tasarım):

| # | Belge ve yer | Metin | Bugünkü davranış |
|---|---|---|---|
| 4 | [[SPEC-WALLET-0001]] §5.2 tablo, "Kayıtsız doğrulayıcı" satırı | "Akışı kesen ayrı ekran … → Devam / İptal" | Kayıt sertifikası taşımayan istek kişiye sorulmadan reddedilir; "Devam" yalnız geçerli kayıt sertifikası varsa sunulur |
| 5 | [[GUIDE-0008]] "Ne zaman okunur", ilk madde | "Kayıtsız bir doğrulayıcının istediği her alan, kişiye ayrı bir uyarıyla … gösterilir" | Aynı |
| 6 | [[GUIDE-0012]] cüzdan tablosu, "kayıtlı kapsamın dışında" satırı | Neden: "Doğrulayıcı kayıtlı değil ya da kapsamı dışında alan istiyor" | Aynı |
| 7 | [[FW-RISK-0001]] TR51, önlem sütunu | "askıdaki ya da kayıtsız doğrulayıcıya sunum yok" | Askıdaki doğrulayıcıya sunum yoktur; güven listesinde kaydı olmayan ama geçerli kayıt sertifikası taşıyan doğrulayıcıda (uzaktan sunum) kişi kırmızı uyarıyla karar verir |
| 8 | [[SPEC-PROTO-0002]] §2.3 çizimi | "Bulunamadı → 'kayıtsız verifier' uyarısı" | Kayıt sertifikası geçerliyse kırmızı uyarı; yoksa ret |
| 9 | [[SPEC-PROTO-0002]] §6.1 tablo | Üç durum; "listede kaydı yok, geçerli kayıt sertifikası var" durumu yazılı değil | Kırmızı uyarı ([[ADR-0100]] UR3) |

**Avrupa Birliği çerçevesi.** Avrupa Birliği'nin dijital kimlik cüzdanı çerçevesinde doğrulayıcı hangi alanları isteyeceğini kayıt
sırasında bildirir; ARF'nin RPRC_21 gereksinimi cüzdanın, istenen alanları kayıt sertifikasındaki listeyle karşılaştırmasını ister.
Bu karar o karşılaştırmanın sonucunda cüzdanın ne yapacağını yazar.

**Proje yönetiminin yönü (2026-12-26).** Kural cüzdanın davranışına uysun: cüzdan uyarır; paylaşıp paylaşmamak kişinin kararıdır.
Doğrulayıcı tarafındaki kural değişmez.

# Karar

**K1 — Kapsam dışı alan isteğinde cüzdan uyarır; karar kişinindir.** Kimliği doğrulanmış, kaydı etkin bir doğrulayıcı, güven
listesindeki kaydının ya da kayıt sertifikasının izin verdiğinden fazla alan isterse cüzdan isteği reddetmez. Onay ekranı kapsam
dışı alanları ayrı bir görsel blokta, tek tek ve açıkça gösterir (WL8, RB-WP-04). Varsayılan seçim paylaşmamaktır: birincil düğme
"Paylaşma"dır, paylaşma düğmesi ikincildir ve gecikmeli açılır. Son karar kişinindir. Kişi onaylarsa cüzdan yalnız onaylanan
alanları gönderir.

Kayıtta hiç bulunmayan bir belge türünün istenmesi de aynı kurala girer; bütün alanlar kapsam dışı sayılır. İki kaynak ayrı ayrı
böyledir: güven listesindeki kayıtta o tür için bir kullanım yoksa istenen her alan kapsam dışıdır; kayıt sertifikası o türü
kapsamıyorsa sertifikanın izin verdiği alan listesi boştur ve istenen her alan kapsam dışıdır. İkisi de ret nedeni değildir.
(Belge alırken durum farklıdır: belge verenin kayıt sertifikası istenen türü kapsamıyorsa cüzdan belgeyi istemez; o kural bu
kararın konusu değildir.)

Cüzdanın uyarısı doğrulayıcı tarafındaki kuralı değiştirmez. Kanonik doğrulama hattı, doğrulayıcının güven listesindeki kaydının
kapsamını aşan açıklanmış bir alan taşıyan sunumu E3 adımında reddeder ([[SPEC-API-0001]] E3); kişi uyarıya rağmen paylaşsa da
doğrulama sonucu RET olur. Bu yüzden cüzdanın uyarısı kişiye şu bilgiyi de verir: "Bu alanlar doğrulayıcının kaydında yok;
doğrulama sonucu reddedilebilir." "Reddedilebilir" denir, çünkü E3 yalnız güven listesi kaydına bakar (yalnız kayıt sertifikasını
aşan, liste kaydının kapsamında kalan alan E3'ten geçer) ve kendi yazılımını çalıştıran bir doğrulayıcının hangi denetimi yaptığını
cüzdan bilemez.

**K2 — Tamga'nın işlettiği doğrulayıcı uçları kapsamı aşan isteği oluşturmaz; bu kural aynen kalır.** Barındırılan doğrulayıcıda
politika, sunumu açan doğrulayıcının etkin kaydının kapsamını aşıyorsa `POST /presentations` `400 policy_exceeds_scope` döner ve
istek nesnesi üretilmez (`SPEC-API-0001/AP6`, [[ADR-0017]] K2). Belge verme servisinin kimlik sunumu isteği aynı denetimden geçer.
Doğrulayıcının kapsamını aşan alan istememe yükümlülüğü de aynen kalır (RB-RP-01); K1 bu yükümlülüğü gevşetmez, yalnız cüzdanın
ihlal karşısındaki davranışını yazar. Kapsamını aşan istek gönderen doğrulayıcı hakkında şikâyet ve sonradan denetim yolu açıktır
([[FW-TF-0001]]).

**K3 — Doğrulayıcının kimliği ya da kaydı doğrulanamıyorsa: ret ve uyarı ayrılır.** K1 yalnız kimliği doğrulanmış, kaydı etkin
doğrulayıcının kapsam aşımı içindir. Öteki hâllerde bugünkü davranış aşağıdadır ve bu karar onu değiştirmez, yalnız tek yerde
sayar. İlk yedi satır cüzdan çekirdeğinin onay kapısıdır (uzaktan sunum ve tarayıcı yolu); son satır doğrulayıcı tarafıdır.

| Hâl | Davranış | Dayanak |
|---|---|---|
| İstek kayıtlı bir doğrulayıcının kimliğini kullanıyor ama kayıttaki erişim sertifikasıyla imzalanmamış (taklit) | **Ret**; kişiye sorulmaz, kayıtlı ad gösterilmez | [[ADR-0056]] K8 |
| Doğrulayıcının güven listesinde kaydı var ama etkin değil (askıda, iptal edilmiş, emekli) | **Ret**; kişiye sorulmaz | [[ADR-0056]] K8 |
| Aracılı istekte aracı ya da asıl doğrulayıcı kayıtsız, ilişki iki kayıtta karşılıklı yazılı değil ya da ikisinden biri etkin değil | **Ret**; asıl doğrulayıcının adı gösterilmez | [[ADR-0017]] K7, [[ADR-0104]] |
| İstek kayıt sertifikası taşımıyor; sertifika geçersiz, iptal edilmiş, isteği imzalayan erişim sertifikasına bağlanamıyor ya da bu isteğe ait değil | **Ret**; kişiye sorulmaz | [[ADR-0056]] K10, [[ADR-0100]] UR1, [[ADR-0068]] K5 |
| Doğrulayıcının güven listesinde kaydı yok, ama istek geçerli ve imzalayana bağlı bir kayıt sertifikası taşıyor (uzaktan sunum) | **Uyarı** (kırmızı); varsayılan seçim paylaşmamaktır, karar kişinindir | [[ADR-0100]] UR3 |
| Kayıt sertifikasının iptal durumu denetlenemedi (liste alınamadı ya da doğrulanamadı) | **Uyarı**; varsayılan seçim paylaşmamaktır, karar kişinindir | [[ADR-0068]] K5 |
| Kimliği doğrulanmış, kaydı etkin doğrulayıcı kapsam dışı alan istiyor | **Uyarı** (K1) | bu karar |
| Doğrulayıcı tarafı — kanonik doğrulama hattı, E3: sunum güven listesindeki kaydın kapsamını aşan açıklanmış alan taşıyor; ya da doğrulayıcının kaydı verilmemiş, yok ya da etkin değil | **Ret** (doğrulama sonucu; cüzdanın davranışı değildir). Cüzdan uyarıyla paylaşsa da sonuç değişmez. E3 yalnız açık bir değerle atlanır | [[SPEC-API-0001]] E3, [[ADR-0056]] K4 |

Cüzdandaki ret hâllerinde onay belgesi üretilmez; onay belgesi olmadan sunum yapılamaz ([[ADR-0056]] K8). Beşinci satırdaki
doğrulayıcının listede kaydı olmadığı için, kişi uyarıyla paylaşsa da kanonik doğrulama hattı sunumu E3'te reddeder ("kayıtsız
doğrulayıcı"); bu, bugünkü davranışın tespitidir, yeni bir kural değildir.

Yakın alan bu kapının dışındadır. Okuyuculu yakın alanda [[ADR-0103]] geçerlidir: okuyucunun doğrulayıcı kaydı imzalı listede
bulunamazsa ya da etkin değilse cüzdan veri göndermez; beşinci satırdaki uyarılı yol yakın alanda yoktur. Cüzdandan cüzdana yakın
alan bu kapıdan geçmez ve kayıt sertifikası aramaz ([[ADR-0056]] MR5, [[ADR-0100]] UR1).

**K4 — Etkilenen metinler.** Aşağıdaki metinler değişir (üç dilde; İngilizce kural kitabı ARF sitesindedir):

| # | Yer | Eski | Yeni |
|---|---|---|---|
| 1 | [[FW-RB-0002]] §4.5, üçüncü madde | "… isteyen doğrulayıcıya karşı cüzdan **aşırı talep uyarısı** gösterir; bu alanlar kapsamda yoksa istek reddedilir." | "… isteyen doğrulayıcının kaydında bu alanlar yoksa cüzdan isteği reddetmez, **aşırı talep uyarısı** gösterir; varsayılan seçim paylaşmamaktır, son karar kişinindir (RB-WP-04, [[ADR-0109]]). Doğrulayıcının doğrulama hattı kapsam dışı alanı taşıyan sunumu E3 adımında reddeder ([[SPEC-API-0001]]); barındırılan doğrulayıcı kapsamını aşan isteği oluşturmaz (AP6)." |
| 2 | [[GUIDE-0002]] 1. adım | "İsteğiniz bu kapsamı aşarsa cüzdan reddeder." | "İsteğiniz bu kapsamı aşarsa cüzdan kişiyi açıkça uyarır ve varsayılan seçim paylaşmamaktır; kişi paylaşsa da doğrulama E3 adımında reddedilir ([[ADR-0109]]). İsteğinizi kaydınızın kapsamında tutun." |
| 3 | [[FW-RB-0001]] RB-WP-04 | "Onay ekranı istenen alanları **tek tek** gösterir; doğrulayıcının kapsamını aşan ya da aşırı taleplerde ayrı bir görsel blok ve gecikmeli düğme **MUST**." | Aynı cümle + "Kapsam aşımında istek reddedilmez; varsayılan seçim paylaşmamaktır, son karar kişinindir ([[ADR-0109]])." |
| 4 | [[SPEC-WALLET-0001]] §5.2 tablo, ikinci satır | "… Onay düğmesi **3 saniye gecikmeli** etkinleşir." | Aynı + "Birincil düğme 'Paylaşma'dır; istek reddedilmez, karar kişinindir." |
| 5 | [[SPEC-WALLET-0001]] §5.2 tablo, "Kayıtsız doğrulayıcı" satırı | "Akışı kesen ayrı ekran … → Devam / İptal" | İki satır: "Kayıt sertifikası yok ya da geçersiz → kişiye sorulmadan ret" ve "Listede kaydı yok, geçerli kayıt sertifikası var (uzaktan) → kırmızı uyarı, varsayılan 'Paylaşma'; yakın alanda ret ([[ADR-0103]])" |
| 6 | [[SPEC-PROTO-0002]] §6.1 tablo, ikinci satır | "… kullanıcı yine de onaylayabilir" | Aynı + "varsayılan seçim paylaşmamaktır" |
| 7 | [[GUIDE-0008]] "Ne zaman okunur", ilk madde | "Kayıtsız bir doğrulayıcının istediği her alan, kişiye ayrı bir uyarıyla 'kayıtlı kapsamın dışında' diye gösterilir …" | "Uzaktan sunumda kayıt sertifikası taşımayan istek kişiye sorulmadan reddedilir. Güven listesinde kaydı olmayan ama geçerli kayıt sertifikası taşıyan doğrulayıcının isteği kırmızı uyarıyla, her alanı 'kayıtlı kapsamın dışında' diye gösterilir; yakın alanda kaydı bulunamayan okuyucu reddedilir ([[ADR-0103]]) …" |
| 8 | [[GUIDE-0012]] "kayıtlı kapsamın dışında" satırı, neden sütunu | "Doğrulayıcı kayıtlı değil ya da kapsamı dışında alan istiyor" | "Doğrulayıcı kapsamı dışında alan istiyor ya da uzaktan sunumda güven listesinde kaydı yok (geçerli kayıt sertifikasıyla); yakın alanda kaydı bulunamayan okuyucu reddedilir ([[ADR-0103]])" |
| 9 | [[FW-RISK-0001]] TR51, önlem sütunu | "… askıdaki ya da kayıtsız doğrulayıcıya sunum yok." | "… askıdaki doğrulayıcıya ve uzaktan sunumda kayıt sertifikası taşımayan isteğe sunum yok; listede kaydı olmayan ama geçerli kayıt sertifikası taşıyan doğrulayıcıda kırmızı uyarı; yakın alanda kaydı bulunamayan okuyucu reddedilir ([[ADR-0103]])." |
| 10 | Mimari özeti (`docs/audit/architecture.md`), "Relying parties" | "… whose registration certificate covers every requested claim (ADR-0026); over-asking makes the request invalid." | "… the request carries a valid registration certificate; attributes outside the registered scope are shown with a warning, the default choice is not to share and the person decides; the verification pipeline still rejects a presentation that discloses out-of-scope attributes at step E3 (ADR-0109)." |
| 11 | [[SPEC-API-0001]] §3 adım tablosu, E3 satırı | (metin aynen kalır) | Aynı + "Cüzdan kapsam dışı alanı uyarıyla paylaşsa da E3 reddeder ([[ADR-0109]] K1)." |
| 12 | [[SPEC-PROTO-0002]] §6.1 tablo | Üç durum | Dördüncü durum: "Listede kaydı yok, geçerli kayıt sertifikası var → kırmızı uyarı ([[ADR-0100]] UR3)" |
| 13 | [[SPEC-PROTO-0002]] §2.3 çizimi | "Bulunamadı → 'kayıtsız verifier' uyarısı" | "Bulunamadı → kayıt sertifikası geçerliyse kırmızı uyarı; yoksa RET" |
| 14 | [[GUIDE-0005]] §7 kod örneği | `checkRp(rpRecord, request, match, Date.now(), onBehalf)`; `respond({ request, keys, … })` | Kayıt sertifikası denetimi (`checkRegistrationCerts`) eklenir, sonucu `checkRp`'ye verilir; `rp.approval` `respond`'a verilir; onay yoksa istek reddedilir |
| 15 | [[GUIDE-0005]] §8, 1. madde | "kayıtlı değilse ya da kaydı etkin değilse bu açıkça yazılır" | "kaydı etkin değilse istek reddedilir, onay ekranı açılmaz; listede kaydı yoksa (geçerli kayıt sertifikasıyla) kırmızı uyarı" |
| 16 | [[GUIDE-0005]] §8, 4. madde ve §12 WL8 satırı | "… ayrı bir görsel blokta uyarıyla gösterilir ve onay düğmesi gecikmeli açılır (WL8)." | Aynı + "varsayılan seçim paylaşmamaktır" |
| 17 | [[GUIDE-0010]] "Gösterme ve onay ekranı", üçüncü madde | "Kapsam dışı alan ayrı görsel blokta, gecikmeli düğmeyle gösteriliyor (WL8)." | Aynı + "varsayılan seçim 'Paylaşma'" |
| 18 | [[FW-REF-0001]] kural eşleme tablosu, RB-WP-04 satırı | "[[SPEC-WALLET-0001]]/WL8, [[SPEC-PROTO-0002]]" | Aynı + "[[ADR-0109]]" |
| 19 | [[SPEC-WALLET-0001]] WL8 (§5.2 altındaki cümle ve kural tablosu) | "Aşırı talep uyarısı ayrı görsel blok + gecikmeli düğme gerektirir." | Aynı + "Varsayılan seçim paylaşmamaktır." |

1, 2 ve 10 bu kararın asıl konusudur. 3, 4, 6, 16, 17, 18 ve 19 varsayılan seçimi kurala yazar. 11 doğrulayıcı tarafındaki kuralın
sürdüğünü not eder. 5, 7, 8, 9, 12, 13, 14 ve 15 kapsam aşımıyla ilgili değildir; K3'ün saydığı bugünkü davranışa göre düzeltilir.

# Gerekçe / alternatifler

| Seçenek | Sonuç | Neden |
|---|---|---|
| Kapsam dışı her isteği cüzdanda reddetmek (kuralı olduğu gibi bırakıp kodu değiştirmek) | ret | Cüzdan kişinin aracıdır, bekçisi değil ([[SPEC-PROTO-0002]] §6.2). Kapsam aşımının sonucunu zaten doğrulayıcı tarafı belirler: kanonik doğrulama hattı kayıtlı kapsamı aşan alanı taşıyan sunumu E3'te reddeder; cüzdanın görevi bunu kişiye açıkça söylemek ve varsayılan seçimi paylaşmamak yapmaktır, kararı onun yerine vermek değil. Cüzdan iki kaynağa bakar (güven listesi kaydı ve kayıt sertifikası); ikisi aynı anda güncellenmeyebilir, cüzdanın reddi bu arada geçerli bir isteği de keserdi. Kayıtsız ama geçerli kayıt sertifikalı doğrulayıcıya uyarıyla izin verilirken (UR3) kayıtlı doğrulayıcının fazla alanını cüzdanda reddetmek tutarsız olurdu. |
| Yalnız hassas alanlarda reddetmek (örneğin kimlik numarası, sağlık verisi), ötekilerde uyarmak | ret | "Hassas alan" için tür başına kapalı bir liste gerekir; listeyi kim tutar ve her yeni türde nasıl güncellenir sorusu yeni bir yönetişim işi açar. Belge veren, türünün yalnız belirli doğrulayıcılara gösterilmesini isterse bunu gömülü açıklama politikasıyla zaten yazabilir ([[ADR-0046]]); orada da sonuç uyarıdır (EP3). İleride ayrı bir kararla yeniden ele alınabilir. |
| Doğrulayıcı tarafındaki reddi de kaldırmak (E3 kapsam aşımını kabul etsin) | ret | Doğrulama hattı kayıtlı kapsamı aşan alanı taşıyan sunumu kabul etmez ve çağırana hiçbir değer döndürmez; bu, doğrulayıcının kapsamını aşan alan istememe yükümlülüğünün (RB-RP-01, AP6) doğrulama tarafındaki karşılığıdır. Cüzdandaki uyarı kişinin kararını korur, doğrulayıcının yükümlülüğünü kaldırmaz. |
| Hiçbir şey yapmamak (kural "reddedilir" der, cüzdan uyarır) | ret | Kural ile davranış çelişir; doğrulayıcı kılavuzu yanlış beklenti verir; uyum denetimi neyi sınayacağını bilemez. |
| **Kuralı cüzdanın davranışına uydurmak: uyarı, varsayılan seçim paylaşmamak, karar kişinin; doğrulayıcı tarafındaki ret (E3) ve Tamga'nın işlettiği uçların denetimi (AP6) aynen kalır** | **kabul** | Bugünkü davranışı yazar; kişi kararını korur; gömülü açıklama politikasıyla aynı desendir ([[ADR-0046]] EP3); doğrulayıcının yükümlülüğü (RB-RP-01) gevşemez. |

# Değişmezler

| Kod | Kural |
|---|---|
| OA1 | Kimliği doğrulanmış, kaydı etkin bir doğrulayıcının kayıtlı kapsamı dışında alan istemesi cüzdanda ret nedeni değildir; cüzdan kapsam dışı alanları ayrı bir uyarıyla gösterir. |
| OA2 | Kapsam dışı alan isteğinde varsayılan seçim paylaşmamaktır; son karar kişinindir. |
| OA3 | Tamga'nın işlettiği doğrulayıcı uçları (barındırılan doğrulayıcı ve belge verme servisinin kimlik sunumu isteği) kayıtlı kapsamı aşan isteği oluşturmaz. |
| OA4 | Uzaktan sunumda ve tarayıcı yolunda taklit, etkin olmayan kayıt, doğrulanmamış aracı ilişkisi ve geçerli kayıt sertifikası bulunmaması ret nedenidir; kişiye sorulmaz. Cüzdandan cüzdana yakın alan bu kuralın dışındadır; okuyuculu yakın alanda ADR-0103 geçerlidir. |

# Uygulama sırası

1. [[FW-RB-0002]] §4.5, [[GUIDE-0002]] 1. adım ve mimari özeti yeni ifadeyle yazılır (K4 satır 1, 2, 10); tarihli taslak notları
   kalkar.
2. [[FW-RB-0001]] RB-WP-04, [[SPEC-WALLET-0001]] §5.2 ve WL8, [[SPEC-PROTO-0002]] §6.1, [[GUIDE-0005]], [[GUIDE-0010]] ve
   [[FW-REF-0001]] varsayılan seçimi alır (K4 satır 3, 4, 6, 16, 17, 18, 19); [[SPEC-API-0001]] E3 satırına not (satır 11).
3. [[SPEC-WALLET-0001]] §5.2 "Kayıtsız doğrulayıcı" satırı, [[SPEC-PROTO-0002]] §2.3 ve §6.1, [[GUIDE-0008]], [[GUIDE-0012]],
   [[FW-RISK-0001]] TR51 ve [[GUIDE-0005]] §7–§8 K3'e göre düzeltilir (K4 satır 5, 7, 8, 9, 12, 13, 14, 15).
4. İngilizce ve Azerbaycanca çeviriler; ARF sitesinin İngilizce sayfaları ve yayın arşivi.
5. Kural dizini yeniden üretilir; karar kütüğü ve değişiklik günlüğü güncellenir.
6. Kod: cüzdan çekirdeğinde, doğrulama hattında ve barındırılan doğrulayıcıda davranış değişikliği gerekmez.
7. Cüzdan uygulaması: kapsam dışı alan uyarısının metnine "doğrulama sonucu reddedilebilir" bilgisi eklenir (K1). Uyum testlerine
   "kapsam aşımında varsayılan seçim paylaşmamaktır" maddesi eklenir (cüzdan kontrol listesine K4 satır 17 ile eklendi).

# Durum

**Accepted — 2026-12-26.** DECISIONS: D-WALLET-5. Proje yönetimi kararı, bağımsız okumanın bulduğu hataların önce düzeltilmesi
koşuluyla kabul etti; düzeltmeler bu metne işlendi (doğrulama hattının E3 reddi K1'e yazıldı, yakın alan istisnası OA4'e ve K4'e
eklendi, etkilenen metin listesi tamamlandı).

**Kaynak notu — 2026-12-26.** Kabulden sonra AB metni birincil kaynaktan doğrulandı; karar değişmedi. ARF 3.0.0 Ek 2, RPRC_21:
cüzdan istenen alanları kayıt sertifikasındaki listeyle karşılaştırır, fazlası varsa kişiyi uyarır; kişinin hepsini, yalnız kayıtlı
alanları paylaşabilmesi ya da isteğin reddedilmesi arasındaki seçimi cüzdan sağlayıcısı kendi risk analizine göre yapar. Uyarıdan
sonraki onay açık olmalıdır (RPA_07b). Aynı kural CIR 2026/1731'de de vardır (WRP-OVERASKING-02 ve -03). K1 bu seçeneklerden
ilkidir. Kayıt sertifikası hiç yoksa ARF uyarıyı zorunlu tutar ve devam edilip edilemeyeceğini yine cüzdan sağlayıcısına bırakır
(RPRC_17); bu ağda o durum rettir (OA4), yani kural AB'nin izin verdiği aralığın sıkı ucundadır.
