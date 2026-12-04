---
document_id: ADR-0099
title: "The time basis of trust decisions: the credential's own date and a compromised key"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-04
last_updated: 2026-12-04
summary: >
  In verification, the issuer's certificate, its status in the trust list, the compromise date (`invalidates_from`) and the type
  authorisation are evaluated at the credential's own issuance time (`iat`, in mdoc `validityInfo.signed`); this date is chosen by
  whoever signs the credential. Someone holding the key can backdate a credential and so get past the compromise date, the
  issuer's removal, the withdrawal of a type authorisation and the expiry of the certificate. Decision (hybrid): on compromise the
  date is not trusted — a hard revocation drops all credentials of that record, and legitimate credentials are reissued with a new
  key; in the other cases the issuance-time rule stays as it is, the remaining risk is written down, and destruction of the old key
  is required on exit; an independent proof of issuance (time stamp) is evaluated by a separate ADR. The chain side follows the
  same rule when the chain is enabled. Accepted: 2026-12-04.
domain: Trust
related: ["[[ADR-0009]]", "[[ADR-0073]]", "[[ADR-0088]]", "[[ADR-0002]]", "[[SPEC-TRUST-0001]]", "[[SPEC-API-0001]]", "[[SPEC-BC-0001]]", "[[FW-POL-0001]]"]
translation_of: ADR-0099
source_version: 1.0.0
---

# In short

The issuer that signs a credential writes the "when was it issued" information itself. Today the verifier makes its trust
decisions by this date. If the key is stolen, the thief can move the date back and get past the rule "the key is invalid from this
date". Decision: when a key is stolen, the date is not looked at at all and all credentials of that key fail; in the other cases
today's rule continues and its risk is written down openly.

# Context

- **Today's rule.** The verifier checks whether the signing certificate, the issuer's status in the trust list (C1) and the type
  authorisation (C2) were valid at the credential's issuance time ([[ADR-0009]] D-BC-3, [[ADR-0073]] K5/CE5, [[ADR-0088]] SI3). This
  is a deliberate choice: so that permanent credentials such as diplomas stay valid even if the issuer closes or leaves the network
  ([[ADR-0088]] K3). The only exception is suspension: the credentials of a suspended issuer are rejected by the verification time
  ([[ADR-0088]] SI1).
- **The problem.** A security review (2026-12) showed that this date is the signer's claim; the network has no independent proof of
  it. The verifier only checks that the date is not in the future. So someone holding the signing key:
  - if the issuer was hard revoked because its key was stolen (`invalidates_from`), can date a credential just before that date and
    the credential is accepted — the issuer guide's statement "credentials issued from the given date fail" does not hold against
    the key holder;
  - with the key of an issuer that was removed from the network, retired or whose registration expired, can issue new credentials
    dated before the exit;
  - as an issuer whose authorisation for a type was withdrawn, can issue credentials of that type dated before the withdrawal;
  - with the key of an expired signing certificate, can issue credentials dated in the period when the certificate was valid.
- **Why this is not easy to solve.** An issuer record is bound to a key (the issuer identity is derived from the signing
  certificate). Only two things stop backdating: making the decision by the verification time, or a proof of issuance that the
  signer cannot produce afterwards. In X.509 a certificate is normally checked at verification time; checking it at a past moment
  needs a trusted time stamp. The network's hourly anchor log keeps a digest of the revocation lists but does not prove that an
  individual credential was issued (in a revocation list an empty index cannot be told apart from the index of a valid credential).
  In the EU framework the credentials of a revoked provider are not accepted anyway ([[ADR-0088]] K3 table; in Tamga this is a
  deliberate difference).

# Decision

The chosen option is **C (hybrid)**:

- **K1 — On compromise the date is not trusted.** When an issuer record is hard revoked because of compromise (`REVOKED` with
  `invalidates_from` written), **all** credentials issued by that record are rejected, regardless of their issuance time (C1 `NO`).
  `invalidates_from` remains only as record information. Legitimate credentials are reissued with the issuer's new key (a new issuer
  record); the issuer guide and the revocation policy ([[FW-POL-0001]]) write this down as a step.
- **K2 — In the other cases the issuance-time rule stays as it is.** On soft revocation, retirement, expiry of the registration,
  withdrawal of a type authorisation and expiry of the certificate, permanent credentials are protected. The remaining risk (that
  whoever holds the old key can issue backdated credentials) is written down openly in the issuer guide and in the trust list
  document.
- **K3 — Destruction of the old key on exit.** When leaving the network, when its registration ends or when it renews its signing
  certificate, the issuer declares that the old key has been destroyed; the declaration goes into the registration rationale. If it
  later turns out that the old key was stolen, the path is K1.
- **K4 — An independent proof of issuance later.** A proof of issuance that the signer cannot produce afterwards (e.g. a trusted
  time stamp) closes the remaining risk in K2. Since it is a large change, and neither the credential nor a digest of it can be
  written to the network's logs, it is evaluated by a separate ADR.

**Code that changes:** `@tamga-network/trust` (in C1 the compromise check becomes independent of `iat`), the trust list
publisher (warning text on hard revocation), tests. The chain contract and the indexer (the same answer, the equivalence of
[[ADR-0073]] CE6 and [[ADR-0088]] SI4; VT3) are frozen by a project decision: the chain side is adapted to this rule when the chain
is enabled; until then the chain makes no verification decision ([[ADR-0084]]). Rules that change: [[ADR-0073]] CE2 (the "a credential whose `iat` is equal to or later than this date"
part), [[ADR-0088]] SI3 (the "from `invalidates_from`" part); [[SPEC-TRUST-0001]], the C1 description in [[SPEC-API-0001]] and the
issuer guide.

# Rationale / alternatives

| Case | A — today's rule + written risk | B — everything at verification time | **C — hybrid (accepted)** |
|---|---|---|---|
| Key reported stolen | Bypassed by backdating | Closed | **Closed** |
| Old key of an issuer removed from the network | Open | Closed | Open (written risk, K3) |
| Issuer whose type authorisation was withdrawn | Open | Closed | Open (written risk) |
| Key of an expired certificate | Open | Closed | Open; K1 if stolen |
| Diplomas when the issuer closes | Protected | **Fail** | Protected |
| Legitimate credentials issued before the theft | Protected | Fail | Must be reissued |

- **A (rejected):** no change in code, but the issuer guide's promise on compromise would not be true; when a key is stolen the
  network has no effective tool left.
- **B (rejected):** the option closest to the EU and the most secure, but it reverses the permanent-credential rationale of
  [[ADR-0088]] K3: every time a certificate is renewed or an issuer closes, all diplomas would have to be reissued; there is no
  renewal arrangement for that.
- **C (accepted):** closes the most severe case (a stolen key) in code and keeps the permanent-credential principle; it narrows the
  remaining risk to an accountable party (the former issuer itself) or to an unreported theft.

# Invariants

| Code | Rule |
|---|---|
| VT1 | No credential of an issuer record hard revoked because of compromise (`REVOKED` with `invalidates_from` written) is accepted; the credential's issuance time does not change the result. |
| VT2 | On soft revocation, retirement, expiry of the registration, withdrawal of a type authorisation and expiry of the certificate the issuance-time rule continues; in this case the documents state that the issuance time is the signer's claim. |
| VT3 | The list source, the chain contract and the chain trust source give the same answer on VT1. |

# Status

**Accepted — 2026-12-04.** DECISIONS: D-TRUST-10. VT1–VT3 are binding. Written after a finding of a security review (2026-12);
option C was accepted. The compromise provision of [[ADR-0073]] CE2 and [[ADR-0088]] SI3 changed with this decision.

Implementation order: first `@tamga-network/trust` and tests, then the publisher and the documents (the issuer guide,
[[FW-POL-0001]]). The chain contract and the indexer are frozen by a project decision and do not change in this round; VT3 applies
when the chain is enabled.
