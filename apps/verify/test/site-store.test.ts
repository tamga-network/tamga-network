/** Örnek site oturum deposu: bir hesabın seli başka kullanıcıların canlı oturumlarını düşüremez. */
import { describe, expect, it } from "vitest";
import { ChallengeStore, SiteSessionStore } from "../src/site-store.js";

describe("örnek site oturum deposu", () => {
  it("bir hesabın çok sayıda girişi başka hesabın canlı oturumunu atmaz; hesabın kendi eski oturumları düşer", () => {
    const s = new SiteSessionStore(4, 60_000, undefined, 2);
    expect(s.open("kurban", "B")).toBe(true);
    for (let i = 0; i < 20; i++) s.open(`s${i}`, "A");
    expect(s.get("kurban")?.key).toBe("B");
    expect(s.get("s19")?.key).toBe("A");
    expect(s.get("s0")).toBeUndefined();
  });
  it("depo canlı oturumlarla doluysa yeni oturum açılmaz (başkasınınki atılmaz)", () => {
    const s = new SiteSessionStore(2, 60_000, () => 0, 1);
    expect(s.open("a", "A")).toBe(true);
    expect(s.open("b", "B")).toBe(true);
    expect(s.open("c", "C")).toBe(false);
    expect(s.get("a")).toBeDefined();
    expect(s.get("b")).toBeDefined();
  });
});

describe("passkey isteği deposu", () => {
  it("dolu depoda canlı istek atılmaz, yeni istek reddedilir; süresi dolanlar yer açar; tek kullanım", () => {
    let t = 0;
    const c = new ChallengeStore<{ exp: number }>(2, () => t);
    expect(c.put("a", { exp: 10 })).toBe(true);
    expect(c.put("b", { exp: 20 })).toBe(true);
    expect(c.put("c", { exp: 30 })).toBe(false);
    expect(c.take("a")).toBeDefined();
    expect(c.take("a")).toBeUndefined();
    t = 25; // b'nin süresi doldu
    expect(c.put("c", { exp: 30 })).toBe(true);
    expect(c.put("d", { exp: 40 })).toBe(true);
    expect(c.take("b")).toBeUndefined();
  });
});
