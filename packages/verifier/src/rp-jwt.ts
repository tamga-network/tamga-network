/**
 * Doğrulayıcı JWT'leri (istek nesnesi, geçiş kartı izni, RP beyanı) için iç yardımcı: jose `SignJWT` zinciriyle aynı biçimde
 * kurulur, imza `RpSigner.sign` ile atılır (dosya ya da bulut anahtarı, ADR-0106 K4). Paket dışına açılmaz.
 */
import { compactJws, utf8 } from "@tamga-network/core";
import type { RpSigner } from "./request.js";

export class RpJwt {
  private header: Record<string, unknown> = {};
  constructor(private claims: Record<string, unknown>) {}
  setProtectedHeader(h: Record<string, unknown>): this {
    this.header = h;
    return this;
  }
  setIssuedAt(iat: number): this {
    this.claims = { ...this.claims, iat };
    return this;
  }
  setExpirationTime(exp: number): this {
    this.claims = { ...this.claims, exp };
    return this;
  }
  setAudience(aud: string | string[]): this {
    this.claims = { ...this.claims, aud };
    return this;
  }
  setIssuer(iss: string): this {
    this.claims = { ...this.claims, iss };
    return this;
  }
  sign(signer: Pick<RpSigner, "sign">): Promise<string> {
    return compactJws({ sign: (d) => signer.sign(d) }, this.header, utf8(JSON.stringify(this.claims)));
  }
}
