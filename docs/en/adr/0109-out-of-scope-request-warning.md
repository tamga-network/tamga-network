---
document_id: ADR-0109
title: "For a request outside the registered scope the wallet warns; the decision is the person's"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-26
last_updated: 2026-12-26
summary: >
  Education Rulebook §4.5 said "if the verifier asks for attributes outside its registered scope the request is rejected"; the
  wallet core does not reject such a request, it warns the person and leaves the decision to them. Decision: the rule follows the
  wallet's behaviour. (K1) For a request with out-of-scope attributes the wallet warns the person clearly, the default choice is
  not to share, and the final decision is the person's; the verifier's verification pipeline still rejects a presentation that
  carries an attribute beyond the registered scope (E3), and the wallet's warning says so; (K2) the verifier endpoints operated by
  Tamga do not create a request that exceeds the scope, and this rule stays as it is; (K3) when the verifier's identity or
  registration cannot be verified, the cases that are a refusal and the cases that are a warning are listed in one place; (K4) the
  affected texts are listed in their old and new form. Rules OA1–OA4.
domain: Wallet
related: ["[[ADR-0026]]", "[[ADR-0046]]", "[[ADR-0056]]", "[[ADR-0068]]", "[[ADR-0100]]", "[[ADR-0103]]", "[[ADR-0104]]", "[[ADR-0017]]", "[[FW-RB-0001]]", "[[FW-RB-0002]]", "[[FW-RB-0003]]", "[[FW-TF-0001]]", "[[FW-RISK-0001]]", "[[FW-REF-0001]]", "[[SPEC-WALLET-0001]]", "[[SPEC-PROTO-0002]]", "[[SPEC-API-0001]]", "[[GUIDE-0002]]", "[[GUIDE-0005]]", "[[GUIDE-0008]]", "[[GUIDE-0010]]", "[[GUIDE-0012]]"]
translation_of: ADR-0109
source_version: 1.0.0
---

# In short

What happens when a verifier asks for more attributes than its entry in the trust list allows? One rulebook said "the request is
rejected"; the wallet does not reject it, it warns the person clearly and leaves the decision to them. This decision writes the
rule to match the wallet's behaviour: the wallet warns, the default choice is not to share, the decision is the person's. The rule
on the verifier's side does not change: the verification pipeline rejects a presentation that carries an attribute beyond the
registered scope, and the wallet's warning tells the person so. The cases in which the wallet still refuses are listed one by one.

# Context

**The gap between the rule and the code.** [[FW-RB-0002]] (Education Rulebook) §4.5 said: "for a verifier asking for `grade`,
`thesis_title` or `birth_date` the wallet shows an over-asking warning; if these attributes are not in scope the request is
rejected." The code behaves as follows in four places:

| Place | Behaviour today |
|---|---|
| Wallet core (`packages/wallet-core/src/oid4vp.ts`, `checkRp`) | Returns the out-of-scope attributes in the `overAsk` list; this list is not among the blocking conditions. `overAsk` is computed only from the scope of the entry in the trust list. The attributes the registration certificate allows come separately (the `allowedClaims` field of the `checkRegistrationCerts` result); combining the two lists is the wallet application's job. If the entry is active and the registration certificate check has passed, the approval is produced and a presentation can be made. |
| Wallet application (consent screen) | Combines the two sources (the more restrictive one applies: an attribute missing from the certificate is out of scope too). Shows the out-of-scope attributes in a separate warning block and treats the request as "risky": the primary button is "Don't share", "Share" is secondary and becomes active after a delay. The decision is the person's. |
| Hosted verifier (`apps/verify`, `createPresentation` → `policyScopeViolations`) | If the policy exceeds the scope of the active entry of the verifier that opens the presentation, the request is not created at all: `400 policy_exceeds_scope` (`SPEC-API-0001/AP6`). The same result is returned when there is no entry or the entry is not active. The identity presentation request of the issuing service makes the same check. |
| Canonical verification pipeline (`packages/verifier`, step E3) | If one of the attributes disclosed in the presentation is not in the scope of the verifier's entry in the trust list, the result is REJECTED (`failed_step: E3`, "scope exceeded"). The result is also REJECTED when the entry is not given, the verifier is not registered or its entry is not active. The caller can skip E3 only with an explicit value; the skipped step is visible in the result ([[ADR-0056]] K4). E3 does not look at the registration certificate, only at the trust list entry. |

So the "request is rejected" provision is not applied in the wallet; at the verifier endpoints operated by Tamga the request stops
before it reaches the wallet; a verifier that runs its own software can send a request that exceeds its scope. The wallet does not
stop it. If the person shares despite the warning, the canonical verification pipeline rejects the presentation at E3; the
verifier's obligation also remains (RB-RP-01: it does not ask for attributes beyond its scope).

**Where the same provision appeared.** The rulebooks, specifications, guides, decisions and the architecture summary were searched.
The provision "if the scope is exceeded the wallet rejects" appeared in three documents:

| # | Document and place | Text |
|---|---|---|
| 1 | [[FW-RB-0002]] §4.5, third item (Turkish, English, Azerbaijani) | "… if these attributes are not in scope the request is rejected." |
| 2 | [[GUIDE-0002]] "How it works", step 1 (Turkish, English, Azerbaijani) | "If your request goes beyond that scope, the wallet refuses it." |
| 3 | Architecture summary for independent review (`docs/audit/architecture.md`, English), "Relying parties" paragraph | "the wallet accepts a request only if … whose registration certificate covers every requested claim; over-asking makes the request invalid." |

The other documents describe the same case as a warning: [[SPEC-PROTO-0002]] §6.1 ("the user can still approve") and §6.2,
[[SPEC-WALLET-0001]] §5.2 and WL8, [[FW-RB-0001]] RB-WP-04 and RB-H-02, [[ADR-0026]] K5 (over-asking, a warning on the consent
screen), [[FW-RB-0003]] §4.5 ("the wallet warns about an out-of-scope request") and [[GUIDE-0008]]. [[SPEC-API-0001]] §4.4 and AP6
describe the hosted verifier's refusal, and E3 the refusal of the verification pipeline; both provisions are correct and stay as
they are (K1, K2).

The guide to building a wallet ([[GUIDE-0005]]) describes a scope overrun as a warning, but it disagreed with the code in three
places: the code example in §7 did not pass the result of the registration certificate check (`checkRegistrationCerts`) to
`checkRp`, nor the approval from `checkRp` (`approval`) to `respond` (written that way, no approval is produced and no presentation
can be made); §8 said "if it is not registered, or its entry is not active, this is stated clearly", whereas an entry that is not active is
a reason for refusal and the consent screen is not opened.

The search also found six more places that fall under K3; they describe not a scope overrun but an unregistered verifier, and
they did not fully match today's behaviour (the design before [[ADR-0056]] K10 and [[ADR-0100]]):

| # | Document and place | Text | Behaviour today |
|---|---|---|---|
| 4 | [[SPEC-WALLET-0001]] §5.2 table, "Unregistered verifier" row | "A separate screen that interrupts the flow … → Continue / Cancel" | A request without a registration certificate is refused without asking the person; "Continue" is offered only when there is a valid registration certificate |
| 5 | [[GUIDE-0008]] "When to read it", first item | "Every field an unregistered verifier asks for is shown to the person with a separate … warning" | Same |
| 6 | [[GUIDE-0012]] wallet table, "outside the registered scope" row | Cause: "The verifier is not registered, or asks for fields outside its scope" | Same |
| 7 | [[FW-RISK-0001]] TR51, measures column | "no presentation to a suspended or unregistered verifier" | No presentation to a suspended verifier; for a verifier that has no entry in the trust list but carries a valid registration certificate (remote presentation) the person decides after a red warning |
| 8 | [[SPEC-PROTO-0002]] §2.3 diagram | "Not found → 'unregistered verifier' warning" | A red warning if the registration certificate is valid; otherwise a refusal |
| 9 | [[SPEC-PROTO-0002]] §6.1 table | Three cases; the case "no entry in the list, a valid registration certificate" is not written | Red warning ([[ADR-0100]] UR3) |

**The European Union framework.** In the European Union's digital identity wallet framework the verifier declares at registration
which attributes it will ask for; requirement RPRC_21 of the ARF asks the wallet to compare the requested attributes with the list
in the registration certificate. This decision writes down what the wallet does with the result of that comparison.

**Direction of project management (2026-12-26).** The rule follows the wallet's behaviour: the wallet warns; whether to share is
the person's decision. The rule on the verifier's side does not change.

# Decision

**K1 — For a request with out-of-scope attributes the wallet warns; the decision is the person's.** If a verifier whose identity
is verified and whose entry is active asks for more attributes than its entry in the trust list or its registration certificate
allows, the wallet does not reject the request. The consent screen shows the out-of-scope attributes in a separate visual block,
one by one and clearly (WL8, RB-WP-04). The default choice is not to share: the primary button is "Don't share", the share button
is secondary and becomes active after a delay. The final decision is the person's. If the person approves, the wallet sends only
the approved attributes.

A request for a credential type that is not in the registration at all falls under the same rule; all of its attributes count as
out of scope. This holds for each of the two sources separately: if the entry in the trust list has no use for that type, every
requested attribute is out of scope; if the registration certificate does not cover that type, the list of attributes the
certificate allows is empty and every requested attribute is out of scope. Neither is a reason for refusal. (Obtaining a credential
is different: if the issuer's registration certificate does not cover the requested type, the wallet does not request the
credential; that rule is not the subject of this decision.)

The wallet's warning does not change the rule on the verifier's side. The canonical verification pipeline rejects, at step E3, a
presentation that carries a disclosed attribute beyond the scope of the verifier's entry in the trust list ([[SPEC-API-0001]] E3);
even if the person shares despite the warning, the verification result is REJECTED. For this reason the wallet's warning also
tells the person: "These attributes are not in the verifier's registration; the verification result may be rejected." It says "may
be", because E3 looks only at the trust list entry (an attribute that exceeds only the registration certificate and stays within
the scope of the list entry passes E3) and the wallet cannot know which checks a verifier running its own software makes.

**K2 — The verifier endpoints operated by Tamga do not create a request that exceeds the scope; this rule stays as it is.** In the
hosted verifier, if the policy exceeds the scope of the active entry of the verifier that opens the presentation, `POST
/presentations` returns `400 policy_exceeds_scope` and no request object is produced (`SPEC-API-0001/AP6`, [[ADR-0017]] K2). The
identity presentation request of the issuing service passes the same check. The verifier's obligation not to ask for attributes
beyond its scope also stays as it is (RB-RP-01); K1 does not relax this obligation, it only writes down how the wallet behaves when
it is breached. A complaint and after-the-fact supervision remain open against a verifier that sends a request beyond its scope
([[FW-TF-0001]]).

**K3 — When the verifier's identity or registration cannot be verified: refusal and warning are separated.** K1 covers only the
scope overrun of a verifier whose identity is verified and whose entry is active. For the other cases today's behaviour is given
below; this decision does not change it, it only lists it in one place. The first seven rows are the approval gate of the wallet
core (remote presentation and the browser path); the last row is the verifier's side.

| Case | Behaviour | Basis |
|---|---|---|
| The request uses the identifier of a registered verifier but is not signed with the access certificate in the entry (impersonation) | **Refusal**; the person is not asked, the registered name is not shown | [[ADR-0056]] K8 |
| The verifier has an entry in the trust list but it is not active (suspended, revoked, retired) | **Refusal**; the person is not asked | [[ADR-0056]] K8 |
| In an intermediated request the intermediary or the actual verifier is not registered, the relation is not written in both entries, or one of the two is not active | **Refusal**; the actual verifier's name is not shown | [[ADR-0017]] K7, [[ADR-0104]] |
| The request carries no registration certificate; the certificate is invalid, revoked, cannot be bound to the access certificate that signed the request, or does not belong to this request | **Refusal**; the person is not asked | [[ADR-0056]] K10, [[ADR-0100]] UR1, [[ADR-0068]] K5 |
| The verifier has no entry in the trust list, but the request carries a valid registration certificate bound to the signer (remote presentation) | **Warning** (red); the default choice is not to share, the decision is the person's | [[ADR-0100]] UR3 |
| The revocation status of the registration certificate could not be checked (the list could not be fetched or verified) | **Warning**; the default choice is not to share, the decision is the person's | [[ADR-0068]] K5 |
| A verifier whose identity is verified and whose entry is active asks for out-of-scope attributes | **Warning** (K1) | this decision |
| Verifier's side — canonical verification pipeline, E3: the presentation carries a disclosed attribute beyond the scope of the entry in the trust list; or the verifier's entry is not given, does not exist or is not active | **Rejection** (the verification result; not the wallet's behaviour). The result does not change if the wallet shared after a warning. E3 is skipped only with an explicit value | [[SPEC-API-0001]] E3, [[ADR-0056]] K4 |

In the wallet's refusal cases no approval is produced; without an approval no presentation can be made ([[ADR-0056]] K8). Because
the verifier in the fifth row has no entry in the list, the canonical verification pipeline rejects the presentation at E3
("relying party not registered") even if the person shares after the warning; this records today's behaviour, it is not a new
rule.

Proximity is outside this gate. In proximity with a reader [[ADR-0103]] applies: if the reader's verifier entry is not found in the
signed list or is not active, the wallet sends no data; the warning path of the fifth row does not exist in proximity.
Wallet-to-wallet proximity does not pass through this gate and does not look for a registration certificate ([[ADR-0056]] MR5,
[[ADR-0100]] UR1).

**K4 — Affected texts.** The following texts change (in three languages; the English rulebook is on the ARF site):

| # | Place | Old | New |
|---|---|---|---|
| 1 | [[FW-RB-0002]] §4.5, third item | "for a verifier asking for … the wallet shows an **over-asking warning**; if these attributes are not in scope the request is rejected." | "if the entry of the verifier asking for … does not contain these attributes, the wallet does not reject the request, it shows an **over-asking warning**; the default choice is not to share, the final decision is the person's (RB-WP-04, [[ADR-0109]]). The verifier's verification pipeline rejects a presentation that carries an out-of-scope attribute at step E3 ([[SPEC-API-0001]]); the hosted verifier does not create a request that exceeds its scope (AP6)." |
| 2 | [[GUIDE-0002]] step 1 | "If your request goes beyond that scope, the wallet refuses it." | "If your request goes beyond that scope, the wallet warns the person clearly and the default choice is not to share; even if the person shares, verification is rejected at step E3 ([[ADR-0109]]). Keep your request within the scope of your registration." |
| 3 | [[FW-RB-0001]] RB-WP-04 | "The consent screen shows the requested attributes **one by one**; for requests beyond the verifier's scope or excessive requests, a separate visual block and a delayed button are **MUST**." | The same sentence + "A scope overrun does not reject the request; the default choice is not to share, the final decision is the person's ([[ADR-0109]])." |
| 4 | [[SPEC-WALLET-0001]] §5.2 table, second row | "… The approve button becomes active **after a 3-second delay**." | The same + "The primary button is 'Don't share'; the request is not rejected, the decision is the person's." |
| 5 | [[SPEC-WALLET-0001]] §5.2 table, "Unregistered verifier" row | "A separate screen that interrupts the flow … → Continue / Cancel" | Two rows: "No registration certificate, or an invalid one → refusal without asking the person" and "No entry in the list, a valid registration certificate (remote) → red warning, default 'Don't share'; in proximity a refusal ([[ADR-0103]])" |
| 6 | [[SPEC-PROTO-0002]] §6.1 table, second row | "… the user can still approve" | The same + "the default choice is not to share" |
| 7 | [[GUIDE-0008]] "When to read it", first item | "Every field an unregistered verifier asks for is shown to the person with a separate 'outside the registered scope' warning …" | "In a remote presentation a request without a registration certificate is refused without asking the person. The request of a verifier that has no entry in the trust list but carries a valid registration certificate is shown with a red warning, every field marked 'outside the registered scope'; in proximity a reader whose entry is not found is refused ([[ADR-0103]]) …" |
| 8 | [[GUIDE-0012]] "outside the registered scope" row, cause column | "The verifier is not registered, or asks for fields outside its scope" | "The verifier asks for fields outside its scope, or in a remote presentation has no entry in the trust list (with a valid registration certificate); in proximity a reader whose entry is not found is refused ([[ADR-0103]])" |
| 9 | [[FW-RISK-0001]] TR51, measures column | "… no presentation to a suspended or unregistered verifier." | "… no presentation to a suspended verifier or, in a remote presentation, for a request without a registration certificate; a red warning for a verifier that has no entry in the list but carries a valid registration certificate; in proximity a reader whose entry is not found is refused ([[ADR-0103]])." |
| 10 | Architecture summary (`docs/audit/architecture.md`), "Relying parties" | "… whose registration certificate covers every requested claim (ADR-0026); over-asking makes the request invalid." | "… the request carries a valid registration certificate; attributes outside the registered scope are shown with a warning, the default choice is not to share and the person decides; the verification pipeline still rejects a presentation that discloses out-of-scope attributes at step E3 (ADR-0109)." |
| 11 | [[SPEC-API-0001]] §3 step table, E3 row | (the text stays as it is) | The same + "E3 rejects even if the wallet shared the out-of-scope attribute after a warning ([[ADR-0109]] K1)." |
| 12 | [[SPEC-PROTO-0002]] §6.1 table | Three cases | A fourth case: "No entry in the list, a valid registration certificate → red warning ([[ADR-0100]] UR3)" |
| 13 | [[SPEC-PROTO-0002]] §2.3 diagram | "Not found → 'unregistered verifier' warning" | "Not found → red warning if the registration certificate is valid; otherwise REJECT" |
| 14 | [[GUIDE-0005]] §7 code example | `checkRp(rpRecord, request, match, Date.now(), onBehalf)`; `respond({ request, keys, … })` | The registration certificate check (`checkRegistrationCerts`) is added and its result passed to `checkRp`; `rp.approval` is passed to `respond`; without an approval the request is refused |
| 15 | [[GUIDE-0005]] §8, item 1 | "if it is not registered, or its entry is not active, this is stated clearly" | "if its entry is not active the request is refused and the consent screen is not opened; if it has no entry in the list (with a valid registration certificate), a red warning" |
| 16 | [[GUIDE-0005]] §8, item 4, and the WL8 row of §12 | "… is shown in a separate visual block with a warning, and the confirm button becomes active after a delay (WL8)." | The same + "the default choice is not to share" |
| 17 | [[GUIDE-0010]] "Presenting and the consent screen", third item | "Out-of-scope fields are shown in a separate visual block with a delayed button (WL8)." | The same + "the default choice is 'Don't share'" |
| 18 | [[FW-REF-0001]] rule mapping table, RB-WP-04 row | "[[SPEC-WALLET-0001]]/WL8, [[SPEC-PROTO-0002]]" | The same + "[[ADR-0109]]" |
| 19 | [[SPEC-WALLET-0001]] WL8 (the sentence under §5.2 and the rule table) | "The over-request warning requires a separate visual block + a delayed button." | The same + "The default choice is not to share." |

Rows 1, 2 and 10 are the subject of this decision. Rows 3, 4, 6, 16, 17, 18 and 19 write the default choice into the rule. Row 11
notes that the rule on the verifier's side remains. Rows 5, 7, 8, 9, 12, 13, 14 and 15 do not concern a scope overrun; they are
corrected to match today's behaviour as listed in K3.

# Rationale / alternatives

| Option | Outcome | Why |
|---|---|---|
| Reject every out-of-scope request in the wallet (keep the rule and change the code) | rejected | The wallet is the person's agent, not their gatekeeper ([[SPEC-PROTO-0002]] §6.2). The outcome of a scope overrun is already decided on the verifier's side: the canonical verification pipeline rejects, at E3, a presentation that carries an attribute beyond the registered scope; the wallet's task is to tell the person this clearly and to make not sharing the default choice, not to decide in their place. The wallet looks at two sources (the trust list entry and the registration certificate); the two may not be updated at the same moment, and a refusal by the wallet would in the meantime also cut off a valid request. Allowing an unregistered verifier with a valid registration certificate through with a warning (UR3) while rejecting the extra attributes of a registered verifier in the wallet would be inconsistent. |
| Reject only for sensitive attributes (for example the national identity number, health data), warn for the rest | rejected | "Sensitive attribute" needs a closed list per type; who keeps the list and how it is updated for each new type opens a new governance task. An issuer that wants its type shown only to certain verifiers can already write that with the embedded disclosure policy ([[ADR-0046]]); the outcome there is also a warning (EP3). It can be taken up again later in a separate decision. |
| Remove the rejection on the verifier's side too (E3 accepts a scope overrun) | rejected | The verification pipeline does not accept a presentation that carries an attribute beyond the registered scope and returns no values to the caller; this is the verification-side counterpart of the verifier's obligation not to ask for attributes beyond its scope (RB-RP-01, AP6). The warning in the wallet protects the person's decision, it does not lift the verifier's obligation. |
| Do nothing (the rule says "rejected", the wallet warns) | rejected | The rule and the behaviour contradict each other; the verifier guide sets a wrong expectation; a conformance check cannot know what to test. |
| **Make the rule follow the wallet's behaviour: a warning, the default choice not to share, the decision the person's; the rejection on the verifier's side (E3) and the check at the endpoints operated by Tamga (AP6) stay as they are** | **accepted** | Writes down today's behaviour; keeps the person's decision; the same pattern as the embedded disclosure policy ([[ADR-0046]] EP3); the verifier's obligation (RB-RP-01) is not relaxed. |

# Invariants

| Code | Rule |
|---|---|
| OA1 | A request for attributes outside the registered scope by a verifier whose identity is verified and whose entry is active is not a reason for refusal in the wallet; the wallet shows the out-of-scope attributes with a separate warning. |
| OA2 | For a request with out-of-scope attributes the default choice is not to share; the final decision is the person's. |
| OA3 | The verifier endpoints operated by Tamga (the hosted verifier and the identity presentation request of the issuing service) do not create a request that exceeds the registered scope. |
| OA4 | In a remote presentation and on the browser path, impersonation, an entry that is not active, an unverified intermediary relation and the absence of a valid registration certificate are reasons for refusal; the person is not asked. Wallet-to-wallet proximity is outside this rule; in proximity with a reader ADR-0103 applies. |

# Implementation order

1. [[FW-RB-0002]] §4.5, [[GUIDE-0002]] step 1 and the architecture summary are written with the new wording (K4 rows 1, 2, 10); the
   dated draft notes are removed.
2. [[FW-RB-0001]] RB-WP-04, [[SPEC-WALLET-0001]] §5.2 and WL8, [[SPEC-PROTO-0002]] §6.1, [[GUIDE-0005]], [[GUIDE-0010]] and
   [[FW-REF-0001]] take the default choice (K4 rows 3, 4, 6, 16, 17, 18, 19); a note on the E3 row of [[SPEC-API-0001]] (row 11).
3. The "Unregistered verifier" row of [[SPEC-WALLET-0001]] §5.2, [[SPEC-PROTO-0002]] §2.3 and §6.1, [[GUIDE-0008]], [[GUIDE-0012]],
   TR51 of [[FW-RISK-0001]] and §7–§8 of [[GUIDE-0005]] are corrected to match K3 (K4 rows 5, 7, 8, 9, 12, 13, 14, 15).
4. English and Azerbaijani translations; the English pages of the ARF site and the release archive.
5. The rule index is regenerated; the decision log and the changelog are updated.
6. Code: no change in behaviour is needed in the wallet core, the verification pipeline or the hosted verifier.
7. Wallet application: the text of the out-of-scope warning gains the information "the verification result may be rejected" (K1).
   An item "on a scope overrun the default choice is not to share" is added to the conformance tests (it was added to the wallet
   checklist with K4 row 17).

# Status

**Accepted — 2026-12-26.** DECISIONS: D-WALLET-5. Project management accepted the decision on the condition that the errors found
by an independent reading are corrected first; the corrections are in this text (the E3 rejection of the verification pipeline is
written into K1, the proximity exception is added to OA4 and K4, and the list of affected texts is completed).

**Source note — 2026-12-26.** After acceptance the EU text was checked against the primary source; the decision is unchanged. ARF
3.0.0 Annex 2, RPRC_21: the wallet compares the requested attributes with the list in the registration certificate and warns the
person when more is requested; the wallet provider decides, on its own risk analysis, whether the person may share everything, only
the registered attributes, or whether the request is rejected. Approval after the warning must be explicit (RPA_07b). The same rule
is in CIR 2026/1731 (WRP-OVERASKING-02 and -03). K1 is the first of these options. Where the registration certificate is absent the
ARF requires a warning and again leaves it to the wallet provider whether the person may continue (RPRC_17); in this network that
case is a rejection (OA4), which is the strict end of the range the EU allows.
