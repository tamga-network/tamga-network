/**
 * The examples are real code: this test runs each one against the real packages (and, where possible, the real
 * reference verifier in-process), so the snippets shown on the docs site and tamga.network cannot go stale.
 */
import { describe, it, expect, beforeAll } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { issueSdJwtVc, pemIssuerSigner } from "@tamga-network/sd-jwt";
import { signStatusListToken, StatusBitstring, MIN_CAPACITY } from "@tamga-network/issuer";
import { pemRpSigner } from "@tamga-network/verifier";
import {
  SoftwareKeyProvider,
  MemoryKeyStore,
  parseVpUri,
  fetchRequestObject,
  verifyRequestObject,
  matchDcql,
  respond,
  newState,
  receiveCredentials,
  type Http,
} from "@tamga-network/wallet-core";
/** Test cüzdanı yerel adrese (verify.local) karşı koşar: wallet-core S11 yerel ağ istisnası açıkça açılır. */
const LAN = { allowLocalDevHost: true } as const;
import { buildVerifyApp } from "../apps/verify/src/app.js";
import { tamgaSignIn } from "./01-web-login/server.js";
import { createOwnVerifier } from "./02-verify-own-server/verifier.js";
import { institution } from "./03-issue-hosted/issuer.js";
import { institutionStatus } from "./04-check-institution/check.js";
import {
  checkRp as checkRpForTest,
  type Match as MatchForTest,
  type VpRequest as VpRequestForTest,
} from "@tamga-network/wallet-core";
/** ADR-0056 K8: testte `respond` için `checkRp` onayı (kayıtsız doğrulayıcı: engelleyici durum yok). */
const testApproval = (req: VpRequestForTest) =>
  checkRpForTest(null, req, { requested: [] } as unknown as MatchForTest, undefined, undefined, "none")
    .approval!; /* ADR-0100 UR2: test */

const ROOT = resolve(import.meta.dirname, "..");
const PKI = resolve(ROOT, "ops/pki");
const DIST = resolve(ROOT, "apps/trust-publisher/dist-test"); // test listesi (test/fixtures/registry; npm run setup)
const ready = existsSync(resolve(PKI, "rp-verify.pkcs8.pem")) && existsSync(resolve(DIST, "lotl.jws"));
const TRUST = "https://trust.test";
const ISS = "https://issuer.tamga.network/example-university";
const VCT = "urn:tamga:edu:DiplomaCredential:1";
const STATUS_URI = "https://status.tamga.network/feedfacefeedface";
const YEAR = 365 * 86400_000;

const pins = () =>
  (
    JSON.parse(readFileSync(resolve(DIST, "keys/root-fingerprints.json"), "utf8")) as {
      lotl_signing_keys: Array<{ fingerprint_sha256: string }>;
    }
  ).lotl_signing_keys.map((k) => k.fingerprint_sha256);
/** Serves the published trust files as if from https://trust.test. */
const trustFetch = (async (url: string | URL) => {
  const p = resolve(DIST, String(url).slice(TRUST.length + 1));
  return existsSync(p) ? new Response(readFileSync(p, "utf8")) : new Response("", { status: 404 });
}) as typeof fetch;
const rpSigner = () =>
  pemRpSigner(
    readFileSync(resolve(PKI, "rp-verify.pkcs8.pem"), "utf8"),
    readFileSync(resolve(PKI, "rp-verify.cert.pem"), "utf8"),
  );

describe.skipIf(!ready)("examples", () => {
  let statusTok = "";
  beforeAll(async () => {
    const st = await pemIssuerSigner(
      readFileSync(resolve(PKI, "issuer-bilgi-status.pkcs8.pem"), "utf8"),
      readFileSync(resolve(PKI, "issuer-bilgi-status.cert.pem"), "utf8"),
    );
    statusTok = await signStatusListToken({
      signer: st,
      iss: ISS,
      uri: STATUS_URI,
      bitstring: new StatusBitstring(MIN_CAPACITY),
      iat: Math.floor(Date.now() / 1000),
      ttlSec: 3600,
    });
  });

  it("02 — own server: request → wallet answers → ACCEPTED with only the requested fields; a replay is refused", async () => {
    const PUB = "http://own.test";
    const signer = await rpSigner();
    // the registrar's published registration certificate for this verifier's use (the test list itself carries none)
    const WRPRC = "eyJ0eXAiOiJyYy13cnArand0In0.e30.registration";
    const withWrprc = (async (url: string | URL) => {
      if (String(url) === `${TRUST}/wrprc/index.json`)
        return Response.json({
          items: [
            {
              kind: "rp",
              client_id: signer.clientId,
              scope_id: "job-application-1",
              path: "wrprc/rp/x/job-application-1.jwt",
            },
          ],
        });
      if (String(url) === `${TRUST}/wrprc/rp/x/job-application-1.jwt`) return new Response(WRPRC);
      return trustFetch(url as string);
    }) as typeof fetch;
    // count what the verifier fetches: the trust lists and the anchor log must be re-read on a timer, not only at start-up
    const fetched: string[] = [];
    const counted = (async (url: string | URL) => {
      fetched.push(String(url).slice(TRUST.length + 1));
      return withWrprc(url as string);
    }) as typeof fetch;
    const v = await createOwnVerifier({
      trustBase: TRUST,
      rootFingerprints: pins(),
      signer,
      publicBase: PUB,
      allowLocalDevHost: true,
      registrationScope: "job-application-1",
      fetch: counted,
      fetchStatus: async (u) => (u === STATUS_URI ? statusTok : null),
      anchorMaxAgeMs: YEAR,
    });
    const loads = (f: string) => fetched.filter((x) => x === f).length;
    expect([loads("lotl.jws"), loads("tl-tr.jws"), loads("anchors.jsonl")]).toEqual([1, 1, 1]);
    const atStart = v.trust;
    await v.refresh(); // what your timer calls (more often than freshness.max_anchor_lag_sec)
    expect([loads("lotl.jws"), loads("tl-tr.jws"), loads("anchors.jsonl")]).toEqual([2, 2, 2]);
    expect(v.trust).not.toBe(atStart); // the reloaded set is the one verifications use from now on
    expect(v.trust.freshness().healthy).toBe(true);
    // a use without a published registration certificate fails loudly (Tamga Wallet would refuse the request)
    const unregistered = await createOwnVerifier({
      trustBase: TRUST,
      rootFingerprints: pins(),
      signer,
      publicBase: PUB,
      allowLocalDevHost: true,
      registrationScope: "campus-access-1",
      fetch: withWrprc,
      anchorMaxAgeMs: YEAR,
    });
    await expect(unregistered.start()).rejects.toThrow(/no registration certificate/);
    // the test list below is not anchored in the published lists, so load it explicitly
    await v.statusCache.refresh([STATUS_URI]);
    // a diploma in a wallet
    const now = Math.floor(Date.now() / 1000);
    const catalogue = JSON.parse(readFileSync(resolve(ROOT, "packages/schemas/dist/index.json"), "utf8")) as Array<{
      vct: string;
      content_hash: string;
    }>;
    const keys = new SoftwareKeyProvider(new MemoryKeyStore());
    const cnf = await keys.generate("w.0");
    const issued = await issueSdJwtVc({
      signer: await pemIssuerSigner(
        readFileSync(resolve(PKI, "issuer-bilgi.pkcs8.pem"), "utf8"),
        readFileSync(resolve(PKI, "issuer-bilgi.cert.pem"), "utf8"),
      ),
      iss: ISS,
      vct: VCT,
      vctIntegrity: catalogue.find((c) => c.vct === VCT)!.content_hash,
      iat: now,
      cnfJwk: cnf as never,
      status: { status_list: { idx: 9, uri: STATUS_URI } },
      claims: {
        family_name: "Example",
        given_name: "Graduate",
        birth_date: "2000-01-01",
        awarding_body_name: { "tr-TR": "Örnek Üniversitesi (DEMO)" },
        awarding_body_id: "example-university",
        awarding_body_country: "TR",
        qualification_title: { "tr-TR": "Bilgisayar Müh." },
        eqf_level: 6,
        isced_f_code: "0613",
        awarding_date: "2025-06-30",
        grade: "3.4",
        is_graduate: true,
        graduated_before: 2026,
      },
      sdPolicy: { grade: "always" },
    });
    const wallet = receiveCredentials(
      newState("w"),
      {
        credentialIssuer: ISS,
        vct: VCT,
        issuedAt: now,
        copies: [{ combined: issued.combined, keyRef: "w.0", cnf }],
        metadata: {
          credential_issuer: ISS,
          credential_endpoint: ISS + "/credential",
          credential_configurations_supported: { [VCT]: { format: "dc+sd-jwt" } },
        },
      },
      { now, trust: "none" },
    ).state;

    // your server's two routes, as the wallet sees them
    let outcome: Awaited<ReturnType<typeof v.handleResponse>> | null = null;
    let lastJwe = "";
    const http: Http = async (url, init) => {
      if (url.startsWith(`${PUB}/vp/req/`)) {
        const jwt = await v.requestObject(url.slice(`${PUB}/vp/req/`.length));
        return { status: jwt ? 200 : 404, text: async () => jwt ?? "" };
      }
      if (url === `${PUB}/vp/response`) {
        lastJwe = decodeURIComponent(String(init?.body).replace(/^response=/, ""));
        outcome = await v.handleResponse(lastJwe);
        return { status: 200, text: async () => "{}" };
      }
      return { status: 404, text: async () => "" };
    };

    const { qrPayload } = await v.start();
    const uri = parseVpUri(qrPayload, LAN);
    const reqJwt = await fetchRequestObject(uri.requestUri, http, LAN);
    const reqClaims = JSON.parse(Buffer.from(reqJwt.split(".")[1], "base64url").toString("utf8"));
    expect(reqClaims.verifier_info).toEqual([{ format: "registration_cert", data: WRPRC }]);
    const req = verifyRequestObject(reqJwt, uri.clientId, LAN);
    // someone who photographed the QR fetches it too: own branch (other state), and their forged "declined" closes only that
    const atkJwt = await fetchRequestObject(uri.requestUri, http, LAN);
    const atkState = JSON.parse(Buffer.from(atkJwt.split(".")[1], "base64url").toString("utf8")).state as string;
    expect(atkState).not.toBe(req.state);
    expect(v.handleDecline(atkState)).toEqual({ presentationRejected: false });
    // an answer that cannot be decrypted changes nothing
    const junk =
      Buffer.from(JSON.stringify({ alg: "ECDH-ES", enc: "A128GCM", kid: req.encJwk.kid })).toString("base64url") +
      ".x.y.z.w";
    await expect(v.handleResponse(junk)).rejects.toThrow();
    const { matches } = matchDcql(req.dcql, wallet.credentials);
    const copy = matches[0].credential.copies[0];
    await respond({
      approval: testApproval(req),
      request: req,
      matches: [{ match: matches[0], keyRef: copy.keyRef, combined: copy.combined, disclose: matches[0].requested }],
      keys,
      http,
      now,
    });
    const out = outcome as unknown as Extract<Awaited<ReturnType<typeof v.handleResponse>>, { declined: false }>;
    expect(out.declined).toBe(false);
    expect(out.result.failed_reason).toBeNull();
    expect(out.result.outcome).toBe("ACCEPTED");
    expect([...out.result.disclosed_claims].sort()).toEqual(
      ["awarding_body_name", "eqf_level", "is_graduate", "qualification_title"].sort(),
    );
    for (const personal of ["family_name", "given_name", "birth_date", "grade"])
      expect(out.claims).not.toHaveProperty(personal); // not requested → never sent
    await expect(v.handleResponse(lastJwe)).rejects.toThrow(/already answered/);
  });

  it("01 — website: the server opens the presentation with its signed assertion; the page gets only a status token", async () => {
    const app = await buildVerifyApp(
      {
        publicBase: "http://verify.local",
        port: 0,
        clientId: "", // set from the access certificate (x509_hash)
        pkiDir: PKI,
        trustDist: DIST,
        stateCode: "TR",
        trustReloadSec: 60,
        statusPrefetchSec: 60,
        dataDir: join(tmpdir(), "tamga-examples-" + process.pid),
        requireRpAuth: true,
      },
      { fetchText: async () => null },
    );
    const inject = (async (url: string | URL, init?: RequestInit) => {
      const r = await app.inject({
        method: (init?.method ?? "GET") as "GET" | "POST",
        url: String(url).slice("http://verify.local".length),
        headers: init?.headers as Record<string, string>,
        payload: init?.body as string | undefined,
      });
      return new Response(r.body, { status: r.statusCode });
    }) as typeof fetch;
    const site = tamgaSignIn({ verifier: "http://verify.local", rp: await rpSigner(), siteSecret: "s", fetch: inject });
    const session: { tamgaPresentationId?: string } = {};
    const started = await site.start(session, "site-signup");
    expect(started.qr_payload).toContain("request_uri=");
    expect(started.status_token.length).toBeGreaterThan(16);
    // the id stays in the session of the browser that opened it; it is never taken from the request
    expect(session.tamgaPresentationId).toBe(started.presentation_id);
    expect(await site.finish(session)).toEqual({ ok: false, outcome: "PENDING" });
    expect(session.tamgaPresentationId).toBe(started.presentation_id); // still pending: kept
    // another browser (a bystander who read the id from the QR code) has no presentation in its session
    expect(await site.finish({})).toEqual({ ok: false, outcome: "REJECTED" });
    expect(site.finish.length).toBe(1);
  });

  it("03 — hosted issuing: scoped API key on /{slug}/api/v1; the PIN is not inside the link", async () => {
    const calls: Array<{ url: string; auth: string | null; body: unknown }> = [];
    const fake = (async (url: string | URL, init?: RequestInit) => {
      const h = new Headers(init?.headers);
      calls.push({
        url: String(url),
        auth: h.get("authorization"),
        body: init?.body ? JSON.parse(String(init.body)) : null,
      });
      if (String(url).endsWith("/revocations"))
        return new Response(JSON.stringify({ message: "credential not found" }), { status: 404 });
      return new Response(
        JSON.stringify({
          offer_id: "o1",
          tx_code: "123456",
          expires_at: 1,
          offer_uri: "u",
          deep_link: "openid-credential-offer://?x",
        }),
      );
    }) as typeof fetch;
    const uni = institution({ apiKey: "tmg_example-university_k", slug: "example-university", fetch: fake });
    const offer = await uni.offerDiploma("121200001");
    expect(calls[0].url).toBe("https://issuer.tamga.network/example-university/api/v1/offers");
    expect(calls[0].auth).toBe("Bearer tmg_example-university_k");
    expect(calls[0].body).toMatchObject({ subject_id: "121200001", vct: VCT });
    expect(offer.deepLink).not.toContain(offer.txCode);
    expect(await uni.cancel("nope", "test")).toBeNull();
  });

  it("04 — trust lists: registered, active and authorized for diplomas; unknown institution", async () => {
    const s = await institutionStatus(TRUST, pins(), "example-university", VCT, { fetch: trustFetch });
    expect(s).toMatchObject({ registered: true, status: "ACTIVE", authorized: true, category: "EDUCATION" });
    expect((await institutionStatus(TRUST, pins(), "yok", VCT, { fetch: trustFetch })).registered).toBe(false);
    expect(
      (
        await institutionStatus(TRUST, pins(), "example-university", "urn:tamga:tkt:EventTicket:1", {
          fetch: trustFetch,
        })
      ).authorized,
    ).toBe(false);
  });
});

describe.skipIf(!ready || !existsSync(resolve(PKI, "rp-issuer-bilgi.pkcs8.pem")))(
  "05 — institution lookup endpoint",
  () => {
    const URL_ = "https://sis.example.edu/tamga";
    const graduate = {
      id: "p-1",
      student_no: "2019001",
      family_name: "Örnek",
      given_name: "Ayla",
      birth_date: "2001-02-03",
      personal_administrative_number: "10000000147",
      programme_title_tr: "Bilgisayar Mühendisliği",
      study_level: 6,
      enrollment_year: 2019,
      student_status: "ACTIVE" as const,
      graduate: { qualification_tr: "Lisans", eqf_level: 6, awarding_date: "2023-06-30" },
    };
    const student = {
      ...graduate,
      id: "p-2",
      student_no: "2024001",
      personal_administrative_number: "10000000257",
      graduate: undefined,
    };
    /** Signs a request exactly as the hosted service does (apps/issuer source.ts): ES256, x5c = access certificate. */
    const sign = async (name: string, claims: Record<string, unknown>, over: Record<string, unknown> = {}) => {
      const { SignJWT, importPKCS8 } = await import("jose");
      const { derToB64, pemToDer, x509HashClientId } = await import("@tamga-network/core");
      const der = pemToDer(readFileSync(resolve(PKI, `${name}.cert.pem`), "utf8"));
      const key = await importPKCS8(readFileSync(resolve(PKI, `${name}.pkcs8.pem`), "utf8"), "ES256");
      const now = Math.floor(Date.now() / 1000);
      return new SignJWT({ ...claims })
        .setProtectedHeader({ alg: "ES256", typ: "tamga-source-request+jwt", x5c: [derToB64(der)] })
        .setIssuer(String(over.iss ?? x509HashClientId(der)))
        .setAudience(String(over.aud ?? URL_))
        .setIssuedAt(now)
        .setExpirationTime(now + 60)
        .setJti(String(over.jti ?? Math.random().toString(36).slice(2)))
        .sign(key);
    };

    it("answers the hosted service with one minimal record; refuses other callers, other audiences and replays", async () => {
      const { fetchListTrustSource, verifyJws } = await import("@tamga-network/trust");
      const { institutionSource, memoryStore } = await import("./05-institution-source/source.js");
      const { source } = await fetchListTrustSource(
        TRUST,
        async (url) => {
          const r = await trustFetch(url);
          return { status: r.status, text: () => r.text() };
        },
        { rootFingerprints: pins(), verifyJws },
      );
      const answer = institutionSource({
        url: URL_,
        trust: () => source,
        callers: ["issuer.tamga.network"], // the hosted service's record for this institution in the test list
        store: memoryStore([graduate, student]),
      });
      const ask = async (claims: Record<string, unknown>, name = "rp-issuer-bilgi", over = {}) =>
        answer({ request: await sign(name, claims, over) });

      // lookup by the matching keys → the record, without the national ID number
      const found = await ask({
        op: "lookup",
        vct: "urn:tamga:edu:DiplomaCredential:1",
        match: { personal_administrative_number: "10000000147", birth_date: "2001-02-03" },
      });
      expect(found.status).toBe(200);
      const subj = (found.body as { subject: Record<string, unknown> }).subject;
      expect(subj).toMatchObject({ id: "p-1", graduate: { eqf_level: 6 } });
      expect(JSON.stringify(found.body)).not.toContain("10000000147");
      // fetch by your own opaque reference; a student certificate carries no graduation block
      const st = await ask({ op: "fetch", vct: "urn:tamga:edu:StudentCredential:1", subject_ref: "p-2" });
      expect(st.status).toBe(200);
      expect((st.body as { subject: Record<string, unknown> }).subject.graduate).toBeUndefined();
      // no diploma for a current student; unknown person → 404
      expect((await ask({ op: "fetch", vct: "urn:tamga:edu:DiplomaCredential:1", subject_ref: "p-2" })).status).toBe(
        404,
      );
      expect((await ask({ op: "fetch", vct: "urn:tamga:edu:StudentCredential:1", subject_ref: "nobody" })).status).toBe(
        404,
      );
      // a different relying party of the list (the reference verifier) is not an agreed caller
      expect(
        (await ask({ op: "fetch", vct: "urn:tamga:edu:StudentCredential:1", subject_ref: "p-2" }, "rp-verify")).status,
      ).toBe(401);
      // a request meant for another endpoint, a wrong issuer claim, a replay
      expect(
        (
          await ask({ op: "fetch", vct: "urn:tamga:edu:StudentCredential:1", subject_ref: "p-2" }, undefined, {
            aud: "https://other.example",
          })
        ).status,
      ).toBe(401);
      expect(
        (
          await ask({ op: "fetch", vct: "urn:tamga:edu:StudentCredential:1", subject_ref: "p-2" }, undefined, {
            iss: "x509_hash:AAAA",
          })
        ).status,
      ).toBe(401);
      const once = await sign("rp-issuer-bilgi", {
        op: "fetch",
        vct: "urn:tamga:edu:StudentCredential:1",
        subject_ref: "p-2",
      });
      expect((await answer({ request: once })).status).toBe(200);
      expect((await answer({ request: once })).status).toBe(401);
      // garbage
      expect((await answer({ request: "x.y" })).status).toBe(400);
      expect((await answer(null)).status).toBe(400);
    });
  },
);

describe("05 — institution lookup endpoint: malformed requests", () => {
  const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const opts = () => ({
    url: "https://sis.example.edu/tamga",
    trust: () => {
      throw new Error("trust list unavailable");
    },
    callers: ["issuer.tamga.network"],
    store: { byMatch: async () => null, byId: async () => null },
  });

  it("a header or payload that is not an object, or an x5c that is not a list of strings, is refused (never thrown)", async () => {
    const { institutionSource } = await import("./05-institution-source/source.js");
    const answer = institutionSource(opts());
    const good = { alg: "ES256", typ: "tamga-source-request+jwt" };
    for (const request of [
      "bnVsbA.e30.x", // header: null
      `${b64(good)}.bnVsbA.x`, // payload: null
      `${b64([1])}.e30.x`,
      `${b64({ ...good, x5c: [0] })}.e30.x`,
      `${b64({ ...good, x5c: "AAAA" })}.e30.x`,
      `${b64({ ...good, x5c: [{}] })}.e30.x`,
    ]) {
      const a = await answer({ request });
      expect(a.status, request).toBeGreaterThanOrEqual(400);
      expect(a.status, request).toBeLessThan(500);
    }
  });

  it("the Node handler answers 500 instead of leaving a failure unhandled", async () => {
    const { nodeHandler } = await import("./05-institution-source/source.js");
    const { createServer } = await import("node:http");
    const server = createServer(nodeHandler(opts()));
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    try {
      const { port } = server.address() as { port: number };
      const header = Buffer.from(
        JSON.stringify({ alg: "ES256", typ: "tamga-source-request+jwt", x5c: ["AAAA"] }),
      ).toString("base64url");
      const r = await fetch(`http://127.0.0.1:${port}/`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ request: `${header}.e30.x` }),
      });
      expect(r.status).toBe(500); // the trust list failed: no detail leaves the process
      expect(await r.json()).toEqual({ error: "server_error" });
    } finally {
      server.close();
    }
  });
});
