/** Varsayılan taşıyıcı (`fetchHttp`) gövde boyu sınırı: güvenilmeyen sunucu cüzdanı belleksiz bırakamaz. */
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchHttp, WalletError } from "./http.js";

const stream = (chunks: number[]) =>
  new ReadableStream<Uint8Array>({
    start(c) {
      for (const n of chunks) c.enqueue(new Uint8Array(n).fill(0x61));
      c.close();
    },
  });

afterEach(() => vi.unstubAllGlobals());

describe("fetchHttp maxBytes", () => {
  it("boyu bildirilmeyen akış sınırı aşınca okuma durur ve hata atılır; sınır altındaki gövde okunur", async () => {
    vi.stubGlobal("fetch", async () => new Response(stream([600, 600])));
    const p = fetchHttp("https://trust.example/lotl.jws", { maxBytes: 1000 });
    await expect(p).rejects.toBeInstanceOf(WalletError);
    await expect(p).rejects.toThrow(/too large/);
    vi.stubGlobal("fetch", async () => new Response(stream([600, 300])));
    const ok = await fetchHttp("https://trust.example/lotl.jws", { maxBytes: 1000 });
    expect((await ok.text()).length).toBe(900);
  });

  it("Content-Length sınırın üstündeyse gövde okunmadan reddedilir; sınır verilmezse eski davranış", async () => {
    vi.stubGlobal(
      "fetch",
      async () => new Response(stream([10]), { headers: { "content-length": String(5 * 1024 * 1024) } }),
    );
    await expect(fetchHttp("https://trust.example/tl-tr.jws", { maxBytes: 1024 })).rejects.toThrow(/too large/);
    vi.stubGlobal("fetch", async () => new Response(stream([600, 600])));
    expect((await (await fetchHttp("https://trust.example/lotl.jws")).text()).length).toBe(1200);
  });
});
