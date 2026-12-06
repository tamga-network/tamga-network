/**
 * İsteğin kayıt sertifikası seçimi (ETSI TS 119 472-2 RO-13…16, ARF RPRC_19): istek başına TEK sertifika — en çok sorguyu kapsayan
 * kullanımınki; sertifikası olmayan kullanım atlanır. Dosyalar geçici klasörde (kişisel veri yok).
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { registrationCertFor, registrationCwtFor } from "../src/wrprc.js";

let dir: string;
const CID = "x509_hash:abc";

beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "wrprc-"));
  mkdirSync(join(dir, "wrprc"));
  writeFileSync(join(dir, "wrprc", "a.jwt"), "jwt.a.sig\n");
  writeFileSync(join(dir, "wrprc", "b.jwt"), "jwt.b.sig\n");
  writeFileSync(
    join(dir, "wrprc", "index.json"),
    JSON.stringify({
      items: [
        { kind: "rp", path: "wrprc/a.jwt", client_id: CID, scope_id: "s-a" },
        { kind: "rp", path: "wrprc/b.jwt", client_id: CID, scope_id: "s-b" },
        { kind: "rp", path: "wrprc/a.jwt", client_id: "x509_hash:other", scope_id: "s-c" },
      ],
    }),
  );
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe("registrationCertFor", () => {
  it("tek sertifika: en çok sorguyu kapsayan kullanım; eşitlikte ilk sorgununki", () => {
    expect(
      registrationCertFor(dir, CID, [
        { queryId: "q1", scopeId: "s-a" },
        { queryId: "q2", scopeId: "s-b" },
        { queryId: "q3", scopeId: "s-b" },
      ]),
    ).toBe("jwt.b.sig");
    expect(
      registrationCertFor(dir, CID, [
        { queryId: "q1", scopeId: "s-a" },
        { queryId: "q2", scopeId: "s-b" },
      ]),
    ).toBe("jwt.a.sig");
  });

  it("sertifikası olmayan kullanım atlanır; hiçbiri yoksa sertifikasız (undefined)", () => {
    expect(
      registrationCertFor(dir, CID, [
        { queryId: "q1", scopeId: "s-none" },
        { queryId: "q2", scopeId: "s-none" },
        { queryId: "q3", scopeId: "s-b" },
      ]),
    ).toBe("jwt.b.sig");
    expect(registrationCertFor(dir, CID, [{ queryId: "q1", scopeId: "s-c" }])).toBeUndefined(); // başka RP'nin
    expect(registrationCertFor(dir, CID, [])).toBeUndefined();
  });
});

describe("registrationCertFor — ortak seçicinin korumaları", () => {
  it("süresi geçmiş kullanım atlanır (neden `expired`); liste klasörü dışına çıkan yol okunmaz; CBOR biçimi aynı seçimle", () => {
    const d = mkdtempSync(join(tmpdir(), "wrprc-guard-"));
    try {
      mkdirSync(join(d, "wrprc"));
      writeFileSync(join(d, "wrprc", "old.jwt"), "jwt.old.sig");
      writeFileSync(join(d, "wrprc", "new.jwt"), "jwt.new.sig");
      writeFileSync(join(d, "wrprc", "new.cwt"), new Uint8Array([0xd2, 0x84]));
      writeFileSync(join(d, "wrprc", "blank.jwt"), "  \n");
      writeFileSync(join(d, "..", `outside-${process.pid}.jwt`), "jwt.outside.sig");
      writeFileSync(
        join(d, "wrprc", "index.json"),
        JSON.stringify({
          items: [
            { kind: "rp", path: "wrprc/old.jwt", client_id: CID, scope_id: "s-old", exp: "2000-01-01T00:00:00Z" },
            { kind: "rp", path: `../outside-${process.pid}.jwt`, client_id: CID, scope_id: "s-out" },
            { kind: "rp", path: "wrprc/blank.jwt", client_id: CID, scope_id: "s-blank" },
            { kind: "rp", path: "wrprc/new.jwt", cwt_path: "wrprc/new.cwt", client_id: CID, scope_id: "s-new" },
          ],
        }),
      );
      const misses: string[] = [];
      const onMiss = (r: string) => misses.push(r);
      expect(registrationCertFor(d, CID, [{ queryId: "q", scopeId: "s-old" }], { onMiss })).toBeUndefined();
      expect(registrationCertFor(d, CID, [{ queryId: "q", scopeId: "s-out" }], { onMiss })).toBeUndefined();
      expect(registrationCertFor(d, CID, [], { onMiss })).toBeUndefined();
      expect(misses).toEqual(["expired", "no_cert", "no_scope"]);
      // en çok kapsayan kullanım süresi geçmiş / boş dosyalı: sıradaki geçerli kullanım
      const picks = [
        { queryId: "q1", scopeId: "s-old" },
        { queryId: "q2", scopeId: "s-old" },
        { queryId: "q3", scopeId: "s-blank" },
        { queryId: "q4", scopeId: "s-new" },
      ];
      expect(registrationCertFor(d, CID, picks)).toBe("jwt.new.sig");
      expect([...(registrationCwtFor(d, CID, picks) ?? [])]).toEqual([0xd2, 0x84]);
    } finally {
      rmSync(d, { recursive: true, force: true });
      rmSync(join(d, "..", `outside-${process.pid}.jwt`), { force: true });
    }
  });
});
