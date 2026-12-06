/**
 * ADR-0026 K4: istek nesnesine eklenecek kayıt sertifikaları — seçim `@tamga-network/verifier` paketinde (kurum servisiyle tek
 * işlev: yol koruması, süre denetimi, JWT ve CWT biçimi). Bu dosya servisin eski içe aktarma yolunu korur.
 */
export { registrationCertFor, registrationCwtFor, registrationPicksFor } from "@tamga-network/verifier";
