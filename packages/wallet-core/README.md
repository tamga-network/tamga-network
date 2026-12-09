# @tamga-network/wallet-core

The wallet core, for Node and React Native (Hermes): device keys per credential copy (software or secure hardware), OpenID4VCI receiving, local verification, OpenID4VP presenting with selective disclosure — by QR, from the browser (Digital Credentials API) or in person (ISO 18013-5) — a separate copy per verifier, pass tokens, the signed trust lists and the EU wallet migration file. Pure TypeScript, no Node APIs.

## Install

```sh
npm install @tamga-network/wallet-core
```

## Secure defaults (0.7.0)

- `respond` requires the `approval` that `checkRp` returns for the same request (no approval for impersonation, an inactive
  registration or an unverified intermediary); it cannot be built by hand.
- A request without a registration certificate is rejected (`registration_missing`), remote and in proximity; wallet-to-wallet
  is unchanged.
- `checkRp`, the registration certificate checks and the disclosure policy take `now` as `EpochMillis` (`@tamga-network/core/time`).

## Next release (breaking)

- **Approval needs a registration certificate check** (ADR-0100): `checkRp(rp, req, match, now, onBehalf, registration)` gives
  an `approval` only when `registration` is this request's `checkRegistrationCerts` result, valid and bound to the signing access
  certificate (`signerTrusted`). Without it there is no approval and `registrationReason` says why (`registration_not_checked`,
  `registration_missing`, `untrusted_access_certificate`, `registration_binding_unverified`,
  `registration_not_for_this_request`, …). A result built by hand or taken from another request does not count. `"none"` skips
  the check (`registrationSkipped: true`) — local development and tests only, never in a released wallet. A verifier that is not
  on the trusted list but carries a valid registration certificate still gets an approval (`registered: false`, red warning).
  Wallet flow: `checkRegistrationCerts` first, then `checkRp` with its result.
- **Intermediated requests** (ADR-0104): `checkRegistrationCerts`, `relevantRegistrationCerts`, `disclosurePolicyContext` and
  `checkDisclosurePolicy` take the principal relying party's record (`rpRecordOf(source, req.onBehalfOf)`) as the last
  argument. The certificate's `sub` must equal the identifier derived from that record's `identifiers` with
  `semanticIdentifier` (`@tamga-network/core`, the same function the list publisher uses); otherwise, or without the record or
  its identifiers, the certificate is invalid. An intermediated certificate in a request that is not made on behalf of anyone
  is invalid. `RpRecord.identifiers` is new.
- **Proximity reader standing from the signed list** (ADR-0103): `presentProximity({ relyingParties })` /
  `checkProximityRegistration(…, statuses, relyingParties)` find the reader's relying party record offline
  (`readerRecordOf`: access certificate or terminal group fingerprint first, then the certificate's organization identifier).
  No record (or more than one) → `untrusted_reader_certificate`; a record that is not `ACTIVE` →
  `reader_registration_inactive`. Pass `relyingPartiesOf(fetchTrustSource(…).lists)`; without it every request that carries a
  registration certificate is refused. A valid result carries `readerRecord`. Wallet-to-wallet is unchanged.

## New in 0.8.8

- **Wallet store encryption `tws2`** (ADR-0091 K2): each write uses its own HKDF-SHA-256 subkey. Old `tws1` records are no
  longer read (removed in the release after 0.13.0; development phase, no backward compatibility).
- **Transaction data** (OpenID4VP `transaction_data`, ADR-0091 K4) (behaviour change): a request carrying transaction data is
  rejected (`invalid_transaction_data`) unless its type is listed in `transactionDataTypes` (empty by default); `respond`
  signs it only after `confirmTransactionData(approval, shownItems)`.
- **Identity credential with `place_of_birth`** (ADR-0091 K3): the mdoc copy check (MD1) compares object values independent of
  key order, so the identity credential's place of birth is accepted in both copies.
- Data-deletion requests record the requested claim names; presentations through an intermediary record it (TS7, TS8).

## New in 0.8.7

- **Driving licence attestation** (behaviour change): `identityPresentationForIssuer` also discloses
  `personal_administrative_number` when the identity credential has it. The identity service compares it only as a keyed
  digest with the number on the card and never writes it to the credential; without it, a card that carries an identity
  number is refused.
- **TS10 migration file password at least 12 characters** (`TS10_MIN_PASSWORD` 8 → 12). Only export checks it; import still
  opens older files protected with 8+ characters.
- `externalListsDirect` trust list option (default `true`), passed through to `@tamga-network/trust`.

## New in 0.8.6

- **Identity credential mdoc over the standard path** (behaviour change): `obtainCredential` fetches the mdoc copy with a second
  standard credential request to the issuer's `mso_mdoc` configuration (same `scope`, `doctype` = vct; `mdocCompanionConfigId`),
  with the same keys in the same order. The non-standard `mso_mdoc` field of the credential response is no longer read; if the
  mdoc request fails the credential is kept without an mdoc copy.
- **Identity credential renewal** (new): `renewIdentityCredential` (refresh token + DPoP + wallet attestation + a full
  presentation of a stored copy → a new batch replaces the old one; `invalid_grant` removes the binding,
  `temporarily_unavailable` means the provider is suspended and keeps it), `identityRenewalDue`, `identityRenewable`,
  `scheduleIdentityRenewals` (default: 2 unused copies left or 7 days, random delay up to 6 h), `fullIdentityPresentation`;
  `StoredCredential.renewDueAt`. Institution silent refresh no longer covers the identity credential.
- **Future-dated credentials** (behaviour change): a credential whose `nbf` is ahead is accepted and stored with `nbf`, and is
  skipped by remote and proximity presentation until it is valid. A malformed `nbf` or `nbf ≥ exp` is rejected.
- `credentialValidity(cred, { now, trust })` → `valid` · `not_yet_valid` · `expired` · `revoked` · `suspended` ·
  `issuer_suspended`, with `validFrom`, `validUntil`, `presentable`; `isNotYetValid`.

## New in 0.8.5

- **`request_uri_method=post`** (OpenID4VP 1.0 §5.10): `parseVpUri` returns `requestUriMethod` and rejects an unknown value;
  `fetchRequestObjectFor(uri, http, { randomBytes | walletNonce, walletMetadata? })` fetches the request object with an HTTPS POST
  and a fresh `wallet_nonce` (`newWalletNonce`) when the link asks for it, otherwise with GET as before; pass the returned
  `walletNonce` to `verifyRequestObject(…, { walletNonce })`, which rejects a request object without the same `wallet_nonce`.
  Optional: `fetchRequestObject` (GET) is unchanged, and a verifier that asks for POST must still serve GET.
- **Approvals are single-use** (behaviour change): `respond` consumes the `checkRp` approval on its first call — also when that
  call then fails — so a retry needs a new `checkRp`. The approval is now also bound to `state` and the response encryption key;
  changing either after `checkRp` makes `respond` fail with `trust_error`.
- **Identity document chip, carrier only — switched off** (ADR-0083): `chipReadRequestOf(url, authorizationServer)` checks the
  identity service's `/chip/read` address (same origin, exact path) and returns the submit address, an opaque handle and the
  8-byte active authentication challenge; `submitChipRead({ request, payload, keys, wua, http, randomBytes, now })` relays the raw
  chip data (SOD, DG1, DG2 and, if present, DG11, DG14, DG15, the active authentication signature, CardAccess) unchanged to
  `/chip/submit` and returns the `next` address. The wallet does not interpret the data. `CHIP_READER_PARAM` /
  `CHIP_READER_ICAO9303` is the PAR field a chip-capable wallet sends. **Off:** the code ships in the package, but nothing calls
  it until the chip path is turned on in the identity service, which waits for the identity service's key and a favourable legal
  opinion.

## New in 0.8.4

All additions are optional; without them the behaviour is that of 0.8.3.

- **Final identity confirmation** (ADR-0080): `completeAuthorized({ …, confirmIdentity })` — when the identity service sends a
  masked summary (initials, birth year), the function is called before the credential is requested; return `true` when the
  person confirms. `false` → nothing is requested, error `identity_rejected`.

- **Copies in proximity and wallet to wallet** (wallet rules §4.1). Every session still uses a new copy. The core now reports
  the copy state and makes the decision; the refresh call and the warning screen are the app's:
  - `proximityCopies(credential)` → `{ total, remaining, low, exhausted, refreshable }`;
    `planProximityCopy(credential, { online })` adds `action` (`present` · `refresh_first` · `reuse_with_warning` ·
    `unavailable`) and `refreshInBackground`.
  - `presentProximity` / `presentToPerson`: the consent view carries `copies` (before the session), the result carries `copies`
    (after) and `reused`.
  - `reuseLastCopy: true` — pass it only after the person accepted the warning that this presentation can be linked to the
    previous one. When no unused copy is left, the last copy is reused (always the same copy) and the log entry is marked
    `reused: true`. Without the option nothing is presented, as before (`PROXIMITY_NO_COPY_REASON`).
  - `beforeSend(marked)` — called once after the response is built and before it is sent, with the state in which the copy is
    marked as used. Save that state there; if the hook throws, nothing is sent. Same contract as `respond({ beforeSend })`.
- **Earlier sharing with a verifier** (WL6): `sharedBefore(state, rpKey, requested, { vct })` reads the presentation log on the
  device and returns the fields shared with that verifier before (names and dates, no values), which of the requested fields
  were shared before (`again`) and which are requested for the first time (`firstTime`). `rpKey` is the verifier's persistent
  identity (`VpRequest.rpKey`). Proximity readers and wallet-to-wallet peers have no persistent identity, so nothing is returned
  for them.

## New in 0.8.3

- Correction to the 0.8.2 note below: `fetchRpRecord` loads the LOTL and **one** national list (`stateCode`). The cross-country
  name rule (ADR-0075) compares records across the lists that are loaded, so with a single list the wallet cannot see an
  ambiguity with another country's list. The rule now lives inside the trust source (`@tamga-network/trust`) and takes effect
  for callers that load several national lists; nothing changes for a wallet that loads one.
- Pass `signerTrust` to `checkRegistrationCerts` and do not send data while `registration_binding_unverified` is flagged. Mark copies inside `respond({ beforeSend })`. http offers, http `redirect_uri` and local Digital Credentials API origins need `allowLocalDevHost: true`. `parsePassGrant` takes `signerFingerprint`, `cnf` and `trust`. Load the list once and use `rpRecordOf` / `registrarKeysOf`. `HardwareKeyProvider` operations and `delete` can throw (`isHardwareUnavailable`). TS10 export defaults to 600,000 iterations.

## New in 0.8.2

- `fetchRpRecord` with an `x509_hash:` client identifier also applies the cross-country name rule (ADR-0075) — see the 0.8.3
  correction above: this has an effect only when several national lists are loaded, which `fetchRpRecord` does not do.

## New in 0.8.1

- `startAuthorized` reports `registrationStatusUnknown: true` when the issuer's registration certificate status could not be
  checked (no list, no unexpired cached copy): show the person a warning (ADR-0068 WRS4). A revoked certificate still throws.
- Registration-certificate scope for mdoc compares namespace + element: an element of the same name in another namespace counts
  as over-asking (OpenID4VP and proximity); a path without a namespace (`[element]`) grants nothing for an mdoc registration.
- `wiaStatusInList` computes the list bound as `8 / bits`, so 4- and 8-bit lists no longer throw for entries past the list.

## Breaking in 0.8.0

- WIA status bits read fail closed: `wiaRevokedInList` / `wiaRevokedByList` also treat the undefined value 3 as revoked; new
  `wiaStatusInList` / `wiaStatusByList` return `valid | suspended | revoked` and `wiaValidInList` is true only for 0. Use a WIA
  only when it is `valid`; delete it locally only when it is `revoked` (suspension is temporary). See the CHANGELOG section
  "Breaking / behaviour changes in 0.8.0".
- `fetchRegistrationStatuses` never replaces a cached status list with an older one (`iat`); `StatusList.iat` is exposed.

## New in 0.7.4

- Registration certificate status (ETSI TS 119 475; Tamga ADR-0068): `fetchRegistrationStatuses(refs, http, registrarKeys, {
cache, offline })` fetches each registrar status list once (signer must be a list registrar key, `exp` required, unexpired
  cached copy used offline) and returns a lookup you pass to `checkRegistrationCerts`, `checkIssuerRegistration` and
  `checkProximityRegistration` (`presentProximity` option `registrationStatuses`). A revoked certificate makes the request
  invalid; an unchecked status adds the flag `registration_status_unknown` (show it as a warning). Helpers:
  `registrationStatusRefs`, `wrprcStatusRef`, `MemoryRegistrationStatusCache`.
- SD-JWT VC over the Digital Credentials API binds the KB-JWT to `aud = "origin:<origin>"`; `checkDcqlShape` throws `WalletError`
  on malformed queries. See the CHANGELOG "Breaking / behaviour changes in 0.7.4".

## Status

Published on npm as a `0.x` test release (the current version is on the npm page and in the CHANGELOG); the stable `1.0.0` comes when everything is ready. In test releases the API
may change. Every release is built from this repository by GitHub Actions and carries npm provenance (verifiable link to
the source commit).

## Links

- Working examples, run in CI against the real packages: [`examples/`](https://github.com/tamga-network/tamga-network/tree/main/examples)
- Integration guides and specifications: [docs.tamga.network](https://docs.tamga.network/guides/)
- Code: Apache-2.0 · Documentation: CC BY 4.0
