/**
 * İmza anahtarı seçimi (ADR-0106 K4): dosya ve bulut yolu, açılış denetimi, X.509 kütüphanesine harici imzacı. Bulut hizmeti
 * yalnız özet alan, DER döndüren ve s'yi düşürmeyen sahte bir istemcidir; anahtar adı `alias/tamga-<ad>`.
 */
import { describe, it, expect } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createPublicKey, generateKeyPairSync, webcrypto, X509Certificate as NodeX509 } from "node:crypto";
import { p256 } from "@noble/curves/nist.js";
import {
  Pkcs10CertificateRequest,
  Pkcs10CertificateRequestGenerator,
  X509CertificateGenerator,
  X509Crl,
  X509CrlGenerator,
} from "@peculiar/x509";
import type { KmsSignClient } from "@tamga-network/core";
import { kmsAliasOf, resolveSigner, signerAvailable, signingBackend, x509SigningKey } from "./signing.js";

const ALG = { name: "ECDSA", hash: "SHA-256" };
const EC = { name: "ECDSA", namedCurve: "P-256" };

/** Kendinden imzalı test sertifikası + PKCS#8 anahtar (dosya yolu için). */
async function selfSignedPair(cn: string) {
  const keys = (await webcrypto.subtle.generateKey(EC, true, ["sign", "verify"])) as CryptoKeyPair;
  const cert = await X509CertificateGenerator.createSelfSigned(
    {
      serialNumber: "01",
      name: `CN=${cn}`,
      notBefore: new Date(Date.now() - 60_000),
      notAfter: new Date(Date.now() + 86_400_000),
      signingAlgorithm: ALG,
      keys,
    },
    webcrypto as unknown as Crypto,
  );
  const pkcs8 = Buffer.from(await webcrypto.subtle.exportKey("pkcs8", keys.privateKey)).toString("base64");
  const rawPub = new Uint8Array(await webcrypto.subtle.exportKey("raw", keys.publicKey));
  return {
    certPem: cert.toString("pem"),
    keyPem: `-----BEGIN PRIVATE KEY-----\n${pkcs8.match(/.{1,64}/g)!.join("\n")}\n-----END PRIVATE KEY-----\n`,
    rawPub,
  };
}

/** Sahte bulut anahtar hizmeti: takma ad → noble gizli anahtar; yalnız 32 baytlık özet kabul eder. */
function fakeKms(keys: Record<string, Uint8Array>) {
  const calls: string[] = [];
  const client: KmsSignClient = {
    async signDigest(keyId, digest) {
      calls.push(keyId);
      if (digest.length !== 32) throw new Error("digest must be 32 bytes");
      const sk = keys[keyId];
      if (!sk) throw new Error(`NotFoundException: ${keyId}`);
      return p256.sign(digest, sk, { prehash: false, lowS: false, format: "der" });
    },
    async getPublicKey() {
      return new Uint8Array(0);
    },
  };
  return { client, calls };
}

function tmpPki() {
  return mkdtempSync(join(tmpdir(), "tamga-signing-"));
}

describe("ayar", () => {
  it("TAMGA_SIGNING_BACKEND: varsayılan dosya; tanınmayan değer hata", () => {
    expect(signingBackend({})).toBe("file");
    expect(signingBackend({ TAMGA_SIGNING_BACKEND: "kms" })).toBe("kms");
    expect(() => signingBackend({ TAMGA_SIGNING_BACKEND: "hsm" })).toThrow(/file.*kms/);
  });
  it("takma ad alias/tamga-<ad>; izin verilmeyen ad hata", () => {
    expect(kmsAliasOf("tl-signer-1")).toBe("alias/tamga-tl-signer-1");
    for (const bad of ["", "../x", "Tl", "a b", "x/y"]) expect(() => kmsAliasOf(bad)).toThrow();
  });
});

describe("resolveSigner", () => {
  it("dosya yolu: imza sertifikanın açık anahtarıyla doğrulanır", async () => {
    const dir = tmpPki();
    try {
      const k = await selfSignedPair("file");
      writeFileSync(join(dir, "rp-verify.cert.pem"), k.certPem);
      writeFileSync(join(dir, "rp-verify.pkcs8.pem"), k.keyPem);
      const r = await resolveSigner("rp-verify", { pkiDir: dir, env: {} });
      expect(r.backend).toBe("file");
      const sig = await r.signer.sign(new TextEncoder().encode("x"));
      expect(p256.verify(sig, new TextEncoder().encode("x"), k.rawPub)).toBe(true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("bulut yolu: dosya anahtarı okunmaz, takma adla imzalanır, açılışta sertifikayla karşılaştırılır", async () => {
    const dir = tmpPki();
    try {
      const sk = p256.utils.randomSecretKey();
      // sertifika bulut anahtarının açık anahtarına verilmiş olsun: harici imzacıyla kendinden imzalı
      const kms = fakeKms({ "alias/tamga-tl-signer-1": sk });
      const { kmsEs256Signer } = await import("@tamga-network/core");
      const ext = x509SigningKey(kmsEs256Signer(kms.client, "alias/tamga-tl-signer-1"));
      const pub = await webcrypto.subtle.importKey("raw", p256.getPublicKey(sk, false), EC, true, ["verify"]);
      const cert = await X509CertificateGenerator.createSelfSigned(
        {
          serialNumber: "02",
          name: "CN=kms",
          notBefore: new Date(Date.now() - 60_000),
          notAfter: new Date(Date.now() + 86_400_000),
          signingAlgorithm: ALG,
          keys: { privateKey: ext.privateKey, publicKey: pub },
        },
        ext.crypto,
      );
      writeFileSync(join(dir, "tl-signer-1.cert.pem"), cert.toString("pem"));
      const env = { TAMGA_SIGNING_BACKEND: "kms" };
      const r = await resolveSigner("tl-signer-1", { pkiDir: dir, env, kmsClient: kms.client });
      expect(r.backend).toBe("kms");
      expect(kms.calls.every((c) => c === "alias/tamga-tl-signer-1")).toBe(true);
      const msg = new TextEncoder().encode("liste");
      expect(p256.verify(await r.signer.sign(msg), msg, p256.getPublicKey(sk, false))).toBe(true);
      expect(signerAvailable("tl-signer-1", { pkiDir: dir, env })).toBe(true);
      expect(signerAvailable("tl-signer-1", { pkiDir: dir, env: {} })).toBe(false); // dosya yolunda anahtar dosyası yok
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("bulut anahtarı sertifikayla eşleşmezse servis açılmaz", async () => {
    const dir = tmpPki();
    try {
      const k = await selfSignedPair("other");
      writeFileSync(join(dir, "rp-verify.cert.pem"), k.certPem);
      const kms = fakeKms({ "alias/tamga-rp-verify": p256.utils.randomSecretKey() });
      await expect(
        resolveSigner("rp-verify", { pkiDir: dir, env: { TAMGA_SIGNING_BACKEND: "kms" }, kmsClient: kms.client }),
      ).rejects.toThrow(/signing key rp-verify \(kms\)/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("x509SigningKey", () => {
  it("sertifika, CRL ve sertifika isteği harici imzacıyla imzalanır ve bağımsız doğrulanır", async () => {
    const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const { sign } = await import("node:crypto");
    const ext = x509SigningKey({
      sign: async (d) => new Uint8Array(sign("sha256", d, { key: privateKey, dsaEncoding: "ieee-p1363" })),
    });
    const pub = await webcrypto.subtle.importKey("spki", publicKey.export({ type: "spki", format: "der" }), EC, true, [
      "verify",
    ]);
    const keys = { privateKey: ext.privateKey, publicKey: pub };
    const cert = await X509CertificateGenerator.createSelfSigned(
      {
        serialNumber: "03",
        name: "CN=ca",
        notBefore: new Date(Date.now() - 60_000),
        notAfter: new Date(Date.now() + 86_400_000),
        signingAlgorithm: ALG,
        keys,
      },
      ext.crypto,
    );
    expect(
      new NodeX509(Buffer.from(cert.rawData)).verify(
        createPublicKey(publicKey.export({ type: "spki", format: "pem" })),
      ),
    ).toBe(true);
    const crl = await X509CrlGenerator.create(
      {
        issuer: cert.subjectName,
        thisUpdate: new Date(),
        signingAlgorithm: ALG,
        signingKey: ext.privateKey,
        entries: [],
      },
      ext.crypto,
    );
    expect(await new X509Crl(crl.rawData).verify({ publicKey: cert }, webcrypto as unknown as Crypto)).toBe(true);
    const csr = await Pkcs10CertificateRequestGenerator.create(
      { name: "CN=kms", keys, signingAlgorithm: ALG },
      ext.crypto,
    );
    expect(await new Pkcs10CertificateRequest(csr.rawData).verify(webcrypto as unknown as Crypto)).toBe(true);
  });

  it("yalnız ECDSA P-256 / SHA-256", async () => {
    const ext = x509SigningKey({ sign: async () => new Uint8Array(64) });
    await expect(
      ext.crypto.subtle.sign({ name: "ECDSA", hash: "SHA-384" } as EcdsaParams, ext.privateKey, new Uint8Array(1)),
    ).rejects.toThrow(/only ECDSA/);
  });
});
