/**
 * D11 v1 — "Tamga ile Kayıt Ol / Giriş Yap" örnek sitesi + site kiti.
 *  GET  /tamga-verifier.js        site kiti: `@tamga-network/verifier/web` paketlenmiş hâli (window.TamgaVerifier; <script> ile)
 *  GET  /presentations/:id/qr.png istek QR'ı (kişisel veri yok; yalnızca request_uri)
 *  GET  /demo-site                örnek site: kayıt (site-signup) / giriş (site-signin); oturum çerezi
 *  POST /demo-site/start          {policy} → sunumu SİTE SUNUCUSU açar (ADR-0017 K5: örnek site de RP kuralına uyar) ve sunumu,
 *                                 başlatan tarayıcıya bir akış çereziyle bağlar
 *  POST /demo-site/session        doğrulanmış sunumun onaylanan alanları (bir kez) → hesap → çerez. Sunum kimliği akış çerezinden
 *                                 çözülür: sunumu başlatmamış tarayıcı, kimliği bilse de (QR'da açıktır) oturum açamaz
 *  POST /demo-site/logout
 * D11 adım 2 — passkey (WebAuthn; ARF Topic 11 "pseudonym" yaklaşımı):
 *  POST /demo-site/passkey/register/options|verify   oturum açıkken bu cihaza passkey ekle
 *  POST /demo-site/passkey/login/options|verify      telefonsuz giriş: yalnızca passkey — belge sunumu YOK, hiçbir alan açıklanmaz
 * Hesap anahtarı (ADR-0031): cüzdanın BU SİTEYE özel takma adı — kimlik belgesinin özeti ya da kimlik numarası siteye hiç gitmez (PS4).
 * Takma ad başka bir sitede farklıdır (siteler eşleştiremez); yeni telefonda kimlik yeniden doğrulanınca aynısı döner (hesap
 * kaybolmaz). Site yine de takma adın site-anahtarlı özetini (`HMAC(siteSırrı, takma ad)`) tutar. Kayıt: ad + soyad + takma ad;
 * giriş: yalnız takma ad; günlük giriş passkey ile (belge sunumu yok). S-17 kapandı (2026-10-01).
 * Güvenli bağlam: WebAuthn IP adresinde çalışmaz — localhost ya da HTTPS alan adı gerekir (rpID = sayfanın alan adı).
 */
import type { FastifyInstance } from "fastify";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { createHmac, randomBytes } from "node:crypto";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
  type WebAuthnCredential,
} from "@simplewebauthn/server";
import QRCode from "qrcode";
import type { VerifyContext } from "../app.js";
import { demoSitePage, langOf } from "../html.js";
import { findPolicy } from "../policies.js";
import { createPresentation, startedJson, webOrigin } from "./presentations.js";
import { clientKeyOf, rateLimited } from "../rate-limit.js";
import { sandboxSampleSiteUrl } from "../config.js";
import { ChallengeStore, SiteSessionStore } from "../site-store.js";

interface Account {
  /** Site-anahtarlı özet: HMAC(siteSırrı, takma ad) — ham değer saklanmaz. */
  key: string;
  /** WebAuthn user.id (rastgele; kişisel veri değil). */
  userId: string;
  givenName: string;
  familyName: string;
  createdAt: number;
  logins: number;
  passkeys: WebAuthnCredential[];
}
const CHALLENGE_TTL_MS = 5 * 60_000;
const SESSION_COOKIE = "tamga_site_session";
/** Akış çerezi: sunumu başlatan tarayıcı. Değeri rastgeledir; sunucuda çerez → bu tarayıcının açtığı sunumlar eşlemesi tutulur. */
const FLOW_COOKIE = "tamga_site_flow";
const FLOW_TTL_MS = 15 * 60_000; // sunum ömrü (5 dk) + sonucun işlenmesi için pay
const MAX_FLOW_PRESENTATIONS = 8; // bir tarayıcının aynı anda bekleyen sunumu (kayıt + giriş sekmeleri); eskisi düşer
const SESSION_TTL_MS = 60 * 60_000; // çerez Max-Age ile aynı; sunucu tarafında da uygulanır (Y3)
const MAX_PENDING = 10_000; // bekleyen challenge üst sınırı (bellek şişirme — Y3)
// ADR-0033: `review-site-signup` yalnız mağaza incelemesi DEMO belgesini (I1) kabul eden kayıt; giriş yine `site-signin` (takma ad)
const SITE_POLICIES = new Set(["site-signup", "site-signin", "review-site-signup"]);
const SIGNUP_POLICIES = new Set(["site-signup", "review-site-signup"]);
/** ADR-0031: doğrulayıcının claims'e koyduğu site başına takma ad (verifyPseudonym) */
const ACCOUNT_KEY_CLAIM = "pseudonym";

export function registerSiteRoutes(app: FastifyInstance, ctx: VerifyContext) {
  const accounts = new Map<string, Account>(); // demo: bellekte
  // sessionId → hesap + sunucu tarafı son geçerlilik; dolunca başkasının canlı oturumu atılmaz (hesap başına sınır)
  const sessions = new SiteSessionStore(MAX_PENDING, SESSION_TTL_MS);
  // Site sırrı: gerçek sitede kalıcı gizli anahtar (KMS); demo bellekte, süreç başına
  const siteSecret = process.env.TAMGA_DEMO_SITE_SECRET ?? randomBytes(32).toString("base64url");
  const accountKeyOf = (raw: string) => createHmac("sha256", siteSecret).update(raw).digest("base64url");
  // Passkey istekleri: kayıt (oturuma bağlı) ve giriş (oturumsuz) AYRI depolarda — oturumsuz giriş seli kayıt isteklerine
  // dokunamaz. Dolu depoda canlı istek atılmaz, yeni istek 503 alır.
  const regChallenges = new ChallengeStore<{ challenge: string; exp: number; account?: string }>(MAX_PENDING);
  const authChallenges = new ChallengeStore<{ challenge: string; exp: number }>(MAX_PENDING);
  const busy = { ok: false, reason: "çok fazla bekleyen istek — biraz sonra tekrar deneyin" };
  // HTTPS'te Secure bayrağı (demo LAN http'de çerez yine çalışsın)
  const secure = ctx.cfg.publicBase.startsWith("https://") ? "; Secure" : "";
  /** Oturum çerezi; depo canlı oturumlarla doluysa `null` (çağıran 503 döner; başkasının oturumu atılmaz). */
  const newSession = (key: string) => {
    const sid = randomBytes(18).toString("base64url");
    if (!sessions.open(sid, key)) return null;
    return `${SESSION_COOKIE}=${sid}; Path=/; HttpOnly; SameSite=Lax; Max-Age=3600${secure}`;
  };
  // Akışlar: çerez değeri → bu tarayıcının başlattığı sunum kimlikleri (en yenisi sonda) + son geçerlilik
  const flows = new Map<string, { pids: string[]; exp: number }>();
  const flowOf = (req: { headers: Record<string, unknown> }) => {
    const m = new RegExp(`(?:^|;\\s*)${FLOW_COOKIE}=([A-Za-z0-9_-]{16,64})(?:;|$)`).exec(
      String(req.headers.cookie ?? ""),
    );
    const f = m ? flows.get(m[1]) : undefined;
    if (!m || !f) return undefined;
    if (f.exp <= Date.now()) {
      flows.delete(m[1]);
      return undefined;
    }
    return { id: m[1], ...f };
  };
  /**
   * Sunumu tarayıcının akışına ekler; akış yoksa yenisini açar. Akışın süresi her başlatmada uzar; çerez de HER çağrıda yeniden
   * yazılır ki `Max-Age`'i sunucudaki süreyle birlikte uzasın (önce yalnız ilkinde yazılıyordu: 15 dk sonra tarayıcı çerezi
   * atıyor, sunucudaki akış yaşıyordu).
   */
  const bindFlow = (req: { headers: Record<string, unknown> }, pid: string): string => {
    const cur = flowOf(req);
    const id = cur?.id ?? randomBytes(18).toString("base64url");
    const pids = [...(cur?.pids ?? []), pid].slice(-MAX_FLOW_PRESENTATIONS);
    if (!cur && flows.size >= MAX_PENDING) {
      const now = Date.now();
      for (const [k, v] of flows) if (v.exp <= now) flows.delete(k);
      if (flows.size >= MAX_PENDING) flows.delete(flows.keys().next().value!);
    }
    flows.set(id, { pids, exp: Date.now() + FLOW_TTL_MS });
    return `${FLOW_COOKIE}=${id}; Path=/sample-site; HttpOnly; SameSite=Lax; Max-Age=${FLOW_TTL_MS / 1000}${secure}`;
  };
  /**
   * CSRF (Y3): durum değiştiren site uçları yalnızca JSON kabul eder (CORS yok → başka siteden JSON gönderimi ön uçuşta
   * durur) ve tarayıcı Origin gönderdiyse aynı ana makine olmalı. Origin'siz istemciler (betik, test) kabul edilir.
   */
  const sameSiteJson = (req: { headers: Record<string, unknown> }) => {
    if (!String(req.headers["content-type"] ?? "").startsWith("application/json")) return false;
    const origin = req.headers.origin;
    if (!origin) return true;
    try {
      return new URL(String(origin)).host === String(req.headers.host ?? "");
    } catch {
      return false;
    }
  };
  /** Bu sitenin kökeni: yayın adresi (istemcinin gönderdiği Origin/Host başlıklarına dayanmaz). */
  const siteOrigin = () => new URL(ctx.cfg.publicBase).origin;
  // Kit tek kaynaktan: `@tamga-network/verifier/web` → IIFE (window.TamgaVerifier). İlk istekte paketlenir, sonra önbellekte.
  let kit: Promise<string> | null = null;
  const kitJs = () =>
    (kit ??= build({
      stdin: {
        contents: 'import * as T from "@tamga-network/verifier/web"; globalThis.TamgaVerifier = T;',
        resolveDir: dirname(fileURLToPath(import.meta.url)),
        loader: "js",
      },
      bundle: true,
      format: "iife",
      platform: "browser",
      target: "es2020",
      minify: true,
      write: false,
      legalComments: "none",
    }).then((r) => `/* @tamga-network/verifier/web — Apache-2.0 */\n${r.outputFiles[0].text}`));

  app.get("/tamga-verifier.js", async (_req, reply) =>
    reply
      .type("application/javascript")
      .header("cache-control", "public, max-age=300")
      .send(await kitJs()),
  );

  app.get("/presentations/:id/qr.png", async (req, reply) => {
    const p = ctx.presentations.get((req.params as { id: string }).id);
    if (!p) return reply.code(404).send("not found");
    return reply.type("image/png").send(await QRCode.toBuffer(p.req.qrPayload, { margin: 1, width: 440 }));
  });

  // Gerçek ağda örnek site yok (2026-10-04: deneme sandbox'ta) — eski ve yeni adresler sandbox'taki örnek siteye (yayında
  // değilse sandbox rehberine) yönlenir. Site kiti ve QR görüntüsü gerçek siteler için kalır.
  if (!ctx.showcase) {
    const toSandbox = async (
      req: { headers: Record<string, unknown> },
      reply: { redirect: (u: string, c: number) => unknown },
    ) =>
      reply.redirect(
        sandboxSampleSiteUrl(ctx.cfg.sandboxLive, langOf(String(req.headers["accept-language"] ?? ""))),
        302,
      );
    for (const path of ["/sample-site", "/sample-site/*", "/demo-site", "/demo-site/*", "/ornek-site"]) {
      app.get(path, toSandbox as never);
      if (path.endsWith("*")) app.post(path, toSandbox as never);
    }
    return;
  }

  const cookieOf = (req: { headers: Record<string, unknown> }) => {
    const raw = String(req.headers.cookie ?? "");
    const m = new RegExp(`(?:^|;\\s*)${SESSION_COOKIE}=([^;]+)`).exec(raw);
    return m?.[1];
  };
  const currentAccount = (req: { headers: Record<string, unknown> }) => {
    const sid = cookieOf(req);
    const sess = sid ? sessions.get(sid) : undefined;
    if (!sess) return undefined;
    if (sess.exp <= Date.now()) {
      sessions.delete(sid!);
      return undefined;
    }
    return accounts.get(sess.key);
  };

  // eski adresler
  for (const old of ["/demo-site", "/ornek-site"])
    app.get(old, async (_req, reply) => reply.redirect("/sample-site", 301));
  app.get("/sample-site", async (req, reply) => {
    const acc = currentAccount(req as never);
    return reply.type("text/html").send(
      demoSitePage(
        langOf(req.headers["accept-language"]),
        ctx.cfg.publicBase,
        acc
          ? {
              name: `${acc.givenName} ${acc.familyName}`,
              logins: acc.logins,
              isNew: acc.logins <= 1,
              passkeys: acc.passkeys.length,
            }
          : null,
      ),
    );
  });

  // ADR-0017 K5: sunumu tarayıcı değil site sunucusu açar; örnek sitenin RP'si bu doğrulayıcının kendi kaydıdır
  app.post("/sample-site/start", async (req, reply) => {
    if (!sameSiteJson(req as never))
      return reply.code(403).send({ ok: false, reason: "istek bu siteden gelmeli (JSON)" });
    // Her çağrı bir sunum kaydı açar: istemci başına sınır (vekil istemci anahtarı vermiyorsa uç için genel tavan)
    if (rateLimited(ctx.limits.siteStart, clientKeyOf(req, ctx.cfg.clientKeyHeader), reply)) return reply;
    const policyId = (req.body as { policy?: string }).policy ?? "";
    const policy = SITE_POLICIES.has(policyId) ? findPolicy(policyId, ctx.policies) : undefined;
    if (!policy) return reply.code(400).send({ ok: false, reason: "bu politika site girişi için değil" });
    // Digital Credentials API: kit tarayıcı destekliyorsa sayfa kökenini verir; yalnız bu sitenin kendi kökeni kabul edilir
    // (imzalı istekte expected_origins — başka bir site bu sitenin isteğini kendi sayfasında kullanamaz)
    const rawOrigin = (req.body as { dc_api_origin?: unknown }).dc_api_origin;
    let dcApiOrigin: string | undefined;
    if (rawOrigin !== undefined) {
      dcApiOrigin = webOrigin(rawOrigin);
      if (!dcApiOrigin || dcApiOrigin !== siteOrigin())
        return reply.code(400).send({ ok: false, reason: "dc_api_origin bu sitenin kökeni olmalı" });
    }
    // bellek payı başlatan istemcinin: örnek sitenin seli RP'lerin bekleyen sunumlarını attıramaz
    const made = await createPresentation(
      ctx,
      policy,
      ctx.cfg.clientId,
      dcApiOrigin,
      `site:${clientKeyOf(req, ctx.cfg.clientKeyHeader)}`,
    );
    if ("error" in made) return reply.code(400).send(made);
    // Sunum, başlatan tarayıcının akışına bağlanır: `/session` yalnız bu çerezle gelen isteğe oturum açar
    reply.header("set-cookie", bindFlow(req as never, made.p.req.presentationId));
    return startedJson(made.p, ctx.cfg.publicBase);
  });

  app.post("/sample-site/session", async (req, reply) => {
    if (!sameSiteJson(req as never))
      return reply.code(403).send({ ok: false, reason: "istek bu siteden gelmeli (JSON)" });
    // Sunum kimliği QR'da açıktır ve tek başına yetki değildir: oturum yalnız sunumu BAŞLATAN tarayıcıda açılır. Kimlik akış
    // çerezinden çözülür; gövdede gelen kimlik yalnız bu tarayıcının sunumlarından birini seçer (birden çok sekme).
    const flow = flowOf(req as never);
    const asked = (req.body as { presentation_id?: unknown } | undefined)?.presentation_id;
    const presentation_id = asked === undefined ? flow?.pids[flow.pids.length - 1] : asked;
    if (!flow || typeof presentation_id !== "string" || !flow.pids.includes(presentation_id))
      return reply.code(403).send({ ok: false, reason: "bu sunum bu tarayıcıda başlatılmadı" });
    const p = ctx.presentations.get(presentation_id);
    if (!p || !p.result || p.result.outcome !== "ACCEPTED")
      return reply.code(400).send({ ok: false, reason: "doğrulanmış sunum yok" });
    if (p.consumedBySite) return reply.code(400).send({ ok: false, reason: "sunum zaten kullanıldı" });
    // yalnızca site politikalarıyla yapılmış sunum oturum açar (başka amaçlı sunum kimliği sızsa da kullanılamaz — Y3)
    if (!SITE_POLICIES.has(p.policy.policy_id))
      return reply.code(400).send({ ok: false, reason: "bu sunum site girişi için değil" });
    // HV2: yalnızca bu sitenin (bu doğrulayıcının RP kaydı) açtığı sunum; RP'siz eski sunum yalnızca demo kipinde
    if (p.owner ? p.owner !== ctx.cfg.clientId : ctx.cfg.requireRpAuth)
      return reply.code(400).send({ ok: false, reason: "bu sunum bu site tarafından açılmadı" });
    p.consumedBySite = true; // tek kullanım: aynı sunumla ikinci oturum açılamaz
    const claims = ctx.presentations.takeClaims(p); // HV3: değerler bir kez
    if (!claims || claims === "gone") return reply.code(400).send({ ok: false, reason: "değerler artık alınamaz" });
    const raw = String(claims[ACCOUNT_KEY_CLAIM] ?? "");
    if (!raw) return reply.code(400).send({ ok: false, reason: `hesap anahtarı (${ACCOUNT_KEY_CLAIM}) sunulmadı` });
    const key = accountKeyOf(raw); // ham değer bu satırdan sonra kullanılmaz
    let acc = accounts.get(key);
    const isNew = !acc;
    if (!acc) {
      if (!SIGNUP_POLICIES.has(p.policy.policy_id))
        return reply.code(404).send({
          ok: false,
          reason:
            "hesap yok — önce kaydolun (örnek sitenin hesapları bellekte tutulur; servis yeniden başlayınca ve sandbox her gece sıfırlanınca silinir — takma adınız aynıdır)",
        });
      acc = {
        key,
        userId: randomBytes(16).toString("base64url"),
        passkeys: [],
        givenName: String(claims.given_name ?? ""),
        familyName: String(claims.family_name ?? ""),
        createdAt: Date.now(),
        logins: 0,
      };
      accounts.set(key, acc);
    }
    acc.logins += 1;
    const cookie = newSession(key);
    if (!cookie) return reply.code(503).header("retry-after", "60").send(busy);
    ctx.audit({ event: isNew ? "site.signup" : "site.login", policy: p.policy.policy_id }); // kişisel veri yok
    reply.header("set-cookie", cookie);
    return { ok: true, new: isNew, name: `${acc.givenName} ${acc.familyName}`.trim(), passkeys: acc.passkeys.length };
  });

  // ---- passkey (WebAuthn). rpID/origin sayfanın kendi adresinden; IP adresi reddedilir (tarayıcı da reddeder).
  const rpOf = (req: { headers: Record<string, unknown> }) => {
    const origin = String(req.headers.origin ?? "");
    let host = "";
    try {
      host = new URL(origin).hostname;
    } catch {
      return null;
    }
    if (/^(\d{1,3}\.){3}\d{1,3}$/.test(host) || host.includes(":")) return null; // IPv4/IPv6: WebAuthn güvenli bağlam dışı
    const allowed = new Set(["localhost", new URL(ctx.cfg.publicBase).hostname]);
    return allowed.has(host) ? { origin, rpID: host } : null;
  };
  const noRp = {
    ok: false,
    reason: "Passkey güvenli bağlam ister: sayfayı localhost ya da HTTPS alan adıyla açın (IP adresinde çalışmaz).",
  };

  app.post("/sample-site/passkey/register/options", async (req, reply) => {
    if (!sameSiteJson(req as never))
      return reply.code(403).send({ ok: false, reason: "istek bu siteden gelmeli (JSON)" });
    // her çağrı bellekte bir kayıt açar ya da imza denetler: istemci başına sınır (vekil istemci anahtarı vermiyorsa uç için genel tavan)
    if (rateLimited(ctx.limits.sitePasskey, clientKeyOf(req, ctx.cfg.clientKeyHeader), reply)) return reply;
    const sid = cookieOf(req as never);
    const acc = currentAccount(req as never);
    if (!sid || !acc) return reply.code(401).send({ ok: false, reason: "önce Tamga ile kaydolun ya da giriş yapın" });
    const rp = rpOf(req as never);
    if (!rp) return reply.code(400).send(noRp);
    const options = await generateRegistrationOptions({
      rpName: "ÜyeOl.example",
      rpID: rp.rpID,
      userID: Buffer.from(acc.userId, "base64url"),
      userName: `${acc.givenName} ${acc.familyName}`.trim() || "Tamga kullanıcısı",
      attestationType: "none", // cihaz modeli istenmez (izlenebilirlik yok)
      excludeCredentials: acc.passkeys.map((c) => ({ id: c.id, transports: c.transports })),
      authenticatorSelection: { residentKey: "required", userVerification: "required" },
    });
    if (!regChallenges.put(sid, { challenge: options.challenge, exp: Date.now() + CHALLENGE_TTL_MS, account: acc.key }))
      return reply.code(503).header("retry-after", "60").send(busy);
    return options;
  });

  app.post("/sample-site/passkey/register/verify", async (req, reply) => {
    if (!sameSiteJson(req as never))
      return reply.code(403).send({ ok: false, reason: "istek bu siteden gelmeli (JSON)" });
    // her çağrı bellekte bir kayıt açar ya da imza denetler: istemci başına sınır (vekil istemci anahtarı vermiyorsa uç için genel tavan)
    if (rateLimited(ctx.limits.sitePasskey, clientKeyOf(req, ctx.cfg.clientKeyHeader), reply)) return reply;
    const sid = cookieOf(req as never);
    const acc = currentAccount(req as never);
    const rp = rpOf(req as never);
    if (!sid || !acc) return reply.code(401).send({ ok: false, reason: "oturum yok" });
    if (!rp) return reply.code(400).send(noRp);
    const ch = regChallenges.take(sid);
    if (!ch || ch.account !== acc.key)
      return reply.code(400).send({ ok: false, reason: "süresi dolmuş istek — tekrar deneyin" });
    try {
      const v = await verifyRegistrationResponse({
        response: req.body as RegistrationResponseJSON,
        expectedChallenge: ch.challenge,
        expectedOrigin: rp.origin,
        expectedRPID: rp.rpID,
        requireUserVerification: true,
      });
      if (!v.verified || !v.registrationInfo)
        return reply.code(400).send({ ok: false, reason: "passkey doğrulanamadı" });
      acc.passkeys.push(v.registrationInfo.credential);
      ctx.audit({ event: "site.passkey.register" }); // kişisel veri / kimlik bilgisi kimliği yok
      return { ok: true, passkeys: acc.passkeys.length };
    } catch (e) {
      req.log.warn({ err: (e as Error).name }, "passkey kaydı doğrulanamadı"); // kişisel veri yok
      return reply.code(400).send({ ok: false, reason: "passkey doğrulanamadı" });
    }
  });

  app.post("/sample-site/passkey/login/options", async (req, reply) => {
    if (!sameSiteJson(req as never))
      return reply.code(403).send({ ok: false, reason: "istek bu siteden gelmeli (JSON)" });
    // her çağrı bellekte bir kayıt açar ya da imza denetler: istemci başına sınır (vekil istemci anahtarı vermiyorsa uç için genel tavan)
    if (rateLimited(ctx.limits.sitePasskey, clientKeyOf(req, ctx.cfg.clientKeyHeader), reply)) return reply;
    const rp = rpOf(req as never);
    if (!rp) return reply.code(400).send(noRp);
    // allowCredentials boş: keşfedilebilir passkey — site kullanıcıyı sormadan önce tanımaz
    const options = await generateAuthenticationOptions({ rpID: rp.rpID, userVerification: "required" });
    const flow = randomBytes(16).toString("base64url");
    if (!authChallenges.put(flow, { challenge: options.challenge, exp: Date.now() + CHALLENGE_TTL_MS }))
      return reply.code(503).header("retry-after", "60").send(busy);
    return { flow, options };
  });

  app.post("/sample-site/passkey/login/verify", async (req, reply) => {
    if (!sameSiteJson(req as never))
      return reply.code(403).send({ ok: false, reason: "istek bu siteden gelmeli (JSON)" });
    // her çağrı bellekte bir kayıt açar ya da imza denetler: istemci başına sınır (vekil istemci anahtarı vermiyorsa uç için genel tavan)
    if (rateLimited(ctx.limits.sitePasskey, clientKeyOf(req, ctx.cfg.clientKeyHeader), reply)) return reply;
    const rp = rpOf(req as never);
    if (!rp) return reply.code(400).send(noRp);
    const { flow, response } = req.body as { flow?: string; response?: AuthenticationResponseJSON };
    const ch = flow ? authChallenges.take(flow) : undefined;
    if (!ch || !response) return reply.code(400).send({ ok: false, reason: "süresi dolmuş istek — tekrar deneyin" });
    let acc: Account | undefined;
    let cred: WebAuthnCredential | undefined;
    for (const a of accounts.values()) {
      cred = a.passkeys.find((c) => c.id === response.id);
      if (cred) {
        acc = a;
        break;
      }
    }
    if (!acc || !cred) return reply.code(404).send({ ok: false, reason: "bu passkey bu sitede kayıtlı değil" });
    try {
      const v = await verifyAuthenticationResponse({
        response,
        expectedChallenge: ch.challenge,
        expectedOrigin: rp.origin,
        expectedRPID: rp.rpID,
        credential: cred,
        requireUserVerification: true,
      });
      if (!v.verified) return reply.code(401).send({ ok: false, reason: "passkey doğrulanamadı" });
      cred.counter = v.authenticationInfo.newCounter;
    } catch (e) {
      req.log.warn({ err: (e as Error).name }, "passkey girişi doğrulanamadı"); // kişisel veri yok
      return reply.code(401).send({ ok: false, reason: "passkey doğrulanamadı" });
    }
    const cookie = newSession(acc.key);
    if (!cookie) return reply.code(503).header("retry-after", "60").send(busy);
    acc.logins += 1;
    ctx.audit({ event: "site.login", method: "passkey" }); // kişisel veri yok
    reply.header("set-cookie", cookie);
    return { ok: true, new: false, name: `${acc.givenName} ${acc.familyName}`.trim() };
  });

  app.post("/sample-site/logout", async (req, reply) => {
    const sid = cookieOf(req as never);
    if (sid) sessions.delete(sid);
    reply.header("set-cookie", `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
    return reply.redirect("/sample-site");
  });
}
