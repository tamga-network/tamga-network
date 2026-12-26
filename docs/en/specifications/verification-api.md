---
document_id: SPEC-API-0001
title: "Verification pipeline and API"
status: Active
version: 1.0.0
created: 2026-09-09
last_updated: 2026-12-26
summary: >
  Defines the canonical verification algorithm and the HTTP surface of the issuer/verifier services. Its central contribution
  is the STEP CODE REGISTRY: A1…E4, the single normative list of the verification steps spread across four specifications.
  These codes travel machine-readably in the `failed_step` field, so instead of "verification failed" one can say "failed at
  C2 — the issuer is not authorised for this schema". Second rule: the HTTP status code does NOT encode the verification
  result — a rejected credential is a successful API call; 4xx is only a transport/request error. Third: the result is
  three-valued and INDETERMINATE carries a separate reason field.
translation_of: SPEC-API-0001
source_version: 1.0.0
---

This specification gathers the steps a [[t:credential]] goes through during verification into a single order and defines the
HTTP interface of the hosted [[t:verifier]] and the [[t:issuer]] service; it is for verifier and institution developers.

**When to read**

- Read the [Presenting credentials](/concepts/presentation) page first, then the guide [[GUIDE-0002]].
- If you use the hosted verifier, go to §4; if you use the issuer service, go to §5.
- If you are looking for the meaning of a result code (such as A1, C2, D5), see the table in §1.

**In brief**

Verification proceeds in five layers: format (is the credential intact and signed), schema (is its type recognised), trust
(is the issuing institution in the [[t:trust-list]] and authorised to issue this type), [[t:revocation]] (has the credential
been revoked) and policy (are the verifier's requirements met). Every step has a permanent code. The result is one of three
values: valid, invalid or could not be verified. "Could not be verified" does not mean the credential is fake; for example,
the [[t:status-list]] may not be current at that moment. The HTTP status code does not carry the result; the result is always
in the body of the response.

---

# Scope

This specification defines two things:

1. **The canonical verification algorithm** — the single normative order of the steps spread across four specifications, and
   the code registry.
2. **The service API surface** — the HTTP interface of the issuer and verifier services.

The protocol endpoints ([[SPEC-PROTO-0001]] OID4VCI, [[SPEC-PROTO-0002]] OID4VP) are not repeated here; this document defines
**the service's own** management and integration surface.

---

# 1. Step code registry (normative)

Verification proceeds in five layers. This table is **canonical**; [[ARCH-0003]] §4.1 is a summary view of it. A preliminary step (`T0`, §1.0) runs before the five layers, and the hosted
verifier adds a pseudonym step (`P1`, §1.F) (2026-11-19).

## 1.0 — Preliminary step: trust source freshness and policy shape

| Code | Step |
|---|---|
| `T0` | Runs before the credential is looked at. If the policy's freshness limits (`max_trust_age_sec`, `max_status_token_age_sec`; when given, `max_clock_skew_sec` ≤ 600 and `max_anchor_lag_sec`) are missing or invalid, the trust block (`require_recognition`, a two-letter `state_code` when recognition is required, `min_issuer_assurance`, `allowed_categories`) or the range constraints are malformed, the trust source is unhealthy (list stale or unreadable — [[ARCH-0003]]/CMP4) or its age exceeds the policy's `max_trust_age_sec`, the result is **always** `INDETERMINATE`/`INDEXER_STALE`; `T0` never gives `REJECTED` |

## 1.A — Format layer → [[SPEC-CRED-0002]] §8

| Code | Step |
|---|---|
| `A1` | Split the combined string on `~`; is there a KB-JWT. A1 also carries the caller's configuration errors (2026-11-04): e.g. a `policyCredentialId` that is not a credential of the policy is REJECTED before any A step, without looking at the credential (2026-11-19); on the Digital Credentials API path an `aud` that differs from the one derived from the page origin, or `origin` given together with `aud` = `client_id` — REJECTED with an explicit message |
| `A2` | Header: `alg=ES256`, `typ=dc+sd-jwt`, is `x5c` present |
| `A3` | `x5c` chain + JWT signature: the leaf chains to one of the given trust anchors (the Tamga root CA or the anchor of an external list within its freshness). Intermediates must be CAs (`basicConstraints cA=true`), **must carry the KeyUsage extension with `keyCertSign`** (an intermediate without the extension is REJECTED) and stay within `pathLenConstraint`; an `iat` more than 300 s in the future is REJECTED. The status of the root CA is checked not here but at **`C1`**: the root the institution is bound to must be `ACTIVE` or `ROLLING_OVER` at the credential's `iat` and must never have been `REVOKED` ([[SPEC-ID-0002]] §3; a root retired later does not invalidate credentials issued earlier; a credential under a revoked root is rejected with code `C1`). In a single-certificate `x5c` the leaf itself may be the anchor (a service certificate in an external list, [[ADR-0036]]); `issuerId` is still derived from the leaf and `C1` looks it up in the list. If the caller deliberately turned the chain check off (`rootCertsDer: "none"`, SD-JWT VC only), A3 appears in `checks_skipped`, not in `checks_performed`. **mdoc:** the `x5chain` leaf is either itself one of the listed anchors (a root CA or a service certificate from an external list) or is signed directly by one — intermediates are not accepted (ISO/IEC 18013-5 Annex B: the document signer certificate is issued directly by the IACA, path length 0; the EU PID/EAA mdoc profiles use the same chain) **mdoc `validityInfo.signed`** (the signing time; C1/C2 are asked at this time, the counterpart of the SD-JWT `iat`) more than the clock tolerance in the future is REJECTED; when `validFrom` is in the future as well, the credential is not yet valid and the result is `A7` (2026-11-19). |
| `A3b` | **`issuerId` is derived from the fingerprint of the `x5c` leaf certificate** — NOT from the `iss` claim (§1.2). The `iss` consistency check needs the trust record, so it runs after the B steps and before `C1`, and is reported with this code |
| `A3c` | Is the leaf certificate revoked in CRL/OCSP ([[SPEC-ID-0002]]) |
| `A3d` | Is the `cnf` claim **present** — if not, REJECT (in Tamga KB is mandatory without exception) |
| `A4` | `_sd_alg == "sha-256"` |
| `A5` | Every disclosure: **hash first, then decode**; does the digest match in `_sd` |
| `A6` | KB-JWT: signature, `aud`, `nonce`, `iat`, `sd_hash` |
| `A7` | Has `exp` passed, or is `nbf` not yet reached mdoc: `validFrom` < `signed` is REJECTED (ISO/IEC 18013-5 `validFrom` ≥ `signed`; 2026-11-19). |
| `A8` | No duplicate digests / no collision with a plaintext claim |

**`Z1` — zero-knowledge proof (`mso_mdoc_zk`, [[ADR-0032]]):** the circuit is in the signed list and the file digest matches
(ZK2); the disclosed elements are only those requested, in a single namespace, with the circuit's attribute count (ZK3); the
timestamp is within the window; the [[t:Longfellow-ZK]] proof is valid. `mso_mdoc_zk` A-order: A1 decode · A8 docType ·
A2 `msoX5chain` · A3 chain + certificate valid at proof time · A3b · Z1. A4–A7 are covered by Z1.

## 1.B — Schema layer → [[SPEC-SCHEMA-0001]] §7

| Code | Step |
|---|---|
| `B1` | Read `vct` and `vct#integrity` |
| `B2` | `schemaId = keccak256(vct)`; registered and not `REVOKED`. A type that is not in the Tamga catalogue is accepted only if the credential chain leads to an external list that vouches for the type ([[ADR-0036]] FD2); if an external list that could vouch for the type is unavailable at the moment (not loaded or expired), or the matched external list is stale, the result is `INDETERMINATE`/`INDEXER_STALE`, not REJECTED (FD3; 2026-11-19) |
| `B3` | Fetch Type Metadata. In the reference implementation the type definitions are bundled in the package (`@tamga-network/schemas`, same content as the catalogue): nothing is fetched from a URL or a registry during verification; a definition missing from the package is `INDETERMINATE`/`SCHEMA_UNREACHABLE`. The integrity binding is still `B4` (2026-11-19) |
| `B4` | Integrity: hash `== vct#integrity` **and** `== contentHash` (registry) |
| `B5` | `extends` chain; `extends#integrity` at every step |
| `B6` | JSON Schema 2020-12 conformance (`schema_uri` is a Tamga extension, [[SPEC-SCHEMA-0001]] §2.1) |

## 1.C — Trust layer → [[SPEC-TRUST-0001]] §6 (`TrustSource`; signed trust lists)

| Code | Step |
|---|---|
| `C1` | `isCredentialAcceptable(issuerId, iat)` — **iat = the credential's `iat` claim** |
| `C2` | `isCredentialSchemaAcceptable(issuerId, schemaId, iat)` — **cannot be skipped** |
| `C3` | `isRecognizedBy(my own state, issuerId)` |
| `C4` | Credential `category` claim ↔ the issuer class in the record: PUB ↔ `urn:tamga:eaa:pub`, QUALIFIED ↔ `urn:tamga:eaa:qualified`, EAA (I1–I2) ↔ no claim; mismatch → REJECT ([[ADR-0010]] K5, [[SPEC-CRED-0002]]/C18). mdoc and ZK presentations carry no `category` field: C4 is not applied to these formats and appears in `checks_skipped`; it is not applied to an institution in an external list either ([[ADR-0036]]). In every format the issuer class is returned in the result object as `issuer.class`, from the record in the trust list ([[ADR-0010]] implementation note, 2026-11-12) |

## 1.D — Revocation layer → [[SPEC-CRED-0003]] §7

| Code | Step |
|---|---|
| `D1` | Read `status.status_list` (`idx`, `uri`). A ZK presentation (`mso_mdoc_zk`) carries no index: if the type bound by the proof is the short-lived ZK copy (`urn:tamga:id:ShortLivedIdentityAttestation:1`, type rule ≤ 24 hours, no revocation list — [[ADR-0044]] K5) the D steps do not apply and `status.value = NOT_APPLICABLE` (reason: short validity); an unmarked ZK presentation follows the rule below. A non-ZK credential without `status`: if the type schema says `uses_status_list: true` it is REJECTED (the revocation check is never skipped silently — [[ADR-0056]] K13), otherwise `NOT_APPLICABLE` An unreadable `status` entry (not an object; `status_list` missing or not an object; `idx` not a non-negative integer; empty `uri`) does not bypass the revocation check: `REJECTED` with `status entry malformed` for SD-JWT VC and mdoc (2026-11-19). |
| `D2` | Take the Status List Token **from the prefetch cache** |
| `D3` | Token signature; `sub == uri`; `iss` in the same chain of trust. Before the signature check the signer is pinned to the institution's ACTIVE status keys in the trusted list (`expectedSignerFingerprints` — [[ADR-0056]] K6); without a registered key `INDETERMINATE`. A status key counts as a signer only inside its validity window (`valid_from`…`valid_to`, when given). If the signer is a **registered** status key outside its window (or a `RETIRED` one) — the key was renewed and the cache still holds the old list — the result is not REJECTED but `INDETERMINATE`/`STATUS_STALE`; a signer that is not registered (or is `REVOKED` / `SUSPENDED`) stays `REJECTED`. If the cached body cannot be read as a token (for example the server's error page) the result is not REJECTED but `INDETERMINATE`/`STATUS_UNREACHABLE` |
| `D4` | Freshness: `exp` not passed, token age (`now − iat`) within the policy's `max_status_token_age_sec` If the decompressed list would exceed the size bound computed from `bits`, the list is unreadable: `INDETERMINATE` (`D4`); the `iat` clock tolerance in D3 is the policy's `max_clock_skew_sec` (2026-11-19). |
| `D5` | Anchor: does the token digest (`contentHash`) match the latest row for the list in the anchor log. The token carries no version field; rollback is detected by time. If the mismatching token is **older** than the anchor: `INDETERMINATE`/`STATUS_STALE` when the cache was fetched before the anchor (or within clock tolerance), `REJECTED` when it was clearly fetched after. If the mismatching token is **newer** than the anchor, that is the normal publication order (CDN first, then the anchor — [[SPEC-CRED-0003]] §5.2) and D5 appears in `checks_skipped`; the allowance is bounded: a token newer than the latest known anchor by more than `max_anchor_lag_sec` (+ clock tolerance) has an overdue anchor → `INDETERMINATE`/`STATUS_STALE`. If the list is not in the anchor log at all, the same allowance is counted from the credential's `iat`: D5 is skipped for a freshly issued credential, and the result is `INDETERMINATE`/`STATUS_STALE` once the allowance has passed. There is no anchor log for the status list of an institution in an external list; D5 is skipped ([[ADR-0036]]). `max_anchor_lag_sec` is a freshness field of the policy (§4.4): default 3600 s (the hourly cadence of the anchor log); Tamga Verify uses 600 s |
| `D6` | Read `idx` with `bits=2`; anything other than `0x00` → REJECT |

## 1.E — Policy layer → local

| Code | Step |
|---|---|
| `E1` | Assurance threshold (e.g. `category=EDUCATION && assurance>=I2`) |
| `E2` | Have all requested claims been disclosed |
| `E3` | No RP scope overrun ([[SPEC-PROTO-0002]] §6). The RP registration is a required input: omission is REJECTED, `null` (unregistered RP) is REJECTED; `"none"` skips the step deliberately and E3 appears in `checks_skipped` ([[ADR-0056]] K4). The scope check covers every selectively disclosed claim plus those always-visible claims that the policy asks for; both appear in `disclosed_claims`. E3 rejects even if the wallet shared the out-of-scope claim after a warning ([[ADR-0109]] K1). The scope is computed by the path of the request ([[ADR-0110]] IU4, IU6): if the intermediary that opened the presentation is not given to the pipeline (`viaIntermediary`, the intermediary's `dns_name`), the request is treated as direct and only uses without `via_intermediary` are in scope; if it is given, only the uses bound to that intermediary |
| `E4` | Audit record written — in `checks_performed` only when an audit sink (`audit`) was given and the record was written; otherwise in `checks_skipped` ([[ADR-0056]] K11). If the audit sink fails, the verification result is still returned and E4 appears in `checks_skipped` |

## 1.F — Pseudonym → [[ADR-0031]] (hosted verifier only)

| Code | Step |
|---|---|
| `P1` | The per-site pseudonym presentation (a separate `vp_token` entry) is verified: signature, audience (`aud`), `nonce` and the wallet-unit binding. `P1` is reported by the hosted verifier (Tamga Verify), not by the package (`verifyPresentation`). For a policy that asks only for a pseudonym, the pseudonym is the presentation's only proof of possession and is checked before the presentation is consumed: a failing pseudonym is an attempt (`400`, the presentation stays open); a passing one gives `checks_performed: ["P1", "E4"]`. For a credential-plus-pseudonym policy, a pseudonym that fails after the credential was accepted makes the result `REJECTED` (or `INDETERMINATE`) with `failed_step: "P1"`. `P1` is outside the step list: it never appears in `checks_skipped` for a policy without a pseudonym (2026-11-19) |

**Reading a yes/no attribute:** `isYes(output, claim)` returns `true` only when the outcome is `ACCEPTED` and the disclosed value
is exactly `true` (e.g. `age_over_18`, plain or ZK presentation); a rejection, an indeterminate result, a missing value or another
value such as `"true"`/`1` is `false` ([[ADR-0056]]). An access pass is issued only from an `ACCEPTED` output of this process
(`PassRegistry.issue({ verified })` — K9).

The `jti` of an access pass token is a string of at most 128 characters; a non-string or longer `jti` is rejected (AP13 replay list).

## 1.1 C1/C2 are time-bound

`C1` and `C2` do not ask whether the institution can issue the credential **today**, but whether the credential was acceptable
**at the moment** it was issued. If issuance-time questions (`isValidIssuer`, `isAuthorizedForSchema`: "may it issue now?")
were used in verification, they would cause two silent errors:

| Scenario | With an issuance-time question | Correct |
|---|---|---|
| Ministry closed (`REVOKED`, with a successor) | Every diploma REJECTED at `C1` | Those issued before the closure accepted ([[ADR-0002]] #4) |
| Issuer suspended (`SUSPENDED`), later active again | All credentials REJECTED at `C1` while suspended, then accepted | REJECTED while suspended ("issuer suspended"); once lifted, those issued before the suspension accepted, those issued during it REJECTED ([[ADR-0088]]) |
| Schema became `DEPRECATED` (a new version was released) | Every credential issued with the old schema REJECTED at `C2` | Accept — status of the schema record, [[SPEC-TRUST-0001]] |
| Planned CA rotation | `A3` + `C1` REJECT | Accept — a rotation is not a compromise |

That is why both queries take the credential's **`iat`** value and ask "was it acceptable at that moment". This accepts that
verification is a **retrospective** operation — the credential was issued in the past, and the state of that day, not
today's, is decisive.

**Suspension (exception, [[ADR-0088]]).** In one case `C1` also looks at today: if the issuer is `SUSPENDED` in the trust list
at verification time, the credential is rejected regardless of when it was issued (`failed_reason: "issuer suspended"`; SI1).
Suspension is temporary and does not revoke credentials: once the issuer is active again, credentials issued before the suspension
are accepted again (SI2). Revocation, retirement and expiry of the registration are evaluated by the issuance-time rule (SI3).
This is the suspension rule of the EU framework (ARF 3.0 §4.6.5).

**Compromise (exception, [[ADR-0099]], 2026-12-04).** If an issuer record was hard revoked because of compromise (`REVOKED`
with `invalidates_from` written), `C1` accepts no credential of that record; the credential's issuance time does not change the
result (VT1). The issuance time (`iat`, in mdoc `validityInfo.signed`) is the signer's claim; on other revocations, retirement,
expiry of the registration, withdrawal of a type authorisation and expiry of the certificate the issuance-time rule deliberately
continues for permanent credentials (VT2).

**ZK presentation (`mso_mdoc_zk`).** A zero-knowledge proof does not reveal when the credential was signed. On this path `C1` and `C2` are asked with the proof timestamp (the presentation time; it must be close to the verifier clock, within the clock tolerance): the institution and its authorisation for the type must be valid at presentation time. Because a short-lived ZK copy was issued at most 24 hours earlier ([[ADR-0044]]), the two moments differ by at most one day. This is the explicit exception to AP11 for ZK presentations ([[ADR-0032]] implementation note, 2026-11-12). It has two consequences: if the institution was closed after it issued the credential, the ZK presentation is rejected; if the institution was not acceptable when the credential was issued but is acceptable at presentation time, the presentation passes these steps. For an unmarked ZK presentation (accepted only with `accept_unrevocable_zk: true`) the one-day bound does not exist.

## 1.2 `issuerId` is derived from the certificate

`A3b` is critical. If the verifier takes `issuerId` **from the `iss` claim**, **any** institution with a valid certificate under
the same Root CA can write the university's identifier into `iss` and produce credentials in its name — the signature is
valid with its own certificate, the chain is valid, `iss` is forged.

Rule: `issuerId = keccak256(stateCode, SHA-256(x5c[0] DER))` — [[SPEC-ID-0002]]. The `iss` claim is used only for a
**consistency check**: it must match the registered issuer's `metadataURI`; if it does not, REJECT.

**Which state's `stateCode` (implementation note, 2026-11-21, [[ADR-0093]]).** `stateCode` is the code of the national list the
institution is registered in, not the policy's state. The verifier computes the identifier for every loaded national list and looks
it up in that list: a single match is the identifier; several matches are REJECTED at `A3b`; with no match, the result is
INDETERMINATE at `C1` if a national list could not be loaded (missing, stale or unverifiable), otherwise the institution is not
listed (`C1` REJECTED). The same principle applies at the chain step (`A3`): if the chain anchors to none of the loaded roots while
a national list could not be loaded, the result is INDETERMINATE. A national list cannot take the place of another list's
institution, root, relying party or schema record; such a list is not loaded.

**`iss` is mandatory (SD-JWT VC).** For types in the Tamga catalogue a missing or empty `iss` is REJECTED at `A3b`; the value must equal the `issuer_url` field of the institution's trust list record exactly. mdoc and ZK presentations have no `iss` field; the binding comes from the certificate alone. For an institution in an external list ([[ADR-0036]]) the record has no address, so this check is not applied.

**Local development flag (`allowLocalIssuerUrls`).** Off by default. When on, an `iss` that is a local address — `http://localhost` or an IPv4 address in 127.0.0.0/8, 10.0.0.0/8, 172.16.0.0/12 or 192.168.0.0/16 — need not equal the registered address; the same relaxation applies to the `iss` of the status token. A public IP address is not local. Tamga Verify turns the flag on only when its public address is not `https`; it is off on the live verifier.

## 1.3 Order and short-circuit

The steps are run **in order**. Execution stops at the first failure and that code is returned as `failed_step`.

**Exception:** `E4` always runs — a rejected verification is logged as well (in a verifier with an audit sink; without one E4 is
reported as skipped — [[ADR-0056]] K11).

**How codes are reported (implementation note, 2026-11-11).** The reference implementation reports some steps under a neighbouring code: a missing `cnf` (`A3d`) is returned as `A3`, and a duplicate digest or a collision (`A8`) as `A5` for SD-JWT VC; for mdoc and ZK, `A8` means the document type (docType) is not in the policy. `A2` (legacy `typ` on a Tamga type) and `A4` (no `_sd_alg` on a Tamga type) are checked once it is known whether the type is in the catalogue, that is after `B2`; `A3b` (`iss` consistency) is checked once the trust record has been read, that is after `B6` — for a credential with more than one defect the returned code may not be the first one in order. On an unexpected exception `failed_step` is the first code of that layer (`T0`, `A1`, `B1`, `C1`, `D1`, `E1`). The A order for mdoc: A1 · A8 · A2 · A3 · A3b · A4, A7, A5 · A3d · A6. The SD-JWT VC A order is A1 · A2 · A3 (including a missing `cnf`) · A4 · A5 (including a duplicate digest) · A6 · A7; the `policyCredentialId` check (A1) runs before them (2026-11-19). When the chain does not lead to any of the given roots (`A3`), or the type is not in the catalogue and the anchor does not resolve to an external institution (`B2`), the verifier first checks whether an external list that could vouch for the requested type is unavailable at the moment; if so, the result is `INDETERMINATE` (§2.3). The checks themselves are all carried out: in a successful verification `A3d` and `A8` appear in `checks_performed`; the exact cause of a failure is in the `failed_reason` field. With the approval of project management (2026-11-12) this reporting is the binding behaviour of the reference implementation; it is not changed, so that the reading of codes in existing records does not change (AP1) ([[ADR-0056]] implementation note).

## 1.4 Code stability

**Invariant AP1:** the meaning of a step code **never changes.** A new step gets a new code; the code of a removed step is
**never reused.**

Rationale: `failed_step` is kept in audit records for years. If the meaning of `C2` changed in 2029, the 2027 records would be
read wrongly.

---

## 1.5 Presentations with several credentials

Each presentation in a response is verified separately with the same `nonce` and `aud`; this prevents credentials from another
session being mixed in. That the credentials belong to **the same person or the same wallet unit**, however, cannot be proven with
today's standard tools (SD-JWT VC and mdoc, a separate device key per credential): if two people share a session through a proxy
and each signs the proof of possession of their own credential, the verifier sees the two credentials as coming from one person
(EU ARF discussion "credential pooling"; the topic is open in the EU). Binding all credentials to one key breaks unlinkability;
proving methods (zero-knowledge proofs or a common binding signed by the wallet unit) are not standard yet. The hosted verifier
(Tamga Verify) therefore verifies **one credential** per presentation (an optional pseudonym comes with it and is only a
site-specific identifier, carrying no attribute about the person); if a policy has a second credential the presentation stays
closed. A relying party combining several credentials on its own server should know this limit: it should not assume that the
credentials in one response belong to the same person.

# 2. Verification result

## 2.1 Three-valued result

| `outcome` | Meaning |
|---|---|
| `ACCEPTED` | All steps passed |
| `REJECTED` | A step failed — the credential is invalid |
| `INDETERMINATE` | **Could not be verified** — infrastructure unreachable, no judgement on the credential |

**Invariant AP2:** `INDETERMINATE` is not put in the same bucket as `REJECTED`. It is shown separately in the user interface.
The difference between "this diploma is fake" and "I cannot check right now" is whether a person gets hired.

## 2.2 Result object

```json
{
  "verification_id": "vrf_tl1f9cq8k2m7x4p0a3d5",
  "outcome": "ACCEPTED",
  "failed_step": null,
  "failed_reason": null,
  "indeterminate_reason": null,

  "spec_version": "SPEC-API-0001@1.0.0",
  "sdk_version": "@tamga-network/verifier@0.15.0",
  "checks_performed": ["T0",
                       "A1","A2","A3","A3b","A3d","A4","A5","A6","A7","A8",
                       "B1","B2","B3","B4","B6",
                       "C1","C2","C3","C4",
                       "D1","D2","D3","D4","D5","D6",
                       "E1","E2","E3","E4"],
  "checks_skipped": ["A3c","B5","Z1"],

  "issuer": {
    "issuer_id": "0x7f3a…",
    "state_code": "TR",
    "category": "EDUCATION",
    "assurance": "I2",
    "class": "EAA",
    "legal_name": "Example University"
  },
  "schema": {
    "schema_id": "0x9c21…",
    "vct": "urn:tamga:edu:DiplomaCredential:1",
    "status": "ACTIVE"
  },
  "disclosed_claims": ["is_graduate","qualification_title","eqf_level","awarding_body_name"],
  "status": {
    "value": "VALID",
    "list_version": 8412,
    "token_age_sec": 1830
  },
  "freshness": {
    "trust_source": "list",
    "trust_version": 412,
    "trust_age_sec": 95
  },
  "evaluated_at": "2026-11-19T09:12:44.000Z"
}
```

**`issuer.state_code` (implementation note, 2026-11-21).** The code of the national list the institution is registered in ([[ADR-0093]] UL1), not the policy's state; recognition (`C3`) asks whether the policy's state recognises this state. For an external provider (external trusted list, [[ADR-0036]]) it is the external list's `territory` (may be `EU`; [[ADR-0094]] K7).

**`checks_skipped` in the example (implementation note, 2026-11-12).** The example is the result the reference implementation (`@tamga-network/verifier`) returns for an SD-JWT VC presentation when an audit sink is given. The reference implementation does not perform two steps today and reports them in `checks_skipped` for every presentation: `A3c` (CRL/OCSP query for the leaf certificate) and `B5` (`extends` chain). Steps that do not exist in the presentation's format are listed in `checks_skipped` too: `Z1` for every non-ZK presentation (2026-11-19); `P1` is outside the step list and never appears in `checks_skipped` (§1.F). In the result object `failed_reason` is always present (`null` on acceptance); `freshness` carries the trust source's kind, version and age (`trust_source`, `trust_version`, `trust_age_sec`); `schema` has no version field; `issuer.legal_name` comes from the trust list record. Field order carries no meaning. `E4` is in `checks_performed` because the audit record was written; without an audit sink it also appears in `checks_skipped` (§1.E, `E4`).

| Field | Meaning |
|---|---|
| `status.reason` | Optional text (`string \| null`): why the status has this value, when it is not self-explanatory. E.g. `NOT_APPLICABLE` + a ZK presentation: the revocation index is not revealed ([[ADR-0032]] ZK4). Carries no personal data. |

## 2.3 `indeterminate_reason`

**Mandatory** when `outcome == INDETERMINATE`:

| Value | Source |
|---|---|
| `SCHEMA_UNREACHABLE` | [[SPEC-SCHEMA-0001]] §7 Ş3(c) |
| `STATUS_UNREACHABLE` | [[SPEC-CRED-0003]] §7 Ş3(c) |
| `STATUS_STALE` | [[SPEC-CRED-0003]] §8.2 freshness threshold exceeded; or, at D5, the verifier's prefetch delay / clock-tolerance window / unreadable anchor time / anchor lag window exceeded (the token is newer than the latest anchor by more than `max_anchor_lag_sec`, or the list has never been anchored); or, at D3, the list is signed with a status key of the institution that is registered but outside its validity window |
| `CHAIN_UNREACHABLE` | Chain and indexer unreachable |
| `INDEXER_STALE` | [[ARCH-0003]]/CMP4 |
| `SDK_VERSION_MISMATCH` | [[ARCH-0005]] §4.2 M2; also at `Z1` when the verifier's own ZK component is unavailable (circuit file missing, WASM cannot be loaded) — the verifier's shortcoming, not the presentation's |
| `STATUS_VALUE_UNKNOWN` | `D6`: the value in the status list has no defined meaning — IETF Token Status List 0x03 and 0x0B–0x0F are application-specific, the rest undefined; can occur in 4- or 8-bit (external) lists (2026-10-24). The credential can be called neither revoked nor valid; `status.value = UNKNOWN`. Tamga types publish their lists with 1 or 2 bits ([[ADR-0048]], [[ADR-0063]]) |

The following also give `INDETERMINATE`, not `REJECTED`:

- **Unexpected exception** (library error, corrupt trust record …): `INDETERMINATE` at that step, with that layer's reason (A →
  `CHAIN_UNREACHABLE`, B → `SCHEMA_UNREACHABLE`, C/E/T0 → `INDEXER_STALE`, D → `STATUS_UNREACHABLE`); the exception message is
  not put in `failed_reason` (AP3), only the step and the error type. The result still goes to the E4 audit record. In the
  hosted verifier an internal error **after** the presentation has been used up follows the same rule: the error is in or
  after the last layer of the pipeline (E), so the reason is `INDEXER_STALE`, `failed_step` is `null` and `failed_reason` is
  "internal error after verification (…)". The closed set has no separate "internal error" value; the empty `failed_step`
  tells this case apart from a stale list.
- **Unmarked ZK presentation with `accept_unrevocable_zk: false`:** a ZK presentation carries no revocation index (ZK4). A
  presentation carrying the short-validity marker (the type bound by the proof is the ZK copy, [[ADR-0044]] K5) is accepted
  without this flag. For an unmarked ZK presentation, if the policy requires a revocation check the outcome is `D1` /
  `STATUS_UNREACHABLE`; only with an explicit `true` is it accepted: `status.value = NOT_APPLICABLE`, with `status.reason` set.
  **When omitted the field means `false`** (`ADR-0044/ZC4`).

- **The reason is a fixed message (2026-11-11):** `failed_reason` carries no value from the credential (for example `category`, `typ`, `_sd_alg`), no free text sent by the wallet and no library exception message; it may carry a claim **name**. If a certificate or signature that came with the credential cannot be read the result is REJECTED; an unexpected error after the certificates were read (a corrupt anchor given by the caller, a library fault) is `INDETERMINATE`.
- **Unavailable external list ([[ADR-0036]] FD3):** when the chain does not reach any of the given roots (`A3`), or the type is not in the catalogue and the anchor does not resolve to an external institution (`B2`), and an external list that could vouch for the requested type is unavailable at that moment (not loaded or expired), the result is not REJECTED but `INDETERMINATE`/`INDEXER_STALE`. At `A3` the type is read from the policy, not from the unverified credential.
- **Unavailable national list ([[ADR-0093]] UL2; implementation note 2026-11-21):** if an optional national list (other than the verifier's own state) is missing, stale, rolled back or unverifiable: when the issuer identifier is not found in the loaded lists (`C1`), when the chain reaches none of the given roots (`A3`), or when the type is not registered and could be a national schema of that list (`B2`), the result is `INDETERMINATE`/`INDEXER_STALE`. C1–C3 answers about that state's institutions are unknown as well.
- **Attempt limit on the hosted verifier:** responses that end `INDETERMINATE` before proof of possession also count as attempts; if the presentation closes because of them its result is `INDETERMINATE`, not `REJECTED`, and `indeterminate_reason` is kept (AP2). The `last_attempt` field of a pending presentation also carries the attempt's `outcome` and `indeterminate_reason`. Results produced outside the verification pipeline (the person declined, attempt limit) are written to the audit log too and E4 appears in `checks_performed`; the audit record always carries the same outcome as the returned result. The `error` of a wallet error response is recorded only when it is one of the codes defined by OpenID4VP; any other value is written as `wallet error`.

## 2.4 `disclosed_claims` — names only

**Invariant AP3:** the result object does not carry claim **values**, only their **names**. Values are given to the calling
application through a separate channel and only when explicitly requested.

Rationale: the result object is written to the audit record ([[ARCH-0004]] §5.2). If values leaked there, personal data would
spread into the logging infrastructure.

**Returned values (2026-11-11).** The caller (`claims`; §4.3 on the hosted verifier) receives only the verified values of the claims the policy **asks for** (`required_claims`). A claim the wallet disclosed in addition appears in `disclosed_claims` and is checked at E3, but its value is not returned. The technical fields of the credential — `iss`, `iat`, `exp`, `vct`, `category`, the holder's copy key `cnf` and `status`, which carries the revocation index — are never returned (AP4).

## 2.5 `idx` never appears

**Invariant AP4:** `status.status_list.idx` **does not appear** in the result object, the audit record or any API response
([[ARCH-0004]] §5.3).

If correlation is needed, an institution-specific [[t:salted-hash]] is used: `HMAC(institution_salt, uri || idx)`.

---

# 3. The HTTP status code does not encode the result

**Invariant AP5:** a rejected credential is a **successful API call**.

| Status | When |
|---|---|
| `200` | Verification ran — whatever the `outcome` |
| `400` | Malformed request body, missing parameter |
| `401` / `403` | API authentication / authorisation |
| `404` | Unknown presentation, or another verifier's presentation (existence is not revealed) |
| `410` | The disclosed values were already read or have expired (`/claims`, `claims_gone`; values can be read once, at most 5 minutes after the result — §4.3; 2026-11-19) |
| `409` | Idempotency conflict (planned — §6.2) |
| `429` | Rate limit |
| `500` | Service error |
| `503` | A dependency is unreachable **and** no result could be produced. While the trust list is stale or unreadable the reference verifier answers a request to open a presentation (with or without an RP assertion) with `503` + `Retry-After`, not `400`/`401` (2026-11-19) |

**A response to a consumed presentation (2026-11-19).** Once a presentation has been consumed by a response that reached
proof of possession, every further wallet response to it (`/vp/response`, `/vp/dc-mdoc/{id}`) gets `400 invalid_request`
(`nonce already used (PV10)`); this is a transport error, not a second verification result, and it does not change the stored
result. Fetching the request object of a closed or expired presentation gets `404`.

Mixing these up is a common mistake and causes two problems: (1) clients cannot tell a network error from an invalid
credential, (2) monitoring systems treat rejected credentials as an "error rate" and real failures get lost in the noise.

---

# 4. Verifier service API

Base (hosted verifier, Tamga Verify): `https://verify.tamga.network` (real network), `https://verify.sandbox.tamga.network`
(sandbox). The endpoints sit at the root; there is no version prefix (`/api/v1`) in the path (2026-11-19). Authentication: the
verifier that opens the presentation and reads the result sends `Authorization: Bearer <RP assertion>` — a short-lived JWS signed
with the key of its access certificate registered in the trust list (`typ: tamga-rp+jwt`, ES256, single-use `jti`; §6.4). The
browser uses only the status token (`X-Tamga-Status-Token` or `?st=`) and sees only the status.

This section describes the core of the flow. The complete definition of every endpoint (QR image, policy list, ISO/IEC 18013-7
Annex C response endpoint, page kit), of the request and response fields and of the error codes is in the OpenAPI reference:
[Tamga Verify API](/api/verify).

## 4.1 Start a presentation request

```http
POST /presentations
Authorization: Bearer <RP assertion>
Accept: application/json
Content-Type: application/json
Idempotency-Key: 3f9a1c...

{
  "policy_id": "job-application-degree"
}
```

```json
{
  "presentation_id": "prs_Q2x0dVJmNkp3",
  "request_uri": "https://verify.tamga.network/vp/req/prs_Q2x0dVJmNkp3",
  "qr_payload": "openid4vp://?client_id=x509_hash%3AUvo3…&request_uri=…&request_uri_method=post",
  "expires_at": "2026-11-19T09:17:44.000Z",
  "status_token": "9VdB0qXr7mYk2LwPq1sZ3A"
}
```

Only two fields of the request body are read: `policy_id` (required) and the optional `dc_api_origin` (the page origin for the
browser's Digital Credentials API; when given, the answer also carries `dc_api_request` / `dc_api_requests`). Any other field is
ignored: the purpose comes from the policy and the registration certificate ([[SPEC-PROTO-0002]] §3), the response mode follows
the path (`direct_post.jwt` cross-device, `dc_api.jwt` in the browser), and the presentation lifetime is a fixed 300 seconds
(2026-11-19). In a presentation opened with `dc_api_origin`, a decline or the attempt limit on a QR branch closes only that
branch; the presentation stays open until it expires ([[ADR-0101]] BD1, 2026-12-04). Without `Accept: application/json` the verifier redirects to its own waiting page instead of answering with JSON.
Give `status_token` only to the browser.

`policy_id` points to a predefined policy (§4.4). The DCQL query is **not written by hand** in the request body — it is
generated from the policy. Over-asking therefore requires a policy change, not a code change.

## 4.2 Get the result

```http
GET /presentations/prs_01J8XK
```

`{"state": "PENDING"}` if the presentation has not arrived yet; otherwise the result object in §2.2.

## 4.3 Get the disclosed values (separate call)

```http
GET /presentations/prs_01J8XK/claims
```

```json
{
  "claims": {
    "is_graduate": true,
    "qualification_title": { "tr-TR": "Bilgisayar Mühendisliği Lisans Diploması" },
    "eqf_level": 6,
    "awarding_body_name": { "tr-TR": "Örnek Üniversitesi" }
  }
}
```

**The reason for a separate endpoint** is AP3: the values are separated from the result object that goes to the audit
record, and access to this endpoint is authorised and logged separately.

## 4.4 Policy management

```json
{
  "policy_id": "job-application-degree",
  "credentials": [
    {
      "id": "diploma",
      "vct_values": [
        "urn:tamga:edu:DiplomaCredential:1",
        "urn:tamga:edu:DiplomaCredential:2"
      ],
      "required_claims": ["is_graduate","qualification_title","eqf_level","awarding_body_name"],
      "constraints": { "is_graduate": true, "eqf_level": { "min": 6 } }
    }
  ],
  "trust": {
    "min_issuer_assurance": "I2",
    "allowed_categories": ["EDUCATION"],
    "require_recognition": true,
    "state_code": "TR"
  },
  "freshness": {
    "max_status_token_age_sec": 21600,
    "max_trust_age_sec": 86400
  }
}
```

The policy feeds both the DCQL query ([[SPEC-PROTO-0002]] §4) and the `E1`–`E3` steps. A single source.

`freshness.max_anchor_lag_sec` (optional, s): the D5 anchor lag window; 3600 when omitted. `freshness.max_clock_skew_sec` (optional, at most 600 s): clock tolerance; 120 when omitted.

**Invariant AP6:** the `required_claims` in a policy cannot exceed the `scopes[]` (`allowedScopes`) of the RP's trust list record. The service
checks this when the policy is saved and **rejects** a policy that exceeds them — over-asking is blocked when the policy is
defined, not at presentation time.

**In the hosted verifier (implementation note, 2026-11-19).** In Tamga Verify the policies are the service's configuration (listed
by `GET /policies`); there is no endpoint that saves a policy. AP6 is therefore checked **when a presentation is opened**: if the
policy exceeds the scope of the opening verifier in the trust list, `POST /presentations` answers `400 policy_exceeds_scope`
(`detail` lists what goes beyond it) and no request object is created — the over-asking request never reaches a wallet.

**Path of the request ([[ADR-0110]], 2026-12-26).** AP6 and E3 compute the scope by the path of the request. When the hosted
verifier opens a presentation on behalf of a verifier, only that verifier's uses **bound to it** (`scopes[].via_intermediary` =
the hosted verifier's `dns_name`) count; the attributes of the verifier's direct uses cannot be requested through the
intermediary ([[ADR-0017]] HV6 is narrowed in this direction). For an organisation that verifies with its own software only
direct uses count; the registration certificate attached to the request is chosen from a use on the same path (IU3–IU6).

---

# 5. Issuer service API

Base: `https://issuer.tamga.network/{slug}/api/v1` (a path per institution). The OID4VCI endpoints are separate
([[SPEC-PROTO-0001]]); the ones here are the **operator and integration** surface. The complete definition of the implemented
endpoints is in the OpenAPI reference: [Issuer API](/api/issuer) (2026-11-19).

## 5.1 Create a credential offer

```http
POST /offers
Idempotency-Key: 8c21f...

{
  "credential_configuration_id": "urn:tamga:edu:DiplomaCredential:1",
  "subject_ref": "OBS-2022510041",
  "batch_size": 1
}
```

```json
{
  "offer_id": "ofr_01J8XM",
  "offer_uri": "https://issuer.tamga.network/example-university/offers/8a3f9c21",
  "tx_code": "493812",
  "expires_at": "2026-09-09T09:17:44Z"
}
```

`subject_ref` is the institution's **own** identifier (student number). Tamga carries this value nowhere; it does not go into
the credential and is not written to the registry.

**`tx_code` is returned only in this response** and is not stored — it is shown on the operator's screen and then forgotten.

## 5.2 Issuance preflight

```http
POST /offers/preflight
{ "credential_configuration_id": "urn:tamga:edu:DiplomaCredential:1", "subject_ref": "OBS-2022510041" }
```

```json
{
  "ok": false,
  "blockers": [
    {
      "code": "ISCED_MAPPING_MISSING",
      "detail": "Programme 'Yapay Zekâ Mühendisliği' is not in the national ISCED-F table",
      "resolution": "add it to packages/schemas/data/tr/overrides.json"
    }
  ]
}
```

This endpoint is the operator-facing form of [[ARCH-0003]]/CMP5: for a programme with no counterpart in the mapping,
issuance **stops**; no guessed code is produced.

## 5.3 Revocation and suspension

```http
POST /revocations
{ "credential_id": "crd_01J8XN", "action": "REVOKE", "reason_code": "DISCIPLINARY" }
```

```json
{ "queued": true, "effective_after": "2026-09-09T10:00:00Z" }
```

`effective_after` is the next publication cycle ([[SPEC-CRED-0003]] §5.1). **There is no instant revocation** and the API
says so explicitly — the caller's expectation is set correctly from the start.

`action`: `REVOKE` (permanent, `0x01`) or `SUSPEND` / `UNSUSPEND` (`0x02`).

## 5.4 Status list publication state

```http
GET /status-lists/{list_id}
```

```json
{
  "list_id": "0x4f…",
  "list_uri": "https://status.tamga.network/7f3a9c21",
  "version": 8412,
  "published_at": "2026-09-09T09:00:00Z",
  "next_publish_at": "2026-09-09T10:00:00Z",
  "chain_version": 8412,
  "in_sync": true,
  "capacity_used_pct": 41.2
}
```

`in_sync == false` means the publication pipeline is broken — the CDN and the registry anchor have diverged (the
[[ARCH-0004]] §5.1 alarm).

---

# 6. Common rules

## 6.1 Error format

**Today's reference services (2026-11-19).** The two services use two formats:

- **Issuer API** (`/{slug}/api/v1`): the minimal RFC 9457 problem details, `application/problem+json`:
  `{ "type": "about:blank", "title": "<short message>", "status": <code> }`. `detail`, `instance` and `tamga_code` are not
  produced today.
- **Verifier (Tamga Verify):** the OAuth format `{ "error": "<code>", "error_description": "<optional message>" }`; on a scope
  overrun also `detail` (the list of what goes beyond the scope, `policy_exceeds_scope`). Framework errors such as a body parse
  error, and unexpected errors, are `{ "statusCode": <code>, "error": "<HTTP reason phrase>", "message": "<message>" }`; for a
  5xx the message is always `internal error` (no internal detail in the response).

The example below shows the full RFC 9457 format with the planned `tamga_code` extension; today the issuer produces only `type`,
`title` and `status`.

```json
{
  "type": "https://docs.tamga.network/errors/schema-not-authorized",
  "title": "The issuer cannot issue this schema",
  "status": 403,
  "detail": "issuer 0x7f3a… is not authorised for schemaId 0x9c21…",
  "instance": "/api/v1/offers",
  "tamga_code": "SCHEMA_NOT_AUTHORIZED"
}
```

**Invariant AP7:** the `detail` field contains no personal data. Instead of "no record for Ayşe Yılmaz", `SUBJECT_NOT_FOUND`
is returned; the details are only in the institution's own audit record (the service counterpart of
[[SPEC-PROTO-0001]]/PR8).

## 6.2 Idempotency

**Planned — not implemented yet (2026-11-19).** The reference services (the verifier `apps/verify`, the issuer) do not
process the `Idempotency-Key` header today; the header is ignored and `409` is never produced. A repeated call opens a new
presentation or operation. Target behaviour: every `POST` with side effects (`/offers`, `/revocations`, `/presentations`)
accepts the header; a repeated call with the same key returns the same response, the same key with a different body produces
`409`; retention 24 hours. The header in the §4.1 and §5.1 examples shows this target.

## 6.3 Versioning

The issuer API is path-based: `/{slug}/api/v1`. The hosted verifier has no version prefix in its paths (§4); the OpenAPI
document carries its version (2026-11-19). A breaking change opens `/v2`; `/v1` lives in parallel for at least **12 months** (the same policy as
[[ARCH-0005]] §5.3).

## 6.4 Authentication

| Surface | Method |
|---|---|
| Operator panel → issuer API | OIDC + role-based authorisation |
| Student information system → issuer API | mTLS or client credentials |
| Verifier application → verifier API | RP assertion: `Authorization: Bearer <tamga-rp+jwt>` — a JWS signed with the key of the access certificate in the trust list, valid for at most 60 seconds, single-use `jti`; no shared secret (`createRpAssertion()`). The browser reads only the status, with the status token (`X-Tamga-Status-Token` or `?st=`) (2026-11-19) |
| Gate terminal → verifier `/terminal/verify` | Terminal key: an operator-issued bearer key bound to a terminal group (`Authorization: Bearer`); a request without a key gets 401 and the token is not read ([[ADR-0065]] TK1–TK3). Keys are issued and revoked through the admin endpoints (`/terminal/keys`, internal address). |
| Institution Console → verifier `/terminal/keys` (on behalf of an institution) | Institution-scoped token: `x-tamga-institution` + `x-institution-token` = base64url(HMAC-SHA256(admin token, `tamga-terminal-keys/v1:` + institution)); the institution gets, sees and revokes keys only for the groups bound to it in the signed list (`terminal_groups[].institution_id`); a key of a group withdrawn from the list gets 403 at the gate ([[ADR-0069]] TG1–TG3). |
| OID4VCI / OID4VP endpoints | The protocol's own mechanism |

## 6.5 Rate limit

`429` + `Retry-After`. Recommendation: 100/min per institution for `/offers`, 1000/min for `/presentations`. Tamga Verify
returns `429 rate_limited` + `Retry-After` on opening presentations (`/presentations`), the wallet response (`/vp/response`) and
gate verification (`/terminal/verify`); the client address is not stored or logged.

The sample site's start endpoint (`/sample-site/start`, sandbox only) is limited as well. Because the proxy does not forward the client address, unauthenticated requests share one bucket; if the proxy sends a client key header that it sets itself on every request (`TAMGA_VERIFY_CLIENT_KEY_HEADER`), buckets are separated per client. The header is read only on requests coming from the local proxy; its value is neither stored nor logged.

---

# 7. Invariants

| # | Invariant |
|---|---|
| **AP1** | The meaning of a step code never changes; a removed code is never reused. |
| **AP2** | `INDETERMINATE` is not put in the same bucket as `REJECTED`. |
| **AP3** | The result object carries claim names, not values. |
| **AP4** | `idx` appears in no API response or record. |
| **AP5** | The HTTP status code does not encode the verification result. |
| **AP6** | A policy's `required_claims` cannot exceed the scope of the RP's trust list record. The scope is computed from the uses on the path of the request ([[ADR-0110]] IU4). |
| **AP7** | The error `detail` field contains no personal data. |
| **AP8** | `C2` (schema authorisation) cannot be skipped by any configuration. |
| **AP11** | `C1` and `C2` take the credential's `iat`; issuance-time queries are not used in verification. Exception: in a ZK presentation (`mso_mdoc_zk`) the signing time of the credential is hidden in the proof; `C1` and `C2` take the proof timestamp (§1.1, [[ADR-0032]]). A credential of an issuer hard revoked because of compromise is rejected regardless of its `iat` ([[ADR-0099]] VT1). |
| **AP12** | `issuerId` is derived from the `x5c` leaf fingerprint, not from the `iss` claim. |
| **AP13** | Pass token verification ([[ADR-0012]] B): signature with the copy key in `pass_grant`, `aud` = the verifier's persistent identity (the `dns_name` of its trust list record; unchanged when the certificate is renewed, [[ADR-0034]]), lifetime (`exp` − `iat`) ≤ 60 s, `iat` ≤ now + 30 s, `exp` ≤ now + 60 s + 30 s (clock-skew tolerance), a `jti` replay list (shared online within the terminal group); no personal data is extracted from the token or logged. The gate's request carries a terminal key; a request without one does not touch the token ([[ADR-0065]] TK1). |
| **AP9** | `E4` (audit record) also runs for rejected verifications (in a verifier with an audit sink; always in the hosted verifier). |
| **AP10** | `tx_code` is stored nowhere outside the response. |

---

# Security and privacy notes

**The result object is an audit artefact.** AP3 and AP4 together prevent the stored record from becoming a tracking surface.
The reference verifier (`apps/verify`) keeps the audit log **in memory only** today: the last 1000 events, lost when the
process restarts; durable retention and the 12-month period of [[ARCH-0004]] §5.4 are **planned** behaviour, not a guarantee
today (2026-11-19). A `/claims` read is also logged as a value-free event (`claims.read`: verification id, policy, released or
not).

**The `/claims` endpoint is authorised separately.** Seeing the verification result and reading the disclosed values are
different permissions. An HR assistant may see "candidate verified" without seeing the grade average (if disclosed).

**Pay attention if `checks_skipped` is not empty.** It means a step was not applied: a step the format does not carry (for
example `C4` for mdoc and ZK presentations), one the policy does not ask for (`C3`), one the caller switched off deliberately
(`E3`, `E4`), or one the implementation does not perform; an old SDK may also have skipped a check ([[ARCH-0005]] §4.1). The
verifier application must make skipped steps **visible**, not accept them silently.

**Preflight can be a leak surface.** `/offers/preflight` is queried with `subject_ref` and answers the question "does this
student exist". It is an internal endpoint of the institution; it must not be exposed.

---

# Open issues

1. The `E1`–`E3` policy steps can be customised by the institution. How far? Could leaving them fully open indirectly bypass
   `C2`? AP8 forbids it, but no technical enforcement mechanism has been written.
2. The authorisation model of the `/claims` endpoint (role-based or field-based) is not defined.
3. Is a bulk verification endpoint (`POST /presentations/batch`) needed? A university may want to verify thousands of
   graduates in bulk — but this conflicts with the person-by-person presentation model.
4. How `subject_ref` is stored inside the issuer is outside the scope of this document but is the institution's data
   protection (KVKK) obligation; it should be addressed in the `PM-GTM-0001` pilot agreement.
5. Should the machine-readable form of the step code registry (`step-codes.json`) be published in `@tamga-network/core`?
   Probably yes → [[ARCH-0005]].

---

# Related documents

[[ARCH-0003]] · [[ARCH-0004]] · [[ARCH-0005]] · [[SPEC-CRED-0002]] ·
[[SPEC-CRED-0003]] · [[SPEC-SCHEMA-0001]] · [[SPEC-SCHEMA-0002]] ·
[[SPEC-BC-0001]] · [[SPEC-PROTO-0001]] · [[SPEC-PROTO-0002]] · [[INVARIANTS]]

---

# Status

**In force** — version 1.0.0 (2026-10-02).

**Version note (2026-12-04; approved by project management) — [[ADR-0099]], [[ADR-0101]].** §1.1 and AP11: no credential of an
issuer hard revoked because of compromise is accepted in `C1`, and the issuance time does not change the result (VT1); in the other
cases the issuance-time rule continues (VT2). §4.1: in a presentation with a browser path (`dc_api_origin`) a decline or the
attempt limit on a QR branch closes only that branch (BD1). Code: the next release of `@tamga-network/trust` and
`@tamga-network/verifier`, the reference verifier.

**Version note (2026-11-19, second; audit round — the version stays 1.0).** In the audit round the specification text was
aligned with the reference implementation and the OpenAPI document, with no change in behaviour: the preliminary step `T0`
(§1.0) and the pseudonym step `P1` (§1.F) joined the registry; the A order, the `policyCredentialId` check and `B2`'s
`INDETERMINATE` while an external list is unavailable were written down (§1.A, §1.B, §1.3); `B3` now says the type definitions
are bundled in the package; the example result follows the real output shape (§2.2); `410` and the `400` for a response to a
consumed presentation were added (§3); the verifier's base, authentication, the request fields that are read and the OpenAPI
reference were corrected (§4, §4.1); AP6 is checked when a presentation is opened in the hosted verifier (§4.4); the error format,
versioning and authentication table describe today's services (§6.1, §6.3, §6.4).

**Version note (2026-11-19; audit round — the version stays 1.0).** Protocol audit round: an
unreadable `status` entry is REJECTED at `D1` (§1.D); for mdoc a future `signed` is REJECTED at `A3` and `validFrom` < `signed`
at `A7` (§1.A; in a ZK presentation `signed` is hidden, so this check does not apply — on the ZK path the time checks are the
proof timestamp and the certificate); a `REVOKED` type is REJECTED at `B2`; the size of a status list is bounded by `bits` and
an overflow is `D4` INDETERMINATE (§1.D); `503` while the trust list is stale (§3); the policy example was corrected so that it
passes T0 (§4.4); `Idempotency-Key` is marked as planned (§6.2); the audit retention text now describes today's in-memory
behaviour (Security notes).

**Version note (2026-11-12; approved by project management — behaviour unchanged).** Three deviations left from the
document–code scan were closed on the document side and tied to decision records: asking `C1`/`C2` at proof time in a ZK
presentation is the explicit exception to AP11 ([[ADR-0032]] implementation note; §1.1, the AP11 row); `C4` is not applied to
mdoc and ZK presentations and the class is read from `issuer.class` ([[ADR-0010]] implementation note; §1.C); how the codes
`A3d` and `A8` are reported ([[ADR-0056]] implementation note; §1.3).
