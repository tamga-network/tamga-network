/**
 * Windows'ta özel anahtar dosyası: içeriği taşıyacak dosya, izni daraltılmadan (yalnız geçerli kullanıcı) hiçbir an klasörün
 * miras izniyle var olmaz. Windows erişimi dosya AÇILIRKEN denetler: daraltmadan önce açılmış bir tanıtıcı, içerik sonradan
 * yazılınca da okuyabilirdi. icacls burada sahte (çağrı sırası kaydedilir); gerçek Windows denetimi security.test.ts'te.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const calls = vi.hoisted(() => [] as Array<{ args: string[]; finalExists: boolean }>);
const state = vi.hoisted(() => ({ finalPath: "", fail: false }));
vi.mock("node:child_process", async (importOriginal) => {
  const cp = await importOriginal<typeof import("node:child_process")>();
  const { existsSync: exists } = await import("node:fs");
  return {
    ...cp,
    execFileSync: ((file: string, args: string[]) => {
      if (/icacls/i.test(file)) {
        calls.push({ args, finalExists: exists(state.finalPath) });
        if (state.fail) throw new Error("icacls failed");
        return "";
      }
      return (cp.execFileSync as (...a: unknown[]) => unknown)(file, args);
    }) as typeof cp.execFileSync,
  };
});

const { writePrivateKey } = await import("./keys.js");
const PEM = "-----BEGIN PRIVATE KEY-----\nAA\n-----END PRIVATE KEY-----\n";

describe("writePrivateKey (Windows yolu): izin daraltılmadan içerik dosyası oluşmaz", () => {
  let dir = "";
  const env = { USERNAME: process.env.USERNAME, USERDOMAIN: process.env.USERDOMAIN };
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "tamga-keyacl-"));
    calls.length = 0;
    state.fail = false;
    process.env.USERNAME = "tester";
    process.env.USERDOMAIN = "HOST";
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    for (const [k, v] of Object.entries(env))
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
  });

  it("anahtar yolu her icacls çağrısında henüz yok; önce yalnız sahibe açık geçici klasör, sonra dosyanın kendi izni", () => {
    const p = join(dir, "issuer-x.key.pem");
    state.finalPath = p;
    writePrivateKey(p, PEM, { platform: "win32" });
    expect(readFileSync(p, "utf8")).toBe(PEM);
    expect(calls.length).toBeGreaterThanOrEqual(2);
    expect(calls.every((c) => !c.finalExists)).toBe(true);
    // ilk çağrı: geçici klasör, miras kaldırılır, yalnız kullanıcıya (alt öğelere de geçen) tam yetki
    expect(calls[0].args).toEqual(expect.arrayContaining(["/inheritance:r", "/grant:r", "HOST\\tester:(OI)(CI)F"]));
    expect(calls[0].args[0]).not.toBe(p);
    // ikinci çağrı: içerik yazılmadan önce dosyanın açık izni
    expect(calls[1].args).toEqual(expect.arrayContaining(["/inheritance:r", "/grant:r", "HOST\\tester:F"]));
    // geçici klasör kalmaz
    expect(readdirSync(dir)).toEqual(["issuer-x.key.pem"]);
  });

  it("var olan dosyanın üzerine yazmaz; icacls başarısızsa anahtar hiç yazılmaz", () => {
    const p = join(dir, "key");
    state.finalPath = p;
    writePrivateKey(p, PEM, { platform: "win32" });
    expect(() => writePrivateKey(p, "başka", { platform: "win32" })).toThrow();
    expect(readFileSync(p, "utf8")).toBe(PEM);
    const q = join(dir, "key2");
    state.finalPath = q;
    state.fail = true;
    expect(() => writePrivateKey(q, PEM, { platform: "win32" })).toThrow(/icacls/);
    expect(existsSync(q)).toBe(false);
    expect(readdirSync(dir).sort()).toEqual(["key"]);
  });
});
