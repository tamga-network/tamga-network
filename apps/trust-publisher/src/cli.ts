/**
 * trust-publisher CLI — provisional TLSO
 *   build      registry/*.source.json + ops/pki + packages/schemas/dist → dist/{lotl,tl-tr}.{json,jws}, keys/, CHANGELOG.md, archive/
 *   anchor     --kind status_list --list-id --issuer-id --list-uri --content-hash --list-version [--published-at]
 *              [--token <belirteç dosyası>]  (bit sayısı ve boyut belirteçten satıra yazılır; özet ve adres belirteçle aynı olmalı)
 *   heartbeat  boş çapa satırı (saatlik kadans, S5 mantığı)
 *   verify     dist/ setini yükleyici ile doğrular ve özet basar; --full: arşivlerle seq 0'dan tam zincir (TL10 replay)
 *   archive    çapa günlüğünü kontrol noktasıyla arşivler (TL12; otomatik eşik TAMGA_ANCHORS_MAX_LINES=500)
 *   status <slug> <ACTIVE|SUSPENDED|REVOKED|RETIRED> [--reason r] [--invalidates-from <iso>|valid_from]
 *                                                 issuer statüsünü değiştirir (status_history'ye ekler; kayıt silinmez — TL2), listeyi
 *                                                 yeniden imzalar (≤24 s kuralı; CHANGELOG). REVOKED + --invalidates-from: ele geçirilme
 *                                                 (sert iptal) — ADR-0099 VT1: kaydın BÜTÜN belgeleri verilme anına bakılmadan düşer;
 *                                                 tarih yalnız kayıt bilgisidir, meşru belgeler yeni kayıtla yeniden verilir
 *   rp-status <dns_name> <STATUS> [--reason r]    doğrulayıcı statüsü (aynı kural)
 *   rp-status <dns_name> REVOKED --reassigned-to <CC> --approval <onay>
 *                                                 (ADR-0075) ülkeler arası devir: bu listedeki kayıt REVOKED, gerekçede devir kaydı;
 *                                                 kullanımlar ve kapı grupları kapanır (yeni ülke kaydı kendi listesine ekler)
 *   end-use <dns_name> <scope_id|group_id>        doğrulayıcının bir kullanımını ya da kapı grubunu sona erdirir (valid_until = şimdi)
 *   register issuer|rp <başvuru.json> [--check]   kurum / doğrulayıcı ekler (ADR-0024 kayıt verisi denetlenir), listeyi imzalar
 *   register rp <başvuru.json> --approval <onay>  (ADR-0075) iptal edilmiş doğrulayıcının aynı alan adıyla yeniden kaydı — yalnız
 *                                                 proje yönetimi onay kaydıyla; yeni dönem aynı kayda eklenir (geçmiş korunur)
 *   scope <dns_name> <kullanım.json> [--check]    kayıtlı doğrulayıcıya yeni kullanım (kapsam) ekler (ADR-0034: alan adıyla)
 *   authorize <slug> <vct> [--revoke]             kuruma şema yetkisi verir / kaldırır (kayıt silinmez, bitiş tarihi konur)
 *   list                                          kurumlar ve doğrulayıcılar; eksik kayıt verisi
 *   sandbox-institution add                       (yalnız sandbox; ADR-0041) stdin'den test kurumu isteği (JSON): ara makamla yaprak
 *                                                 sertifikalar, TAMGA_SANDBOX_SELF_DIR'e kayıt, liste imzalanır · sandbox-institution list
 *   wallet-provider list|show|activate|suspend|revoke  cüzdan sağlayıcı kaydı (ADR-0042), gerçek + sandbox kayıt defteri; liste
 *                                                 imzalanmaz (dağıtımda) — ayrıntı walletProviderCommand
 *   wrprc-status                                  (ADR-0068) kayıt sertifikalarının durum listesi girdileri
 *   wrprc-status --reset --reason r                (ADR-0068) kayıp durum dosyasını yayımlanmış listeden ve sertifikalardan kurar
 *   wrprc-revoke <wrprc/…jwt> --reason kod [--note n] (ADR-0068) kayıt sertifikasını elle iptal eder (kod: compromised |
 *                                                 superseded | ceased | policy_violation | other); içerik değişene kadar yeniden
 *                                                 verilmez; durum listesi yeniden imzalanır
 *   crl-status                                    (ADR-0087) erişim sertifikası iptal listeleri: makam, CRL numarası, iptaller
 *   crl-revoke <access_cert> --reason kod         (ADR-0087) erişim sertifikasını elle iptal eder (kod: key_compromise |
 *                                                 affiliation_changed | superseded | cessation_of_operation | privilege_withdrawn;
 *                                                 certificateHold yok); CRL yeniden imzalanır
 *   history-reset --reason r                      (yalnız sandbox; ADR-0038 K5) yayın geçmişini temizler: arşivde her listenin yalnız
 *                                                 son sürümü, CHANGELOG yeniden başlar, iptal edilmiş kayıt sertifikalarının yolu
 *                                                 adsızlaşır (bitler aynı); güncel listeler ve çapa günlüğü değişmez — history-reset.ts
 *   chain-submit [--dry-run] · chain-check <jws>  zincir projeksiyonu (ADR-0051): liste sürümü + çapa günlüğü başı ÖZETLERİ
 *                                                 zincire; bayrak TAMGA_CHAIN_ENABLED=0 iken yazma yok — src/chain/
 *   chain-replay [--dry-run] [--archive <dist>]   (ADR-0073 K1) liste arşivinin kontratlara yeniden oynatılması: plan +
 *                                                 replayPlanHash, kaldığı yerden yazım, eşdeğerlik testi — src/chain/replay-cli.ts
 *   chain-sync [--dry-run] [--max-writes <n>]     (ADR-0085) sürekli projeksiyon: son yansıtılan liste ile şimdiki liste farkı
 *                                                 zincire; build / heartbeat / anchor sonrası kanca yalnız TAMGA_CHAIN_ENABLED=1
 *                                                 iken çalışır, hatası yayını durdurmaz — src/chain/sync-cli.ts
 *   chain-permissions render|check                (ADR-0052 K3) Besu yerel izin listesi zincir durumundan (belirleyici
 *                                                 permissions_config.toml + sha256) ve düğümle fark — src/chain/permissions-cli.ts
 *   chain-gov <alt komut> …                       yönetişim komut aracı (SPEC-BC-0001 §1, ADR-0086): öneri, oy, geri çekme,
 *                                                 yürütme, yükseltme kuyruğu, yeniden oy, düğüm/delege anahtarı; yalnız yerel ve
 *                                                 test zincirine yazar — src/chain/governance-cli.ts
 *   chain-health [--monitor]                      zincir sağlığı (JSON tamga-chain-health/1; --monitor: "[!] chain: …" satırları);
 *                                                 bayrak kapalıyken "disabled" — src/chain/health.ts
 * Kurallar: version monoton, previous_version_hash = önceki .jws'in sha256'sı; dist/ değişmez arşivi.
 */
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  appendFileSync,
  readdirSync,
  rmSync,
  renameSync,
} from "node:fs";
import { resolve, dirname } from "node:path";
import { createHash, X509Certificate } from "node:crypto";
import { signWrprcCwt } from "@tamga-network/mdoc";
import {
  awsKmsClient,
  resolveSigner,
  signerAvailable,
  signingBackend,
  type ResolvedSigner,
} from "../../_shared/signing.js";
import { kmsCsr } from "./kms-csr.js";
import { X509Certificate as PecX509 } from "@peculiar/x509";
import { fileURLToPath } from "node:url";
import {
  es256Signer,
  signJson,
  pemToDer,
  sha256Tag,
  utf8,
  computeCaId,
  computeIssuerId,
  computeRpId,
  x509HashClientId,
  computeSchemaId,
  certFingerprintSha256Hex,
  loadTrustSet,
  verifyJws,
  parseLote,
  readTrustedListXml,
  ExternalListPointer,
  Anchor as AnchorSchema,
  type Anchor,
} from "@tamga-network/trust";

import { buildLote, contactFromRegistration, jadesHeader, type LoteContact, type LoteInput } from "./lote.js";
import { buildPidLote, pidLoteHeader, pidSourceProblems, type PidProvidersSource } from "./pid-lote.js";
import {
  buildTrustedListXml,
  sanitizeTrustedListInput,
  signTrustedListXml,
  hasTslSigningEku,
  tl119612Enabled,
  tlSignerProblems,
  trustedListFromTamga,
  xmlSignerSlotProblems,
} from "./tl119612.js";
import { chainCommand } from "./chain/cli.js";
import { chainAfterPublish } from "./chain/sync-cli.js";
import { participantRecords, removalChangelogLine, removedRecords } from "./removals.js";
import { statusAnchorParams } from "./chain/projection.js";
import { listViewBody, registrationStatusBody, viewLinesEnabled, viewSnapshotOf } from "./view-anchors.js";
import { checkRegistrations, issuerEntitlements } from "./registration.js";
import { withDirLockAt } from "./dir-lock.js";
import {
  listOperatorProblems,
  lotlSourceFieldProblems,
  missingOperatorConfigProblems,
  accessCertNameProblem,
  relyingPartyNameProblems,
  intermediaryUseProblems,
  registrarRoleProblems,
  resolveSigningKeyRefs,
  tlSourceFieldProblems,
  registrationValueProblems,
} from "./source-checks.js";
import { checkTerminalGroups, groupWithdrawalWarnings } from "./terminal-groups.js";
import { checkProvisionalOperator, isOwn, type ProvisionalOperator } from "./provisional-operator.js";
import { buildWrprcPayloads, wrprcHeader } from "./wrprc.js";
import {
  assignWrprcStatus,
  emptyState,
  migrateWrprcState,
  pruneRetiredLists,
  recoverWrprcState,
  redactRetiredWrprcPaths,
  revocationNoteProblems,
  revokeWrprc,
  signWrprcStatusList,
  statusListFile,
  withPolicyAndStatus,
  wrprcConfigProblems,
  WRPRC_REVOCATION_REASONS,
  type WrprcPolicyConfig,
  type WrprcStatusState,
} from "./wrprc-status.js";
import { HISTORY_RESET_MARK, changelogIsReset, planArchivePrune } from "./history-reset.js";
import {
  ACCESS_CRL_REASONS,
  accessCertFacts,
  accessCrlConfigProblems,
  crlFileOf,
  crlProblems,
  emptyAccessCrlState,
  issuingCaOf,
  planAccessRevocations,
  recoverIssuerState,
  revokeAccessCert,
  signAccessCrl,
  type AccessCrlConfig,
  type AccessCrlState,
  type RpAccessCertView,
} from "./access-crl.js";
import { MIN_CAPACITY, StatusBitstring } from "@tamga-network/sd-jwt";
import {
  MAX_TEST_INSTITUTIONS,
  TEST_CA,
  issueLeaf,
  issuedByTestCa,
  nameProblems,
  reservedNamesOf,
  sb1Problem,
  sharedWalletProviderFps,
  subjects,
  testInstitutionSource,
  validateRequest,
  type TestInstitutionRequest,
} from "./sandbox-institutions.js";
import {
  RegistryError,
  addIssuer,
  addRelyingParty,
  addScope,
  setAuthorization,
  setIssuerStatus,
  reassignRelyingPartyOut,
  setRpStatus,
  endRpUse,
  summarize,
  type RegistryEnv,
} from "./registry-ops.js";
import {
  activateWalletProvider,
  certSummary,
  inspectWalletProviderCert,
  providerOrgIdProblems,
  lineDiff,
  setWalletProviderStatus,
  summarizeWalletProviders,
  walletProviderCertName,
  type WpEnvironment,
} from "./wallet-provider-ops.js";
const here = dirname(fileURLToPath(import.meta.url));
const app = resolve(here, "..");
// Kaynak kayıt ve çıktı klasörü ortamla değiştirilebilir (testler geçici klasörde çalışır; varsayılan davranış aynı)
const REG = resolve(process.env.TAMGA_TP_REGISTRY ?? resolve(app, "registry"));
const DIST = resolve(process.env.TAMGA_TP_DIST ?? resolve(app, "dist"));
const ARCHIVE = resolve(DIST, "archive");
const PKI = resolve(process.env.TAMGA_TP_PKI ?? resolve(app, "..", "..", "ops", "pki"));
/** ADR-0038: kayıt defterinin ortamı (lotl.source.json `environment`; yoksa gerçek ağ). */
const ENVIRONMENT: "production" | "sandbox" = existsSync(resolve(REG, "lotl.source.json"))
  ? (JSON.parse(readFileSync(resolve(REG, "lotl.source.json"), "utf8")).environment ?? "production")
  : "production";
const SCHEMAS_INDEX = resolve(app, "..", "..", "packages", "schemas", "dist", "index.json");
/** ADR-0041: sandbox test kurumlarının klasörü (anahtarlar `pki/`, kayıtlar `issuers.json`); yalnız sandbox kayıt defteriyle okunur. */
const SELF_DIR = process.env.TAMGA_SANDBOX_SELF_DIR ? resolve(process.env.TAMGA_SANDBOX_SELF_DIR) : null;
const SELF_FILE = () => (SELF_DIR ? resolve(SELF_DIR, "issuers.json") : null);
function selfIssuers(): Array<Record<string, unknown>> {
  const f = SELF_FILE();
  if (ENVIRONMENT !== "sandbox" || !f || !existsSync(f)) return [];
  return (readJson(f).issuers ?? []) as Array<Record<string, unknown>>;
}

const readJson = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const iso = (d: Date) => d.toISOString();
const plusDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400_000);
/**
 * ADR-0042 uygulama notu (2026-10-07): ayrı cüzdan sandbox'ı yoktur — bir cüzdan sağlayıcı gerçek ve sandbox listesinde AYNI
 * kayıtla (aynı provider_id, aynı WUA sertifikası) yer alabilir. Bu yüzden sandbox listesinde gerçek sertifikaya (SB1 istisnası)
 * yalnız, gerçek kayıt defterinde de aynı provider_id ile kayıtlı bir cüzdan sağlayıcının, gerçek ağın yayınlanmış listesinde
 * de bulunan WUA sertifikası (parmak izi eşleşmesi) için izin verilir; gerçek ağda anahtarı yoksa izin yok.
 */
/** Gerçek ağın ve sandbox'ın kayıt defteri (cüzdan sağlayıcı komutu iki listeyi birlikte yazar; testler geçici klasör verir). */
const PROD_REG = resolve(process.env.TAMGA_TP_PROD_REGISTRY ?? resolve(app, "registry"));
const SANDBOX_REG = resolve(process.env.TAMGA_TP_SANDBOX_REGISTRY ?? resolve(app, "registry-sandbox"));
const SHARED_WALLET_PROVIDERS = (() => {
  const reg = resolve(PROD_REG, "lotl.source.json");
  const pub = resolve(process.env.TAMGA_TP_PROD_DIST ?? resolve(app, "dist"), "lotl.json");
  return sharedWalletProviderFps(
    existsSync(reg) ? JSON.parse(readFileSync(reg, "utf8")) : undefined,
    existsSync(pub) ? JSON.parse(readFileSync(pub, "utf8")) : undefined,
  );
})();
function cert(name: string, opts: { sharedWalletProvider?: string } = {}) {
  // ADR-0041: `self:<ad>` = sandbox test kurumu sertifikası (TAMGA_SANDBOX_SELF_DIR/pki); yalnız test kurumları ara makamınca
  // imzalanmışsa (TI1) ve yalnız sandbox kayıt defteriyle
  const self = name.startsWith("self:");
  if (self && (ENVIRONMENT !== "sandbox" || !SELF_DIR))
    throw new Error(`TI1: ${name} yalnız sandbox'ta (TAMGA_SANDBOX_SELF_DIR)`);
  const pem = readFileSync(
    self ? resolve(SELF_DIR!, "pki", `${name.slice(5)}.cert.pem`) : resolve(PKI, `${name}.cert.pem`),
    "utf8",
  );
  if (self && !issuedByTestCa(pem, readFileSync(resolve(PKI, `${TEST_CA}.cert.pem`), "utf8")))
    throw new Error(`TI1: ${name} test kurumları ara makamınca imzalanmamış`);
  const der = pemToDer(pem);
  // ADR-0038 SB1: test sertifikası gerçek listeye, gerçek sertifika sandbox listesine girmez (ADR-0042 istisnası: sb1Problem)
  const fp = certFingerprintSha256Hex(der);
  const problem = sb1Problem({
    name,
    isTest: /\(TEST\)/.test(new X509Certificate(der).subject),
    environment: ENVIRONMENT,
    fingerprint: fp,
    sharedWalletProvider: opts.sharedWalletProvider,
    shared: SHARED_WALLET_PROVIDERS,
  });
  if (problem) throw new Error(problem);
  return { pem, der, fp };
}
function keyEntry(name: string, opts: { sharedWalletProvider?: string } = {}) {
  const c = cert(name, opts);
  return { fingerprint_sha256: c.fp, cert_ref: name, status: "ACTIVE" };
}
/**
 * Adı verilen imza anahtarı (ADR-0106 K4): dosya ya da bulut anahtar hizmeti (`TAMGA_SIGNING_BACKEND`); açılışta sertifikayla
 * karşılaştırılır. Aynı süreçte her ad bir kez çözülür.
 */
const resolvedSigners = new Map<string, Promise<ResolvedSigner>>();
function resolvedSigner(name: string): Promise<ResolvedSigner> {
  let r = resolvedSigners.get(name);
  if (!r) {
    r = resolveSigner(name, { pkiDir: PKI });
    resolvedSigners.set(name, r);
    r.catch(() => resolvedSigners.delete(name));
  }
  return r;
}
async function signer(name = "tl-signer-1") {
  const r = await resolvedSigner(name);
  return es256Signer(r.signer, r.certDer);
}
/**
 * Önceki yayımlanmış liste — İMZALI `.jws`'den, imzası doğrulanarak (SPEC-TRUST-0001 §1.4: `.json` yalnız insan içindir). Sıradaki
 * sürüm numarası, önceki sürüm özeti, şemaların kalıcı `registered_at` / `status_history`'si (TL9) ve "kayıt silinmez" karşılaştırması
 * (TL2) buradan okunur; yanındaki imzasız `.json` kopyaya güvenilmez (0.8.3 — önce oradan okunuyordu: kopyayı değiştiren, imzalı
 * dosyaya dokunmadan sıradaki listenin sürümünü ve kayıt zamanlarını değiştirebiliyordu). İmzacı kaynağın bugün andığı liste
 * imzacılarından biri olmalıdır (`signerRefs`); değilse yayın durur. Dosya yoksa ilk yayın: sürüm 0, özet yok.
 */
async function prevPublished(
  file: string,
  signerRefs: string[],
): Promise<{ version: number; hash: string | null; list: Record<string, unknown> | null }> {
  const path = resolve(DIST, `${file}.jws`);
  if (!existsSync(path)) return { version: 0, hash: null, list: null };
  const jws = readFileSync(path, "utf8");
  let list: Record<string, unknown>;
  try {
    list = (await verifyJws<Record<string, unknown>>(jws.trim(), new Set(signerRefs.map((n) => cert(n).fp)))).payload;
  } catch (e) {
    throw new Error(
      `${file}.jws: önceki yayımlanmış listenin imzası kaynaktaki liste imzacılarıyla (${signerRefs.join(", ") || "yok"}) ` +
        `doğrulanamadı — ${(e as Error).message}. Sürüm ve kayıt zamanları imzasız kopyadan okunmaz; yayın DURDU. ` +
        `Gerçek ağda yayın klasörünü ASLA kaldırmayın (sürüm 1'e döner; özet zinciri ve "kayıt silinmez" karşılaştırması kopar): ` +
        `liste imzacısı değiştiyse eski imzacıyı bir yayın boyunca kaynaktaki imzacı listesinde (signing_certs / ` +
        `anchor_signing_certs) tutun, sonraki yayında çıkarın. Yalnız yerel geliştirmede, geliştirme anahtarları yeniden ` +
        `üretildiyse eski yayın klasörü kaldırılabilir: ${DIST}`,
    );
  }
  if (!Number.isInteger(list.version) || (list.version as number) < 1)
    throw new Error(`${file}.jws: önceki yayımlanmış listede geçerli sürüm numarası yok — yayın DURDU`);
  return { version: list.version as number, hash: sha256Tag(utf8(jws)), list };
}
/** Atomik yazım: geçici dosya + yeniden adlandırma — servisler ve nginx yarım yazılmış liste okumasın. */
function writeAtomic(path: string, data: string) {
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, data);
  renameSync(tmp, path);
}
/** Durum dosyasının zaman damgalı arşiv kopyası: `archive/<ad>.<YYYYMMDDTHHMMSSZ>.json` (ne zaman yazılacağına çağıran karar verir). */
function archiveStateCopy(name: string, json: string, now: Date) {
  const stamp = now
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d+Z$/, "Z");
  mkdirSync(ARCHIVE, { recursive: true });
  writeAtomic(resolve(ARCHIVE, `${name}.${stamp}.json`), json);
}
/** Bu süreçte imzalı bir liste yayın klasörüne yazıldı mı (kayıt komutu geri alma kararını buna göre verir). */
let listPublished = false;
function writeVersioned(file: string, obj: Record<string, unknown>, jws: string) {
  listPublished = true;
  mkdirSync(ARCHIVE, { recursive: true });
  const json = JSON.stringify(obj, null, 2) + "\n";
  // önce imzalı .jws (doğrulayıcılar onu okur), sonra okunabilir .json kopyası
  writeAtomic(resolve(DIST, `${file}.jws`), jws);
  writeAtomic(resolve(DIST, `${file}.json`), json);
  writeFileSync(resolve(ARCHIVE, `${file}.v${String(obj.version).padStart(4, "0")}.jws`), jws);
}
function changelog(line: string) {
  const f = resolve(DIST, "CHANGELOG.md");
  const head = "# trust.tamga.network — Changelog (public)\n";
  if (!existsSync(f)) writeFileSync(f, `${head}\n`);
  else {
    // eski Türkçe başlık tek seferlik İngilizceye çevrilir; satırların kendisi (geçmiş) olduğu gibi kalır
    const cur = readFileSync(f, "utf8");
    if (cur.startsWith("# trust.tamga.network — Değişiklik")) writeFileSync(f, head + cur.slice(cur.indexOf("\n") + 1));
  }
  appendFileSync(f, `- ${iso(new Date())} — ${line}\n`);
}

/** LoTE'ler: cüzdan sağlayıcıları, erişim sertifikası sağlayıcıları, belge verenler. Tamga listeleriyle aynı imzacı. */
async function writeLotes(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  lotlSrc: any,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tlSrc: any,
  cc: string,
  lotlVersion: number,
  tlVersion: number,
  now: Date,
  signerCertDer: Uint8Array,
) {
  const operatorName: string = lotlSrc.operator.name;
  const opContact: LoteContact = lotlSrc.operator.lote_contact;
  const next = plusDays(now, Math.min(180, lotlSrc.next_update_days)); // Ek E: en çok 6 ay
  const defContact = (url: string): LoteContact => ({
    postal: { StreetAddress: "(to be published)", Country: cc },
    electronic: [url],
    info: [url],
  });
  const lotes: LoteInput[] = [
    {
      kind: "wallet-providers",
      sequence: lotlVersion,
      territory: cc,
      operatorName,
      operatorContact: opContact,
      issuedAt: now,
      nextUpdate: next,
      entities: (lotlSrc.wallet_providers as Array<Record<string, any>>) // eslint-disable-line @typescript-eslint/no-explicit-any
        .filter((w) => w.status === "ACTIVE")
        .map((w) => ({
          name: w.legal_name,
          contact: w.lote_contact ?? opContact,
          services: (w.solutions as Array<Record<string, string>>)
            .filter((x) => x.status === "ACTIVE")
            // ADR-0042 NW4: cüzdan adı ve adresi kod içinde sabit değil, kayıt verisinden (lote_service_name, lote_supply_point)
            .map((x) => ({
              role: "Issuance" as const,
              name: x.lote_service_name ?? `${w.legal_name} (${x.solution_id})`,
              certsDer: (w.wua_signing_certs as string[]).map(
                (n) => cert(n, { sharedWalletProvider: w.provider_id }).der,
              ),
              uniqueId: x.solution_id,
              ...(w.lote_supply_point ? { supplyPoint: w.lote_supply_point as string } : {}),
            })),
        })),
    },
    {
      kind: "wrpac-providers",
      sequence: tlVersion,
      territory: cc,
      operatorName,
      operatorContact: opContact,
      issuedAt: now,
      nextUpdate: next,
      entities: [
        {
          name: operatorName,
          contact: opContact,
          services: (tlSrc.root_cas as Array<{ cert: string; legal_name?: string }>).map((r) => ({
            role: "Issuance" as const,
            name: r.legal_name ?? "Tamga national root CA (provisional)",
            certsDer: [cert(r.cert).der],
          })),
        },
      ],
    },
    {
      kind: "eaa-providers",
      sequence: tlVersion,
      territory: cc,
      operatorName,
      operatorContact: opContact,
      issuedAt: now,
      nextUpdate: next,
      entities: (tlSrc.issuers as Array<Record<string, any>>) // eslint-disable-line @typescript-eslint/no-explicit-any
        .filter((i) => i.status === "ACTIVE")
        .map((i) => ({
          name: typeof i.legal_name === "string" ? i.legal_name : String(Object.values(i.legal_name)[0]),
          contact: i.lote_contact ?? contactFromRegistration(i, cc) ?? defContact(i.issuer_url),
          services: [
            {
              role: "Issuance" as const,
              name: `${i.slug} — attestation issuance`,
              certsDer: [cert(i.cert).der],
              uniqueId: computeIssuerId(cc, cert(i.cert).der),
              supplyPoint: i.issuer_url,
            },
            ...(i.status_cert
              ? [
                  {
                    role: "Revocation" as const,
                    name: `${i.slug} — status list`,
                    certsDer: [cert(i.status_cert).der],
                    supplyPoint: i.status_list_base,
                  },
                ]
              : []),
          ],
        })),
    },
  ];
  const s = await signer();
  mkdirSync(resolve(DIST, "lote"), { recursive: true });
  mkdirSync(ARCHIVE, { recursive: true });
  for (const l of lotes) {
    const obj = buildLote(l);
    const jws = await signJson(s, obj, jadesHeader(signerCertDer, now));
    writeAtomic(resolve(DIST, "lote", `${l.kind}.jws`), jws);
    writeAtomic(resolve(DIST, "lote", `${l.kind}.json`), JSON.stringify(obj, null, 2) + "\n");
    writeFileSync(resolve(ARCHIVE, `lote-${l.kind}.v${String(l.sequence).padStart(4, "0")}.jws`), jws);
    // ADR-0074 K4: görünüm satırı; sürüm = kaynak listenin sürümü (cüzdan sağlayıcılar LOTL'dan, ötekiler ülke listesinden)
    if (viewLinesEnabled())
      await appendAnchor(
        listViewBody({
          file: `lote/${l.kind}.jws`,
          format: "etsi-lote-json",
          sourceFile: l.kind === "wallet-providers" ? "lotl" : `tl-${cc.toLowerCase()}`,
          sourceVersion: l.sequence,
          bytes: utf8(jws),
        }),
      );
  }
}

/**
 * ETSI TS 119 612 XML görünümü (ADR-0066): imzalanmış `tl` + `lotl` nesnelerinden (aynı sürüm) XAdES-B-B imzalı
 * `tl-<cc>.xml`, özet dosyası `tl-<cc>.sha2` (TS 119 612 §6.1) ve arşiv kopyası. İmzacı `TAMGA_TL119612_SIGNER` (PKI'daki
 * sertifika adı; varsayılan liste imzacısı). Gerçek ağda §5.7.1 imzacı profili ya da eksik yayın verisi yayını durdurur;
 * sandbox ve testte uyarıdır.
 */
async function writeTl119612(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tl: any,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  lotl: any,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tlSrc: any,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  lotlSrc: any,
  sourceIssuers: Array<Record<string, unknown>>,
  cc: string,
  now: Date,
) {
  const byFp = new Map<string, Uint8Array>();
  const add = (name: unknown, opts: { sharedWalletProvider?: string } = {}) => {
    if (typeof name !== "string" || !name) return;
    const c = cert(name, opts);
    byFp.set(c.fp, c.der);
  };
  for (const r of tlSrc.root_cas as Array<{ cert: string }>) add(r.cert);
  for (const i of sourceIssuers) {
    add(i.cert);
    add(i.status_cert);
  }
  for (const w of lotlSrc.wallet_providers as Array<{ provider_id: string; wua_signing_certs?: string[] }>)
    for (const n of w.wua_signing_certs ?? []) add(n, { sharedWalletProvider: w.provider_id });
  const slot = (
    lotl.national_lists as Array<{
      state_code: string;
      list_url?: string;
      signing_keys?: Array<{ fingerprint_sha256: string; status?: string }>;
      xml_signing_keys?: Array<{ fingerprint_sha256: string; status?: string }>;
    }>
  ).find((n) => n.state_code === cc);
  const url = slot?.list_url
    ? slot.list_url.replace(/\.jws$/, ".xml")
    : `https://trust.tamga.network/tl-${cc.toLowerCase()}.xml`;
  const { input: rawInput, problems } = trustedListFromTamga(tl, lotl, {
    certByFingerprint: (fp) => byFp.get(fp),
    distributionPoint: url,
    operatorContact: lotlSrc.operator?.lote_contact,
  });
  // XML 1.0'da geçersiz karakter: gerçek ağda yayın durur (kayıt defteri düzeltilir), sandbox'ta çıkarılır ve uyarılır
  const { input, findings } = sanitizeTrustedListInput(rawInput, ENVIRONMENT === "production" ? "reject" : "strip");
  for (const f of findings) console.warn(`[uyarı] TS 119 612 XML (sandbox, karakter çıkarıldı): ${f}`);
  const signerName = process.env.TAMGA_TL119612_SIGNER ?? "tl-signer-1";
  const signerCert = cert(signerName);
  const prof = tlSignerProblems(signerCert.der, { territory: cc, operatorName: input.operatorName });
  const errors = [
    ...problems,
    ...prof.errors.map((e) => `TS 119 612 §5.7.1 imzacı ${signerName}: ${e}`),
    // ADR-0066 (uygulama notu 0.7.4): imzacı LOTL slotunun xml_signing_keys'inde, JSON imzacılarından ayrı
    ...xmlSignerSlotProblems(slot, signerCert.fp).map((e) => `LOTL ${cc}: ${e}`),
  ];
  for (const w of prof.warnings) console.warn(`[uyarı] TS 119 612 imzacı ${signerName}: ${w}`);
  if (errors.length && ENVIRONMENT === "production")
    throw new Error(`TS 119 612 XML yayınlanmadı (ADR-0066): ${errors.join("; ")}`);
  for (const e of errors) console.warn(`[uyarı] TS 119 612 XML: ${e}`);
  const xml = await signTrustedListXml(
    buildTrustedListXml(input),
    {
      signer: (await resolvedSigner(signerName)).signer,
      certDer: signerCert.der,
    },
    now,
  );
  const file = `tl-${cc.toLowerCase()}`;
  mkdirSync(ARCHIVE, { recursive: true });
  writeAtomic(resolve(DIST, `${file}.xml`), xml);
  // §6.1: aynı yerde, ikili dosyanın SHA-256 özeti (.xml → .sha2); kimlik doğrulamaz, yalnız değişikliği gösterir
  writeAtomic(resolve(DIST, `${file}.sha2`), createHash("sha256").update(xml, "utf8").digest("hex") + "\n");
  writeFileSync(resolve(ARCHIVE, `${file}.v${String(tl.version).padStart(4, "0")}.xml`), xml);
  // ADR-0074 K4: görünüm satırı (özet = .sha2)
  if (viewLinesEnabled())
    await appendAnchor(
      listViewBody({
        file: `${file}.xml`,
        format: "etsi-tl-xml",
        sourceFile: file,
        sourceVersion: tl.version,
        bytes: utf8(xml),
      }),
    );
  mkdirSync(resolve(DIST, "keys"), { recursive: true });
  writeFileSync(resolve(DIST, "keys", `${signerName}.cert.pem`), signerCert.pem);
  changelog(`build: ${file}.xml (ETSI TS 119 612, TSLSequenceNumber ${tl.version})`);
}

/** alan adı → erişim sertifikasının organizationIdentifier'ı (2.5.4.97; EN 319 412-1); build() doldurur */
const orgIdByDns = new Map<string, string | null>();
/** Konu alanındaki organizationIdentifier — ASN.1 ad yapısından (metin değil; O1); birden fazlaysa ret. */
function certOrgIdentifier(der: Uint8Array): string | null {
  const v = new PecX509(Buffer.from(der)).subjectName.getField("2.5.4.97");
  if (v.length > 1) throw new Error("sertifikada birden fazla organizationIdentifier (2.5.4.97) var — kabul edilmez");
  return v[0] ?? null;
}

/** ADR-0068: kayıt defterindeki WRPRC politika + durum listesi ayarı (`roles.registrar.wrprc`); yoksa null, hatalıysa yayın durur. */
function wrprcPolicy(
  lotlSrc: Record<string, unknown>,
  cc: string,
  nl?: Record<string, unknown>,
): WrprcPolicyConfig | null {
  const n =
    nl ?? (lotlSrc.national_lists as Array<Record<string, unknown>>).find((x) => x.state_code === cc) ?? undefined;
  const cfg = (n?.roles as Record<string, { wrprc?: unknown }> | undefined)?.registrar?.wrprc;
  if (cfg === undefined) return null;
  const base = new URL(String(n?.list_url ?? `https://trust.tamga.network/tl-${cc.toLowerCase()}.jws`)).origin;
  const problems = wrprcConfigProblems(cfg, base);
  if (problems.length) throw new Error(`ADR-0068: ${problems.join("; ")}`);
  return cfg as WrprcPolicyConfig;
}
const WRPRC_STATE_FILE = () => resolve(DIST, "wrprc-status.json");
/** Arşivdeki durum kopyaları (`archive/wrprc-status.<zaman>.json`, yeniden eskiye). */
function archivedWrprcStates(): string[] {
  if (!existsSync(ARCHIVE)) return [];
  return readdirSync(ARCHIVE)
    .filter((f) => /^wrprc-status\..+\.json$/.test(f))
    .sort()
    .reverse();
}
/**
 * Kalıcı durum (ADR-0068 K3). Dosya yoksa: daha önce yayımlanmış bir durum listesi ya da arşivde durum kopyası varsa boş durumdan
 * BAŞLANMAZ (iptal edilmiş indeksler "geçerli" görünürdü) — yayın durur, operatör `wrprc-status --reset --reason <gerekçe>`
 * çalıştırır. Adres değişince durum taşınır (`migrateWrprcState`; eski liste sertifikaları bitene kadar imzalanır).
 */
function readWrprcState(pol: WrprcPolicyConfig): WrprcStatusState {
  const f = WRPRC_STATE_FILE();
  if (!existsSync(f)) {
    const published = existsSync(resolve(DIST, statusListFile(pol)));
    const archived = archivedWrprcStates();
    if (published || archived.length)
      throw new Error(
        `ADR-0068: ${f} yok ama daha önce durum listesi yayımlanmış` +
          (archived.length ? ` (arşivde son kopya: archive/${archived[0]} — geri koyun)` : "") +
          ` — boş durumdan başlanmaz. Yayımlanmış listeden yeniden kurmak için: cli.ts wrprc-status --reset --reason "<gerekçe>"`,
      );
    return emptyState(pol.status_list_uri);
  }
  const s = readJson(f) as WrprcStatusState;
  if (s.list_uri === pol.status_list_uri) return s;
  const m = migrateWrprcState(s, pol.status_list_uri, new Date());
  changelog(`wrprc-status: list moved ${s.list_uri} → ${pol.status_list_uri} (revoked entries carried over)`);
  return m;
}
/** Eski (adresi değişmiş) liste durum biçiminde — imzalamak için. */
const previousAsState = (l: NonNullable<WrprcStatusState["previous"]>[number]): WrprcStatusState => ({
  list_uri: l.list_uri,
  bits: 1,
  capacity: l.capacity,
  entries: l.entries,
  blocked: [],
});
/**
 * Durumu ve imzalı durum listesini yazar (ADR-0068 K3; kayıt kurumu anahtarı, `statuslist+jwt`). Eski listeler de (sertifikaları
 * bitmediyse) yeniden imzalanır; durum değiştiyse bir kopyası arşive yazılır.
 */
async function publishWrprcStatus(
  state0: WrprcStatusState,
  pol: WrprcPolicyConfig,
  regSigner: Awaited<ReturnType<typeof signer>>,
  now: Date,
) {
  const { state, dropped } = pruneRetiredLists(state0, now);
  for (const u of dropped) changelog(`wrprc-status: old list ${u} retired (all certificates expired)`);
  const iss = new URL(pol.status_list_uri).origin;
  for (const st of [state, ...(state.previous ?? []).map(previousAsState)]) {
    const token = await signWrprcStatusList(st, regSigner, now, iss);
    const file = resolve(DIST, new URL(st.list_uri).pathname.slice(1));
    mkdirSync(dirname(file), { recursive: true });
    writeAtomic(file, token);
    // ADR-0074 K4: çapa günlüğüne satır (yalnız zincir projeksiyonu açıkken — view-anchors.ts)
    if (viewLinesEnabled()) await appendAnchor((ps) => registrationStatusBody(ps, st.list_uri, token, now));
  }
  const json = JSON.stringify(state, null, 2) + "\n";
  const f = WRPRC_STATE_FILE();
  const changed = !existsSync(f) || readFileSync(f, "utf8") !== json;
  writeAtomic(f, json);
  if (changed) archiveStateCopy("wrprc-status", json, now);
}
/** Kayıt kurumu imzacısı (LOTL `roles.registrar.signing_certs[0]`); anahtar yoksa null. */
async function registrarSigner(lotlSrc: Record<string, unknown>, cc: string) {
  const nl = (lotlSrc.national_lists as Array<Record<string, unknown>>).find((n) => n.state_code === cc);
  const ref = (nl?.roles as Record<string, { signing_certs?: string[] }> | undefined)?.registrar?.signing_certs?.[0];
  return ref && signerAvailable(ref, { pkiDir: PKI }) ? signer(ref) : null;
}
/**
 * Heartbeat'te durum listesini yeniden imzalar (ADR-0068 K3: `exp` 24 saat, `ttl` 1 saat; durum değişmez). Ayar ya da anahtar
 * yoksa hiçbir şey yapmaz; durum dosyası kayıpsa uyarır (liste 24 saatte süresi dolar, cüzdanlar "denetlenemedi" der).
 */
async function refreshWrprcStatus(now = new Date()) {
  if (!existsSync(resolve(REG, "lotl.source.json"))) return;
  const lotlSrc = readJson(resolve(REG, "lotl.source.json"));
  const cc = String(readJson(resolve(REG, "tl-tr.source.json")).state_code);
  const pol = wrprcPolicy(lotlSrc, cc);
  if (!pol) return;
  if (!existsSync(WRPRC_STATE_FILE())) {
    if (existsSync(resolve(DIST, statusListFile(pol))))
      console.warn(
        `[uyarı] ADR-0068: ${WRPRC_STATE_FILE()} yok — durum listesi yeniden imzalanmadı (wrprc-status --reset gerekir)`,
      );
    return;
  }
  const s = await registrarSigner(lotlSrc, cc);
  if (!s) return;
  await publishWrprcStatus(readWrprcState(pol), pol, s, now);
}
/** `--ad değer` argümanı. */
const argOf = (args: string[], name: string) => {
  const k = args.indexOf(name);
  return k >= 0 ? (args[k + 1] ?? "") : undefined;
};
/** Yayımlanmış durum listesinin bitleri (imza burada denetlenmez: kendi yayın klasörümüz); yoksa null. */
function publishedWrprcBits(pol: WrprcPolicyConfig): StatusBitstring | null {
  const f = resolve(DIST, statusListFile(pol));
  if (!existsSync(f)) return null;
  const p = JSON.parse(Buffer.from(readFileSync(f, "utf8").trim().split(".")[1], "base64url").toString("utf8")) as {
    sub?: string;
    status_list?: { bits?: number; lst?: string };
  };
  if (p.sub !== pol.status_list_uri || p.status_list?.bits !== 1 || !p.status_list.lst)
    throw new Error(`ADR-0068: ${f} bu listenin 1 bitlik durum listesi değil — yeniden kurulamaz`);
  const probe = StatusBitstring.fromLst(p.status_list.lst, MIN_CAPACITY, 1);
  return StatusBitstring.fromLst(p.status_list.lst, Math.max(MIN_CAPACITY, probe.bytes.length * 8), 1);
}
/** Yayımlanmış kayıt sertifikaları (`wrprc/**.jwt`) — yol ve yük. */
function publishedWrprcCerts(): Array<{ path: string; payload: Record<string, unknown> }> {
  const root = resolve(DIST, "wrprc");
  if (!existsSync(root)) return [];
  const out: Array<{ path: string; payload: Record<string, unknown> }> = [];
  const walk = (dir: string, rel: string) => {
    for (const d of readdirSync(dir, { withFileTypes: true })) {
      const r = `${rel}/${d.name}`;
      if (d.isDirectory()) walk(resolve(dir, d.name), r);
      else if (d.name.endsWith(".jwt"))
        try {
          const jwt = readFileSync(resolve(dir, d.name), "utf8").trim();
          out.push({ path: r, payload: JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString("utf8")) });
        } catch {
          // okunamayan dosya atlanır
        }
    }
  };
  walk(root, "wrprc");
  return out;
}
/**
 * `wrprc-status` (liste) · `wrprc-status --reset --reason <gerekçe>` (kayıp durumu yayımlanmış listeden ve sertifikalardan yeniden
 * kurar) · `wrprc-revoke <yol> --reason <kod> [--note <kısa not>]` (ADR-0068 K4; TS 119 475 REV-6.2.3.9-05/06).
 */
async function wrprcStatusCommand(cmd: string, args: string[]) {
  const lotlSrc = readJson(resolve(REG, "lotl.source.json"));
  const cc = String(readJson(resolve(REG, "tl-tr.source.json")).state_code);
  const pol = wrprcPolicy(lotlSrc, cc);
  if (!pol) throw new Error("ADR-0068: bu kayıt defterinde roles.registrar.wrprc ayarı yok");
  if (cmd === "wrprc-status" && args.includes("--reset")) {
    const reason = (argOf(args, "--reason") ?? "").trim();
    if (!reason) throw new Error('wrprc-status --reset: gerekçe zorunlu (--reason "<gerekçe>")');
    const np = revocationNoteProblems(reason);
    if (np.length) throw new Error(`wrprc-status --reset: ${np.join("; ")}`);
    if (existsSync(WRPRC_STATE_FILE()))
      throw new Error(`wrprc-status --reset: ${WRPRC_STATE_FILE()} zaten var — yeniden kurulacak bir kayıp yok`);
    const s = await registrarSigner(lotlSrc, cc);
    if (!s) throw new Error("ADR-0068: kayıt kurumu anahtarı yok — durum listesi imzalanamaz");
    const now = new Date();
    const state = recoverWrprcState(pol.status_list_uri, publishedWrprcBits(pol), publishedWrprcCerts(), now);
    await publishWrprcStatus(state, pol, s, now);
    const nRev = state.entries.filter((e) => e.status === "REVOKED").length;
    changelog(`wrprc-status: RESET — ${reason} (recovered ${state.entries.length} entries, ${nRev} revoked)`);
    console.log(
      `wrprc-status --reset: ${state.entries.length} girdi yeniden kuruldu (${nRev} iptal); liste yeniden imzalandı`,
    );
    return;
  }
  const state = readWrprcState(pol);
  if (cmd === "wrprc-status") {
    console.log(`${pol.status_list_uri} — ${state.entries.length} girdi`);
    for (const e of state.entries)
      console.log(`  ${String(e.idx).padStart(6)} ${e.status.padEnd(7)} ${e.path}${e.reason ? ` (${e.reason})` : ""}`);
    for (const l of state.previous ?? [])
      console.log(`  eski liste ${l.list_uri} — ${l.entries.length} girdi (taşındı ${l.retired_at})`);
    return;
  }
  const reason = argOf(args, "--reason") ?? "";
  const note = argOf(args, "--note");
  const path = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--reason" && args[i - 1] !== "--note");
  if (!path)
    throw new Error(
      `kullanım: wrprc-revoke <wrprc/rp/…/…jwt | wrprc/issuer/….jwt> --reason <${WRPRC_REVOCATION_REASONS.join("|")}> [--note "<kısa not>"]`,
    );
  const s = await registrarSigner(lotlSrc, cc);
  if (!s) throw new Error("ADR-0068: kayıt kurumu anahtarı yok — iptal listesi imzalanamaz");
  const now = new Date();
  const r = revokeWrprc(state, path, reason, now, note);
  await publishWrprcStatus(r.state, pol, s, now);
  changelog(`wrprc-status: idx ${r.entry.idx} (${path}) REVOKED — ${r.entry.reason}`);
  console.log(`wrprc-revoke: ${path} idx ${r.entry.idx} iptal edildi; liste yeniden imzalandı`);
}

/** ADR-0087: kayıt defterindeki erişim sertifikası CRL ayarı (`roles.access_ca.crl`); yoksa null, hatalıysa yayın durur. */
function accessCrlConfig(lotlSrc: Record<string, unknown>, cc: string): AccessCrlConfig | null {
  const n = (lotlSrc.national_lists as Array<Record<string, unknown>>).find((x) => x.state_code === cc);
  const cfg = (n?.roles as Record<string, { crl?: unknown }> | undefined)?.access_ca?.crl;
  if (cfg === undefined) return null;
  const base = new URL(String(n?.list_url ?? `https://trust.tamga.network/tl-${cc.toLowerCase()}.jws`)).origin;
  const problems = accessCrlConfigProblems(cfg, base);
  if (problems.length) throw new Error(`ADR-0087: ${problems.join("; ")}`);
  return cfg as AccessCrlConfig;
}
const ACCESS_CRL_STATE_FILE = () => resolve(DIST, "access-crl-state.json");
/**
 * Kalıcı durum. Dosya yoksa ya da dosyada ayardaki bir makamın kaydı yoksa ve o makamın CRL'i daha önce yayımlanmışsa makamın
 * durumu yayımlanmış CRL'den kurulur (iptaller CRL'in kendisinde imzalıdır; kaybolan yalnız "görülen sertifikalar" listesidir) ve
 * CHANGELOG'a yazılır — CRL numarası geri gitmez (RFC 5280 §5.2.3), iptaller kaybolmaz.
 */
function readAccessCrlState(cfg: AccessCrlConfig, now: Date): AccessCrlState {
  const f = ACCESS_CRL_STATE_FILE();
  const st = existsSync(f) ? (readJson(f) as AccessCrlState) : emptyAccessCrlState();
  for (const c of cfg.issuers) {
    if (st.issuers.some((x) => x.ca === c.ca)) continue;
    const pub = resolve(DIST, crlFileOf(c.uri));
    if (!existsSync(pub)) continue;
    st.issuers.push(recoverIssuerState(c.ca, c.uri, new Uint8Array(readFileSync(pub)), now));
    changelog(`access-crl: state for ${c.ca} recovered from the published CRL (${c.uri})`);
  }
  return st;
}
function writeAccessCrlState(state: AccessCrlState, now: Date) {
  const json = JSON.stringify(state, null, 2) + "\n";
  const f = ACCESS_CRL_STATE_FILE();
  // arşiv kopyası yalnız iptal / görülen sertifika değişince: saatlik yeniden imzada yalnız CRL numarası artar (arşiv büyümesin)
  const withoutNumbers = (st: AccessCrlState) => JSON.stringify(st.issuers.map(({ crl_number: _n, ...rest }) => rest));
  const changed = !existsSync(f) || withoutNumbers(readJson(f) as AccessCrlState) !== withoutNumbers(state);
  writeAtomic(f, json);
  if (changed) archiveStateCopy("access-crl-state", json, now);
}
/** Atomik ikili yazım (CRL DER). */
function writeAtomicBytes(path: string, data: Uint8Array) {
  const tmp = `${path}.${process.pid}.tmp`;
  writeFileSync(tmp, data);
  renameSync(tmp, path);
}
/**
 * CRL'leri yazar (ADR-0087 K4). Makamın anahtarı PKI klasöründeyse CRL imzalanır (CRL numarası +1, nextUpdate 24 saat); yoksa
 * makamın çevrim dışı imzaladığı `<PKI>/<ca>.crl` kopyası denetlenip yayımlanır.
 */
async function publishAccessCrls(cfg: AccessCrlConfig, state0: AccessCrlState, now: Date): Promise<AccessCrlState> {
  const state: AccessCrlState = { issuers: state0.issuers.map((s) => ({ ...s })) };
  for (const c of cfg.issuers) {
    const s = state.issuers.find((x) => x.ca === c.ca);
    if (!s) continue;
    const certFile = resolve(PKI, `${c.ca}.cert.pem`);
    if (!existsSync(certFile)) {
      // makam henüz kurulmadı (ör. ara makam sunucuya yüklenmedi): verdiği sertifika da yoktur; iptal bekliyorsa alarm
      if (s.revoked.length)
        console.warn(
          `[!] crl: ${c.ca}.cert.pem PKI klasöründe yok — ${s.revoked.length} iptal yayımlanamadı (ADR-0087)`,
        );
      continue;
    }
    const caCertPem = readFileSync(certFile, "utf8");
    const out = resolve(DIST, crlFileOf(c.uri));
    mkdirSync(dirname(out), { recursive: true });
    // çevrim içi makam: anahtar dosyada ya da bulutta (ADR-0106 K4). Bulut yolunda kök (kendinden imzalı) hiçbir zaman çevrim içi
    // değildir (K1): kopyası törende imzalanır
    const selfSigned = (() => {
      const x = new X509Certificate(caCertPem);
      return x.issuer === x.subject && x.verify(x.publicKey);
    })();
    if (signerAvailable(c.ca, { pkiDir: PKI }) && !(signingBackend() === "kms" && selfSigned)) {
      s.crl_number += 1;
      const der = await signAccessCrl({
        caCertPem,
        signer: (await resolvedSigner(c.ca)).signer,
        entries: s.revoked,
        crlNumber: s.crl_number,
        now,
      });
      writeAtomicBytes(out, der);
      continue;
    }
    // çevrim dışı makam (ör. kök): kopya makamın bilgisayarında imzalanır (ops/gen-pki.ts --crl), burada yalnız denetlenir
    const offline = resolve(PKI, `${c.ca}.crl`);
    if (!existsSync(offline)) {
      if (s.revoked.length)
        console.warn(
          `[!] crl: ${c.ca} çevrim dışı ve imzalı CRL kopyası (${c.ca}.crl) yok — ${s.revoked.length} iptal yayımlanamadı (ADR-0087 AR1)`,
        );
      continue;
    }
    const der = new Uint8Array(readFileSync(offline));
    const r = await crlProblems(
      der,
      caCertPem,
      s.revoked.map((x) => x.serial),
      now,
    );
    for (const w of r.warnings) console.warn(`[uyarı] crl: ${c.ca}: ${w}`);
    if (r.problems.length) {
      console.warn(
        `[!] crl: ${c.ca}.crl yayımlanmadı — ${r.problems.join("; ")} (makamın bilgisayarında yeniden imzalayın)`,
      );
      continue;
    }
    writeAtomicBytes(out, der);
  }
  return state;
}
/** Doğrulayıcı kayıtlarının erişim sertifikaları — veren makam ayardaki makamlardan biriyse adıyla. */
function rpAccessCertViews(rps: Array<Record<string, unknown>>, cfg: AccessCrlConfig): RpAccessCertView[] {
  const cas = cfg.issuers
    .filter((c) => existsSync(resolve(PKI, `${c.ca}.cert.pem`)))
    .map((c) => ({ ca: c.ca, certPem: readFileSync(resolve(PKI, `${c.ca}.cert.pem`), "utf8") }));
  return rps.map((r) => {
    const c = cert(String(r.access_cert));
    return {
      dns_name: String(r.dns_name ?? "").toLowerCase(),
      status: String(r.status ?? ""),
      fingerprint_sha256: c.fp,
      ca: issuingCaOf(c.pem, cas),
      ...accessCertFacts(c.pem),
    };
  });
}
/** Yayında (build), liste imzalanmadan önce: iptalleri planla (AR1); AR3 sorununda yayın durur. Ayar yoksa null. */
function planAccessCrls(rps: Array<Record<string, unknown>>, lotlSrc: Record<string, unknown>, cc: string, now: Date) {
  const cfg = accessCrlConfig(lotlSrc, cc);
  if (!cfg) return null;
  const plan = planAccessRevocations(readAccessCrlState(cfg, now), cfg, rpAccessCertViews(rps, cfg), now);
  if (plan.problems.length) throw new Error(`ADR-0087: ${plan.problems.join("; ")}`);
  return { cfg, plan };
}
/** Liste yayımlandıktan sonra: iptalleri CHANGELOG'a, durumu ve CRL'leri yayın klasörüne yaz. */
async function writeAccessCrls(p: NonNullable<ReturnType<typeof planAccessCrls>>, now: Date) {
  for (const e of p.plan.revoked)
    changelog(`access-crl: ${e.ca} serial ${e.serial} (${e.dns_name}) REVOKED — ${e.reason}`);
  writeAccessCrlState(await publishAccessCrls(p.cfg, p.plan.state, now), now);
}
/** Heartbeat: CRL'leri aynı iptallerle yeniden imzalar (nextUpdate 24 saat; AR2). Ayar yoksa hiçbir şey yapmaz; durum dosyası
 * kaybolduysa yayımlanmış CRL'den kurulur (readAccessCrlState). */
async function refreshAccessCrls(now = new Date()) {
  if (!existsSync(resolve(REG, "lotl.source.json")) || !existsSync(resolve(REG, "tl-tr.source.json"))) return;
  const cc = String(readJson(resolve(REG, "tl-tr.source.json")).state_code);
  const cfg = accessCrlConfig(readJson(resolve(REG, "lotl.source.json")), cc);
  if (!cfg) return;
  writeAccessCrlState(await publishAccessCrls(cfg, readAccessCrlState(cfg, now), now), now);
}
/** `crl-status` · `crl-revoke <access_cert> --reason <kod>` (ADR-0087 K5; ETSI TS 119 411-8 REV-6.2.4). */
async function accessCrlCommand(cmd: string, args: string[]) {
  const lotlSrc = readJson(resolve(REG, "lotl.source.json"));
  const tlSrc = readJson(resolve(REG, "tl-tr.source.json"));
  const cfg = accessCrlConfig(lotlSrc, String(tlSrc.state_code));
  if (!cfg) throw new Error("ADR-0087: bu kayıt defterinde roles.access_ca.crl ayarı yok");
  const now = new Date();
  const state = readAccessCrlState(cfg, now);
  if (cmd === "crl-status") {
    for (const s of state.issuers) {
      console.log(`${s.ca} — ${s.uri} · CRL #${s.crl_number} · ${s.revoked.length} iptal · ${s.known.length} geçerli`);
      for (const r of s.revoked) console.log(`  ${r.serial} ${r.reason.padEnd(22)} ${r.dns_name} (${r.revoked_at})`);
    }
    return;
  }
  const ref = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--reason");
  const reason = argOf(args, "--reason") ?? "";
  if (!ref)
    throw new Error(`kullanım: crl-revoke <access_cert> --reason <${Object.keys(ACCESS_CRL_REASONS).join("|")}>`);
  const rp = (tlSrc.relying_parties as Array<Record<string, unknown>>).find((r) => r.access_cert === ref);
  const view = rpAccessCertViews(
    [{ access_cert: ref, dns_name: rp?.dns_name ?? "(not in registry)", status: "" }],
    cfg,
  )[0];
  if (!view.ca) throw new Error(`crl-revoke: ${ref} ayardaki makamlardan biri tarafından verilmemiş`);
  const r = revokeAccessCert(
    state,
    view.ca,
    {
      serial: view.serial,
      fingerprint_sha256: view.fingerprint_sha256,
      dns_name: view.dns_name,
      not_after: view.not_after,
    },
    reason,
    now,
  );
  writeAccessCrlState(await publishAccessCrls(cfg, r.state, now), now);
  changelog(`access-crl: ${view.ca} serial ${view.serial} (${view.dns_name}) REVOKED — ${reason}`);
  console.log(
    `crl-revoke: ${ref} (seri ${view.serial}) iptal edildi; CRL yeniden imzalandı` +
      (rp?.status === "ACTIVE" ? " — kayıt hâlâ ACTIVE: yeni erişim sertifikası verilene kadar build durur (AR3)" : ""),
  );
}

/**
 * `history-reset --reason <gerekçe>` (yalnız sandbox; ADR-0038 K5) — ayrıntı history-reset.ts. Tekrar çalıştırmak güvenlidir:
 * temizlenecek bir şey yoksa hiçbir dosya değişmez. Kayıt kilidi altında (aynı anda liste imzalanmaz).
 */
async function historyReset(args: string[]) {
  if (ENVIRONMENT !== "sandbox") throw new Error("history-reset: yalnız sandbox kayıt defteriyle (ADR-0038 K5)");
  if (!/sandbox/i.test(DIST)) throw new Error(`history-reset: yayın klasörü sandbox'a ait görünmüyor: ${DIST}`);
  const reason = (argOf(args, "--reason") ?? "").trim();
  if (!reason) throw new Error('history-reset: gerekçe zorunlu (--reason "<gerekçe>")');
  const np = revocationNoteProblems(reason); // herkese açık CHANGELOG'a yazılır
  if (np.length) throw new Error(`history-reset: ${np.join("; ")}`);
  if (!existsSync(resolve(DIST, "lotl.jws"))) throw new Error(`history-reset: ${DIST} içinde yayımlanmış liste yok`);
  const now = new Date();
  const done: string[] = [];

  // 1. Kayıt sertifikası durumu: yayımlanmayan iptal girdilerinin yolu adsızlaşır; bitler ve geçerli girdiler aynı kalır
  const lotlSrc = readJson(resolve(REG, "lotl.source.json"));
  const cc = String(readJson(resolve(REG, "tl-tr.source.json")).state_code);
  const pol = wrprcPolicy(lotlSrc, cc);
  let wrprcState: WrprcStatusState | null = null;
  if (pol && existsSync(WRPRC_STATE_FILE())) {
    const published = new Set(publishedWrprcCerts().map((c) => c.path));
    const r = redactRetiredWrprcPaths(readWrprcState(pol), published);
    wrprcState = r.state;
    if (r.redacted) done.push(`${r.redacted} retired registration-certificate path(s) redacted`);
  }

  // 2. Arşiv: her listenin yalnız son sürümü; durum dosyası kopyaları gider, güncel durum tek kopya olarak yeniden arşivlenir
  const plan = planArchivePrune(existsSync(ARCHIVE) ? readdirSync(ARCHIVE) : []);
  const isStateCopy = (f: string) => f.startsWith("wrprc-status.");
  const curJson = wrprcState ? JSON.stringify(wrprcState, null, 2) + "\n" : null;
  const copies = plan.remove.filter(isStateCopy);
  // önceki temizlikten kalan tek kopya güncel durumla aynıysa dokunulmaz (tekrar çalıştırma değişiklik yapmaz)
  const copyIsCurrent =
    copies.length === 1 && curJson !== null && readFileSync(resolve(ARCHIVE, copies[0]), "utf8") === curJson;
  const remove = copyIsCurrent ? plan.remove.filter((f) => !isStateCopy(f)) : plan.remove;
  for (const f of remove) rmSync(resolve(ARCHIVE, f), { force: true });
  const nOld = remove.filter((f) => !isStateCopy(f)).length;
  if (nOld) done.push(`${nOld} archived list version(s) removed (latest kept: ${plan.kept.join(", ")})`);
  const nCopies = remove.filter(isStateCopy).length;
  if (nCopies) done.push(`${nCopies} archived registration-certificate status cop(ies) removed`);
  if (wrprcState && pol && (readFileSync(WRPRC_STATE_FILE(), "utf8") !== curJson || !copyIsCurrent)) {
    const s = await registrarSigner(lotlSrc, cc);
    if (!s) throw new Error("ADR-0068: kayıt kurumu anahtarı yok — durum listesi imzalanamaz");
    await publishWrprcStatus(wrprcState, pol, s, now); // bitler aynı; durum dosyası + (değiştiyse) arşiv kopyası
    if (!archivedWrprcStates().length) archiveStateCopy("wrprc-status", curJson!, now);
  }

  // 3. CHANGELOG yeniden başlar (yalnız bir temizlik satırı)
  const clFile = resolve(DIST, "CHANGELOG.md");
  const clReset = existsSync(clFile) && changelogIsReset(readFileSync(clFile, "utf8"));
  if (!clReset || done.length) {
    const lotl = readJson(resolve(DIST, "lotl.json"));
    const tl = existsSync(resolve(DIST, `tl-${cc.toLowerCase()}.json`))
      ? readJson(resolve(DIST, `tl-${cc.toLowerCase()}.json`))
      : null;
    writeAtomic(clFile, "# trust.tamga.network — Changelog (public)\n\n");
    changelog(
      `${HISTORY_RESET_MARK}: ${reason} — earlier entries and archived list versions removed; current lists unchanged ` +
        `(lotl v${lotl.version}${tl ? `, tl-${cc.toLowerCase()} v${tl.version}` : ""}); registration-certificate status bits unchanged`,
    );
    done.push("CHANGELOG restarted");
  }
  console.log(
    done.length ? `history-reset: ${done.join("; ")}` : "history-reset: temizlenecek geçmiş yok (değişiklik yok)",
  );
}

/**
 * ADR-0026: kayıt sertifikaları — imzalı listeye giren kayıtlardan (WRC1), kayıt kurumu anahtarıyla (WRC2). Her yayında
 * `dist/wrprc/` baştan üretilir (süresi dolan ya da kaldırılan kullanım kalmaz); dizin `wrprc/index.json`.
 */
async function writeWrprcs(
  tl: { relying_parties: Record<string, unknown>[]; issuers: Record<string, unknown>[] },
  lotlSrc: Record<string, unknown>,
  cc: string,
  now: Date,
) {
  const out = resolve(DIST, "wrprc");
  rmSync(out, { recursive: true, force: true });
  const nl = (lotlSrc.national_lists as Array<Record<string, unknown>>).find((n) => n.state_code === cc);
  const reg = (nl?.roles as Record<string, { signing_certs?: string[] }> | undefined)?.registrar;
  const ref = reg?.signing_certs?.[0];
  if (!ref || !signerAvailable(ref, { pkiDir: PKI })) {
    console.warn("[uyarı] ADR-0026: kayıt kurumu anahtarı yok — kayıt sertifikası üretilmedi (npm run pki)");
    return;
  }
  const regSigner = await signer(ref);
  // ADR-0026 K5 (0.6.0): yakın alan için aynı yükün CBOR biçimi (`rc-wrp+cwt`, ETSI TS 119 475 §5.2.3) — okuyucu
  // `requestInfo.euWrprc` ile gönderir
  const regRaw = (await resolvedSigner(ref)).signer;
  const regChain = [pemToDer(readFileSync(resolve(PKI, `${ref}.cert.pem`), "utf8"))];
  const { items, skipped } = buildWrprcPayloads(tl, {
    now,
    orgIdOf: (dns) => orgIdByDns.get(String(dns).toLowerCase()),
    registryUri: String(nl?.list_url ?? `https://trust.tamga.network/tl-${cc.toLowerCase()}.jws`),
  });
  for (const w of skipped) console.warn(`[uyarı] ADR-0026 kayıt sertifikası üretilmedi: ${w}`);
  // ADR-0068: politika kimliği + durum listesi girdisi (ayar yalnız kayıt defterinde varsa; yoksa alanlar eklenmez)
  const pol = wrprcPolicy(lotlSrc, cc, nl);
  if (pol) {
    for (const it of items)
      it.payload = { ...it.payload, policy_id: [...pol.policy_id], certificate_policy: pol.certificate_policy };
    const r = assignWrprcStatus(readWrprcState(pol), items, now);
    for (const p of r.blocked)
      console.warn(`[uyarı] ADR-0068: ${p} elle iptal edildi — içerik değişmeden yeniden verilmez`);
    for (const e of r.revoked) changelog(`wrprc-status: idx ${e.idx} (${e.path}) REVOKED — ${e.reason}`);
    const out = [];
    for (const it of items) {
      const idx = r.idxOf.get(it.path);
      if (idx === undefined) continue;
      it.payload = withPolicyAndStatus(it.payload, pol, idx);
      out.push(it);
    }
    items.splice(0, items.length, ...out);
    await publishWrprcStatus(r.state, pol, regSigner, now);
  }
  const index = [];
  for (const it of items) {
    const jwt = await signJson(regSigner, it.payload, wrprcHeader(now));
    mkdirSync(dirname(resolve(DIST, it.path)), { recursive: true });
    writeAtomic(resolve(DIST, it.path), jwt);
    const cwtPath = it.path.replace(/\.jwt$/, ".cwt");
    const cwt = await signWrprcCwt({
      payload: it.payload,
      x5chain: regChain,
      sign: (tbs) => regRaw.sign(tbs),
    });
    writeFileSync(resolve(DIST, cwtPath), cwt);
    const { payload, ...meta } = it;
    index.push({ ...meta, cwt_path: cwtPath, exp: new Date(payload.exp * 1000).toISOString() });
  }
  mkdirSync(out, { recursive: true });
  writeAtomic(resolve(out, "index.json"), JSON.stringify({ generated_at: iso(now), items: index }, null, 2) + "\n");
}

/** Kaynaktaki kök CA kayıtları → imzalı liste kayıtları (`ca_id` listenin ülke koduyla; SPEC-ID-0002). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildRootCas(tlSrc: any, cc: string): any[] {
  return (tlSrc.root_cas as Array<Record<string, unknown>>).map((r: Record<string, unknown>) => {
    // ADR-0066 TX2 / SPEC-ID-0002 §8.1: kök CA'nın hizmet türü nitelikli (QC) iddiası taşımaz — ETSI `Svctype/CA/PKC`
    if (/QC|granted|recognisedatnationallevel/i.test(String(r.service_type ?? "")))
      throw new Error(
        `root_cas ${String(r.cert)}: service_type ${String(r.service_type)} nitelikli iddia taşır (ADR-0066 TX2)`,
      );
    const c = cert(r.cert as string);
    // hesaplanan alan (`ca_id`) kaynaktan alınmaz: kaynaktaki aynı adlı alan atılır, ezemez (CI3 ile aynı kural; izin listesi ayrıca reddeder)
    const { cert: _c, ca_id: _id, ...rest } = r;
    return { ca_id: computeCaId(cc, c.der), ...rest, cert_fingerprint_sha256: c.fp, cert_pem: c.pem.trim() };
  });
}
/** Kaynaktaki kök CA adı → `ca_id` (aynı listenin kökleri). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function caIdMap(tlSrc: any, rootCas: Array<{ ca_id: string }>): Map<string, string> {
  return new Map<string, string>(tlSrc.root_cas.map((r: { cert: string }, i: number) => [r.cert, rootCas[i].ca_id]));
}
/** Kaynaktaki kurum kayıtları → imzalı liste kayıtları (`issuer_id` listenin ülke koduyla; SPEC-ID-0002, ADR-0093 UL1). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildIssuers(sourceIssuers: any[], cc: string, caIdByRef: Map<string, string>): any[] {
  return sourceIssuers.map((r: Record<string, unknown>) => {
    const c = cert(r.cert as string);
    const {
      cert: _c,
      status_cert,
      parent_ca,
      schema_authorizations,
      ...rest
    } = r as Record<string, unknown> & {
      status_cert?: string;
      parent_ca: string;
      schema_authorizations: Array<{ vct: string; [k: string]: unknown }>;
      delegate_keys?: Array<Record<string, unknown>>;
    };
    // S11: iptal listesi ayrı anahtarla imzalanır; doğrulayıcı imzacıyı bu kayıtla eşler (sahte liste HTTPS'e güvenmeden reddedilir)
    const statusKey = status_cert
      ? [{ fingerprint_sha256: cert(status_cert).fp, purpose: "status_list", status: "ACTIVE" }]
      : [];
    delete (rest as Record<string, unknown>).issuer_id; // hesaplanan alan kaynaktan alınmaz (ezilemez; izin listesi ayrıca reddeder)
    return {
      issuer_id: computeIssuerId(cc, c.der),
      ...rest,
      ...(statusKey.length ? { delegate_keys: [...((rest.delegate_keys as unknown[]) ?? []), ...statusKey] } : {}),
      parent_ca_id: caIdByRef.get(parent_ca),
      cert_fingerprint_sha256: c.fp,
      // ADR-0024 K2: yetki türü sınıftan
      entitlements: (rest.entitlements as string[] | undefined) ?? issuerEntitlements(String(rest.class)),
      schema_authorizations: schema_authorizations.map(({ vct, ...a }) => ({
        schema_id: computeSchemaId(vct),
        vct,
        ...a,
      })),
    };
  });
}

/**
 * ADR-0093 K3: kayıt klasöründeki öteki ülke listeleri (`tl-<cc>.source.json`, ana liste dışında). Her biri LOTL'daki kendi ETKİN
 * yerinin imzacısıyla imzalanır (SPEC-TRUST-0001 TL7); doğrulayıcı kaydı taşımaz (kayıt sertifikaları ve erişim sertifikası işleri
 * kayıt makamı olan ana listededir). Ana listeyle aynı denetimlerden geçer: bilinmeyen alan (TL11), işletmeci (TL1), kayıt verisi
 * (ADR-0024). UL3: yalnız sandbox — gerçek ağda bir ülkenin listesi ancak o ülkeyle anlaşmayla açılır. Hiçbir dosya YAZMAZ: bütün
 * denetimler ana liste imzalanmadan önce biter (yarım yayın yok); listeler ana listeden sonra, LOTL'dan önce yazılır.
 */
interface SecondaryList {
  cc: string;
  version: number;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  rootCas: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  issuers: any[];
  caIdByRef: Map<string, string>;
  /** imzalanıp yazılacak liste ve imzacısı (ana liste yazıldıktan sonra, LOTL'dan önce) */
  tl: Record<string, unknown>;
  /** imza anahtarı denetimler sırasında yüklenir: eksik anahtar hiçbir liste yazılmadan yayını durdurur */
  sign: Awaited<ReturnType<typeof signer>>;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function prepareSecondaryLists(lotlSrc: any, primaryCc: string, now: Date): Promise<SecondaryList[]> {
  const out: SecondaryList[] = [];
  const files = readdirSync(REG)
    .map((f) => /^tl-([a-z]{2})\.source\.json$/.exec(f))
    .filter((m): m is RegExpExecArray => !!m && m[1].toUpperCase() !== primaryCc)
    .sort((a, b) => a[1].localeCompare(b[1]));
  for (const m of files) {
    if (ENVIRONMENT !== "sandbox")
      throw new Error(
        `ADR-0093 UL3: ${m[0]} — gerçek ağda bir ülkenin listesi ancak o ülkeyle anlaşmayla açılır (önce ADR ve onay kaydı)`,
      );
    const tlSrc = readJson(resolve(REG, m[0]));
    const cc = String(tlSrc.state_code);
    if (cc !== m[1].toUpperCase()) throw new Error(`${m[0]}: state_code ${cc} dosya adıyla uyuşmuyor`);
    const slot = (lotlSrc.national_lists as Array<Record<string, unknown>>).find((n) => n.state_code === cc);
    const signers = (slot?.signing_certs as string[] | undefined) ?? [];
    if (slot?.status !== "ACTIVE" || !signers.length)
      throw new Error(`ADR-0093: ${m[0]} var ama LOTL'da ${cc} için imzacılı ETKİN yer yok`);
    // TL7: her ülke listesinin kendi imzacısı — sertifika parmak iziyle (adla değil) LOTL imzacıları ve öteki bütün yerlerin
    // (ana liste dahil) imzacılarıyla karşılaştırılır
    const foreign = new Map<string, string>();
    for (const o of lotlSrc.national_lists as Array<Record<string, unknown>>)
      if (o.state_code !== cc)
        for (const n of (o.signing_certs as string[] | undefined) ?? []) foreign.set(cert(n).fp, String(o.state_code));
    for (const n of (lotlSrc.anchor_signing_certs as string[]) ?? []) foreign.set(cert(n).fp, "LOTL");
    for (const n of signers) {
      const who = foreign.get(cert(n).fp);
      if (who === "LOTL")
        throw new Error(`ADR-0093 K3: ${cc} listesi LOTL imzacısıyla imzalanamaz — kendi imzacısı olmalı (TL7)`);
      if (who)
        throw new Error(
          `ADR-0093 K3: ${cc} listesinin imzacısı ${who} yerinin de imzacısı — kendi imzacısı olmalı (TL7)`,
        );
    }
    // UL3: temsili yer devlet katılımı olmadığını işletici alanında yazar
    const onBehalf = String((tlSrc.operator as { on_behalf_of?: unknown } | undefined)?.on_behalf_of ?? "");
    if (!/no participation/i.test(onBehalf))
      throw new Error(
        `ADR-0093 UL3: ${m[0]} operator.on_behalf_of devlet katılımı olmadığını yazmalı ("no participation …")`,
      );
    if ((tlSrc.relying_parties ?? []).length)
      throw new Error(`ADR-0093 K3: ${m[0]} doğrulayıcı kaydı taşıyamaz — doğrulayıcılar kayıt makamı olan listede`);
    const fieldProblems = tlSourceFieldProblems(tlSrc);
    if (fieldProblems.length)
      throw new Error(`SPEC-TRUST-0001 TL11: ${m[0]} kayıt kaynağında bilinmeyen alan — ${fieldProblems.join("; ")}`);
    const tl1 = listOperatorProblems([[`tl-${cc.toLowerCase()} operator`, tlSrc.operator]]);
    if (tl1.length) throw new Error(`SPEC-TRUST-0001 TL1: ${tl1.join("; ")}`);
    const rootCas = buildRootCas(tlSrc, cc);
    const caIdByRef = caIdMap(tlSrc, rootCas);
    const issuers = buildIssuers(tlSrc.issuers, cc, caIdByRef);
    const reg = checkRegistrations([], issuers);
    if (reg.errors.length) throw new Error(`ADR-0024: ${m[0]} eksik kayıt verisi — ${reg.errors.join("; ")}`);
    const prev = await prevPublished(`tl-${cc.toLowerCase()}`, signers);
    const tl = {
      list_format_version: tlSrc.list_format_version,
      list_type: "trusted_list",
      environment: "sandbox",
      state_code: cc,
      version: prev.version + 1,
      issued_at: iso(now),
      next_update: iso(plusDays(now, tlSrc.next_update_days)),
      previous_version_hash: prev.hash,
      operator: tlSrc.operator,
      root_cas: rootCas,
      issuers,
      relying_parties: [],
      national_schemas: tlSrc.national_schemas ?? [],
    };
    out.push({ cc, version: tl.version, rootCas, issuers, caIdByRef, tl, sign: await signer(signers[0]) });
  }
  return out;
}

async function build() {
  mkdirSync(DIST, { recursive: true });
  const now = new Date();
  const lotlSrc = readJson(resolve(REG, "lotl.source.json"));
  const schemasIndex = existsSync(SCHEMAS_INDEX)
    ? (readJson(SCHEMAS_INDEX) as Array<{
        vct: string;
        schema_id: string;
        metadata_url: string;
        content_hash: string;
        content_hashes?: string[];
        layer: string;
        status: string;
      }>)
    : [];
  if (schemasIndex.length === 0) throw new Error("packages/schemas/dist/index.json yok — önce `npm run schemas:build`");

  // ---- tl-tr
  const tlSrc = readJson(resolve(REG, "tl-tr.source.json"));
  const cc: string = tlSrc.state_code;
  // ADR-0070 OP2: geçici işletmeci tek değerden; kendi kayıtları ve liste işletmecisi adı yayından önce denetlenir
  // Değer dosyası yoksa denetim sessizce ATLANMAZ (0.8.3): gerçek ağda yayın durur; sandbox istisnası açık koşula bağlı
  // (source-checks.ts `missingOperatorConfigProblems`).
  const listOperators: Array<[string, unknown]> = [
    ["tl operator", tlSrc.operator],
    ["lotl operator", lotlSrc.operator],
  ];
  const provisionalFile = resolve(REG, "provisional-operator.json");
  // Sandbox'ta ad kuralı değer dosyası olsa da geçerlidir: gerçek ağın adıyla sandbox listesi yayımlanmaz (OP2).
  const po = existsSync(provisionalFile)
    ? [
        ...checkProvisionalOperator(readJson(provisionalFile) as ProvisionalOperator, {
          tlOperator: tlSrc.operator,
          lotlOperator: lotlSrc.operator,
          issuers: tlSrc.issuers,
          relyingParties: tlSrc.relying_parties,
        }),
        ...(ENVIRONMENT === "sandbox" ? missingOperatorConfigProblems("sandbox", listOperators) : []),
      ]
    : missingOperatorConfigProblems(ENVIRONMENT, listOperators);
  if (po.length) throw new Error(`ADR-0070: geçici işletmeci — ${po.join("; ")}`);
  // TL1: liste işletmecisi (ülke listesi, LOTL ve LOTL'daki etkin ülke slotları) liste aşamasında `provisional`, `on_behalf_of` dolu
  const tl1 = listOperatorProblems([
    ...listOperators,
    ...(lotlSrc.national_lists as Array<Record<string, unknown>>)
      .filter((n) => n.operator !== undefined)
      .map((n): [string, unknown] => [`lotl national_lists ${String(n.state_code)} operator`, n.operator]),
  ]);
  if (tl1.length) throw new Error(`SPEC-TRUST-0001 TL1: ${tl1.join("; ")}`);
  // ADR-0041: sandbox'ta kendi kendine açılmış test kurumları kaynağa eklenir (gece sıfırlamasında klasörle birlikte silinir — TI5)
  const sourceIssuers: typeof tlSrc.issuers = [...tlSrc.issuers, ...selfIssuers()];
  // TL11: imzalı listeye yalnız bilinen alanlar girer — kaynaktaki bilinmeyen alan sessizce yayımlanmaz, yayın durur. Hesaplanan
  // alanlar (issuer_id, ca_id, rp_id, client_id, parmak izleri; ADR-0034 CI3) izin listesinde olmadığından kaynakta yazılamaz.
  const unknownFields = [...tlSourceFieldProblems(tlSrc, selfIssuers()), ...lotlSourceFieldProblems(lotlSrc)];
  if (unknownFields.length)
    throw new Error(`SPEC-TRUST-0001 TL11: kayıt kaynağında bilinmeyen alan — ${unknownFields.join("; ")}`);
  // ADR-0075 RO5: `dns_name` kaynakta tek ve liste biçiminde (harf büyüklüğü ve sondaki nokta sayılmadan yinelenemez)
  const rpNames = relyingPartyNameProblems(tlSrc.relying_parties);
  if (rpNames.length) throw new Error(`ADR-0075 RO5: ${rpNames.join("; ")}`);
  // ADR-0110 K6: kullanımın aracısı kökteki listede, kökteki her aracı en az bir kullanımda — tutarsız kaynak yayımlanmaz
  const viaProblems = intermediaryUseProblems(tlSrc.relying_parties as Array<Record<string, unknown>>, new Date());
  if (viaProblems.length) throw new Error(`ADR-0110 K6: ${viaProblems.join("; ")}`);
  // ADR-0102 LR1/LR3: doğrulayıcı yalnız kayıt makamı rolü etkin ülkenin listesine yazılır — yükleyicinin reddedeceği liste
  // yayımlanmaz (öteki ülke listeleri zaten doğrulayıcı taşıyamaz, `prepareSecondaryLists`)
  const registrar = registrarRoleProblems(lotlSrc, cc, tlSrc.relying_parties);
  if (registrar.length) throw new Error(`ADR-0102 LR1: ${registrar.join("; ")}`);
  // ADR-0024 K5 eki (2026-11-24): kimlik numarası türleri AB listesinden ya da ulusal biçimde; nitelikli/PID yetkisi gerçek ağda yok
  const regProblems = registrationValueProblems(
    tlSrc.relying_parties as Array<Record<string, unknown>>,
    sourceIssuers as Array<Record<string, unknown>>,
    ENVIRONMENT,
  );
  if (regProblems.length) throw new Error(`ADR-0024 K5: ${regProblems.join("; ")}`);
  const rootCas = buildRootCas(tlSrc, cc);
  const caIdByRef = caIdMap(tlSrc, rootCas);
  const issuers = buildIssuers(sourceIssuers, cc, caIdByRef);
  orgIdByDns.clear();
  const rps = tlSrc.relying_parties.map((r: Record<string, unknown>) => {
    const c = cert(r.access_cert as string);
    const { access_cert: _a, dns_name, ...rest } = r;
    // ADR-0034: kalıcı kimlik = erişim sertifikasının SAN'ındaki alan adı; OpenID4VP client_id = x509_hash (HAIP 1.0 §5)
    const dns = String(dns_name ?? "").toLowerCase();
    if (!dns) throw new Error(`relying_party ${String(r.access_cert)}: dns_name yok`);
    const san = new X509Certificate(c.der).subjectAltName ?? "";
    if (
      !san
        .split(",")
        .map((x) => x.trim())
        .includes(`DNS:${dns}`)
    )
      throw new Error(`relying_party ${dns}: alan adı erişim sertifikasının SAN'ında yok`);
    // ADR-0058 AC1 (ETSI TS 119 411-8 GEN-6.6.1-07): etkin doğrulayıcının erişim sertifikası SAN'da iletişim bilgisi taşır
    if (ENVIRONMENT !== "sandbox" && r.status === "ACTIVE" && !/(^|,\s*)(URI|email):/.test(san))
      console.warn(
        `[uyarı] ADR-0058 AC1: ${dns} erişim sertifikasının SAN'ında iletişim bilgisi yok (pki-issue --contact-uri ile yeniden verin)`,
      );
    // AU23: AB cüzdanları yasal adı sertifikanın O'sundan okur — kayıttaki legal_name ile aynı olmalı (uyarı; yayın durmaz)
    const nameProblem = accessCertNameProblem(
      dns,
      r.legal_name,
      new PecX509(Buffer.from(c.der)).subjectName.getField("O"),
    );
    if (nameProblem) console.warn(`[uyarı] ${nameProblem}`);
    // ADR-0026 K3: kayıt sertifikası erişim sertifikasındaki kurum kimlik numarasına bağlanır (writeWrprcs denetler)
    orgIdByDns.set(dns, certOrgIdentifier(c.der));
    // ADR-0034 CI3: `client_id` (ve `rp_id`) yayıncının sertifikadan hesapladığı değerdir — kaynak kaydındaki aynı adlı alan
    // listeye taşınmaz, hesaplananı ezemez (0.8.3; önce `...rest` hesaplanan alanlardan sonra yayılıyordu). Kaynakta bu alanlar
    // ayrıca reddedilir (TL11 izin listesi).
    const { rp_id: _r, client_id: _ci, access_cert_fingerprint_sha256: _f, ...fields } = rest;
    return {
      rp_id: computeRpId(cc, c.der),
      client_id: x509HashClientId(c.der),
      dns_name: dns,
      ...fields,
      access_cert_fingerprint_sha256: c.fp,
    };
  });
  // ADR-0024 K5: yeni kayıtlarda eksik zorunlu alan → yayın durur; eski kayıtlar için uyarı
  const reg = checkRegistrations(rps, issuers);
  if (reg.errors.length) throw new Error(`ADR-0024: eksik kayıt verisi — ${reg.errors.join("; ")}`);
  for (const w of reg.warnings) console.warn(`[uyarı] ADR-0024 kayıt verisi eksik (pilot öncesi tamamlanmalı): ${w}`);
  // ADR-0069: kapı grupları — tek kimlik, etkin grupta kurum + politika (Tamga Verify anahtarı kurum adına buna göre verir)
  const tg = checkTerminalGroups(rps, issuers, now);
  if (tg.length) throw new Error(`ADR-0069: terminal_groups — ${tg.join("; ")}`);
  // Önceki yayımlanmış sürümler imzalı `.jws`'den, kaynağın andığı imzacılara karşı doğrulanarak okunur (prevPublished)
  const tlSlot = (lotlSrc.national_lists as Array<{ state_code: string; signing_certs?: string[] }>).find(
    (n) => n.state_code === cc,
  );
  const tlPrev = await prevPublished(`tl-${cc.toLowerCase()}`, tlSlot?.signing_certs ?? []);
  const lotlPrev = await prevPublished("lotl", (lotlSrc.anchor_signing_certs as string[]) ?? []);
  // TL2: önceki yayımlanmış sürümdeki bir kayıt (belge veren, doğrulayıcı, kapı grubu, kök CA, şema; LOTL'da ülke listesi kaydı,
  // cüzdan sağlayıcı, dış liste; kalan kayıtlarda kullanım, şema yetkisi, yetkili anahtar, durum geçmişi satırı — geçmiş satırları
  // içerikleriyle) yeni listede yoksa yayın durur; bu sürüm geçişine yazılmış onaylı çıkarma kaydı (removals.json) varsa
  // yayımlanır ve CHANGELOG'a adsız satır yazılır (removals.ts). Sandbox'ta uygulanmaz (ADR-0041 TI5).
  const removalsFile = resolve(REG, "removals.json");
  const approvedRemovals = existsSync(removalsFile) ? readJson(removalsFile) : [];
  const networkSchemaIds = schemasIndex.filter((x) => x.layer === "NETWORK").map((x) => ({ schema_id: x.schema_id }));
  // ADR-0081 RR3: önceki imzalı listede ya da yeni kaynakta geçici işletmecinin kendi kaydı olmayan bir kurum varsa çıkarma
  // istisnası kapanmıştır (gerçek ağda değer dosyası zorunlu — yukarıdaki ADR-0070 denetimi; yoksa yayın zaten durdu)
  const poCfg =
    ENVIRONMENT !== "sandbox" && existsSync(provisionalFile)
      ? (readJson(provisionalFile) as ProvisionalOperator)
      : null;
  const participants = poCfg
    ? participantRecords(
        [tlPrev.list as never, { issuers: tlSrc.issuers, relying_parties: tlSrc.relying_parties }],
        (r) => isOwn(poCfg, r),
      )
    : [];
  const removalLines =
    ENVIRONMENT === "sandbox"
      ? []
      : [
          removalChangelogLine(
            `tl-${cc.toLowerCase()}`,
            // geçerlilik karşılaştırması önceki imzalı listenin `issued_at`'ına göredir (removals.ts, 0.8.4)
            removedRecords(tlPrev.list, {
              root_cas: rootCas,
              issuers,
              relying_parties: rps,
              national_schemas: tlSrc.national_schemas,
            }),
            approvedRemovals,
            tlPrev,
            participants,
          ),
          // LOTL şemaları katalogdan yeniden kurulur: katalogdan kalkan şema listeden de sessizce kalkmasın
          removalChangelogLine(
            "lotl",
            removedRecords(lotlPrev.list as never, {
              schemas: networkSchemaIds,
              national_lists: lotlSrc.national_lists,
              wallet_providers: lotlSrc.wallet_providers,
              external_lists: lotlSrc.external_lists,
            }),
            approvedRemovals,
            lotlPrev,
            participants,
          ),
        ].filter((l): l is string => l !== null);
  const tl = {
    list_format_version: tlSrc.list_format_version,
    list_type: "trusted_list",
    ...(ENVIRONMENT === "sandbox" ? { environment: "sandbox" } : {}),
    state_code: cc,
    version: tlPrev.version + 1,
    issued_at: iso(now),
    next_update: iso(plusDays(now, tlSrc.next_update_days)),
    previous_version_hash: tlPrev.hash,
    operator: tlSrc.operator,
    root_cas: rootCas,
    issuers,
    relying_parties: rps,
    national_schemas: tlSrc.national_schemas,
  };
  // ADR-0093: öteki ülke listeleri — denetimler ana liste imzalanmadan ÖNCE (yarım yayın yok); yazım ana listeden sonra, LOTL'dan önce (K6)
  const secondary = await prepareSecondaryLists(lotlSrc, cc, now);
  // ADR-0093 UL1: aynı kurum sertifikası iki ülkenin listesinde olamaz (doğrulayıcı onu belirsiz sayıp reddeder)
  {
    const seenFp = new Map<string, string>();
    const all: Array<[string, Array<{ slug: string; cert_fingerprint_sha256: string }>]> = [
      [cc, issuers],
      ...secondary.map((x): [string, Array<{ slug: string; cert_fingerprint_sha256: string }>] => [x.cc, x.issuers]),
    ];
    for (const [scc, list] of all)
      for (const i of list) {
        const other = seenFp.get(i.cert_fingerprint_sha256);
        if (other && other !== scc)
          throw new Error(`ADR-0093 UL1: ${i.slug} sertifikası hem ${other} hem ${scc} listesinde`);
        seenFp.set(i.cert_fingerprint_sha256, scc);
      }
  }
  // her ETKİN ülke yerinin bu yayında listesi olmalı (dosyasız yer her şeyi UNKNOWN yapar — ADR-0093 K6)
  {
    const built = new Set([cc, ...secondary.map((x) => x.cc)]);
    const orphan = (lotlSrc.national_lists as Array<{ state_code: string; status: string }>)
      .filter((n) => n.status === "ACTIVE" && !built.has(n.state_code))
      .map((n) => n.state_code);
    if (orphan.length)
      throw new Error(`ADR-0093 K6: LOTL'da ETKİN ama kaynağı olmayan ülke listesi: ${orphan.join(", ")}`);
  }
  const caIdByState = new Map<string, Map<string, string>>([
    [cc, caIdByRef],
    ...secondary.map((x): [string, Map<string, string>] => [x.cc, x.caIdByRef]),
  ]);
  // ADR-0087 AR3: iptal planı liste imzalanmadan ÖNCE (etkin kayıt iptal edilmiş sertifikayı gösteriyorsa hiçbir şey yayımlanmaz)
  const crlPlan = planAccessCrls(tlSrc.relying_parties, lotlSrc, cc, now);
  const s = await signer();
  writeVersioned(`tl-${cc.toLowerCase()}`, tl, await signJson(s, tl));
  await writeWrprcs(tl, lotlSrc, cc, now);
  if (crlPlan) await writeAccessCrls(crlPlan, now);
  for (const x of secondary) writeVersioned(`tl-${x.cc.toLowerCase()}`, x.tl, await signJson(x.sign, x.tl));
  // ADR-0036 (yalnız sandbox kaynağında bulunur): kayıt defterinin kendi barındırdığı dış liste kaynakları (ör. OpenID uyum
  // öz-testi için test PID sağlayıcısının imzalı LoTE'si) yayına kopyalanır; `external-fetch` onları yayın adresinden çekip
  // LOTL'daki sabit imzacıya karşı doğrular (kopya doğrulanmadan kullanılmaz)
  const extSrc = resolve(REG, "external-src");
  if (existsSync(extSrc)) {
    mkdirSync(resolve(DIST, "external-src"), { recursive: true });
    for (const f of readdirSync(extSrc))
      if (/^[a-z0-9-]+\.(jws|xml)$/.test(f))
        writeAtomic(resolve(DIST, "external-src", f), readFileSync(resolve(extSrc, f), "utf8"));
  }
  await writePidProviderLists(lotlSrc, now);

  // ---- lotl
  // Şema kayıt zamanı KALICIDIR: önceki yayımlanmış LOTL'dan (imzalı `lotl.jws`, imzası doğrulanmış — imzasız `lotl.json` kopyadan
  // değil), yoksa ilk şema çapasından (D8: çapa = kayıt anı); yeni şema → şimdi.
  // Aksi hâlde her build "since = now" üretir ve eski belgeler C2'de (iat < since) düşer — sahne 10'da bulundu.
  const prevLotlSchemas = ((lotlPrev.list?.schemas as unknown[] | undefined) ?? []) as Array<{
    schema_id: string;
    registered_at: string;
    status_history: unknown[];
  }>;
  // TL9: ilk şema çapası arşive taşınmış olabilir → tam zincir (kontrol noktaları izlenir). Build başına bir kez okunur.
  const schemaAnchors: Array<{ schema_id: string; content_hash: string; ts: string }> = [];
  if (existsSync(ANCHORS_FILE()))
    for (const line of fullAnchorsJsonl().jsonl.split(/\r?\n/)) {
      if (!line.trim()) continue;
      try {
        const pl = JSON.parse(Buffer.from(line.split(".")[1], "base64url").toString("utf8"));
        if (pl.kind === "schema") schemaAnchors.push(pl);
      } catch {
        /* atla */
      }
    }
  const firstSchemaAnchor = (schemaId: string): string | null =>
    schemaAnchors.find((a) => a.schema_id === schemaId)?.ts ?? null;
  const schemaReg = (schemaId: string) => {
    const prev = prevLotlSchemas.find((x) => x.schema_id === schemaId);
    const at = prev?.registered_at ?? firstSchemaAnchor(schemaId) ?? iso(now);
    return { registered_at: at, status_history: prev?.status_history ?? [{ status: "ACTIVE", since: at }] };
  };
  const national = lotlSrc.national_lists.map((n: Record<string, unknown>) => {
    const { signing_certs, xml_signing_certs, roles, ...rest } = n as Record<string, unknown> & {
      signing_certs?: string[];
      xml_signing_certs?: string[];
      roles?: Record<string, Record<string, unknown>>;
    };
    const out: Record<string, unknown> = { ...rest };
    // ADR-0066 (uygulama notu 0.7.4): JSON imzacıları `signing_keys`, ETSI XML imzacıları `xml_signing_keys` — kümeler ayrı.
    // tslSigning EKU'lu sertifika JSON imzacısı olamaz (yükleyici reddeder); XML imzacısı o EKU'yu taşır (§5.7.1, gerçek ağda zorunlu).
    for (const n of signing_certs ?? [])
      if (hasTslSigningEku(cert(n).der))
        throw new Error(
          `ADR-0066: ${n} ETSI XML liste imzacısı (EKU tslSigning) — signing_certs'e değil xml_signing_certs'e konur`,
        );
    if (signing_certs) out.signing_keys = signing_certs.map((n) => keyEntry(n));
    if (xml_signing_certs?.length) {
      for (const n of xml_signing_certs) {
        if (signing_certs?.includes(n)) throw new Error(`ADR-0066: ${n} hem signing_certs hem xml_signing_certs'te`);
        if (!hasTslSigningEku(cert(n).der)) {
          const m = `ADR-0066: xml_signing_certs ${n} EKU id-tsl-kp-tslSigning taşımıyor (TS 119 612 §5.7.1)`;
          if (ENVIRONMENT === "production") throw new Error(m);
          console.warn(`[uyarı] ${m}`);
        }
      }
      out.xml_signing_keys = xml_signing_certs.map((n) => keyEntry(n));
    }
    if (roles) {
      out.roles = Object.fromEntries(
        Object.entries(roles).map(([k, v]) => {
          if (v.cert) {
            const { cert: cref, ...rv } = v;
            // ADR-0093: kök CA kimliği yerin ülkesiyle (aynı kök iki ülkede iki ayrı ca_id)
            const caId = (caIdByState.get(String(n.state_code)) ?? caIdByRef).get(cref as string);
            if (!caId) throw new Error(`lotl ${n.state_code} ${k}: ${cref} o ülke listesinin kök CA'ları arasında yok`);
            return [k, { ...rv, ca_id: caId }];
          }
          // ADR-0026 K1: kayıt kurumu anahtarı (WRPRC imzası) parmak iziyle yayınlanır
          if (Array.isArray(v.signing_certs)) {
            // ADR-0068: `wrprc` (politika + durum listesi ayarı) yayıncının iç ayarıdır, LOTL'e girmez
            const { signing_certs: sc, wrprc: _w, ...rv } = v;
            return [k, { ...rv, signing_keys: (sc as string[]).map((n) => keyEntry(n)) }];
          }
          // ADR-0087: `crl` (erişim sertifikası iptal listesi ayarı) yayıncının iç ayarıdır, LOTL'e girmez
          const { crl: _crl, ...rv } = v;
          return [k, rv];
        }),
      );
    }
    return out;
  });
  const lotl = {
    list_format_version: lotlSrc.list_format_version,
    list_type: "lotl",
    ...(ENVIRONMENT === "sandbox" ? { environment: "sandbox" } : {}),
    version: lotlPrev.version + 1,
    issued_at: iso(now),
    next_update: iso(plusDays(now, lotlSrc.next_update_days)),
    previous_version_hash: lotlPrev.hash,
    operator: lotlSrc.operator,
    catalogue: lotlSrc.catalogue,
    anchor_signing_keys: (lotlSrc.anchor_signing_certs as string[]).map((n) => keyEntry(n)),
    national_lists: national,
    schemas: schemasIndex
      .filter((x) => x.layer === "NETWORK")
      .map((x) => ({
        schema_id: x.schema_id,
        vct: x.vct,
        metadata_url: x.metadata_url,
        content_hash: x.content_hash,
        content_hashes: x.content_hashes ?? [x.content_hash],
        layer: "NETWORK",
        governance: "provisional-operator",
        status: "ACTIVE",
        ...schemaReg(x.schema_id),
      })),
    eaa_categories: lotlSrc.eaa_categories,
    wallet_providers: (lotlSrc.wallet_providers as Array<Record<string, unknown>>).map((w) => {
      // lote_supply_point / solutions[].lote_service_name yalnız LoTE çıktısı içindir; LoTL JSON'a girmez
      const {
        wua_signing_certs,
        lote_supply_point: _sp,
        ...rest
      } = w as Record<string, unknown> & {
        wua_signing_certs: string[];
      };
      const solutions = (rest.solutions as Array<Record<string, unknown>> | undefined)?.map(
        ({ lote_service_name: _n, ...s }) => s,
      );
      return {
        ...rest,
        ...(solutions ? { solutions } : {}),
        wua_signing_keys: wua_signing_certs.map((n) =>
          keyEntry(n, { sharedWalletProvider: rest.provider_id as string }),
        ),
      };
    }),
    pid_providers: lotlSrc.pid_providers,
    // ADR-0032 ZK2: kabul edilen sıfır bilgi ispatı devreleri (Longfellow combined_hash + dosya özeti)
    ...(lotlSrc.zk_circuits ? { zk_circuits: lotlSrc.zk_circuits } : {}),
    // ADR-0036 federasyon: dış listeler (adres + sabit imzacı + kapsam + onay kaydı). Eksik/yer tutuculu kayıt yayını durdurur.
    ...(lotlSrc.external_lists?.length ? { external_lists: externalListsFrom(lotlSrc.external_lists) } : {}),
  };
  writeVersioned("lotl", lotl, await signJson(s, lotl));

  // ---- keys/ (ilan) + şema çapaları
  mkdirSync(resolve(DIST, "keys"), { recursive: true });
  const rootFps = {
    note: "LOTL signing certificate fingerprints — the same values are published at tamga.network/trust-anchor and in the Trust Framework.",
    lotl_signing_keys: (lotlSrc.anchor_signing_certs as string[]).map((n) => keyEntry(n)),
    national_root_cas: [rootCas, ...secondary.map((x) => x.rootCas)]
      .flat()
      .map((r: { ca_id: string; legal_name: string; cert_fingerprint_sha256: string }) => ({
        ca_id: r.ca_id,
        legal_name: r.legal_name,
        cert_fingerprint_sha256: r.cert_fingerprint_sha256,
      })),
  };
  writeFileSync(resolve(DIST, "keys", "root-fingerprints.json"), JSON.stringify(rootFps, null, 2) + "\n");
  // Yalnız listenin gerçekten andığı sertifikalar ilan edilir (ADR-0042: gerçek ağda cüzdan sağlayıcı anahtarı yok — RESERVED
  // kayıt boş `wua_signing_certs`). Sandbox test cüzdan sağlayıcısı (TAMGA-SANDBOX-TEST-WP) `wallet-provider`'ı anar.
  const published = new Set<string>([
    ...(lotlSrc.anchor_signing_certs as string[]),
    ...(tlSrc.root_cas as Array<{ cert: string }>).map((r) => r.cert),
    ...(tlSrc.relying_parties as Array<{ access_cert: string }>).map((r) => r.access_cert),
    ...(lotlSrc.wallet_providers as Array<{ wua_signing_certs?: string[] }>).flatMap((w) => w.wua_signing_certs ?? []),
    // ADR-0097 K3: kayıt kurumu imzacı sertifikaları da ilan edilir (LOTL'de parmak izleri var; sertifika `keys/` altında)
    ...((lotlSrc.national_lists ?? []) as Array<{ roles?: { registrar?: { signing_certs?: string[] } } }>).flatMap(
      (n) => n.roles?.registrar?.signing_certs ?? [],
    ),
  ]);
  for (const f of readdirSync(resolve(DIST, "keys")))
    if (f.endsWith(".cert.pem") && !published.has(f.slice(0, -".cert.pem".length)))
      rmSync(resolve(DIST, "keys", f), { force: true });
  const wpOfCert = new Map<string, string>();
  for (const w of lotlSrc.wallet_providers as Array<{ provider_id: string; wua_signing_certs?: string[] }>)
    for (const n of w.wua_signing_certs ?? []) wpOfCert.set(n, w.provider_id);
  for (const n of published)
    writeFileSync(resolve(DIST, "keys", `${n}.cert.pem`), cert(n, { sharedWalletProvider: wpOfCert.get(n) }).pem);

  // ---- zk/ (ADR-0032): listedeki devre dosyaları `zk/<circuit_id>.zst` — cüzdanlar buradan indirir ve listedeki özetle
  // denetler. Kaynak: doğrulayıcı paketinin devreleri; özet tutmazsa yayın durur. Listede olmayan eski dosya silinir.
  {
    const circuitsDir = resolve(app, "..", "..", "packages", "verifier", "src", "zk", "circuits");
    const entries = (lotlSrc.zk_circuits ?? []) as Array<{ circuit_id: string; sha256: string }>;
    mkdirSync(resolve(DIST, "zk"), { recursive: true });
    const keep = new Set(entries.map((c) => `${c.circuit_id}.zst`));
    for (const f of readdirSync(resolve(DIST, "zk"))) if (!keep.has(f)) rmSync(resolve(DIST, "zk", f), { force: true });
    for (const c of entries) {
      if (!/^[0-9a-f]{64}$/.test(c.circuit_id)) throw new Error(`zk_circuits: geçersiz circuit_id ${c.circuit_id}`);
      const bytes = readFileSync(resolve(circuitsDir, `${c.circuit_id}.zst`));
      if (createHash("sha256").update(bytes).digest("hex") !== c.sha256)
        throw new Error(`zk_circuits: ${c.circuit_id} dosyasının özeti listedekiyle tutmuyor`);
      writeFileSync(resolve(DIST, "zk", `${c.circuit_id}.zst`), bytes);
    }
  }

  // ---- LoTE izdüşümü (ETSI TS 119 602; ARF OIA_15b) — kaynakta açıkken üretilir
  if (lotlSrc.lote?.enabled) await writeLotes(lotlSrc, tlSrc, cc, lotl.version, tl.version, now, s.certDer);

  // ---- ETSI TS 119 612 XML görünümü (ADR-0066, Accepted 2026-10-29) — varsayılan KAPALI: yalnız TAMGA_TL119612=1
  if (tl119612Enabled()) await writeTl119612(tl, lotl, tlSrc, lotlSrc, sourceIssuers, cc, now);

  // Şema çapaları: her yayımlanmış sürüm özeti bir kez (D8 kayıt anı; ADR-0010 K4 yeni küçük sürüm = yeni çapa)
  {
    const anchored = new Set<string>(schemaAnchors.map((a) => `${a.schema_id}|${a.content_hash}`));
    for (const x of schemasIndex)
      for (const h of x.content_hashes ?? [x.content_hash])
        if (!anchored.has(`${x.schema_id}|${h}`))
          await appendAnchor({ kind: "schema", schema_id: x.schema_id, vct: x.vct, content_hash: h });
  }
  for (const l of removalLines) changelog(l);
  const wps = (lotlSrc.wallet_providers as Array<{ provider_id: string; status: string }>)
    .map((w) => (w.status === "ACTIVE" ? w.provider_id : `${w.provider_id}(${w.status})`))
    .join(",");
  changelog(
    `build: lotl v${lotl.version}, tl-${cc.toLowerCase()} v${tl.version}${secondary.map((x) => `, tl-${x.cc.toLowerCase()} v${x.version}`).join("")}; issuers=${issuers.map((i: { slug: string; status: string }) => (i.status === "ACTIVE" ? i.slug : `${i.slug}(${i.status})`)).join(",")}; wallet_providers=${wps}; schemas=${schemasIndex.length}`,
  );
  console.log(
    JSON.stringify(
      {
        lotl: lotl.version,
        [`tl-${cc.toLowerCase()}`]: tl.version,
        issuers: issuers.map((i: { slug: string; issuer_id: string }) => ({ slug: i.slug, issuer_id: i.issuer_id })),
        root_cas: rootCas.map((r: { ca_id: string }) => r.ca_id),
      },
      null,
      2,
    ),
  );
}

type AnchorBody = Anchor extends infer A ? (A extends Anchor ? Omit<A, "seq" | "previous_hash" | "ts"> : never) : never;
/**
 * Süreçler arası kilit: birden fazla servis (issuer, kimlik servisi) aynı çapa günlüğüne yazar. Kilit olmadan
 * "oku → imzala → ekle" arasında başka süreç yazarsa seq/hash zinciri kırılır (2026-09-25 bulgusu). mkdir atomiktir;
 * 30 sn üstü kilit bayat sayılır. Bekleme ≤ 10 sn.
 */
async function withAnchorLock<T>(fn: () => Promise<T>): Promise<T> {
  return withDirLock("anchors.lock", fn);
}
/** Aynı kilit düzeni, başka bir ad için (ADR-0041: test kurumu kaydı + liste imzası tek seferde bir süreç). */
async function withDirLock<T>(name: string, fn: () => Promise<T>): Promise<T> {
  // tutulurken 5 sn'de bir tazelenir: uzun iş (derleme, arşivleme) sürerken kilit bayat sayılıp devralınmaz (dir-lock.ts)
  return withDirLockAt(resolve(DIST, name), fn);
}
const ANCHORS_FILE = () => resolve(DIST, "anchors.jsonl");
/** Günlük bu satır sayısını aşınca kontrol noktasıyla arşivlenir (TL12). Yükleme süresi satır sayısıyla doğrusal büyür. */
const ANCHORS_MAX_LINES = Number(process.env.TAMGA_ANCHORS_MAX_LINES ?? 500);
const anchorLines = (file: string) =>
  existsSync(file)
    ? readFileSync(file, "utf8")
        .split(/\r?\n/)
        .filter((l) => l.trim())
    : [];
const payloadOf = (line: string) => JSON.parse(Buffer.from(line.split(".")[1], "base64url").toString("utf8")) as Anchor;

/**
 * Çapa satırı ekler. Gövde bir fonksiyonsa kilit altında, günlüğün güncel dilimindeki yüklerle hesaplanır (ADR-0074 K4: liste
 * başına sayaç önceki satırdan türetilir; iki süreç aynı sayacı yazamaz).
 */
async function appendAnchor(body: AnchorBody | ((payloads: Anchor[]) => AnchorBody)) {
  return withAnchorLock(async () => {
    const file = ANCHORS_FILE();
    const lines = anchorLines(file);
    if (typeof body === "function") body = body(lines.map(payloadOf));
    const last = lines.at(-1);
    // seq = son satırın seq'i + 1 (satır sayısı DEĞİL: kontrol noktasından sonra satır sayısı seq'i vermez)
    const seq = last ? payloadOf(last).seq + 1 : 0;
    const prev = last ? sha256Tag(utf8(last)) : null;
    const payload = { seq, previous_hash: prev, ts: iso(new Date()), ...body } as Anchor;
    // İmzalamadan önce biçim denetimi: bozuk bir satır (eksik argüman, geçersiz tarih) günlüğe girerse yükleyici tüm güven
    // setini reddeder (CMP2 DUR) — hatayı, satırı yazmak isteyen komutta yakala
    const chk = AnchorSchema.safeParse(payload);
    if (!chk.success)
      throw new Error(
        `anchors: geçersiz çapa: ${chk.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`,
      );
    const s = await signer();
    const line = await signJson(s, payload);
    appendFileSync(file, line + "\n");
    // Ekleme tamamlandı; arşivleme ayrı adımdır. Arşivleme hatası eklenmiş çapayı geri almaz ve komutu düşürmez
    // (günlük geçerli kalır, bir sonraki eklemede ya da `trust:archive` ile yeniden denenir).
    if (lines.length + 1 > ANCHORS_MAX_LINES)
      try {
        await rotateAnchorsLocked();
      } catch (e) {
        console.warn(`[uyarı] anchors: arşivleme yapılamadı, sonra yeniden denenecek — ${(e as Error).message}`);
      }
    return payload;
  });
}

/**
 * TL12 — kontrol noktasıyla arşivleme (kilit alınmış olmalı). Mevcut satırların hepsi `archive/anchors-<from>-<to>.jsonl`
 * dosyasına taşınır (silinmez; tam geçmiş replay için durur), yeni günlüğün tek satırı imzalı kontrol noktası olur:
 * seq = son arşivlenen + 1, previous_hash = son arşivlenen satırın hash'i → zincir kesintisiz. Sonraki çapa bu satıra bağlanır.
 */
async function rotateAnchorsLocked() {
  const file = ANCHORS_FILE();
  const lines = anchorLines(file);
  if (lines.length < 2) return null;
  const first = payloadOf(lines[0]);
  const last = payloadOf(lines[lines.length - 1]);
  const pad = (n: number) => String(n).padStart(7, "0");
  const bytes = lines.join("\n") + "\n";
  mkdirSync(ARCHIVE, { recursive: true });
  // Ad çakışması: aynı içerik = yarıda kalmış önceki arşivleme (dosya yazıldı, kontrol noktası yazılamadı) → aynı dosya
  // yeniden kullanılır. Farklı içerik = günlük sıfırlanmış (sandbox gece sıfırlaması, seq yeniden 0) → ada zaman eki konur;
  // eski arşiv ezilmez.
  let name = `anchors-${pad(first.seq)}-${pad(last.seq)}.jsonl`;
  const existing = resolve(ARCHIVE, name);
  const reuse = existsSync(existing) && readFileSync(existing, "utf8") === bytes;
  if (existsSync(existing) && !reuse) name = `anchors-${pad(first.seq)}-${pad(last.seq)}-${Date.now()}.jsonl`;
  const archivePath = resolve(ARCHIVE, name);
  if (!reuse && existsSync(archivePath)) throw new Error(`anchors: arşiv zaten var: ${name}`);
  const state = snapshotOf(lines); // arşive gidecek satırların ürettiği son durum (yazmadan ÖNCE hesapla)
  if (!reuse) writeAtomic(archivePath, bytes);
  const payload: Anchor = {
    seq: last.seq + 1,
    previous_hash: sha256Tag(utf8(lines[lines.length - 1])),
    ts: iso(new Date()),
    kind: "checkpoint",
    archive: {
      file: `archive/${name}`,
      sha256: sha256Tag(utf8(bytes)),
      seq_from: first.seq,
      seq_to: last.seq,
      lines: lines.length,
    },
    state,
  };
  const s = await signer();
  const line = await signJson(s, payload);
  writeAtomic(file, line + "\n");
  changelog(`anchors: ${lines.length} lines (seq ${first.seq}–${last.seq}) → ${name}; checkpoint seq ${payload.seq}`);
  return payload;
}

/**
 * TL12 anlık durum: verilen günlük diliminin ürettiği son durum. Dilim durumlu bir kontrol noktasıyla başlıyorsa oradan devam
 * eder (arşiv okunmaz); durumsuz eski bir kontrol noktasıyla başlıyorsa tam zincir yeniden oynatılır.
 */
function snapshotOf(lines: string[]) {
  const status = new Map<string, Record<string, unknown>>();
  const schemas = new Map<string, Record<string, unknown>>();
  let src = lines;
  // ADR-0074 K4: yeni satır türlerinin son durumu (baştaki durumlu kontrol noktası dahil)
  let viewSrc = lines;
  const head = lines[0] ? payloadOf(lines[0]) : null;
  if (head?.kind === "checkpoint") {
    if (head.state) {
      for (const r of head.state.status_lists) status.set(r.list_id, r);
      for (const r of head.state.schemas) schemas.set(r.schema_id, r);
      src = lines.slice(1);
    } else
      viewSrc = src = fullAnchorsJsonl()
        .jsonl.split(/\r?\n/)
        .filter((l) => l.trim()); // eski biçim: tam zincirden kur
  }
  const views = viewSnapshotOf(viewSrc.map(payloadOf));
  for (const l of src) {
    const a = payloadOf(l);
    if (a.kind === "status_list") {
      const prev = status.get(a.list_id) as { list_version?: number } | undefined;
      if (!prev || a.list_version > (prev.list_version ?? -1))
        status.set(a.list_id, {
          list_id: a.list_id,
          issuer_id: a.issuer_id,
          list_uri: a.list_uri,
          content_hash: a.content_hash,
          list_version: a.list_version,
          published_at: a.published_at,
          seq: a.seq,
          ...(a.bits !== undefined && a.size !== undefined ? { bits: a.bits, size: a.size } : {}),
        });
    } else if (a.kind === "schema")
      schemas.set(a.schema_id, { schema_id: a.schema_id, content_hash: a.content_hash, seq: a.seq });
  }
  return {
    status_lists: [...status.values()] as Array<{
      list_id: string;
      issuer_id: string;
      list_uri: string;
      content_hash: string;
      list_version: number;
      published_at: string;
      seq: number;
    }>,
    schemas: [...schemas.values()] as Array<{ schema_id: string; content_hash: string; seq: number }>,
    // eski yükleyiciler (0.8.0 ve öncesi) bilinmeyen durum alanlarını yok sayar; boşsa alan yazılmaz
    ...(views.registration_status.length ? { registration_status: views.registration_status } : {}),
    ...(views.list_views.length ? { list_views: views.list_views } : {}),
  };
}

/**
 * Tam geçmiş (TL10 replay): kontrol noktalarını izleyerek arşivleri geriye doğru toplar, her arşivin sha256'sını kontrol
 * noktasındaki değerle karşılaştırır ve tek zincir olarak döndürür (seq 0'dan bugüne).
 */
function fullAnchorsJsonl(): { jsonl: string; archives: string[] } {
  const archives: string[] = [];
  let lines = anchorLines(ANCHORS_FILE());
  for (;;) {
    const head = lines[0] ? payloadOf(lines[0]) : null;
    if (!head || head.kind !== "checkpoint") break;
    const p = resolve(DIST, head.archive.file);
    if (!existsSync(p)) throw new Error(`anchors: arşiv eksik: ${head.archive.file}`);
    const bytes = readFileSync(p, "utf8");
    if (sha256Tag(utf8(bytes)) !== head.archive.sha256)
      throw new Error(`anchors: arşiv hash uyuşmuyor: ${head.archive.file}`);
    archives.unshift(head.archive.file);
    // Kontrol noktası zincirin parçasıdır (sonraki çapa ona bağlanır): arşiv satırları + kontrol noktası + devamı
    lines = [...bytes.split(/\r?\n/).filter((l) => l.trim()), ...lines];
  }
  return { jsonl: lines.join("\n") + (lines.length ? "\n" : ""), archives };
}

/**
 * İptal listesi çapa gövdesi — kilit altında günlüğün güncel dilimiyle (baştaki durumlu kontrol noktası dahil) denetlenir: aynı
 * listenin sürümü öncekinden büyük olmalı (S3/L1). Yükleyici geri giden ya da tekrarlanan sürümü bütün güven setiyle reddeder
 * (store.ts), bu yüzden böyle bir satır hiç yazılmaz (2026-11-19, toplu yazımla birlikte).
 */
function statusAnchorBody(body: Extract<AnchorBody, { kind: "status_list" }>) {
  return (payloads: Anchor[]): AnchorBody => {
    let prev = -1;
    for (const p of payloads) {
      if (p.kind === "checkpoint" && p.state)
        for (const r of p.state.status_lists) if (r.list_id === body.list_id) prev = Math.max(prev, r.list_version);
      if (p.kind === "status_list" && p.list_id === body.list_id) prev = Math.max(prev, p.list_version);
    }
    if (body.list_version <= prev)
      throw new Error(`anchor: list_version not monotonic (${body.list_id}: ${prev} → ${body.list_version}) — L1/S3`);
    return body;
  };
}

/**
 * `anchor --batch <dosya>`: sırada bekleyen iptal listesi çapaları tek süreçte (servislerin çapa kuyruğu; 2026-11-19). Her çapa
 * için ayrı süreç açmak (npx + tsx, ~3 sn) kısa yayın aralığında 10 listeyle kuyruğu doyuruyordu; yazılan satırlar ve denetimler
 * tek tek `anchor` ile aynıdır. Dosya: `[{list_id, issuer_id, list_uri, content_hash, list_version, token?}]` (token = JWS; bit
 * sayısı ve boyut ondan, özet ve adres denetlenir). Satırlar sırayla, her biri kendi kilidiyle eklenir; bir satırın hatası
 * ötekileri durdurmaz. Çıktının son satırı `{"batch":[{list_id, list_version, ok, error?}]}`; hepsi yazılmadıysa çıkış 1.
 */
async function anchorBatch(file: string) {
  const items = JSON.parse(readFileSync(resolve(file), "utf8")) as unknown;
  if (!Array.isArray(items) || !items.length) throw new Error("anchor --batch: dosya boş ya da dizi değil");
  const results: Array<{ list_id: string; list_version: number; ok: boolean; error?: string }> = [];
  for (const it of items as Array<Record<string, unknown>>) {
    const str = (k: string) => {
      if (typeof it[k] !== "string" || !it[k]) throw new Error(`anchor --batch: ${k} eksik`);
      return it[k] as string;
    };
    try {
      const row = {
        kind: "status_list" as const,
        list_id: str("list_id"),
        issuer_id: str("issuer_id"),
        list_uri: str("list_uri"),
        content_hash: str("content_hash"),
        list_version: Number(it.list_version),
        published_at: iso(new Date()),
      };
      const params = typeof it.token === "string" ? statusAnchorParams(it.token, row) : {};
      await appendAnchor(statusAnchorBody({ ...row, ...params }));
      results.push({ list_id: row.list_id, list_version: row.list_version, ok: true });
    } catch (e) {
      results.push({
        list_id: String(it.list_id),
        list_version: Number(it.list_version),
        ok: false,
        error: (e as Error).message.slice(0, 300),
      });
    }
  }
  console.log(JSON.stringify({ batch: results }));
  if (!results.every((r) => r.ok)) process.exitCode = 1;
}

function arg(name: string, def?: string) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : def;
}

/** Kayıt komutunun reddi (yazılmadı; çıkış kodu 2) — kilit bırakıldıktan sonra bildirilir. */
class RegistryRefused extends Error {}

/**
 * Operatör kayıt aracı (registry-ops.ts): kaynak dosyayı günceller, listeyi yeniden imzalar, CHANGELOG'a yazar.
 * 0.8.3: "oku → denetle → yaz → imzala" kayıt kilidi (`registry.lock`) altında tek süreçte yapılır (önce kilitsizdi: aynı anda
 * çalışan iki komuttan biri ötekinin yazdığını ezebiliyordu). Liste doğrulaması (`build`) imzalı bir liste yazılmadan başarısız
 * olursa kaynak dosya eski hâline döner ve herkese açık değişiklik günlüğüne satır yazılmaz (önce reddedilen kayıt kaynakta
 * kalıyor, günlükte "registered" görünüyordu).
 */
async function registryCommand(cmd: string, args: string[]) {
  const p = resolve(REG, "tl-tr.source.json");
  if (cmd === "list") {
    for (const l of summarize(readJson(p))) console.log(l);
    return;
  }
  try {
    await withDirLock("registry.lock", () => registryWrite(cmd, args, p));
  } catch (e) {
    if (e instanceof RegistryError || e instanceof RegistryRefused) {
      console.error(e.message);
      process.exit(2);
    }
    throw e;
  }
}
/** Herkese açık listeye (`status_history.reason`) ve değişiklik günlüğüne giren serbest metin: kişisel veri süzgeci (TL11). */
function publicReason(reason: string): string {
  const np = revocationNoteProblems(reason);
  if (np.length)
    throw new RegistryError(
      np.map((x) => `--reason herkese açık listeye ve değişiklik günlüğüne yazılır: ${x} (kısa ve kişisiz yazın)`),
    );
  return reason;
}
async function registryWrite(cmd: string, args: string[], p: string) {
  const src = readJson(p); // kilit altında okunur
  const env: RegistryEnv = {
    now: new Date(),
    certExists: (ref) => existsSync(resolve(PKI, `${ref}.cert.pem`)),
    // O1: sertifikadaki kurum kimlik numarası başvurudaki identifiers ile karşılaştırılır; gerçek ağda numarasız sertifika RED
    certOrgId: (ref) => certOrgIdentifier(pemToDer(readFileSync(resolve(PKI, `${ref}.cert.pem`), "utf8"))),
    requireCertOrgId: ENVIRONMENT === "production",
    knownVcts: new Set(
      existsSync(SCHEMAS_INDEX) ? (readJson(SCHEMAS_INDEX) as Array<{ vct: string }>).map((x) => x.vct) : [],
    ),
  };
  const check = args.includes("--check");
  const VALUED = new Set(["--reason", "--invalidates-from", "--approval", "--reassigned-to"]); // değer alan bayraklar (değerleri konumsal sayılmaz)
  const pos = args.filter((a, k) => !a.startsWith("--") && !VALUED.has(args[k - 1] ?? ""));
  let next: Record<string, unknown>;
  let line: string;
  // O5: gerçek ağ kayıt defterine yazma yalnız TAMGA_CONFIRM_PROD bu hedeflerden biriyse (kurum kısa adı ya da doğrulayıcı alan adı)
  let targets: string[] = [pos[0] ?? ""];
  {
    if (cmd === "register") {
      const [kind, file] = pos;
      if (!["issuer", "rp"].includes(kind ?? "") || !file)
        throw new RegistryError([
          "kullanım: register issuer|rp <başvuru.json> [--check] [--approval <onay> (yalnız rp)]",
        ]);
      const app = readJson(resolve(file));
      targets =
        kind === "issuer"
          ? [String(app.slug ?? "")]
          : [String(app.dns_name ?? ""), String(app.access_cert ?? "").replace(/^rp-(issuer-)?/, "")];
      const approval = arg("approval");
      if (approval !== undefined && kind !== "rp")
        throw new RegistryError(["--approval yalnız doğrulayıcının yeniden kaydında (register rp …; ADR-0075)"]);
      next = kind === "issuer" ? addIssuer(src, app, env) : addRelyingParty(src, app, env, { approval });
      line =
        kind === "issuer"
          ? `issuer ${app.slug}: registered`
          : approval !== undefined
            ? `relying_party ${app.dns_name}: re-registered after revocation (approval ${approval}) — history kept`
            : `relying_party ${app.dns_name}: registered`;
    } else if (cmd === "scope") {
      const [clientId, file] = pos;
      if (!clientId || !file) throw new RegistryError(["kullanım: scope <dns_name> <kullanım.json> [--check]"]);
      const scope = readJson(resolve(file));
      next = addScope(src, clientId, scope, env);
      line = `relying_party ${clientId}: scope ${scope.scope_id} added`;
    } else if (cmd === "status") {
      const [slug, st] = pos;
      if (!slug || !st)
        throw new RegistryError([
          "kullanım: status <slug> <ACTIVE|SUSPENDED|REVOKED|RETIRED> [--reason r] [--invalidates-from <iso>|valid_from]",
        ]);
      const reason = publicReason(arg("reason", "operator")!);
      let inv = arg("invalidates-from");
      if (inv === "valid_from")
        inv = (src.issuers as Array<{ slug: string; valid_from: string }>).find((x) => x.slug === slug)?.valid_from;
      next = setIssuerStatus(src, slug, st, { reason, invalidatesFrom: inv }, env);
      // Y9: kuruma bağlı etkin kapı grubu varsa önce geri çekilmeli (yayın denetimi TG1/TG2 aksi hâlde yayını durdurur)
      for (const w of groupWithdrawalWarnings(
        (src.relying_parties ?? []) as Array<Record<string, unknown>>,
        slug,
        st,
        env.now,
      ))
        console.warn(w);
      // ADR-0099 VT1: sert iptalde tarih yalnız kayıt bilgisidir — kaydın bütün belgeleri düşer; işletmeci bunu açıkça görür
      if (inv)
        console.warn(
          `UYARI (ADR-0099 VT1): ${slug} sert iptal edildi — bu kaydın verdiği BÜTÜN belgeler, verilme tarihine bakılmadan reddedilir ` +
            `(${inv} yalnız kayıt bilgisidir). Meşru belgeler kurumun yeni anahtarıyla, yeni bir kurum kaydıyla yeniden verilmelidir.`,
        );
      line = `issuer ${slug}: ${st} (${reason}${inv ? `; key compromise noted from ${inv} — ALL credentials of this record are rejected regardless of issue date (ADR-0099 VT1); reissue legitimate ones under a new record` : ""}) — history kept (status_history)`;
    } else if (cmd === "rp-status") {
      const [dns, st] = pos;
      if (!dns || !st)
        throw new RegistryError(["kullanım: rp-status <dns_name> <ACTIVE|SUSPENDED|REVOKED|RETIRED> [--reason r]"]);
      const to = arg("reassigned-to");
      if (to !== undefined) {
        // ADR-0075: devir — eski ülke listesinde REVOKED, gerekçede devir kaydı (onay zorunlu)
        if (st !== "REVOKED")
          throw new RegistryError([
            "--reassigned-to yalnız REVOKED ile (rp-status <dns_name> REVOKED --reassigned-to <CC> --approval <onay>)",
          ]);
        const approval = arg("approval") ?? "";
        next = reassignRelyingPartyOut(src, dns, { toState: to, approval }, env);
        line = `relying_party ${dns}: REVOKED (reassignment to ${to}, approval ${approval}) — history kept (status_history)`;
      } else {
        const reason = publicReason(arg("reason", "operator")!);
        next = setRpStatus(src, dns, st, { reason }, env);
        // Y9: doğrulayıcı bir kapı grubunda kurum olarak geçiyorsa (kendi kaydında ya da başka kayıtta) grup önce geri çekilmeli
        for (const w of groupWithdrawalWarnings(
          (next.relying_parties ?? []) as Array<Record<string, unknown>>,
          dns,
          st,
          env.now,
        ))
          console.warn(w);
        line = `relying_party ${dns}: ${st} (${reason}) — history kept (status_history)`;
      }
    } else if (cmd === "end-use") {
      const [dns, id] = pos;
      if (!dns || !id) throw new RegistryError(["kullanım: end-use <dns_name> <scope_id|group_id>"]);
      next = endRpUse(src, dns, id, env);
      line = `relying_party ${dns}: ${id} ended (valid_until) — record kept`;
    } else {
      const [slug, vct] = pos;
      if (!slug || !vct) throw new RegistryError(["kullanım: authorize <slug> <vct> [--revoke]"]);
      const revoke = args.includes("--revoke");
      next = setAuthorization(src, slug, vct, !revoke, env);
      line = `issuer ${slug}: ${revoke ? "authorization ended" : "authorized"} for ${vct}`;
    }
  }
  // Yazılacak kaynak yayın denetimlerinden geçmeli (TL11 bilinen alanlar, ADR-0075 ad biçimi/tekliği) — `--check` de bunu görür
  const sourceProblems = [
    ...tlSourceFieldProblems(next),
    ...relyingPartyNameProblems((next.relying_parties ?? []) as Array<Record<string, unknown>>),
    ...intermediaryUseProblems((next.relying_parties ?? []) as Array<Record<string, unknown>>, new Date()),
    ...registrationValueProblems(
      (next.relying_parties ?? []) as Array<Record<string, unknown>>,
      (next.issuers ?? []) as Array<Record<string, unknown>>,
      ENVIRONMENT,
    ),
  ];
  if (sourceProblems.length) throw new RegistryError(sourceProblems);
  if (check) {
    console.log(`geçerli (yazılmadı): ${line}`);
    return;
  }
  const confirm = process.env.TAMGA_CONFIRM_PROD;
  const named = targets.filter(Boolean);
  if (ENVIRONMENT === "production" && (!confirm || !named.includes(confirm)))
    throw new RegistryRefused(
      `gerçek ağ kayıt defterine yazılmadı: açık onay gerekir — TAMGA_CONFIRM_PROD=${named[0] ?? "<kısa ad>"} ` +
        `(yalnız bu adım için; sonra kaldırın; hafızadaki genel yetki geçmez). Kuru çalıştırma: --check`,
    );
  const before = readFileSync(p, "utf8");
  writeAtomic(p, JSON.stringify(next, null, 2) + "\n");
  listPublished = false;
  try {
    await build();
  } catch (e) {
    if (!listPublished) {
      // İmzalı liste yazılmadan durdu (yayın öncesi denetim): kaynak eski hâline döner, günlüğe satır yazılmaz
      writeAtomic(p, before);
      console.error(
        "kayıt geri alındı: liste doğrulaması başarısız — kaynak dosya eski hâline döndü, değişiklik günlüğüne yazılmadı",
      );
    } else {
      changelog(line); // imzalı liste yeni kaydı taşıyor: günlük de taşısın
      console.error(
        "[uyarı] liste yazıldıktan sonra hata: kaynak geri ALINMADI (imzalı liste yeni kaydı taşıyor) — hatayı giderip `build` çalıştırın",
      );
    }
    throw e;
  }
  changelog(line);
  console.log(`tamam: ${line} — liste yeniden imzalandı`);
}

/** Kaynak JSON'u depodaki biçimle (prettier, .prettierrc) yazar; prettier yoksa düz JSON. */
async function formatJson(obj: unknown, filepath: string): Promise<string> {
  const raw = JSON.stringify(obj, null, 2) + "\n";
  try {
    const prettier = await import("prettier");
    return await prettier.format(raw, { ...((await prettier.resolveConfig(filepath)) ?? {}), filepath });
  } catch {
    return raw;
  }
}

/**
 * Cüzdan sağlayıcı kaydı (ADR-0042) — gerçek ve sandbox kayıt defterinde `wallet_providers[]`. Liste İMZALANMAZ: gerçek liste
 * ağ sunucusunda dağıtımda (`deploy.sh` → trust:build), sandbox listesi aynı dağıtımda `sandbox-setup.sh refresh` ile imzalanır.
 *   wallet-provider list|show [--id <provider_id>] [--registry registry|registry-sandbox|both]
 *   wallet-provider check --id <provider_id> --cert <pem> [--registry …]   sertifikayı denetler, hiçbir şey yazmaz (anahtar
 *                                                 yenilemede yeni sertifika için; ops/README.md "Cüzdan sağlayıcı imza sertifikasını yenileme")
 *   wallet-provider activate --id <provider_id> --cert <pem> [--registry …] [--prod-pki <dir>] [--sandbox-pki <dir>] [--dry-run]
 *   wallet-provider suspend|revoke --id <provider_id> [--reason r] [--registry …] [--dry-run]
 * Sertifika `<pki>/wallet-provider-<provider_id küçük harf>.cert.pem` olarak yazılır (yalnız sertifika). Gerçek ağın PKI klasörü
 * depo dışındadır: `--prod-pki` ya da `TAMGA_PROD_PKI_DIR` (zorunlu); sandbox `ops/pki-sandbox` (depoda izlenir).
 */
async function walletProviderCommand(sub: string | undefined, args: string[]) {
  const val = (n: string) => {
    const i = args.indexOf(`--${n}`);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const dry = args.includes("--dry-run");
  const which = val("registry") ?? "both";
  const usage =
    "kullanım: wallet-provider list|show [--id <provider_id>] | check|activate --id <provider_id> --cert <pem> | suspend|revoke --id <provider_id> [--reason r]; ortak: [--registry registry|registry-sandbox|both] [--dry-run]";
  if (!["registry", "registry-sandbox", "both"].includes(which))
    throw new RegistryError(["--registry: registry | registry-sandbox | both"]);
  const envs: WpEnvironment[] =
    which === "both" ? ["production", "sandbox"] : which === "registry" ? ["production"] : ["sandbox"];
  const regDir = (e: WpEnvironment) => (e === "production" ? PROD_REG : SANDBOX_REG);
  const srcFile = (e: WpEnvironment) => resolve(regDir(e), "lotl.source.json");
  const load = (e: WpEnvironment) => {
    const f = srcFile(e);
    if (!existsSync(f)) throw new RegistryError([`kayıt defteri yok: ${f}`]);
    const src = readJson(f);
    // ADR-0038: dosya ile hedef ortam karışmasın (sandbox kaynağı `environment: "sandbox"` taşır)
    if ((src.environment ?? "production") !== e)
      throw new RegistryError([`${f}: ortam ${src.environment ?? "production"}, beklenen ${e}`]);
    return src as Record<string, unknown>;
  };
  const label = (e: WpEnvironment) => (e === "production" ? "registry" : "registry-sandbox");
  const id = val("id");

  if (sub === "list" || sub === "show") {
    for (const e of envs) {
      const src = load(e);
      const all = (src.wallet_providers ?? []) as Array<Record<string, unknown>>;
      if (sub === "list") {
        console.log(`[${label(e)}]`);
        for (const l of summarizeWalletProviders(src)) console.log(`  ${l}`);
        continue;
      }
      if (!id) throw new RegistryError([usage]);
      const w = all.find((x) => x.provider_id === id);
      if (!w) throw new RegistryError([`${label(e)}: cüzdan sağlayıcı yok: ${id}`]);
      console.log(`[${label(e)}]\n${JSON.stringify(w, null, 2)}`);
      const pki = e === "production" ? (val("prod-pki") ?? process.env.TAMGA_PROD_PKI_DIR) : sandboxPki();
      for (const n of (w.wua_signing_certs ?? []) as string[]) {
        const f = pki ? resolve(pki, `${n}.cert.pem`) : null;
        if (!f || !existsSync(f)) {
          console.log(`  ${n}: sertifika dosyası ${f ? "yok" : "aranmadı (PKI klasörü verilmedi)"}`);
          continue;
        }
        const c = certSummary(readFileSync(f, "utf8"));
        console.log(
          `  ${n}: SHA-256 ${c.fingerprint} · ${c.subject} · geçerli ${c.notAfter.toISOString()} tarihine kadar`,
        );
      }
    }
    return;
  }
  if (sub === "check") {
    // Salt denetim: sertifika profili (ETSI TS 119 412-6 §5) + kayıttaki kimlik numarası; dosya yazmaz
    const certPath = val("cert");
    if (!id || !certPath) throw new RegistryError([usage]);
    const pemText = readFileSync(resolve(certPath), "utf8");
    const problems: string[] = [];
    for (const e of envs) {
      try {
        const info = inspectWalletProviderCert(pemText, { now: new Date(), environment: e });
        const w = ((load(e).wallet_providers ?? []) as Array<Record<string, unknown>>).find(
          (x) => x.provider_id === id,
        );
        if (!w) throw new RegistryError([`cüzdan sağlayıcı yok: ${id}`]);
        const orgProblems = info.profileRequired ? providerOrgIdProblems(w, info.organizationIdentifier) : [];
        // ADR-0042: gerçek kayıt defterinde de olan sağlayıcı sandbox'ta gerçek sertifikasını taşır — test sertifikası olmaz
        const inProd =
          e === "sandbox" &&
          existsSync(srcFile("production")) &&
          ((load("production").wallet_providers ?? []) as Array<Record<string, unknown>>).some(
            (x) => x.provider_id === id,
          );
        if (inProd && info.isTest)
          orgProblems.push(
            `${id} gerçek listede de kayıtlı: sandbox'ta da gerçek sertifikası olur, (TEST) sertifika olmaz (SB1)`,
          );
        if (orgProblems.length) throw new RegistryError(orgProblems);
        const listed = ((w.wua_signing_certs ?? []) as string[]).join(", ") || "-";
        console.log(
          `${label(e)}: ${id} uygun — SHA-256 ${info.fingerprint} · ${info.subject} · geçerli ${info.notAfter.toISOString()} tarihine kadar · kayıttaki sertifikalar: ${listed}`,
        );
        for (const w2 of info.warnings) console.log(`  [uyarı] ${w2}`);
      } catch (err) {
        if (!(err instanceof RegistryError)) throw err;
        problems.push(...err.problems.map((x) => `${label(e)}: ${x}`));
      }
    }
    if (problems.length) throw new RegistryError(problems);
    return;
  }
  if (!id || !["activate", "suspend", "revoke"].includes(sub ?? "")) throw new RegistryError([usage]);
  function sandboxPki() {
    return resolve(
      val("sandbox-pki") ?? process.env.TAMGA_TP_SANDBOX_PKI ?? resolve(app, "..", "..", "ops", "pki-sandbox"),
    );
  }

  const now = new Date();
  const reason = val("reason");
  // TL11: gerekçe imzalı LOTL'a (`status_history.reason`) girer — kişisel veri süzgeci (kayıt komutlarıyla aynı)
  if (reason !== undefined) publicReason(reason);
  // Önce her hedef için plan (hepsi denetlenir), sonra yazım — biri hatalıysa hiçbir dosya değişmez
  const plans: Array<{
    e: WpEnvironment;
    file: string;
    before: string;
    after: string;
    cert?: { path: string; pem: string };
  }> = [];
  const notes: string[] = [];
  if (sub === "activate") {
    const certPath = val("cert");
    if (!certPath) throw new RegistryError([usage]);
    const certName = walletProviderCertName(id);
    const pemText = readFileSync(resolve(certPath), "utf8");
    let production: Record<string, unknown> | undefined = existsSync(srcFile("production"))
      ? load("production")
      : undefined;
    const prodPkiDir = val("prod-pki") ?? process.env.TAMGA_PROD_PKI_DIR;
    for (const e of envs) {
      const info = inspectWalletProviderCert(pemText, { now, environment: e });
      notes.push(...info.warnings.map((w) => `[uyarı] ${w}`));
      const pki = e === "production" ? prodPkiDir : sandboxPki();
      if (!pki)
        throw new RegistryError([
          "gerçek ağın PKI klasörü verilmedi: --prod-pki <klasör> ya da TAMGA_PROD_PKI_DIR (depo dışındaki gizli klasör)",
        ]);
      if (!existsSync(pki)) throw new RegistryError([`PKI klasörü yok: ${pki}`]);
      // ADR-0038 SB1: klasörün kökü hedef ortamla uyuşmalı (sandbox kökü "(TEST)" taşır, gerçek kök taşımaz)
      const root = resolve(pki, "root-ca.cert.pem");
      if (
        existsSync(root) &&
        /\(TEST\)/.test(new X509Certificate(readFileSync(root, "utf8")).subject) !== (e === "sandbox")
      )
        throw new RegistryError([
          `${pki}: bu klasör ${e === "sandbox" ? "sandbox" : "gerçek ağın"} PKI'sı değil (SB1)`,
        ]);
      const target = resolve(pki, `${certName}.cert.pem`);
      let writeCert = true;
      if (existsSync(target)) {
        const have = certSummary(readFileSync(target, "utf8")).fingerprint;
        if (have !== info.fingerprint)
          throw new RegistryError([
            `${target} başka bir sertifika (SHA-256 ${have}) — üzerine yazılmaz; anahtar değişimi ayrı iştir`,
          ]);
        writeCert = false;
      }
      if (e === "sandbox" && prodPkiDir && existsSync(resolve(prodPkiDir, `${certName}.cert.pem`))) {
        const prodFp = certSummary(readFileSync(resolve(prodPkiDir, `${certName}.cert.pem`), "utf8")).fingerprint;
        if (prodFp !== info.fingerprint)
          throw new RegistryError([`sandbox sertifikası gerçek ağdakiyle aynı olmalı (ADR-0042): gerçek ${prodFp}`]);
      }
      const src = load(e);
      const { next, changed } = activateWalletProvider(src, id, {
        certName,
        now,
        environment: e,
        reason,
        production,
        organizationIdentifier: info.organizationIdentifier,
        profileRequired: info.profileRequired,
      });
      if (e === "production") production = next; // sandbox denetimi bu komutun yazacağı gerçek kayda bakar
      const before = readFileSync(srcFile(e), "utf8");
      const after = changed ? await formatJson(next, srcFile(e)) : before;
      plans.push({
        e,
        file: srcFile(e),
        before,
        after,
        ...(writeCert ? { cert: { path: target, pem: info.pem } } : {}),
      });
      notes.push(`${label(e)}: ${id} → ${certName} (SHA-256 ${info.fingerprint})`);
    }
  } else {
    const st = sub === "suspend" ? "SUSPENDED" : "REVOKED";
    for (const e of envs) {
      const src = load(e);
      const { next, changed } = setWalletProviderStatus(src, id, st, { now, reason });
      const before = readFileSync(srcFile(e), "utf8");
      plans.push({ e, file: srcFile(e), before, after: changed ? await formatJson(next, srcFile(e)) : before });
    }
  }

  const todo = plans.filter((p) => p.before !== p.after || p.cert);
  for (const n of notes) console.log(n);
  if (!todo.length) {
    console.log(`değişiklik yok: ${id} zaten istenen durumda (${plans.map((p) => label(p.e)).join(", ")})`);
    return;
  }
  for (const p of todo) {
    if (dry) {
      console.log(`--- ${p.file}`);
      if (p.before !== p.after) console.log(lineDiff(p.before, p.after));
      if (p.cert) console.log(`+ sertifika yazılacak: ${p.cert.path}`);
      continue;
    }
    if (p.cert) writeAtomic(p.cert.path, p.cert.pem);
    if (p.before !== p.after) writeAtomic(p.file, p.after);
    console.log(`yazıldı: ${p.file}${p.cert ? ` + ${p.cert.path}` : ""}`);
  }
  console.log(
    dry
      ? "deneme (--dry-run): hiçbir dosya yazılmadı"
      : "liste imzalanmadı: kaynak commit + push, sonra ağ sunucusunda dağıtım (gerçek liste önce, sandbox sonra; upload.ps1 -WithPki -WithSandboxPki)",
  );
}

async function verify() {
  const full = process.argv.includes("--full"); // TL10: arşivlerle birlikte seq 0'dan tam zincir
  const nationalListJws: Record<string, string> = {};
  for (const f of readdirSync(DIST)) {
    const m = /^tl-([a-z]{2})\.jws$/.exec(f);
    if (m) nationalListJws[m[1].toUpperCase()] = readFileSync(resolve(DIST, f), "utf8");
  }
  const rootFps = (
    readJson(resolve(DIST, "keys", "root-fingerprints.json")).lotl_signing_keys as Array<{ fingerprint_sha256: string }>
  ).map((k) => k.fingerprint_sha256);
  const anchors = full
    ? fullAnchorsJsonl()
    : { jsonl: existsSync(ANCHORS_FILE()) ? readFileSync(ANCHORS_FILE(), "utf8") : "", archives: [] };
  const { store, report } = await loadTrustSet({
    lotlJws: readFileSync(resolve(DIST, "lotl.jws"), "utf8"),
    nationalListJws,
    anchorsJsonl: anchors.jsonl,
    rootFingerprints: rootFps,
    environment: ENVIRONMENT,
  });
  console.log(
    JSON.stringify(
      { report, full: full ? { archives: anchors.archives } : undefined, store: store.summary() },
      null,
      2,
    ),
  );
  if (!report.healthy) process.exitCode = 2;
}

/** ADR-0036 FD4: kayıt kaynağındaki dış listeleri doğrular (biçim + onay kaydı + yer tutucu yok). */
function externalListsFrom(src: unknown[]) {
  return src.map((x) => {
    if (JSON.stringify(x).includes("[DOLDURULACAK]"))
      throw new Error("external list contains [DOLDURULACAK] — not published");
    const p = ExternalListPointer.parse(withResolvedSigningKeys(x));
    if (!p.approval.ref.trim()) throw new Error(`external list ${p.list_id}: approval reference missing (FD4)`);
    return p;
  });
}

/**
 * ADR-0036: dış listelerin kopyası — özgün adresten çeker, LOTL'daki sabit imzacıya karşı doğrular, okunabilir olduğunu
 * denetler ve dist/external/<list_id>.jws (ETSI TS 119 602 LoTE) ya da .xml (ETSI TS 119 612 TL; özgün imzalı belge) olarak yazar.
 * Hata olursa eski kopya korunur (uyarı); Tamga listeleri etkilenmez.
 */
/** ADR-0094: işaretçideki `cert_ref`'i bu PKI'daki sertifikanın parmak izine çevirir (`resolveSigningKeyRefs`, source-checks.ts). */
function withResolvedSigningKeys(x: unknown): unknown {
  return resolveSigningKeyRefs(x, ENVIRONMENT, (name) => cert(name).fp);
}

/**
 * ADR-0094 (yalnız sandbox): temsili PID makamlarının sağlayıcı listeleri (`pid-lote.ts`). Kaynak `pid-providers.source.json`
 * yoksa (gerçek ağ) hiçbir şey yapılmaz; gerçek ağ kaynağında dosya bulunursa yayın durur (PP1). Her liste kendi imzacısıyla
 * imzalanır; yayın adresine (`external-src/`, `external-fetch`'in çektiği yer) ve yayıncının kendi barındırdığı liste olduğu için
 * doğrulanmış kopya klasörüne (`external/`, LOTL'daki sabit imzacıya karşı doğrulanarak) yazılır — yayından sonra `external-fetch`
 * beklemeden yüklenir. Sıra numarası zamandan (geri sarma denetimi; aşağıda).
 */
async function writePidProviderLists(lotlSrc: Record<string, unknown>, now: Date) {
  const file = resolve(REG, "pid-providers.source.json");
  if (!existsSync(file)) return;
  if (ENVIRONMENT !== "sandbox")
    throw new Error("pid-providers.source.json yalnız sandbox kayıt defterinde bulunur (ADR-0094 PP1)");
  const src = readJson(file) as PidProvidersSource;
  const problems = pidSourceProblems(src);
  if (problems.length) throw new RegistryError(problems);
  const pointers = new Map(
    ((lotlSrc.external_lists as Array<Record<string, any>> | undefined) ?? []).map((e) => [
      // eslint-disable-line @typescript-eslint/no-explicit-any
      String(e.list_id),
      withResolvedSigningKeys(e) as Record<string, any>, // eslint-disable-line @typescript-eslint/no-explicit-any
    ]),
  );
  mkdirSync(resolve(DIST, "external-src"), { recursive: true });
  mkdirSync(resolve(DIST, "external"), { recursive: true });
  for (const p of src.providers) {
    const ptr = pointers.get(p.list_id);
    if (!ptr)
      throw new RegistryError([`pid provider ${p.list_id}: lotl.source.json external_lists içinde işaretçi yok (PP2)`]);
    const signerCert = cert(p.list_signer);
    const fps = new Set(
      (ptr.signing_keys as Array<{ fingerprint_sha256: string; status: string }>)
        .filter((k) => k.status === "ACTIVE")
        .map((k) => k.fingerprint_sha256),
    );
    if (!fps.has(signerCert.fp))
      throw new RegistryError([
        `pid provider ${p.list_id}: işaretçinin imzacı parmak izi ${p.list_signer} ile uyuşmuyor`,
      ]);
    if (ptr.territory !== p.territory)
      throw new RegistryError([`pid provider ${p.list_id}: işaretçinin territory'si ${String(ptr.territory)}`]);
    const copy = resolve(DIST, "external", `${p.list_id}.jws`);
    // Sıra numarası geri gidemez: yayın anının saniyesi, en az önceki kopyanın bir fazlası (kopya silinse ya da kurulum yenilense
    // de okuyucunun geri sarma denetimi — `ext:<list_id>` sürüm belleği — yeni listeyi reddetmez)
    let sequence = Math.floor(now.getTime() / 1000);
    if (existsSync(copy)) {
      try {
        const prev = parseLote(
          (await verifyJws(readFileSync(copy, "utf8").trim(), fps, { typ: null })).payload,
        ).sequence;
        sequence = Math.max(sequence, prev + 1);
      } catch {
        /* eski kopya bu imzacıyla doğrulanmıyor (anahtar yenilendi): zaman yeter */
      }
    }
    const lote = buildPidLote(p, {
      operatorName: src.operator.name,
      sequence,
      issuedAt: now,
      nextUpdate: new Date(now.getTime() + src.next_update_days * 86_400_000),
      rootDer: cert(p.root_cert).der,
      statusDer: cert(p.status_cert).der,
    });
    const jws = await signJson(await signer(p.list_signer), lote, pidLoteHeader(signerCert.der, now));
    // kendi ürettiğimizi de okuyucunun yoluyla doğrula (biçim + imza) — bozuksa yayın durur
    parseLote((await verifyJws(jws, fps, { typ: null })).payload);
    writeAtomic(resolve(DIST, "external-src", `${p.list_id}.jws`), jws + "\n");
    writeAtomic(copy, jws + "\n");
  }
}

async function externalFetch() {
  const lotlSrc = readJson(resolve(REG, "lotl.source.json"));
  const lists = externalListsFrom(lotlSrc.external_lists ?? []);
  if (!lists.length) return console.log("external: kayıtlı dış liste yok");
  mkdirSync(resolve(DIST, "external"), { recursive: true });
  for (const p of lists) {
    if (p.status !== "ACTIVE" || (p.format !== "etsi-lote-json" && p.format !== "etsi-tl-xml")) {
      console.log(`external ${p.list_id}: atlandı (${p.status} / ${p.format})`);
      continue;
    }
    try {
      const r = await fetch(p.list_url, { signal: AbortSignal.timeout(15_000) });
      if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
      const body = (await r.text()).trim();
      const fps = new Set(p.signing_keys.filter((k) => k.status === "ACTIVE").map((k) => k.fingerprint_sha256));
      const lote =
        p.format === "etsi-tl-xml"
          ? readTrustedListXml(body, fps).list
          : parseLote((await verifyJws(body, fps, { typ: null })).payload);
      const ext = p.format === "etsi-tl-xml" ? "xml" : "jws";
      writeFileSync(resolve(DIST, "external", `${p.list_id}.${ext}`), body + "\n");
      console.log(
        `external ${p.list_id}: #${lote.sequence}, ${lote.entities.length} kurum, NextUpdate ${lote.nextUpdate.toISOString()}`,
      );
    } catch (e) {
      console.warn(`external ${p.list_id}: ${(e as Error).message} — eski kopya korunuyor`);
    }
  }
}

/**
 * ADR-0041: test kurumu kaydı (yalnız sandbox). İstek stdin'den JSON (`TestInstitutionRequest`). Ara makamla iki yaprak sertifika
 * üretir, kaydı `issuers.json`'a ekler ve listeyi imzalar; çıktı JSON: slug, issuer_id, sertifika adları. Kişisel veri yoktur.
 */
async function sandboxInstitution(sub: string | undefined) {
  if (ENVIRONMENT !== "sandbox" || !SELF_DIR)
    throw new Error("sandbox-institution: yalnız sandbox kayıt defteriyle ve TAMGA_SANDBOX_SELF_DIR ile (ADR-0041)");
  const file = SELF_FILE()!;
  if (sub === "list") return console.log(JSON.stringify({ issuers: selfIssuers().map((i) => i.slug) }));
  if (sub === "remove") {
    // ADR-0041 K7: dolu sınırda en eski BOŞ test kurumu yer açmak için kaldırılır (sandbox listesinde "kayıt silinmez" istisnası, TI5)
    const slug = process.argv[4] ?? "";
    if (!/^t-[a-z0-9]{6,12}$/.test(slug)) throw new RegistryError(["slug: t-<6–12 küçük harf/rakam>"]);
    await withDirLock("registry.lock", async () => {
      const cur = selfIssuers();
      if (!cur.some((i) => i.slug === slug)) throw new RegistryError([`test kurumu yok: ${slug}`]);
      writeAtomic(file, `${JSON.stringify({ issuers: cur.filter((i) => i.slug !== slug) }, null, 2)}\n`);
      for (const suffix of ["", "-status"])
        for (const ext of ["cert.pem", "pkcs8.pem"])
          rmSync(resolve(SELF_DIR!, "pki", `issuer-${slug}${suffix}.${ext}`), { force: true });
      await build();
      changelog(`test institution ${slug} removed from the sandbox list (ADR-0041 K7)`);
    });
    return console.log(JSON.stringify({ removed: slug }));
  }
  if (sub !== "add") throw new Error("kullanım: sandbox-institution add < istek.json | remove <slug> | list");
  const chunks: Buffer[] = [];
  for await (const c of process.stdin) chunks.push(c as Buffer);
  const req = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}") as TestInstitutionRequest;
  const problems = validateRequest(req);
  if (problems.length) throw new RegistryError(problems);
  const out = await withDirLock("registry.lock", async () => {
    const cur = selfIssuers();
    if (cur.length >= MAX_TEST_INSTITUTIONS)
      throw new RegistryError([`en çok ${MAX_TEST_INSTITUTIONS} test kurumu (K7)`]);
    const tl = readJson(resolve(REG, "tl-tr.source.json"));
    if ([...tl.issuers, ...cur].some((i: Record<string, unknown>) => i.slug === req.slug))
      throw new RegistryError([`slug zaten kayıtlı: ${req.slug}`]);
    // ADR-0041 K1: gerçek ve sandbox kayıt defterindeki ya da şu anki test kurumlarının adına benzeyen ad RED
    const prodSrc = resolve(app, "registry", "tl-tr.source.json");
    const nameIssues = nameProblems(
      req.name,
      reservedNamesOf(tl, existsSync(prodSrc) ? readJson(prodSrc) : undefined, { issuers: cur }),
    );
    if (nameIssues.length) throw new RegistryError(nameIssues);
    const ca = {
      certPem: readFileSync(resolve(PKI, `${TEST_CA}.cert.pem`), "utf8"),
      keyPem: readFileSync(resolve(PKI, `${TEST_CA}.pkcs8.pem`), "utf8"),
    };
    const now = new Date();
    const subj = subjects(req.name);
    const pkiDir = resolve(SELF_DIR!, "pki");
    mkdirSync(pkiDir, { recursive: true });
    for (const [suffix, subject] of [
      ["", subj.credential],
      ["-status", subj.status],
    ] as const) {
      const leaf = await issueLeaf(ca, subject, now);
      writeFileSync(resolve(pkiDir, `issuer-${req.slug}${suffix}.cert.pem`), leaf.certPem);
      writeFileSync(resolve(pkiDir, `issuer-${req.slug}${suffix}.pkcs8.pem`), leaf.keyPem, { mode: 0o600 });
    }
    const rec = testInstitutionSource(req, now);
    writeAtomic(file, `${JSON.stringify({ issuers: [...cur, rec] }, null, 2)}\n`);
    await build();
    changelog(`test institution ${req.slug} added to the sandbox list (ADR-0041)`);
    return { slug: req.slug, issuer_id: computeIssuerId(tl.state_code, cert(`self:issuer-${req.slug}`).der) };
  });
  console.log(JSON.stringify({ ...out, cert_ref: `issuer-${req.slug}`, status_cert_ref: `issuer-${req.slug}-status` }));
}

const cmd = process.argv[2];
(async () => {
  // build de kayıt kilidini alır: test kurumu kaydıyla (sandbox-institution) aynı anda liste imzalanmasın
  // ADR-0085 SP1: yayından sonra zincir kancası — bayrak kapalıyken hiçbir şey yapmaz; hatası yayını durdurmaz (LS4, SP5)
  const afterPublish = () => chainAfterPublish({ dist: DIST, environment: ENVIRONMENT });
  if (cmd === "build") {
    await withDirLock("registry.lock", build);
    await afterPublish();
  } else if (cmd === "sandbox-institution") await sandboxInstitution(process.argv[3]);
  else if (cmd === "wallet-provider")
    await walletProviderCommand(process.argv[3], process.argv.slice(4)).catch((e) => {
      if (!(e instanceof RegistryError)) throw e;
      console.error(e.message);
      process.exit(2);
    });
  else if (cmd === "heartbeat") {
    const a = await appendAnchor({ kind: "heartbeat" });
    console.log(JSON.stringify(a));
    await refreshWrprcStatus(); // ADR-0068: kayıt sertifikası durum listesi her saat yeniden imzalanır
    // ADR-0087: erişim sertifikası iptal listesi her saat yeniden imzalanır (nextUpdate 24 saat) — kayıt kilidi altında: aynı anda
    // çalışan `crl-revoke` / `build` ile durum dosyası ve CRL numarası yarışmasın (iptal kaybolmasın, iki CRL aynı numarayı almasın)
    await withDirLock("registry.lock", () => refreshAccessCrls());
    await afterPublish();
  } else if (cmd === "anchor" && arg("batch")) {
    await anchorBatch(arg("batch")!);
    await afterPublish();
  } else if (cmd === "anchor") {
    const row = {
      kind: "status_list" as const,
      list_id: arg("list-id")!,
      issuer_id: arg("issuer-id")!,
      list_uri: arg("list-uri")!,
      content_hash: arg("content-hash")!,
      list_version: Number(arg("list-version")),
      published_at: arg("published-at", iso(new Date()))!,
    };
    // --token <dosya>: listenin bit sayısı ve boyutu belirteçten (zincirdeki liste kaydı için; özet ve adres denetlenir)
    const tokenFile = arg("token");
    const params = tokenFile
      ? statusAnchorParams(readFileSync(resolve(tokenFile), "utf8"), {
          list_uri: row.list_uri,
          content_hash: row.content_hash,
        })
      : {};
    const a = await appendAnchor(statusAnchorBody({ ...row, ...params }));
    console.log(JSON.stringify(a));
    await afterPublish();
  } else if (cmd === "crl-revoke" || cmd === "crl-status") {
    await withDirLock("registry.lock", () => accessCrlCommand(cmd, process.argv.slice(3)));
  } else if (cmd === "wrprc-status" || cmd === "wrprc-revoke") {
    await wrprcStatusCommand(cmd, process.argv.slice(3));
  } else if (cmd === "history-reset") {
    await withDirLock("registry.lock", () => historyReset(process.argv.slice(3)));
  } else if (cmd === "kms-csr") {
    // ADR-0106 K3: bulut anahtarı için sertifika isteği — `kms-csr <ad> --subject "CN=…,O=…,C=…" [--out <dosya>]`
    const name = process.argv[3];
    const subject = arg("subject");
    if (!name || name.startsWith("--") || !subject)
      throw new Error('kullanım: kms-csr <ad> --subject "CN=…,O=…,C=…" [--out <dosya>]');
    const pem = await kmsCsr({
      name,
      subject,
      client: await awsKmsClient(process.env.TAMGA_KMS_REGION?.trim() || "eu-central-1"),
    });
    const out = arg("out");
    if (out) writeFileSync(resolve(out), pem);
    else process.stdout.write(pem);
  } else if (cmd === "verify") await verify();
  else if (cmd === "external-fetch") await externalFetch();
  else if (cmd === "archive") {
    // TL12: operatör komutu — günlüğü şimdi arşivle (otomatik eşik: TAMGA_ANCHORS_MAX_LINES, varsayılan 500)
    const cp = await withAnchorLock(rotateAnchorsLocked);
    console.log(cp ? JSON.stringify(cp) : "anchors: arşivlenecek satır yok");
  } else if (["register", "scope", "authorize", "list", "status", "rp-status", "end-use"].includes(cmd ?? "")) {
    await registryCommand(cmd!, process.argv.slice(3));
  } else if (
    cmd === "chain-submit" ||
    cmd === "chain-check" ||
    cmd === "chain-replay" ||
    cmd === "chain-sync" ||
    cmd === "chain-permissions" ||
    cmd === "chain-gov" ||
    cmd === "chain-health"
  ) {
    // ADR-0051: zincir projeksiyonu — bayrak TAMGA_CHAIN_ENABLED=0 iken yazma yok (CH5)
    process.exitCode = await chainCommand(cmd, process.argv.slice(3), { dist: DIST, environment: ENVIRONMENT });
  } else {
    console.error(
      "kullanım: cli.ts build | anchor ... | heartbeat | verify [--full] | archive | external-fetch | status <slug> <STATUS> | rp-status <dns_name> <STATUS> | end-use <dns_name> <id> | register issuer|rp <dosya> | scope <dns_name> <dosya> | authorize <slug> <vct> [--revoke] | list | wallet-provider <alt komut> | sandbox-institution (stdin JSON; yalnız sandbox) | wrprc-status [--reset --reason <gerekçe>] | wrprc-revoke <yol> --reason <kod> | crl-status | crl-revoke <access_cert> --reason <kod> | history-reset --reason <gerekçe> | kms-csr <ad> --subject <ad> [--out <dosya>] | chain-submit [--dry-run] | chain-check <dosya> | chain-replay [--dry-run] [--archive <dist>] | chain-sync [--dry-run] [--max-writes <n>] | chain-permissions render|check | chain-gov <alt komut> | chain-health [--monitor]",
    );
    process.exit(1);
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
