/**
 * ADR-0026 (2026-12-04 değişikliği) — belge istemeyen istek (yalnız site takma adı, `site-signin`) de kayıt sertifikası taşır:
 * doğrulayıcı kaydının geçerli kullanımlarından birininki. Cüzdan çekirdeğinin gerçek kapısından (ADR-0100 UR1; `"none"` yok)
 * geçer: doğrudan istekte doğrulayıcının, aracılı istekte asıl doğrulayıcının (ADR-0104) sertifikası. Belge isteyip hiçbir
 * kullanıma eşlenmeyen politika ve ACTIVE olmayan kayıt sertifikasız kalır. Sandbox listesi + PKI (kişisel veri yok).
 */
import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createRpAssertion, pemRpSigner, type Policy } from "@tamga-network/verifier";
import {
  checkRegistrationCerts,
  checkRp,
  registrarKeysOf,
  parseVpUri,
  rpRecordOf,
  verifyRequestObject,
  type Match,
  type RpRecord,
  type VpRequest,
} from "@tamga-network/wallet-core";
import { epochMillis } from "@tamga-network/core";
import { buildVerifyApp } from "../src/app.js";
import type { VerifyConfig } from "../src/config.js";
import { registrationPicksFor } from "../src/wrprc.js";

const ROOT = resolve(import.meta.dirname, "../../..");
const DIST = resolve(ROOT, "apps/trust-publisher/dist-sandbox");
const PKI = resolve(ROOT, "ops/pki-sandbox");
const BASE = "http://localhost:4105";
const LOCAL = { allowLocalDevHost: true };
const ready =
  ["rp-sikkebank", "rp-verify"].every((n) => existsSync(resolve(PKI, `${n}.pkcs8.pem`))) &&
  existsSync(resolve(DIST, "wrprc/index.json"));
const key = (n: string) => readFileSync(resolve(PKI, `${n}.pkcs8.pem`), "utf8");
const cert = (n: string) => readFileSync(resolve(PKI, `${n}.cert.pem`), "utf8");
/** cüzdan uygulamasının belgesiz eşleşmesi (`present.ts` NO_DOC) */
const NO_DOC = { queryId: "", credential: { vct: "pseudonym" }, requested: [] } as unknown as Match;

describe.skipIf(!ready)("site-signin kayıt sertifikası taşır (gerçek cüzdan kapısı)", () => {
  let app: Awaited<ReturnType<typeof buildVerifyApp>>;
  const registrarKeys = () => registrarKeysOf({ lotl: JSON.parse(readFileSync(resolve(DIST, "lotl.json"), "utf8")) });
  beforeAll(async () => {
    const cfg: VerifyConfig = {
      publicBase: BASE,
      port: 0,
      clientId: "",
      pkiDir: PKI,
      trustDist: DIST,
      stateCode: "TR",
      trustReloadSec: 60,
      statusPrefetchSec: 60,
      dataDir: join(tmpdir(), "tamga-verify-signin-" + process.pid + "-" + Math.random().toString(36).slice(2)),
      requireRpAuth: true,
      network: "sandbox",
    };
    app = await buildVerifyApp(cfg, { showcase: true, fetchText: async () => null });
  });
  afterAll(async () => {
    await app?.close();
  });

  const requestOf = async (qr: string): Promise<VpRequest> => {
    const uri = parseVpUri(qr, LOCAL);
    const fetched = await app.inject({ method: "GET", url: new URL(uri.requestUri).pathname });
    return verifyRequestObject(fetched.body.trim(), uri.clientId, LOCAL);
  };
  const regCerts = (req: VpRequest) =>
    (
      (req.payload as { verifier_info?: Array<{ format: string; credential_ids?: unknown }> }).verifier_info ?? []
    ).filter((e) => e.format === "registration_cert");

  it("örnek sitenin girişi: tek sertifika, credential_ids yok; kapı onay verir", async () => {
    const started = await app.inject({
      method: "POST",
      url: "/sample-site/start",
      headers: { "content-type": "application/json" },
      payload: { policy: "site-signin" },
    });
    expect(started.statusCode, started.body).toBe(200);
    const req = await requestOf((started.json() as { qr_payload: string }).qr_payload);
    const certs = regCerts(req);
    expect(certs).toHaveLength(1);
    expect(certs[0]).not.toHaveProperty("credential_ids");
    const rpRec = rpRecordOf(app.trust(), req.clientId) as RpRecord;
    const now = epochMillis(Date.now());
    const reg = checkRegistrationCerts(req, registrarKeys(), NO_DOC, now, undefined, {
      registeredFingerprints: [rpRec.access_cert_fingerprint_sha256],
    });
    expect(reg).toMatchObject({ present: true, valid: true, signerTrusted: true });
    const chk = checkRp(rpRec, req, NO_DOC, now, undefined, reg);
    expect(chk.approval).toBeTruthy();
    expect(chk.registrationReason).toBeUndefined();
  });

  it("aracılı giriş: asıl doğrulayıcının sertifikası; başka kimlikli kayıtla geçmez", async () => {
    const owner = await pemRpSigner(key("rp-sikkebank"), cert("rp-sikkebank"));
    const made = await app.inject({
      method: "POST",
      url: "/presentations",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        authorization: `Bearer ${await createRpAssertion(owner, BASE)}`,
      },
      payload: { policy_id: "site-signin" },
    });
    expect(made.statusCode, made.body).toBe(200);
    const req = await requestOf((made.json() as { qr_payload: string }).qr_payload);
    expect(req.onBehalfOf).toBeTruthy();
    expect(regCerts(req)).toHaveLength(1);
    const signerRec = rpRecordOf(app.trust(), req.clientId) as RpRecord;
    const ownerRec = rpRecordOf(app.trust(), req.onBehalfOf!) as RpRecord;
    const now = epochMillis(Date.now());
    const trust = { registeredFingerprints: [signerRec.access_cert_fingerprint_sha256] };
    const reg = checkRegistrationCerts(req, registrarKeys(), NO_DOC, now, undefined, trust, ownerRec);
    expect(reg).toMatchObject({ present: true, valid: true, signerTrusted: true });
    expect(checkRp(signerRec, req, NO_DOC, now, ownerRec, reg).approval).toBeTruthy();
    const other = { ...ownerRec, identifiers: [{ scheme: "TR-VKN", value: "TR9999999999" }] };
    expect(checkRegistrationCerts(req, registrarKeys(), NO_DOC, now, undefined, trust, other).valid).toBe(false);
  });
});

describe("registrationPicksFor", () => {
  const scope = (scope_id: string, valid_from: string, valid_until?: string) => ({
    scope_id,
    vct: "urn:tamga:id:IdentityAttestation:1",
    claims: ["given_name", "family_name"],
    valid_from,
    ...(valid_until ? { valid_until } : {}),
  });
  const rp = {
    status: "ACTIVE",
    scopes: [
      scope("signup", "2026-01-01T00:00:00Z"),
      scope("old", "2025-01-01T00:00:00Z", "2026-01-01T00:00:00Z"),
      scope("later", "2030-01-01T00:00:00Z"),
      scope("age", "2026-01-01T00:00:00Z"),
    ],
  } as unknown as Parameters<typeof registrationPicksFor>[1];
  const now = epochMillis(Date.parse("2026-12-04T00:00:00Z"));
  const signin = { policy_id: "site-signin", credentials: [], pseudonym: { mode: "single" } } as unknown as Policy;

  it("belgesiz politika: ACTIVE kaydın şu an geçerli kullanımları, kayıt sırasıyla", () => {
    expect(registrationPicksFor(signin, rp, now)).toEqual([
      { queryId: "pseudonym", scopeId: "signup" },
      { queryId: "pseudonym", scopeId: "age" },
    ]);
  });
  it("ACTIVE olmayan ya da olmayan kayıt: seçim yok (sertifikasız)", () => {
    expect(registrationPicksFor(signin, { ...rp!, status: "SUSPENDED" } as typeof rp, now)).toEqual([]);
    expect(registrationPicksFor(signin, null, now)).toEqual([]);
  });
  it("belge isteyip hiçbir kullanıma eşlenmeyen politika belgesiz yola düşmez", () => {
    const unmatched = {
      policy_id: "x",
      credentials: [{ id: "q", vct_values: ["urn:other:1"], required_claims: ["a"] }],
    } as unknown as Policy;
    expect(registrationPicksFor(unmatched, rp, now)).toEqual([]);
  });
});
