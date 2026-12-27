/**
 * ADR-0094 K7 — PID ile seçenek senaryosu gerçek istek yolundan: Sikke Bank (kurgusal doğrulayıcı) kendi erişim sertifikasıyla
 * `bank-account-opening-pid` sunumunu açar (sandbox doğrulayıcısı aracı) → cüzdan çekirdeği istek nesnesini doğrular, DCQL ile
 * cüzdandaki AB PID'i bulur (iç içe `address`, öğe öğe `nationalities`), asıl RP'yi denetler (`checkRp`) ve yanıt verir →
 * doğrulayıcı iptal listesini doğrulama anında sağlayıcı listesindeki iptal sunucusundan çeker → ACCEPTED, kurum ülkesi TR.
 * İptal edilmiş PID RED (D).
 */
import { existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createRpAssertion, pemRpSigner } from "@tamga-network/verifier";
import {
  issueSdJwtVc,
  pemIssuerSigner,
  signStatusListToken,
  StatusBitstring,
  MIN_CAPACITY,
  StatusValue,
} from "@tamga-network/sd-jwt";
import {
  checkRegistrationCerts,
  checkRp,
  matchDcql,
  registrarKeysOf,
  newState,
  parseDcApiRequest,
  parseVpUri,
  receiveCredentials,
  respond,
  rpRecordOf,
  verifyRequestObject,
  SoftwareKeyProvider,
  MemoryKeyStore,
  type Http,
  type RpRecord,
} from "@tamga-network/wallet-core";
import { epochMillis } from "@tamga-network/core";
import { buildVerifyApp } from "../src/app.js";
import type { VerifyConfig } from "../src/config.js";

const ROOT = resolve(import.meta.dirname, "../../..");
const DIST = resolve(ROOT, "apps/trust-publisher/dist-sandbox");
const PKI = resolve(ROOT, "ops/pki-sandbox");
const BASE = "http://localhost:4104";
const LOCAL = { allowLocalDevHost: true };
const ISS = "https://issuer.sandbox.tamga.network/pid-tr";
const VCT = "urn:eudi:pid:1";
const ready =
  ["rp-sikkebank", "rp-verify", "pid-tr-issuer", "pid-tr-status"].every((n) =>
    existsSync(resolve(PKI, `${n}.pkcs8.pem`)),
  ) && existsSync(resolve(DIST, "external/sandbox-pid-tr.jws"));
const key = (n: string) => readFileSync(resolve(PKI, `${n}.pkcs8.pem`), "utf8");
const cert = (n: string) => readFileSync(resolve(PKI, `${n}.cert.pem`), "utf8");

describe.skipIf(!ready)("ADR-0094 K7 — PID ile banka hesabı açma (gerçek istek yolu)", () => {
  let app: Awaited<ReturnType<typeof buildVerifyApp>>;
  const statusUris = {
    ok: "https://status.sandbox.tamga.network/pid-e2e-ok",
    rev: "https://status.sandbox.tamga.network/pid-e2e-rev",
  };
  const tokens = new Map<string, string>();
  const keys = new SoftwareKeyProvider(new MemoryKeyStore());
  beforeAll(async () => {
    const now = Math.floor(Date.now() / 1000);
    const st = await pemIssuerSigner(key("pid-tr-status"), cert("pid-tr-status"));
    for (const [uri, revoked] of [
      [statusUris.ok, false],
      [statusUris.rev, true],
    ] as const) {
      const bs = new StatusBitstring(MIN_CAPACITY);
      if (revoked) bs.set(7, StatusValue.INVALID);
      tokens.set(uri, await signStatusListToken({ signer: st, iss: ISS, uri, bitstring: bs, iat: now, ttlSec: 3600 }));
    }
    const cfg: VerifyConfig = {
      publicBase: BASE,
      port: 0,
      clientId: "",
      pkiDir: PKI,
      trustDist: DIST,
      stateCode: "TR",
      trustReloadSec: 60,
      statusPrefetchSec: 60,
      dataDir: join(tmpdir(), "tamga-verify-pid-" + process.pid + "-" + Math.random().toString(36).slice(2)),
      requireRpAuth: true,
      network: "sandbox",
    };
    // iptal listesi yalnız doğrulama anında çekilir (ön çekim çapalı listeleri bilir; PID listesi çapasız)
    app = await buildVerifyApp(cfg, { fetchText: async (u) => tokens.get(u) ?? null });
  });
  afterAll(async () => {
    await app?.close();
  });
  const http: Http = async (url, init) => {
    if (!url.startsWith(BASE)) throw new Error("host: " + url);
    const r = await app.inject({
      method: init?.method ?? "GET",
      url: url.slice(BASE.length),
      headers: init?.headers,
      payload: init?.body,
    });
    return { status: r.statusCode, text: async () => r.body };
  };

  async function walletWithPid(statusUri: string, ref = `pid-${statusUri.slice(-3)}`) {
    const now = Math.floor(Date.now() / 1000);
    const cnf = await keys.generate(ref);
    const issued = await issueSdJwtVc({
      signer: await pemIssuerSigner(key("pid-tr-issuer"), cert("pid-tr-issuer")),
      iss: ISS,
      vct: VCT,
      iat: now,
      exp: now + 365 * 86400,
      cnfJwk: cnf as never,
      status: { status_list: { idx: 7, uri: statusUri } },
      // barındırılan belge verenin `pidClaims` biçimi (tamga-platform apps/issuer/src/pid-provider.ts)
      claims: {
        given_name: "Aylin",
        family_name: "Kaya",
        birthdate: "2003-04-12",
        nationalities: ["TR"],
        address: { country: "TR", locality: "İstanbul" },
        personal_administrative_number: "990000000148",
        issuing_authority: "National Identity Authority — Türkiye (representative) (TEST)",
        issuing_country: "TR",
        date_of_issuance: "2026-11-21",
        date_of_expiry: "2031-11-21",
      },
      sdPolicy: {
        issuing_authority: "never",
        issuing_country: "never",
        date_of_issuance: "never",
        date_of_expiry: "never",
      },
      arrayElementSd: ["nationalities"],
      objectMemberSd: ["address"],
    });
    return receiveCredentials(
      newState("w"),
      {
        credentialIssuer: ISS,
        vct: VCT,
        issuedAt: now,
        copies: [{ combined: issued.combined, keyRef: ref, cnf }],
        metadata: { credential_issuer: ISS, credential_configurations_supported: {} } as never,
      },
      { trust: app.trust() },
    );
  }

  async function present(statusUri: string) {
    const r = await walletWithPid(statusUri);
    const owner = await pemRpSigner(key("rp-sikkebank"), cert("rp-sikkebank"));
    const auth = async () => `Bearer ${await createRpAssertion(owner, BASE)}`;
    const made = await app.inject({
      method: "POST",
      url: "/presentations",
      headers: { accept: "application/json", "content-type": "application/json", authorization: await auth() },
      payload: { policy_id: "bank-account-opening-pid" },
    });
    expect(made.statusCode, made.body).toBe(200);
    const { presentation_id, qr_payload } = made.json() as { presentation_id: string; qr_payload: string };
    const uri = parseVpUri(qr_payload, LOCAL);
    const fetched = await app.inject({ method: "GET", url: new URL(uri.requestUri).pathname });
    const req = verifyRequestObject(fetched.body.trim(), uri.clientId, LOCAL);
    const { matches } = matchDcql(req.dcql, r.state.credentials);
    expect(matches.length).toBe(1);
    expect(matches[0].credential.vct).toBe(VCT);
    const signerRec = rpRecordOf(app.trust(), req.clientId) as RpRecord;
    const ownerRec = rpRecordOf(app.trust(), req.onBehalfOf!) as RpRecord;
    // ADR-0100 UR1 + ADR-0104 IB1: aracılı istekte yayıncının ürettiği kayıt sertifikası, asıl doğrulayıcının kaydından türetilen
    // kimlikle eşleşir; onay yalnız bu denetimin sonucuyla verilir
    const registrarKeys = registrarKeysOf({ lotl: JSON.parse(readFileSync(resolve(DIST, "lotl.json"), "utf8")) });
    const reg = checkRegistrationCerts(
      req,
      registrarKeys,
      matches[0],
      epochMillis(Date.now()),
      undefined,
      { registeredFingerprints: [signerRec.access_cert_fingerprint_sha256] },
      ownerRec,
    );
    expect(reg).toMatchObject({ present: true, valid: true, signerTrusted: true });
    // başka bir doğrulayıcı adına (kimlik numarası farklı) aynı sertifika bu isteğe ait sayılmaz
    expect(
      checkRegistrationCerts(
        req,
        registrarKeys,
        matches[0],
        epochMillis(Date.now()),
        undefined,
        { registeredFingerprints: [signerRec.access_cert_fingerprint_sha256] },
        { ...ownerRec, identifiers: [{ scheme: "TR-VKN", value: "TR9999999999" }] },
      ).valid,
    ).toBe(false);
    const chk = checkRp(signerRec, req, matches[0], epochMillis(Date.now()), ownerRec, reg);
    expect(chk.approval).toBeTruthy();
    expect(chk.registered && chk.active && chk.certMatches).toBe(true);
    expect(chk.legalName).toBe("Sikke Bank (TEST)");
    expect(chk.overAsk).toEqual([]);
    const copy = matches[0].credential.copies[0];
    const out = await respond({
      approval: chk.approval!,
      request: req,
      matches: [{ match: matches[0], keyRef: copy.keyRef, combined: copy.combined, disclose: matches[0].requested }],
      keys,
      http,
      allowLocalDevHost: true,
    });
    expect(out.status).toBe(200);
    return (
      await app.inject({
        method: "GET",
        url: `/presentations/${presentation_id}`,
        headers: { authorization: await auth() },
      })
    ).json() as {
      outcome: string;
      failed_step: string | null;
      failed_reason: string | null;
      disclosed_claims: string[];
    };
  }

  it("PID sunumu ACCEPTED; yalnız istenen öznitelikler açılır", async () => {
    const res = await present(statusUris.ok);
    expect(res.outcome, JSON.stringify([res.failed_step, res.failed_reason])).toBe("ACCEPTED");
    expect(res.disclosed_claims).toEqual(
      expect.arrayContaining([
        "given_name",
        "family_name",
        "birthdate",
        "nationalities",
        "personal_administrative_number",
      ]),
    );
    expect(res.disclosed_claims).not.toContain("address");
  });

  it("ADR-0100 UR1: doğrulayıcının KENDİ adına doğrudan isteği kayıt sertifikası kapısından gerçekten geçer", async () => {
    const r = await walletWithPid(statusUris.ok, "pid-direct");
    const self = await pemRpSigner(key("rp-verify"), cert("rp-verify"));
    const made = await app.inject({
      method: "POST",
      url: "/presentations",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        authorization: `Bearer ${await createRpAssertion(self, BASE)}`,
      },
      payload: { policy_id: "oidf-selftest-eu-pid" },
    });
    expect(made.statusCode, made.body).toBe(200);
    const uri = parseVpUri((made.json() as { qr_payload: string }).qr_payload, LOCAL);
    const fetched = await app.inject({ method: "GET", url: new URL(uri.requestUri).pathname });
    const req = verifyRequestObject(fetched.body.trim(), uri.clientId, LOCAL);
    expect(req.onBehalfOf).toBeUndefined();
    const { matches } = matchDcql(req.dcql, r.state.credentials);
    expect(matches.length).toBe(1);
    const rec = rpRecordOf(app.trust(), req.clientId) as RpRecord;
    const reg = checkRegistrationCerts(
      req,
      registrarKeysOf({ lotl: JSON.parse(readFileSync(resolve(DIST, "lotl.json"), "utf8")) }),
      matches[0],
      epochMillis(Date.now()),
      undefined,
      { registeredFingerprints: [rec.access_cert_fingerprint_sha256] },
    );
    expect(reg).toMatchObject({ present: true, valid: true, signerTrusted: true });
    expect(checkRp(rec, req, matches[0], epochMillis(Date.now()), undefined, reg).approval).toBeTruthy();
    // denetim sonucu verilmezse onay yok (ADR-0056 MR1 kalıbı)
    expect(checkRp(rec, req, matches[0], epochMillis(Date.now())).registrationReason).toBe("registration_not_checked");
  });

  /** Aracılı sunum, tarayıcı (DC API) yolu; `beforePost` sunum açıldıktan sonra, yanıt gelmeden önce çalışır. */
  const intermediatedDcApi = async (label: string, beforePost?: (ownerDns: string) => void) => {
    const r = await walletWithPid(statusUris.ok, label);
    const owner = await pemRpSigner(key("rp-sikkebank"), cert("rp-sikkebank"));
    const auth = async () => `Bearer ${await createRpAssertion(owner, BASE)}`;
    const ownerRec = rpRecordOf(app.trust(), owner.clientId) as RpRecord;
    // yol: asıl doğrulayıcının PID kullanımı aracıya (bu servise) bağlı; aracısız kullanımı yok
    expect(ownerRec.scopes.filter((s) => s.vct === VCT).every((s) => !!s.via_intermediary)).toBe(true);
    const origin = `https://${ownerRec.dns_name}`;
    const made = await app.inject({
      method: "POST",
      url: "/presentations",
      headers: { accept: "application/json", "content-type": "application/json", authorization: await auth() },
      payload: { policy_id: "bank-account-opening-pid", dc_api_origin: origin },
    });
    expect(made.statusCode, made.body).toBe(200);
    const created = made.json() as {
      presentation_id: string;
      dc_api_request?: { protocol: string; data: { request: string } };
    };
    const req = parseDcApiRequest(created.dc_api_request!, origin, LOCAL);
    expect(req.onBehalfOf).toBe(owner.clientId);
    const { matches } = matchDcql(req.dcql, r.state.credentials);
    const signerRec = rpRecordOf(app.trust(), req.clientId) as RpRecord;
    const registrarKeys = registrarKeysOf({ lotl: JSON.parse(readFileSync(resolve(DIST, "lotl.json"), "utf8")) });
    const reg = checkRegistrationCerts(
      req,
      registrarKeys,
      matches[0],
      epochMillis(Date.now()),
      undefined,
      { registeredFingerprints: [signerRec.access_cert_fingerprint_sha256] },
      ownerRec,
      signerRec,
    );
    expect(reg).toMatchObject({ present: true, valid: true, signerTrusted: true });
    const chk = checkRp(signerRec, req, matches[0], epochMillis(Date.now()), ownerRec, reg);
    expect(chk.approval).toBeTruthy();
    expect(chk.overAsk).toEqual([]);
    const copy = matches[0].credential.copies[0];
    const out = await respond({
      approval: chk.approval!,
      request: req,
      matches: [{ match: matches[0], keyRef: copy.keyRef, combined: copy.combined, disclose: matches[0].requested }],
      keys,
      http,
      allowLocalDevHost: true,
    });
    beforePost?.(ownerRec.dns_name!);
    const posted = await app.inject({
      method: "POST",
      url: "/vp/response",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      payload: `response=${encodeURIComponent(out.dcApiResponse!.response)}`,
    });
    expect(posted.statusCode, posted.body).toBe(200);
    return (
      await app.inject({
        method: "GET",
        url: `/presentations/${created.presentation_id}`,
        headers: { authorization: await auth() },
      })
    ).json() as { outcome: string; failed_step: string | null; failed_reason: string | null };
  };

  it("ADR-0110 IU4: tarayıcı (DC API) yolunda aracılı sunum — kapsam asıl doğrulayıcının aracıya bağlı kullanımından, ACCEPTED", async () => {
    const res = await intermediatedDcApi("pid-dc-api");
    expect(res.outcome, JSON.stringify([res.failed_step, res.failed_reason])).toBe("ACCEPTED");
  });

  it("ADR-0110 K4: sunum açıldıktan sonra aracı ilişkisi kalkarsa doğrulama anında E3 reddi (rp: null)", async () => {
    const self = await pemRpSigner(key("rp-verify"), cert("rp-verify"));
    const mine = app.trust().relyingParty(self.clientId) as { served_relying_parties?: string[] };
    const before = mine.served_relying_parties;
    try {
      const res = await intermediatedDcApi("pid-dc-api-broken", (dns) => {
        expect(before).toContain(dns);
        mine.served_relying_parties = before!.filter((d) => d !== dns);
      });
      expect(res.outcome, JSON.stringify([res.failed_step, res.failed_reason])).toBe("REJECTED");
      expect(res.failed_step).toBe("E3");
    } finally {
      mine.served_relying_parties = before;
    }
  });

  it("iptal edilmiş PID REJECTED (D)", async () => {
    const res = await present(statusUris.rev);
    expect(res.outcome).toBe("REJECTED");
    expect(res.failed_step).toMatch(/^D/);
  });
});
