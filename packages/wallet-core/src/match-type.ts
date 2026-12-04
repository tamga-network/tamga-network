/**
 * Eşleşmenin sunulan türü (iç yardımcı; paket dışına açılmaz). Güvenlik incelemesi 2026-12-02: sorgu, kayıt sertifikası ve
 * kayıttaki kullanım hep sunulan temsilin türüyle karşılaştırılır — belgenin SD-JWT `vct`'siyle değil:
 *  - `mso_mdoc_zk`: ZK kopyasının docType'ı (ADR-0044; Tamga'da `ZK_COPY_VCT`);
 *  - `mso_mdoc`: belgenin mdoc docType'ı (`mdocDocTypeFor`: AB PID `urn:eudi:pid:1` → `eu.europa.ec.eudi.pid.1`);
 *  - `dc+sd-jwt`: `vct`.
 */
import { mdocDocTypeFor } from "./mdoc.js";
import type { StoredCredential } from "./store.js";

export function presentedTypeOf(match: {
  format?: "dc+sd-jwt" | "mso_mdoc" | "mso_mdoc_zk";
  credential: Pick<StoredCredential, "vct" | "zk">;
}): string {
  if (match.format === "mso_mdoc_zk") return match.credential.zk?.docType ?? match.credential.vct;
  if (match.format === "mso_mdoc") return mdocDocTypeFor(match.credential.vct);
  return match.credential.vct;
}
