/** @tamga-network/verifier/web — DOM gerektirmeyen parçalar (AP2 / S14 sonuç metni). */
import { afterEach, describe, it, expect, vi } from "vitest";
import {
  MAX_POLL_DELAY_MS,
  MESSAGES,
  mount,
  chooseDcApiRequests,
  dcResponseTarget,
  isAppleWebKit,
  nextPollDelayMs,
  outcomeMessage,
  resolveLang,
} from "./index.js";

describe("verifier/web", () => {
  it("Y1 / AP2: REJECTED ile INDETERMINATE farklı metin; INDETERMINATE belgeyi suçlamaz", () => {
    expect(outcomeMessage({ outcome: "ACCEPTED" })).toBe("Verified.");
    const rej = outcomeMessage({ outcome: "REJECTED", failed_reason: "credential revoked" });
    const ind = outcomeMessage({ outcome: "INDETERMINATE", failed_reason: "status token age 9000s" });
    expect(rej).toContain("not accepted");
    expect(rej).toContain("credential revoked");
    expect(ind).toContain("Could not be verified right now");
    expect(ind).toContain("not invalid");
    expect(ind).not.toContain("9000"); // iç ayrıntı kullanıcıya gösterilmez
    expect(rej).not.toBe(ind);
  });

  it("dil: varsayılan İngilizce; tr / tk desteklenir, bilinmeyen dil İngilizceye düşer", () => {
    expect(resolveLang("tr-TR")).toBe("tr");
    expect(resolveLang("tk")).toBe("tk");
    expect(resolveLang("de")).toBe("en");
    expect(outcomeMessage({ outcome: "ACCEPTED" }, "tr")).toBe("Doğrulandı.");
    expect(outcomeMessage({ outcome: "INDETERMINATE" }, "tr")).toContain("geçersiz değil");
    expect(outcomeMessage({ outcome: "ACCEPTED" }, "tk")).toBe("Tassyklandy.");
  });

  it("yoklama 429'da geri çekilir: iki kat, Retry-After alt sınır, üst sınır", () => {
    expect(nextPollDelayMs(1500, 1500, null)).toBe(3000);
    expect(nextPollDelayMs(3000, 1500, null)).toBe(6000);
    expect(nextPollDelayMs(1500, 1500, "10")).toBe(10_000);
    expect(nextPollDelayMs(1500, 1500, "abc")).toBe(3000);
    expect(nextPollDelayMs(20_000, 1500, null)).toBe(MAX_POLL_DELAY_MS);
    expect(nextPollDelayMs(1500, 1500, "120")).toBe(MAX_POLL_DELAY_MS);
  });
});

describe("verifier/web — DC API protokol seçimi (0.6.0)", () => {
  const oid = { protocol: "openid4vp-v1-signed", data: { request: "x" } };
  const mdoc = { protocol: "org-iso-mdoc", data: { deviceRequest: "a", encryptionInfo: "b" } };
  const SAFARI_MAC =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 15_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15";
  const IPHONE =
    "Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
  const CHROME_MAC =
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
  const CHROME_WIN =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36";
  it("Apple WebKit (iPhone, Mac Safari) yalnız org-iso-mdoc; Chrome OpenID4VP önce, Ek C sonra", () => {
    expect(isAppleWebKit(SAFARI_MAC)).toBe(true);
    expect(isAppleWebKit(IPHONE)).toBe(true);
    expect(isAppleWebKit(CHROME_MAC)).toBe(false);
    const p = { dc_api_requests: [oid, mdoc] };
    expect(chooseDcApiRequests(p, SAFARI_MAC)).toEqual([mdoc]);
    expect(chooseDcApiRequests(p, IPHONE)).toEqual([mdoc]);
    expect(chooseDcApiRequests(p, CHROME_WIN)).toEqual([oid, mdoc]);
    // mdoc isteği olmayan (SD-JWT) politika: Safari'de DC API yolu yok (QR kalır)
    expect(chooseDcApiRequests({ dc_api_request: oid }, SAFARI_MAC)).toEqual([]);
    expect(chooseDcApiRequests({ dc_api_request: oid }, CHROME_WIN)).toEqual([oid]);
  });
  it("yanıt protokolüne göre uç: OpenID4VP /vp/response, Ek C dc_mdoc_response_uri, bilinmeyen null", () => {
    const p = { dc_mdoc_response_uri: "https://v.example/vp/dc-mdoc/prs_1" };
    expect(dcResponseTarget("https://v.example", "openid4vp-v1-signed", p)).toBe("https://v.example/vp/response");
    expect(dcResponseTarget("https://v.example", "org-iso-mdoc", p)).toBe(p.dc_mdoc_response_uri);
    expect(dcResponseTarget("https://v.example", "org-iso-mdoc", {})).toBeNull();
    expect(dcResponseTarget("https://v.example", "other", p)).toBeNull();
  });
});

/**
 * Güvenlik incelemesi 2026-12-02: süresi dolan istek sonsuza dek yoklanmaz. DOM kütüphanesi yok — `mount`'un kullandığı kadarı
 * sahte (createElement / appendChild / textContent); zaman sahte saatle ilerletilir.
 */
describe("verifier/web — mount yoklaması süre dolunca durur", () => {
  const fakeEl = (): Record<string, unknown> => {
    const el: Record<string, unknown> = {
      style: {},
      children: [] as unknown[],
      textContent: "",
      setAttribute() {},
      addEventListener() {},
      replaceChildren() {},
      appendChild(c: unknown) {
        (el.children as unknown[]).push(c);
        return c;
      },
    };
    return el;
  };
  const setup = (respond: () => { status: number; body?: unknown }) => {
    vi.useFakeTimers({ now: new Date("2026-12-02T12:00:00Z") });
    vi.stubGlobal("document", {
      createElement: () => fakeEl(),
      createTextNode: (t: string) => ({ textContent: t }),
      documentElement: { lang: "en" },
    });
    vi.stubGlobal("navigator", { userAgent: "test" });
    vi.stubGlobal("location", { origin: "https://site.example" });
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        calls.push(url);
        const r = respond();
        return {
          ok: r.status >= 200 && r.status < 300,
          status: r.status,
          headers: { get: () => null },
          json: async () => r.body,
        };
      }),
    );
    return calls;
  };
  const started = {
    presentation_id: "prs_1",
    request_uri: "https://v.example/r/1",
    qr_payload: "openid4vp://?request_uri=x",
    expires_at: "2026-12-02T12:01:00Z", // 60 sn sonra
    status_token: "st",
  };
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("süre dolduktan sonra hâlâ PENDING → yoklama durur, kişiye 'süre doldu', onError", async () => {
    const calls = setup(() => ({ status: 200, body: { state: "PENDING" } }));
    const errors: unknown[] = [];
    const root = fakeEl();
    mount(root as unknown as HTMLElement, {
      verifier: "https://v.example",
      policy: "p",
      start: async () => started,
      onError: (e) => errors.push(e),
      lang: "tr",
    });
    await vi.advanceTimersByTimeAsync(59_000);
    expect(errors).toEqual([]);
    const before = calls.length;
    expect(before).toBeGreaterThan(0);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(errors).toHaveLength(1);
    const n = calls.length;
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls.length).toBe(n); // durdu
    const status = (root.children as Array<{ children: Array<{ textContent: string }> }>)[0].children[0];
    expect(status.textContent).toBe(MESSAGES.tr.expired);
  });

  it("sunucu sunumu bilmiyor (404 / 410) → süre beklenmeden durur", async () => {
    for (const code of [404, 410]) {
      const calls = setup(() => ({ status: code }));
      const errors: unknown[] = [];
      mount(fakeEl() as unknown as HTMLElement, {
        verifier: "https://v.example",
        policy: "p",
        start: async () => started,
        onError: (e) => errors.push(e),
      });
      await vi.advanceTimersByTimeAsync(10_000);
      expect(errors, String(code)).toHaveLength(1);
      expect(calls, String(code)).toHaveLength(1);
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });

  it("429 sürerken de süre + 1 dk sonra durur", async () => {
    setup(() => ({ status: 429 }));
    const errors: unknown[] = [];
    mount(fakeEl() as unknown as HTMLElement, {
      verifier: "https://v.example",
      policy: "p",
      start: async () => started,
      onError: (e) => errors.push(e),
    });
    await vi.advanceTimersByTimeAsync(110_000);
    expect(errors).toEqual([]);
    await vi.advanceTimersByTimeAsync(40_000);
    expect(errors).toHaveLength(1);
  });
});

describe("verifier/web — ADR-0101 K3: tarayıcı yolu açıkken 'baştan başla' seçeneği", () => {
  type Fake = {
    tag: string;
    attrs: Record<string, string>;
    children: Fake[];
    listeners: Record<string, () => void>;
    textContent: string;
  };
  const fake = (tag = "div"): Fake => {
    const el: Fake & Record<string, unknown> = {
      tag,
      attrs: {},
      children: [],
      listeners: {},
      textContent: "",
      style: {},
      setAttribute(k: string, v: string) {
        el.attrs[k] = v;
      },
      addEventListener(k: string, f: () => void) {
        el.listeners[k] = f;
      },
      replaceChildren() {
        el.children = [];
      },
      appendChild(c: Fake) {
        el.children.push(c);
        return c;
      },
    };
    return el;
  };
  const find = (root: Fake, cls: string): Fake | undefined => {
    if (root.attrs?.class === cls) return root;
    for (const c of root.children ?? []) {
      const hit = find(c, cls);
      if (hit) return hit;
    }
    return undefined;
  };
  const started = {
    presentation_id: "prs_1",
    request_uri: "https://v.example/r/1",
    qr_payload: "openid4vp://?request_uri=x",
    expires_at: "2026-12-02T12:05:00Z",
    status_token: "st",
    dc_api_requests: [{ protocol: "openid4vp-v1-signed", data: { request: "x" } }],
  };
  const setup = (dc: boolean) => {
    vi.useFakeTimers({ now: new Date("2026-12-02T12:00:00Z") });
    vi.stubGlobal("document", {
      createElement: (t: string) => fake(t),
      createTextNode: (t: string) => ({ textContent: t }),
      documentElement: { lang: "tr" },
    });
    vi.stubGlobal("window", dc ? { DigitalCredential: function () {} } : {});
    vi.stubGlobal("navigator", {
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36",
      credentials: {},
    });
    vi.stubGlobal("location", { origin: "https://site.example" });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        status: 200,
        headers: { get: () => null },
        json: async () => ({ state: "PENDING" }),
      })),
    );
  };
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("K3: DC API yolu açıkken kit 'Baştan başla' gösterir; tıklanınca eski yoklama durur, yeni sunum açılır", async () => {
    setup(true);
    const starts: unknown[] = [];
    const root = fake();
    const handle = mount(root as unknown as HTMLElement, {
      verifier: "https://v.example",
      policy: "p",
      start: async (o) => {
        starts.push(o);
        return started;
      },
    });
    await vi.advanceTimersByTimeAsync(0);
    expect(starts).toEqual([{ dcApiOrigin: "https://site.example" }]);
    const retry = find(root, "tamga-retry");
    expect(retry?.children[0]?.textContent).toBe(MESSAGES.tr.retry);
    retry!.listeners.click();
    await vi.advanceTimersByTimeAsync(0);
    expect(starts).toHaveLength(2); // yeni sunum
    expect(find(root, "tamga-retry")).toBeDefined(); // yeni kit çizildi
    // dışarıdaki stop yeni kitin yoklamasını da durdurur
    handle.stop();
    const calls = (fetch as unknown as { mock: { calls: unknown[] } }).mock.calls.length;
    await vi.advanceTimersByTimeAsync(10_000);
    expect((fetch as unknown as { mock: { calls: unknown[] } }).mock.calls.length).toBe(calls);
  });

  it("K3: süre dolduktan ya da sunum kabul edilmeden bittikten sonra da baştan başlanır; kabulde ve site stop dediğinde başlanmaz", async () => {
    const run = async (status: () => { state: string; outcome?: string }, after: number, external = false) => {
      setup(true);
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => status() })),
      );
      let n = 0;
      const root = fake();
      const handle = mount(root as unknown as HTMLElement, {
        verifier: "https://v.example",
        policy: "p",
        start: async () => (n++, started),
        onError: () => {},
      });
      await vi.advanceTimersByTimeAsync(after);
      if (external) handle.stop();
      find(root, "tamga-retry")!.listeners.click();
      await vi.advanceTimersByTimeAsync(0);
      vi.useRealTimers();
      vi.unstubAllGlobals();
      return n;
    };
    // süre doldu (5 dk + 1 dk tolerans sonra)
    expect(await run(() => ({ state: "PENDING" }), 7 * 60_000)).toBe(2);
    // sunum REJECTED (ör. tarayıcıdaki cüzdan reddetti — BD2)
    expect(await run(() => ({ state: "COMPLETED", outcome: "REJECTED" }), 5_000)).toBe(2);
    // kabul edildi → baştan başlanmaz
    expect(await run(() => ({ state: "COMPLETED", outcome: "ACCEPTED" }), 5_000)).toBe(1);
    // site stop dedi → baştan başlanmaz
    expect(await run(() => ({ state: "PENDING" }), 1_000, true)).toBe(1);
  });

  it("K3: yalnız QR ile açılan sunumda (tarayıcı yolu yok) seçenek gösterilmez; metin üç dilde", async () => {
    setup(false);
    const root = fake();
    mount(root as unknown as HTMLElement, { verifier: "https://v.example", policy: "p", start: async () => started });
    await vi.advanceTimersByTimeAsync(0);
    expect(find(root, "tamga-retry")).toBeUndefined();
    for (const l of ["en", "tr", "tk"] as const) expect(MESSAGES[l].retry, l).toBeTruthy();
  });
});
