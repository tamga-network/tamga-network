/** `kms-csr` (ADR-0106 K3): bulut anahtarının açık anahtarı ve imzasıyla sertifika isteği; yanlış anahtar istek üretmez. */
import { describe, it, expect } from "vitest";
import { webcrypto } from "node:crypto";
import { p256 } from "@noble/curves/nist.js";
import { Pkcs10CertificateRequest } from "@peculiar/x509";
import type { KmsSignClient } from "@tamga-network/core";
import { kmsCsr } from "../src/kms-csr.js";

async function spkiOf(sk: Uint8Array): Promise<Uint8Array> {
  const k = await webcrypto.subtle.importKey(
    "raw",
    p256.getPublicKey(sk, false),
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["verify"],
  );
  return new Uint8Array(await webcrypto.subtle.exportKey("spki", k));
}
function client(signSk: Uint8Array, pubSk = signSk): KmsSignClient & { ids: string[] } {
  const ids: string[] = [];
  return {
    ids,
    async signDigest(keyId, digest) {
      ids.push(keyId);
      if (digest.length !== 32) throw new Error("digest must be 32 bytes");
      return p256.sign(digest, signSk, { prehash: false, lowS: false, format: "der" });
    },
    async getPublicKey(keyId) {
      ids.push(keyId);
      return spkiOf(pubSk);
    },
  };
}

describe("kms-csr", () => {
  it("istek bulut anahtarının açık anahtarını taşır ve kendi imzasıyla doğrulanır", async () => {
    const sk = p256.utils.randomSecretKey();
    const c = client(sk);
    const pem = await kmsCsr({ name: "tl-signer-2", subject: "CN=Tamga List Signer 2,C=TR", client: c });
    const csr = new Pkcs10CertificateRequest(pem);
    expect(await csr.verify(webcrypto as unknown as Crypto)).toBe(true);
    expect(csr.subject).toBe("CN=Tamga List Signer 2, C=TR");
    expect(Buffer.from(csr.publicKey.rawData).equals(Buffer.from(await spkiOf(sk)))).toBe(true);
    expect(new Set(c.ids)).toEqual(new Set(["alias/tamga-tl-signer-2"]));
  });
  it("açık anahtar imzayla tutmazsa hata", async () => {
    const c = client(p256.utils.randomSecretKey(), p256.utils.randomSecretKey());
    await expect(kmsCsr({ name: "tl-signer-2", subject: "CN=x", client: c })).rejects.toThrow(/does not match/);
  });
  it("izin verilmeyen anahtar adı", async () => {
    await expect(
      kmsCsr({ name: "../x", subject: "CN=x", client: client(p256.utils.randomSecretKey()) }),
    ).rejects.toThrow();
  });
});
