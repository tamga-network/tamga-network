/**
 * Servislerin imza anahtarı seçimi (ADR-0106 K2/K4): her imza anahtarın kendisi yerine bir imzacıyla atılır.
 *
 * - `TAMGA_SIGNING_BACKEND=file` (varsayılan): PKI klasöründeki `<ad>.pkcs8.pem` (geliştirme, sandbox; bugünkü gerçek ağ).
 * - `TAMGA_SIGNING_BACKEND=kms`: anahtar AB bölgesindeki bulut anahtar hizmetinde, adı `alias/tamga-<ad>`; dosya anahtarı hiç
 *   okunmaz (KH4 — göç bitince gerçek ağın tek yolu). Bölge `TAMGA_KMS_REGION` (yoksa `eu-central-1`, Frankfurt). Erişim bilgisi
 *   bulut kütüphanesinin olağan yollarından gelir (ortam ya da sunucu ayarı); bu dosya hiçbir gizli değeri okumaz ya da yazmaz.
 *
 * Sertifikalar (açık bilgi) her iki yolda da PKI klasöründen okunur. Her imzacı açılışta sertifikasıyla karşılaştırılır
 * (`assertKeyMatchesCert`): yanlış anahtar adı, bölge ya da yetki ilk imzada değil servis açılırken görünür.
 *
 * Bulut kütüphanesi (`@aws-sdk/client-kms`) yalnız `kms` seçilince yüklenir; yayımlanan paketlere girmez (proje yönetimi
 * 2026-12-08, seçim c). Aynı istemcinin kardeşi platform deposundadır (seçim b) — değişiklik ikisine birden yapılır.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { webcrypto } from "node:crypto";
import {
  assertKeyMatchesCert,
  fileEs256Signer,
  kmsEs256Signer,
  pemToDer,
  type Es256Signer,
  type KmsSignClient,
} from "@tamga-network/core";

export type SigningBackend = "file" | "kms";

/** `TAMGA_SIGNING_BACKEND` — tanınmayan değer hata (sessizce dosyaya düşmez). */
export function signingBackend(env: NodeJS.ProcessEnv = process.env): SigningBackend {
  const v = (env.TAMGA_SIGNING_BACKEND ?? "file").trim();
  if (v === "file" || v === "kms") return v;
  throw new Error(`TAMGA_SIGNING_BACKEND must be "file" or "kms" (got "${v}")`);
}

/** Anahtar adı → bulut anahtar takma adı. Ad yalnız küçük harf, rakam ve tire. */
export function kmsAliasOf(name: string): string {
  if (!/^[a-z0-9][a-z0-9-]{0,62}$/.test(name)) throw new Error(`signing key name not allowed: ${name}`);
  return `alias/tamga-${name}`;
}

/** AWS KMS istemcisi (bulut kütüphanesi ilk çağrıda yüklenir). Özet ECDSA_SHA_256 + DIGEST ile imzalanır (yeniden özetlenmez). */
export async function awsKmsClient(region = "eu-central-1"): Promise<KmsSignClient> {
  const sdk = await import("@aws-sdk/client-kms");
  const client = new sdk.KMSClient({ region });
  return {
    async signDigest(keyId, digest) {
      if (digest.length !== 32) throw new Error("KMS sign: digest must be 32 bytes");
      const r = await client.send(
        new sdk.SignCommand({
          KeyId: keyId,
          Message: digest,
          MessageType: "DIGEST",
          SigningAlgorithm: "ECDSA_SHA_256",
        }),
      );
      if (!r.Signature) throw new Error(`KMS sign: no signature for ${keyId}`);
      return new Uint8Array(r.Signature);
    },
    async getPublicKey(keyId) {
      const r = await client.send(new sdk.GetPublicKeyCommand({ KeyId: keyId }));
      if (!r.PublicKey) throw new Error(`KMS: no public key for ${keyId}`);
      return new Uint8Array(r.PublicKey);
    },
  };
}

let sharedClient: Promise<KmsSignClient> | undefined;
function defaultKmsClient(env: NodeJS.ProcessEnv): Promise<KmsSignClient> {
  return (sharedClient ??= awsKmsClient(env.TAMGA_KMS_REGION?.trim() || "eu-central-1"));
}

export interface ResolvedSigner {
  signer: Es256Signer;
  /** imzacının sertifikası (DER) */
  certDer: Uint8Array;
  certPem: string;
  backend: SigningBackend;
}

/**
 * Adı verilen imza anahtarı (`tl-signer-1`, `rp-verify`, …): sertifika `<pkiDir>/<ad>.cert.pem`, anahtar seçilen yoldan. Açılış
 * denetimi geçmezse hata. `kms` yolunda PKI klasöründe hâlâ dosya anahtarı varsa uyarı verilir (eski dosyalar silinmeli — K3).
 */
export async function resolveSigner(
  name: string,
  opts: { pkiDir: string; env?: NodeJS.ProcessEnv; kmsClient?: KmsSignClient },
): Promise<ResolvedSigner> {
  const env = opts.env ?? process.env;
  const backend = signingBackend(env);
  const certPem = readFileSync(resolve(opts.pkiDir, `${name}.cert.pem`), "utf8");
  // dosyada zincir varsa yaprak ilk bloktur
  const certDer = pemToDer(
    certPem.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/)?.[0] ?? certPem,
  );
  const keyFile = resolve(opts.pkiDir, `${name}.pkcs8.pem`);
  let signer: Es256Signer;
  if (backend === "kms") {
    if (existsSync(keyFile))
      console.warn(
        `[!] signing: ${name} uses the cloud key service but a file key is still present — delete it (ADR-0106 K3)`,
      );
    signer = kmsEs256Signer(opts.kmsClient ?? (await defaultKmsClient(env)), kmsAliasOf(name));
  } else {
    signer = await fileEs256Signer(readFileSync(keyFile, "utf8"));
  }
  try {
    await assertKeyMatchesCert(signer, certDer);
  } catch (e) {
    throw new Error(`signing key ${name} (${backend}): ${(e as Error).message}`);
  }
  return { signer, certDer, certPem, backend };
}

/**
 * Anahtar dosyası var mı ya da bulut yolu mu seçili — isteğe bağlı imzacılar (ör. kayıt kurumu, erişim makamı) için: `file` yolunda
 * dosya yoksa bu anahtar bu yayıncıda yok demektir.
 */
export function signerAvailable(name: string, opts: { pkiDir: string; env?: NodeJS.ProcessEnv }): boolean {
  if (!existsSync(resolve(opts.pkiDir, `${name}.cert.pem`))) return false;
  return signingBackend(opts.env ?? process.env) === "kms" || existsSync(resolve(opts.pkiDir, `${name}.pkcs8.pem`));
}

/**
 * X.509 kütüphanesine (`@peculiar/x509`) imzacı: sahte bir özel anahtar nesnesi ve imzası bu imzacıya giden bir WebCrypto. Sertifika,
 * iptal listesi ve sertifika isteği bulut anahtarıyla bu yoldan imzalanır; öteki işlemler (özet, açık anahtar) olağan WebCrypto'dur.
 */
export function x509SigningKey(signer: Es256Signer): { crypto: Crypto; privateKey: CryptoKey } {
  const privateKey = Object.freeze({
    type: "private",
    algorithm: { name: "ECDSA", namedCurve: "P-256" },
    extractable: false,
    usages: ["sign"],
  }) as unknown as CryptoKey;
  const real = webcrypto.subtle as unknown as SubtleCrypto;
  const subtle = new Proxy(real, {
    get(target, prop) {
      if (prop === "sign")
        return async (alg: AlgorithmIdentifier | EcdsaParams, key: CryptoKey, data: BufferSource) => {
          if (key !== privateKey) return target.sign(alg, key, data);
          const a = alg as EcdsaParams;
          const hash = typeof a.hash === "string" ? a.hash : (a.hash as { name?: string })?.name;
          if (a.name !== "ECDSA" || hash !== "SHA-256") throw new Error("external signer: only ECDSA P-256 / SHA-256");
          const bytes =
            data instanceof ArrayBuffer
              ? new Uint8Array(data)
              : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
          return (await signer.sign(bytes.slice())).slice().buffer;
        };
      const v = Reflect.get(target, prop) as unknown;
      return typeof v === "function" ? (v as (...a: unknown[]) => unknown).bind(target) : v;
    },
  });
  const crypto = {
    subtle,
    getRandomValues: <T extends ArrayBufferView | null>(a: T) => webcrypto.getRandomValues(a as never) as T,
  } as unknown as Crypto;
  return { crypto, privateKey };
}
