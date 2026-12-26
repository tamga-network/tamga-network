/**
 * Kayıt kaynağının yayın öncesi denetimleri (src/source-checks.ts, 0.8.3 ikinci inceleme):
 *  - TL11: yalnız bilinen alanlar (bilinmeyen ve hesaplanan alan kaynakta hata — CI3), iletişim alanının biçimi
 *  - ADR-0075 RO5: `dns_name` kaynakta tek ve liste biçiminde
 *  - TL1: liste işletmecisi `provisional`, `on_behalf_of` dolu
 *  - ADR-0070 OP2: geçici işletmeci değeri yoksa gerçek ağda yayın durur; sandbox istisnası açık koşula bağlı
 * Gerçek, sandbox ve test kayıt defterleri SALT OKUNUR okunur: yeni denetimlerin hiçbiri onları reddetmez.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  accessCertNameProblem,
  entitlementProblems,
  identifierSchemeProblems,
  intermediaryUseProblems,
  registrationValueProblems,
  contactProblems,
  listOperatorProblems,
  lotlSourceFieldProblems,
  missingOperatorConfigProblems,
  normalizeDnsName,
  registrarRoleProblems,
  relyingPartyNameProblems,
  resolveSigningKeyRefs,
  tlSourceFieldProblems,
} from "../src/source-checks.js";
import { checkProvisionalOperator } from "../src/provisional-operator.js";
import { checkRegistrations } from "../src/registration.js";
import { testInstitutionSource } from "../src/sandbox-institutions.js";

const APP = resolve(import.meta.dirname, "..");
const REGISTRIES = ["registry", "registry-sandbox", "test/fixtures/registry"] as const;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Rec = Record<string, any>;
const read = (dir: string) => ({
  tl: JSON.parse(readFileSync(resolve(APP, dir, "tl-tr.source.json"), "utf8")) as Rec,
  lotl: JSON.parse(readFileSync(resolve(APP, dir, "lotl.source.json"), "utf8")) as Rec,
});
const operatorsOf = (tl: Rec, lotl: Rec): Array<[string, unknown]> => [
  ["tl operator", tl.operator],
  ["lotl operator", lotl.operator],
  ...(lotl.national_lists as Rec[])
    .filter((n) => n.operator !== undefined)
    .map((n): [string, unknown] => [`slot ${n.state_code}`, n.operator]),
];

describe("mevcut kayıt defterleri yeni denetimlerden geçer (salt okunur)", () => {
  for (const dir of REGISTRIES)
    it(`${dir}: bilinmeyen alan yok, adlar tek ve biçimli, işletmeci provisional, iletişim biçimli, işletmeci değeri kuralı`, () => {
      const { tl, lotl } = read(dir);
      expect(tlSourceFieldProblems(tl)).toEqual([]);
      expect(lotlSourceFieldProblems(lotl)).toEqual([]);
      expect(relyingPartyNameProblems(tl.relying_parties)).toEqual([]);
      expect(intermediaryUseProblems(tl.relying_parties, new Date())).toEqual([]);
      expect(listOperatorProblems(operatorsOf(tl, lotl))).toEqual([]);
      for (const r of [...tl.issuers, ...tl.relying_parties, ...lotl.wallet_providers] as Rec[])
        expect(contactProblems(String(r.slug ?? r.dns_name ?? r.provider_id), r.contact)).toEqual([]);
      // kayıt verisi denetimi (iletişim biçimi dahil) hata üretmez
      expect(checkRegistrations(tl.relying_parties, tl.issuers).errors).toEqual([]);
      // ADR-0070 OP2: değer dosyası varsa olağan denetim; yoksa yalnız sandbox istisnası
      const env = (lotl.environment ?? "production") as "production" | "sandbox";
      const cfg = resolve(APP, dir, "provisional-operator.json");
      const listOps: Array<[string, unknown]> = [
        ["tl operator", tl.operator],
        ["lotl operator", lotl.operator],
      ];
      const problems = existsSync(cfg)
        ? checkProvisionalOperator(JSON.parse(readFileSync(cfg, "utf8")), {
            tlOperator: tl.operator,
            lotlOperator: lotl.operator,
            issuers: tl.issuers,
            relyingParties: tl.relying_parties,
          })
        : missingOperatorConfigProblems(env, listOps);
      expect(problems).toEqual([]);
      if (dir === "registry") expect(existsSync(cfg)).toBe(true); // gerçek ağda değer dosyası zorunlu
      if (dir === "registry-sandbox") expect(existsSync(cfg)).toBe(false); // sandbox: istisna yolu sınanıyor
    });

  it("sandbox'ta kendi kendine açılan test kurumu kaydı (ADR-0041) izin listesine uyar", () => {
    const rec = testInstitutionSource(
      {
        slug: "t-abc12345",
        name: "Deneme Kurumu",
        kind: "education",
        issuer_url: "https://issuer.sandbox.tamga.network/t-abc12345",
        status_list_base: "https://status.sandbox.tamga.network/",
      } as never,
      new Date("2026-11-11T00:00:00Z"),
    );
    expect(tlSourceFieldProblems({ issuers: [] }, [rec])).toEqual([]);
  });
});

describe("TL11: kaynakta bilinmeyen alan yayını durdurur (sessiz atma yok)", () => {
  const { tl, lotl } = read("test/fixtures/registry");
  const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

  it("kayıt, iç içe alan ve LOTL düzeyinde bilinmeyen alan adıyla bildirilir", () => {
    const t = clone(tl);
    t.issuers[0].contact_person = "x";
    t.issuers[0].contact = { ...t.issuers[0].contact, mobile: "x" };
    t.relying_parties[0].internal_note = "x";
    t.relying_parties[0].scopes[0].owner = "x";
    t.relying_parties[0].status_history[0].changed_by = "x";
    t.root_cas[0].comment = "x";
    t.extra = 1;
    const p = tlSourceFieldProblems(t);
    for (const k of ["contact_person", "mobile", "internal_note", "owner", "changed_by", "comment", "extra"])
      expect(
        p.some((x) => x.includes(`"${k}"`)),
        k,
      ).toBe(true);
    expect(p).toHaveLength(7);
    const l = clone(lotl);
    l.wallet_providers[0].account_manager = "x";
    l.national_lists[0].roles.registrar.owner = "x";
    l.operator.phone = "x";
    expect(lotlSourceFieldProblems(l)).toHaveLength(3);
  });

  it("CI3: hesaplanan alanlar kaynakta yazılamaz (client_id, rp_id, issuer_id, ca_id, parmak izleri)", () => {
    const t = clone(tl);
    t.relying_parties[0].client_id = "x509_hash:" + "A".repeat(43);
    t.relying_parties[0].rp_id = "0x00";
    t.relying_parties[0].access_cert_fingerprint_sha256 = "0".repeat(64);
    t.issuers[0].issuer_id = "0x00";
    t.issuers[0].cert_fingerprint_sha256 = "0".repeat(64);
    t.root_cas[0].ca_id = "0x00";
    const p = tlSourceFieldProblems(t);
    for (const k of [
      "client_id",
      "rp_id",
      "access_cert_fingerprint_sha256",
      "issuer_id",
      "cert_fingerprint_sha256",
      "ca_id",
    ])
      expect(
        p.some((x) => x.includes(`"${k}"`)),
        k,
      ).toBe(true);
  });

  it("iletişim alanı: https adresi, e-posta ve uluslararası telefon biçimi", () => {
    expect(
      contactProblems("k", { support_uri: "https://kurum.example/destek", email: "destek@kurum.example" }),
    ).toEqual([]);
    expect(contactProblems("k", { phone: "+90 212 000 00 00" })).toEqual([]);
    expect(contactProblems("k", undefined)).toEqual([]);
    expect(contactProblems("k", { support_uri: "http://kurum.example" })).toHaveLength(1);
    expect(contactProblems("k", { support_uri: "kurum.example/destek" })).toHaveLength(1);
    expect(contactProblems("k", { email: "Ad Soyad <ad@kurum.example>" })).toHaveLength(1);
    expect(contactProblems("k", { email: "destek at kurum" })).toHaveLength(1);
    expect(contactProblems("k", { phone: "0212 000 00 00" })).toHaveLength(1);
    // yayın denetimi: biçimsiz iletişim tarihe bakılmadan hata
    const rp = { ...clone(tl.relying_parties[0]), contact: { email: "yok" } };
    expect(checkRegistrations([rp], []).errors.some((e) => /contact\.email/.test(e))).toBe(true);
  });
});

describe("ADR-0075 RO5: dns_name kaynakta tek ve liste biçiminde", () => {
  const rp = (dns_name: string) => ({ dns_name });
  it("yinelenen ad (harf büyüklüğü ve sondaki nokta sayılmadan) reddedilir", () => {
    expect(relyingPartyNameProblems([rp("shop.example"), rp("other.example")])).toEqual([]);
    expect(relyingPartyNameProblems([rp("shop.example"), rp("shop.example")]).join()).toMatch(
      /iki kayıtta \(1\. ve 2\.\)/,
    );
    expect(relyingPartyNameProblems([rp("shop.example"), rp("Shop.Example")]).join()).toMatch(/iki kayıtta/);
    expect(relyingPartyNameProblems([rp("shop.example"), rp("x.example"), rp("shop.example.")]).join()).toMatch(
      /iki kayıtta \(1\. ve 3\.\)/,
    );
    expect(normalizeDnsName(" Shop.Example.. ")).toBe("shop.example");
  });
  it("sonda nokta ve alan adı olmayan yazım reddedilir", () => {
    expect(relyingPartyNameProblems([rp("shop.example.")]).join()).toMatch(/sonda nokta/);
    for (const bad of [".shop.example", "shop..example", "shop example", "shop_1.example", "https://shop.example"])
      expect(relyingPartyNameProblems([rp(bad)]), bad).toHaveLength(1);
  });
});

describe("TL1: liste işletmecisi", () => {
  it("designated, eksik durum ya da boş on_behalf_of ile yayın yapılmaz", () => {
    const ok = { name: "Tamga Network", status: "provisional", on_behalf_of: "TR national authority" };
    expect(listOperatorProblems([["tl operator", ok]])).toEqual([]);
    expect(listOperatorProblems([["tl operator", { ...ok, status: "designated" }]]).join()).toMatch(/provisional/);
    expect(listOperatorProblems([["tl operator", { ...ok, on_behalf_of: "  " }]]).join()).toMatch(/on_behalf_of/);
    expect(listOperatorProblems([["tl operator", { name: "x" }]])).toHaveLength(2);
    expect(listOperatorProblems([["lotl operator", undefined]]).join()).toMatch(/operator yok/);
  });
});

describe("ADR-0070 OP2: geçici işletmeci değeri yoksa", () => {
  const op = (name: string): Array<[string, unknown]> => [
    ["tl operator", { name }],
    ["lotl operator", { name }],
  ];
  it("gerçek ağ kayıt defterinde yayın durur (önce: denetim sessizce atlanıyordu)", () => {
    expect(missingOperatorConfigProblems("production", op("Tamga Network")).join()).toMatch(
      /provisional-operator\.json yok/,
    );
    expect(missingOperatorConfigProblems("production", op("Tamga Network Sandbox (TEST)"))).toHaveLength(1);
  });
  it("sandbox istisnası yalnız (TEST) işaretli liste işletmecisi adıyla", () => {
    expect(missingOperatorConfigProblems("sandbox", op("Tamga Network Sandbox (TEST)"))).toEqual([]);
    expect(missingOperatorConfigProblems("sandbox", op("Tamga Network"))).toHaveLength(2);
    expect(missingOperatorConfigProblems("sandbox", op("Başka Bir İşletmeci A.Ş."))).toHaveLength(2);
    // "(TEST)" işareti yetmez: ad tam olarak kuraldaki ad olmalı
    expect(missingOperatorConfigProblems("sandbox", op("Başka Bir İşletmeci (TEST)"))).toHaveLength(2);
    expect(missingOperatorConfigProblems("sandbox", op("Tamga Network Sandbox (TEST) "))).toHaveLength(2);
  });
});

describe("ADR-0094: kendi imzalanan dış listede imzacı sertifika adından", () => {
  const fp = (n: string) => (n === "pid-tr-list-signer" ? "a".repeat(64) : "b".repeat(64));
  const ptr = {
    list_id: "sandbox-pid-tr",
    signing_keys: [
      { cert_ref: "pid-tr-list-signer", status: "ACTIVE" },
      { fingerprint_sha256: "c".repeat(64), status: "ACTIVE" },
    ],
  };
  it("sandbox: cert_ref parmak izine çevrilir, çıktıda kalmaz; sabit parmak izi olduğu gibi", () => {
    expect(resolveSigningKeyRefs(ptr, "sandbox", fp)).toEqual({
      list_id: "sandbox-pid-tr",
      signing_keys: [
        { fingerprint_sha256: "a".repeat(64), status: "ACTIVE" },
        { fingerprint_sha256: "c".repeat(64), status: "ACTIVE" },
      ],
    });
  });
  it("PP1: gerçek ağ kayıt defterinde cert_ref yayını durdurur; cert_ref yoksa dokunulmaz", () => {
    expect(() => resolveSigningKeyRefs(ptr, "production", fp)).toThrow(/PP1/);
    const pinned = { list_id: "x", signing_keys: [{ fingerprint_sha256: "c".repeat(64), status: "ACTIVE" }] };
    expect(resolveSigningKeyRefs(pinned, "production", fp)).toBe(pinned);
  });
});

describe("AU23: erişim sertifikasının O'su = kayıttaki legal_name", () => {
  it("eşitse sorun yok; O birden çoksa biri eşit olmalı", () => {
    expect(accessCertNameProblem("shop.example", "Shop A.Ş.", ["Shop A.Ş."])).toBeNull();
    expect(accessCertNameProblem("shop.example", "Shop A.Ş.", ["Başka", "Shop A.Ş."])).toBeNull();
  });
  it("farklıysa, O yoksa ya da yalnız harf/aksan farkı varsa sorun döner", () => {
    expect(accessCertNameProblem("shop.example", "Shop A.Ş.", ["Shop AS"])).toMatch(/AU23/);
    expect(accessCertNameProblem("shop.example", "Shop A.Ş.", [])).toMatch(/O \(yok\)/);
    expect(accessCertNameProblem("shop.example", "Doğrulama", ["Dogrulama"])).toMatch(/legal_name/);
  });
  it("legal_name yoksa bu denetim susar (eksik alan ADR-0024 denetiminde)", () => {
    expect(accessCertNameProblem("shop.example", undefined, ["X"])).toBeNull();
  });
});

describe("ADR-0024 K5 eki: kimlik numarası türleri ve gerçek ağ yetki kapısı", () => {
  it("AB türleri ve ulusal <ÜLKE>-<AD> geçer; başkası durdurur", () => {
    const ok = [
      { scheme: "EUID", value: "x" },
      { scheme: "LEI", value: "x" },
      { scheme: "TR-VKN", value: "1" },
      { scheme: "TR-MERSIS", value: "2" },
    ];
    expect(identifierSchemeProblems("rp", ok)).toEqual([]);
    expect(identifierSchemeProblems("rp", [{ scheme: "vkn", value: "1" }])).toHaveLength(1);
    expect(identifierSchemeProblems("rp", [{ value: "1" }])).toHaveLength(1);
    // AB TS2 tür adları birebir; kısaltılmış biçimler (EORI, VAT) tanınmaz
    for (const scheme of ["EORI-No", "VATIN", "TIN", "Excise"])
      expect(identifierSchemeProblems("rp", [{ scheme, value: "x" }])).toEqual([]);
    expect(
      identifierSchemeProblems("rp", [
        { scheme: "EORI", value: "x" },
        { scheme: "VAT", value: "x" },
      ]),
    ).toHaveLength(2);
  });
  it("kapı belge verenlerde de çalışır: QUALIFIED sınıfı gerçek ağda durur; kayıt aracı da aynı denetimi kullanır", () => {
    const iss = [{ slug: "q", class: "QUALIFIED", identifiers: [{ scheme: "TR-VKN", value: "1" }] }];
    expect(registrationValueProblems([], iss, "production")).toHaveLength(1);
    expect(registrationValueProblems([], iss, "sandbox")).toEqual([]);
    expect(registrationValueProblems([], [{ slug: "e", class: "EAA" }], "production")).toEqual([]);
  });
  it("nitelikli ve PID yetkileri gerçek ağda verilemez, sandbox'ta serbest", () => {
    expect(entitlementProblems("rp", ["service_provider", "non_q_eaa_provider"], "production")).toEqual([]);
    expect(entitlementProblems("rp", ["qcert_for_esig_provider", "pid_provider"], "production")).toHaveLength(2);
    expect(entitlementProblems("rp", ["qcert_for_esig_provider"], "sandbox")).toEqual([]);
  });
});

describe("ADR-0102 LR1/LR3: doğrulayıcı yalnız kayıt makamı rolü etkin ülkenin listesine yazılır (yayından önce)", () => {
  const slot = (roles?: Rec) => ({
    national_lists: [{ state_code: "TR", status: "ACTIVE", ...(roles ? { roles } : {}) }],
  });
  const rp = [{ dns_name: "shop.example" }];
  it("mevcut kayıt defterleri (gerçek, sandbox, test) geçer", () => {
    for (const dir of REGISTRIES) {
      const { tl, lotl } = read(dir);
      expect(registrarRoleProblems(lotl, tl.state_code, tl.relying_parties), dir).toEqual([]);
    }
  });
  it("rol PROVISIONAL ya da ACTIVE → sorun yok; RESERVED, rol yok ya da `roles` yok → yayın durur", () => {
    for (const status of ["PROVISIONAL", "ACTIVE"])
      expect(registrarRoleProblems(slot({ registrar: { status } }), "TR", rp), status).toEqual([]);
    expect(registrarRoleProblems(slot({ registrar: { status: "RESERVED" } }), "TR", rp)[0]).toMatch(/TR.*RESERVED/);
    expect(registrarRoleProblems(slot({ tlso: { status: "ACTIVE" } }), "TR", rp)).toHaveLength(1);
    expect(registrarRoleProblems(slot(), "TR", rp)).toHaveLength(1);
    expect(registrarRoleProblems({ national_lists: [] }, "TR", rp)).toHaveLength(1);
  });
  it("doğrulayıcı taşımayan liste rol istemez", () => {
    expect(registrarRoleProblems(slot(), "TR", [])).toEqual([]);
    expect(registrarRoleProblems(slot({ registrar: { status: "RESERVED" } }), "TR", undefined)).toEqual([]);
  });
});

describe("ADR-0110 K6: kullanımın aracı alanı (IU1–IU2)", () => {
  const now = new Date("2026-12-26T00:00:00Z");
  const use = (scope_id: string, via?: string, valid_until: string | null = null) => ({
    scope_id,
    valid_until,
    ...(via === undefined ? {} : { via_intermediary: via }),
  });
  const shop = (scopes: Rec[], uses: string[] | null = ["hub.example"], status = "ACTIVE") => ({
    dns_name: "shop.example",
    status,
    ...(uses ? { uses_intermediaries: uses } : {}),
    scopes,
  });
  const check = (rp: Rec) => intermediaryUseProblems([rp], now);

  it("alan kayıt kaynağının izinli alanlarındadır (TL11; K6/1)", () => {
    const tl = { relying_parties: [shop([use("a-1", "hub.example")])], issuers: [] };
    expect(tlSourceFieldProblems(tl)).toEqual([]);
  });

  it("aracılı ve aracısız kullanım birlikte geçerli; aracısız kayıt (kök ve alan yok) geçerli", () => {
    expect(check(shop([use("a-1", "hub.example"), use("a-direct-1")]))).toEqual([]);
    expect(check(shop([use("a-direct-1")], null))).toEqual([]);
  });

  it("K6/2: değer liste biçiminde bir dns_name ve doğrulayıcının kendi adı değil", () => {
    expect(check(shop([use("a-1", "Hub.Example."), use("b-1", "hub.example")])).join()).toMatch(
      /a-1.*alan adı biçiminde/,
    );
    expect(check(shop([use("a-1", 5 as unknown as string), use("b-1", "hub.example")])).join()).toMatch(
      /a-1.*alan adı biçiminde/,
    );
    expect(check(shop([use("a-1", "shop.example")], ["shop.example"])).join()).toMatch(/a-1.*kendi adı/);
  });

  it("K6/3: değer kökteki uses_intermediaries listesinde olmalı", () => {
    expect(check(shop([use("a-1", "other.example"), use("b-1", "hub.example")])).join()).toMatch(
      /a-1.*other\.example.*uses_intermediaries/,
    );
    expect(check(shop([use("a-1", "hub.example")], null)).join()).toMatch(/a-1.*hub\.example.*uses_intermediaries/);
  });

  it("K6/4: kökteki her aracı en az bir kullanımda geçmeli (kullanılmayan beyan yayını durdurur)", () => {
    expect(check(shop([use("a-direct-1")])).join()).toMatch(/hub\.example.*hiçbir geçerli kullanımda/);
    expect(check(shop([use("a-1", "hub.example")], ["hub.example", "second.example"])).join()).toMatch(
      /second\.example.*hiçbir geçerli kullanımda/,
    );
  });

  const ended = "2026-01-01T00:00:00Z";
  it("süresi bitmiş kullanım yalnız K6/3'ten muaf: kökte artık yazılı olmayan aracı tarih için kalabilir", () => {
    expect(check(shop([use("old-1", "gone.example", ended), use("a-1", "hub.example")]))).toEqual([]);
  });

  it("K6/2 süresi bitmiş kullanımda da uygulanır (şema her kullanımı sınar; yükleyici bütün listeyi reddederdi)", () => {
    const live = use("a-1", "hub.example");
    expect(check(shop([use("old-1", "Gone.Example.", ended), live])).join()).toMatch(/old-1.*alan adı biçiminde/);
    expect(check(shop([use("old-1", 5 as unknown as string, ended), live])).join()).toMatch(
      /old-1.*alan adı biçiminde/,
    );
    expect(check(shop([use("old-1", "shop.example", ended), live])).join()).toMatch(/old-1.*kendi adı/);
  });

  it("K6/4: süresi bitmiş kullanım sayılmaz — kökteki aracı yalnız bitmiş kullanımda geçiyorsa yayın durur", () => {
    expect(check(shop([use("old-1", "hub.example", ended), use("a-direct-1")])).join()).toMatch(
      /hub\.example.*hiçbir geçerli kullanımda/,
    );
  });

  it("K6/4 kapanmış kayıtta (REVOKED / RETIRED) aranmaz: kayıt silinmez, bütün kullanımları kapanmıştır", () => {
    for (const st of ["REVOKED", "RETIRED"])
      expect(check(shop([use("old-1", "hub.example", ended)], ["hub.example"], st))).toEqual([]);
    expect(check(shop([use("old-1", "hub.example", ended)], ["hub.example"], "SUSPENDED")).join()).toMatch(
      /hiçbir geçerli kullanımda/,
    );
  });
});
