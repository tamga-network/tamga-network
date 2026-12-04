/**
 * TrustSource — SPEC-BC-0001 §11.2 okuma seti; beta = liste, Faz 0 = zincir (aynı arayüz).
 * Üç değerli cevaplar: YES / NO / UNKNOWN (UNKNOWN → verifier INDETERMINATE; CMP4/BT5).
 *
 * Zaman kuralı (D-BC-3, R1/R3): C1/C2 belgenin `iat`'ına göre bakar — "o zaman verebilir miydi?"
 *  - Issuer: iat anındaki statü ACTIVE olmalı; iat, valid_from..valid_until içinde olmalı.
 *    Sonraki RETIRED/REVOKED/withdraw eski belgeleri düşürmez (GV1; ADR-0099 VT2: yumuşak iptal, emeklilik, kayıt süresinin
 *    dolması ve tür yetkisinin geri alınmasında `iat` kuralı sürer — `iat` imzalayanın beyanıdır, kalan risk belgelerde yazılı).
 *  - Ele geçirilme (ADR-0099 K1/VT1): `invalidates_from` yazılı REVOKED kaydın HİÇBİR belgesi kabul edilmez — `iat`'a bakılmaz,
 *    çünkü anahtarı elinde tutan belgeyi geriye tarihleyebilir. `invalidates_from` yalnız kayıt bilgisidir; meşru belgeler kurumun
 *    yeni anahtarıyla (yeni kayıt) yeniden verilir.
 *  - Askı (ADR-0088 SI1/SI2): kurum ŞU AN (doğrulama anında) SUSPENDED ise verdiği hiçbir belge kabul edilmez — verilme anından
 *    bağımsız; askı kalkınca askıdan önce verilmiş belgeler yeniden kabul edilir (askıda verilmiş olanlar hiçbir zaman).
 *  - Şema yetkisi: allowed && valid_from ≤ iat < valid_until (I3).
 *  - Şema: REVOKED → NO; DEPRECATED → yalnızca deprecation anından önce verilmişse YES (SC3).
 *
 * Tazelik (BT5/CMP4): kaynak bayatken kayıt okuyucuları da (issuer, schema, relyingParty, statusAnchor, şema özetleri, kurum
 * dizini) cevap VERMEZ — null / boş döner. Bayat listeden okunan kayıt kararda kullanılmasın; doğrulayıcı tazeliği T0'da
 * `freshness()` ile ayrıca denetler ve bayat kaynakta INDETERMINATE döner.
 */
import { idFromFingerprintHex } from "./portable-hash.js";
import { activeFps, type TrustStore, type StatusAnchorRow, type ExternalEntity } from "./store.js";
import type { Issuer, RelyingParty, SchemaEntry, StatusHistoryEntry, TerminalGroup, ZkCircuit } from "./types.js";

export type Tri = "YES" | "NO" | "UNKNOWN";

/**
 * ADR-0093 UL1: belgenin imza sertifikasından kurum kimliği. `found` — yüklü ülke listelerinden TAM BİRİNDE kayıtlı;
 * `ambiguous` — aynı sertifika birden çok ülkenin listesinde (RED); `none` — hiçbir yüklü listede yok, `unavailableStates`
 * kullanılamayan (yüklenememiş ya da süresi geçmiş) isteğe bağlı ülke listeleri: boş değilse kurum onlardan birinde olabilir →
 * "bilinmiyor" (INDETERMINATE), boşsa RED.
 */
export type IssuerIdResolution =
  | { kind: "found"; issuerId: string; stateCode: string }
  | { kind: "ambiguous"; stateCodes: string[] }
  | { kind: "none"; unavailableStates: string[] };

export interface TrustSource {
  /**
   * ADR-0093 UL1: kurum kimliğini belgenin imza sertifikasının SHA-256 parmak izinden (onaltılık) ve kurumun kayıtlı olduğu ülke listesinin ülke kodundan
   * çözer (SPEC-ID-0002). `iss` hiçbir zaman kaynak değildir. Bayat kaynakta `none` (sonraki sorular zaten UNKNOWN döner).
   * Uygulamayan eski kaynaklarda çağıran eski türetmeye (`computeIssuerId(politikanın ülkesi, DER)`) düşer.
   */
  resolveIssuerId?(leafCertFingerprintHex: string): IssuerIdResolution;
  /**
   * ADR-0093 UL2: LOTL'da ETKİN olup şu an kullanılamayan (yüklenemeyen ya da `next_update`'i geçmiş) isteğe bağlı ülke listeleri.
   * Doğrulayıcı zinciri hiçbir köke bağlayamadığında RED demeden önce buna bakar (FD3 ile aynı ilke).
   */
  unavailableStates?(): string[];
  /**
   * C1 — belge veren, belgenin `iat` anında belge verebilir miydi VE şu an askıda değil mi (ADR-0088 SI1). Askıdaki kurumun
   * belgesi için NO; nedeni ayırmak için `isIssuerSuspended`.
   */
  isCredentialAcceptable(issuerId: string, iat: number): Tri;
  /**
   * ADR-0088: kurum şu an (doğrulama anında) güven listesinde askıda mı. YES → o kurumun bütün belgeleri reddedilir (C1 NO);
   * askı kalkınca NO döner ve askıdan önce verilmiş belgeler yeniden kabul edilir. Kayıt yoksa NO; kaynak bayatsa UNKNOWN.
   */
  isIssuerSuspended?(issuerId: string): Tri;
  isCredentialSchemaAcceptable(issuerId: string, schemaId: string, iat: number): Tri;
  isRecognizedBy(stateCode: string, issuerId: string): Tri;
  schemaContentHash(schemaId: string): string | null;
  /** ADR-0010 K4: geçerli tüm sürüm özetleri (güncel dahil); kayıt yoksa boş */
  schemaContentHashes(schemaId: string): string[];
  statusAnchor(listId: string): StatusAnchorRow | null;
  relyingParty(clientId: string): RelyingParty | null;
  /** ADR-0034: kalıcı kayıt kimliğiyle (alan adı) — sertifika yenilemesinden etkilenmez. */
  relyingPartyByDnsName(dnsName: string): RelyingParty | null;
  issuer(issuerId: string): Issuer | null;
  schema(schemaId: string): SchemaEntry | null;
  /**
   * ADR-0093 UL2: tür, şu an kullanılamayan (eksik değil; yüklenmiş ama bayat ya da geri sarılmış) bir ülke listesinin ulusal
   * şeması mı — `schema()` null döndüğünde doğrulayıcı RED yerine INDETERMINATE verir. Hiç yüklenmemiş listenin şeması bilinemez;
   * o durumda `unavailableStates()` boş değilse doğrulayıcı yine INDETERMINATE verir.
   */
  schemaUnavailable?(schemaId: string): boolean;
  isWalletProviderKey(fingerprintHex: string): Tri;
  /** ADR-0032 ZK2: imzalı listede kabul edilen ZK devresi (yalnız ACTIVE); yoksa null → ispat RED. */
  zkCircuit?(circuitId: string): ZkCircuit | null;
  /** ADR-0032: imzalı listedeki tüm ETKİN ZK devreleri (DCQL `zk_system_type` için). */
  zkCircuits?(): ZkCircuit[];
  freshness(): { source: "list" | "chain"; version: number; ageSec: number; healthy: boolean };
  /**
   * ADR-0036 federasyon: belge zinciri bir dış liste çapasına bağlandıysa o kurumun Tamga gösterimi. Çapa dış listede değilse
   * null (Tamga kaydı aranır). Liste bayatsa ya da eksikse tri=UNKNOWN; tür kapsam dışıysa NO (FD2). "Eksik" (0.8.3, FD3):
   * LOTL'da ETKİN olup yüklenememiş (verilmemiş, imzası doğrulanamamış, geri sarılmış) bir dış liste bu türe kefil olabiliyorsa
   * ve çapa bir Tamga kökü değilse cevap null değil UNKNOWN'dur.
   */
  externalIssuerByAnchor?(anchorFingerprint: string, vct: string, iat: number): ExternalIssuerAnswer | null;
  /**
   * ADR-0036 FD3 (0.8.3): bu belge türüne (`vct` / docType) kefil olabilecek, LOTL'da ETKİN ama şu an KULLANILAMAYAN (yüklenememiş
   * ya da `NextUpdate`'i geçmiş) dış listenin kimliği; yoksa null. Böyle bir listenin çapaları kök kümesine girmez
   * (`externalAnchorCertsDer`); doğrulayıcı zinciri hiçbir köke bağlayamadığında RED vermeden önce buna bakar: null değilse
   * sonuç "bilinmiyor"dur (INDETERMINATE), RED değil.
   */
  unavailableExternalListFor?(vct: string): string | null;
  /** ADR-0036: tazelik içindeki dış listelerin çapa sertifikaları (DER) — doğrulayıcının kök kümesine eklenir. */
  externalAnchorCertsDer?(): Uint8Array[];
  /** ADR-0036: dış cüzdan sağlayıcısının kapsamındaki en az anahtar deposu (yoksa null). */
  walletProviderMinKeyStorage?(fingerprintHex: string): string | null;
  /** ADR-0049 (0.6.0): "Tamga Network'te listeli" göstergesi için imzalı listedeki cüzdan sağlayıcısı kaydı. */
  walletProviderListing?(providerId: string, opts?: WalletProviderListingOptions): WalletProviderListing;
  /**
   * ADR-0089 K5: WIA/KA imza anahtarının (sertifika SHA-256 parmak izi, onaltılık) ait olduğu Tamga listesindeki cüzdan sağlayıcısının
   * kimliği — anahtarın ve sağlayıcının durumundan bağımsız (askıdaki/iptal edilmiş sağlayıcının anahtarı da bulunur). Liste bayatsa,
   * anahtar bir dış listeden geliyorsa ya da hiçbir kayıtta yoksa null. Durum için `walletProviderListing`.
   */
  walletProviderOfKey?(fingerprintHex: string): string | null;
  /**
   * ADR-0012 K5 / ADR-0069: imzalı listedeki kapı grubu (doğrulayıcı kaydının `terminal_groups[]`'i). Listede yoksa ya da liste
   * bayatsa null. `active` = doğrulayıcı ACTIVE ve grup şu an geçerlilik aralığında (geri çekilmiş grup `active: false`).
   * "Liste bayat" ile "grup listede yok"u ayırmak için önce `freshness().healthy`'ye bakın: sağlıksız kaynakta null "bilinmiyor"
   * demektir ve kapı kapalı kalmalıdır (bir kez listelenmiş grup ya da kuruma bağlı anahtar için; ADR-0069 TG3).
   */
  terminalGroup?(groupId: string): TerminalGroupAnswer | null;
  /** ADR-0069 (hazırlık): sertifikalı kapı — sertifika parmak izinin (SHA-256, onaltılık) bağlı olduğu ETKİN kapı grubu. */
  terminalGroupByCertFingerprint?(fingerprintHex: string): TerminalGroupAnswer | null;
}

/** ADR-0069: kapı grubu cevabı — grup kaydı, bağlı olduğu doğrulayıcının kalıcı kimliği ve şu an etkin mi. */
export interface TerminalGroupAnswer {
  group: TerminalGroup;
  rp_dns_name: string;
  active: boolean;
}

export interface WalletProviderListingOptions {
  /** cüzdan çözümünün kimliği (`solutions[].solution_id`); verilirse çözüm kaydı da `ACTIVE` olmalı */
  solutionId?: string;
  /** cüzdan biriminin iptal edildiğini cüzdan biliyor (sağlayıcının iptali, kişinin isteği ya da WIA iptal listesi) */
  unitRevoked?: boolean;
}
/** Göstergenin neden gizlendiği (ADR-0049 K3) — gösterilmiyorsa biri. */
export type WalletProviderListingHidden =
  | "list_unavailable"
  | "sandbox"
  | "not_listed"
  | "provider_not_active"
  | "solution_not_listed"
  | "solution_not_active"
  | "unit_revoked";
export interface WalletProviderListing {
  /** göstergeyi göster: kayıt (ve varsa çözüm) `ACTIVE`, liste doğrulanmış ve taze, gerçek ağ, birim iptal edilmemiş */
  listed: boolean;
  /** gizlenme nedeni (`listed` false iken) */
  hidden?: WalletProviderListingHidden;
  provider_id: string;
  /** kaydın durumu (`ACTIVE`, `SUSPENDED`, `REVOKED`, `RESERVED` …); kayıt yoksa null */
  status: string | null;
  /** sağlayıcının resmî adı (imzalı listeden); kayıt yoksa null */
  legal_name: string | null;
  /** sağlayıcının etkin WIA/KA imza anahtarının SHA-256 parmak izi (ilk etkin anahtar); yoksa null */
  fingerprint: string | null;
  /** çözüm kaydı (verildiyse ve listede varsa) */
  solution?: { solution_id: string; status: string; security_level?: string; min_version?: string };
  /** listenin yayın zamanı ve sürümü (kayıt sayfası için) */
  list_issued_at: string | null;
  list_version: number | null;
}

export interface ExternalIssuerAnswer {
  tri: Tri;
  /** Doğrulama politikası için Tamga biçiminde kayıt (kapsamdan: kategori, güven seviyesi, sınıf). */
  issuer: Issuer | null;
  list_id: string;
  territory: string;
  recognized_by: string[];
  /** Dış listenin bu kurum için bildirdiği iptal sunucularının alan adları (hizmet erişim noktaları; yoksa boş) */
  status_hosts: string[];
}

const sec = (iso: string) => Math.floor(new Date(iso).getTime() / 1000);

/** iat anındaki statü (status_history `since` sıralı varsayılır; sıralanır). */
export function statusAt(history: StatusHistoryEntry[], iat: number): StatusHistoryEntry | null {
  const sorted = [...history].sort((a, b) => sec(a.since) - sec(b.since));
  let cur: StatusHistoryEntry | null = null;
  for (const h of sorted) {
    if (sec(h.since) <= iat) cur = h;
    else break;
  }
  return cur;
}
/**
 * ADR-0099 VT1: kayıt ele geçirilme nedeniyle sert iptal edildi mi (`invalidates_from` yazılı REVOKED girdisi). Belgenin verilme
 * anı burada kullanılmaz: geriye tarihlenmiş belge de düşer.
 */
function hardRevoked(history: StatusHistoryEntry[]): boolean {
  return history.some((h) => h.status === "REVOKED" && h.invalidates_from !== undefined);
}

export class ListTrustSource implements TrustSource {
  constructor(
    private store: TrustStore,
    private now: () => Date = () => new Date(),
  ) {}

  private unhealthy(): boolean {
    const f = this.store.getFreshness();
    return !f || !f.healthy || (f.staleAfter !== undefined && this.now().getTime() > f.staleAfter.getTime());
  }

  /**
   * ADR-0093 UL2: isteğe bağlı ülke listesi kullanılabilir mi — yüklenmiş ve `next_update`'i geçmemiş. Zorunlu listeler genel
   * tazelikle (`unhealthy`) denetlenir; burada hep kullanılabilir sayılır.
   */
  private stateUsable(cc: string | undefined): boolean {
    if (cc === undefined) return true;
    if (this.store.unavailable_states.has(cc)) return false;
    const d = this.store.optional_national_deadlines.get(cc);
    return d === undefined || this.now().getTime() <= d.getTime();
  }
  /** Kurum kaydı kullanılamayan bir ülke listesinden mi (ADR-0093 UL2 → UNKNOWN). */
  private issuerStateUnusable(issuerId: string): boolean {
    return !this.stateUsable(this.store.issuer_states.get(issuerId));
  }

  unavailableStates(): string[] {
    if (this.unhealthy()) return [];
    const out = new Set(this.store.unavailable_states);
    for (const cc of this.store.optional_national_deadlines.keys()) if (!this.stateUsable(cc)) out.add(cc);
    return [...out].sort();
  }

  resolveIssuerId(leafCertFingerprintHex: string): IssuerIdResolution {
    if (this.unhealthy() || !/^[0-9a-fA-F]{64}$/.test(leafCertFingerprintHex))
      return { kind: "none", unavailableStates: [] };
    const hits: Array<{ issuerId: string; stateCode: string }> = [];
    for (const [cc, { list }] of this.store.national) {
      // kullanılamayan (bayat, geri sarılmış) listenin kaydı karar vermez — o ülke `none.unavailableStates`'te görünür
      if (!this.stateUsable(cc)) continue;
      const id = idFromFingerprintHex(cc, leafCertFingerprintHex);
      if (list.issuers.some((i) => i.issuer_id === id)) hits.push({ issuerId: id, stateCode: cc });
    }
    if (hits.length > 1) return { kind: "ambiguous", stateCodes: hits.map((h) => h.stateCode).sort() };
    if (hits.length === 1) return { kind: "found", ...hits[0] };
    return { kind: "none", unavailableStates: this.unavailableStates() };
  }

  isCredentialAcceptable(issuerId: string, iat: number): Tri {
    if (this.unhealthy()) return "UNKNOWN";
    const i = this.store.issuers.get(issuerId);
    if (!i) return "NO";
    if (this.issuerStateUnusable(issuerId)) return "UNKNOWN";
    if (iat < sec(i.valid_from) || iat > sec(i.valid_until)) return "NO";
    const st = statusAt(i.status_history, iat);
    if (!st || st.status !== "ACTIVE") return "NO";
    // ADR-0099 VT1: ele geçirilmede verilme anından bağımsız ret
    if (hardRevoked(i.status_history)) return "NO";
    // ADR-0088 SI1: kurum şu an askıdaysa verilme anından bağımsız ret (askı kalkınca yeniden kabul — SI2)
    if (this.suspendedNow(i)) return "NO";
    // Kök CA: iat anında ACTIVE/ROLLING_OVER olmalı; REVOKED kök tüm altını düşürür (CA2)
    const ca = this.store.root_cas.get(i.parent_ca_id);
    if (!ca) return "NO";
    const cst = statusAt(ca.status_history, iat);
    if (!cst || !["ACTIVE", "ROLLING_OVER"].includes(cst.status)) return "NO";
    if (ca.status_history.some((h) => h.status === "REVOKED")) return "NO";
    return "YES";
  }

  isIssuerSuspended(issuerId: string): Tri {
    if (this.unhealthy()) return "UNKNOWN";
    const i = this.store.issuers.get(issuerId);
    if (!i) return "NO";
    if (this.issuerStateUnusable(issuerId)) return "UNKNOWN";
    return this.suspendedNow(i) ? "YES" : "NO";
  }
  /** Doğrulama anındaki durum `SUSPENDED` mı (durum geçmişinden: `since` ≤ şimdi olan son değişiklik). */
  private suspendedNow(i: Issuer): boolean {
    const nowSec = Math.floor(this.now().getTime() / 1000);
    return statusAt(i.status_history, nowSec)?.status === "SUSPENDED";
  }

  isCredentialSchemaAcceptable(issuerId: string, schemaId: string, iat: number): Tri {
    if (this.unhealthy()) return "UNKNOWN";
    if (this.store.issuers.has(issuerId) && this.issuerStateUnusable(issuerId)) return "UNKNOWN";
    // ülke şeması ancak listesi kullanılabilirken geçerli
    if (!this.stateUsable(this.store.schemaOwnerState(schemaId))) return "UNKNOWN";
    const s = this.store.schemas.get(schemaId);
    if (!s) return "NO";
    const sst = statusAt(s.status_history, iat);
    if (!sst || sst.status !== "ACTIVE") return "NO"; // DEPRECATED sonrası ihraç → NO; öncesi → geçmiş ACTIVE
    if (s.status_history.some((h) => h.status === "REVOKED")) return "NO";
    const auths = this.store.issuer_schema_auth.get(issuerId) ?? [];
    const ok = auths.some(
      (a) =>
        a.schema_id === schemaId &&
        a.allowed &&
        sec(a.valid_from) <= iat &&
        (a.valid_until === null || iat < sec(a.valid_until)),
    );
    return ok ? "YES" : "NO"; // D9/I1: varsayılan false (allowlist)
  }

  isRecognizedBy(stateCode: string, issuerId: string): Tri {
    if (this.unhealthy()) return "UNKNOWN";
    const i = this.store.issuers.get(issuerId);
    if (!i) return "NO";
    // ADR-0093: kurumun ülkesi, kaydın geldiği liste (yalıtım: bir kimlik tek listede)
    const issuerState = this.store.issuer_states.get(issuerId);
    if (!issuerState) return "NO";
    if (!this.stateUsable(issuerState)) return "UNKNOWN";
    if (issuerState === stateCode) return "YES";
    return this.store.recognition.get(stateCode)?.has(issuerState) ? "YES" : "NO";
  }

  schemaContentHash(schemaId: string): string | null {
    if (this.unhealthy() || !this.stateUsable(this.store.schemaOwnerState(schemaId))) return null;
    return this.store.schemas.get(schemaId)?.content_hash ?? null;
  }
  schemaContentHashes(schemaId: string): string[] {
    if (this.unhealthy() || !this.stateUsable(this.store.schemaOwnerState(schemaId))) return [];
    const s = this.store.schemas.get(schemaId);
    if (!s) return [];
    return s.content_hashes?.length ? s.content_hashes : [s.content_hash];
  }
  statusAnchor(listId: string): StatusAnchorRow | null {
    if (this.unhealthy()) return null;
    return this.store.status_anchors.get(listId) ?? null;
  }
  /**
   * İstemci kimliğiyle (`x509_hash:…`) doğrulayıcı. Ülkeler arası ad kuralı BURADA da uygulanır (0.8.3; ADR-0075): kaydın
   * `dns_name`'i yüklü ülke listelerinde belirsizse (iptal edilmemiş birden çok kayıt ya da makinece okunur devir kaydı yok)
   * null — alan adıyla aramayla (`relyingPartyByDnsName`) aynı cevap. Kural kaynağın içinde olduğundan çağıranın ayrıca
   * denetlemesi gerekmez. Yalnız YÜKLÜ listeler arasında görülür: tek ülke listesi yükleyen istemci başka listeyi bilemez.
   */
  relyingParty(clientId: string): RelyingParty | null {
    if (this.unhealthy()) return null;
    const rp = this.store.relying_parties.get(clientId) ?? null;
    if (rp?.dns_name && this.dnsAmbiguous(rp.dns_name.toLowerCase())) return null;
    // ADR-0093 UL2: kullanılamayan ülke listesinin kaydı geçerli sayılmaz
    if (rp && !this.stateUsable(this.store.relyingPartyOwner(clientId))) return null;
    return rp;
  }
  /**
   * Kalıcı kimlikle (ADR-0034) doğrulayıcı. Aynı `dns_name` birden çok ülke listesinde görünürse iptal edilmemiş tek kayıt alınır
   * (ADR-0075 devri: eski listede `REVOKED`, yenide `ACTIVE`); iptal edilmemiş kayıt birden çoksa hangisinin geçerli olduğu
   * belirsizdir — null (kapalı güvenli; 2026-11-04).
   */
  relyingPartyByDnsName(dnsName: string): RelyingParty | null {
    if (this.unhealthy()) return null;
    const dns = dnsName.toLowerCase();
    if (this.dnsAmbiguous(dns)) return null;
    const rp = this.store.relying_parties_by_dns.get(dns) ?? null;
    if (rp && !this.stateUsable(this.store.relyingPartyStateOf(dns))) return null;
    return rp;
  }
  /** Aynı `dns_name` iptal edilmemiş birden çok ülke listesi kaydında (2026-11-04; ADR-0075). */
  private dnsAmbiguous(dns: string): boolean {
    return this.store.relyingPartyAmbiguous(dns);
  }
  /** Kayıtlı tüm belge verenler (kurum dizini; ADR-0015 K2). Kişisel veri yok. Bayat kaynakta boş. */
  issuers(): Issuer[] {
    if (this.unhealthy()) return [];
    return [...this.store.issuers.values()].filter((i) => !this.issuerStateUnusable(i.issuer_id));
  }
  issuer(issuerId: string): Issuer | null {
    if (this.unhealthy() || this.issuerStateUnusable(issuerId)) return null;
    return this.store.issuers.get(issuerId) ?? null;
  }
  schema(schemaId: string): SchemaEntry | null {
    if (this.unhealthy() || !this.stateUsable(this.store.schemaOwnerState(schemaId))) return null;
    return this.store.schemas.get(schemaId) ?? null;
  }
  schemaUnavailable(schemaId: string): boolean {
    if (this.unhealthy()) return false;
    const owner = this.store.schemaOwnerState(schemaId);
    return owner !== undefined && !this.stateUsable(owner);
  }
  /** ADR-0032 ZK2: yalnız ETKİN (ACTIVE) devreler; bayat kaynakta boş. */
  zkCircuits(): ZkCircuit[] {
    if (this.unhealthy()) return [];
    return [...this.store.zk_circuits.values()].filter((c) => c.status === "ACTIVE");
  }

  /** ADR-0032 ZK2: devre yalnız ACTIVE ise döner (askıdaki/geri çekilmiş/bilinmeyen → null → ispat RED). */
  zkCircuit(circuitId: string): ZkCircuit | null {
    if (this.unhealthy()) return null;
    const c = this.store.zk_circuits.get(circuitId);
    return c && c.status === "ACTIVE" ? c : null;
  }

  isWalletProviderKey(fp: string): Tri {
    if (this.unhealthy()) return "UNKNOWN";
    // ADR-0036 K3: iki dış liste aynı anahtara kefil → hangisinin kuralları geçerli belli değil
    if (this.store.external_wallet_conflicts.has(fp)) return "UNKNOWN";
    const ext = this.store.external_wallet_keys.get(fp);
    if (ext) return this.externalFresh(ext.list_id) ? "YES" : "UNKNOWN";
    if (this.store.wallet_provider_keys.has(fp)) return "YES";
    // FD3: cüzdan sağlayıcılarına kefil olabilen ETKİN bir dış liste yüklenememişse anahtar orada olabilir — "yok" denemez
    return this.unloadedExternalLists().some((p) => p.scope.entity_kinds.includes("wallet_provider"))
      ? "UNKNOWN"
      : "NO";
  }

  /**
   * ADR-0036 FD3: LOTL'da ETKİN olup bu yüklemede depoya uygulanmamış dış listeler (verilmemiş, imzası / ülkesi doğrulanamamış,
   * geri sarılmış ya da biçimi okunamayan). Tamga listelerinin tazeliğini bozmazlar; yalnız onlara bağlı sorular UNKNOWN olur.
   */
  private unloadedExternalLists() {
    return (this.store.lotl?.external_lists ?? []).filter(
      (p) => p.status === "ACTIVE" && !this.store.external_lists.has(p.list_id),
    );
  }
  /** Bu türe belge veren olarak (PID / EAA) kefil olabilen dış liste mi. */
  private static vouchesFor(p: { scope: { entity_kinds: string[]; vct?: string[] } }, vct: string): boolean {
    return (
      (p.scope.entity_kinds.includes("pid_provider") || p.scope.entity_kinds.includes("eaa_provider")) &&
      (p.scope.vct ?? []).includes(vct)
    );
  }
  unavailableExternalListFor(vct: string): string | null {
    const missing = this.unloadedExternalLists().find((p) => ListTrustSource.vouchesFor(p, vct));
    if (missing) return missing.list_id;
    for (const st of this.store.external_lists.values())
      if (
        st.pointer.status === "ACTIVE" &&
        ListTrustSource.vouchesFor(st.pointer, vct) &&
        !this.externalFresh(st.pointer.list_id)
      )
        return st.pointer.list_id;
    return null;
  }

  /** ADR-0036: dış liste yüklü ve NextUpdate geçmemiş mi (Tamga listesi de sağlıklı olmalı). */
  private externalFresh(listId: string): boolean {
    const st = this.store.external_lists.get(listId);
    return !!st && !this.unhealthy() && this.now().getTime() <= st.nextUpdate.getTime();
  }

  externalIssuerByAnchor(anchorFingerprint: string, vct: string, iat: number): ExternalIssuerAnswer | null {
    let ent = this.store.external_anchors.get(anchorFingerprint);
    // ADR-0036 K3: sertifika birden çok dış listede — bu türü kapsayan TEK listenin kaydı cevaplar; birden çoksa belirsiz (UNKNOWN,
    // RED değil); hiçbiri kapsamıyorsa ilk belge verme kaydı (aşağıda kapsam dışı → NO; erişim CA'sı → null)
    const claims = this.store.external_anchor_claims.get(anchorFingerprint);
    if (claims) {
      const issuing = claims.filter((e) => e.kind === "pid_provider" || e.kind === "eaa_provider");
      const fit = issuing.filter((e) => (e.scope.vct ?? []).includes(vct));
      if (fit.length > 1)
        return {
          tri: "UNKNOWN",
          issuer: null,
          list_id: fit[0].list_id,
          territory: fit[0].territory,
          recognized_by: [],
          status_hosts: [],
        };
      ent = fit[0] ?? issuing[0] ?? ent;
    }
    if (!ent) {
      // FD3: çapa yüklü hiçbir dış listede yok. Tamga köküyse soru dış listeye bağlı değildir (null → Tamga kaydı aranır);
      // değilse ve bu türe kefil olabilen ETKİN bir dış liste yüklenememişse çapa o listede olabilir → UNKNOWN (RED değil).
      const fp = anchorFingerprint.toLowerCase();
      for (const ca of this.store.root_cas.values()) if (ca.cert_fingerprint_sha256 === fp) return null;
      const missing = this.unloadedExternalLists().find((p) => ListTrustSource.vouchesFor(p, vct));
      if (!missing) return null;
      return {
        tri: "UNKNOWN",
        issuer: null,
        list_id: missing.list_id,
        territory: missing.territory,
        recognized_by: missing.scope.recognized_by ?? (missing.territory === "EU" ? [] : [missing.territory]),
        status_hosts: [],
      };
    }
    if (ent.kind === "access_ca" || ent.kind === "wallet_provider") return null;
    const base = {
      list_id: ent.list_id,
      territory: ent.territory,
      recognized_by: ent.scope.recognized_by ?? (ent.territory === "EU" ? [] : [ent.territory]),
      status_hosts: ent.status_hosts ?? [],
    };
    if (!this.externalFresh(ent.list_id)) return { tri: "UNKNOWN", issuer: null, ...base };
    if (!(ent.scope.vct ?? []).includes(vct)) return { tri: "NO", issuer: null, ...base };
    return { tri: "YES", issuer: externalIssuerRecord(ent, iat), ...base };
  }

  externalAnchorCertsDer(): Uint8Array[] {
    // birden çok listedeki sertifika: kayıtlarından biri taze bir belge verme hizmetiyse kök kümesinde (bir kez)
    return [...this.store.external_anchors.entries()]
      .filter(([fp, e]) =>
        (this.store.external_anchor_claims.get(fp) ?? [e]).some(
          (x) => (x.kind === "pid_provider" || x.kind === "eaa_provider") && this.externalFresh(x.list_id),
        ),
      )
      .map(([, e]) => e.cert_der);
  }

  /**
   * Yüklü ve taze dış listeler (0.5.2; DCQL `trusted_authorities` türü `etsi_tl` — cüzdan `matchDcql` `trustedLists`): listenin
   * özgün yayın adresi (`list_url`) ve belge verme hizmeti sertifikaları (PID / EAA sağlayıcıları).
   */
  externalTrustedLists(): Array<{ uri: string; certsDer: Uint8Array[] }> {
    const out = new Map<string, Uint8Array[]>();
    const all = [...this.store.external_anchors.entries()].flatMap(
      ([fp, e]) => this.store.external_anchor_claims.get(fp) ?? [e],
    );
    for (const e of all) {
      if ((e.kind !== "pid_provider" && e.kind !== "eaa_provider") || !this.externalFresh(e.list_id)) continue;
      const uri = this.store.external_lists.get(e.list_id)?.pointer.list_url;
      if (!uri) continue;
      if (!out.has(uri)) out.set(uri, []);
      out.get(uri)!.push(e.cert_der);
    }
    return [...out].map(([uri, certsDer]) => ({ uri, certsDer }));
  }

  /**
   * ADR-0049 K2/K3: göstergeye dokununca gösterilecek imzalı kayıt ve göstergenin görünüp görünmeyeceği. Bilgi yüklü (imzası
   * doğrulanmış) listeden okunur; ağ isteği yok. Gizlenir: liste bayat ya da yok, sandbox listesi, kayıt yok ya da `ACTIVE` değil,
   * çözüm kaydı yok ya da `ACTIVE` değil, birim iptal edilmiş.
   */
  walletProviderListing(providerId: string, opts: WalletProviderListingOptions = {}): WalletProviderListing {
    const lotl = this.store.lotl as unknown as
      | {
          version?: number;
          environment?: string;
          issued_at?: string;
          wallet_providers: Array<{
            provider_id: string;
            legal_name: string;
            status: string;
            wua_signing_keys: Array<{
              fingerprint_sha256: string;
              status?: string;
              valid_from?: string;
              valid_to?: string;
            }>;
            solutions?: Array<{ solution_id: string; status: string; security_level?: string; min_version?: string }>;
          }>;
        }
      | undefined;
    const base = { provider_id: providerId, status: null, legal_name: null, fingerprint: null };
    const listMeta = {
      list_issued_at: lotl?.issued_at ?? null,
      list_version: typeof lotl?.version === "number" ? lotl.version : null,
    };
    const hide = (
      hidden: WalletProviderListingHidden,
      extra: Partial<WalletProviderListing> = {},
    ): WalletProviderListing => ({
      listed: false,
      hidden,
      ...base,
      ...listMeta,
      ...extra,
    });
    if (!lotl || this.unhealthy()) return { ...hide("list_unavailable"), list_issued_at: null, list_version: null };
    const wp = lotl.wallet_providers.find((w) => w.provider_id === providerId);
    if (!wp) return hide("not_listed");
    const fp = [...activeFps(wp.wua_signing_keys, this.now())][0] ?? null;
    const rec = { status: wp.status, legal_name: wp.legal_name, fingerprint: fp };
    const sol = opts.solutionId ? wp.solutions?.find((x) => x.solution_id === opts.solutionId) : undefined;
    const solution = sol
      ? {
          solution: {
            solution_id: sol.solution_id,
            status: sol.status,
            ...(sol.security_level ? { security_level: sol.security_level } : {}),
            ...(sol.min_version ? { min_version: sol.min_version } : {}),
          },
        }
      : {};
    if ((lotl.environment ?? "production") !== "production") return hide("sandbox", { ...rec, ...solution });
    if (wp.status !== "ACTIVE") return hide("provider_not_active", { ...rec, ...solution });
    if (opts.solutionId && !sol) return hide("solution_not_listed", rec);
    if (sol && sol.status !== "ACTIVE") return hide("solution_not_active", { ...rec, ...solution });
    if (opts.unitRevoked) return hide("unit_revoked", { ...rec, ...solution });
    return { listed: true, provider_id: providerId, ...rec, ...solution, ...listMeta };
  }

  /**
   * Grup kimliği bütün listelerde TEK olmalı: aynı `group_id` birden çok doğrulayıcı kaydında (ör. iki ülke listesinde) görünürse
   * hangisinin kapısı olduğu belirsizdir — kapı kapalı (null; 2026-11-04). Yayıncı kendi listesinde tekrarı zaten reddeder.
   */
  terminalGroup(groupId: string): TerminalGroupAnswer | null {
    if (this.unhealthy()) return null;
    const hits = this.terminalGroupsAll().filter((a) => a.group.group_id === groupId);
    return hits.length === 1 ? hits[0] : null;
  }
  /**
   * Sertifika parmak izinin bağlı olduğu ETKİN grup. Aynı parmak izi birden çok etkin grupta görünürse hangi kapının olduğu
   * belirsizdir — null (kapalı güvenli; 2026-11-04). Geri çekilmiş gruptaki eski kayıt belirsizlik saymaz (sertifika yeni gruba
   * taşınabilir).
   */
  terminalGroupByCertFingerprint(fp: string): TerminalGroupAnswer | null {
    if (this.unhealthy()) return null;
    const f = fp.toLowerCase();
    const hits = this.terminalGroupsAll().filter((a) => a.active && (a.group.cert_fingerprints ?? []).includes(f));
    return hits.length === 1 ? hits[0] : null;
  }
  /**
   * Bütün kapı grupları (doğrulayıcı kayıtları üzerinden; aynı grup kimliği iki kez yayımlanmaz — yayıncı denetler). Etkin:
   * doğrulayıcı ACTIVE, zaman penceresi içinde VE grubun kurumu (`institution_id`: belge verenin `slug`'ı ya da doğrulayıcının
   * `dns_name`'i) listede ACTIVE (kontrol 2026-11-03, K12: geri çekilmiş kurumun kapısı listeyle birlikte kapanır). Kurumsuz eski
   * grup yalnız doğrulayıcı ve zamanla değerlendirilir (yayıncı etkin grupta kurum ister). `dns_name`'i birden çok ülke
   * listesinde görünen doğrulayıcının grupları etkin sayılmaz (kimlik belirsiz; 2026-11-04).
   */
  private terminalGroupsAll(): TerminalGroupAnswer[] {
    const now = this.now().getTime();
    const out: TerminalGroupAnswer[] = [];
    for (const rp of this.store.relying_parties_by_dns.values())
      for (const g of rp.terminal_groups ?? []) {
        const from = Date.parse(g.valid_from);
        const until = g.valid_until ? Date.parse(g.valid_until) : Number.POSITIVE_INFINITY;
        const ambiguous =
          this.dnsAmbiguous(rp.dns_name) || !this.stateUsable(this.store.relyingPartyStateOf(rp.dns_name));
        const institutionActive =
          g.institution_id === undefined || this.institutionActive(g.institution_id, rp.dns_name);
        out.push({
          group: g,
          rp_dns_name: rp.dns_name,
          active: rp.status === "ACTIVE" && !ambiguous && from <= now && now < until && institutionActive,
        });
      }
    return out;
  }
  /**
   * Kapı grubunun kurumu listede ACTIVE mi (belge veren `slug` ya da doğrulayıcı `dns_name`). `slug` ülke listesi başınadır:
   * grubu taşıyan doğrulayıcının ülke listesi biliniyorsa yalnız o listedeki belge verenlere bakılır (`institution_id` + ülke;
   * 2026-11-04). Eşleşme birden çoksa (ör. ülkesi bilinmeyen kayıtta iki listede aynı `slug`) ya da kurum doğrulayıcısının
   * `dns_name`'i iki listede görünüyorsa kurum belirsizdir — kapalı (false).
   */
  private institutionActive(id: string, rpDns: string): boolean {
    const dns = id.toLowerCase();
    const rp = this.store.relying_parties_by_dns.get(dns);
    if (rp)
      return !this.dnsAmbiguous(dns) && rp.status === "ACTIVE" && this.stateUsable(this.store.relyingPartyStateOf(dns));
    const state = this.store.relyingPartyStateOf(rpDns);
    const hits = [...this.store.issuers.values()].filter(
      (i) => i.slug === id && (state === undefined || this.store.issuer_states.get(i.issuer_id) === state),
    );
    return hits.length === 1 && hits[0].status === "ACTIVE" && !this.issuerStateUnusable(hits[0].issuer_id);
  }

  walletProviderOfKey(fp: string): string | null {
    if (this.unhealthy() || this.store.external_wallet_keys.has(fp)) return null;
    const lotl = this.store.lotl as unknown as
      | { wallet_providers?: Array<{ provider_id: string; wua_signing_keys?: Array<{ fingerprint_sha256: string }> }> }
      | undefined;
    const fpl = fp.toLowerCase();
    return (
      lotl?.wallet_providers?.find((w) =>
        (w.wua_signing_keys ?? []).some((k) => k.fingerprint_sha256.toLowerCase() === fpl),
      )?.provider_id ?? null
    );
  }

  walletProviderMinKeyStorage(fp: string): string | null {
    if (this.unhealthy()) return null;
    return this.store.external_wallet_keys.get(fp)?.scope.min_key_storage ?? null;
  }

  freshness() {
    const f = this.store.getFreshness();
    if (!f) return { source: "list" as const, version: 0, ageSec: Number.POSITIVE_INFINITY, healthy: false };
    return {
      source: f.source,
      version: f.lotlVersion,
      ageSec: Math.floor((this.now().getTime() - f.loadedAt.getTime()) / 1000),
      healthy: !this.unhealthy(),
    };
  }
}

/**
 * Dış kurum için politika kaydı: Tamga `Issuer` biçiminde ama işaretli (`external`). issuer_url yok (iss tutarlılığı Tamga
 * kaydına özgü), iptal listesi imzacısı = kurumun dış listedeki iptal hizmeti (yoksa çapanın kendisi).
 */
function externalIssuerRecord(ent: ExternalEntity, iat: number): Issuer {
  const since = new Date(Math.max(0, iat - 1) * 1000).toISOString();
  return {
    issuer_id: `0x${ent.cert_fingerprint}`,
    slug: `ext-${ent.list_id}`.slice(0, 32),
    legal_name: ent.name,
    category: ent.scope.category ?? (ent.kind === "pid_provider" ? "IDENTITY" : "OTHER"),
    assurance: ent.scope.assurance ?? "I1",
    class: ent.scope.class ?? "EAA",
    parent_ca_id: `external:${ent.cert_fingerprint}`,
    cert_fingerprint_sha256: ent.cert_fingerprint,
    issuer_url: "",
    status_list_base: "",
    status: "ACTIVE",
    valid_from: since,
    valid_until: "9999-12-31T00:00:00Z",
    successor_id: null,
    status_history: [{ status: "ACTIVE", since }],
    schema_authorizations: [],
    delegate_keys: ent.status_signer_fps.map((fp) => ({
      fingerprint_sha256: fp,
      purpose: "status_list",
      status: "ACTIVE" as const,
    })),
    external: { list_id: ent.list_id, territory: ent.territory },
  } as Issuer;
}
