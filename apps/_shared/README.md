# apps/_shared — servislerin ortak yardımcıları

Yalnızca bu depodaki servislerin (`apps/verify`, `apps/trust-publisher`) kullandığı küçük yardımcılar. Yayımlanan
`@tamga-network/*` paketlerine girmez.

- `dotenv.ts` — `.env` okuyucu: `AD=değer` satırları, `#` sonrası yorum; ortamda zaten tanımlı değişkeni ezmez.
- `signing.ts` — imza anahtarı seçimi (ADR-0106 K4): `TAMGA_SIGNING_BACKEND` (`file` | `kms`), bulut takma adı
  `alias/tamga-<ad>`, açılışta anahtar–sertifika denetimi, X.509 kütüphanesine harici imzacı. Kardeşi platform deposunun
  `shared/signing.ts`'inde; değişiklik ikisine birden yapılır.
