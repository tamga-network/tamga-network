/** ADR-0026: kayıt sertifikası içerikleri yalnız listedeki kayıttan; ≤ 12 ay; kimlik numarası yoksa üretilmez. */
import { describe, it, expect } from "vitest";
import { ENTITLEMENT_URI, buildWrprcPayloads, semanticIdentifier } from "../src/wrprc.js";
import { assignWrprcStatus, emptyState } from "../src/wrprc-status.js";

/** ADR-0110 K1: doğrulayıcının bütün kullanımları adı verilen aracıya bağlanmış hâli. */
const via = <T extends { scopes: object[] }>(r: T, hub: string) => ({
  ...r,
  uses_intermediaries: [hub],
  scopes: r.scopes.map((x) => ({ ...x, via_intermediary: hub })),
});

const now = new Date("2026-10-01T00:00:00Z");
const nowSec = Math.floor(now.getTime() / 1000);
const reg = {
  identifiers: [{ scheme: "TR-VKN", value: "TR1234567890" }],
  postal_address: { street_address: "Örnek Cad. 1", country: "TR" },
  contact: { support_uri: "https://shop.example/help" },
  supervisory_authority: { name: "KVKK", country: "TR", email: "dpa@example.org" },
};
const rp = {
  rp_id: "0xrp",
  client_id: `x509_hash:${"S".repeat(43)}`,
  dns_name: "shop.example",
  legal_name: "Shop A.Ş.",
  trade_name: "Shop",
  status: "ACTIVE",
  is_public_sector_body: false,
  entitlements: ["service_provider"],
  scopes: [
    {
      scope_id: "discount-1",
      purpose: "Student discount",
      purpose_localized: { "tr-TR": "Öğrenci indirimi" },
      vct: "urn:tamga:edu:StudentCredential:1",
      claims: ["is_enrolled"],
      privacy_policy_uri: "https://shop.example/privacy",
      valid_from: "2026-09-01T00:00:00Z",
      valid_until: "2026-12-01T00:00:00Z",
    },
    {
      scope_id: "old-1",
      purpose: "Expired",
      vct: "urn:tamga:edu:StudentCredential:1",
      claims: [],
      valid_from: "2025-01-01T00:00:00Z",
      valid_until: "2026-01-01T00:00:00Z",
    },
  ],
  ...reg,
};
const issuer = {
  slug: "uni",
  legal_name: "Üniversite",
  status: "ACTIVE",
  valid_until: "2030-01-01T00:00:00Z",
  entitlements: ["non_q_eaa_provider"],
  schema_authorizations: [
    { vct: "urn:tamga:edu:StudentCredential:1", allowed: true, valid_from: "2026-01-01T00:00:00Z", valid_until: null },
    {
      vct: "urn:tamga:edu:DiplomaCredential:1",
      allowed: true,
      valid_from: "2026-01-01T00:00:00Z",
      valid_until: "2026-09-01T00:00:00Z",
    },
  ],
  ...reg,
  identifiers: [{ scheme: "TR-MERSIS", value: "0123456789012345" }],
};

describe("kayıt sertifikası (ADR-0026)", () => {
  it("semantik tanımlayıcı: VKN → VATTR-, MERSİS → NTRTR-, yoksa null", () => {
    expect(semanticIdentifier([{ scheme: "TR-VKN", value: "TR1234567890" }])).toBe("VATTR-1234567890");
    expect(semanticIdentifier([{ scheme: "TR-MERSIS", value: "0123" }])).toBe("NTRTR-0123");
    expect(semanticIdentifier([])).toBeNull();
    expect(semanticIdentifier(undefined)).toBeNull();
    // ADR-0024 K5 eki: VATIN ülke önekiyle VAT<ÜLKE>-…; EN 319 412-1 kodu olmayan türler (EUID, EORI-No) tek başına null
    expect(semanticIdentifier([{ scheme: "VATIN", value: "DE123456789" }])).toBe("VATDE-123456789");
    expect(
      semanticIdentifier([
        { scheme: "EUID", value: "DEK1101R.HRB116737" },
        { scheme: "EORI-No", value: "DE1" },
      ]),
    ).toBeNull();
  });

  it("doğrulayıcı: yalnız geçerli kullanım; alanlar standarttaki adlarla; exp kullanım bitişiyle sınırlı", () => {
    const { items } = buildWrprcPayloads(
      { relying_parties: [rp], issuers: [] },
      { now, registryUri: "https://t/tl.jws" },
    );
    expect(items).toHaveLength(1);
    const p = items[0].payload;
    expect(items[0].path).toBe("wrprc/rp/0xrp/discount-1.jwt");
    expect(p).toMatchObject({
      name: "Shop",
      sub_ln: "Shop A.Ş.",
      sub: "VATTR-1234567890",
      country: "TR",
      registry_uri: "https://t/tl.jws",
      entitlements: [ENTITLEMENT_URI.service_provider],
      privacy_policy: "https://shop.example/privacy",
      intended_use_id: "discount-1",
      serviceIdentifier: "discount-1", // ADR-0046 / RPRC_17a: kayıtta hizmet kimliği yoksa kullanım kimliği
      public_body: false,
      supervisory_authority: { email: "dpa@example.org" },
      credentials: [
        {
          format: "dc+sd-jwt",
          meta: { vct_values: ["urn:tamga:edu:StudentCredential:1"] },
          claim: [{ path: ["is_enrolled"] }],
        },
      ],
      iat: nowSec,
      exp: Math.floor(new Date("2026-12-01T00:00:00Z").getTime() / 1000),
    });
    expect(p.purpose).toEqual([
      { lang: "en", value: "Student discount" },
      { lang: "tr-TR", value: "Öğrenci indirimi" },
    ]);
  });

  it("hizmet kimliği (ADR-0046, RPRC_17a): kullanımın service_id'si WRPRC'ye `serviceIdentifier` olarak girer (ADR-0097 K1)", () => {
    const svc = { ...rp, scopes: [{ ...rp.scopes[0], service_id: "loyalty" }] };
    const { items } = buildWrprcPayloads({ relying_parties: [svc], issuers: [] }, { now, registryUri: "u" });
    expect(items[0].payload.serviceIdentifier).toBe("loyalty");
    expect(items[0].payload.intended_use_id).toBe("discount-1");
  });

  it("kayıtlı belge kullanımın sunum biçiminde (TS 119 475 Ek B.2.9, RPRC_21; eudi-dev K2 2026-10-29)", () => {
    const base = { ...rp.scopes[0], vct: "urn:tamga:id:IdentityAttestation:1", claims: ["age_over_18"] };
    const scopes = [
      { ...base, scope_id: "sd" },
      { ...base, scope_id: "mdoc", format: "mso_mdoc", mdoc_namespace: "tamga.id.1" },
      { ...base, scope_id: "zk", format: "mso_mdoc_zk", mdoc_namespace: "tamga.id.1" },
    ];
    const { items } = buildWrprcPayloads(
      { relying_parties: [{ ...rp, scopes }], issuers: [] },
      { now, registryUri: "u" },
    );
    const cred = (id: string) => items.find((i) => i.scope_id === id)!.payload.credentials;
    // biçim yoksa SD-JWT VC (eski davranış)
    expect(cred("sd")).toEqual([
      {
        format: "dc+sd-jwt",
        meta: { vct_values: ["urn:tamga:id:IdentityAttestation:1"] },
        claim: [{ path: ["age_over_18"] }],
      },
    ]);
    // mdoc: doctype_value + [ad alanı, öğe] — AB cüzdanı mdoc isteğini dc+sd-jwt kaydıyla eşlemez
    expect(cred("mdoc")).toEqual([
      {
        format: "mso_mdoc",
        meta: { doctype_value: "urn:tamga:id:IdentityAttestation:1" },
        claim: [{ path: ["tamga.id.1", "age_over_18"] }],
      },
    ]);
    expect(cred("zk")[0]).toMatchObject({ format: "mso_mdoc_zk", claim: [{ path: ["tamga.id.1", "age_over_18"] }] });
    // alanlar SD-JWT VC adıyla kayıtlı; mdoc kaydında CIR 2026/1731 Tablo 6 öğe adı
    const named = buildWrprcPayloads(
      {
        relying_parties: [
          {
            ...rp,
            scopes: [
              { ...base, scope_id: "n", format: "mso_mdoc", mdoc_namespace: "tamga.id.1", claims: ["birthdate"] },
            ],
          },
        ],
        issuers: [],
      },
      { now, registryUri: "u" },
    ).items[0].payload.credentials;
    expect(named[0].claim).toEqual([{ path: ["tamga.id.1", "birth_date"] }]);
    // mdoc biçiminde ad alanı zorunlu
    expect(() =>
      buildWrprcPayloads(
        { relying_parties: [{ ...rp, scopes: [{ ...base, scope_id: "x", format: "mso_mdoc" }] }], issuers: [] },
        { now, registryUri: "u" },
      ),
    ).toThrow(/mdoc_namespace/);
  });

  it("süre en çok 12 ay (WRC3)", () => {
    const long = { ...rp, scopes: [{ ...rp.scopes[0], valid_until: null }] };
    const { items } = buildWrprcPayloads({ relying_parties: [long], issuers: [] }, { now, registryUri: "u" });
    expect(items[0].payload.exp - nowSec).toBe(365 * 86400);
  });

  it("belge veren: yalnız geçerli yetkiler provides_attestations'ta, claim yok", () => {
    const { items } = buildWrprcPayloads({ relying_parties: [], issuers: [issuer] }, { now, registryUri: "u" });
    expect(items[0].path).toBe("wrprc/issuer/uni.jwt");
    expect(items[0].payload.sub).toBe("NTRTR-0123456789012345");
    expect(items[0].payload.provides_attestations).toEqual([
      { format: "dc+sd-jwt", meta: { vct_values: ["urn:tamga:edu:StudentCredential:1"] } },
    ]);
    expect(items[0].payload.entitlements).toEqual([ENTITLEMENT_URI.non_q_eaa_provider]);
  });

  it("kimlik numarası yok ya da kayıt etkin değil → üretilmez", () => {
    const { items, skipped } = buildWrprcPayloads(
      {
        relying_parties: [
          { ...rp, identifiers: [] },
          { ...rp, dns_name: "x.example", status: "SUSPENDED" },
        ],
        issuers: [],
      },
      { now, registryUri: "u" },
    );
    expect(items).toEqual([]);
    expect(skipped).toEqual(["relying_party shop.example: kimlik numarası yok (identifiers)"]);
  });

  it("aracı üzerinden: intermediary {sub, sname}", () => {
    const hub = {
      ...rp,
      client_id: `x509_hash:${"H".repeat(43)}`,
      dns_name: "verify.example",
      trade_name: "Hub",
      identifiers: [{ scheme: "TR-VKN", value: "9" }],
      served_relying_parties: ["shop.example"],
    };
    const { items } = buildWrprcPayloads(
      { relying_parties: [via(rp, hub.dns_name), hub], issuers: [] },
      { now, registryUri: "u" },
    );
    expect(items[0].payload.intermediary).toEqual({ sub: "VATTR-9", sname: "Hub" });
  });

  // 2026-10-09 sandbox gerilemesi: erişim sertifikasında organizationIdentifier yoktu → cüzdan bütün istekleri reddetti
  it("K3: erişim sertifikasının organizationIdentifier'ı sub'la aynı değilse üretilmez", () => {
    const run = (orgId: string | null) =>
      buildWrprcPayloads(
        { relying_parties: [rp], issuers: [] },
        { now, registryUri: "u", orgIdOf: (dns) => (dns === "shop.example" ? orgId : undefined) },
      );
    expect(run("VATTR-1234567890").items).toHaveLength(1);
    const none = run(null);
    expect(none.items).toEqual([]);
    expect(none.skipped[0]).toMatch(/organizationIdentifier yok, beklenen VATTR-1234567890/);
    expect(run("VATTR-9999999999").items).toEqual([]);
  });

  it("K3 aracılı: bağ aracının erişim sertifikasıyla (intermediary.sub)", () => {
    const hub = {
      ...rp,
      dns_name: "verify.example",
      identifiers: [{ scheme: "TR-VKN", value: "9" }],
      scopes: [],
      served_relying_parties: ["shop.example"],
    };
    const tl = { relying_parties: [via(rp, hub.dns_name), hub], issuers: [] };
    const ids: Record<string, string> = { "shop.example": "VATTR-1234567890", "verify.example": "VATTR-9" };
    expect(buildWrprcPayloads(tl, { now, registryUri: "u", orgIdOf: (d) => ids[d] }).items).toHaveLength(1);
    expect(
      buildWrprcPayloads(tl, { now, registryUri: "u", orgIdOf: (d) => (d === "shop.example" ? ids[d] : null) }).items,
    ).toEqual([]);
  });
});

describe("ADR-0017 K7: aracı etkin ve ilişki iki kayıtta yazılı olmadan sertifika aracıyı adlandırmaz", () => {
  const hub = {
    ...rp,
    rp_id: "0xhub",
    client_id: `x509_hash:${"H".repeat(43)}`,
    dns_name: "verify.example",
    trade_name: "Hub",
    identifiers: [{ scheme: "TR-VKN", value: "9" }],
    scopes: [],
    served_relying_parties: ["shop.example"],
  };
  const shop = via(rp, hub.dns_name);
  const build = (h: Record<string, unknown>) =>
    buildWrprcPayloads({ relying_parties: [shop, h], issuers: [] }, { now, registryUri: "u" });

  it("aracı askıya alınınca (ya da iptal edilince) aracılı sertifika üretilmez, eski indeks iptal edilir", () => {
    const ok = build(hub);
    expect(ok.items).toHaveLength(1);
    expect(ok.items[0].payload.intermediary).toEqual({ sub: "VATTR-9", sname: "Hub" });
    const first = assignWrprcStatus(emptyState("https://t/status/wrprc/1"), ok.items, now);
    for (const status of ["SUSPENDED", "REVOKED"]) {
      const r = build({ ...hub, status });
      expect(r.items).toEqual([]);
      expect(r.skipped.join(" ")).toMatch(/verify\.example/);
      const next = assignWrprcStatus(first.state, r.items, now);
      expect(next.revoked.map((e) => [e.path, e.reason])).toEqual([[ok.items[0].path, "registration_ended"]]);
    }
  });

  it("aracı asıl doğrulayıcıyı `served_relying_parties`'te listelemiyorsa üretilmez (tek taraflı beyan yetmez)", () => {
    const r = build({ ...hub, served_relying_parties: ["other.example"] });
    expect(r.items).toEqual([]);
    expect(r.skipped[0]).toMatch(/served_relying_parties/);
    expect(build({ ...hub, served_relying_parties: undefined }).items).toEqual([]);
  });
});

describe("ADR-0110: aracı bilgisi kullanım başına (IU1–IU3)", () => {
  const hub = {
    ...rp,
    rp_id: "0xhub",
    client_id: `x509_hash:${"H".repeat(43)}`,
    dns_name: "verify.example",
    trade_name: "Hub",
    identifiers: [{ scheme: "TR-VKN", value: "9" }],
    scopes: [],
    served_relying_parties: ["shop.example"],
  };
  const direct = { ...rp.scopes[0], scope_id: "discount-direct-1" };
  const mediated = { ...rp.scopes[0], via_intermediary: hub.dns_name };
  const shop = { ...rp, uses_intermediaries: [hub.dns_name], scopes: [mediated, direct] };
  const ids: Record<string, string> = { "shop.example": "VATTR-1234567890", "verify.example": "VATTR-9" };
  const build = (h: Record<string, unknown> = hub, s: Record<string, unknown> = shop, orgIds = ids) =>
    buildWrprcPayloads({ relying_parties: [s, h], issuers: [] }, { now, registryUri: "u", orgIdOf: (d) => orgIds[d] });
  const byScope = (r: ReturnType<typeof build>) => Object.fromEntries(r.items.map((i) => [i.scope_id, i.payload]));

  it("IU1/IU3: kökte aracı yazılı olsa da alanı taşımayan kullanım aracısızdır — sertifikada intermediary yok (miras yok)", () => {
    const c = byScope(build());
    expect(Object.keys(c).sort()).toEqual(["discount-1", "discount-direct-1"]);
    expect(c["discount-direct-1"].intermediary).toBeUndefined();
    expect(c["discount-direct-1"].sub).toBe("VATTR-1234567890");
    expect(c["discount-1"].intermediary).toEqual({ sub: "VATTR-9", sname: "Hub" });
  });

  it("IU3: aracılı kullanıma yalnız O kullanımın aracısı yazılır (kökteki ilk aracı değil)", () => {
    const hub2 = {
      ...hub,
      rp_id: "0xhub2",
      dns_name: "second.example",
      trade_name: "Second",
      identifiers: [{ scheme: "TR-VKN", value: "8" }],
    };
    const two = {
      ...rp,
      uses_intermediaries: [hub.dns_name, hub2.dns_name],
      scopes: [mediated, { ...direct, scope_id: "discount-2", via_intermediary: hub2.dns_name }],
    };
    const r = buildWrprcPayloads({ relying_parties: [two, hub, hub2], issuers: [] }, { now, registryUri: "u" });
    const c = Object.fromEntries(r.items.map((i) => [i.scope_id, i.payload.intermediary]));
    expect(c).toEqual({
      "discount-1": { sub: "VATTR-9", sname: "Hub" },
      "discount-2": { sub: "VATTR-8", sname: "Second" },
    });
  });

  it("K3: aracı sorunluysa (askıda, ilişki tek taraflı, kökte yazılı değil, kimlik numarası yok) YALNIZ o kullanım düşer", () => {
    for (const bad of [
      build({ ...hub, status: "SUSPENDED" }),
      build({ ...hub, served_relying_parties: [] }),
      build(hub, { ...shop, uses_intermediaries: [] }),
      build({ ...hub, identifiers: [] }),
    ]) {
      expect(bad.items.map((i) => i.scope_id)).toEqual(["discount-direct-1"]);
      expect(bad.items[0].payload.intermediary).toBeUndefined();
      expect(bad.skipped.join(" ")).toMatch(/discount-1.*verify\.example/);
    }
  });

  it("K3/K6-6: aracısız kullanımın bağı doğrulayıcının KENDİ erişim sertifikasıyla; numara yoksa yalnız aracısız kullanım düşer", () => {
    const r = build(hub, shop, { "verify.example": "VATTR-9" });
    expect(r.items.map((i) => i.scope_id)).toEqual(["discount-1"]);
    expect(r.skipped.join(" ")).toMatch(/discount-direct-1.*shop\.example.*organizationIdentifier yok/);
    // aracının sertifikası tutmuyorsa yalnız aracılı kullanım düşer
    expect(build(hub, shop, { "shop.example": "VATTR-1234567890" }).items.map((i) => i.scope_id)).toEqual([
      "discount-direct-1",
    ]);
  });
});
