/**
 * Sunum uçları: istek oluştur → istek nesnesi → şifreli yanıt → sonuç (JSON + HTML).
 * ADR-0017 (D-API-2): sunumu açan RP'ye bağlı (K2); sonuç ve değerler yalnızca o RP'ye, RP beyanıyla (K1); değerler bir kez ve
 * ≤ 5 dk (K3); tarayıcı yalnızca durum jetonuyla durum görür (K4); aracı istekte `tamga_on_behalf_of` (K7). Demo kipinde
 * (`requireRpAuth` kapalı) beyansız eski yol `Deprecation` başlığıyla çalışır (K6).
 */
import type { FastifyInstance, FastifyReply } from "fastify";
import { timingSafeEqual } from "node:crypto";
import QRCode from "qrcode";
import {
  BranchSet,
  createMdocDcApiRequestAsync,
  createPresentationRequest,
  openPresentationResponse,
  responseKidOf,
  openMdocDcApiResponse,
  dcqlFromPolicy,
  policyScopeViolations,
  SDK_VERSION,
  SPEC_VERSION,
  PSEUDONYM_QUERY_ID,
  verifyPresentation,
  verifyPseudonym,
  type Policy,
  type VerificationResult,
  type VerifyInput,
} from "@tamga-network/verifier";
import type { VerifyContext } from "../app.js";
import { MAX_RESPONSE_ATTEMPTS, type Branch, type Presentation } from "../state.js";
import { findPolicy, statusFetchOnDemandFor } from "../policies.js";
import { registrationCertFor, registrationCwtFor, registrationPicksFor } from "../wrprc.js";
import { clientKeyOf, rateLimited } from "../rate-limit.js";
import { nowSeconds } from "@tamga-network/core/time";
import { checkPage, expiredPage, langOf, notFoundPage, pendingPage, resultPage, statusOnlyPage } from "../html.js";

/**
 * Ek C yanıt gövdesi üst sınırı: tek mdoc belgeli şifreli DeviceResponse birkaç KB'tır (sertifika zinciri dahil); 256 KiB bol
 * pay bırakır. Fastify'ın varsayılanı (1 MiB) eşzamanlı çözme işini gereksiz büyütürdü.
 */
export const DC_MDOC_BODY_LIMIT = 256 * 1024;

export function registerPresentationRoutes(app: FastifyInstance, ctx: VerifyContext) {
  const { cfg, presentations } = ctx;
  const nowSec = nowSeconds;

  /** Beyan varsa doğrular: RP client_id · beyan yoksa null · beyan geçersizse false (401 gönderilmiştir). */
  /**
   * OpenID4VP 1.0 §8.2: yanıt ucunun cüzdana döndürdüğü TEK alan `redirect_uri`'dir (ek alan yok; OpenID öz-testi 2026-10-27, U2).
   * Kabulde yüz yüze kontrol görünümünün anahtarı (ADR-0012 C, sonuçtan sonra 5 dk) da bu adrese girer: "Kontrol ettir"de cüzdan
   * adresi QR olarak gösterir. Adres yalnızca şifreli yanıtı gönderen cüzdana gider — eski `show_url` alanıyla aynı alıcı.
   */
  const walletRedirectUri = (p: Presentation, pid: string, outcome: string) =>
    `${cfg.publicBase}/p/${pid}?st=${encodeURIComponent(p.statusToken)}` +
    (outcome === "ACCEPTED" ? `&show=${encodeURIComponent(p.showKey)}` : "");
  /**
   * SPEC-API-0001 §3 (denetim turu D3-7): güven listesi bayat ya da erişilemezken RP beyanı ve RP kaydı doğrulanamaz — bu bir
   * bağımlılık sorunudur, çağıranın hatası değil: 503 (önce 401 "invalid_rp_assertion" ya da 400 "policy_exceeds_scope" dönüyordu).
   * Koşul `TrustSource.freshness().healthy` (bayatlık sınırı dahil). Yanıt gönderildiyse true.
   */
  const trustUnavailable = (reply: FastifyReply): boolean => {
    if (ctx.trust().freshness().healthy) return false;
    reply
      .code(503)
      .header("retry-after", "60")
      .send({ error: "temporarily_unavailable", error_description: "trusted list stale or unreachable" });
    return true;
  };
  /** Köken RP'nin kayıtlı alan adında mı (güven listesindeki `dns_name`); doğrulayıcının kendisi için kendi yayın kökeni de. */
  const rpOwnsOrigin = (who: string, origin: string): boolean => {
    if (who === cfg.clientId && origin === new URL(cfg.publicBase).origin) return true;
    const dns = ctx.trust().relyingParty(who)?.dns_name?.toLowerCase();
    return !!dns && new URL(origin).hostname === dns;
  };
  const callerOf = async (authorization: string | undefined, reply: FastifyReply): Promise<string | null | false> => {
    if (!authorization) return null;
    if (trustUnavailable(reply)) return false;
    try {
      return await ctx.rpAuth(authorization);
    } catch (e) {
      reply.code(401).send({ error: "invalid_rp_assertion", error_description: (e as Error).message });
      return false;
    }
  };
  /** Sonuç/değer okuma izni: sunumu açan RP (HV1/HV2); RP'siz eski sunum yalnızca demo kipinde. Varlık sızdırılmaz (404). */
  const mayRead = async (p: Presentation, authorization: string | undefined, reply: FastifyReply): Promise<boolean> => {
    const who = await callerOf(authorization, reply);
    if (who === false) return false;
    if (who === null) {
      if (p.owner || cfg.requireRpAuth) {
        reply.code(404).send({ error: "not_found" });
        return false;
      }
      reply.header("deprecation", "true");
      return true;
    }
    if (who !== (p.owner ?? cfg.clientId)) {
      reply.code(404).send({ error: "not_found" });
      return false;
    }
    return true;
  };

  /** HTML sayfası için sahip denetimi: geçerli RP beyanı sunumu açan RP'ninse (hata yanıtı göndermez). */
  const isOwner = async (p: Presentation, authorization: string | undefined): Promise<boolean> => {
    if (!authorization || !p.owner) return false;
    try {
      return (await ctx.rpAuth(authorization)) === p.owner;
    } catch {
      return false;
    }
  };

  // 4.1 Sunum isteği başlat
  app.post("/presentations", async (req, reply) => {
    const body = req.body as { policy_id?: string; dc_api_origin?: unknown };
    const policy = findPolicy(body.policy_id, ctx.policies);
    if (!policy) return reply.code(400).send({ error: "unknown_policy" });
    // Digital Credentials API: sayfa kökeni verildiyse istek tarayıcı yoluna göre (dc_api.jwt + expected_origins) kurulur
    let dcApiOrigin: string | undefined;
    if (body.dc_api_origin !== undefined) {
      dcApiOrigin = webOrigin(body.dc_api_origin);
      if (!dcApiOrigin) return reply.code(400).send({ error: "invalid_request", error_description: "dc_api_origin" });
    }
    const who = await callerOf(req.headers.authorization, reply);
    if (who === false) return reply;
    // RP kaydı (kapsam, AP6) bayat listeden okunamaz: 503 (D3-7)
    if (trustUnavailable(reply)) return reply;
    // Hız sınırı kovası: doğrulanmış RP'nin kendi kovası; beyansız istekler istemci anahtarıyla — vekil arkasında adres gelmez,
    // vekil istemci anahtarı başlığı yazmıyorsa hepsi tek ortak kovadır (`clientKeyOf`). Tek bir istemcinin beyansız seli RP'lerin
    // sunum açmasını durduramaz (güvenlik turu 2026-10-19).
    // Bellek payı da aynı ayrımla: beyansız bir istemcinin seli RP'lerin bekleyen sunumlarını attıramaz (PresentationStore)
    const quotaKey = who ? `rp:${who}` : `anon:${clientKeyOf(req, cfg.clientKeyHeader)}`;
    if (rateLimited(ctx.limits.presentations, who ? `rp:${who}` : clientKeyOf(req, cfg.clientKeyHeader), reply))
      return reply;
    // Beyansız istek: sıkı kipte sunum doğrulayıcının KENDİ RP kaydına bağlanır (K5 örüntüsü, /sample-site/start gibi) — ana
    // sayfadaki "QR üret" ve cüzdanın başlattığı kontrol / geçiş kartı akışları (ADR-0012 B/C). Sonuç ve değerler hiçbir dış
    // çağırana verilmez (sahibi doğrulayıcının kendisi; HV1/HV2 değişmez); kişi yalnızca kendi kontrol bağlantısını gösterir.
    let owner = who ?? undefined;
    if (who === null) {
      if (cfg.requireRpAuth) owner = cfg.clientId;
      else reply.header("deprecation", "true"); // K6: beyansız eski yol yalnızca demo kipinde
    }
    // Beyansız sunum doğrulayıcının kendi kaydıyla imzalanır: DC API kökeni (expected_origins / Ek C dökümü) yalnız
    // doğrulayıcının kendi sayfasının kökeni olabilir — yoksa herhangi bir site, doğrulayıcının adıyla imzalı bir isteği kendi
    // sayfasında kullanır (cüzdan isteği doğrulayıcıya ait sanar; güvenlik incelemesi 2026-10-21)
    if (dcApiOrigin && cfg.requireRpAuth && who === null && dcApiOrigin !== new URL(cfg.publicBase).origin)
      return reply.code(400).send({
        error: "invalid_request",
        error_description: "dc_api_origin requires an RP assertion unless it is this verifier's own origin",
      });
    // Saldırı yüzeyi (2026-12-06): gerçek ağda bu doğrulayıcının hiçbir sayfası RP beyanı olmadan DC API sunumu açmaz (kendi
    // kökenli sayfalar /dc-api-test ve /sample-site yalnız sandbox vitrininde). Yukarıdaki kendi köken istisnası vitrinde ve demo
    // kipinde sürer; başka yerde TAMGA_VERIFY_ANON_DC_API=1 ister. İstek nesnesi kurulmadan denetlenir: Ek C (/vp/dc-mdoc/) ve DC
    // API çözme yolları beyansız istemciye kapalı kalır.
    if (
      dcApiOrigin &&
      cfg.requireRpAuth &&
      who === null &&
      !ctx.showcase &&
      process.env.TAMGA_VERIFY_ANON_DC_API !== "1"
    )
      return reply.code(400).send({
        error: "invalid_request",
        error_description: "dc_api_origin requires an RP assertion on this network",
      });
    // Beyanlı RP: imzalı istekteki köken (expected_origins / Ek C dökümü) RP'nin güven listesindeki kayıtlı alan adında olmalı
    // (doğrulayıcının kendisi için kendi yayın kökeni de) — yoksa başka bir sayfa RP adına imzalı isteği kendi kökeninde kullanır
    // (tarayıcının köken bağlaması anlamını yitirir). Örnek site ve deneme sayfası kendi kökenlerini ayrıca denetler.
    if (dcApiOrigin && who && !rpOwnsOrigin(who, dcApiOrigin))
      return reply.code(400).send({
        error: "invalid_request",
        error_description: "dc_api_origin must be on the relying party's registered domain",
      });
    const made = await createPresentation(ctx, policy, owner, dcApiOrigin, quotaKey);
    if ("error" in made) return reply.code(400).send(made);
    const p = made.p;
    if (String(req.headers.accept ?? "").includes("application/json")) return startedJson(p, cfg.publicBase);
    // Sunumu açan sayfa durum jetonunu taşır: sıkı kipte /p/:id ayrıntıları yalnızca jetonla gösterir (HV1/HV2)
    return reply.redirect(`/p/${p.req.presentationId}?st=${encodeURIComponent(p.statusToken)}`);
  });

  /**
   * İstek nesnesi — ADR-0067 K1: her çekim (GET ya da OpenID4VP 1.0 §5.10 POST) YENİ bir çekim dalı açar: taze `state`, `nonce`
   * ve efemer şifreleme anahtarıyla yeni imzalı nesne. POST'ta gelen `wallet_nonce` nesneye geri yazılır; `wallet_metadata`
   * okunmaz (istek nesnesi her cüzdan için aynı profildedir). İmzalı nesne çekene verilir ve saklanmaz (`BranchSet`). RQ5
   * (Değişiklik notu 2026-10-29): sabit 429 yok — dal sayısı yumuşak sınırı aşınca hiç yanıt almamış ve yaşlı en eski dal (önce
   * kapanmışlar) yer açar, yanıtı işlenen dal atılmaz; bellek ortak dal bütçesiyle sınırlı. Hız sınırı istemci adresi başına
   * (vekilde; uygulamada genel tavan), sunum başına değil. Kapanmış ya da süresi geçmiş sunum için dal açılmaz (404).
   */
  const serveRequestObject = async (id: string, ip: string, reply: FastifyReply, walletNonce?: unknown) => {
    const p = presentations.get(id);
    if (!p || p.req.expiresAt < nowSec() || p.branches.used) return reply.code(404).send("not found");
    if (rateLimited(ctx.limits.vpRequest, ip, reply)) return reply;
    const f = await p.branches.fetch(walletNonce);
    if (!f.ok) {
      if (f.reason === "closed" || f.reason === "expired") return reply.code(404).send("not found");
      p.trace.push({ t: Date.now(), step: `Request object fetch refused (${f.reason})` });
      // `capacity`: ortak dal bütçesi doldu ve her dal işlenmekte (aşırı yük) · `limit`: sert tavanda bütün dallar işlenmekte
      return reply
        .code(f.reason === "capacity" ? 503 : 429)
        .header("retry-after", "2")
        .send({ error: "temporarily_unavailable", error_description: "try again" });
    }
    if (f.evicted)
      p.trace.push({ t: Date.now(), step: `Unanswered fetch ${f.evicted.index} dropped to make room (soft limit)` });
    p.trace.push({
      t: Date.now(),
      step: `Wallet fetched the request object (fetch ${f.branch.index}; fresh state, nonce and encryption key)`,
      ...(typeof walletNonce === "string" ? { detail: "request_uri_method=post; wallet_nonce echoed" } : {}),
    });
    return reply.type("application/oauth-authz-req+jwt").send(f.requestJwt);
  };
  app.get("/vp/req/:id", async (req, reply) =>
    serveRequestObject((req.params as { id: string }).id, clientKeyOf(req, cfg.clientKeyHeader), reply),
  );
  app.post("/vp/req/:id", async (req, reply) =>
    serveRequestObject(
      (req.params as { id: string }).id,
      clientKeyOf(req, cfg.clientKeyHeader),
      reply,
      (req.body as { wallet_nonce?: unknown } | undefined)?.wallet_nonce,
    ),
  );

  /**
   * Sahiplik kanıtına (A6 / Z1; yalnız takma adlı sunumda P1) ULAŞMADAN başarısız olan (çözülmüş) yanıt: sunum tüketilmez, deneme
   * sayılır. Çekim dalında sınır dolunca YALNIZ o dal kapanır; sunum tek çekimliyse ve tarayıcı yolu yoksa REJECTED olur (ADR-0067
   * RQ4, ADR-0101 BD1). DC API yolunda
   * (dal yok) sınır sunum başınadır. Sayım ve kapanma `BranchSet.failedAttempt`. Yanıt 400 `invalid_request` (AP5: doğrulama
   * sonucu değil, istek hatası). `ind`: deneme reddedilmedi, DOĞRULANAMADI (doğrulayıcının eksiği — bayat liste, kök yok, ZK
   * bileşeni yok): sınır yine sayılır (taşma koruması) ama sunum bu yüzden kapanırsa sonucu REJECTED değil INDETERMINATE'tir ve
   * neden korunur (AP2).
   *
   * `attemptAudit`: bu denemenin doğrulama hattından gelen bekleyen denetim kaydını yazar. Yalnız sunum AÇIK kalıyorsa çağrılır;
   * deneme sınırıyla kapanıyorsa yazılmaz — kapanış kaydı (`closedResult`) aynı `verification_id` ile tek kayıttır (önce: son
   * başarısız yanıtta iki kayıt yazılıyordu).
   */
  const failedAttempt = (
    p: Presentation,
    pid: string,
    reply: FastifyReply,
    step: string | null,
    reason: string,
    branch?: Branch,
    ind: VerificationResult["indeterminate_reason"] = null,
    attemptAudit?: () => void,
  ) => {
    p.lastAttempt = {
      failed_step: step,
      failed_reason: reason,
      at: Date.now(),
      outcome: ind ? "INDETERMINATE" : "REJECTED",
      indeterminate_reason: ind,
    };
    const f = p.branches.failedAttempt(branch);
    p.trace.push({
      t: Date.now(),
      step: `Response not accepted (attempt ${f.n}/${MAX_RESPONSE_ATTEMPTS}${branch ? ` on fetch ${branch.index}` : ""}; presentation stays open)`,
      detail: step ? `${step}: ${reason}` : reason,
    });
    if (!f.presentationRejected) attemptAudit?.();
    if (f.presentationRejected) {
      p.result = closedResult(pid, `too many failed responses (${f.n}); last: ${reason}`, ctx, step, ind);
      p.resultAt = Date.now();
      p.trace.push({ t: Date.now(), step: "Presentation closed: response attempt limit reached" });
    } else if (f.branchClosed && branch)
      p.trace.push({
        t: Date.now(),
        step: `Request fetch ${branch.index} closed: response attempt limit reached (other fetches stay open)`,
      });
    return reply.code(400).send({ error: "invalid_request", error_description: reason });
  };

  /**
   * ADR-0067 K2 (yumuşak ret): cüzdanın hata yanıtı (OpenID4VP 1.0 §8.4; şifresiz ya da şifreli, §8.3.1) YALNIZ kendi çekim dalını
   * kapatır (`BranchSet.decline`). Sunum bütünüyle ancak tek çekimi varsa ve tarayıcı yolu (DC API / Ek C) yoksa REJECTED olur
   * (ADR-0101 BD1); birden çok çekim varsa (biri sahte olabilir) ya da sunum tarayıcı yoluyla da açıldıysa sunum süresi bitene
   * dek açık kalır ve ilk geçerli sunum kazanır. Neden saklanmaz (PV5); `error_description` okunmaz.
   * Yanıt 200 (§8.2); `redirect_uri` durum jetonu TAŞIMAZ (ret yanıtı veriye ya da sonuca erişim vermez, RQ3).
   */
  const declineBranch = (p: Presentation, pid: string, branch: Branch, error: string) => {
    const d = p.branches.decline(branch);
    if (!d.alreadyClosed) {
      if (d.presentationRejected) {
        // Hata kodu yalnız OpenID4VP'nin sabit listesindense kayda geçer; başka her değer (serbest metin) "wallet error" —
        // QR'ı gören biri sonuç alanına ve sayfaya kendi metnini yazdıramaz
        p.result = closedResult(
          pid,
          error === "access_denied"
            ? "the wallet declined"
            : WALLET_ERROR_CODES.has(error)
              ? `wallet error: ${error}`
              : "wallet error",
          ctx,
          null,
        );
        p.resultAt = Date.now();
        p.trace.push({ t: Date.now(), step: "Wallet returned an error response; no reason is stored (PV5)" });
      } else
        p.trace.push({
          t: Date.now(),
          step: `Wallet returned an error response on fetch ${branch.index} of ${p.branches.fetchCount}; only that fetch is closed, the presentation stays open (no reason is stored, PV5)`,
        });
    }
    return { redirect_uri: `${cfg.publicBase}/p/${pid}` };
  };
  /** Sonuç sahiplik kanıtından geçti mi: SD-JWT KB-JWT / mdoc cihaz imzası (A6), ZK ispatı (Z1), yalnız takma ad (P1). */
  const holderBound = (r: VerificationResult) => r.checks_performed.some((s) => s === "A6" || s === "Z1" || s === "P1");

  // Şifreli yanıt → doğrulama · ya da OpenID4VP 1.0 §8.4 hata yanıtı (`error` + `state`: kişi reddetti, PV5)
  app.post("/vp/response", async (req, reply) => {
    const body = req.body as { response?: string; error?: string; state?: string };
    if (!body.response && typeof body.error === "string") {
      // Şifresiz hata yanıtı `kid` taşımaz; sunum ve çekim dalı `state` ile bulunur (ADR-0067: `state` dal başına, QR'da yok).
      if (typeof body.state !== "string" || !body.state)
        return reply.code(400).send({ error: "invalid_request", error_description: "state missing" });
      const hit = presentations.byState(body.state);
      if (!hit || hit.p.req.expiresAt < nowSec())
        return reply.code(400).send({ error: "invalid_request", error_description: "unknown presentation" });
      const { p, branch } = hit;
      const pid = p.req.presentationId;
      // Hız sınırı ÇEKİM DALI başına (kontrol 2026-11-03): `state` yalnız o dalın istek nesnesinde geçti; başka dala sel gerçek
      // cüzdanın dalını durdurmaz
      if (rateLimited(ctx.limits.vpResponse, `b:${pid}.${branch.branchId}`, reply)) return reply;
      // Bir yanıt doğrulanırken gelen ret sonucu çeviremez: kabul tek yönlü durum değişikliğidir (PV10, §10.1). Kilit dal başınadır
      // (2026-11-04): ret yalnız kendi dalının yanıtı işlenirken ya da sunumu bütünüyle kapatacakken (tek çekim) başka bir yanıt
      // işlenirken bekletilir. Ret eşzamanlıdır (await yok). Kapanmış dala ikinci ret 200 (değişiklik yok).
      if (p.branches.declineBlocked(branch))
        return reply.code(400).send({ error: "invalid_request", error_description: "a response is being processed" });
      return declineBranch(p, pid, branch, body.error);
    }
    const jwe = body.response;
    if (!jwe) return reply.code(400).send({ error: "invalid_request" });
    const kid = responseKidOf(jwe);
    const pid = kid?.presentationId ?? "";
    const p = presentations.get(pid);
    if (!p) return reply.code(400).send({ error: "invalid_request", error_description: "unknown presentation" });
    if (p.branches.used)
      return reply.code(400).send({ error: "invalid_request", error_description: "nonce already used (PV10)" });
    if (p.req.expiresAt < nowSec())
      return reply.code(400).send({ error: "invalid_request", error_description: "request expired" });
    // ADR-0067: cihazlar arası yanıt bir çekim dalının anahtarına şifrelenmiş olmalı; dalsız `kid` (ilk istek nesnesi üretilmez),
    // bilinmeyen, atılmış ya da kapanmış dal sunuma dokunmaz (deneme sayılmaz — RQ4). Ucuz 400, kova harcamaz.
    let branch: Branch | undefined;
    if (kid?.path === "cross_device") {
      branch = kid.branchId !== undefined ? p.branches.get(kid.branchId) : undefined;
      if (!branch)
        return reply.code(400).send({ error: "invalid_request", error_description: "unknown request object" });
    }
    // Dalsız DC API yolu (kontrol 2026-11-10): `kid` (`enc-dc-<sunum>`) sunum kimliğinden türediği için QR'ı gören herkes
    // yazabilir. Sunumda DC API nesnesi yoksa ucuz 400 (kova ve kilit harcanmaz); varsa yanıt ÖNCE çözülür — yalnız DC API isteğini
    // alan (sayfanın kökenindeki cüzdan) şifreleyebilir — kova ve kilit ancak çözülen yanıt için harcanır. Aksi hâlde yakındaki
    // biri çöp yanıtlarla sunumun tek kovasını doldurup sayfadan gelen gerçek yanıtı 429'a / "işleniyor"a düşürebilirdi.
    let preOpened: OpenedResponse | undefined;
    if (!branch) {
      if (!p.req.dcApiRequest)
        return reply.code(400).send({ error: "invalid_request", error_description: "unknown request object" });
      try {
        preOpened = await openPresentationResponse<Branch>(
          jwe,
          p.req,
          `${cfg.publicBase}/vp/response`,
          () => undefined,
        );
      } catch {
        return reply.code(400).send({ error: "invalid_request", error_description: "response could not be decrypted" });
      }
    }
    // Hız sınırı çözme işinden önce, ÇEKİM DALI başına (kontrol 2026-11-03; önceki tur sunum başınaydı): QR'ı gören biri
    // kendi dalına sel göndererek gerçek cüzdanın dalını 429'a düşüremez. Dalsız DC API yolunda kova sunum başınadır ve yalnız
    // çözülebilen yanıt harcar (yukarıda). Bilinmeyen kimlikler jeton harcamaz (güvenlik turu 2026-10-19).
    if (rateLimited(ctx.limits.vpResponse, branch ? `b:${pid}.${branch.branchId}` : `p:${pid}`, reply)) return reply;
    // Tek kullanım kilidi ÇÖZMEDEN ÖNCE (PV10), DAL BAŞINA (2026-11-04): aynı dala eşzamanlı ikinci yanıt ya da ret işlenmez,
    // işlenen dal atılmaz; başka dalın (ör. QR'ı gören birinin) yavaş yanıtı gerçek cüzdanın yanıtını bekletmez. Dalsız DC API
    // yolunun kilidi sunum başınadır. Kabul `tryConsume` ile atomiktir (eşzamanlı iki geçerli yanıttan yalnız ilki).
    const lock = p.branches.begin(branch);
    if (lock !== "ok")
      return reply.code(400).send({
        error: "invalid_request",
        error_description:
          lock === "busy"
            ? "a response is being processed"
            : lock === "used"
              ? "nonce already used (PV10)"
              : lock === "gone"
                ? "unknown request object"
                : branch?.closed === "declined"
                  ? "this request was declined"
                  : "this request is closed",
      });
    try {
      return await handleEncryptedResponse(p, pid, jwe, reply, branch, preOpened);
    } finally {
      p.branches.end(branch);
    }
  });
  type OpenedResponse = Awaited<ReturnType<typeof openPresentationResponse<Branch>>>;
  async function handleEncryptedResponse(
    p: Presentation,
    pid: string,
    jwe: string,
    reply: FastifyReply,
    branch: Branch | undefined,
    preOpened?: OpenedResponse,
  ) {
    // Sunum yalnız sahiplik kanıtı geçince TÜKETİLİR (SPEC-PROTO-0002 §10.1): state uyuşmazlığı, boş vp_token ve A1–A6 başarısızlığı
    // sunumu kapatmaz (deneme sayılır, `failedAttempt`); çözülemeyen gövde deneme bile sayılmaz (yalnız istek nesnesini alan
    // şifreleyebilir — ADR-0067 RQ4). Sunum kimliği QR'da açık olduğundan aksi hâlde yakındaki biri gerçek kullanıcının sunumunu
    // "reddedildi"ye düşürebilirdi.
    // 0.6.0: iki yol, iki anahtar — QR / bağlantının yanıtı cihazlar arası (response_uri; çekim dalının anahtarı), sayfanın ilettiği
    // yanıt DC API (köken) kurallarıyla doğrulanır; hangisi önce gelirse sunumu tamamlar, öteki tek kullanım kuralıyla düşer (PV10)
    let opened: OpenedResponse;
    try {
      opened =
        preOpened ??
        (await openPresentationResponse<Branch>(jwe, p.req, `${cfg.publicBase}/vp/response`, (id) =>
          branch && branch.branchId === id ? branch : undefined,
        ));
    } catch {
      return reply.code(400).send({ error: "invalid_request", error_description: "response could not be decrypted" });
    }
    // Çözme sürerken sunum ya da dal kapandıysa (başka yol, süre) bu yanıt işlenmez (tek yönlü durum, PV10)
    if (!p.branches.isOpen(branch))
      return reply.code(400).send({ error: "invalid_request", error_description: "nonce already used (PV10)" });
    // Dalın `nonce`'u (DC API yolunda sunumun kendi nonce'u; DC API nesnesi dal değildir)
    const nonce = branch?.nonce ?? p.req.nonce;
    // `state` eşitliği sabit süreli: dalda SHA-256 özetiyle (dal `state`'in kendisini tutmaz), DC API'de sunumun `state`'iyle
    const stateIs = (s: string | undefined) =>
      s !== undefined && (branch ? p.branches.stateMatches(branch, s) : sameSecret(s, p.req.state));
    if (opened.kind === "error") {
      // ADR-0067 K2: şifreli ret şifresizle aynı işlenir; DC API'de ret sayfaya döner (yanıt ucuna gelmez)
      if (!branch)
        return reply
          .code(400)
          .send({ error: "invalid_request", error_description: "error responses are not sent on this path" });
      if (!stateIs(opened.state)) return failedAttempt(p, pid, reply, null, "state mismatch", branch);
      if (p.branches.declineBlocked(branch, { holdingLock: true }))
        return reply.code(400).send({ error: "invalid_request", error_description: "a response is being processed" });
      return declineBranch(p, pid, branch, opened.error);
    }
    const dec = opened.response;
    let mine = false; // sunumu BU yanıt mı tamamladı (eşzamanlı başka dal önce tamamlamış olabilir)
    // E4/AP9: doğrulama hattının denetim kaydı hemen yazılmaz — servis sonucu takma ad denetimiyle değiştirebilir. Kayıt, dönen
    // (saklanan) sonuçla AYNI çıktıyla ve her çıkışta tam bir kez yazılır (`flushAudit`).
    let pendingAudit: AuditEntry | undefined;
    const flushAudit = (final?: Pick<AuditEntry, "outcome" | "failed_step">) => {
      if (!pendingAudit) return;
      const e = { ...pendingAudit, ...final };
      pendingAudit = undefined;
      ctx.audit(e);
    };
    try {
      const stateMatched = stateIs(dec.state);
      p.trace.push({
        t: Date.now(),
        step: `Response decrypted (JWE ECDH-ES/${jweEnc(jwe)}${opened.path === "dc_api" ? ", via browser Digital Credentials API" : ", cross-device"})`,
        detail: `state ${stateMatched ? "matched" : dec.state === undefined && opened.path === "dc_api" ? "absent (DC API)" : "MISMATCH"}`,
      });
      // OpenID4VP 1.0 Ek A.2: `state` DC API için tanımlı değil — cüzdan yanıtta göndermeyebilir (doğrulayıcı bekleyemez). Bu yolda
      // sunuma bağlama yanıt şifrelemesinin anahtarı (`kid`), `nonce` ve köken (`expected_origins` / SessionTranscript) ile yapılır.
      // Gönderildiyse yine eşleşmeli. Cihazlar arası yolda `state` zorunlu kalır ve çekim dalının `state`'idir (ADR-0067).
      const stateOk = stateMatched || (opened.path === "dc_api" && dec.state === undefined);
      if (!stateOk) return failedAttempt(p, pid, reply, null, "state mismatch", branch);
      // ARF tartışması #775 (belge havuzlama): aynı yanıttaki iki belgenin aynı kişiye ait olduğu bugünkü standart araçlarla
      // kanıtlanamaz (cihaz anahtarları birbirine bağlı değil). Bu servis bu yüzden sunum başına TEK belge doğrular (+ isteğe bağlı
      // takma ad); politikada ikinci belge varsa sessizce yalnız ilkini doğrulamaz, kapalı kalır (SPEC-API-0001 §1.5).
      if (p.policy.credentials.length > 1)
        return failedAttempt(p, pid, reply, null, "multi-credential policies are not supported (#775)", branch);
      const pc = p.policy.credentials[0];
      const pres = pc ? dec.vp_token[pc.id]?.[0] : undefined;
      if (pc && !pres) return failedAttempt(p, pid, reply, null, `${pc.id} missing in vp_token`, branch);
      // ADR-0031 PS5: takma ad — imza, aud, nonce, site, iptal edilmemiş cüzdan örneği (WIA). Değer yalnız claims'e (HV3).
      const checkPseudonym = async () => {
        const tok = dec.vp_token[PSEUDONYM_QUERY_ID]?.[0];
        const ps = tok
          ? await verifyPseudonym({
              token: tok,
              aud: cfg.clientId,
              nonce,
              // ADR-0034: takma ad sitenin kalıcı kimliğine (alan adı) bağlı; client_id sertifika yenilenince değişir
              rpKey: ctx.trust().relyingParty(p.owner ?? cfg.clientId)?.dns_name ?? p.owner ?? cfg.clientId,
              trust: ctx.trust(),
              walletStatusOf: ctx.walletStatusOf, // ADR-0031 PS5: iptal edilmemiş cüzdan
              // Gerçek ağda iptal girişi olmayan WIA ile takma ad kabul edilmez (iptal edilemeyen birimin takma adı kalıcı bir
              // giriş anahtarı olurdu); sandbox'ta genel kanıt kabul edilir (kontrol 2026-11-10)
              clientStatus: (cfg.network ?? "production") === "production" ? "required" : "optional",
              now: nowSec(),
            })
          : { ok: false as const, reason: "pseudonym missing in vp_token", indeterminate: false };
        p.trace.push({
          t: Date.now(),
          step: ps.ok
            ? "Site pseudonym verified (signature, audience, nonce, wallet instance)"
            : "Site pseudonym rejected",
          detail: ps.ok ? undefined : ps.reason,
        });
        return ps;
      };
      // ADR-0031: yalnız takma adla giriş (belge yok). Takma ad bu sunumun TEK sahiplik kanıtıdır: sunum tüketilmeden ÖNCE
      // denetlenir (denetim turu D3-2; önce sunum tüketiliyor, takma ad sonra denetleniyordu — boş yanıt sunumu bitirebilirdi).
      // Geçmeyen takma ad deneme sayılır (sunum açık kalır); P1 yalnız denetim geçince `checks_performed`'e girer.
      let out: { result: VerificationResult; claims: Record<string, unknown> | null };
      if (!pc) {
        const ps = await checkPseudonym();
        if (!p.branches.isOpen(branch))
          return reply.code(400).send({ error: "invalid_request", error_description: "nonce already used (PV10)" });
        if (!ps.ok)
          return failedAttempt(p, pid, reply, "P1", ps.reason, branch, ps.indeterminate ? "INDEXER_STALE" : null, () =>
            ctx.audit({
              verification_id: `vrf_${pid.slice(4)}`,
              outcome: ps.indeterminate ? "INDETERMINATE" : "REJECTED",
              failed_step: "P1",
              disclosed: [],
              ts: nowSec(),
            }),
          );
        out = { result: pseudonymOnlyResult(pid, ctx), claims: { pseudonym: ps.pseudonym } };
        pendingAudit = {
          verification_id: out.result.verification_id,
          outcome: "ACCEPTED",
          failed_step: null,
          disclosed: [],
          ts: nowSec(),
        };
      } else
        out = await verifyPresentation({
          presentation: pres!,
          // OpenID4VP 1.0 Ek A.4: DC API'de sunumun hedefi `origin:` + köken — imzalı istekte de (SPEC-PROTO-0002 §7.1);
          // cihazlar arası yolda client identifier (PV7)
          aud: opened.path === "dc_api" && p.dcApiOrigin ? `origin:${p.dcApiOrigin}` : cfg.clientId,
          nonce,
          // D-CRED-5: format politikadan; mdoc SessionTranscript'i yanıtın geldiği yola göre (response_uri ya da köken)
          format: pc.format,
          ...opened.binding,
          policy: p.policy,
          policyCredentialId: pc.id,
          trust: ctx.trust(),
          statusCache: ctx.statusCache,
          rootCertsDer: ctx.rootDer(),
          // E3 (AP6, ADR-0017 K7/HV6): açıklanan alanlar sunumu açan (asıl) RP'nin kayıtlı kapsamıyla sınırlı — aracının değil;
          // ADR-0110 IU4: aracılı sunumda yalnız bu aracıya bağlı kullanımlar
          ...scopePathOf(ctx, p.owner),
          allowLocalIssuerUrls: !cfg.publicBase.startsWith("https://"), // yalnız yerel geliştirme
          // SPEC-CRED-0003 §9.1 / T1: yalnız sandbox'taki OpenID uyum öz-testi politikası (test aracının liste adresi her testte yeni)
          ...(statusFetchOnDemandFor(cfg.network, p.policy) ? { statusFetchOnDemand: { timeoutMs: 4000 } } : {}),
          now: nowSec(),
          verificationId: `vrf_${pid.slice(4)}`,
          audit: (e) => {
            pendingAudit = e;
          },
          zk: ctx.zk, // ADR-0032: mso_mdoc_zk için arka uç (yerel varsa o, yoksa WASM)
        });
      // doğrulama sürerken sunum başka yoldan kapandıysa (ör. Ek C yanıtı) bu yanıt sonucu ezmez (tek yönlü durum, PV10)
      if (!p.branches.isOpen(branch)) {
        flushAudit();
        return reply.code(400).send({ error: "invalid_request", error_description: "nonce already used (PV10)" });
      }
      // Sahiplik kanıtına ulaşmayan sonuç (A1–A6 / Z1 reddi ya da doğrulayıcı tarafı ZK eksiği) sunumu tüketmez
      if (!holderBound(out.result)) {
        return failedAttempt(
          p,
          pid,
          reply,
          out.result.failed_step,
          out.result.failed_reason ?? out.result.outcome,
          branch,
          out.result.outcome === "INDETERMINATE" ? out.result.indeterminate_reason : null,
          flushAudit,
        );
      }
      // sahiplik kanıtı geçti: sunum bu yanıtla tamamlanır (B–E sonucu ne olursa olsun; PV10) — atomik: eşzamanlı başka dal önce
      // tamamladıysa bu yanıt kabul edilmez
      if (!p.branches.tryConsume()) {
        flushAudit();
        return reply.code(400).send({ error: "invalid_request", error_description: "nonce already used (PV10)" });
      }
      mine = true;
      // ADR-0056 K9: geçiş kartı yalnız verifyPresentation'ın kendi kabul çıktısından (aşağıda `out` yeniden kurulabilir)
      const verified = out;
      // Belge + takma ad: belge sahiplik kanıtıyla tüketildi; takma ad sonucu değiştirebilir. Başarısız takma ad, DOĞRULANAMADI da
      // olsa P1 adımında düşer (denetim turu D3-8: `failed_step: null` yalnız iç hataya ayrılmıştır, SPEC-API-0001 §1.3/§2.3)
      if (pc && p.policy.pseudonym && out.result.outcome === "ACCEPTED") {
        const ps = await checkPseudonym();
        if (ps.ok) out = { ...out, claims: { ...(out.claims ?? {}), pseudonym: ps.pseudonym } };
        else
          out = {
            result: {
              ...out.result,
              outcome: ps.indeterminate ? "INDETERMINATE" : "REJECTED",
              failed_step: "P1",
              failed_reason: ps.reason,
              indeterminate_reason: ps.indeterminate ? "INDEXER_STALE" : null,
            },
            claims: null,
          };
      }
      // denetim kaydı saklanan sonuçla aynı çıktıyı taşır (takma ad denetimi sonucu değiştirdiyse onunkini)
      flushAudit({ outcome: out.result.outcome, failed_step: out.result.failed_step });
      p.result = out.result;
      p.claims = out.claims;
      p.resultAt = Date.now();
      p.trace.push({
        t: Date.now(),
        step: `Verification: ${out.result.outcome}`,
        detail: out.result.failed_step
          ? `${out.result.failed_step}: ${out.result.failed_reason}`
          : `${out.result.checks_performed.length} checks passed`,
      });
      const extra: Record<string, unknown> = {};
      if (out.result.outcome === "ACCEPTED") {
        if (p.policy.proximity && pres) {
          // ADR-0012 B: politika geçiş kartı istiyorsa kabulde pass_grant ver (kişisel veri yok). a3/WL13: cüzdan ayrı kart
          // anahtarı kanıtı (`pass_key`) gönderdiyse kart ona bağlanır; yoksa holder anahtarına. Kanıt geçersizse kart
          // VERİLMEZ ama sunum kabulü bozulmaz: yanıtta `pass: { issued: false, reason }`.
          let g: Awaited<ReturnType<typeof ctx.passes.issue>> | null = null;
          try {
            g = await ctx.passes.issue({
              verified,
              presentationId: pid,
              policy: p.policy.proximity,
              ...(typeof dec.pass_key === "string" ? { passKey: { jws: dec.pass_key, nonce } } : {}),
            });
          } catch {
            extra.pass = { issued: false, reason: "invalid_pass_key" };
            p.trace.push({ t: Date.now(), step: "Access pass not issued", detail: "invalid pass_key proof" });
          }
          if (g) {
            extra.pass_grant = g.jws;
            extra.pass = { issued: true };
            p.trace.push({
              t: Date.now(),
              step: "Access pass issued (pass_grant)",
              detail: `${g.record.passId} · group ${g.record.terminalGroup} · ${p.policy.proximity.valid_days} days`,
            });
            ctx.audit({ event: "pass.issued", pass_id: g.record.passId, terminal_group: g.record.terminalGroup });
          }
        }
      }
      // Aynı cihaz akışı: cüzdan bu adresi tarayıcıda açar; durum jetonu (ve kabulde kontrol görünümü anahtarı) yalnızca bu
      // yanıtla (şifreli yanıtı gönderen cüzdana) gider
      return { redirect_uri: walletRedirectUri(p, pid, out.result.outcome), ...extra };
    } catch (e) {
      // beklenmeyen hata (bozuk gövde vb.): sahiplik kanıtına ulaşmadıysa deneme; ulaştıysa sunum kapanır. Sunumu başka bir yanıt
      // tamamladıysa onun sonucu ezilmez
      // İstisna iletisi sonuca, yanıta ve ize girmez (kişisel veri / iç ayrıntı taşıyabilir — AP3); yalnız hata türü
      const kind = e instanceof Error ? e.name : typeof e;
      if (!mine) {
        if (!p.branches.used)
          return failedAttempt(
            p,
            pid,
            reply,
            null,
            `response could not be processed (${kind})`,
            branch,
            null,
            flushAudit,
          );
        flushAudit();
        return reply.code(400).send({ error: "invalid_request", error_description: "nonce already used (PV10)" });
      }
      // Sunum tüketildikten sonraki beklenmeyen hata belgenin kusuru değildir: RED değil DOĞRULANAMADI (AP2, §2.3). Doğrulama
      // hattının bekleyen kaydı yazılmaz; yerine bu sonucun kaydı yazılır (kayıt ile sonuç ayrışmaz).
      // Neden değeri: kapalı kümede "iç hata" yoktur; SPEC-API-0001 §2.3'ün beklenmeyen istisna kuralı uygulanır — hata doğrulama
      // hattının sonundaki (E) katmanda ya da sonrasında olduğundan o katmanın değeri `INDEXER_STALE`. Ayırt edici olan
      // `failed_step: null` + `failed_reason` ("internal error after verification …"): liste bayatlığında `failed_step` doludur.
      pendingAudit = undefined;
      p.trace.push({ t: Date.now(), step: "Response could not be processed", detail: `internal error (${kind})` });
      p.result = closedResult(pid, `internal error after verification (${kind})`, ctx, null, "INDEXER_STALE");
      p.claims = null;
      p.resultAt = Date.now();
      return reply.code(400).send({ error: "invalid_request" }); // AP5: doğrulama SONUCU değil, istek biçimi hatası
    }
  }

  // ISO/IEC 18013-7 Ek C (`org-iso-mdoc`): sayfanın ilettiği HPKE şifreli DeviceResponse → doğrulama (sunum kimliği adreste;
  // şifreli yanıtta kimlik yok). Açılamayan yanıt sunumu tüketmez (/vp/response ile aynı kural).
  app.post("/vp/dc-mdoc/:id", { bodyLimit: DC_MDOC_BODY_LIMIT }, async (req, reply) => {
    const pid = (req.params as { id: string }).id;
    const p = presentations.get(pid);
    if (!p || !p.mdocDc)
      return reply.code(400).send({ error: "invalid_request", error_description: "unknown presentation" });
    if (p.branches.used)
      return reply.code(400).send({ error: "invalid_request", error_description: "nonce already used (PV10)" });
    if (p.req.expiresAt < nowSec())
      return reply.code(400).send({ error: "invalid_request", error_description: "request expired" });
    // Çözme (base64, CBOR, HPKE) eşzamanlı ve kimlik doğrulamasız: istemci başına kova çözmeden ÖNCE (sunum başına kova
    // aşağıda, yalnız çözülen yanıt için — çöp gövde gerçek sayfanın kovasını doldurmasın)
    if (rateLimited(ctx.limits.dcMdocOpen, clientKeyOf(req, cfg.clientKeyHeader), reply)) return reply;
    const response = (req.body as { response?: unknown } | undefined)?.response;
    let opened: ReturnType<typeof openMdocDcApiResponse>;
    try {
      opened = openMdocDcApiResponse(response, p.mdocDc);
    } catch {
      return reply.code(400).send({ error: "invalid_request", error_description: "response could not be decrypted" }); // RQ4: deneme sayılmaz
    }
    // dalsız yol: kova sunum başına, yalnız ÇÖZÜLEN yanıt harcar (kontrol 2026-11-10 — sunum kimliği adreste açık; çöp gövde
    // sunumun kovasını dolduramaz)
    if (rateLimited(ctx.limits.vpResponse, `p:${pid}`, reply)) return reply;
    p.trace.push({
      t: Date.now(),
      step: "Response decrypted (HPKE P-256/AES-128-GCM, ISO/IEC 18013-7 Annex C, via browser Digital Credentials API)",
    });
    if ("refused" in opened) {
      // cüzdan belge vermedi (ISO 18013-5 DeviceResponse status): kişinin reddi — sunum kapanır, neden saklanmaz (PV5). İşlenmekte
      // olan bir yanıt varken ret sonucu çeviremez (PV10)
      if (p.branches.busy || !p.branches.tryConsume())
        return reply.code(400).send({ error: "invalid_request", error_description: "a response is being processed" });
      p.result = closedResult(pid, "the wallet returned no document", ctx, null);
      p.resultAt = Date.now();
      p.trace.push({ t: Date.now(), step: "Wallet declined" });
      // RQ3: retin `redirect_uri`'si durum jetonu taşımaz (sayfa jetonu zaten tutar; ret veriye ya da sonuca erişim vermez)
      return { redirect_uri: `${cfg.publicBase}/p/${pid}` };
    }
    // dalsız yol (DC API): kilit ve deneme sınırı sunum başına (RQ6)
    if (p.branches.begin() !== "ok")
      return reply.code(400).send({ error: "invalid_request", error_description: "a response is being processed" });
    let out: Awaited<ReturnType<typeof verifyPresentation>>;
    let pendingAudit: AuditEntry | undefined;
    const flushAudit = () => {
      if (pendingAudit) ctx.audit(pendingAudit);
      pendingAudit = undefined;
    };
    try {
      out = await verifyPresentation({
        presentation: opened.presentation,
        aud: cfg.clientId,
        nonce: p.req.nonce,
        format: "mso_mdoc",
        sessionTranscript: p.mdocDc.sessionTranscript,
        policy: p.policy,
        policyCredentialId: p.mdocDc.policyCredentialId,
        trust: ctx.trust(),
        statusCache: ctx.statusCache,
        rootCertsDer: ctx.rootDer(),
        ...scopePathOf(ctx, p.owner), // E3: asıl RP'nin kapsamı (ADR-0017 K7/HV6), isteğin yolundaki kullanımlar (ADR-0110 IU4)
        allowLocalIssuerUrls: !cfg.publicBase.startsWith("https://"),
        now: nowSec(),
        verificationId: `vrf_${pid.slice(4)}`,
        // kayıt ertelenir: deneme sınırıyla kapanan sunumda yalnız kapanış kaydı yazılır (`failedAttempt`)
        audit: (e) => {
          pendingAudit = e;
        },
      });
    } finally {
      p.branches.end();
    }
    if (p.branches.used) {
      flushAudit();
      return reply.code(400).send({ error: "invalid_request", error_description: "nonce already used (PV10)" });
    }
    // sahiplik kanıtına (cihaz imzası, A6) ulaşmayan yanıt sunumu tüketmez (/vp/response ile aynı kural)
    if (!holderBound(out.result))
      return failedAttempt(
        p,
        pid,
        reply,
        out.result.failed_step,
        out.result.failed_reason ?? out.result.outcome,
        undefined,
        out.result.outcome === "INDETERMINATE" ? out.result.indeterminate_reason : null,
        flushAudit,
      );
    flushAudit();
    if (!p.branches.tryConsume())
      return reply.code(400).send({ error: "invalid_request", error_description: "nonce already used (PV10)" });
    p.result = out.result;
    p.claims = out.claims;
    p.resultAt = Date.now();
    p.trace.push({
      t: Date.now(),
      step: `Verification: ${out.result.outcome}`,
      detail: out.result.failed_step
        ? `${out.result.failed_step}: ${out.result.failed_reason}`
        : `${out.result.checks_performed.length} checks passed`,
    });
    return { redirect_uri: walletRedirectUri(p, pid, out.result.outcome) };
  });

  // 4.2 / 4.3
  app.get("/presentations/:id", async (req, reply) => {
    const p = presentations.get((req.params as { id: string }).id);
    if (!p) return reply.code(404).send({ error: "not_found" });
    const st = (req.query as { st?: string }).st ?? (req.headers["x-tamga-status-token"] as string | undefined);
    if (st !== undefined && !req.headers.authorization) {
      if (!sameSecret(st, p.statusToken)) return reply.code(404).send({ error: "not_found" });
      return statusView(p); // K4: tarayıcı yalnızca durumu görür
    }
    if (!(await mayRead(p, req.headers.authorization, reply))) return reply;
    return p.result ?? pendingView(p);
  });
  app.get("/presentations/:id/claims", async (req, reply) => {
    const p = presentations.get((req.params as { id: string }).id);
    if (!p) return reply.code(404).send({ error: "not_found" });
    if (!(await mayRead(p, req.headers.authorization, reply))) return reply;
    if (!p.result) return { claims: null };
    const c = presentations.takeClaims(p);
    // Denetim turu D3-5: değer okuması denetim kaydına düşer — değer, alan adı ve kişi bilgisi YOK (AP3/AP4); yalnız olay, doğrulama
    // kimliği, politika ve değerin verilip verilmediği
    ctx.audit({
      event: "claims.read",
      verification_id: p.result.verification_id,
      policy: p.policy.policy_id,
      released: c !== "gone" && c !== null,
    });
    if (c === "gone") return reply.code(410).send({ error: "claims_gone" }); // K3: bir kez, ≤ 5 dk
    return { claims: c };
  });

  // HTML: bekleme / sonuç / kontrol görünümü
  app.get("/p/:id", async (req, reply) => {
    const id = (req.params as { id: string }).id;
    const p = presentations.get(id);
    if (!p)
      return reply
        .code(404)
        .type("text/html")
        .send(notFoundPage(langOf(req.headers["accept-language"])));
    reply.type("text/html");
    const lang = langOf(req.headers["accept-language"]);
    const q = req.query as { show?: string; st?: string };
    // ADR-0012 C: kontrol görünümü kendi anahtarıyla (5 dk). Anahtar cüzdanın `redirect_uri`'sinde durum jetonuyla birlikte gelir:
    // süresi geçince adres durum jetonuyla olağan sonuç sayfasına düşer; jetonsuz eski anahtar 410
    if (q.show !== undefined && p.result) {
      if (presentations.showAllowed(p, q.show))
        return checkPage(lang, p, p.result, id, ctx.trust().relyingParty(cfg.clientId)?.dns_name ?? cfg.clientId);
      if (q.st === undefined || !sameSecret(q.st, p.statusToken)) return reply.code(410).send(expiredPage(lang));
    }
    // ADR-0017 HV1/HV2: sahibi olan sunumda ayrıntı (QR + durum jetonlu bekleme, sonuç, iz) yalnızca durum jetonuyla ya da
    // sahibin beyanıyla; sunum kimliği QR'da açık olduğundan kimliği bilen herkes yalnızca nötr durumu görür
    const full =
      !p.owner ||
      (q.st !== undefined && sameSecret(q.st, p.statusToken)) ||
      (await isOwner(p, req.headers.authorization));
    if (!full) return statusOnlyPage(lang, !!p.result);
    if (!p.result) return pendingPage(lang, p, id, await QRCode.toDataURL(p.req.qrPayload, { margin: 1, width: 280 }));
    return resultPage(lang, p, p.result, id, !cfg.requireRpAuth && !p.owner);
  });
}

/**
 * ADR-0110 (IU4, IU6): sunumun yolu — kapsam denetimlerinin (AP6, E3) ve kayıt sertifikası seçiminin ortak girdisi. Sunumu
 * kendimiz açıyorsak (sahip yok ya da biziz) istek aracısızdır: kendi kaydımız, aracı yok. Başka bir doğrulayıcı adına açıyorsak
 * (`tamga_on_behalf_of`) `rp` asıl doğrulayıcının kaydıdır ve yalnız BİZE (kendi `dns_name`'imize) bağlı kullanımları sayılır.
 * Kendi kaydımız listede çözülemiyorsa aracılı sunumda kapsam hesaplanamaz: `rp: null` (kapalı güvenli — AP6
 * `policy_exceeds_scope`, E3 "relying party not registered"); aracısız sayıp asıl doğrulayıcının doğrudan kullanımlarını açmayız.
 * Aynı kapalı sonuç, kendi kaydımız ACTIVE değilse ya da ilişki iki kayıtta karşılıklı yazılı değilse de verilir (ADR-0017 K7:
 * `uses_intermediaries` ↔ `served_relying_parties`; cüzdanın `checkRp` kuralının doğrulayıcı tarafındaki karşılığı) — listede
 * ilişkisi kalkmış ya da askıya alınmış bir aracı, asıl doğrulayıcının aracılı kapsamını kullanamaz.
 */
export function scopePathOf(
  ctx: VerifyContext,
  owner: string | undefined,
): { rp: ReturnType<ReturnType<VerifyContext["trust"]>["relyingParty"]>; viaIntermediary?: string } {
  const trust = ctx.trust();
  const self = ctx.cfg.clientId;
  if (!owner || owner === self) return { rp: trust.relyingParty(self) };
  const mine = trust.relyingParty(self);
  const viaIntermediary = mine?.dns_name;
  if (!mine || !viaIntermediary || mine.status !== "ACTIVE") return { rp: null };
  const rp = trust.relyingParty(owner);
  const mutual =
    !!rp?.dns_name &&
    (rp.uses_intermediaries ?? []).includes(viaIntermediary) &&
    (mine.served_relying_parties ?? []).includes(rp.dns_name);
  if (!mutual) return { rp: null };
  return { rp, viaIntermediary };
}

/**
 * Sunum oluştur (HTTP ucu ve örnek site ortak). `owner`: sunumu açan RP; kapsam denetimi onun kaydına göre (AP6/K2);
 * aracıysak istek nesnesi `tamga_on_behalf_of` taşır (K7).
 */
export async function createPresentation(
  ctx: VerifyContext,
  policy: Policy,
  owner?: string,
  dcApiOrigin?: string,
  /** bellek payı (`PresentationStore`): verilmezse sahibin payı */
  quotaKey?: string,
): Promise<{ p: Presentation } | { error: string; detail?: unknown }> {
  const { cfg } = ctx;
  // ADR-0110 IU4: kapsam ve kayıt sertifikası isteğin yoluna göre — aracılı sunumda yalnız bu aracıya bağlı kullanımlar
  const { rp: rpRec, viaIntermediary } = scopePathOf(ctx, owner);
  const viol = policyScopeViolations(policy, rpRec, undefined, viaIntermediary);
  if (viol.length) return { error: "policy_exceeds_scope", detail: viol }; // AP6
  const content = {
    signer: ctx.signer,
    // ADR-0032: ZK sorgusu imzalı listedeki etkin devreleri önerir (ZK2)
    dcql: dcqlFromPolicy(policy, { zkCircuits: ctx.trust().zkCircuits?.() ?? [] }),
    responseUri: `${cfg.publicBase}/vp/response`,
    onBehalfOf: owner,
    passGrantOffered: !!policy.proximity, // a3/WL13: cüzdan geçiş kartı için ayrı anahtar hazırlar
    // ADR-0026 K4: isteğin kullanımının kayıt sertifikası (varsa; istek başına tek — RPRC_19) verifier_info ile; belge istemeyen
    // (yalnız takma ad) istekte kaydın geçerli kullanımlarından birininki (2026-12-04)
    registrationCert: registrationCertFor(
      cfg.trustDist,
      owner ?? cfg.clientId,
      registrationPicksFor(policy, rpRec, undefined, viaIntermediary),
    ),
    // 0.8.9: istekteki adresler https; yerel / özel ağ yayın adresinde (geliştirme, LAN sahneleri) http. Gerçek ağda TAMGA_LIVE=1
    // kilidi yayın adresini zaten https'e zorlar — bu izin orada hiçbir adresi açmaz.
    allowLocalDevHost: true,
  };
  const pr = await createPresentationRequest({
    ...content,
    requestUriBase: `${cfg.publicBase}/vp/req`,
    // OpenID4VP 1.0 §5.10: /vp/req/:id GET ve POST sunar; POST çeken cüzdanın wallet_nonce'u istek nesnesine yazılır
    requestUriMethod: "post",
    ...(dcApiOrigin ? { dcApi: { expectedOrigins: [dcApiOrigin] } } : {}),
    // ADR-0067 K1: cihazlar arası istek nesnesi sunumla üretilmez — `request_uri`'nin her çekimi aynı içerikle yeni bir dal
    // (taze state, nonce, şifreleme anahtarı); DC API nesnesi ayrı yoldur ve sayfaya gider
  });
  const p = ctx.presentations.create(
    pr,
    policy,
    {
      t: Date.now(),
      step: "Presentation opened (signed request objects are issued per fetch: JAR, ES256, x5c=rp-verify)",
      detail: `client_id ${cfg.clientId}${owner && owner !== cfg.clientId ? ` · adına: ${owner}` : ""} · DCQL ${policy.credentials.map((c) => c.id).join(",")}`,
    },
    owner,
    new BranchSet({
      registry: ctx.presentations.registry,
      presentationId: pr.presentationId,
      expiresAt: pr.expiresAt,
      content,
      // ADR-0101 BD1: sayfaya giden dalsız istek (DC API; Ek C isteği de yalnız bu durumda üretilir) gerçekten üretildiyse QR
      // dalının reddi ya da deneme sınırı yalnız o dalı kapatır — QR'ı gören biri tarayıcıdan yürüyen sunumu bozamaz
      branchlessPath: !!pr.dcApiRequest,
    }),
    quotaKey,
  );
  if (dcApiOrigin) {
    p.dcApiOrigin = dcApiOrigin;
    // ISO/IEC 18013-7 Ek C: tek mdoc belgesi isteyen, takma adsız ve geçiş kartsız politikada ikinci DC API isteği
    if (
      policy.credentials.length === 1 &&
      policy.credentials[0].format === "mso_mdoc" &&
      !policy.pseudonym &&
      !policy.proximity
    ) {
      const mdocDc = await createMdocDcApiRequestAsync({
        policy,
        origin: dcApiOrigin,
        readerAuth: ctx.readerAuth,
        registrationCwt: registrationCwtFor(
          cfg.trustDist,
          owner ?? cfg.clientId,
          registrationPicksFor(policy, rpRec, undefined, viaIntermediary),
        ),
      });
      if (mdocDc) p.mdocDc = mdocDc;
    }
  }
  return { p };
}

/**
 * Açılan sunumun JSON yanıtı (`POST /presentations` ve örnek site `/sample-site/start` ortak). Sayfa kökeniyle açıldıysa DC API
 * istekleri: OpenID4VP (`openid4vp-v1-signed`) ve politika tek mdoc belgesi istiyorsa ISO/IEC 18013-7 Ek C (`org-iso-mdoc`).
 */
export function startedJson(p: Presentation, publicBase: string) {
  return {
    presentation_id: p.req.presentationId,
    request_uri: p.req.requestUri,
    qr_payload: p.req.qrPayload,
    expires_at: new Date(p.req.expiresAt * 1000).toISOString(),
    status_token: p.statusToken,
    ...(p.req.dcApiRequest ? { dc_api_request: p.req.dcApiRequest } : {}),
    // 0.6.0: tarayıcı protokolü seçer — OpenID4VP (Chrome/Edge) ya da ISO/IEC 18013-7 Ek C (Safari / iOS 26)
    ...(p.req.dcApiRequest
      ? {
          dc_api_requests: [p.req.dcApiRequest, ...(p.mdocDc ? [p.mdocDc.dcApiRequest] : [])],
          ...(p.mdocDc ? { dc_mdoc_response_uri: `${publicBase}/vp/dc-mdoc/${p.req.presentationId}` } : {}),
        }
      : {}),
  };
}

/** Sayfa kökeni: yalnız https (yerel geliştirmede http://localhost); yol/sorgu yok. */
export function webOrigin(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  try {
    const u = new URL(v);
    const local = u.hostname === "localhost" || u.hostname === "127.0.0.1";
    if (u.origin !== v || (u.protocol !== "https:" && !(local && u.protocol === "http:"))) return undefined;
    return u.origin;
  } catch {
    return undefined;
  }
}

/**
 * Bekleyen sunumun durumu: sunum açık; sahiplik kanıtına ulaşmadan başarısız olan yanıtlar sayılır ve sonuncusu gösterilir (RP
 * "cüzdan yanlış/eski bir yanıt gönderdi"yi görür; sunum yine de tamamlanabilir). Değer yok, kişisel veri yok.
 */
function pendingView(p: Presentation) {
  return {
    state: "PENDING",
    attempts: p.branches.attempts,
    ...(p.lastAttempt
      ? {
          last_attempt: {
            failed_step: p.lastAttempt.failed_step,
            failed_reason: p.lastAttempt.failed_reason,
            // AP2: deneme reddedildi mi, yoksa doğrulanamadı mı (doğrulayıcının eksiği) — RP ayrı gösterir
            outcome: p.lastAttempt.outcome,
            indeterminate_reason: p.lastAttempt.indeterminate_reason,
          },
        }
      : {}),
  };
}

/** K4: tarayıcıya giden durum — değer yok, alan adı yok. */
function statusView(p: Presentation) {
  if (!p.result) return { state: "PENDING", attempts: p.branches.attempts };
  return {
    state: "DONE",
    outcome: p.result.outcome,
    failed_reason: p.result.outcome === "ACCEPTED" ? null : p.result.failed_reason,
    indeterminate_reason: p.result.indeterminate_reason,
  };
}

function sameSecret(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * ADR-0031: belgesiz (yalnız takma adlı) sunumun sonucu — yalnız takma ad denetimi (P1) GEÇTİKTEN sonra kurulur; değer yok (AP3).
 * Barındırılan doğrulayıcı sonucu her zaman denetim kaydına yazar: E4 `checks_performed`'te (SPEC-API-0001 E4/AP9; denetim turu
 * D3-19 — önce E4 iki listede de yoktu).
 */
function pseudonymOnlyResult(pid: string, ctx: VerifyContext): VerificationResult {
  const f = ctx.trust().freshness();
  return {
    verification_id: `vrf_${pid.slice(4)}`,
    outcome: "ACCEPTED",
    failed_step: null,
    failed_reason: null,
    indeterminate_reason: null,
    spec_version: SPEC_VERSION,
    sdk_version: SDK_VERSION,
    checks_performed: ["P1", "E4"],
    checks_skipped: [],
    issuer: null,
    schema: null,
    disclosed_claims: [],
    status: { value: "NOT_APPLICABLE", list_version: null, token_age_sec: null },
    freshness: { trust_source: f.source, trust_version: f.version, trust_age_sec: f.ageSec },
    evaluated_at: new Date().toISOString(),
  };
}

type AuditEntry = Parameters<NonNullable<VerifyInput["audit"]>>[0];

/** OpenID4VP 1.0 §8.5 hata kodları (+ RFC 6749 §4.1.2.1 genel kodlar): cüzdanın hata yanıtında kayda geçen tek değerler. */
const WALLET_ERROR_CODES: ReadonlySet<string> = new Set([
  "invalid_scope",
  "invalid_request",
  "invalid_client",
  "access_denied",
  "vp_formats_not_supported",
  "invalid_request_uri_method",
  "invalid_transaction_data",
  "wallet_unavailable",
  "unauthorized_client",
  "unsupported_response_type",
  "server_error",
  "temporarily_unavailable",
]);

/**
 * Sunumu doğrulama hattının DIŞINDA kapatan sonuç (kişinin reddi, deneme sınırı, doğrulama sonrası iç hata). `step` null: adım
 * yok (cüzdan reddetti). `ind` verilirse sonuç REJECTED değil INDETERMINATE'tir ve neden korunur (AP2). Sonuç denetim kaydına
 * yazılır ve E4 `checks_performed`'te görünür (E4/AP9: kayıt ile dönen sonuç aynı); kayıt değer taşımaz (AP3/AP4).
 */
function closedResult(
  pid: string,
  reason: string,
  ctx: VerifyContext,
  step: VerificationResult["failed_step"] | string | null,
  ind: VerificationResult["indeterminate_reason"] = null,
): VerificationResult {
  const f = ctx.trust().freshness();
  const outcome = ind ? "INDETERMINATE" : "REJECTED";
  const verification_id = `vrf_${pid.slice(4)}`;
  const failed_step = step as VerificationResult["failed_step"];
  ctx.audit({ verification_id, outcome, failed_step, disclosed: [], ts: nowSeconds() });
  return {
    verification_id,
    outcome,
    failed_step,
    failed_reason: reason,
    indeterminate_reason: ind,
    spec_version: SPEC_VERSION,
    sdk_version: SDK_VERSION,
    checks_performed: ["E4"],
    checks_skipped: [],
    issuer: null,
    schema: null,
    disclosed_claims: [],
    status: { value: "UNKNOWN", list_version: null, token_age_sec: null },
    freshness: { trust_source: f.source, trust_version: f.version, trust_age_sec: f.ageSec },
    evaluated_at: new Date().toISOString(),
  };
}

/** JWE korumalı başlığındaki içerik şifrelemesi (günlük için; doğrulama decryptResponse içinde). */
function jweEnc(jwe: string): string {
  try {
    return String(JSON.parse(Buffer.from(jwe.split(".")[0], "base64url").toString()).enc);
  } catch {
    return "?";
  }
}
