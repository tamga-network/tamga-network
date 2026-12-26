---
document_id: GUIDE-0005
title: "Cüzdan geliştirmek"
status: Active
version: 1.0.0
created: 2026-09-27
last_updated: 2026-12-26
summary: >
  Tamga belgelerini alan, saklayan ve gösteren bir cüzdan geliştirmek: cüzdan sağlayıcısı olarak kayıt, cihaz anahtarları,
  cihaz kanıtı (App Attest, Android anahtar kanıtı), Wallet Unit Attestation (WUA), OpenID4VCI ile belge alma, OpenID4VP ile
  selective disclosure, onay ekranı, işlem günlüğü ve dışa aktarma, cihaz değiştirme, yayın öncesi kontrol ve uyulması gereken kurallar. Ağın ilk cüzdanı Tamga Wallet (bir şirketin ayrı ürünü; ayrı depo, Expo) bu paketi kullanır.
---

# Tamga uyumlu cüzdan geliştirmek

Bu rehber, Tamga belgelerini alan, saklayan ve gösteren bir cüzdan yapmak isteyen geliştiriciler içindir.

**Ne zaman okunur:** kendi cüzdan uygulamanızı Tamga'ya bağlamak istediğinizde. Önce [Belge verme](/concepts/issuance) ve
[Belge gösterme](/concepts/presentation) kavramlarına göz atın; kuralların tamamı [[SPEC-WALLET-0001]]'dedir.

## Nasıl çalışır?

Tamga açık bir ekosistemdir: Tamga Wallet tek cüzdan değildir. Kurallara uyan her cüzdan, [[t:trust-list|güven listesine]]
**[[t:wallet-provider|cüzdan sağlayıcısı]]** olarak kaydolup Tamga [[t:credential|belgelerini]] alabilir. Bir cüzdanın işi dört adımdır:

1. **Kendini tanıtmak:** cüzdan sağlayıcısından kısa ömürlü bir [[t:WUA]] alır.
2. **Belge almak:** kurumun teklifini açar, belgeyi [[t:OpenID4VCI]] ile alır; her kopya cihazda üretilmiş ayrı bir anahtara bağlıdır.
3. **Belge göstermek:** [[t:verifier|doğrulayıcının]] isteğini denetler, kişiye istenen alanları tek tek gösterir, onayla yalnızca onları gönderir.
4. **Güveni okumak:** [[t:issuer|belge verenleri]] ve doğrulayıcıları imzalı güven listelerinden tanır.

`@tamga-network/wallet-core` bu akışların çekirdeğidir. Saf TypeScript'tir; Node'da ve React Native'de (Hermes) çalışır,
Node API'si kullanmaz.

```sh
npm install @tamga-network/wallet-core @tamga-network/trust
```

## 1. Proje kurulumu

Çekirdek saf TypeScript olduğu için her ortamda aynıdır; platforma bağlı üç parçayı siz verirsiniz:

| Parça | Ne | Örnek uygulamada (Tamga Wallet) |
|---|---|---|
| Anahtar arka ucu | Cihazın güvenli bölgesinde P-256 anahtar üretme ve imzalama (`NativeKeyBackend`) | Yerel modül `TamgaKeys` (iOS Secure Enclave, Android StrongBox/TEE) |
| İmza doğrulayıcı | Güven listesi imzalarını doğrulayan fonksiyon (`@tamga-network/trust/core`'a verilir) | Saf TypeScript kriptografi kütüphanesiyle |
| Kalıcı depo | Cüzdan durumunu (`WalletState`) şifreli saklamak | Cihaz anahtarlığında duran bir anahtarla şifreli dosya |

- **React Native / Expo:** yerel modül gerektiği için Expo Go yetmez; geliştirme derlemesi (`expo run:ios`, `expo run:android`)
  kullanın. Expo Go'da çekirdek yazılım anahtarına düşer; bu yalnız denemedir.
- **Sabitlenecek değerler:** cüzdan sağlayıcısının adresi, güven listesinin adresi (`https://trust.tamga.network`) ve kök
  parmak izleri (`TRUST_PINS`, `tamga.network/trust-anchor`'dan). Bunlar uygulamaya gömülür; sunucudan okunmaz.

## 2. Önce kayıt: cüzdan sağlayıcısı olmak

Bir kurum, belge vermeden önce cüzdanın kim olduğunu ve anahtarı nerede tuttuğunu doğrular. Bunun için cüzdan çözümünüz
güven listesinde `lotl › wallet_providers[]` altında kayıtlı olmalıdır:

1. Cüzdan çözümü beyanı: platformlar, anahtar deposu seviyesi (asgari W2: cihazın güvenli bölgesi), PIN/biyometri, yedek modeli.
2. WUA'yı imzaladığınız anahtar listeye eklenir. Kayıt şartları: [Tamga ARF — Ek A §3.2](https://arf.tamga.network/tr/trust-framework).
3. Cüzdan sağlayıcısını siz işletirsiniz; ağ cüzdan sağlayıcısı işletmez ([[ADR-0042]]). Gerçek ağa kaydolmadan önce
   cüzdanınızı sandbox'ta deneyin: kendi sağlayıcınızı sandbox listesine kaydettirin ([[GUIDE-0013]] §2).

## 3. Cihaz anahtarları

Her belge kopyası cihazda üretilen ayrı bir anahtara bağlıdır. Anahtar cihazdan çıkmaz, dışa aktarılmaz, bir tohumdan
türetilmez. Çekirdek anahtarı kendisi tutmaz; siz `KeyProvider` arayüzünü platformunuzun güvenli bölgesiyle uygularsınız:

```ts
import type { KeyProvider } from "@tamga-network/wallet-core";

const keys: KeyProvider = {
  generate: (ref) => secureElement.createP256(ref),        // → PublicJwk
  publicKey: (ref) => secureElement.publicJwk(ref),
  sign: (ref, data) => secureElement.signEs256(ref, data), // ham r||s, 64 bayt
  delete: (ref) => secureElement.remove(ref),
  attestation: () => secureElement.keyAttestation(),       // storage: "secure_enclave" | "strongbox" | "wscd"
};
```

Hazır bir sağlayıcı da vardır: `HardwareKeyProvider` yerel arka uç varsa yeni anahtarları güvenli bölgede üretir, yoksa
verdiğiniz yazılım sağlayıcısına düşer:

```ts
import { HardwareKeyProvider, SoftwareKeyProvider } from "@tamga-network/wallet-core";

const keys = new HardwareKeyProvider(
  TamgaKeys, // NativeKeyBackend ya da null
  new SoftwareKeyProvider(store, { randomBytes, platform: "test" }),
  { platform: "ios 18.0" },
);
```

| Depo | Seviye | Belge alır mı |
|---|---|---|
| iOS Secure Enclave, Android StrongBox | W3 | Evet |
| Android TEE | W2 (asgari) | Evet |
| Yazılım | W1 | Hayır — yalnız test ve demo ([[SPEC-WALLET-0001]] WL3) |

`SoftwareKeyProvider` yalnızca test ve demo içindir; pilotta yazılım anahtarlı cüzdana belge verilmez.

## 4. Cihaz kanıtı: App Attest ve Android anahtar kanıtı

Cüzdan sağlayıcısı, anahtarın gerçekten güvenli bölgede olduğuna cihazın beyanıyla değil, **platformun imzalı kanıtıyla** karar
verir. Kanıt doğrulanmadıkça birim yazılım seviyesinde sayılır.

| Platform | Kanıt | Ne doğrulanır |
|---|---|---|
| Android | Anahtar kanıtı zinciri (key attestation) | Zincir Google donanım köküne bağlı; tek kullanımlık değer; güvenlik seviyesi (TEE / StrongBox); doğrulanmış açılış; uygulama paket adı |
| iOS | Apple App Attest | Kanıt Apple köküne bağlı; uygulama kimliği (Team ID + Bundle ID); istemci verisi birim anahtarının parmak izini taşır |

Birimi ilk kurulumda kaydedin ve kanıtı `deviceEvidence` ile verin:

```ts
// Birim kaydı ve kanıtların alınması KENDİ cüzdan sağlayıcınızın API'sidir; ağ bunu tanımlamaz (ADR-0042). Ağın beklediği:
// kanıt platformun imzalı kanıtı olsun ve sağlayıcınız onu doğrulayıp WIA/KA'ya doğrulanmış depo seviyesini yazsın.
const unit = await myProvider.registerUnit({
  deviceEvidence: os === "android"
    ? { platform: "android", key_attestation: keys.keyEvidence(UNIT_KEY) } // meydan okumayla üretilmiş anahtarın zinciri
    : { platform: "ios", app_attest: await appAttest(clientDataHash) }, // istemci verisi birim anahtarının parmak izini taşır
});
```

Kanıt reddedilirse birim yazılım seviyesinde kaydolur; sağlayıcınız bunu kanıtlarda açıkça belirtir.
Kişiye bu cihazda yüksek güvenlikli belge alınamayacağını söyleyin; sessizce devam etmeyin.

::: info Seviyeye göre cihaz kanıtı
W3 seviyesinde sağlayıcınız birimi etkinleştirirken ve W3 beyan eden her anahtar kanıtından önce platformun cihaz kanıtını
doğrulamak zorundadır; W2'de isteğe bağlıdır (RB-WP-17). Android'de uygulamanın mağazadan geldiğini ayrıca gösteren Play Integrity
kanıtı eklenebilir; bugün Android'de donanım anahtar kanıtı, iOS'ta App Attest doğrulanır.
:::

## 5. Wallet Unit Attestation (WUA)

```ts
import { clientAttestationPop, wuaExpiringSoon, type WuaRecord } from "@tamga-network/wallet-core";

const wia: WuaRecord = await myProvider.requestWia(unit); // kendi sağlayıcınızdan (AB TS3 biçiminde JWT)
const pop = await clientAttestationPop({ keys, wua: wia, aud: credentialIssuer }); // kurumun token isteğine eklenir
```

Kanıt, belge alma sırasında kurumun token isteğine eklenir. Süresi dolmadan yenileyin (`wuaExpiringSoon`).

Kayıtlı bir birim için iki kanıt daha vardır: her belge işlemi için yeni ve kısa ömürlü (24 saatten az) bir cüzdan örneği
kanıtı ([[t:WIA]]) ve belge anahtarlarının güvenli bölgede olduğunu gösteren anahtar kanıtı ([[t:key-attestation|KA]]).
Sağlayıcı ikisi için de iptal listesi yayınlar (`wiaRevokedByList` ile denetlenir); kişi cihazını devrederken birim iptal edilir.

## 6. Belge almak (OpenID4VCI)

Kişi kurumun gösterdiği QR'ı okutur; PIN (`tx_code`) **ayrı bir kanaldan** (SMS, e-posta) gelir:

```ts
import { parseOffer, resolveOffer, redeem, receiveCredentials, fetchTrustSource } from "@tamga-network/wallet-core";

const offer = await resolveOffer(parseOffer(scannedQr), fetchHttp);
const out = await redeem({ offer, txCode: pinFromUser, keys, http: fetchHttp, wua }); // 10 kopya, her biri ayrı anahtar
const { source: trust } = await fetchTrustSource(TRUST_BASE, fetchHttp, { pins: TRUST_PINS });
const { state, credential } = receiveCredentials(walletState, out, { trust }); // yerel doğrulama + güven listesi: kurum listede (C1) ve bu türe yetkili (C2); `trust` zorunlu
```

Kimlik belgesi gibi bazı türlerde aynı belgenin [[t:mdoc]] biçimi de gelir (`copy.mdoc`, [[ADR-0013]]); aynı anahtara bağlıdır.

## 7. Göstermek (OpenID4VP)

```ts
import {
  parseVpUri, fetchRequestObject, verifyRequestObject, matchDcql, fetchRpRecord, fetchRegistrarKeys,
  registrationStatusRefs, fetchRegistrationStatuses, checkRegistrationCerts, checkRp, planCopy, respond,
} from "@tamga-network/wallet-core";

const { requestUri, clientId } = parseVpUri(scannedQr);
const request = verifyRequestObject(await fetchRequestObject(requestUri, fetchHttp), clientId); // imza, x5c, profil
const { matches } = matchDcql(request.dcql, state.credentials);
const match = matches[0];

// Doğrulayıcının kaydı imzalı güven listesinden (sabitlenmiş kök); aracı istekte asıl sitenin kaydı da çözülür
const rpRecord = await fetchRpRecord(TRUST_BASE, request.clientId, fetchHttp, TRUST_PINS);
const onBehalf = request.onBehalfOf ? await fetchRpRecord(TRUST_BASE, request.onBehalfOf, fetchHttp, TRUST_PINS) : undefined;

// Kayıt sertifikası denetimi (ADR-0056 K10, ADR-0100): kayıt kurumu anahtarları imzalı listeden, iptal durumu, isteği imzalayan
// sertifikanın güveni. rootCas: doğrulanmış ulusal listenin `root_cas` sertifikaları (listede kaydı olmayan doğrulayıcı için)
const registrarKeys = await fetchRegistrarKeys(TRUST_BASE, fetchHttp, TRUST_PINS);
const statuses = await fetchRegistrationStatuses(registrationStatusRefs(request, registrarKeys), fetchHttp, registrarKeys);
const signerTrust = {
  registeredFingerprints: rpRecord ? [rpRecord.access_cert_fingerprint_sha256] : [],
  trustAnchors: rootCas,
};
const registration = checkRegistrationCerts(request, registrarKeys, match, undefined, statuses, signerTrust, onBehalf);

// Onay kapısı: kayıt sertifikası denetiminin sonucu checkRp'ye verilir; verilmezse onay belgesi üretilmez
const rp = checkRp(rpRecord, request, match, undefined, onBehalf, registration);
// Taklit, etkin olmayan kayıt, doğrulanmamış aracı ilişkisi, geçerli kayıt sertifikası yok: kişiye sorulmadan ret
if (!rp.approval) throw new Error(rp.registrationReason ?? "request refused");

// Kapsam dışı alanlar iki kaynaktan: güven listesi kaydı (rp.overAsk) ve kayıt sertifikasının izin vermedikleri
const allowed = registration.allowedClaims ?? [];
const overAsk = [...new Set([...rp.overAsk, ...match.requested.filter((c) => !allowed.includes(c))])];

// Ekranda: rp.legalName, amacı, istenen alanlar tek tek; overAsk doluysa ayrı uyarı ve varsayılan "Paylaşma"; onay için PIN/biyometri
const plan = planCopy(match.credential, request.rpKey); // aynı siteye hep aynı kopya; tükendiyse kullanıcıya sor
if (plan.kind !== "exhausted") {
  await respond({ request, approval: rp.approval, keys, http: fetchHttp, matches: [{ match, keyRef: plan.keyRef, combined, disclose: match.requested }] });
}
```

Yanıt şifreli gider (`direct_post.jwt`). `combined`, seçilen kopyanın SD-JWT metnidir.

[[t:intermediary|Aracı]] doğrulayıcı üzerinden gelen istekte (`request.onBehalfOf`) ekranda **asıl sitenin** adını gösterin (`checkRp` bunu verir)
ve kapsamı onun kaydına göre denetleyin; `request.rpKey` kopyayı asıl siteye göre ayırır ([[ADR-0017]]). Örnek akış:
Tamga Wallet `app/src/present.ts`.

## 8. Onay ekranı

Kişi neye onay verdiğini ekranda görmelidir. Onay ekranında en az şunlar bulunur:

1. **Kim istiyor:** doğrulayıcının adı (`rp.legalName`), aracı varsa asıl site. Kaydı etkin değilse istek reddedilir, onay
   ekranı açılmaz; güven listesinde kaydı yoksa (geçerli kayıt sertifikasıyla) bu kırmızı uyarıyla açıkça yazılır ([[ADR-0109]] K3).
2. **Neden:** kayıtlı kapsamdaki amaç, kişinin dilinde; gizlilik politikası bağlantısı.
3. **Ne:** istenen alanlar tek tek, değerleriyle.
4. **Kapsam dışı talep:** kayıtlı kapsamda olmayan her alan (`rp.overAsk`) **ayrı bir görsel blokta** uyarıyla gösterilir,
   onay düğmesi gecikmeli açılır ve varsayılan seçim paylaşmamaktır (WL8, [[ADR-0109]]). Kayıt sertifikasının izin vermediği alan da
   kapsam dışıdır (`registration.allowedClaims`).
5. **Şikâyet yolu:** doğrulayıcının veri koruma kurumu ([[ADR-0024]]).
6. **Onay:** PIN ya da biyometri (WL11). Onaysız gösterim yoktur.

Tamamlanamayan gösterim de günlüğe girer (değer olmadan).

## 9. İşlem günlüğü ve dışa aktarma

Her gösterim cihazdaki işlem günlüğüne ([[t:transaction-log]]) yazılır: ne zaman, kime, hangi belge türünden hangi **alan adları**.
Değerler yazılmaz. Günlük sunucuya ve otomatik yedeğe gitmez (WL4); yalnız kişinin kendisi, kendi parolasıyla şifreleyerek
dışa aktarabilir. Biçim AB'nin ortak biçimidir (TS10):

```ts
import { ts10TransactionLog, encryptTs10Async } from "@tamga-network/wallet-core";

const log = ts10TransactionLog(state, lookup); // lookup: doğrulayıcı ve kurum bilgisi imzalı listeden (ts10LookupFromTrust)
const file = await encryptTs10Async(log, password); // PBES2-HS256+A128KW + A128GCM; parola en az 12 karakter
```

Kişi bir doğrulayıcıyı veri koruma kurumuna bildirirken (AB TS8) bildirime makine okunur ek konur: bildirilen isteğin aynı
biçimdeki tek günlük kaydı. Kurumun iletişim bilgisi doğrulayıcının kayıt sertifikasındaki `supervisory_authority`'dir.

```ts
import { ts8ReportAttachment } from "@tamga-network/wallet-core";

const attachment = ts8ReportAttachment(state, entry, lookup); // { transactionLog: [kayıt] } — alan adları, değer yok
```

## 10. Cihaz değiştirme ve silme

Belge anahtarları cihazdan çıkmadığı için **belgeler taşınmaz** (WL2, WL10). Yeni cihaza taşınan şey belge listesi, ayarlar ve
(kişi isterse) günlüktür; belgeler kurumlardan yeniden alınır:

```ts
import { ts10MigrationData, encryptTs10Async, decryptTs10Async, applyMigration } from "@tamga-network/wallet-core";

// eski cihaz
const exported = await encryptTs10Async(ts10MigrationData(state, lookup, { includeLog: true }), password);
// yeni cihaz
const data = await decryptTs10Async(exported, password);
const { state: next, toReissue } = applyMigration(emptyState, data, { restoreLog: userAgreed });
// toReissue: kişiye "yeniden al" listesi olarak gösterilir
```

- Eski cihazı devrederken birimi iptal edin (sağlayıcınızın birim iptali).
- Kişi her şeyi silmek isterse: sağlayıcınızın birim silme işlemi, Tamga'nın kimlik servisinde `requestIdentityErasure`.
  Kurumların tuttuğu veri kurumun sorumluluğundadır; cüzdan kişiye kurumun silme başvurusu yolunu gösterir.

## 11. Güven listesi

Cüzdan doğrulayıcı kayıtlarını, belge verenleri ve belge türlerini imzalı güven listelerinden okur. `fetchRpRecord` ve
`fetchTrustSource` listelerin kurallarını `@tamga-network/trust/core`'dan alır ([[ADR-0015]]); cüzdan yalnızca imza
doğrulayıcıyı verir. Listeyi imzalayan kökün, yani [[t:trust-anchor|güven çapasının]], parmak izi uygulamaya **gömülür** (`TRUST_PINS`); liste sunucusuna güvenilmez.
Liste dosyalarını kendiniz yorumlamayın. Ayrıntı: [[GUIDE-0006]].

## 12. Uyulması gereken kurallar

| Kural | Kod |
|---|---|
| Anahtarlar cihazın güvenli bölgesinde; dışa aktarılamaz; yazılım anahtarlı cüzdan desteklenmez | WL1, WL3 |
| Her gösterimde PIN veya biyometri | WL11 |
| Alanlar tek tek gösterilir; kapsam dışı talep ayrı uyarıyla, varsayılan seçim paylaşmamak | WL8 |
| Aynı doğrulayıcıya aynı kopya, farklı doğrulayıcıya farklı kopya | WL5, WL6 |
| Gösterim günlüğü cihazda kalır, sunucuya gitmez | WL4 |
| Belgelerin yedeği alınmaz; taşıma dosyası belge değeri ve anahtar taşımaz; yeni cihazda belgeler yeniden alınır | WL2, WL10 |
| Gösterim anında şema sunucusuna istek yok | WL9 |
| Aracı doğrulayıcıda asıl site gösterilir ve kapsamı denetlenir | [[ADR-0017]] HV6 |
| "Geçersiz" ile "doğrulanamadı" farklı gösterilir | [[SPEC-CRED-0003]] S14 |

WL kodları [[SPEC-WALLET-0001]]'dedir. Tam liste: [Tamga ARF — Ek B, RB-WP](https://arf.tamga.network/tr/rulebook).

## 13. Yayın öncesi

Mağazaya göndermeden önce [[GUIDE-0010]] kontrol listesinden geçin ve uyum testlerini koşun ([[GUIDE-0009]]). Gerçek bir telefonla
uçtan uca denemeyi gerçek ağa dokunmadan test ağında yapın ([[GUIDE-0013]]).

## 14. Çalışan kod

- İlk cüzdan (örnek uygulama): Tamga Wallet (bir şirketin ayrı ürünü; ayrı depo; Expo, React Native) — bu çekirdeği kullanır; iOS ve Android'de çalışır.
- Çekirdeğin testleri: `packages/wallet-core/src/*.test.ts` — alma, gösterme, kopya seçimi, güven listesi.
- Geçiş kartı (turnike, etkinlik kapısı): `pass.ts`, [[ADR-0012]].
