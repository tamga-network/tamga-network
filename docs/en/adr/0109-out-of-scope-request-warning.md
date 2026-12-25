---
document_id: ADR-0109
title: "For a request outside the registered scope the wallet warns; the decision is the person's"
status: Proposed
review_status: Draft
version: 0.1.0
created: 2026-12-26
last_updated: 2026-12-26
summary: >
  Education Rulebook §4.5 says "if the verifier asks for attributes outside its registered scope the request is rejected"; the
  wallet core does not reject such a request, it warns the person and leaves the decision to them. Proposal: the rule follows the
  code. (K1) For a request with out-of-scope attributes the wallet warns the person clearly, the default choice is not to share,
  and the final decision is the person's; (K2) the hosted verifier does not create a request that exceeds the scope, and this rule
  stays as it is; (K3) when the verifier's identity or registration cannot be verified, the cases that are a refusal and the cases
  that are a warning are listed in one place; (K4) the affected texts are listed in their old and new form. This is a draft; the
  rule texts do not change until it is accepted.
domain: Wallet
related: ["[[ADR-0026]]", "[[ADR-0046]]", "[[ADR-0056]]", "[[ADR-0068]]", "[[ADR-0100]]", "[[ADR-0103]]", "[[ADR-0104]]", "[[ADR-0017]]", "[[FW-RB-0001]]", "[[FW-RB-0002]]", "[[FW-RB-0003]]", "[[FW-TF-0001]]", "[[FW-RISK-0001]]", "[[SPEC-WALLET-0001]]", "[[SPEC-PROTO-0002]]", "[[SPEC-API-0001]]", "[[GUIDE-0002]]", "[[GUIDE-0008]]", "[[GUIDE-0012]]"]
translation_of: ADR-0109
source_version: 0.1.0
---

# In short

What happens when a verifier asks for more attributes than its entry in the trust list allows? One rulebook says "the request is
rejected"; the wallet does not reject it, it warns the person clearly and leaves the decision to them. This draft proposes to
write the rule to match today's behaviour, and lists one by one the cases in which a refusal still applies.

# Context

**The gap between the rule and the code.** [[FW-RB-0002]] (Education Rulebook) §4.5 says: "for a verifier asking for `grade`,
`thesis_title` or `birth_date` the wallet shows an over-asking warning; if these attributes are not in scope the request is
rejected." The code behaves as follows in three places:

| Place | Behaviour today |
|---|---|
| Wallet core (`packages/wallet-core/src/oid4vp.ts`, `checkRp`) | Returns the out-of-scope attributes in the `overAsk` list; this list is not among the blocking conditions. If the entry is active and the registration certificate check has passed, the approval is produced and a presentation can be made. |
| Wallet application (consent screen) | Shows the out-of-scope attributes in a separate warning block and treats the request as "risky": the primary button is "Don't share", "Share" is secondary and becomes active after a delay. The decision is the person's. |
| Hosted verifier (`apps/verify`, `createPresentation` → `policyScopeViolations`) | If the policy exceeds the scope of the active entry of the verifier that opens the presentation, the request is not created at all: `400 policy_exceeds_scope` (`SPEC-API-0001/AP6`). The same result is returned when there is no entry or the entry is not active. |

So the "rejected" provision is not applied in the wallet; in the hosted verifier the request stops before it reaches the wallet. A
verifier that runs its own software can send a request that exceeds its scope; what stops it is not the wallet but the person's
decision and the verifier's obligation (RB-RP-01: it does not ask for attributes beyond its scope).

**Where the same provision appears.** The rulebooks, specifications, guides and decisions were searched. The provision "if the
scope is exceeded the wallet rejects" appears in two documents:

| # | Document and place | Text |
|---|---|---|
| 1 | [[FW-RB-0002]] §4.5, third item (Turkish, English, Azerbaijani) | "… if these attributes are not in scope the request is rejected." |
| 2 | [[GUIDE-0002]] "How it works", step 1 (Turkish, English, Azerbaijani) | "If your request goes beyond that scope, the wallet refuses it." |

The other documents describe the same case as a warning and agree with the code: [[SPEC-PROTO-0002]] §6.1 ("the user can still
approve") and §6.2, [[SPEC-WALLET-0001]] §5.2 and WL8, [[FW-RB-0001]] RB-WP-04 and RB-H-02, [[ADR-0026]] K5 (over-asking, a warning
on the consent screen), [[FW-RB-0003]] §4.5 ("the wallet warns about an out-of-scope request"), [[GUIDE-0008]] and the guide to
building a wallet. [[SPEC-API-0001]] §4.4 and AP6 describe the hosted verifier's refusal; that provision is correct and stays as it
is in K2.

The search also found four more sentences that fall under K3; they describe not a scope overrun but an unregistered verifier,
and they do not fully match today's behaviour (the design before [[ADR-0056]] K10 and [[ADR-0100]]):

| # | Document and place | Text | Behaviour today |
|---|---|---|---|
| 3 | [[SPEC-WALLET-0001]] §5.2 table, "Unregistered verifier" row | "A separate screen that interrupts the flow … → Continue / Cancel" | A request without a registration certificate is refused without asking the person; "Continue" is offered only when there is a valid registration certificate |
| 4 | [[GUIDE-0008]] "When to read it", first item | "Every field an unregistered verifier asks for is shown to the person with a separate … warning" | Same |
| 5 | [[GUIDE-0012]] wallet table, "outside the registered scope" row | Cause: "The verifier is not registered, or asks for fields outside its scope" | Same |
| 6 | [[FW-RISK-0001]] TR51, measures column | "no presentation to a suspended or unregistered verifier" | No presentation to a suspended verifier; for a verifier that has no entry in the trust list but carries a valid registration certificate the person decides after a red warning |

**General principle.** The European Union's digital identity wallet framework follows the same path: the verifier declares at
registration which attributes it will ask for; if the wallet sees in a request an attribute that is not in the registration, it
informs the user. Informing the user is required; the step after that is left to the wallet provider, and leaving the decision to
the user is one of the permitted paths. Registration is a transparency tool, not a prior authorisation.

**Direction of project management (2026-12-26).** The rule follows the code: the wallet warns; whether to share is the person's
decision.

# Proposed decision

**K1 — For a request with out-of-scope attributes the wallet warns; the decision is the person's.** If a registered and active
verifier asks for more attributes than its entry in the trust list or its registration certificate allows, the wallet does not
reject the request. The consent screen shows the out-of-scope attributes in a separate visual block, one by one and clearly (WL8,
RB-WP-04). The default choice is not to share: the primary button is "Don't share", the share button is secondary and becomes
active after a delay. The final decision is the person's. A scope overrun does not change the presentation result or the response
the verifier sees; if the person approves, the wallet sends only the approved attributes.

**K2 — The hosted verifier does not create a request that exceeds the scope; this rule stays as it is.** If the policy exceeds the
scope of the active entry of the verifier that opens the presentation, `POST /presentations` returns `400 policy_exceeds_scope`
and no request object is produced (`SPEC-API-0001/AP6`, [[ADR-0017]] K2). The verifier's obligation not to ask for attributes
beyond its scope also stays as it is (RB-RP-01); K1 does not relax this obligation, it only writes down how the wallet behaves when
it is breached. A complaint and after-the-fact supervision remain open against a verifier that sends a request beyond its scope
([[FW-TF-0001]]).

**K3 — When the verifier's identity or registration cannot be verified: refusal and warning are separated.** K1 covers only the
scope overrun of a verifier whose identity is verified and whose entry is active. For the other cases today's behaviour is given
below (the approval gate of the wallet core; remote presentation and the browser path); this decision does not change it, it only
lists it in one place:

| Case | Behaviour | Basis |
|---|---|---|
| The request uses the identifier of a registered verifier but is not signed with the access certificate in the entry (impersonation) | **Refusal**; the person is not asked, the registered name is not shown | [[ADR-0056]] K8 |
| The verifier has an entry in the trust list but it is not active (suspended, revoked, retired) | **Refusal**; the person is not asked | [[ADR-0056]] K8, [[ADR-0103]] |
| In an intermediated request the intermediary or the actual verifier is not registered, the relation is not written in both entries, or one of the two is not active | **Refusal**; the actual verifier's name is not shown | [[ADR-0017]] K7, [[ADR-0104]] |
| The request carries no registration certificate; the certificate is invalid, revoked, cannot be bound to the access certificate that signed the request, or does not belong to this request | **Refusal**; the person is not asked | [[ADR-0056]] K10, [[ADR-0100]] UR1, [[ADR-0068]] K5 |
| The verifier has no entry in the trust list, but the request carries a valid registration certificate bound to the signer | **Warning** (red); the default choice is not to share, the decision is the person's | [[ADR-0100]] UR3 |
| The revocation status of the registration certificate could not be checked (the list could not be fetched or verified) | **Warning**; the default choice is not to share, the decision is the person's | [[ADR-0068]] K5 |
| A verifier whose identity is verified and whose entry is active asks for out-of-scope attributes | **Warning** (K1) | this decision |

In the refusal cases no approval is produced; without an approval no presentation can be made ([[ADR-0056]] K8). For the reader's
entry in proximity [[ADR-0103]] applies; wallet-to-wallet proximity does not pass through this gate.

**K4 — Affected texts.** If accepted, the following texts change (in three languages; the English rulebook is on the ARF site):

| # | Place | Old | New |
|---|---|---|---|
| 1 | [[FW-RB-0002]] §4.5, third item | "for a verifier asking for … the wallet shows an **over-asking warning**; if these attributes are not in scope the request is rejected." | "if the entry of the verifier asking for … does not contain these attributes, the wallet shows an **over-asking warning**; the default choice is not to share, the final decision is the person's (RB-WP-04). The hosted verifier does not create a request that exceeds its scope (AP6)." |
| 2 | [[GUIDE-0002]] step 1 | "If your request goes beyond that scope, the wallet refuses it." | "If your request goes beyond that scope, the wallet warns the person clearly and the default choice is not to share; the hosted verifier does not create such a request at all (`policy_exceeds_scope`)." |
| 3 | [[FW-RB-0001]] RB-WP-04 | "The consent screen shows the requested attributes **one by one**; for requests beyond the verifier's scope or excessive requests, a separate visual block and a delayed button are **MUST**." | The same sentence + "A scope overrun does not reject the request; the default choice is not to share, the final decision is the person's ([[ADR-0109]])." |
| 4 | [[SPEC-WALLET-0001]] §5.2 table, second row, and WL8 | "… The approve button becomes active **after a 3-second delay**." | The same + "The primary button is 'Don't share'; the request is not rejected, the decision is the person's." |
| 5 | [[SPEC-WALLET-0001]] §5.2 table, "Unregistered verifier" row | "A separate screen that interrupts the flow … → Continue / Cancel" | The refusal and warning rows of the K3 table (no registration certificate: refusal; no entry in the list but a valid registration certificate: red warning) |
| 6 | [[SPEC-PROTO-0002]] §6.1 table, second row | "… the user can still approve" | The same + "the default choice is not to share" |
| 7 | [[GUIDE-0008]] "When to read it", first item | "Every field an unregistered verifier asks for is shown to the person with a separate 'outside the registered scope' warning …" | "A request without a registration certificate is refused without asking the person. Every field asked for by a verifier that has no entry in the trust list but carries a valid registration certificate is shown with a separate warning …" |
| 8 | [[GUIDE-0012]] "outside the registered scope" row, cause column | "The verifier is not registered, or asks for fields outside its scope" | "The verifier asks for fields outside its scope, or has no entry in the trust list (with a valid registration certificate)" |
| 9 | [[FW-RISK-0001]] TR51, measures column | "… no presentation to a suspended or unregistered verifier." | "… no presentation to a suspended verifier or for a request without a registration certificate; a red warning for a verifier that has no entry in the list but carries a valid registration certificate." |

Rows 1 and 2 are the subject of this decision. Rows 3, 4 and 6 write the default choice into the rule. Rows 5, 7, 8 and 9 do not
concern a scope overrun; they are corrected to match today's behaviour as listed in K3.

# Rationale / alternatives

| Option | Outcome | Why |
|---|---|---|
| Reject every out-of-scope request (keep the rule and change the code) | not proposed | The wallet is the person's agent, not their gatekeeper ([[SPEC-PROTO-0002]] §6.2). There can be a lag between the trust list and the verifier's current need (a request that arrives before a scope extension is published); a refusal keeps the person from a sharing they would make by their own choice. Allowing an unregistered verifier with a valid registration certificate through with a warning (UR3) while rejecting the extra attributes of a registered verifier would be inconsistent. The European Union framework requires the warning; it does not require a refusal. |
| Reject only for sensitive attributes (for example the national identity number, health data), warn for the rest | not proposed | "Sensitive attribute" needs a closed list per type; who keeps the list and how it is updated for each new type opens a new governance task. An issuer that wants its type shown only to certain verifiers can already write that with the embedded disclosure policy ([[ADR-0046]]); the outcome there is also a warning (EP3). It can be taken up again later in a separate decision. |
| Do nothing (the rule says "rejected", the code warns) | not proposed | The rule and the behaviour contradict each other; the verifier guide sets a wrong expectation; a conformance check cannot know what to test. |
| **Make the rule follow the code: a warning, the default choice not to share, the decision the person's; the hosted verifier's refusal stays as it is** | **proposal** | Writes down today's behaviour; keeps the person's decision; the same pattern as the embedded disclosure policy ([[ADR-0046]] EP3); the verifier's obligation (RB-RP-01) and the hosted verifier's check (AP6) are not relaxed. |

# Proposed rules (moved to the binding table if accepted)

The codes are a proposal.

| Code | Rule |
|---|---|
| OA1 | A request for attributes outside the registered scope by a verifier whose identity is verified and whose entry is active is not a reason for refusal in the wallet; the wallet shows the out-of-scope attributes with a separate warning. |
| OA2 | For a request with out-of-scope attributes the default choice is not to share; the final decision is the person's. |
| OA3 | The hosted verifier does not create a request that exceeds the scope of the active entry of the verifier that opens the presentation. |
| OA4 | Impersonation, an entry that is not active, an unverified intermediary relation and the absence of a valid registration certificate are reasons for refusal; in these cases the person is not asked. |

# Order of implementation (if accepted)

1. [[FW-RB-0002]] §4.5 and [[GUIDE-0002]] step 1 are written with the new wording (K4 rows 1 and 2); the dated draft notes added
   today are removed.
2. [[FW-RB-0001]] RB-WP-04, [[SPEC-WALLET-0001]] §5.2 and WL8, and [[SPEC-PROTO-0002]] §6.1 take the default choice (K4 rows 3, 4,
   6).
3. The "Unregistered verifier" row of [[SPEC-WALLET-0001]] §5.2, [[GUIDE-0008]], [[GUIDE-0012]] and TR51 of [[FW-RISK-0001]] are
   corrected to match K3 (K4 rows 5, 7, 8, 9).
4. English and Azerbaijani translations; the English pages of the ARF site.
5. The rule index is regenerated; the decision log and the changelog are updated.
6. Code: no change in behaviour is needed in the wallet core or the hosted verifier. An item "on a scope overrun the default
   choice is not to share" is added to the wallet checklist and to the conformance tests.

# Status

**Proposed — 2026-12-26.** Awaiting acceptance by project management. Until it is accepted the rule texts do not change;
[[FW-RB-0002]] §4.5 and step 1 of [[GUIDE-0002]] carry a dated note pointing to this draft.
