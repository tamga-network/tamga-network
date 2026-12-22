---
document_id: ADR-0107
title: "A wallet on the network may set its own minimum user age"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-22
last_updated: 2026-12-22
summary: >
  The network continues to set no age limit ([[ADR-0043]] K1 is unchanged). Only K2 changes: a wallet listed on the
  network may set its own minimum user age even where its law does not require one. That age is the wallet's own rule, not a rule of
  the network; the wallet states it clearly to its users. Issuers and verifiers draw no conclusion about a person's age from the
  wallet's age rule. Accepted: 2026-12-22.
domain: Identity
related: ["[[ADR-0043]]", "[[ADR-0042]]", "[[ADR-0032]]", "[[ADR-0098]]"]
translation_of: ADR-0107
source_version: 1.0.0
---

# In short

Tamga Network sets no age limit and will not set one. This decision adds only one thing: a wallet on the network may choose a minimum
age for its own app (for example 13), and states it clearly to its users.

# Context

- The original text of [[ADR-0043]] K2 said that wallets listed on the network set no age limit "unless their own law requires otherwise".
- The network does not operate wallets; each wallet has its own operator ([[ADR-0042]]). The operator decides who the app is for and
  declares it to the app stores. Including young children in the target audience can bring in additional store rules specific to
  children's apps. That is not a legal requirement, and the original text of K2 left no room for such a choice.
- Tamga Wallet, the first wallet on the network, set its minimum user age at 13 and wrote it in its privacy notice. This choice did
  not fit the original text of K2.

# Decision

**K1 — The network's rule does not change.** The network sets no minimum age for listing wallets on the trusted list or for the
identity service ([[ADR-0043]] K1, YS1). Whether or not a wallet has set a minimum age does not affect its listing.

**K2 — A wallet may set its own minimum age.** Replaces [[ADR-0043]] K2: a wallet listed on the network may set a minimum user age for
its app, because its law requires it or by its own choice. That age is the wallet's own rule; it is not a rule of the network and does
not bind other wallets. A wallet that sets none has no age limit.

**K3 — It is stated clearly.** The wallet states the age it has set, and whether it verifies that age, in its user-facing texts; it does
not present the limit as a rule of the network or of the EU.

**K4 — The wallet's age is not evidence.** An issuer or verifier draws no conclusion about a person's age from their use of a particular
wallet. Where age matters, only the necessary information is requested (e.g. `age_over_18`, [[ADR-0032]]); [[ADR-0043]] K3 and YS2
apply unchanged.

# Rationale / alternatives

| Option | Outcome | Why |
|---|---|---|
| Keep K2 as it is; the wallet removes its age limit | rejected | Deciding the app's target audience is the operator's task; the network does not operate wallets ([[ADR-0042]]). |
| A network-wide age limit of 13 | rejected | The rationale of [[ADR-0043]] still holds: the EU framework has no minimum age, and setting one is not the network's task. |
| **The network sets no limit; a wallet may set its own age** | **accepted** | The network's principle is kept; responsibility stays with whoever operates the app. |

# Invariants

| Code | Rule |
|---|---|
| YS3 | A wallet listed on the network may set its own minimum user age; it states this as its own rule in its user-facing texts. The network does not treat that age as a condition of listing. |
| YS4 | A person's use of a particular wallet is not evidence of their age. |

# Consequences and open points

- No code or schema change is needed.
- A note pointing to this decision was added to [[ADR-0043]]; K2 is read with this decision, the rest of [[ADR-0043]] remains in force.
- Parental consent remains separate work that depends on legal review, as in [[ADR-0043]]; this decision does not resolve it.
- [[ADR-0043]] names identity verification as the condition for using the wallet. Since [[ADR-0098]] no identity credential is issued on
  the production network, so updating that sentence is handled separately.

# Status

**Accepted — 2026-12-22.** DECISIONS: D-ID-22.
