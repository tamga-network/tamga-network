---
document_id: ADR-0108
title: "Bringing the identity proofing texts into line with ADR-0098"
status: Proposed
review_status: Draft
version: 0.1.0
created: 2026-12-25
last_updated: 2026-12-25
summary: >
  DRAFT — not accepted. [[ADR-0098]] removed the identity credential on the real network and provider-based remote identity
  verification, but the identity proofing specification, the Identity Rulebook and [[ADR-0043]] still describe the old path in the
  present tense. Proposal: (K1) the sentence of [[ADR-0043]] K1 that makes identity verification the condition is withdrawn; a
  wallet is set up and used without an identity credential; (K2) the eight rules that have no provider connection to apply to
  today are suspended, not deleted, and their codes are not reused; prohibitions and data protection rules stay in force; (K3) in the
  specification and the rulebook these sections are rewritten as "design (sandbox only today)" and today's real network flow comes
  first; (K4) the rules that still apply to identity credentials issued earlier and not yet expired are listed in one place.
domain: Identity
related: ["[[ADR-0098]]", "[[ADR-0043]]", "[[ADR-0107]]", "[[ADR-0011]]", "[[ADR-0020]]", "[[ADR-0033]]", "[[ADR-0083]]", "[[ADR-0089]]", "[[SPEC-ID-0003]]", "[[FW-RB-0001]]", "[[FW-RB-0003]]", "[[FW-RB-0005]]"]
translation_of: ADR-0108
source_version: 0.1.0
---

# In short

On the real network no identity credential is issued today and the identity service is connected to no identity verification
provider ([[ADR-0098]]). Three documents nevertheless describe the old path as if it were running. This draft lists, one by one,
which sentence is withdrawn, which rule is suspended and which stays in force. Until it is accepted, no rule counts as changed.

# Context

[[ADR-0098]] (accepted 2026-11-25) decided five things: the code and configuration that talk to the provider are removed (K1); on
the real network no identity credential, pseudonym seed or driving licence data is issued, and identity credentials issued earlier
stay valid until they expire (K2); in the sandbox the only path is a sample person (K3); the chip path stays closed (K4); a wallet
is set up and used without an identity credential, and institution credentials are issued meanwhile only by paths that need no
identity (K5).

After the decision, dated notes were added to the documents concerned, but the body text stayed. A reader who skips the note and
reads the body reaches the wrong conclusion. The note of 2026-11-25 in [[SPEC-ID-0003]] also says "the general rules of §3 stay
valid for every issuer that uses a provider"; yet today neither the identity service nor any other issuer is connected to a
provider (`ADR-0098/IDR1`, IDP3). K2 replaces that sentence. The places that describe the old path in the present tense:

**[[SPEC-ID-0003]] (identity proofing specification) — 11 places**

| # | Place | What the text says today |
|---|---|---|
| 1 | Front matter summary | Lists "the protocol-level rules of the remote identity verification provider integration" as the subject of the specification |
| 2 | §1 table, T2 row | Shows "licensed remote identity verification" as path (a) and the provider as the place |
| 3 | §1 ETSI TS 119 461 note | Says "today's document photo path"; that path does not exist today |
| 4 | §2 flow diagram | Draws opening a session at the provider, the document and selfie page, the return and the notification as today's flow |
| 5 | §7 error table | The rows on provider outage, notification signature and a notification that does not arrive |
| 6 | §9 opening paragraph | "Remote identity verification is done in Tamga's identity service and the result is issued to the wallet as a credential" |
| 7 | §9 table | The "Level", "Data controller" (deleting the session at the provider and the retention target), "Webhook" and "Age" rows; the "Implementation" line; the `issuing_country` note |
| 8 | §9.1 erasure request | The "Effect" and "Response" rows describe deleting the session at the provider as a step taken today |
| 9 | §9.3 driving licence information | The opening sentence and the "Flow", "Read from the provider" and "Rejection" rows |
| 10 | Security and privacy notes | Items 2 and 3 (the provider sees the person's document and face; the expected given name, family name and birth date are given to the provider) |
| 11 | Open issues | Item 3 (a second provider adapter) and the second half of item 4 (the provider's limit for minors) |

**[[FW-RB-0003]] (Identity Rulebook) — 3 places**

| # | Place | What the text says today |
|---|---|---|
| 1 | §4.2 "Precondition" row | Gives the identity verification of §4.3 as the precondition of the identity credential |
| 2 | §4.3 table and "Rules" paragraph | The first row is the document, liveness and face path; the paragraph describes the provider's decision endpoint, notification and outage as rules applied today |
| 3 | §4.3 last paragraph | "The condition is identity verification with a valid identity document" |

**[[ADR-0043]] (no age limit) — 6 places**

| # | Place | What the text says today |
|---|---|---|
| 1 | Front matter summary | "The condition for using a wallet on the network is identity verification with a valid identity document" |
| 2 | "In short" | The same condition |
| 3 | Context, item 2 | "Using a wallet on the network requires identity verification …" |
| 4 | K1, last sentence | "The condition is identity verification with a valid identity document" |
| 5 | Rationale table, accepted row | "The condition is identity verification" |
| 6 | "Follow-up — provider limit" | Says the limit of a connected provider for minors will be confirmed |

The body of [[FW-RB-0001]] (Tamga Rulebook) has no separate description; it has only rule rows (RB-AP-23, RB-AP-ID-01…13,
RB-RP-ID-01). Their state is listed in K2.

The direction given by project management: identity is issued by the state or by a body the state authorises; until that path
opens, the documents must describe today correctly, and the rules of the old path must not be lost.

# Proposed decision

**K1 — The condition sentence of [[ADR-0043]] K1 is withdrawn.** The sentence "The condition is identity verification with a valid
identity document" and the sentences that repeat it ([[ADR-0043]] 1–5 in Context, the "Age" row of [[SPEC-ID-0003]] §9, the last
paragraph of [[FW-RB-0003]] §4.3) cease to apply. The rule that replaces them: a wallet is set up and used without an identity
credential ([[ADR-0098]] K5). The network sets no age limit; this rule stays as it is (the first sentence of [[ADR-0043]] K1, K3,
YS1, YS2). A wallet on the network may set its own minimum user age ([[ADR-0107]] K2, YS3, YS4). The "provider limit" follow-up of
[[ADR-0043]] is closed: no provider is connected (`ADR-0098/IDR1`); a decision that opens a provider or a real identity path writes
the condition for minors itself. The guardian-consent follow-up stays open.

**K2 — The rules that have no provider connection to apply to today are suspended.** "Suspended" means: the text and code of the rule stay in the
document and the code is not reused for another rule; the rule is not applied today, because there is no provider connection for
it to apply to. Suspension loosens no prohibition: connecting a provider or a real identity path again still needs a separate
decision (`ADR-0098/IDR1`, `IDR2`), and that decision either brings the suspended rules back into force or changes them. There is
one criterion: does the rule have anything to apply to today? The rules fall into three groups:

| Group | Codes | State |
|---|---|---|
| (a) The operation of a live provider connection (expected identity details, notification, decision endpoint, rejection and outage, configuration) | [[SPEC-ID-0003]] §3: IP3, IP6, IP7, IP8, IP9, IP10 · §8: IDP5, IDP8 | **Suspended** (8 rules) |
| (b) Prohibitions and data protection rules | [[SPEC-ID-0003]] §3: IP1, IP2, IP4, IP5, IP11 · §8: IDP1, IDP2, IDP3, IDP4, IDP6, IDP7, IDP9, IDP10, IDP11 · [[FW-RB-0001]]: RB-AP-23, RB-AP-ID-01, RB-AP-ID-02, RB-AP-ID-03, RB-RP-ID-01 | **In force**; not suspended |
| (c) Credential type rules | [[FW-RB-0001]]: RB-AP-ID-04…RB-AP-ID-13 | **In force**; because no new credential is issued on the real network (`ADR-0098/IDR2`) they apply only to credentials issued earlier and to the sandbox |

Three rules in group (b) depend on a provider and apply today as follows: IP2 and IDP6 (only an opaque reference goes to the
provider) at the sandbox's sample-person provider; IP5 (the retention period at the provider) to the data left at the removed
provider from earlier sessions, until the relationship ends. IP4 and RB-AP-23 apply to the result summaries of credentials issued
earlier.

Marks for the sandbox flow with a sample person: from group (a), the half of IP7 and IDP5 that says "the decision is confirmed
from the decision endpoint" and IP10 (the adapter interface) are applied in the sandbox with the sample-person provider; the
sandbox counterpart of the rest is marked one by one during the rewrite. Groups (b) and (c) apply in the sandbox as written (notice and explicit consent, not keeping
person attributes, the national identity number carried only in the identity credential, copies, revocation). In the sandbox no
real person's document or face is processed (`ADR-0098/IDR3`).

The rules for driving licence information (DL1…) and for the chip path (CV1…) are outside this decision; their state is written
in [[ADR-0098]] K2 and K4. [[SPEC-ID-0003]] §4, §5 and §6 carry no codes; §4 and §5 are already marked "historical" and stay so, and §6 stays because its
interface is used in the sandbox.

**K3 — The specification and the rulebook are rewritten.** The places listed in Context are rewritten in this order:

1. Today's real network flow comes first: as new credentials the identity service issues only contact credentials on the real
   network ([[FW-RB-0005]]); apart from that only the store review code path ([[ADR-0033]]) and the copy renewal of identity
   records issued earlier ([[ADR-0089]] K3) run. Institution credentials are issued by paths that need no identity (the offer with a PIN
   and the ticket, [[ADR-0098]] K5); the identity-bound offer and the query path started by the person ([[ADR-0020]] K3, K4) run
   only in the sandbox.
2. The sections that describe provider-based remote verification and the identity credential flow are placed under a "design
   (sandbox only today)" heading and written in the past or conditional.
3. Suspended rules are marked "suspended" in their tables (K2); their text is kept as it is.
4. Section numbers and codes are kept; references from other documents do not break.

This is a text correction: the behaviour of the identity service, the wallet and the verifier stays the same; no code change is
needed.

**K4 — Rules that still apply to identity credentials issued earlier.** For identity credentials issued on the real network before
[[ADR-0098]] and not yet expired, these rules are in force and are listed in one place in the rewritten text:

1. **Validity.** The credential is valid until the end of the identity record; the record is not renewed ([[ADR-0098]] K2). The
   technical renewal of the record's copies ([[ADR-0089]] K3) continues until the end of the record; identity verification is not
   repeated.
2. **Data controller.** The network is the data controller for this data ([[ADR-0011]] K4, [[FW-RB-0003]] §4.4).
3. **No images kept.** The document image, selfie, video and raw OCR data are not kept; person attributes are not kept after
   issuance (IP4, IDP4, IDP9, RB-AP-23, RB-AP-ID-03).
4. **Revocation on an erasure request.** The person's erasure request revokes all copies of the record and deletes the record
   and the log lines tied to it ([[SPEC-ID-0003]] §9.1). Deleting the session at the provider can no longer be requested through
   the service; in the response this appears as `provider: "partial"`. **Proposal (new):** deletion of the data left at the
   provider is requested by project management when the account and contract with the provider are ended ([[ADR-0098]] K1); no
   rule says this today.
5. **Time-based deletion.** An expired or revoked record is deleted after 30 days at the latest, event log lines after 365 days
   ([[SPEC-ID-0003]] §9, "Data controller" row).
6. **Revocation and dependent credentials.** When the wallet unit is revoked, the copies tied to the record are revoked within 24
   hours at the latest (RB-AP-ID-12); identity types have no suspension and revocation is permanent (RB-AP-ID-13); the dependent
   driving licence information is revoked or deleted together with the identity credential (RB-AP-ID-10).
7. **National identity number.** The national identity number is carried only in the identity credential and with selective
   disclosure; the receiving institution does not keep or log the matching keys (IDP10, RB-AP-ID-04, RB-RP-ID-01).
8. **Verification.** The identity service's entry in the trusted list stays in place; credentials that have not expired continue
   to verify ([[ADR-0098]] K2).

# Rationale / alternatives

| Option | Outcome | Why |
|---|---|---|
| Do nothing (the dated notes are enough) | rejected | The body contradicts the note; a reader may think remote identity verification is done on the real network. The condition sentence of [[ADR-0043]] plainly contradicts [[ADR-0098]] K5 |
| Delete the provider rules | rejected | The codes are cited in other documents; a deleted code could be reused and old references would point to the wrong rule. If a real identity path opens, the same rules (notification signature, confirmation from the decision endpoint, opaque reference) are needed again |
| Suspend all identity rules together | rejected | Prohibitions and data protection rules would be suspended too; they are needed today for credentials issued earlier and for the sandbox |
| **Suspend only the rules that have no provider connection to apply to today, and rewrite the text for today** | **proposed** | The documents describe today correctly; rules and codes are not lost; prohibitions are not loosened |

# Proposed rules (moved to the binding table if accepted)

| Code | Rule |
|---|---|
| IDT1 | A wallet is set up and used without an identity credential; the network sets no identity verification condition for using a wallet. |
| IDT2 | A suspended rule is not deleted and its code is not reused; only a decision that opens a provider or a real identity path brings it back into force or changes it. |
| IDT3 | Suspension does not cover prohibitions and data protection rules: identity verification is done only in the identity service, images and raw data are not kept, the national identity number is carried only in the identity credential. |
| IDT4 | An identity credential issued earlier is valid until the end of the identity record; the person's erasure request revokes all its copies and deletes the record. |

# Implementation order (after acceptance)

1. [[ADR-0043]]: a dated note for K1 and the places that repeat the condition (the decision text stays); a closing note on the
   "provider limit" follow-up; the reference in the status note dated 2026-12-25 is pointed to this decision.
2. [[SPEC-ID-0003]]: front matter summary, §1 (T2 row and ETSI note), §2, §3 and §8 (suspension marks), §7, §9 and its tables,
   §9.1, §9.3, security and privacy notes, open issues 3 and 4; the K4 list is added to §9.
3. [[FW-RB-0003]]: the "Precondition" row of §4.2, §4.3 (table, rules paragraph, age paragraph), §4.4 (the same wording as K4).
4. [[FW-RB-0001]]: the rule rows stay as they are; a "no provider connected today" note for RB-AP-ID-01 and RB-AP-23.
5. English and Azerbaijani translations; the English pages of the ARF site and the release archive.
6. The rule index is regenerated; the changelog and the decision register are updated.

# Open questions (project management)

1. K4 item 1: [[ADR-0098]] K2 says "not renewed"; in today's implementation the copies of a record are renewed until the end of
   the record and the record itself is not. Is this reading right, or should copy renewal stop too?
2. K4 item 4: how will deletion of the session data left at the provider be followed up (bulk deletion when the contract ends,
   or one by one on a person's request)?
3. K2 replaces the sentence "§3 stays valid" in the note of 2026-11-25 in [[SPEC-ID-0003]]: six rules of §3 (IP3, IP6, IP7, IP8,
   IP9, IP10) are suspended. Is that right, or should §3 stay in force as a whole?
4. Are the proposed rule codes (IDT1–IDT4) suitable?

# Status

**Proposed — 2026-12-25.** Draft; awaits acceptance by project management. Until it is accepted no rule counts as changed and no
change is made in the documents above.
