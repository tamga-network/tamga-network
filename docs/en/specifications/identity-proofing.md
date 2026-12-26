---
document_id: SPEC-ID-0003
title: "Identity proofing"
status: Active
version: 1.0.0
created: 2026-09-24
last_updated: 2026-12-26
summary: >
  Defines the identity proofing paths an issuer applies before issuance: the holder level each path produces (T1–T3), its
  status against ETSI TS 119 461, which credential type requires which level, where the result is kept (the issuer's audit
  record; never in the credential), and the protocol-level rules for integrating a remote identity verification provider
  (a design: no provider is connected today and the flow runs only in the sandbox with a sample person; the eight rules that
  depend on a provider connection are suspended — ADR-0108). On the real network the identity service issues only the e-mail
  credential as a new credential today; the rules that apply to identity credentials issued earlier are in §9.4.
translation_of: SPEC-ID-0003
source_version: 1.0.0
---

# In brief


> **Note (2026-11-25, [[ADR-0098]]):** the Tamga identity service's path that worked with a commercial remote identity
> verification provider was removed. On the real network no identity credential, pseudonym seed or driving licence data is issued
> today, until a real identity path (the state PID, identity from a qualified e-signature certificate, or the ID card chip) is
> opened by a separate decision. In the sandbox the identity step uses a sample person. §4–§5 are historical.
>
> **Note (2026-12-25, [[ADR-0108]]):** this document was rearranged to match today's state. A "Today (real network)" section now
> comes first; the sections that describe provider-based remote verification and the identity credential flow are marked "design
> (sandbox only today)". In §3 and §8 the eight rules that depend on the operation of a provider connection are suspended (IP3,
> IP6, IP7, IP8, IP9, IP10, IDP5, IDP8): their text and codes stay, and they are not applied today. Prohibitions and data
> protection rules are in force. This note replaces the sentence "the general rules of §3 still apply …" removed from the earlier note.

This document describes how an institution verifies, before issuing a credential, that a person really is who they claim to
be ([[t:identity-proofing]]). It is written for issuing institutions ([[t:issuer|issuers]]) and for developers who will connect
to an identity verification provider in the future.

**When to read**

- First read the [Issuance](/concepts/issuance) concept page and the [[GUIDE-0003]] guide.
- How the credential is bound to the wallet is not covered here: [[SPEC-CRED-0002]].
- For Tamga's identity credential service, go straight to §9 (no identity credential is issued on the real network today).

**Plain explanation**

Every credential type requires a minimum assurance level ([[t:LoA]]): for a student certificate, e-mail and SMS are enough;
a diploma needs stronger verification (for example an identity card + liveness check + face match, or the institution's
registration desk). The institution reaches this level before issuing the credential; if it cannot, it does not issue.
An institution that uses a provider for remote verification keeps only a short summary of the result; identity
images are not stored and the level is not written into the credential. Tamga's identity service issues no identity credential
on the real network today: until a real identity path such as the state's person identification data (PID) is opened, the
identity step can be tried only in the sandbox, with a sample person.

---

# Scope

This specification covers identity proofing **on the institution's side**: how the question "is the person receiving this
offer really the subject of the credential?" is answered before issuance. Out of scope: binding to the wallet
(`cnf`/[[t:KB-JWT]] — [[SPEC-CRED-0002]]), face matching on the [[t:verifier]] side (the [[t:RP]]'s responsibility), and
[[t:PID]] issuance (Tamga does not issue PID, BT8).

Principle ([[PM-ASSUR-0001]]; the [[t:eIDAS]] model): **the [[t:holder]] level is not written into the [[t:credential]]**;
a credential type carries a minimum level as a precondition; the institution reaches that level before issuance and writes
the binding path into its **audit record** ([[SPEC-PROTO-0001]]/PR7).

---

# Today (real network)

On the real network no identity credential is issued today and the identity service is connected to no identity verification
provider ([[ADR-0098]], [[ADR-0108]]). The flow that runs today:

| Subject | On the real network today |
|---|---|
| Wallet | Set up and used without an identity credential; the network sets no identity verification condition for using a wallet (`ADR-0108/IDT1`) |
| New credential issued by the identity service | Only the e-mail credential; the phone credential is defined but not yet opened ([[FW-RB-0005]]) |
| Identity credential, pseudonym seed, driving licence information | Not issued; a request for these types is rejected with a clear error (`ADR-0098/IDR2`) |
| App-store review code path | §9.2 ([[ADR-0033]]): a separate demo signer, no real person; the path is off when the trust list does not know the demo signer |
| Identity credentials issued earlier | Valid until the end of the identity record; the record is not renewed, its copies are renewed until the end of the record ([[ADR-0089]] K3). While the wallet provider is suspended in the list, renewal stops; if the provider is revoked, retired or not listed, the record is revoked ([[ADR-0089]] K5). The rules that apply are in §9.4 |
| Institution credentials | Issued by paths that need no identity: the offer with a PIN and the ticket ([[ADR-0098]] K5). The identity-bound offer and the query path started by the person ([[ADR-0020]] K3, K4) run only in the sandbox |
| Sandbox | The identity step uses a sample person; no real person's document or face is processed (`ADR-0098/IDR3`) |

The state of the sections below today:

| Section | State |
|---|---|
| §1 | The level table is in force; path (a) of T2 is a design (sandbox only today) |
| §2, §6, the provider rows of §7 | Design (sandbox only today) |
| §3, §8 | Rules: eight are suspended (IP3, IP6, IP7, IP8, IP9, IP10, IDP5, IDP8), the rest are in force |
| §4, §5 | Historical |
| §9, §9.3 | Identity credential and driving licence information: design (sandbox only today); §9.4 for credentials issued earlier |
| §9.1, §9.2, §9.4 | In force |

---

# 1. Levels and paths

| Level | eIDAS LoA | ETSI TS 119 461 | Path | Where |
|---|---|---|---|---|
| **T0** | — | — | Device key + e-mail/phone OTP; no identity claim | Anonymous/pseudonym scenarios (not used in beta) |
| **T1** | Low | — | (a) e-mail offer + SMS `tx_code` **over a different channel**; (b) offer on the student information system screen (single factor); (c) bank micro-transfer / mobile line ownership | Issuer/portal |
| **T2** | Substantial | — (see the note below) | (a) **Licensed remote identity verification** (identity document OCR/NFC + liveness + face match) — "IDV provider" in this document; a design: no provider is connected today and the path runs only in the sandbox with a sample person ([[ADR-0108]]); (b) offer on the student information system screen with MFA; (c) the institution's **registration desk** (in person, staff confirmation) | IDV provider / portal / desk |
| **T3** | High | — | Signing a nonce with a qualified e-signature / mobile signature (design; this path does not exist on the real network today, [[ADR-0098]] K2); PID in the state stage | Only authorization code or in person; **forbidden with pre-authorized** (ETSI TS 119 472-3 GEN-REQ-4.1) |

> **ETSI TS 119 461 note (2026-11-24, [[ADR-0083]] addendum).** ETSI TS 119 461 V2.1.1 defines only two levels of identity
> proofing: Baseline and Extended; it has no level called "Substantial" or "High". Implementing Regulation (EU) 2026/798 draws
> no equivalence between these levels and the eIDAS assurance levels, so the table gives no TS 119 461 level for T1–T3. For the
> identity service, the TS 119 461 conformance target is the identity document chip path (the standard's fully automated use case
> with chip verification, TS 119 461 §9.2.3.4; [[ADR-0083]], opened only after the legal opinion). The document photo path fitted none of
> the standard's use cases: it was a **non-standard fallback path** (for documents without a chip and phones without NFC), and no
> TS 119 461 level (Baseline / Extended) was claimed for it. That path was removed on the real network ([[ADR-0098]]); the tense
> of this sentence was corrected on 2026-12-25 ([[ADR-0108]]).

**Type ↔ minimum level** is set in the [[t:rulebook|rulebooks]]: Education Rulebook — student certificate T1, diploma T2
([[FW-RB-0002]] §4.4). If the institution cannot reach the level a type requires, it **does not produce** an offer (issuance
stops; no guessing or upgrading).

---

# 2. Flow — where identity proofing sits in the issuance chain

> **Design (sandbox only today) — [[ADR-0108]]:** the diagram below is the design of the provider-based remote verification path.
> On the real network no provider is connected today and this flow does not run; in the sandbox a sample-person provider stands in
> the provider's place. If a provider or a real identity path is opened by a separate decision, that decision rewrites the flow.

```
Portal / SIS session (person)                    Issuer service
   │  "Add my diploma to my wallet"                 │
   ├── type = Diploma → required level T2 ─────────▶│ current level? (session type, earlier proofing record ≤ 12 months)
   │                                                  │
   │  ◀── if insufficient: start IDV session (T2a) ──┤  POST /v3/session  → url
   │  IDV provider page: document + selfie            │
   │  ──▶ completed (callback / webhook) ────────────▶│ decision → T level + record
   │  ◀── offer (QR + tx_code)  ──────────────────────┤ PR7: audit {path:"idv:<provider>", level:"T2", session_ref}
   ▼                                                  ▼
Wallet OpenID4VCI (SPEC-PROTO-0001) — unchanged
```

Identity proofing finishes **before the offer is produced**; the offer itself and the `tx_code` rules do not change (PR1, PR3).
The result may be reused for the same person for 12 months (the period is a proposal, pending a decision); the assurance decay rules apply
([[PM-ASSUR-0001]] §Decay).

---

# 3. Remote identity verification provider — general rules

> **Design (sandbox only today) — [[ADR-0108]]:** on the real network no provider is connected today. The rules marked
> "Suspended" are not applied on the real network today; their state in the sandbox is given below the table. The unmarked rules
> are in force.

| # | Rule |
|---|---|
| IP1 | The provider's result is evaluated **only** on the issuer's side; the wallet and the verifier do not talk to the provider. |
| IP2 | The issuer binds the provider session to **its own subject**: `vendor_data` = an opaque issuer-internal reference (a random token of the student record); **the identity number, name and e-mail are not written into `vendor_data`**. |
| IP3 | The expected identity (given name, family name, date of birth) may be given to the provider as **expected_details**; the provider performs the match; the issuer additionally compares the result with the source data (exact match of name + date of birth; a difference → Review). *Suspended ([[ADR-0108]]).* |
| IP4 | What the issuer's system keeps is **a summary of the result**: `{provider, session_ref, level, decided_at, checks:[id_document, liveness, face_match], expires_at}`. The document image, portrait, raw OCR data and video are **not stored** ([[FW-RB-0001]] RB-AP-23). |
| IP5 | Retention on the provider's side is reduced to the minimum by contract; the privacy notice under the Turkish data protection law (KVKK) names the provider as a **data processor**. |
| IP6 | A webhook **MUST** be verified with its signature + timestamp; an unsigned or stale (> 300 s) webhook is rejected; deduplication by `event_id`. *Suspended ([[ADR-0108]]).* |
| IP7 | A webhook is only a **trigger**; the decision is always confirmed by fetching it from the provider's **decision API** (the webhook body is not trusted). *Suspended ([[ADR-0108]]).* |
| IP8 | "In Review" / "Declined" / "Expired" → no offer is produced; the person is not shown the provider's result but the "apply to the institution's registration desk" path. The reason for rejection is not passed to the person in the provider's wording. *Suspended ([[ADR-0108]]).* |
| IP9 | During a provider outage, diploma issuance **stops** (it is not downgraded to T1); the student certificate (T1) is not affected. *Suspended ([[ADR-0108]]).* |
| IP10 | The provider and the workflow identifier (`workflow_id`) are in the tenant configuration; the code is not provider-specific but works through an **adapter** interface (`IdvProvider` — §6). *Suspended ([[ADR-0108]]).* |
| IP11 | Logs: event type + `session_ref` + level; the person's name, document number and scores are **not written** (in the spirit of AP3). |

**Suspension ([[ADR-0108]] K2).** IP3, IP6, IP7, IP8, IP9 and IP10 are suspended: their text and codes stay and the codes are not
reused for another rule; they are not applied today, because there is no provider connection for them to apply to. Only a decision
that opens a provider or a real identity path brings them back into force or changes them (`ADR-0108/IDT2`). In the sandbox the half
of IP7 that says "the decision is confirmed from the decision endpoint" and the adapter-interface half of IP10 (with a narrower interface than in §6) are applied with the
sample-person provider; the notification half of IP7, the provider and workflow setting half of IP10, IP3 and IP6 are not applied (no expected identity is given to the sample-person provider and there is no
notification). The first half of IP8 is applied in the sandbox: if the sample person is not approved, no code and no credential are
produced and the wallet receives `access_denied`; the "go to the institution's registration desk" guidance is not shown in the
sandbox. The second half of IP8 ("the reason for rejection is not passed on in the provider's wording") is applied in the
sandbox too: the identity service does not pass the sample-person provider's status to the wallet, the error description is a fixed
text, and the status is written only to the server log. IP9 is not exercised in the sandbox: the sample-person provider runs inside the identity service, so a provider outage
does not occur.

**Still in force.** IP1, IP2, IP4, IP5 and IP11 are not suspended (`ADR-0108/IDT3`). IP2 is applied today at the sandbox's
sample-person provider; IP4 applies to the result summaries of credentials issued earlier; IP5 applies to the data left at the
removed provider from earlier sessions, until the relationship ends.

---

# 4. Reference provider — protocol mapping

> **Historical (2026-11-25, [[ADR-0098]]):** the reference provider adapter was removed; this section remains for information.

The reference adapter uses the hosted verification flow of a remote identity verification provider. The provider's name, API
addresses and setting names are in the operator's configuration document; this specification keeps only the provider-independent
rules. If the provider changes, the adapter changes; the rules below do not.

| Step | Expected from the provider | Tamga usage |
|---|---|---|
| Authentication | API key | Tenant secret; in the operator's settings file, never in the repository |
| Create session | Workflow identifier, opaque customer data, return address, language, expected name/surname/date of birth | Customer data = opaque `subject_ref`; return = `https://id.tamga.network/idv/return?r=<flow>`; language `tr`; expected values name/surname/date of birth (IP3); extra metadata **empty** |
| Response | Session identifier and hosted verification address | Redirect to the address; session identifier = `session_ref` |
| Result | Decision endpoint: overall status, document, liveness and face match sub-checks, read name/surname/date of birth | Only the statuses + the name/surname/date-of-birth **match result** (boolean) are kept; image and video fields are **read but not stored** |
| Webhook | Signed event notification (HMAC-SHA256, timestamped) | Signature + timestamp (±300 s) verified; deduplication by event identifier; then confirmation from the decision endpoint (IP7). The endpoint returns 200 quickly, processing is queued |
| Workflow | Document + liveness + face match (+ NFC optional) | Tamga workflow: **identity document + passive liveness + face match**; AML **off** (purpose limitation); phone/e-mail **off** (T1 already via SMS) |
| Channel | Hosted address (redirect) | Before its removal: **hosted address** (through the identity service `id.tamga.network`, desktop/mobile browser). An in-wallet SDK is **not used** (identity proofing is the institution's job, not the wallet's) |
| Test environment | The provider's test scenarios | Demo: with test scenarios; a fake adapter in e2e tests |


---

# 5. Result → level mapping

| Provider `status` | Sub-checks | Name/surname/date-of-birth match | Tamga result |
|---|---|---|---|
| `Approved` | `id_verifications[].status = Approved` ∧ `liveness_checks[].status = Approved` ∧ `face_matches[].status = Approved` | Exact match | **T2** (`path: "idv:<provider>"`) |
| `Approved` | NFC `Approved` (chip document) | Exact | **T2** (note: `nfc: true`; **not** T3 — T3 requires a signature) |
| `Approved` | any of them not `Approved` | — | **Insufficient** → desk |
| `Approved` | all Approved | No match | **Review** (staff decision; no automatic T2) |
| `In Review` | — | — | Wait (≤ 24 h); then staff |
| `Declined`, `Expired`, `Kyc Expired`, `Abandoned` | — | — | Insufficient; new session ≤ 3 attempts / 24 h |
| `Not Started`, `In Progress`, `Awaiting User`, `Resubmitted` | — | — | In progress |

Document type restriction: `expected_document_types = ["ID", "P"]` (Turkish identity card, passport); `issuing_state` must be
consistent with the institution's country or the student's nationality (if the nationality is not in the source data, the
restriction is not applied).

---

# 6. Adapter interface (implementation contract)

> **Design (sandbox only today) — [[ADR-0108]]:** the interface below is the design of the provider-based path. The sandbox's
> sample-person provider implements a narrower interface (create session, fetch decision, delete session); there is no expected
> identity and no notification verification. On the real network there is no provider behind it.

```ts
interface IdvProvider {
  readonly id: string;               // provider identifier (from settings)
  createSession(input: {
    subjectRef: string;                 // opaque, not personal data
    expected: { givenName: string; familyName: string; birthDate: string };
    locale: "tr" | "en";
    returnUrl: string;
  }): Promise<{ sessionRef: string; url: string; expiresAt: number }>;
  fetchDecision(sessionRef: string): Promise<IdvDecision>;
  verifyWebhook(rawBody: Uint8Array, headers: Record<string, string>): { ok: boolean; eventId?: string; sessionRef?: string };
}
type IdvDecision =
  | { state: "PENDING" }
  | { state: "REVIEW" }
  | { state: "FAILED"; reason: "declined" | "expired" | "abandoned" | "mismatch" | "incomplete" }
  | { state: "PASSED"; level: "T2"; checks: { idDocument: true; liveness: true; faceMatch: true; nfc?: boolean }; decidedAt: number; expiresAt: number };
```

Stored record (issuing service `data/<slug>/state.json › proofing[subjectRef]`):
`{ provider, sessionRef, level, checks, decidedAt, expiresAt }` — no other fields.

---

# 7. Error and boundary behaviour

> **Design (sandbox only today) — [[ADR-0108]]:** the first three rows (provider outage, notification signature, a notification
> that does not arrive) are the design of the provider-based path and are read together with the suspended IP6, IP7, IP9, IDP5 and IDP8;
> they are not applied on the real network today because no provider is connected. The remaining rows are in force.

| Situation | Behaviour |
|---|---|
| Provider 5xx / timeout *(design)* | No diploma offer is produced; the person sees "identity verification is not possible right now" + the desk option |
| Invalid webhook signature *(design)* | 400; event log entry; no action |
| Webhook did not arrive *(design)* | The portal's `return` page queries the decision API (polling ≤ 10 min, 15 s interval) |
| Person fails 3 times | 24-hour lock; desk path |
| Result older than 12 months | Proof again (decay) |
| Registration desk path | Staff panel: "I have seen the identity" confirmation → `path: "desk"`, `level: T2`, staff identity in the audit record |

---

# 8. Invariants

| # | Invariant |
|---|---|
| **IDP1** | The holder's identity proofing level and path are not written into the credential; they are kept only in the issuer's audit record. |
| **IDP2** | No offer is produced before the type's minimum level is reached; the level is not upgraded by guessing. |
| **IDP3** | The IDV provider integration lives **only in the Tamga identity attestation service** (`id.tamga.network`, [[ADR-0011]]); institutional issuers, the wallet and the verifier do not talk to the provider. A wallet may read the document chip on the device that started the flow and relay the raw data unchanged to the identity service ([[ADR-0083]]); it does not verify chip data and makes no identity verification decision. |
| **IDP4** | From the IDV result the issuer keeps only the summary record; document images, portraits, video and raw OCR data are not stored. |
| **IDP5** | A webhook is not processed before its signature and timestamp are verified; the decision is always confirmed through the decision API. *Suspended ([[ADR-0108]]).* |
| **IDP6** | No personal data is written into the `vendor_data`/`metadata` fields; only an opaque reference. |
| **IDP7** | T3 is never granted on the basis of a remote IDV result; T3 requires a signature (qualified e-signature/mobile signature) or a PID and is not compatible with the pre-authorized flow. |
| **IDP8** | A provider outage does not lower the level; issuance that needs it stops. *Suspended ([[ADR-0108]]).* |
| **IDP9** | The identity service keeps the personal fields from the IDV result only until the moment of issuance; after issuance only the opaque `subject_ref`, the document number hash, the validity period and the status indices remain; images, selfies, video and raw OCR data are never stored at Tamga (K4). |
| **IDP10** | The national identity number (`personal_administrative_number`) is carried only in the `urn:tamga:id:IdentityAttestation:1` type and only as a selectively disclosable claim; it is written into no other type; the institution does not keep or log it after matching. |
| **IDP11** | Before the identity attestation is issued, the privacy notice is shown and explicit consent is obtained; in a session without consent no IDV is started (`access_denied`). |

**Suspension ([[ADR-0108]] K2).** IDP5 and IDP8 are suspended: their text and codes stay and they are not applied today (no
provider is connected). In the sandbox the half of IDP5 that says "the decision is confirmed from the decision endpoint" is applied
with the sample-person provider and its notification half is not (there is no notification); IDP8 is not exercised in the sandbox (the sample-person provider runs inside the identity service,
so a provider outage does not occur). The remaining rules are in force (`ADR-0108/IDT3`); IDP6 is applied today at the sandbox's
sample-person provider.

---

# 9. Tamga identity credential service

> **Note (2026-11-25, [[ADR-0098]]):** on the real network this service issues no identity credential, pseudonym seed or driving
> licence data today; requests for these types are rejected with a clear error (`ADR-0098/IDR2`). The e-mail credential and the
> app-store review code path (§9.2) are not affected (the phone credential is defined but not yet opened). Identity credentials
> issued earlier stay valid until the end of the identity record; the record is not renewed, its copies are renewed until the end
> of the record (§9.4). In the sandbox the service works with sample persons.
>
> **Design (sandbox only today) — [[ADR-0108]]:** the identity credential flow of this section does not run on the real network
> today; in the sandbox it runs with a sample person. The rules that apply to identity credentials issued earlier are in §9.4.

In the design, until a state PID provider is appointed, remote identity verification was to be performed **in Tamga's identity
service** and the result given to the wallet as a credential; on the real network this path was removed by [[ADR-0098]]. This
credential is not a PID but a non-qualified [[t:EAA]] issued by Tamga as
an issuer (`category: IDENTITY`, `class: EAA`, I2; no `category` claim in the credential — [[ADR-0022]]);
`pid_providers[]` stays empty (TL8).

| Item | Value |
|---|---|
| `vct` | `urn:tamga:id:IdentityAttestation:1` (catalogue: `id/IdentityAttestation/1.0.0`) |
| Claims | `given_name`, `family_name`, `birthdate`, `nationalities` (array; each element disclosed separately), `personal_administrative_number` (Turkish ID number), `document_type`, `document_number_hash` (keyed SHA-256 / HMAC; 1.0.1), `issuing_country`, `document_chip_verified`, `verification_method` (`remote-document-liveness-face` \| `remote-nfc-liveness-face` \| `in-person`), `age_over_18`, `age_over_15`, `age_over_21` ([[ADR-0064]], [[ADR-0092]]: ISO/IEC 18013-5 `age_over_NN`, closed set), `place_of_birth` (conditional: only if the verified document carries it), `issuing_authority` (`Tamga Network (provisional)`), `date_of_expiry` (administrative expiry) ([[ADR-0091]], [[ADR-0089]]; 2026-11-19) — all selectively disclosable; no portrait; no LoA claim (PR7) |
| Validity / status | `exp` is the copy's technical validity (≤ 30 days); the administrative expiry `date_of_expiry` = the end of the identity record (issuance + ≤ 730 days), the same in every copy ([[ADR-0089]]; 2026-11-19); Token Status List (`https://id.tamga.network/status/{listId}`); when the same document is verified again, the previous one is revoked (K6) |
| Flow | Wallet: PAR (WUA) → browser `/authorize` (**KVKK privacy notice + explicit consent**) → provider (today only the sandbox's fake provider, with a sample person) → `/idv/return` decision query (the decision is confirmed from the decision endpoint: the half of IDP5 that is applied in the sandbox) → `code` → token (PKCE + WUA) → 10 copies |
| Use at an institution | The institution's issuing service requests a **presentation** of the identity credential when issuing (DCQL: Turkish ID number, date of birth, given name, family name), verifies T0 + A–E and matches it with its records (Turkish ID number + date of birth; a warning on normalised names) — [[SPEC-PROTO-0001]] §11.2 (sandbox only today, [[ADR-0098]] K5) |
| Level | Design: remote document + liveness + face = **T2** (the removed path; it was a non-standard fallback path under ETSI TS 119 461 and no TS 119 461 level was claimed — §1 note); NFC chip = `document_chip_verified: true` only when passive authentication, the clone check (AA or CA) and the match of the live face with the chip photo all succeed ([[ADR-0083]]/CV2; this path is the TS 119 461 conformance target, TS 119 461 §9.2.3.4; legally T3 = qualified e-signature/mobile signature, IDP7) |
| Data controller | Tamga Network (K4): it keeps the record + hash; erasure request = §9.1 (the record is deleted, copies are revoked; deletion of the session at the removed provider can no longer be requested through the service — §9.4 item 4); the contract with the removed provider targets ≤ 30 days of image retention (IP5; it applies until the relationship ends). **Time-based purge (2026-10-28):** an expired or revoked record is deleted automatically at the latest 30 days later (in the sandbox together with its session at the sample-person provider), event-log rows after 365 days (`TAMGA_ID_RECORD_RETENTION_DAYS`, `TAMGA_ID_EVENT_LOG_DAYS`; the periods are a policy choice pending legal confirmation) |
| Webhook | Design (suspended: IP6, IDP5): a single target `https://id.tamga.network/idv/webhook`, event `status.updated`; there was no per-institution webhook. Today there is no notification address ([[ADR-0098]]) |
| Age | No minimum age (2026-10-08, [[ADR-0043]]). A wallet is set up and used without an identity credential; the network sets no identity verification condition for using a wallet ([[ADR-0108]] K1, IDT1). A guardian-consent flow is an open item |

Implementation: `apps/id` (operator repository) (settings, store, app). Today only the sandbox's sample-person provider
(`FakeIdvProvider`) exists and it implements a narrower interface than the design in §6 (create session, fetch decision, delete
session); the reference provider adapter was removed ([[ADR-0098]]).

> **`issuing_country` (2026-10-11, project management decision).** The field has its EU PID meaning: the country of the
> identity provider issuing the credential (Implementing Regulation (EU) 2026/1731). In credentials issued earlier the value reflects
> **the country that issued the scanned identity document**: the Tamga identity service issued the credential itself on the basis
> of a scanned identity document (no new identity credential is issued on the real network today, [[ADR-0098]]). When a state PID provider issues PID, the field carries the EU meaning and the documentation describes it
> the EU way. Code and schema do not change today.

## 9.1 The person's erasure request — `POST /erasure`

There is no user account; the request is proven by presenting the credentials the service has issued.

| Item | Value |
|---|---|
| Request | `{ "presentations": [ SD-JWT VC + KB-JWT, … ] }` (1–20); no claim is disclosed; KB-JWT `aud` = the service address, `nonce` = `POST /nonce` (single use) |
| Verification | The signature is this service's (`issuerId`); possession through the KB-JWT `cnf` key; the record is found from the status list index; an expired or revoked credential is accepted too (while its record is held it is the person's data) |
| Effect | All copies of the record become INVALID; the record and the event log rows tied to it are deleted; deletion of the provider session is requested (`IdvProvider.deleteSession`): in the sandbox the session at the sample-person provider is deleted; on the real network the old sessions at the removed provider cannot be deleted through the service and the response is `provider: "partial"` (§9.4 item 4) |
| Response | `{ erased, rejected, provider: "deleted" | "partial" }`; 404 if nothing is held |
| Log | Only counts (`erasure`: number of records, provider result); the record identifier and `subject_ref` are not written |

Only bits remain in the [[t:status-list]] (no personal data). The [[t:pseudonym]] seed is not stored on the service side, so
there is nothing to delete (PS2); if the person verifies their identity again, the same seed is derived again ([[ADR-0031]]).

## 9.2 App-store review — single-use review code ([[ADR-0033]])

| Item | Value |
|---|---|
| Code | Generated by the operator (`ops/review-code.ts create`); 26 characters (130 bits), at most 14 days, single use, at most 3 active at the same time; only an HMAC digest in the database (`review_codes`; RV1) |
| Entry | The "Review code" field on the `/authorize` privacy notice page (`POST /authorize/consent`, `review_code`); if empty, the flow does not change |
| Effect | With a valid code, a trial verification only for that PAR (`/review-idv/{session}`, no request to the real provider); the person is a code-specific DEMO person (given name "DEMO", family name "App Reviewer") |
| Signature | A separate DEMO signer `tamga-id-review` (I1 in the trust list); the real signer is not used (RV2). The status list is the identity service's list |
| Credential | `verification_method: review-demo`, at most 7 days; the pseudonym seed comes from a separate key (it does not collide with real seeds) |
| Acceptance | It passes no policy that requires I2; only the Tamga Verify `review-*` policies (I1) |
| Limits | 5 failed attempts per PAR; service-wide, 20 failures in 10 minutes lock it for 15 minutes (IP addresses are not used); nginx rate limit on `/authorize/consent` |
| Off | If there is no DEMO key or the trust list does not know `tamga-id-review`, entering a code returns "not active" (503) |
| Log | `review_code.accepted` / `.used` (code identifier), `.rejected` (no detail); never the code or its digest |

## 9.3 Driving licence information — `urn:tamga:id:DrivingLicenceAttestation:1` ([[ADR-0039]])

> **Design (sandbox only today) — [[ADR-0108]]:** the provider flow that inspected the card was removed ([[ADR-0098]]). On the real
> network this credential is not issued; in the sandbox it is issued from the sample card data of the sample-person provider. The
> "Flow", "Read from the provider" and "Refusal" rows below describe the design of the provider-based path.

In the design the same service inspected the person's physical driving licence at the provider in a **separate flow** (accepting
driving licences only) and issued the categories and dates on the card. It is not an official driving licence / mDL (DL1); the credential says so
through the always-visible `not_official_licence: true` claim.

| Item | Value |
|---|---|
| Prerequisite | `identity_presentation` in the PAR: an SD-JWT VC + KB-JWT presentation of the Tamga identity credential in the wallet (`aud` = the service, `nonce` = `POST /nonce`, single use; `given_name`, `family_name`, `birthdate` and, when the credential has it, `personal_administrative_number` are disclosed — the number only for matching the card, ADR-0039 open question 1). The service checks the signature, that the record is active and that no other claim is disclosed; the flow record holds no personal attribute, only keyed **match digests** (HMAC; the key is a separate subkey derived from the document number digest key, never logged) and the id of the linked identity record |
| Flow *(design)* | `/authorize` driving-licence-specific notice + explicit consent (no review code field) → the provider's driving licence flow (setting: separate flow id; without it the type is not announced) → `/idv/return`: is the document a driving licence, has the card expired, were categories read, do the name + date of birth on the card match the digest and, when the card carries an identity number (today TR, 11 digits), does the number digest match too (if the identity presentation did not disclose the number the credential is not issued; on a card without a number the name + date of birth match is enough) → `code` → token → 10 copies |
| Read from the provider *(design)* | given name, family name, date of birth, issuing country, document number (only its HMAC digest is kept), the identity number on a TR card (in memory for matching only; never written to the credential or stored — DL2), issue/expiry dates, expired fact, per-category from/to dates (`extra_fields.dl_class_code_<category>_from/_to`). **Never read:** `_notes` fields, restriction codes, images, scores |
| Claims | `given_name`, `family_name`, `birth_date`, `issuing_country`, `document_number_hash`, `driving_privileges[]`, `licence_issue_date?`, `licence_expiry_date`, `verified_at`, `verification_method` (`remote-document-liveness-face`), `age_over_18`, `not_official_licence` |
| Refusal *(design)* | `access_denied`: not a driving licence · card expired · categories could not be read · all categories expired (expired categories are not written into the credential) · name or issuing country could not be read (no guessing) · does not match the identity · the linked identity is no longer active (revoked / re-issued / erased after the PAR; re-checked at `/idv/return` and `/credential`). No personal data in the description; only the reason code is logged. On every outcome without issuance (including provider decline/review) the provider session (card images, selfie) is deleted at once; sessions of abandoned flows are deleted during garbage collection before their id is forgotten |
| Validity / revocation | `exp` = min(card expiry, inspection + 1 year, expiry of the linked identity credential; DL3/DL5); SD-JWT VC only; status list; the record is linked to the identity record via `parentId` — revocation, re-issuance or erasure of the identity covers the linked credential; erasure also removes previously revoked linked records and their provider sessions (DL5) |

## 9.4 Rules that apply to identity credentials issued earlier ([[ADR-0108]] K4)

For identity credentials issued on the real network before [[ADR-0098]] and not yet expired, these rules are in force:

1. **Validity.** The credential is valid until the end of the identity record; the record is not renewed ([[ADR-0098]] K2). The
   record's copies continue to be renewed until the end of the record ([[ADR-0089]] K3); identity verification is not repeated.
   While the wallet provider is suspended in the list, renewal stops; if the provider is revoked, retired or not listed, the record
   is revoked ([[ADR-0089]] K5).
2. **Data controller.** The network is the data controller for this data ([[ADR-0011]] K4, [[FW-RB-0003]] §4.4).
3. **No images kept.** The document image, selfie, video and raw OCR data are not kept; person attributes are not kept after
   issuance (IP4, IDP4, IDP9, RB-AP-23, RB-AP-ID-03).
4. **Revocation on an erasure request.** The person's erasure request revokes all copies of the record and deletes the record
   and the log lines tied to it (§9.1). Deleting the session at the provider can no longer be requested through the service; in
   the response this appears as `provider: "partial"`. Deletion of the session data left at the removed provider is requested
   from the provider in writing when the account and contract with the provider are ended ([[ADR-0098]] K1).
5. **Time-based deletion.** An expired or revoked record is deleted after 30 days at the latest, event log lines after 365 days
   (§9, "Data controller" row).
6. **Revocation and dependent credentials.** When the wallet unit is revoked, the copies tied to the record are revoked within 24
   hours at the latest (RB-AP-ID-12); identity types have no suspension and revocation is permanent (RB-AP-ID-13); the dependent
   driving licence information is revoked or deleted together with the identity credential (RB-AP-ID-10).
7. **National identity number.** The national identity number is carried only in the identity credential and with selective
   disclosure; the receiving institution does not keep or log the matching keys (IDP10, RB-AP-ID-04, RB-RP-ID-01).
8. **Verification.** The identity service's entry in the trusted list stays in place; credentials that have not expired continue
   to verify ([[ADR-0098]] K2).

# Security and privacy notes

- Identity proofing is **purpose-limited**: it is only a precondition of issuance; AML/PEP screening is off.
- Design (no provider is connected today, [[ADR-0108]]): on the provider-based path the provider would see the person's document
  and face; this would be stated clearly in the KVKK privacy notice and the choice of provider (data location, retention period,
  sub-processors) bound by contract. In the sandbox no real person's document or face is processed (`ADR-0098/IDR3`).
- Design (IP3 is suspended, [[ADR-0108]]): `expected_details` would give the provider the name/surname/date of birth (from the
  source data); this improves match quality but is a data disclosure; the alternative (matching the name returned by the provider
  at the institution) is defined in IP3. A decision that opens a provider or a real identity path chooses between them.
  (Proposal: do not share by default; pending a decision.)
- The demo uses the sandbox; no real personal data is processed (GT1).

# Open questions

1. Result reuse period (12 months) and attempt limits — the numbers are proposals, pending a decision.
2. In-wallet IDV (SDK) never? It becomes unnecessary with the PID in the state stage; not for now.
3. Provider diversity (a second adapter): no provider is connected today ([[ADR-0098]]); the question is taken up in a decision
   that opens a provider or a real identity path ([[ADR-0108]]).
4. Minors ([[ADR-0043]]): a guardian-consent flow (GDPR Art. 8; under Turkish law limited legal capacity below 18 — legal
   review) is open. The question of the provider's own limit for minors is closed: no provider is connected; a decision that
   opens a provider or a real identity path writes the condition for minors itself ([[ADR-0108]] K1).

# Related documents

[[PM-ASSUR-0001]] · [[PM-ID-0001]] · [[SPEC-PROTO-0001]] · [[SPEC-CRED-0002]] · [[SPEC-WALLET-0001]] ·
[[FW-RB-0001]] · [[FW-RB-0002]] · [[ADR-0005]] · [[ADR-0011]] · [[ADR-0022]] · [[ADR-0098]] · [[ADR-0108]]

# Status

**In force** — version 1.0.0 (2026-10-02).

**Decision note (2026-12-25; with project management approval — the version stays 1.0).** [[ADR-0108]] was accepted: the document
was rearranged to match today's state, with no change in behaviour. A "Today (real network)" section comes first; §2, §3, §6, §7,
§9 and §9.3 are marked "design (sandbox only today)"; IP3, IP6, IP7, IP8, IP9, IP10, IDP5 and IDP8 are suspended (text and codes
stay); the rules that apply to identity credentials issued earlier are gathered in §9.4; the sentence "the condition is identity
verification" is withdrawn (the "Age" row of §9); open questions 3 and 4 are updated. Section numbers and codes are unchanged. 2026-12-26: the sandbox counterpart of the suspended
IP8, IP9 and IDP8 is marked in §3 and §8. The same day (correction of [[ADR-0108]]): the renewal exception is written into the
"Today (real network)" table and §9.4 item 1 ([[ADR-0089]] K5); the §3 note says that suspension concerns the real network and the
sandbox state of every suspended rule is given; the §6 note describes the sandbox's narrower interface; the T3 row of §1 and the
"Channel" row of §4 were brought up to date; the data-sharing proposal is restored in the security notes; the sandbox state of
the second half of IP8 is written into §3. The same day the implementation was corrected: the identity service does not pass the
provider's status to the wallet, and the second half of IP8 is applied in the sandbox too.

**Version note (2026-11-19; audit round — the version stays 1.0).** The §9 table was aligned with what the identity service does today, with no change in behaviour: `place_of_birth` (conditional), `issuing_authority` and `date_of_expiry` were added to the claim list ([[ADR-0091]]); the validity row separates the copy's technical `exp` (≤ 30 days) from the administrative expiry `date_of_expiry` ([[ADR-0089]]).

**Version note (2026-11-16, second).** §9.3 driving licence attestation: implementation of the D-ID-8 note (2026-10-30,
[[ADR-0039]] open question 1, namesake risk) — the identity presentation also discloses `personal_administrative_number` when
the credential has it; when the card carries an identity number (today TR) the keyed digest of the number must match as well,
and without the disclosure the credential is not issued. The number is never written to the credential, stored or logged (DL2,
PR14); the match digests use a separate subkey.

**Version note (2026-11-16; approved by project management).** [[ADR-0089]] accepted: the identity record is the logical
credential, its end is the administrative validity (730 days, bounded by ISSU_12c) and is carried in every copy as
`date_of_expiry`; the technical validity of copies is at most 30 days and the wallet renews its copies silently by presenting a
copy of this record with all claims disclosed — person fields are still not stored (IDP9), they stay in memory only for the
lifetime of the renewal access token; the age attributes are recomputed on renewal. The mdoc copy of the identity credential is
issued through a separate standard configuration. The identity service writes into the record the trust list id of the wallet
provider that signed the WIA at issuance and, in the 6-hourly unit check, first looks at that provider's status in the list:
`REVOKED` / `RETIRED` / not in the list → the record is revoked (`wallet-provider-invalid`); `SUSPENDED` → suspension (no new
copy, no renewal, no ZK; it resumes when the suspension is lifted); the list cannot be read → no change (IR6).

**Version note (2026-11-23).** Chip path `/chip/submit` contract (closed path; no change to today's behaviour). The response is `{ result, next }` with `result` one of `verified`, `fallback`, `rejected`. `verified` and `fallback`: `next` is on the authorization server and is opened in the browser view. `rejected`: the flow is closed, `code` is a fixed reason code and the wallet ends the flow itself; it does not follow `next` (an error redirect to its own callback). When the chip was not read (declined, no reader, NFC unavailable, read failed, screen closed) the wallet sends `{ handle, fallback: <reason> }` with the same wallet proof (WIA + PoP) and no chip data; the handle is consumed and the response is `fallback` with code `wallet_<reason>`. There is no keyless way into the photo path.

**Version note (2026-11-13, second; approved by project management).** [[ADR-0083]] K11 and CV7 changed: the code of the chip
path is written now, but by default it sits behind a switch that is off — the identity service refuses to run on a server (live
network and sandbox) while the switch is on, store builds of the wallet contain no chip reading, and the code runs only in local
tests with fake document data. The chip path is opened in no environment before a favourable legal opinion. Interface names:
`/chip/read`, `/chip/submit`, `/chip/continue`; PAR field `chip_reader` (`icao9303`). Today's behaviour is unchanged.

**Version note (2026-11-13; approved by project management).** [[ADR-0083]] was accepted: IDP3 is narrowed (a wallet may read
the document chip and relay the raw data unchanged to the identity service; it does not verify, decide or talk to the provider)
and §9 states the condition for `document_chip_verified: true` (CV2). The flow and the open interface of the chip path
(ADR-0083 K10) are added to this document with the implementation, which follows a legal opinion (CV7). Today's behaviour is
unchanged: identity verification uses the document photo path.
