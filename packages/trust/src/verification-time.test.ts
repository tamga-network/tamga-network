/**
 * ADR-0099 — güven kararlarının zaman tabanı (C1):
 *  - VT1: ele geçirilme nedeniyle sert iptal edilmiş (`invalidates_from` yazılı `REVOKED`) kurumun HİÇBİR belgesi kabul edilmez;
 *    belgenin verilme anı (`iat`, imzalayanın beyanı) sonucu değiştirmez — geriye tarihlenmiş belge de düşer.
 *  - VT2: yumuşak iptal (tarihsiz `REVOKED`), emeklilik, kayıt süresinin dolması ve tür yetkisinin geri alınmasında verilme anı
 *    kuralı sürer: önceden verilmiş kalıcı belgeler (diploma) geçerli kalır.
 * Depo doğrudan kurulur (imza yok); yükleyici kuralları ayrı testlerde.
 */
import { describe, expect, it } from "vitest";
import { ListTrustSource, TrustStore } from "./index.js";

const NOW = new Date("2026-12-04T12:00:00Z");
const sec = (s: string) => Math.floor(new Date(s).getTime() / 1000);
const T0 = "2026-01-01T00:00:00Z"; // kayıt
const ISSUED_EARLY = sec("2026-03-01T00:00:00Z"); // meşru, erken verilmiş belge
const COMPROMISE = "2026-09-01T00:00:00Z"; // anahtarın ele geçirildiği an
const REVOKED_AT = "2026-10-01T00:00:00Z"; // kaydın iptal edildiği an
const ISSUER = "0x" + "a".repeat(64);
const CA = "0x" + "c".repeat(64);
const SCHEMA = "0x" + "5".repeat(64);

type Hist = Array<{ status: string; since: string; reason?: string; invalidates_from?: string }>;

function source(o: { history: Hist; validUntil?: string; authUntil?: string | null }) {
  const store = new TrustStore();
  store.applyNationalList(
    {
      state_code: "TR",
      root_cas: [{ ca_id: CA, status_history: [{ status: "ACTIVE", since: T0 }] }],
      issuers: [
        {
          issuer_id: ISSUER,
          slug: "ornek",
          parent_ca_id: CA,
          valid_from: T0,
          valid_until: o.validUntil ?? "2030-01-01T00:00:00Z",
          status: o.history.at(-1)!.status,
          status_history: o.history,
          schema_authorizations: [
            { schema_id: SCHEMA, allowed: true, valid_from: T0, valid_until: o.authUntil ?? null },
          ],
        },
      ],
      relying_parties: [],
      national_schemas: [
        {
          schema_id: SCHEMA,
          status: "ACTIVE",
          status_history: [{ status: "ACTIVE", since: T0 }],
        },
      ],
    } as never,
    "",
  );
  store.setFreshness({ source: "list", healthy: true, lotlVersion: 1, anchorsSeq: 1, loadedAt: NOW });
  return new ListTrustSource(store, () => NOW);
}

describe("ADR-0099 VT1: ele geçirilmede belgenin kendi tarihine güvenilmez", () => {
  const hard = () =>
    source({
      history: [
        { status: "ACTIVE", since: T0 },
        { status: "REVOKED", since: REVOKED_AT, reason: "key compromise", invalidates_from: COMPROMISE },
      ],
    });

  it("VT1: ele geçirilme tarihinden ÖNCEYE tarihlenmiş belge de reddedilir (geriye tarihleme aşamaz)", () => {
    // anahtarı elinde tutan biri belgeyi ele geçirilmeden bir gün önceye tarihler
    expect(hard().isCredentialAcceptable(ISSUER, sec(COMPROMISE) - 86400)).toBe("NO");
  });

  it("VT1: sert iptal edilmiş kaydın ele geçirilmeden çok önce verilmiş meşru belgesi de düşer (yeni kayıtla yeniden verilir)", () => {
    expect(hard().isCredentialAcceptable(ISSUER, ISSUED_EARLY)).toBe("NO");
  });

  it("VT1: ele geçirilme tarihinden sonraki belge bugünkü gibi reddedilir", () => {
    expect(hard().isCredentialAcceptable(ISSUER, sec(COMPROMISE) + 86400)).toBe("NO");
  });

  it("VT1: bayat kaynakta karar verilmez (UNKNOWN, NO değil — AP2)", () => {
    const store = new TrustStore();
    const ts = new ListTrustSource(store, () => NOW);
    expect(ts.isCredentialAcceptable(ISSUER, ISSUED_EARLY)).toBe("UNKNOWN");
  });
});

describe("ADR-0099 VT2: öteki durumlarda verilme anı kuralı sürer (kalıcı belgeler korunur)", () => {
  it("VT2: yumuşak iptal (tarihsiz REVOKED) — iptalden önce verilen YES, sonra verilen NO", () => {
    const ts = source({
      history: [
        { status: "ACTIVE", since: T0 },
        { status: "REVOKED", since: REVOKED_AT, reason: "operator" },
      ],
    });
    expect(ts.isCredentialAcceptable(ISSUER, ISSUED_EARLY)).toBe("YES");
    expect(ts.isCredentialAcceptable(ISSUER, sec(REVOKED_AT) + 60)).toBe("NO");
  });

  it("VT2: emekli (RETIRED) ya da ağdan çıkmış kurumun önceden verdiği diploma geçerli kalır", () => {
    const ts = source({
      history: [
        { status: "ACTIVE", since: T0 },
        { status: "RETIRED", since: REVOKED_AT, reason: "closed" },
      ],
    });
    expect(ts.isCredentialAcceptable(ISSUER, ISSUED_EARLY)).toBe("YES");
    expect(ts.isCredentialAcceptable(ISSUER, sec(REVOKED_AT) + 60)).toBe("NO");
  });

  it("VT2: kayıt süresi dolmuş kurumun süre içinde verdiği belge YES, süre sonrası NO", () => {
    const ts = source({ history: [{ status: "ACTIVE", since: T0 }], validUntil: "2026-06-01T00:00:00Z" });
    expect(ts.isCredentialAcceptable(ISSUER, ISSUED_EARLY)).toBe("YES");
    expect(ts.isCredentialAcceptable(ISSUER, sec("2026-07-01T00:00:00Z"))).toBe("NO");
  });

  it("VT2: tür yetkisi geri alınmış kurumun geri almadan önce verdiği belge YES, sonra NO", () => {
    const ts = source({ history: [{ status: "ACTIVE", since: T0 }], authUntil: "2026-06-01T00:00:00Z" });
    expect(ts.isCredentialSchemaAcceptable(ISSUER, SCHEMA, ISSUED_EARLY)).toBe("YES");
    expect(ts.isCredentialSchemaAcceptable(ISSUER, SCHEMA, sec("2026-07-01T00:00:00Z"))).toBe("NO");
  });
});
