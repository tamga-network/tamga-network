/**
 * Yakın alan sunumu, cüzdan tarafı (P4-3; ISO/IEC 18013-5, ARF OIA_01, ProxId_*). Taşıyıcıdan bağımsız: uygulama
 * `ProximityTransport`'u yerel BLE modülüyle (TamgaBle) sağlar; test sahte taşıyıcıyla gerçek okuyucu mantığına bağlanır.
 * Akış: tanıtım QR'ı → okuyucunun şifreli isteği → kişiye istenen alanlar (okuyucu kimliği doğrulanmamış) → onay → seçici
 * açıklama + holder anahtarıyla cihaz imzası (anahtar cihazdan çıkmaz) → şifreli yanıt → günlük. Ret: oturum sonu.
 *
 * 0.6.0 (ADR-0026 K5): istek kayıt sertifikası (`requestInfo.euWrprc`) ve okuyucu imzası (`readerAuth`) taşıyabilir; cüzdan onu
 * uzaktan akıştaki kurallarla doğrular (`view.registration`). Sertifika geçersizse ya da YOKSA kişiye sorulmadan ret (ADR-0056
 * K10, 0.7.0: tarihe bağlı "uyarı + Paylaşma" geçişi kaldırıldı). Cüzdandan cüzdana gösterimde (karşı taraf bir kişi) bu denetim
 * yapılmaz.
 *
 * ADR-0103: okuyucunun doğrulayıcı kaydı cüzdanın tuttuğu imzalı listeden (`relyingParties`) bulunur; kayıt yoksa ya da ACTIVE
 * değilse (askıya alınmış, iptal edilmiş) istek kişiye sorulmadan reddedilir — uzaktan akıştaki denetimin aynısı, çevrimdışı da.
 *
 * Kopya (WL5): okuyucunun kalıcı bir kimliği yoktur (oturum anahtarı her seferinde yenidir), bu yüzden her oturum YENİ bir kopya
 * harcar ve kullanılmamış mdoc kopyası kalmayınca oturum hatayla biter (sessiz yeniden kullanım yok). Kopya, yanıt gönderilmeden
 * önce "kullanıldı" sayılır: gönderim yarıda kalsa da dönen durumda işaretlidir (0.8.3).
 *
 * 0.8.4 (SPEC-WALLET-0001 §4.1): kopya durumu çağırana döner (`view.copies` onaydan önce, `result.copies` oturumdan sonra:
 * kalan / eşik altı / bitti). Kopya bittiyse son kopya YALNIZ çağıran `reuseLastCopy: true` verirse yeniden kullanılır (kişi
 * bağlanabilirlik uyarısını kabul etti); sonuç ve günlük girişi `reused: true` taşır. Gösterimden önceki karar
 * `planProximityCopy` (store.ts); yenileme çağrısı ve uyarı ekranı uygulamanın işidir.
 */
import { pidSdJwtName } from "@tamga-network/core/pid";
import { epochMillis } from "@tamga-network/core/time";
import {
  BleReassembler,
  bleChunks,
  buildDeviceResponse,
  buildDeviceResponseStatus,
  createEngagement,
  deviceSignAsync,
  discloseMdoc,
  holderReceiveEstablishment,
  holderSendResponse,
  sessionEnd,
} from "@tamga-network/mdoc";
import { b64uDecode } from "./b64.js";
import type { KeyProvider } from "./keys.js";
import {
  markCopyUsed,
  PROXIMITY_COPY_PREFIX,
  proximityCopies,
  selectProximityCopy,
  type ProximityCopies,
  type StoredCredential,
  type WalletState,
} from "./store.js";
import { offlineDisclosurePolicy, type DisclosurePolicyResult } from "./disclosure-policy.js";
import {
  checkProximityRegistration,
  type ProximityRegistrationCheck,
  type ReaderRecord,
  type ReaderTrust,
} from "./wrprc.js";
import type { RegistrationStatusLookup } from "./wrprc-status.js";
import { isNotYetValid } from "./validity.js";
import { mdocDocTypeFor } from "./mdoc.js";

export interface ProximityTransport {
  start(serviceUuid: string): Promise<void>;
  /** tek GATT parçası (başlık baytı dahil) */
  send(chunk: Uint8Array): Promise<void>;
  stop(): Promise<void>;
  onChunk(cb: (chunk: Uint8Array) => void): () => void;
  /** ATT MTU değişimi (yoksa 23 varsayılır) */
  onMtu?(cb: (mtu: number) => void): () => void;
  /** bağlantı koptu / taşıyıcı hatası — istek beklenirken oturumu hemen bitirir */
  onClose?(cb: (reason: string) => void): () => void;
}

export interface ProximityRequestView {
  docType: string;
  namespace: string;
  /** okuyucunun istediği öğeler */
  requested: string[];
  /** belgede olmayan istenen öğeler */
  missing: string[];
  credential: StoredCredential | null;
  /**
   * Ağın ADR-0046'sı: yakın mesafede kayıt sertifikası yoktur, kısıtlı belgenin paylaşım kuralı değerlendirilemez. `restricted`
   * ise onay ekranı uyarır (varsayılan "Paylaşma", son karar kişinin); belge yoksa alan yok.
   */
  disclosurePolicy?: DisclosurePolicyResult;
  /**
   * 0.6.0 (ADR-0026 K5): okuyucunun kayıt sertifikası denetimi. `allowedClaims` dışındaki istenen öğeler fazla istektir (uyarı).
   * `valid: false` istekte — sertifikasız istek dahil (`registration_missing`, ADR-0056 K10) — `approve` çağrılmaz: cüzdan
   * reddeder, görünüm yalnız sonucu açıklamak içindir. Cüzdandan cüzdana gösterimde yok.
   */
  registration?: ProximityRegistrationCheck;
  /**
   * 0.8.4 (§4.1): belgenin yakın alan kopyalarının bu oturumdan ÖNCEKİ durumu (belge yoksa alan yok). `exhausted` ve çağıran
   * `reuseLastCopy` verdiyse bu onay, öncekiyle eşleştirilebilir bir gösterimin onayıdır — ekran bunu söyler.
   */
  copies?: ProximityCopies;
}

/** Kullanılmamış kopya kalmadığında (ve yeniden kullanım istenmediğinde) oturumun hata nedeni. */
export const PROXIMITY_NO_COPY_REASON = "no unused copy with an mdoc";

export interface ProximityResult {
  state: WalletState;
  outcome: "sent" | "declined" | "error";
  view?: ProximityRequestView;
  reason?: string;
  /** 0.8.4 (§4.1): belgenin yakın alan kopyalarının bu oturumdan SONRAKİ durumu (kopya seçildiyse) */
  copies?: ProximityCopies;
  /** 0.8.4 (§4.1): son kopya yeniden kullanıldı (yalnız `reuseLastCopy` ile; günlük girişinde de işaretli) */
  reused?: true;
}

/**
 * Oturumu başlatır, QR'ı `onQr` ile verir, isteği bekler, `approve` ile kişiye sorar. `approve` açıklanacak öğeleri (istenenlerin
 * alt kümesi) ya da ret için `null` döndürür.
 */
export async function presentProximity(p: {
  transport: ProximityTransport;
  state: WalletState;
  keys: KeyProvider;
  onQr: (qr: string) => void;
  approve: (view: ProximityRequestView) => Promise<string[] | null>;
  randomBytes?: (n: number) => Uint8Array;
  timeoutMs?: number;
  now?: number;
  /**
   * ADR-0026 K5: kayıt kurumu anahtarları (`fetchRegistrarKeys`). `false` = kayıt sertifikası denetimi yok (yalnız cüzdandan
   * cüzdana: karşı taraf bir kişi). Verilmezse boş liste: sertifikasız istek de (ADR-0056 K10), doğrulanamayan sertifikalı istek
   * de kişiye sorulmadan reddedilir.
   */
  registrarKeys?: string[] | false;
  /**
   * 0.6.0: okuyucu sertifikasının güven çapaları (`checkProximityRegistration`'ın `ReaderTrust`'ı): imzalı listenin `root_cas`
   * sertifikaları ve/veya okuyucu tarafının kaydındaki yaprak parmak izleri. Verilmezse kayıt sertifikalı istek
   * `untrusted_reader_certificate` ile kişiye sorulmadan reddedilir (güvenli varsayılan). `registrarKeys: false` iken kullanılmaz.
   */
  readerTrust?: ReaderTrust;
  /**
   * ADR-0103 (YO1–YO3): cüzdanın son doğruladığı imzalı listenin doğrulayıcı kayıtları (`relyingPartiesOf(fetchTrustSource(…).lists)`;
   * çevrimdışıysa önbellekteki doğrulanmış liste — ağ isteği yapılmaz). Okuyucunun kaydı bunlardan bulunur; kayıt yoksa
   * (`untrusted_reader_certificate`) ya da ACTIVE değilse (`reader_registration_inactive`) istek kişiye sorulmadan reddedilir.
   * Verilmezse kayıt sertifikalı her istek reddedilir (güvenli varsayılan). `registrarKeys: false` iken kullanılmaz.
   */
  relyingParties?: readonly ReaderRecord[];
  /**
   * ADR-0068 K5: kayıt sertifikalarının önceden çekilmiş durumları (`fetchRegistrationStatuses`; yakın alanda çoğu zaman
   * önbellekteki kopya, `offline: true`). Verilmezse durum "denetlenemedi" uyarısı (`registration_status_unknown`).
   */
  registrationStatuses?: RegistrationStatusLookup;
  /** 0.6.0 (TS9): DeviceEngagement'a eklenecek ek alanlar (cüzdandan cüzdana teklif); `createEngagement` seçeneği */
  engagementOffer?: import("@tamga-network/mdoc").PresentationOffer;
  /**
   * 0.6.0 (TS9 STS9_34): istek kişiye gösterilmeden önce denetim — `null` = devam; `{ status }` = belge göndermeden
   * `DeviceResponse.status` ile kes (yanıt `rejectDelayMs` sabit süreye kadar bekletilir; zamanlama sızıntısı yok).
   */
  screenRequest?: (
    item: import("@tamga-network/mdoc").DecodedItemsRequest,
  ) => { status: number; reason: string } | null;
  /** `screenRequest` reddinde isteğin alınışından yanıta kadar sabit süre (ms; varsayılan 1500) */
  rejectDelayMs?: number;
  /**
   * 0.8.4 (§4.1): kullanılmamış kopya kalmadıysa son kopyayı yeniden kullan. Yalnız kişi "bu gösterim öncekiyle
   * eşleştirilebilir" uyarısını kabul ettiyse verilir (hedef davranış: kopya bitti ve cihaz çevrimdışı). Verilmezse davranış
   * öncekiyle aynıdır: kopya yoksa oturum `PROXIMITY_NO_COPY_REASON` hatasıyla biter. Kullanılmamış kopya varken etkisi yoktur.
   */
  reuseLastCopy?: boolean;
  /**
   * 0.8.4 (WL5; `respond`'un aynı adlı kancasıyla aynı sözleşme): yanıt üretildikten (seçici açıklama + cihaz imzası) sonra,
   * taşıyıcıya GÖNDERİLMEDEN hemen önce bir kez çağrılır. Çağıran burada verilen durumu (kopya "kullanıldı" işaretli) kalıcı
   * yazar (`WalletStore.save`): uygulama gönderim sırasında kapanırsa da kopya başka okuyucuya "kullanılmamış" diye verilmez.
   * Kanca hata verirse yanıt GÖNDERİLMEZ; oturum `error` ile biter ve dönen durum değişmemiştir (kopya işaretsiz — cihazdan
   * hiçbir şey çıkmadı). Verilmezse davranış öncekiyle aynıdır: işaret yalnız dönen durumdadır, yazmak çağıranın işidir.
   */
  beforeSend?: (marked: WalletState) => void | Promise<void>;
  /** test için: bekleme ve saat (ms) */
  sleep?: (ms: number) => Promise<void>;
  clock?: () => number;
}): Promise<ProximityResult> {
  const eng = createEngagement({
    randomBytes: p.randomBytes,
    ...(p.engagementOffer ? { offer: p.engagementOffer } : {}),
  });
  const clock = p.clock ?? (() => Date.now());
  const sleep = p.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  let mtu = 23;
  const offMtu = p.transport.onMtu?.((m) => (mtu = m));
  const reasm = new BleReassembler();
  let resolveMsg: (m: Uint8Array) => void = () => {};
  let rejectMsg: (e: Error) => void = () => {};
  const firstMessage = new Promise<Uint8Array>((res, rej) => {
    resolveMsg = res;
    rejectMsg = rej;
  });
  const offChunk = p.transport.onChunk((c) => {
    try {
      const m = reasm.push(c);
      if (m) resolveMsg(m);
    } catch (e) {
      rejectMsg(e as Error);
    }
  });
  let timer: ReturnType<typeof setTimeout> | undefined;
  /** hata dönüşünün durumu: kopya imzalandıktan sonra işaretli + günlüklü durum (WL5; gönderim yarıda kalsa da) */
  let stateOnError: WalletState = p.state;
  let errorExtra: Pick<ProximityResult, "copies" | "reused"> = {};
  const offClose = p.transport.onClose?.((reason) => rejectMsg(new Error(reason)));
  const cleanup = async () => {
    offChunk();
    offMtu?.();
    offClose?.();
    clearTimeout(timer);
    await p.transport.stop().catch(() => undefined);
  };
  const send = async (bytes: Uint8Array) => {
    for (const c of bleChunks(bytes, Math.max(20, mtu - 3))) await p.transport.send(c);
  };
  try {
    p.onQr(eng.qr);
    await p.transport.start(eng.bleServiceUuid);
    const timeout = new Promise<never>(
      (_, rej) => (timer = setTimeout(() => rej(new Error("no reader connected")), p.timeoutMs ?? 120_000)),
    );
    const est = await Promise.race([firstMessage, timeout]);
    const receivedAt = clock();
    const hs = holderReceiveEstablishment(eng, est);
    const item = hs.request[0];
    if (!item) throw new Error("empty request");
    const requestedAll = Object.values(item.nameSpaces).flatMap((els) => Object.keys(els));
    // TS9 STS9_34: teklif dışı ya da saklama niyetli istek — kişiye gösterilmez, belge gitmez, yanıt sabit sürede
    const screened = p.screenRequest?.(item) ?? null;
    if (screened) {
      const wait = (p.rejectDelayMs ?? 1500) - (clock() - receivedAt);
      if (wait > 0) await sleep(wait);
      await send(holderSendResponse(hs, buildDeviceResponseStatus(screened.status)));
      await cleanup();
      const state: WalletState = {
        ...p.state,
        presentationLog: [
          ...p.state.presentationLog,
          {
            ts: p.now ?? Date.now(),
            clientId: "proximity",
            vct: item.docType,
            requested: requestedAll,
            disclosed: [],
            outcome: "declined",
          },
        ],
      };
      return { state, outcome: "declined", reason: screened.reason };
    }
    const [namespace, els] = Object.entries(item.nameSpaces)[0] ?? ["", {}];
    const requested = Object.keys(els);
    // uzaktan sunumla aynı kural (matchDcql): iptal edilmiş, askıdaki VE süresi dolmuş belge önerilmez
    const nowSec = Math.floor((p.now ?? Date.now()) / 1000);
    const cred =
      p.state.credentials.find(
        (c) =>
          mdocDocTypeFor(c.vct) === item.docType && // AB PID: eu.europa.ec.eudi.pid.1 (güvenlik incelemesi 2026-12-02)
          !(c.exp !== undefined && c.exp <= nowSec) &&
          !isNotYetValid(c, nowSec) &&
          !c.revokedLocally &&
          c.status?.value !== "revoked" &&
          c.status?.value !== "suspended" &&
          c.copies.some((k) => !!k.mdoc),
      ) ?? null;
    // istenen öğe mdoc tanımlayıcısı; belgenin claim'leri SD-JWT adıyla (AB PID tablosu, ADR-0045: `birth_date` ↔ `birthdate`)
    const has = (el: string) => !!cred && pidSdJwtName(el) in cred.claims;
    const registration =
      p.registrarKeys === false
        ? undefined
        : checkProximityRegistration(
            item,
            hs.transcript,
            p.registrarKeys ?? [],
            p.readerTrust ?? { trustAnchors: [] },
            epochMillis(p.now ?? Date.now()),
            p.registrationStatuses,
            p.relyingParties,
          );
    const view: ProximityRequestView = {
      docType: item.docType,
      namespace,
      requested,
      missing: cred ? requested.filter((r) => !has(r)) : requested,
      credential: cred,
      ...(cred ? { disclosurePolicy: offlineDisclosurePolicy(cred), copies: proximityCopies(cred) } : {}),
      ...(registration ? { registration } : {}),
    };
    // ADR-0026 K5 / ADR-0056 K10: geçersiz kayıt sertifikası ya da sertifikasız istek — kişiye sorulmadan ret
    const chosen = cred && registration?.valid !== false ? await p.approve(view) : null;
    const rpKey = `${PROXIMITY_COPY_PREFIX}${eng.bleServiceUuid}`;
    let reused = false;
    const log = (outcome: "sent" | "declined" | "error", disclosed: string[], state = p.state): WalletState => ({
      ...state,
      presentationLog: [
        ...state.presentationLog,
        {
          ts: p.now ?? Date.now(),
          clientId: "proximity",
          vct: item.docType,
          requested,
          disclosed,
          outcome,
          ...(reused ? { reused: true as const } : {}),
        },
      ],
    });
    if (!cred || !chosen) {
      await send(sessionEnd());
      await cleanup();
      return {
        state: log("declined", []),
        outcome: "declined",
        view,
        ...(registration?.valid === false ? { reason: registration.reason ?? "registration_invalid" } : {}),
      };
    }
    const disclose = chosen.filter((e) => requested.includes(e) && has(e));
    const picked = selectProximityCopy(cred, { reuseLastCopy: p.reuseLastCopy === true });
    const copy = picked?.copy;
    if (!picked || !copy?.mdoc) throw new Error(PROXIMITY_NO_COPY_REASON);
    const partial = discloseMdoc(b64uDecode(copy.mdoc), { [namespace]: disclose });
    const devSig = await deviceSignAsync(hs.transcript, item.docType, (tbs) => p.keys.sign(copy.keyRef, tbs));
    // WL5: kopya gönderimden ÖNCE kullanıldı sayılır — yanıtın bir kısmı karşıya ulaşıp taşıyıcı hata verirse aynı kopya başka
    // okuyucuya "kullanılmamış" diye verilmez
    const used = markCopyUsed(p.state, cred.id, copy.keyRef, rpKey);
    const response = holderSendResponse(
      hs,
      buildDeviceResponse({ docType: item.docType, issuerSigned: partial, deviceSignature: devSig }),
    );
    // kalıcı işaret: yanıt üretildi, henüz gönderilmedi; kanca hata verirse gönderime gelinmez (dönen durum: değişmemiş `p.state`)
    await p.beforeSend?.(used);
    reused = picked.reused;
    const after = used.credentials.find((c) => c.id === cred.id);
    const outcomeExtra = {
      ...(after ? { copies: proximityCopies(after) } : {}),
      ...(reused ? { reused: true as const } : {}),
    };
    errorExtra = outcomeExtra;
    stateOnError = log("error", [], used);
    await send(response);
    await cleanup();
    return { state: log("sent", disclose, used), outcome: "sent", view, ...outcomeExtra };
  } catch (e) {
    await cleanup();
    return { state: stateOnError, outcome: "error", reason: (e as Error).message, ...errorExtra };
  }
}
