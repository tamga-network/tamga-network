/**
 * Cüzdan sağlayıcı iptal listesi çekimi: adres sağlayıcı imzalı kanıttan gelir (doğrulayıcının seçmediği bir adres) — belge
 * verenin iptal listeleriyle aynı denetimler: yalnız https, iç ağ / geri döngü adreslerine istek yok, yönlendirme kökeni
 * değiştiremez, gövde boyu sınırlı.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { fetchWalletStatusToken } from "../src/wallet-status-fetch.js";

describe("cüzdan iptal listesi çekimi (SSRF ve boyut sınırı)", () => {
  let server: http.Server;
  let base = "";
  let hits = 0;
  beforeAll(async () => {
    server = http.createServer((req, res) => {
      hits++;
      if (req.url === "/big") {
        res.writeHead(200, { "content-type": "application/statuslist+jwt" });
        res.end("a".repeat(2 * 1024 * 1024));
      } else {
        res.writeHead(200, { "content-type": "application/statuslist+jwt" });
        res.end("iç-ağ-gövdesi");
      }
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise<void>((r) => server.close(() => r())));

  it("geri döngü / iç ağ adresine ve https dışı adrese istek gitmez", async () => {
    hits = 0;
    expect(await fetchWalletStatusToken(`${base}/sl`)).toBeNull();
    expect(await fetchWalletStatusToken("https://10.0.0.1/sl")).toBeNull();
    expect(await fetchWalletStatusToken("https://169.254.169.254/latest/meta-data")).toBeNull();
    expect(await fetchWalletStatusToken("file:///etc/passwd")).toBeNull();
    expect(hits).toBe(0);
  });

  it("yerel geliştirmede (açık izinle) yerel http çekilir; üst sınırı aşan gövde okunmaz", async () => {
    expect(await fetchWalletStatusToken(`${base}/sl`, { allowLocal: true })).toBe("iç-ağ-gövdesi");
    expect(await fetchWalletStatusToken(`${base}/big`, { allowLocal: true })).toBeNull();
  });

  it("alan adı iç ağa çözülürse istek gitmez; yönlendirme başka bir kökene izlenmez", async () => {
    const calls: string[] = [];
    const opts = {
      resolveHost: async (h: string) => (h === "evil.example" ? ["127.0.0.1"] : ["93.184.216.34"]),
      transport: async (req: { url: URL }) => {
        calls.push(req.url.href);
        return { status: 302, location: "https://other.example/x", contentType: null, body: null };
      },
    };
    expect(await fetchWalletStatusToken("https://evil.example/sl", opts)).toBeNull();
    expect(await fetchWalletStatusToken("https://wp.example/sl", opts)).toBeNull();
    expect(calls).toEqual(["https://wp.example/sl"]);
  });
});
