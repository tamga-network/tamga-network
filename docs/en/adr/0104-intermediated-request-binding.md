---
document_id: ADR-0104
title: "Binding the registration certificate to the actual verifier in an intermediated request"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-04
last_updated: 2026-12-04
summary: >
  An intermediary verifier opens a request on behalf of a verifier it serves and adds that verifier's intermediated registration
  certificate to the request. The wallet core binds the certificate to the request only by the intermediary's organisation
  identifier; it does not check that the certificate's actual verifier and the verifier on whose behalf the request is made are the
  same. By adding A's certificate to a request opened on behalf of B, the intermediary can make the issuer's sharing rule that
  allows only A appear "allowed" for B too. Decision: the wallet derives the certificate's expected identifier from the
  identification number of the actual verifier in the trust list (already in the list) and compares them; if they do not match, the
  certificate does not count as belonging to this request. Accepted: 2026-12-04.
domain: Protocol
related: ["[[ADR-0017]]", "[[ADR-0024]]", "[[ADR-0026]]", "[[ADR-0046]]", "[[ADR-0056]]", "[[ADR-0097]]", "[[SPEC-TRUST-0001]]", "[[SPEC-PROTO-0002]]"]
translation_of: ADR-0104
source_version: 1.0.0
---

# In short

If an intermediary company provides verification for several sites, it can add site A's "permission document" to a request it
opens on behalf of site B. The wallet does not notice this and treats the issuer's "show only to A" rule as passed. Decision: the
wallet checks against the trust list that the site in the permission document is the same as the site on whose behalf the request
is made.

# Context

- **The intermediary model.** [[ADR-0017]] K7: an intermediary verifier opens a request on behalf of a verifier
  (`tamga_on_behalf_of`); the wallet shows the registered name of the actual verifier and checks the scope against its record. The
  relationship must be written in both records (the actual verifier lists the intermediary, the intermediary lists the actual
  verifier).
- **The intermediated registration certificate** ([[ADR-0026]], [[ADR-0097]]): `sub` is the organisation identifier of the actual
  verifier, `intermediary.sub` that of the intermediary. The publisher derives `sub` from the verifier's identification number in the
  trust list (`identifiers[]`, [[ADR-0024]]).
- **The problem.** A security review (2026-12) showed that the wallet core binds an intermediated certificate to the request only by
  `intermediary.sub` (the identifier of the intermediary that signed the request); it does not compare `sub` with the verifier on
  whose behalf the request is made. The result: a registered intermediary serving A and B can add A's certificate to a request it
  opens on behalf of B. If the issuer's sharing rule ([[ADR-0046]]) allows only A, the wallet treats it as "allowed" for B too, and the
  red warning and the default "Don't share" do not appear; the purpose text and the allowed fields are also read from A's certificate.
- **The part already fixed.** The intermediary adding this certificate to a request it opens in its own name no longer counts (an
  intermediated certificate is evaluated only in a request made on behalf of a verifier). The remaining case is only "a request on
  behalf of B, A's certificate".
- **The limit.** Only a registered intermediary listed by both sides can do this; the person still gives approval. The risk is low,
  but it defeats the purpose of the sharing rule.

# Decision

The chosen option is **A — the wallet derives the expected identifier from the trust list and compares**:

- **K1.** In an intermediated request the wallet core derives the expected organisation identifier from the identification number
  (`identifiers[]`) in the actual verifier's trust list record, by the rule the publisher uses. If the registration certificate's
  `sub` is not equal to it, the certificate does not count as belonging to this request: the registration certificate check is
  invalid and the request is rejected ([[ADR-0056]] K10).
- **K2.** If the actual verifier's record has no identification number, an intermediated certificate is not accepted (the publisher
  already does not produce a certificate for such a record).
- **K3.** The derivation rule is kept in one place: the publisher and the wallet core use the same function (in a shared package).
- **K4.** The format of the trust list stays the same: the field is already in the list and signed.

**Code that changes:** `@tamga-network/wallet-core` (identification number in the verifier record type; `sub` comparison
in the binding of an intermediated certificate; the sharing rule evaluation uses the same result), moving the derivation function
from the publisher to a shared package, tests; one line in the registration certificate section of [[SPEC-PROTO-0002]]. No closed
rule is changed; a missing check is added to an existing rule (the certificate must belong to the request).

# Rationale / alternatives

| Option | Status | Why |
|---|---|---|
| **A — Derive the identifier from the list, compare** | **accepted** | The list format stays the same; the ARF intermediary model is kept; the gap closes completely |
| B — As today; mutual listing is enough ([[ADR-0017]] K7) | rejected | No change in code; the intermediary is accountable, but the sharing rule leaks to every verifier the intermediary serves |
| C — In an intermediated request, sensitive types or credentials with a restricted sharing rule are never given | rejected | Closes the gap but narrows the intermediary model; legitimate intermediated use is cut off too |
| D — The actual verifier's identifier is written into the intermediary's access certificate or into the request | rejected | Needs a new field and certificate profile; A gives the same result with existing data |

# Invariants

| Code | Rule |
|---|---|
| IB1 | An intermediated registration certificate counts as belonging to a request only if its `sub` equals the identifier derived from the trust list identification number of the verifier on whose behalf the request is made. |
| IB2 | In an intermediated request on behalf of a verifier without an identification number, the registration certificate is invalid. |

# Status

**Accepted — 2026-12-04.** DECISIONS: D-REG-8. IB1–IB2 are binding. Written after a finding of a security review (2026-12);
option A was accepted. No closed rule changed; a missing check was added to the existing rule (the certificate must belong to the
request).

Implementation order: the derivation function moves to a shared package, then the next release of the wallet core and tests.
