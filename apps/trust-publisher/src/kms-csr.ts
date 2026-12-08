/**
 * `kms-csr` (ADR-0106 K3): bulut anahtar hizmetinde üretilmiş bir anahtar için sertifika isteği (PKCS#10). Açık anahtar hizmetten
 * okunur, istek aynı anahtarla imzalanır (anahtara sahip olunduğunun kanıtı); kök makam istek dosyasını törende imzalar. Özel
 * anahtar hiçbir aşamada görülmez. Çıktı yalnız açık bilgidir (konu adı + açık anahtar).
 */
import { webcrypto } from "node:crypto";
import { Pkcs10CertificateRequest, Pkcs10CertificateRequestGenerator } from "@peculiar/x509";
import { kmsEs256Signer, type KmsSignClient } from "@tamga-network/core";
import { kmsAliasOf, x509SigningKey } from "../../_shared/signing.js";

export async function kmsCsr(p: { name: string; subject: string; client: KmsSignClient }): Promise<string> {
  const alias = kmsAliasOf(p.name);
  const spki = await p.client.getPublicKey(alias);
  const publicKey = await webcrypto.subtle.importKey("spki", spki, { name: "ECDSA", namedCurve: "P-256" }, true, [
    "verify",
  ]);
  const ext = x509SigningKey(kmsEs256Signer(p.client, alias));
  const csr = await Pkcs10CertificateRequestGenerator.create(
    {
      name: p.subject,
      keys: { privateKey: ext.privateKey, publicKey },
      signingAlgorithm: { name: "ECDSA", hash: "SHA-256" },
    },
    ext.crypto,
  );
  // hizmetin döndürdüğü açık anahtarla imza tutmuyorsa (yanlış anahtar türü, yanlış takma ad) dosya yazılmaz
  if (!(await new Pkcs10CertificateRequest(csr.rawData).verify(webcrypto as unknown as Crypto)))
    throw new Error(`kms-csr: signature of ${alias} does not match its public key`);
  return csr.toString("pem") + "\n";
}
