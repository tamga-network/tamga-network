---
document_id: ADR-0103
title: "In proximity, the reader's verifier record from the signed list: a suspended verifier is rejected offline too"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-04
last_updated: 2026-12-04
summary: >
  In proximity (QR + Bluetooth) the wallet accepts the reader's access certificate by chaining it to the root CAs in the list, but
  it does not look at the status of the verifier record the reader belongs to. If the status list of the registration certificate
  is not fresh, a suspended or revoked verifier gets through with only a "status could not be checked" warning. Decision: the
  wallet core finds the reader's verifier record in the signed list the wallet already holds and rejects the request if the record
  is not ACTIVE (the same check as in the remote flow). The revocation list (CRL) is not fetched; ADR-0087 AR5 stays the same. If
  the status list cannot be checked, the warning rule (ADR-0068 WRS4) stays the same. Accepted: 2026-12-04.
domain: Wallet
related: ["[[ADR-0026]]", "[[ADR-0056]]", "[[ADR-0058]]", "[[ADR-0068]]", "[[ADR-0069]]", "[[ADR-0087]]", "[[SPEC-WALLET-0001]]", "[[SPEC-TRUST-0001]]"]
translation_of: ADR-0103
source_version: 1.0.0
---

# In short

When a verifier is suspended, this information enters the signed trust list at once and is available in the wallet offline too.
In proximity the wallet does not look at this information today. Decision: the wallet looks at it; no data goes to a suspended reader or a
reader without a record.

# Context

- In the remote flow (OpenID4VP) the wallet core finds the verifier's record in the list; if the record is not ACTIVE, it blocks
  the request ([[ADR-0056]]).
- In proximity (ISO 18013-5) the reader introduces itself with an access certificate and sends its registration certificate
  ([[ADR-0026]] K5). The wallet accepts the certificate in two ways: if its fingerprint is in an active record in the list, or if its
  chain leads to a root CA in the list. On the second path the status of the verifier record is not looked at.
- When a verifier is suspended, the publisher does two things: it revokes the registration certificate in the status list
  ([[ADR-0068]] WRS3) and puts the access certificate into the revocation list (CRL) ([[ADR-0087]] AR1). The wallet sees the status
  list only if it is fresh (24 hours); it never fetches the CRL ([[ADR-0087]] K7, AR5: trust is taken from the signed list).
- If the status list is not fresh (the wallet has been offline for more than a day, no cache) [[ADR-0068]] chose to warn rather
  than reject ("unnecessary rejection offline and in proximity"). If the certificate has no status field at all, there is no
  warning either.
- A security review (2026-12) showed that, because of this, a suspended verifier, as long as it holds the access key and an
  unexpired registration certificate (at most 12 months), can appear in proximity as a registered party with a verified name. The
  data still goes only with the person's approval.
- The same review also found that the certificate validity period was not checked; this has been fixed in code (every certificate
  in the chain must be within its validity period) and needs no decision.

# Decision

- **K1 — The reader's record from the list.** In a proximity request the wallet core finds the verifier record the reader belongs
  to in the signed list the wallet holds: first by the access certificate's fingerprint; if the fingerprint is not in any record, the
  organisation identifier in the certificate (the value the registration certificate is bound to) is matched against the
  organisation identifiers in the registration data of the records. For gate devices the record that the gate group is bound to is
  used ([[ADR-0069]]). If several records match, no record counts as found.
- **K2 — Rejection if not active.** If the record's status is not ACTIVE (such as SUSPENDED, REVOKED, RETIRED), the wallet sends no
  data to the request; it tells the person "this verifier's registration is not active". This is the same as the check in the remote
  flow. If, in a request that carries a registration certificate, the reader's record cannot be found at all, the reader does not
  count as registered and the request is rejected by today's "untrusted reader certificate" rule.
- **K2a — The organisation identifier is mandatory for a verifier that uses a reader.** Today every verifier in the list has a
  single access certificate fingerprint; the organisation identifier field in the registration data is optional. So a verifier
  that uses its own reader certificate would be rejected in proximity unless an organisation identifier is written into its
  record. The organisation identifier is mandatory in the record of a verifier that uses a reader in proximity; the publisher
  checks that the organisation identifier is written in the same form as in the reader certificate (YO4).
- **K3 — It works offline too.** The check makes no network request; the signed list the wallet last verified is used. If the list
  is stale, today's stale list rule applies. A suspension reaches all wallets with the next publication of the list (in the same
  publication, [[ADR-0087]] AR1); the warning window shrinks from 12 months to the list refresh interval.
- **K4 — The CRL is not fetched.** The revocation of the access certificate is read from the signed list, which carries the same
  information as the CRL; [[ADR-0087]] AR5 stays the same. If the registration certificate status list is not fresh, the warning rule
  ([[ADR-0068]] WRS4) stays the same; revocation continues to be a firm rejection.
- **K5 — Which code changes.** The wallet core's proximity check (it takes the list source or a record lookup function, rejects if
  the record is not ACTIVE), the list publisher (the organisation identifier check in K2a), the package documentation and tests (a
  suspended record, a reader without a record, a stale status list). Tamga Wallet takes the new core release; a new rejection message
  is added to the approval screen. Sharing between wallets (no reader certificate) is not affected.

# Rationale / alternatives

| Option | Status | Why |
|---|---|---|
| Today's state: a warning is enough, the rationale is written down | rejected | The suspension information is in the wallet but not used; the remote flow and proximity behave differently |
| The wallet also fetches the access certificate CRL | rejected | The same information is in the signed list; an extra network request and a leak of "which verifier is being talked to"; AR5 and [[ADR-0087]] K7 would have to change |
| Rejection for identity data only when the status cannot be checked | rejected (today) | Does not catch the suspension, only penalises the offline person; K1–K2 solve the problem for all credentials |
| **The reader's verifier record from the signed list, rejection if not ACTIVE (this decision)** | **accepted** | No extra network request; the same rule as the remote flow; AR5 and WRS4 are kept |

# Invariants

| Code | Rule |
|---|---|
| YO1 | In proximity the wallet finds the verifier record the reader belongs to in the signed list; if there is no record or it is not ACTIVE, it sends no data. |
| YO2 | This check makes no network request; the signed list the wallet last verified is used. |
| YO3 | A reader certificate chaining to a root in the list is not enough on its own to count as registered; the reader must have an ACTIVE verifier record and every certificate in the chain must be within its validity period. |
| YO4 | The record of a verifier that uses its own reader certificate in proximity carries the same organisation identifier, in the same form, as the reader certificate. |

# Status

**Accepted — 2026-12-04.** DECISIONS: D-PROX-4. YO1–YO4 are binding. Written after a finding of a security review (2026-12); the
mandatory organisation identifier in K2a was accepted. No closed rule changed: [[ADR-0068]] WRS4 and [[ADR-0087]] AR5 stay in
force. A note was added to the proximity section of [[SPEC-WALLET-0001]] and to the options table of [[ADR-0068]].

Implementation order: the wallet core and the list publisher (the YO4 check), with the next package release; then Tamga Wallet.
