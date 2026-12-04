---
document_id: ADR-0100
title: "A verifier without a registration certificate: the rejection in the wallet core's approval gate"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-04
last_updated: 2026-12-04
summary: >
  The rule is that a presentation request without a registration certificate is rejected without asking the person (ADR-0056
  K10/MR5). However, the wallet core's approval gate (`checkRp`) also gives an approval to a verifier that is not in the trust list;
  the rejection is left to a separate check the wallet performs. Tamga Wallet performs this check; another wallet using the core
  does not if it follows the integration guide. Decision: the rejection is moved into the core itself (as on the proximity path);
  no approval is given without a valid registration certificate check belonging to the request; skipping is possible only with an
  explicit "do not check" value, in local development. Accepted: 2026-12-04.
domain: Wallet
related: ["[[ADR-0056]]", "[[ADR-0026]]", "[[ADR-0017]]", "[[ADR-0046]]", "[[SPEC-PROTO-0002]]", "[[SPEC-WALLET-0001]]"]
translation_of: ADR-0100
source_version: 1.0.0
---

# In short

Personal data must not go to an unregistered verifier; the rule already says so. But the check that applies this rule is not
inside the open source wallet core; it is in the app that uses it. Tamga Wallet performs the check; if another wallet forgets to,
the rule does not work. Decision: the check moves into the core, and forgetting it means "reject".

# Context

- **The rules.** [[ADR-0056]] K8: the wallet presents only with an approval given by `checkRp`; sharing with a verifier that is not
  in the trust list after a warning is approved ([[SPEC-PROTO-0002]] PV2). [[ADR-0056]] K10/MR5: a request without a registration
  certificate (outside wallet-to-wallet proximity) is rejected without asking the person. [[ADR-0056]] MR1: forgetting a check that
  affects the acceptance decision means rejection.
- **"Unregistered" in two senses.** (1) No record in the trust list (K8: red warning, the person decides). (2) No valid
  registration certificate (K10: rejected without asking the person). Registration certificates are issued only by the registrar
  in the list; most verifiers that are not in the list have no certificate either.
- **The problem.** A security review (2026-12) showed that on the core's remote (OpenID4VP) and browser (ISO 18013-7 Annex C)
  paths the approval gate does not look at the registration certificate: it gives an approval to a verifier that is not in the
  list. K10 works only if the wallet separately calls the registration certificate check and follows its result. The core's wallet
  integration guide does not show this step; a wallet following the guide may send identity fields to a fake verifier with a
  self-signed certificate if the person approves despite the warning. On the proximity path, by contrast, the core rejects this
  itself.
- **Tamga Wallet today.** It rejects a request without a certificate without asking the person (K10 is applied). The red
  "unregistered verifier" warning appears only in a narrow case: a request from a verifier with no record in the list but carrying
  a valid certificate of a registrar in the list.
- The network is still pre-pilot; no external wallet using the core is known. Breaking package changes are allowed in this phase.

# Decision

The chosen option is **B — the core rejects by default**:

- **K1 — The approval is tied to the registration certificate check.** On the remote and Annex C paths, `checkRp` (or `respond`)
  gives no approval without the result of a registration certificate check that belongs to this request, is valid and is bound to
  the signing access certificate. If the result is invalid (no certificate, expired, revoked, cannot be bound to the signer) there
  is no approval and a reason is returned (`registration_missing` etc.). The proximity path already works this way today; the
  wallet-to-wallet proximity exception stays as it is.
- **K2 — Skipping only explicitly.** Skipping the check is possible only with an explicit "do not check" value (the [[ADR-0056]] MR1
  pattern); this value is only for local development and tests and is not used in the store release.
- **K3 — A request not in the list but with a certificate.** A request that carries a valid registration certificate but has no
  record in the trust list is asked to the person with a red warning, as today (K8/PV2 stay as they are).
- **K4 — The guide.** The wallet integration guide shows the registration certificate check as a mandatory step of the flow.

**Code that changes:** `@tamga-network/wallet-core` (the approval gate requires the check result; the remote and Annex C
response functions), tests and examples, the wallet integration guide, the note in [[SPEC-PROTO-0002]] §7.5; the next (breaking)
release of the core. Tamga Wallet's behaviour stays the same; it is only adapted to the new core release. Rule that changes: the
text of [[ADR-0056]] K8 ("sharing with an unregistered verifier after a warning is approved" → only if there is a valid
registration certificate).

# Rationale / alternatives

| Option | Status | Why |
|---|---|---|
| A — As today; rejection is the app's job, the guide is corrected | rejected | No change in code, but it stays contrary to MR1: a wallet that forgets the check shares silently |
| **B — The core rejects by default, skipping only explicitly** | **accepted** | K10 is applied in one place and in every wallet; the same pattern as proximity; Tamga Wallet's behaviour stays the same |
| C — In addition to B: sensitive types such as identity and health only to a verifier registered in the list | rejected (for now) | Also closes the narrow case in K3, but a type list needs a new rule; identity credentials are not issued on the real network today. A separate decision if wanted |
| D — Every request not in the list is rejected (the warning path goes away) | rejected | Also cuts off a registered verifier from another list; removes PV2 |

# Invariants

| Code | Rule |
|---|---|
| UR1 | On the remote and Annex C paths the wallet core gives no presentation approval without the result of a valid registration certificate check belonging to the request (except wallet-to-wallet proximity). |
| UR2 | Skipping the registration certificate check is possible only with an explicit value; this value is not used in published wallet releases. |
| UR3 | A request that has no record in the trust list but carries a valid registration certificate is asked to the person with a red warning. |

# Status

**Accepted — 2026-12-04.** DECISIONS: D-API-4. UR1–UR3 are binding. Written after a finding of a security review (2026-12);
option B was accepted. The provision of [[ADR-0056]] K8 "sharing with an unregistered verifier after a warning is approved"
narrowed with this decision: sharing after a warning only if there is a valid registration certificate (UR3).

Implementation order: the next (breaking) release of the core, tests, examples and the wallet integration guide; Tamga Wallet is
adapted with the same release.
