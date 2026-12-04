/**
 * ADR-0036 dış liste kopyaları (güvenlik incelemesi 2026-12-02): dizin yükleyicisi LoTE `.jws` ile birlikte ETSI TS 119 612 TL `.xml` kopyasını da
 * okur (HTTP kaynağıyla aynı düzen) ve hangisinin okunacağına LOTL'daki `format` karar verir; damga `.xml` değişimini de görür.
 * İmza doğrulaması burada sınanmaz (`loadTrustSet` taklit) — yalnız hangi dosyanın yükleyiciye verildiği.
 */
import { mkdirSync, mkdtempSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it, expect, vi } from "vitest";

const captured: Array<Record<string, string> | undefined> = [];
vi.mock("./jws.js", () => ({
  loadTrustSet: vi.fn(async (input: { externalListJws?: Record<string, string> }) => {
    captured.push(input.externalListJws);
    return { store: {}, report: { healthy: true, warnings: [] } };
  }),
}));
vi.mock("./trust-source.js", () => ({ ListTrustSource: class {} }));

const { loadTrustSourceFromDir, trustDistStamp } = await import("./fs.js");

const b64u = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");

function dist() {
  const dir = mkdtempSync(join(tmpdir(), "tamga-ext-"));
  mkdirSync(join(dir, "keys"));
  mkdirSync(join(dir, "external"));
  writeFileSync(join(dir, "keys", "root-fingerprints.json"), JSON.stringify({ lotl_signing_keys: [] }));
  // imzası taklit edilen LOTL: yalnız yükü okunur (dosya seçimi için)
  const payload = {
    external_lists: [
      { list_id: "eu-tl-xx", format: "etsi-tl-xml" },
      { list_id: "pid-lote", format: "etsi-lote-json" },
    ],
  };
  writeFileSync(join(dir, "lotl.jws"), `${b64u({ alg: "ES256" })}.${b64u(payload)}.sig`);
  return dir;
}

describe("loadTrustSourceFromDir — dış liste kopyaları (.jws ve .xml)", () => {
  it("TL için .xml, LoTE için .jws kopyası yükleyiciye verilir; biçimle uyuşmayan kopya alınmaz", async () => {
    const dir = dist();
    writeFileSync(join(dir, "external", "eu-tl-xx.xml"), "<TrustServiceStatusList/>\n");
    writeFileSync(join(dir, "external", "eu-tl-xx.jws"), "stale.jws.copy");
    writeFileSync(join(dir, "external", "pid-lote.jws"), "a.b.c\n");
    writeFileSync(join(dir, "external", "pid-lote.xml"), "<not-this/>");
    writeFileSync(join(dir, "external", "UPPER.xml"), "<ignored/>"); // ad kuralına uymuyor
    captured.length = 0;
    await loadTrustSourceFromDir(dir, { versionMemory: "none" });
    expect(captured[0]).toEqual({ "eu-tl-xx": "<TrustServiceStatusList/>", "pid-lote": "a.b.c" });
  });

  it("damga .xml kopyasının değişimini görür (yeniden yükleme atlanmaz)", () => {
    const dir = dist();
    const f = join(dir, "external", "eu-tl-xx.xml");
    writeFileSync(f, "<a/>");
    const s0 = trustDistStamp(dir);
    expect(s0).toContain("external/eu-tl-xx.xml");
    writeFileSync(f, "<a>yeni sürüm</a>");
    utimesSync(f, new Date(Date.now() + 5000), new Date(Date.now() + 5000));
    expect(trustDistStamp(dir)).not.toBe(s0);
  });
});
