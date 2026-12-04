/**
 * ADR-0100 (UR1, UR2) — onay kapısının kayıt sertifikası koşulu. `checkRp` uzaktan ve Ek C yollarında onayı yalnız bu isteğe ait,
 * geçerli ve isteği imzalayan erişim sertifikasına bağlanmış (`signerTrusted`) bir kayıt sertifikası denetimi sonucuyla verir.
 * Sonuç elle kurulamaz: yalnız `checkRegistrationCerts`'in ürettiği nesne, ürettiği isteğin alanlarıyla birlikte kaydedilir (iç
 * modül; paketin dışına açılmaz). Denetimi atlamak yalnız `checkRp`'ye açık `"none"` vermekle olur (UR2; yalnız yerel geliştirme
 * ve testler — yayımlanan cüzdan sürümünde kullanılmaz).
 */
import type { VpRequest } from "./oid4vp.js";
import type { RegistrationCertCheck } from "./wrprc.js";

/** denetim sonucu → ürettiği isteğin bağ anahtarı */
const minted = new WeakMap<object, string>();

/** Sonucun bağlandığı istek alanları (onay belgesinin bağıyla aynı kimlik alanları; yanıt şifreleme anahtarı onaya ayrıca bağlıdır). */
const bindingKey = (req: VpRequest): string =>
  JSON.stringify([
    req.clientId,
    req.nonce,
    req.state ?? null,
    req.responseUri ?? null,
    req.origin ?? null,
    req.leafFingerprint,
    req.onBehalfOf ?? null,
  ]);

/** `checkRegistrationCerts`: geçerli ve imzalayana bağlanmış sonucu bu isteğe ait olarak kaydeder. */
export function markRegistrationChecked(check: RegistrationCertCheck, req: VpRequest): void {
  if (check.valid && check.signerTrusted === true) minted.set(check, bindingKey(req));
}

/**
 * `checkRp`'nin kayıt sertifikası koşulu: sorun yoksa `null`, varsa neden.
 *  - `registration_not_checked`: denetim sonucu verilmedi (ADR-0056 MR1 — unutmak red demektir)
 *  - sonucun kendi nedeni (`registration_missing`, `untrusted_access_certificate`, `registration certificate revoked` …)
 *  - `registration_binding_unverified`: sonuç `signerTrust: "none"` ile üretildi; bağ doğrulanmadı
 *  - `registration_not_for_this_request`: sonuç `checkRegistrationCerts`'ten gelmiyor ya da başka bir isteğe ait
 */
export function registrationProblem(check: RegistrationCertCheck | undefined, req: VpRequest): string | null {
  if (!check || typeof check !== "object") return "registration_not_checked";
  if (check.valid !== true) return check.reason ?? "registration_invalid";
  if (check.signerTrusted !== true) return "registration_binding_unverified";
  return minted.get(check) === bindingKey(req) ? null : "registration_not_for_this_request";
}
