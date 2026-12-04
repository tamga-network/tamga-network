// Masaüstü ispatçısı alt süreci (güvenlik incelemesi 2026-12-02): ispatçı girdiyi okumadan kapanırsa çağıran süreç çökmez.
import { describe, expect, it } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { NodeProcessProver } from "./node.js";

describe("NodeProcessProver — erken kapanan ispatçı", () => {
  it("büyük girdi yazılırken ispatçı çıkarsa (EPIPE) yakalanmamış hata yok; çıktı boş döner (prove → prove_failed)", async () => {
    // ispatçı yerine: stdin'i hiç okumadan çıkan node süreci (NODE_OPTIONS --require ile, betik yolu boşluksuz geçici klasörde)
    const dir = mkdtempSync(join(tmpdir(), "tz-zk-exit-"));
    const script = join(dir, "exit.cjs").replace(/\\/g, "/");
    writeFileSync(script, "process.exit(3);\n");
    const prev = process.env.NODE_OPTIONS;
    process.env.NODE_OPTIONS = `--require ${script}`;
    const uncaught: unknown[] = [];
    const onErr = (e: unknown) => uncaught.push(e);
    process.on("uncaughtException", onErr);
    try {
      const prover = new NodeProcessProver(process.execPath, 20_000);
      const run = (prover as unknown as { run(argv: string[], input: Uint8Array): Promise<Uint8Array> }).run.bind(
        prover,
      );
      const out = await run([], new Uint8Array(16 * 1024 * 1024)); // boru tamponundan çok büyük: yazma bekler, süreç çıkar
      expect(out.length).toBe(0);
      await new Promise((r) => setTimeout(r, 100));
      expect(uncaught).toEqual([]);
    } finally {
      process.off("uncaughtException", onErr);
      if (prev === undefined) delete process.env.NODE_OPTIONS;
      else process.env.NODE_OPTIONS = prev;
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
