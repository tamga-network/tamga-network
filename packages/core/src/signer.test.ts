/**
 * İmzacı arayüzü (ADR-0106 K4): dosya imzacısı, bulut imzacısı (sahte hizmetle), DER → ham çevirisi, anahtar–sertifika denetimi,
 * JWS compact. Her imza bağımsız bir doğrulayıcıyla (node:crypto) özgün ileti üzerinden doğrulanır — çift özetleme hemen düşer.
 */
import { describe, expect, it } from "vitest";
import { createPublicKey, generateKeyPairSync, verify as nodeVerify, X509Certificate } from "node:crypto";
import { p256 } from "@noble/curves/nist.js";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import {
  assertKeyMatchesCert,
  compactJws,
  ecdsaDerToRaw,
  fileEs256Signer,
  kmsEs256Signer,
  type KmsSignClient,
  utf8,
  b64uToBytes,
  sha256,
} from "./index.js";

const N = BigInt("0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551");
const big = (b: Uint8Array) => BigInt("0x" + Buffer.from(b).toString("hex"));

/** Gerçeğe yakın sahte bulut hizmeti: yalnız 32 baytlık özet kabul eder, yeniden özetlemez, DER döndürür, s'yi düşürmez. */
function fakeKms(sk: Uint8Array): KmsSignClient & { calls: number } {
  const c = {
    calls: 0,
    async signDigest(keyId: string, digest: Uint8Array) {
      c.calls++;
      if (keyId !== "alias/tamga-test") throw new Error("unknown key");
      if (digest.length !== 32) throw new Error("digest must be 32 bytes");
      return p256.sign(digest, sk, { prehash: false, lowS: false, format: "der" });
    },
    async getPublicKey() {
      return new Uint8Array(0);
    },
  };
  return c;
}

/** Ham r ‖ s'yi node:crypto ile özgün ileti üzerinden doğrular (ieee-p1363). */
function nodeOk(pubPem: string, msg: Uint8Array, raw: Uint8Array): boolean {
  return nodeVerify("sha256", msg, { key: createPublicKey(pubPem), dsaEncoding: "ieee-p1363" }, raw);
}

function keypair() {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const pkcs8 = privateKey.export({ format: "pem", type: "pkcs8" }).toString();
  const spki = publicKey.export({ format: "pem", type: "spki" }).toString();
  const d = Buffer.from((privateKey.export({ format: "jwk" }) as { d: string }).d, "base64url");
  return { pkcs8, spki, sk: new Uint8Array(d) };
}

describe("ecdsaDerToRaw", () => {
  it("DER'i 64 bayta çevirir ve s'yi düşürür", () => {
    const { sk } = keypair();
    for (let i = 0; i < 40; i++) {
      const digest = sha256(utf8(`m${i}`));
      const der = p256.sign(digest, sk, { prehash: false, lowS: false, format: "der" });
      const raw = ecdsaDerToRaw(der);
      expect(raw.length).toBe(64);
      expect(big(raw.subarray(32)) <= N >> 1n).toBe(true);
      expect(p256.verify(raw, digest, p256.getPublicKey(sk), { prehash: false, lowS: true })).toBe(true);
    }
  });

  it("kısa r/s'yi sola sıfırla doldurur", () => {
    // r = 1, s = 2: en kısa tamsayılar
    const raw = ecdsaDerToRaw(new Uint8Array([0x30, 0x06, 0x02, 0x01, 0x01, 0x02, 0x01, 0x02]));
    expect(big(raw.subarray(0, 32))).toBe(1n);
    expect(big(raw.subarray(32))).toBe(2n);
  });

  it("bozuk DER'i reddeder", () => {
    expect(() => ecdsaDerToRaw(new Uint8Array([0x30, 0x06, 0x02, 0x01, 0x01, 0x02, 0x01, 0x02, 0x00]))).toThrow();
    expect(() => ecdsaDerToRaw(new Uint8Array([0x30, 0x06, 0x02, 0x01, 0x81, 0x02, 0x01, 0x02]))).toThrow(/negative/);
    expect(() => ecdsaDerToRaw(new Uint8Array([0x30, 0x06, 0x02, 0x01, 0x00, 0x02, 0x01, 0x02]))).toThrow(/range/);
    expect(() => ecdsaDerToRaw(new Uint8Array([0x31, 0x06, 0x02, 0x01, 0x01, 0x02, 0x01, 0x02]))).toThrow();
    expect(() => ecdsaDerToRaw(new Uint8Array([0x30, 0x03, 0x02, 0x01, 0x01]))).toThrow();
  });
});

describe("imzacılar", () => {
  it("bulut imzacısı: hizmete yalnız özet gider, imza özgün iletiyle doğrulanır", async () => {
    const k = keypair();
    const kms = fakeKms(k.sk);
    const s = kmsEs256Signer(kms, "alias/tamga-test");
    for (let i = 0; i < 20; i++) {
      const msg = utf8(`liste ${i} `.repeat(i + 1));
      const raw = await s.sign(msg);
      expect(raw.length).toBe(64);
      expect(nodeOk(k.spki, msg, raw)).toBe(true);
    }
    expect(kms.calls).toBe(20);
    await expect(kmsEs256Signer(kms, "alias/yok").sign(utf8("x"))).rejects.toThrow(/unknown key/);
  });

  it("dosya imzacısı: düşük s, node:crypto ile doğrulanır", async () => {
    const k = keypair();
    const s = await fileEs256Signer(k.pkcs8);
    for (let i = 0; i < 20; i++) {
      const msg = utf8(`m${i}`);
      const raw = await s.sign(msg);
      expect(big(raw.subarray(32)) <= N >> 1n).toBe(true);
      expect(nodeOk(k.spki, msg, raw)).toBe(true);
    }
  });

  it("compactJws: node:crypto ile doğrulanan ES256 JWS, başlık sırası korunur", async () => {
    const k = keypair();
    const jws = await compactJws(
      kmsEs256Signer(fakeKms(k.sk), "alias/tamga-test"),
      { alg: "ES256", typ: "t", x: 1 },
      utf8('{"a":1}'),
    );
    const [h, p, sig] = jws.split(".");
    expect(Buffer.from(b64uToBytes(h)).toString()).toBe('{"alg":"ES256","typ":"t","x":1}');
    expect(nodeOk(k.spki, utf8(`${h}.${p}`), b64uToBytes(sig))).toBe(true);
    await expect(compactJws(await fileEs256Signer(k.pkcs8), { alg: "RS256" }, utf8("x"))).rejects.toThrow(/ES256/);
  });
});

describe("assertKeyMatchesCert", () => {
  const pki = resolve(__dirname, "../../../ops/pki");
  const has = existsSync(resolve(pki, "tl-signer-1.pkcs8.pem")) && existsSync(resolve(pki, "tl-signer-1.cert.pem"));
  it.skipIf(!has)("geliştirme PKI'sının anahtarı kendi sertifikasıyla eşleşir, başkasınınkiyle eşleşmez", async () => {
    const certPem = readFileSync(resolve(pki, "tl-signer-1.cert.pem"), "utf8");
    const certDer = new Uint8Array(new X509Certificate(certPem).raw);
    const good = await fileEs256Signer(readFileSync(resolve(pki, "tl-signer-1.pkcs8.pem"), "utf8"));
    await expect(assertKeyMatchesCert(good, certDer)).resolves.toBeUndefined();
    const other = await fileEs256Signer(keypair().pkcs8);
    await expect(assertKeyMatchesCert(other, certDer)).rejects.toThrow(/does not match/);
  });
});
