/**
 * Yol sınırı: kök dışındaki yol (Windows UNC `\\sunucu\paylaşım`, `\\?\` aygıt yolu, başka sürücü) dosya sistemine HİÇ
 * sorulmadan reddedilir — UNC yolunu `lstat` etmek Windows'ta o sunucuya SMB bağlantısı açar ve oturumdaki kullanıcının kimlik
 * bilgisiyle doğrulama gönderir. Sınır önce sözcüksel denetlenir, bağlar ancak kök içindeki yolda çözülür.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const touched = vi.hoisted(() => [] as string[]);
vi.mock("node:fs", async (importOriginal) => {
  const fs = await importOriginal<typeof import("node:fs")>();
  // UNC / aygıt yolu dosya sistemine gitmez: dokunulursa kaydedilir ve "yok" denir (testte gerçek ağ bağlantısı açılmaz)
  const guard = (p: unknown) => {
    const s = String(p);
    if (/^[\\/]{2}/.test(s)) {
      touched.push(s);
      throw Object.assign(new Error("blocked in test"), { code: "ENOENT" });
    }
  };
  const lstatSync = ((p: string, ...a: unknown[]) => {
    guard(p);
    return (fs.lstatSync as (...x: unknown[]) => unknown)(p, ...a);
  }) as typeof fs.lstatSync;
  const native = ((p: string, ...a: unknown[]) => {
    guard(p);
    return (fs.realpathSync.native as (...x: unknown[]) => unknown)(p, ...a);
  }) as typeof fs.realpathSync.native;
  const realpathSync = Object.assign(
    ((p: string, ...a: unknown[]) => {
      guard(p);
      return (fs.realpathSync as (...x: unknown[]) => unknown)(p, ...a);
    }) as typeof fs.realpathSync,
    { native },
  );
  return { ...fs, default: { ...fs, lstatSync, realpathSync }, lstatSync, realpathSync };
});

const { isInside, within, PathError } = await import("./paths.js");

describe.skipIf(process.platform !== "win32")("yol sınırı — Windows UNC ve aygıt yolları", () => {
  beforeEach(() => {
    touched.length = 0;
  });

  it("UNC, aygıt ve başka sürücü yolu dosya sistemine sorulmadan reddedilir", () => {
    const root = mkdtempSync(join(tmpdir(), "tamga-paths-"));
    for (const p of [
      "\\\\attacker.invalid\\s\\a.json",
      "//10.0.0.5/c$/x",
      "\\\\?\\UNC\\attacker.invalid\\s\\a.json",
      "\\\\.\\pipe\\x",
      root.startsWith("Z:") ? "Y:\\x" : "Z:\\x",
    ]) {
      expect(isInside(root, p), p).toBe(false);
      // MCP aracının yol girdisi gibi: kökle çözülen mutlak yol
      expect(isInside(root, resolve(root, p)), p).toBe(false);
    }
    expect(() => within(root, "..", "x")).toThrow(PathError);
    expect(touched).toEqual([]);
  });

  it("kök içindeki yol kabul edilir (var olmayan kuyruk dahil)", () => {
    const root = mkdtempSync(join(tmpdir(), "tamga-paths-"));
    expect(isInside(root, join(root, "a", "b.json"))).toBe(true);
    expect(within(root, "keys", "x.pem")).toBe(join(root, "keys", "x.pem"));
    expect(touched).toEqual([]);
  });
});
