/**
 * Doğrulayıcı sertleştirme: hız sınırı (istemci adresi saklanmaz), bellekteki sunum üst sınırı, LAN güven listesi aynasında
 * kök dışına çıkan yol reddi.
 */
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { existsSync } from "node:fs";
import { describe, it, expect } from "vitest";
import { BranchSet, type Policy, type PresentationSession, type RequestContent } from "@tamga-network/verifier";
import { webcrypto } from "node:crypto";
import {
  X509CertificateGenerator,
  cryptoProvider,
  BasicConstraintsExtension,
  KeyUsagesExtension,
  KeyUsageFlags,
} from "@peculiar/x509";
import { pemRpSigner } from "@tamga-network/verifier";
import { annexCReaderAuth, buildVerifyApp } from "../src/app.js";
import { TokenBucketLimiter } from "../src/rate-limit.js";
import { installErrorHandler } from "../src/errors.js";
import Fastify from "fastify";
import { PresentationStore, SHOW_TTL_MS, sameKey } from "../src/state.js";
import type { VerifyConfig } from "../src/config.js";

const ROOT = resolve(import.meta.dirname, "../../..");
const PKI = resolve(ROOT, "ops/pki");
const DIST = resolve(ROOT, "apps/trust-publisher/dist-test");
const ready = existsSync(resolve(PKI, "rp-verify.pkcs8.pem")) && existsSync(resolve(DIST, "lotl.jws"));
const cfg = (): VerifyConfig => ({
  publicBase: "http://verify.local",
  port: 0,
  clientId: "",
  pkiDir: PKI,
  trustDist: DIST,
  stateCode: "TR",
  trustReloadSec: 60,
  statusPrefetchSec: 60,
  dataDir: join(tmpdir(), "tamga-verify-hard-" + process.pid + "-" + Math.random().toString(36).slice(2)),
  requireRpAuth: false,
});

describe("hız sınırı (TokenBucketLimiter)", () => {
  it("kova dolunca reddeder, zamanla dolar; anahtar adres değil (bellekte HMAC)", () => {
    let t = 0;
    const l = new TokenBucketLimiter({ burst: 2, perMin: 60 }, () => t);
    expect(l.take("203.0.113.7")).toBe(true);
    expect(l.take("203.0.113.7")).toBe(true);
    expect(l.take("203.0.113.7")).toBe(false);
    expect(l.take("198.51.100.1")).toBe(true); // başka istemci ayrı kova
    t += 1000; // 1 sn = 1 jeton
    expect(l.take("203.0.113.7")).toBe(true);
    expect(JSON.stringify([...(l as unknown as { buckets: Map<string, unknown> }).buckets.keys()])).not.toContain(
      "203.0.113.7",
    );
  });
});

/** Test sunumunun dal kümesi (imzacısız; çekim yapılmaz). */
const branchesFor = (s: PresentationStore, id: string, expiresAt: number) =>
  new BranchSet({ registry: s.registry, presentationId: id, expiresAt, content: {} as RequestContent });

describe("PresentationStore üst sınırı", () => {
  it("dolunca önce en eski yanıtsız sunum atılır", () => {
    const s = new PresentationStore(3);
    const far = Math.floor(Date.now() / 1000) + 600;
    const mk = (id: string) =>
      s.create(
        { presentationId: id, expiresAt: far } as PresentationSession,
        {} as Policy,
        { t: 0, step: "x" },
        undefined,
        branchesFor(s, id, far),
      );
    const a = mk("a");
    mk("b");
    mk("c");
    a.result = {} as never; // a yanıtlandı → en eski yanıtsız b
    a.resultAt = Date.now();
    mk("d");
    expect(s.size()).toBe(3);
    expect(s.get("a")).toBeDefined();
    expect(s.get("b")).toBeUndefined();
    expect(s.get("d")).toBeDefined();
  });
});

describe("PresentationStore: sahip / istemci başına pay", () => {
  const far = () => Math.floor(Date.now() / 1000) + 600;
  const mkIn =
    (s: PresentationStore) =>
    (id: string, quotaKey: string, answered = false) => {
      const p = s.create(
        { presentationId: id, expiresAt: far() } as PresentationSession,
        {} as Policy,
        { t: 0, step: "x" },
        undefined,
        branchesFor(s, id, far()),
        quotaKey,
      );
      if (answered) {
        p.result = {} as never;
        p.resultAt = Date.now();
      }
      return p;
    };
  it("bir istemcinin seli (yanıtlanmış kayıtlarla) başka bir RP'nin bekleyen sunumunu attıramaz", () => {
    const s = new PresentationStore(6, undefined, 3);
    const mk = mkIn(s);
    for (const i of [1, 2, 3]) mk(`x${i}`, "anon:x", true);
    mk("rp1", "rp:a");
    for (const i of [4, 5, 6, 7, 8]) mk(`x${i}`, "anon:x", true);
    expect(s.get("rp1")).toBeDefined(); // RP'nin bekleyen sunumu yerinde
    expect(s.size()).toBeLessThanOrEqual(6);
    expect(s.get("x8")).toBeDefined(); // istemci yalnız kendi eski kayıtlarını attı
    expect(s.get("x1")).toBeUndefined();
  });
  it("genel tavan dolunca en çok kaydı olan paydan atılır", () => {
    const s = new PresentationStore(4, undefined, 4);
    const mk = mkIn(s);
    mk("a1", "a");
    mk("b1", "b");
    mk("a2", "a");
    mk("a3", "a");
    mk("c1", "c");
    expect(s.get("b1")).toBeDefined();
    expect(s.get("c1")).toBeDefined();
    expect(s.get("a1")).toBeUndefined();
  });
});

describe("kontrol görünümü anahtarı (?show=)", () => {
  it("sabit süreli karşılaştırma: yalnız aynı anahtar eşleşir, uzunluk farkı hata atmaz", () => {
    expect(sameKey("abc", "abc")).toBe(true);
    expect(sameKey("abd", "abc")).toBe(false);
    expect(sameKey("ab", "abc")).toBe(false);
    expect(sameKey("abcd", "abc")).toBe(false);
    expect(sameKey("", "abc")).toBe(false);
    expect(sameKey("çç", "abcd")).toBe(false); // bayt uzunluğu eşit, karakter sayısı değil
  });
  it("showAllowed: doğru anahtar + taze sonuç; yanlış/eksik anahtar ya da süresi geçmiş sonuç reddedilir", () => {
    const s = new PresentationStore(3);
    const far = Math.floor(Date.now() / 1000) + 600;
    const p = s.create(
      { presentationId: "x", expiresAt: far } as PresentationSession,
      {} as Policy,
      { t: 0, step: "x" },
      undefined,
      branchesFor(s, "x", far),
    );
    expect(s.showAllowed(p, p.showKey)).toBe(false); // sonuç yok
    p.result = {} as never;
    p.resultAt = 1_000_000;
    expect(s.showAllowed(p, p.showKey, 1_000_000 + 1000)).toBe(true);
    expect(s.showAllowed(p, p.showKey + "x", 1_000_000 + 1000)).toBe(false);
    expect(s.showAllowed(p, p.showKey.slice(1), 1_000_000 + 1000)).toBe(false);
    expect(s.showAllowed(p, undefined, 1_000_000 + 1000)).toBe(false);
    expect(s.showAllowed(p, p.showKey, 1_000_000 + SHOW_TTL_MS + 1)).toBe(false);
  });
});

describe.skipIf(!ready)("apps/verify uç sertleştirmesi", () => {
  it("POST /presentations, /vp/response, /terminal/verify sınırı aşınca 429", async () => {
    const one = { burst: 1, perMin: 1 };
    const app = await buildVerifyApp(cfg(), { rateRules: { presentations: one, vpResponse: one, terminal: one } });
    const post = (url: string, payload: Record<string, unknown>) =>
      app.inject({ method: "POST", url, headers: { "content-type": "application/json" }, payload });
    // bilinmeyen politika jeton harcamaz; beyansız istekler ortak kovadan
    expect((await post("/presentations", { policy_id: "yok" })).statusCode).toBe(400);
    const policy = ((await app.inject({ url: "/policies" })).json() as Array<{ policy_id: string }>)[0].policy_id;
    expect((await post("/presentations", { policy_id: policy })).statusCode).toBeLessThan(400);
    const lim = await post("/presentations", { policy_id: policy });
    expect(lim.statusCode).toBe(429);
    expect(lim.headers["retry-after"]).toBeDefined();
    // yanıt ucu: bilinmeyen sunum jeton harcamaz (sel başkasının yanıtını durdurmaz); sınır çekim dalı başına
    expect((await post("/vp/response", {})).statusCode).toBe(400);
    expect((await post("/vp/response", {})).statusCode).toBe(400);
    const app2 = await buildVerifyApp(cfg(), { rateRules: { vpResponse: one } });
    const made = await app2.inject({
      method: "POST",
      url: "/presentations",
      headers: { "content-type": "application/json", accept: "application/json" },
      payload: { policy_id: policy },
    });
    const pid = (made.json() as { presentation_id: string }).presentation_id;
    const junk = (kid: string) =>
      Buffer.from(JSON.stringify({ alg: "ECDH-ES", enc: "A128GCM", kid })).toString("base64url") + ".x.y.z.w";
    const respond = (kid: string) =>
      app2.inject({
        method: "POST",
        url: "/vp/response",
        headers: { "content-type": "application/json" },
        payload: { response: junk(kid) },
      });
    // üç çekim = üç dal (gerçek cüzdan dal 1, QR'ı gören biri dal 2 ve 3); `state` yalnız istek nesnesinde
    const states: string[] = [];
    for (let i = 0; i < 3; i++) {
      const r = await app2.inject({ url: `/vp/req/${pid}` });
      expect(r.statusCode).toBe(200);
      states.push(
        (JSON.parse(Buffer.from(r.body.split(".")[1], "base64url").toString("utf8")) as { state: string }).state,
      );
    }
    const [real, attacker, attacker2] = app2.presentations.get(pid)!.branches.list();
    const kidOf = (branchId: string) => `enc-${pid}.${branchId}`;
    // kontrol 2026-11-03 (K16): kova ÇEKİM DALI başına — saldırganın dalına sel gerçek cüzdanın dalını 429'a düşürmez
    expect((await respond(kidOf(attacker.branchId))).statusCode).toBe(400); // çözülemedi (sunum tüketilmez)
    const lim2 = await respond(kidOf(attacker.branchId));
    expect(lim2.statusCode).toBe(429); // aynı dala ikinci deneme: sınır
    expect(lim2.headers["retry-after"]).toBeDefined();
    expect((await respond(kidOf(real.branchId))).statusCode).toBe(400); // gerçek cüzdanın dalı: kovası dolu, çözme denendi (429 değil)
    expect((await respond(kidOf(real.branchId))).statusCode).toBe(429);
    // şifresiz ret yolu da dal başına: saldırgan kendi dalına (3) ret selini basar; sunum açık kalır, dal 2'nin kovası ayrı
    const decline = (state: string) =>
      app2.inject({
        method: "POST",
        url: "/vp/response",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        payload: `error=access_denied&state=${encodeURIComponent(state)}`,
      });
    expect((await decline(states[2])).statusCode).toBe(200); // dal 3 kapandı (sunum açık: birden çok çekim)
    expect((await decline(states[2])).statusCode).toBe(429);
    expect((await decline("yok")).statusCode).toBe(400); // bilinmeyen state kova harcamaz
    expect(app2.presentations.get(pid)!.branches.used).toBe(false);
    expect(attacker2.closed).toBe("declined");
    // dalsız ve bilinmeyen `kid` kovaya ulaşmadan ucuz 400: jeton harcamaz, sınırdan etkilenmez
    expect((await respond(`enc-${pid}`)).json().error_description).toBe("unknown request object");
    expect((await respond(`enc-${pid}.yok`)).json().error_description).toBe("unknown request object");
    expect((await respond("enc-baska-sunum")).json().error_description).toBe("unknown presentation");
    expect((await respond("enc-baska-sunum.dal")).statusCode).toBe(400);
    // kontrol 2026-11-10: dalsız DC API `kid`'i (`enc-dc-<sunum>`) sunum kimliğinden türer — QR'ı gören yazabilir.
    // DC API nesnesi olmayan sunumda ucuz 400; kova (burst 1) hiç harcanmaz
    for (let i = 0; i < 3; i++) {
      const r = await respond(`enc-dc-${pid}`);
      expect(r.statusCode).toBe(400);
      expect(r.json().error_description).toBe("unknown request object");
    }
    // DC API nesnesi OLAN sunumda çöp yanıt önce çözülmeye çalışılır: çözülemeyen kova ve kilit harcamaz — sayfadan gelecek
    // gerçek yanıt 429'a ya da "işleniyor"a düşmez
    const dcMade = await app2.inject({
      method: "POST",
      url: "/presentations",
      headers: { "content-type": "application/json", accept: "application/json" },
      payload: { policy_id: "age-over-18-mdoc", dc_api_origin: "https://shop.example" },
    });
    expect(dcMade.statusCode).toBeLessThan(400);
    const dc = dcMade.json() as { presentation_id: string; dc_mdoc_response_uri?: string };
    for (let i = 0; i < 3; i++) {
      const r = await respond(`enc-dc-${dc.presentation_id}`);
      expect(r.statusCode).toBe(400);
      expect(r.json().error_description).toBe("response could not be decrypted");
    }
    const dcp = app2.presentations.get(dc.presentation_id)!;
    expect(dcp.branches.busy).toBe(false);
    expect(dcp.branches.used).toBe(false);
    expect(dcp.branches.begin()).toBe("ok"); // kilit boşta
    dcp.branches.end();
    // ISO 18013-7 Ek C ucu (sunum kimliği adreste): çöp gövde de kova harcamaz
    if (dc.dc_mdoc_response_uri)
      for (let i = 0; i < 3; i++) {
        const r = await app2.inject({
          method: "POST",
          url: `/vp/dc-mdoc/${dc.presentation_id}`,
          headers: { "content-type": "application/json" },
          payload: { response: "AAAA" },
        });
        expect(r.statusCode).toBe(400);
        expect(r.json().error_description).toBe("response could not be decrypted");
      }
    await app2.close();
    expect((await post("/terminal/verify", { token: "x" })).statusCode).toBe(404); // gerçek ağ biçimli liste: kapı yok
    expect((await post("/terminal/verify", { token: "x" })).statusCode).toBe(429);
    await app.close();
  });

  it("ADR-0067 RQ5 (2026-10-29): istek nesnesi çekimi istemci adresi başına sınırlı — bir adresin seli başka adresin çekimini 429'a düşürmez; sunum başına kova yok", async () => {
    const app = await buildVerifyApp(cfg(), { rateRules: { vpRequest: { burst: 3, perMin: 1 } } });
    const policy = ((await app.inject({ url: "/policies" })).json() as Array<{ policy_id: string }>)[0].policy_id;
    const made = await app.inject({
      method: "POST",
      url: "/presentations",
      headers: { "content-type": "application/json", accept: "application/json" },
      payload: { policy_id: policy },
    });
    const pid = (made.json() as { presentation_id: string }).presentation_id;
    const fetchFrom = (ip: string) => app.inject({ method: "GET", url: `/vp/req/${pid}`, remoteAddress: ip });
    for (let i = 0; i < 3; i++) expect((await fetchFrom("198.51.100.9")).statusCode).toBe(200);
    const lim = await fetchFrom("198.51.100.9");
    expect(lim.statusCode).toBe(429);
    expect(lim.headers["retry-after"]).toBeDefined();
    // gerçek cüzdan başka adresten: aynı sunumun isteğini alır
    expect((await fetchFrom("203.0.113.20")).statusCode).toBe(200);
    // bilinmeyen sunum jeton harcamaz
    expect((await app.inject({ method: "GET", url: `/vp/req/yok`, remoteAddress: "192.0.2.1" })).statusCode).toBe(404);
    await app.close();
  });

  it("LAN güven listesi aynası: kök içindeki dosya sunulur, mutlak yol ve kök dışı reddedilir", async () => {
    const prev = process.env.TAMGA_VERIFY_SERVE_TRUST;
    process.env.TAMGA_VERIFY_SERVE_TRUST = "1";
    try {
      const app = await buildVerifyApp(cfg());
      expect((await app.inject({ method: "GET", url: "/trust/lotl.json" })).statusCode).toBe(200);
      for (const bad of ["/trust//etc/passwd", "/trust/%2Fetc%2Fpasswd", "/trust/C:/x", "/trust/keys/..%2F..%2Fx"])
        expect((await app.inject({ method: "GET", url: bad })).statusCode, bad).toBe(400);
      // yönlendirici "../"yı kendisi sadeleştirir: kök dışındaki dosya hiçbir yoldan sunulmaz
      expect((await app.inject({ method: "GET", url: "/trust/../package.json" })).statusCode).not.toBe(200);
      await app.close();
    } finally {
      if (prev === undefined) delete process.env.TAMGA_VERIFY_SERVE_TRUST;
      else process.env.TAMGA_VERIFY_SERVE_TRUST = prev;
    }
  });
});

describe("Ek C okuyucu imzası x5chain (0.6.0)", () => {
  it("yaprak + ara sertifika, kök hariç — cüzdan zinciri çapaya bağlayabilir", async () => {
    cryptoProvider.set(webcrypto as unknown as Crypto);
    const ALG = { name: "ECDSA", namedCurve: "P-256", hash: "SHA-256" } as const;
    const gen = async () => (await webcrypto.subtle.generateKey(ALG, true, ["sign", "verify"])) as CryptoKeyPair;
    const [rk, ck, lk] = [await gen(), await gen(), await gen()];
    const notBefore = new Date(Date.now() - 86400_000);
    const notAfter = new Date(Date.now() + 86400_000);
    const root = await X509CertificateGenerator.createSelfSigned({
      serialNumber: "01",
      name: "CN=Root (test), C=TR",
      notBefore,
      notAfter,
      signingAlgorithm: ALG,
      keys: rk,
      extensions: [
        new BasicConstraintsExtension(true, 1, true),
        new KeyUsagesExtension(KeyUsageFlags.keyCertSign, true),
      ],
    });
    const ca = await X509CertificateGenerator.create({
      serialNumber: "02",
      subject: "CN=Access CA (test), C=TR",
      issuer: root.subject,
      notBefore,
      notAfter,
      signingAlgorithm: ALG,
      publicKey: ck.publicKey,
      signingKey: rk.privateKey,
      extensions: [
        new BasicConstraintsExtension(true, 0, true),
        new KeyUsagesExtension(KeyUsageFlags.keyCertSign, true),
      ],
    });
    const leaf = await X509CertificateGenerator.create({
      serialNumber: "03",
      subject: "CN=Verifier (test), C=TR",
      issuer: ca.subject,
      notBefore,
      notAfter,
      signingAlgorithm: ALG,
      publicKey: lk.publicKey,
      signingKey: ck.privateKey,
      extensions: [new KeyUsagesExtension(KeyUsageFlags.digitalSignature, true)],
    });
    const keyB64 = Buffer.from(await webcrypto.subtle.exportKey("pkcs8", lk.privateKey)).toString("base64");
    const keyPem = `-----BEGIN PRIVATE KEY-----\n${keyB64.match(/.{1,64}/g)!.join("\n")}\n-----END PRIVATE KEY-----\n`;
    const signer = await pemRpSigner(keyPem, [leaf, ca, root].map((c) => c.toString("pem")).join("\n"));
    const ra = annexCReaderAuth(signer)!;
    const der = (c: { rawData: ArrayBuffer }) => Buffer.from(c.rawData).toString("hex");
    expect(ra.x5chain.map((d) => Buffer.from(d).toString("hex"))).toEqual([der(leaf), der(ca)]);
    expect(typeof ra.signer.sign).toBe("function");
    // ara sertifikasız (yaprak doğrudan kökten) imzacıda yalnız yaprak
    const only = annexCReaderAuth({ leafDer: signer.leafDer, sign: signer.sign })!;
    expect(only.x5chain).toHaveLength(1);
  });
});

describe.skipIf(!ready)("C5-4 / C4-2 (güvenlik incelemesi 2026-11-18): beklenmeyen hata iletisi dışarı çıkmaz", () => {
  it("gövdesiz POST /presentations: 500 genel ileti (iç hata metni yok); bilerek verilen 4xx iletisini korur", async () => {
    const app = await buildVerifyApp(cfg(), {});
    const err = console.error;
    const logged: string[] = [];
    console.error = (...a: unknown[]) => void logged.push(a.join(" "));
    try {
      const r = await app.inject({ method: "POST", url: "/presentations" });
      expect(r.statusCode).toBe(500);
      expect(r.json()).toEqual({ statusCode: 500, error: "Internal Server Error", message: "internal error" });
      expect(r.body).not.toMatch(/policy_id|undefined|Cannot read/);
      expect(logged.join("\n")).not.toMatch(/policy_id|Cannot read/); // günlükte yalnız rota ve hata türü
      const bad = await app.inject({
        method: "POST",
        url: "/presentations",
        headers: { "content-type": "application/json" },
        payload: "{not json",
      });
      expect(bad.statusCode).toBe(400); // Fastify'ın bilerek verdiği hata kodu korunur
    } finally {
      console.error = err;
      await app.close();
    }
  });
});

describe("ortak hata yanıtı (denetim turu D)", () => {
  it("5xx hatanın iletisi `statusCode` taşısa da yanıta girmez; 4xx iletisi kalır", async () => {
    const app = Fastify({ logger: false });
    installErrorHandler(app, "test");
    app.get("/up", async () => {
      throw Object.assign(new Error("db host 10.1.2.3 refused"), { statusCode: 503 });
    });
    app.get("/bad", async () => {
      throw Object.assign(new Error("body must be an object"), { statusCode: 400 });
    });
    const err = console.error;
    console.error = () => {};
    try {
      const up = await app.inject({ method: "GET", url: "/up" });
      expect(up.statusCode).toBe(503);
      expect(up.json()).toEqual({ statusCode: 503, error: "Service Unavailable", message: "internal error" });
      expect(up.body).not.toContain("10.1.2.3");
    } finally {
      console.error = err;
    }
    const bad = await app.inject({ method: "GET", url: "/bad" });
    expect(bad.json()).toMatchObject({ statusCode: 400, message: "body must be an object" });
  });
});

describe.skipIf(!ready)("Ek C yanıt ucu (/vp/dc-mdoc): çözme işinden önce gövde ve istemci sınırı", () => {
  it("büyük gövde 413; çözülemeyen çöp gövdeler istemci başına sınırla 429 (olay döngüsü kilitlenmez)", async () => {
    const app = await buildVerifyApp(cfg(), { rateRules: { dcMdocOpen: { burst: 2, perMin: 1 } } as never });
    const made = await app.inject({
      method: "POST",
      url: "/presentations",
      headers: { "content-type": "application/json", accept: "application/json" },
      payload: { policy_id: "age-over-18-mdoc", dc_api_origin: "https://shop.example" },
    });
    const uri = (made.json() as { dc_mdoc_response_uri: string }).dc_mdoc_response_uri;
    const path = new URL(uri).pathname;
    const post = (response: string) =>
      app.inject({ method: "POST", url: path, headers: { "content-type": "application/json" }, payload: { response } });
    expect((await post("A".repeat(400 * 1024))).statusCode).toBe(413);
    expect((await post("AAAA")).statusCode).toBe(400);
    expect((await post("AAAA")).statusCode).toBe(400);
    const lim = await post("AAAA");
    expect(lim.statusCode).toBe(429);
    expect(app.presentations.get(path.split("/").pop()!)!.branches.used).toBe(false); // sunum tüketilmedi
  });
});

describe.skipIf(!ready)("örnek site passkey uçları: bellek seli başka kullanıcıların kayıtlarını attıramaz", () => {
  it("giriş seçenekleri seli bekleyen bir girişin isteğini düşürmez (istemci başına sınır)", async () => {
    const app = await buildVerifyApp(cfg(), { showcase: true });
    const hdr = { "content-type": "application/json", origin: "http://localhost", host: "localhost" };
    const options = (remoteAddress: string) =>
      app.inject({
        method: "POST",
        url: "/sample-site/passkey/login/options",
        headers: hdr,
        payload: {},
        remoteAddress,
      });
    const VICTIM = "198.51.100.20";
    const victim = (await options(VICTIM)).json() as { flow: string };
    let limited = false;
    for (let i = 0; i < 10_050 && !limited; i++) limited = (await options("203.0.113.66")).statusCode === 429;
    expect(limited).toBe(true);
    // kurbanın isteği hâlâ geçerli: "süresi dolmuş" (400) değil, passkey bu sitede kayıtlı değil (404)
    const v = await app.inject({
      method: "POST",
      url: "/sample-site/passkey/login/verify",
      headers: hdr,
      payload: { flow: victim.flow, response: { id: "yok" } },
      remoteAddress: VICTIM,
    });
    expect(v.statusCode).toBe(404);
  }, 240_000);
});
