/**
 * Format katmanı — ISO/IEC 18013-5 mdoc (D-CRED-5, [[ADR-0013]]). OpenID4VP `vp_token` içindeki base64url DeviceResponse'u
 * SPEC-API-0001 A adımlarına eşleyerek doğrular; B–E (şema, güven, iptal, politika) SD-JWT ile ORTAK hatta çalışır.
 *  A1 çözme · A2 issuerAuth/x5chain · A3 yaprak → kök zinciri · A3b issuer_id (yaprak parmak izi) · A3d deviceKey
 *  A4 issuerAuth imzası · A5 digest bütünlüğü · A6 cihaz imzası (SessionTranscript; KB-JWT muadili) · A7 geçerlilik · A8 docType
 */
import { X509Certificate as NodeX509, webcrypto } from "node:crypto";
import { SubjectAlternativeNameExtension, X509Certificate, cryptoProvider } from "@peculiar/x509";
import { b64uToBytes, computeIssuerId, certFingerprintSha256Hex } from "@tamga-network/core";
import type { EpochSeconds } from "@tamga-network/core/time";
import {
  dcApiSessionTranscript,
  oid4vpSessionTranscript,
  parseCoseSign1,
  parseDeviceResponse,
  verifyDeviceAuth,
  verifyIssuerSigned,
  plainElementValue,
  decode,
  encode,
  type CborValue,
} from "@tamga-network/mdoc";
import type { IndeterminateReason, Step } from "./verify.js";

cryptoProvider.set(webcrypto as unknown as Crypto);
const toAB = (u8: Uint8Array): ArrayBuffer => new Uint8Array(u8).buffer as ArrayBuffer;

export interface FormatOk {
  ok: true;
  format: "dc+sd-jwt" | "mso_mdoc" | "mso_mdoc_zk";
  /** SD-JWT VC başlığındaki typ; eski `vc+sd-jwt` yalnız dış (Tamga kataloğunda olmayan) türlerde kabul (C13, B adımı) */
  sdJwtTyp?: "dc+sd-jwt" | "vc+sd-jwt";
  /** SD-JWT `_sd_alg` gövdede açıkça var mıydı; yoksa sha-256 varsayıldı — Tamga türünde zorunlu (C2), dış türde isteğe bağlı (B adımı) */
  sdAlgPresent?: boolean;
  issuerId: string;
  /** ADR-0093 UL1: belge imzacısı (yaprak) sertifikasının SHA-256 parmak izi (onaltılık) — kurum kimliği güven kaynağından bununla çözülür. */
  leafFingerprint: string;
  vct: string;
  /** SD-JWT `vct#integrity`; mdoc'ta yok → B4 atlanır (tip bütünlüğü docType + C2 şema yetkisiyle). */
  vctIntegrity: string | null;
  iat: number;
  /** ADR-0010 K5 kategori sinyali; mdoc'ta taşınmaz → C4 atlanır. */
  category?: string;
  claims: Record<string, unknown>;
  disclosedClaimNames: string[];
  status?: { status_list: { idx: number; uri: string } };
  /**
   * AB Attestation Revocation List (CIR 2024/2979 Ek II; MSO `status.identifier_list`) — yalnız mdoc'ta ve Status List yoksa
   * (VCR_12: doğrulayıcı iki mekanizmayı da destekler). `id` onaltılık.
   */
  identifierList?: { id: string; uri: string };
  /** ADR-0036: zincirin bağlandığı kök/çapa sertifikasının SHA-256 parmak izi (onaltılık); dış kurum çözümü bununla. */
  anchorFingerprint?: string | null;
  /**
   * mdoc belge imzacısı (x5chain yaprağı) sertifikasının SAN alan adları (dNSName ve URI adlarının alan adı; küçük harf). Dış
   * kurumun iptal sunucusu dış listede bildirilmemişse tanımlayıcı listesi adresi bunlarla sınırlanır (`externalStatusScope`).
   */
  leafDnsNames?: string[];
  aDone: Step[];
  aSkipped: Step[];
}
export interface FormatFail {
  ok: false;
  failedStep: Step;
  reason: string;
  /** Verilirse sonuç RED değil DOĞRULANAMADI (AP2): doğrulayıcı tarafı eksik/bozuk (ör. ZK devre dosyası, WASM). */
  indeterminate?: IndeterminateReason;
}
export type FormatResult = FormatOk | FormatFail;

/** Yaprak sertifikadan P-256 açık anahtar noktası (65 bayt). */
export function pointOf(leafDer: Uint8Array): Uint8Array {
  const jwk = new NodeX509(leafDer).publicKey.export({ format: "jwk" }) as { x?: string; y?: string; crv?: string };
  if (jwk.crv !== "P-256" || !jwk.x || !jwk.y) throw new Error("issuer key is not P-256");
  const out = new Uint8Array(65);
  out[0] = 0x04;
  out.set(b64uToBytes(jwk.x), 1);
  out.set(b64uToBytes(jwk.y), 33);
  return out;
}

/**
 * A3 — mdoc belge imzacısı (x5chain yaprağı) verilen çapalardan birine bağlı mı; bağlandığı çapanın parmak izi. mdoc ve ZK mdoc
 * aynı kuralı kullanır (güvenlik incelemesi 2026-12-02: iki kopya ayrışmıştı). Ara sertifika YOK (bilinçli): ISO/IEC 18013-5 Ek B
 * belge imzacısı sertifikasını doğrudan IACA'dan verir (yol uzunluğu 0); dış listelerde (ADR-0036) çapa IACA ya da doğrudan
 * imzacının kendisidir (ETSI LoTE hizmet sertifikası). Çapa okunamazsa / kütüphane hatası: DOĞRULANAMADI (belgenin kusuru değil, AP2).
 */
export async function chainToRoots(
  leafDer: Uint8Array,
  leaf: X509Certificate,
  rootCertsDer: Uint8Array[],
): Promise<{ ok: true; anchorFingerprint: string } | FormatFail> {
  try {
    const leafFp = certFingerprintSha256Hex(leafDer);
    for (const rootDer of rootCertsDer) {
      const rootFp = certFingerprintSha256Hex(rootDer);
      if (rootFp === leafFp) return { ok: true, anchorFingerprint: rootFp };
      const root = new X509Certificate(toAB(rootDer));
      if (leaf.issuer !== root.subject) continue;
      if (await leaf.verify({ publicKey: root.publicKey, signatureOnly: true }))
        return { ok: true, anchorFingerprint: rootFp };
    }
    return { ok: false, failedStep: "A3", reason: "x5chain leaf does not chain to any of the given roots" };
  } catch (e) {
    return {
      ok: false,
      failedStep: "A3",
      reason: `chain could not be checked (${e instanceof Error ? e.name : typeof e})`,
      indeterminate: "CHAIN_UNREACHABLE",
    };
  }
}

export async function verifyMdocFormat(
  presentation: string,
  opt: {
    clientId: string;
    nonce: string;
    responseUri: string;
    /** Tarayıcı Digital Credentials API'si: isteği yapan sayfanın kökeni → OpenID4VPDCAPIHandover (Ek B.2.6.2). */
    origin?: string;
    /** ISO/IEC 18013-7 Ek C: bu isteğin SessionTranscript baytları (verilirse OpenID4VP dökümü kurulmaz). */
    sessionTranscript?: Uint8Array;
    /** Yanıt şifreliyse şifreleme anahtarının RFC 7638 parmak izi (oturum özetine girer). */
    encJwkThumbprint?: Uint8Array;
    stateCode: string;
    now: EpochSeconds;
    /** Geçerlilik penceresinde saat farkı toleransı (sn; politika `max_clock_skew_sec`). */
    maxSkewSec?: number;
    rootCertsDer: Uint8Array[];
    expectedDocTypes: string[];
  },
): Promise<FormatResult> {
  const fail = (s: Step, r: string): FormatFail => ({ ok: false, failedStep: s, reason: r });
  // A1 — DeviceResponse çözme
  let dr: ReturnType<typeof parseDeviceResponse>;
  try {
    dr = parseDeviceResponse(b64uToBytes(presentation));
  } catch {
    return fail("A1", "DeviceResponse could not be decoded");
  }
  // A8 — docType politikada mı (erken: yanlış tipte imza doğrulamaya gerek yok)
  if (!opt.expectedDocTypes.includes(dr.docType)) return fail("A8", "docType not in policy");
  // A2 — issuerAuth + x5chain
  let leafDer: Uint8Array;
  try {
    const is = decode(dr.issuerSigned);
    const ia = is instanceof Map ? is.get("issuerAuth") : undefined;
    if (ia === undefined) return fail("A2", "issuerAuth missing");
    const x5 = parseCoseSign1(encode(ia as CborValue)).x5chain;
    if (!x5.length) return fail("A2", "x5chain missing (MD3)");
    leafDer = x5[0];
  } catch {
    return fail("A2", "issuerAuth unreadable");
  }
  // A3 — yaprak, verilen köklerden birine zincirlenmeli (SD-JWT A3 ile aynı kural; `chainToRoots`). SPEC-API-0001 §1.A A3 (mdoc notu).
  let leaf: X509Certificate;
  try {
    leaf = new X509Certificate(toAB(leafDer));
  } catch {
    return fail("A3", "leaf certificate unreadable");
  }
  let anchorFingerprint: string | null = null;
  if (opt.rootCertsDer.length) {
    const ch = await chainToRoots(leafDer, leaf, opt.rootCertsDer);
    if (!ch.ok) return ch;
    anchorFingerprint = ch.anchorFingerprint;
  }
  const issuerId = computeIssuerId(opt.stateCode, leafDer); // A3b
  // A4/A5/A7 — issuerAuth imzası + digest bütünlüğü + geçerlilik penceresi
  let pub: Uint8Array;
  try {
    pub = pointOf(leafDer);
  } catch {
    return fail("A4", "issuer key is not P-256");
  }
  const v = verifyIssuerSigned(dr.issuerSigned, {
    issuerPubRaw: pub,
    now: opt.now,
    expectedDocType: dr.docType,
    clockSkewSec: opt.maxSkewSec ?? 0, // politika `max_clock_skew_sec` (A7: az önce verilen belge, geride kalan saat)
  });
  if (!v.valid) {
    const r = v.reason ?? "invalid";
    // neden kendi sabit iletilerimizden biridir; iki noktadan sonraki ayrıntı (varsa kütüphane iletisi) nedene girmez (AP3)
    const shown = /^[^:]*/.exec(r)?.[0].trim() || "invalid";
    // imzalı ama okunamayan iptal girişi: D1 (status oku) RED — iptal denetimi atlanmaz (0.5.2)
    // D1-2: ileri tarihli imza anı A3 (SD-JWT `iat` ile aynı adım); `validFrom` < `signed` geçerlilik penceresi kusuru A7
    const step: Step = /^status entry malformed/.test(r)
      ? "D1"
      : /^validityInfo\.signed is in the future/.test(r)
        ? "A3"
        : /^validityInfo\.validFrom is before signed/.test(r)
          ? "A7"
          : /digest/.test(r)
            ? "A5"
            : /expired|not yet valid/.test(r)
              ? "A7"
              : /docType/.test(r)
                ? "A8"
                : /deviceKey/.test(r)
                  ? "A3"
                  : "A4";
    return fail(step, `mdoc: ${shown}`);
  }
  // Sertifika, belgenin imzalandığı anda (validityInfo.signed) geçerli olmalı — SD-JWT A3 ile aynı kural (D-BC-3)
  const signedMs = (v.signedEpoch ?? NaN) * 1000;
  if (!Number.isFinite(signedMs) || signedMs < leaf.notBefore.getTime() || signedMs > leaf.notAfter.getTime())
    return fail("A3", "signing certificate not valid at the time of signing");
  // A3d — deviceKey
  if (!v.deviceKeyRaw) return fail("A3", "deviceKey missing (MD2)");
  // A6 — cihaz imzası (holder binding): SessionTranscript = OpenID4VPHandover (client_id, nonce, şifreleme anahtarı parmak izi,
  // response_uri) — bu isteğe özgü; tekrar oynatılamaz (OpenID4VP 1.0 Ek B.2.6.1)
  const st = opt.sessionTranscript
    ? opt.sessionTranscript
    : opt.origin
      ? dcApiSessionTranscript(opt.origin, opt.nonce, opt.encJwkThumbprint ?? null)
      : oid4vpSessionTranscript(opt.clientId, opt.nonce, opt.responseUri, opt.encJwkThumbprint ?? null);
  if (!verifyDeviceAuth(dr.deviceSignature, st, dr.docType, v.deviceKeyRaw))
    return fail("A6", "device signature invalid (holder binding / SessionTranscript)");
  // açıklanan alanlar — tek namespace (Tamga profili); öğe adları mdoc tanımlayıcısıdır (AB PID kodlaması, ADR-0045: SD-JWT'deki
  // `birthdate` burada `birth_date`), `full-date`/`tdate` etiketleri dizgiye çevrilir
  // Gösterilemeyen öğe değeri (ör. metin olmayan harita anahtarı) belgenin kalıcı içerik kusurudur: RED (AP2 — DOĞRULANAMADI değil)
  const claims: Record<string, unknown> = {};
  try {
    for (const els of Object.values(v.claims ?? {}))
      for (const [k, val] of Object.entries(els)) claims[k] = plainElementValue(val);
  } catch {
    return fail("A5", "element value not representable");
  }
  return {
    ok: true,
    format: "mso_mdoc",
    issuerId,
    leafFingerprint: certFingerprintSha256Hex(leafDer),
    vct: dr.docType,
    vctIntegrity: null,
    anchorFingerprint,
    leafDnsNames: sanDnsNames(leaf),
    iat: v.signedEpoch!, // yukarıda sayı olduğu denetlendi
    claims,
    disclosedClaimNames: Object.keys(claims),
    ...(v.status ? { status: { status_list: { idx: v.status.idx, uri: v.status.uri } } } : {}),
    ...(!v.status && v.identifierList
      ? { identifierList: { id: Buffer.from(v.identifierList.id).toString("hex"), uri: v.identifierList.uri } }
      : {}),
    aDone: ["A1", "A2", "A3", "A3b", "A3d", "A4", "A5", "A6", "A7", "A8"],
    aSkipped: ["A3c"], // CRL/OCSP: dev PKI'da yok (SD-JWT ile aynı)
  };
}

/** Sertifikanın SAN'ındaki alan adları: dNSName ve URI adlarının alan adı (küçük harf, tekil); SAN yoksa ya da bozuksa boş. */
function sanDnsNames(cert: X509Certificate): string[] {
  const out = new Set<string>();
  try {
    const san = cert.getExtension(SubjectAlternativeNameExtension);
    for (const n of san?.names.items ?? []) {
      if (n.type === "dns") out.add(n.value.toLowerCase());
      else if (n.type === "url")
        try {
          const h = new URL(n.value).hostname;
          if (h) out.add(h.toLowerCase());
        } catch {
          /* bozuk URI: atlanır */
        }
    }
  } catch {
    /* SAN okunamadı: boş */
  }
  return [...out];
}
