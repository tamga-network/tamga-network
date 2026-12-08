/**
 * Harici imzacılı mdoc yolları (ADR-0106 K4): belge (issuerAuth), Ek C isteği ve yakın alan isteğinin okuyucu imzası bulut
 * anahtar hizmeti biçiminde bir imzacıyla (yalnız özet alır, DER döndürür, s'yi düşürmez) atılır; her imza mevcut doğrulayıcılarla
 * özgün yapı üzerinden denetlenir — çift özetleme ya da biçim hatası hemen düşer.
 */
import { describe, it, expect } from "vitest";
import { p256 } from "@noble/curves/nist.js";
import { kmsEs256Signer, type KmsSignClient } from "@tamga-network/core";
import {
  buildProximityRequestAsync,
  createAnnexCRequestAsync,
  createEngagement,
  holderReceiveEstablishment,
  issueMdocAsync,
  parseAnnexCRequest,
  verifyIssuerSigned,
  verifyReaderAuth,
  type ItemsRequest,
} from "./index.js";

const DOCTYPE = "urn:tamga:id:IdentityAttestation:1";
const NS = "tamga.id.1";

function cloudKey() {
  const sk = p256.utils.randomSecretKey();
  const client: KmsSignClient = {
    async signDigest(_keyId, digest) {
      if (digest.length !== 32) throw new Error("digest must be 32 bytes");
      return p256.sign(digest, sk, { prehash: false, lowS: false, format: "der" });
    },
    async getPublicKey() {
      return new Uint8Array(0);
    },
  };
  return { signer: kmsEs256Signer(client, "alias/tamga-test"), pub: p256.getPublicKey(sk, false) };
}

describe("harici imzacılı mdoc", () => {
  it("issueMdocAsync: belge mevcut doğrulayıcıdan geçer", async () => {
    const issuer = cloudKey();
    const now = Math.floor(Date.now() / 1000);
    for (let i = 0; i < 5; i++) {
      const issued = await issueMdocAsync({
        docType: DOCTYPE,
        namespaces: { [NS]: { given_name: "Örnek", age_over_18: true } },
        deviceKeyRaw: p256.getPublicKey(p256.utils.randomSecretKey(), false),
        issuerSigner: issuer.signer,
        x5chain: [new Uint8Array([0x30, 1, 2, 3])],
        signed: now,
        validFrom: now,
        validUntil: now + 86400,
        randomBytes: (n) => p256.utils.randomSecretKey().slice(0, n),
      });
      const res = verifyIssuerSigned(issued.issuerSigned, { issuerPubRaw: issuer.pub, expectedDocType: DOCTYPE });
      expect(res.valid).toBe(true);
      expect(res.claims?.[NS].given_name).toBe("Örnek");
    }
  });

  it("createAnnexCRequestAsync: her öğenin okuyucu imzası Ek C dökümüyle doğrulanır", async () => {
    const reader = cloudKey();
    const cert = new Uint8Array([0x30, 7]);
    const items: ItemsRequest[] = [
      { docType: DOCTYPE, nameSpaces: { [NS]: { age_over_18: false } } },
      { docType: "urn:eudi:pid:1", nameSpaces: { "eu.europa.ec.eudi.pid.1": { family_name: false } } },
    ];
    const origin = "https://verify.tamga.network";
    const r = await createAnnexCRequestAsync({ items, origin, readerAuth: { signer: reader.signer, x5chain: [cert] } });
    const w = parseAnnexCRequest(r.data, origin);
    expect(w.items).toHaveLength(2);
    for (const it of w.items)
      expect(
        verifyReaderAuth(it.readerAuth!, w.sessionTranscript, it.itemsRequestBytes, () => reader.pub),
      ).not.toBeNull();
    // imzasız istek de kurulur
    const plain = await createAnnexCRequestAsync({ items, origin });
    expect(parseAnnexCRequest(plain.data, origin).items[0].readerAuth).toBeUndefined();
  });

  it("buildProximityRequestAsync: okuyucu imzası bu oturumun dökümüyle doğrulanır", async () => {
    const reader = cloudKey();
    const cert = new Uint8Array([0x30, 9]);
    const eng = createEngagement();
    const { establishment, session } = await buildProximityRequestAsync(
      eng.qr,
      [{ docType: DOCTYPE, nameSpaces: { [NS]: { age_over_18: false } } }],
      { readerAuth: { signer: reader.signer, x5chain: [cert] } },
    );
    const hs = holderReceiveEstablishment(eng, establishment);
    expect(session.transcript).toEqual(hs.transcript);
    const it0 = hs.request[0];
    expect(
      verifyReaderAuth(it0.readerAuth!, hs.transcript, it0.itemsRequestBytes, () => reader.pub)?.chainDer[0],
    ).toEqual(cert);
  });
});
