---
document_id: ADR-0102
title: "The registrar role check on every national list"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-04
last_updated: 2026-12-04
summary: >
  Under the implementation note (K3) of ADR-0093, a national list may carry relying party records only if its registrar role in
  the LOTL is active (ACTIVE or PROVISIONAL). Today the loader applies this rule only to lists counted as "optional"; when a client
  loads several lists without naming the required lists (requesting an extra national list, reading all lists in a folder,
  calling the loader directly), the check does not run at all. Decision: the rule applies to every national list, regardless of how
  the list is loaded; a list that breaks the rule is not loaded, and if the list is required the loading stops. The "an issuer
  chains only to its own list's root CA" check in the same place is also moved to every list. There is no effect on the real network
  today; the rule moves from an implementation note to a binding rule. Accepted: 2026-12-04.
domain: Trust
related: ["[[ADR-0093]]", "[[ADR-0075]]", "[[ADR-0069]]", "[[ADR-0056]]", "[[SPEC-TRUST-0001]]", "[[SPEC-ID-0002]]"]
translation_of: ADR-0102
source_version: 1.0.0
---

# In short

Whether a state can register relying parties depends on its registrar role in the LOTL. Today this link is checked only for some
ways of loading. Decision: it is checked on every national list, for every way of loading.

# Context

- [[ADR-0093]] introduced loading several national lists in the wallet and the verifier. Its implementation note (K3) says: "an
  optional list may carry relying parties only if its registrar role in the LOTL is active". The aim is to stop the list of a state
  that is not a registrar from inventing relying parties or shadowing the name (domain, gate group) of another state's relying party.
- The loader counts a list as "optional" only when the client gives the required lists by name. When the required lists are not
  given, every list is counted as "required" and the role check is skipped. This happens when: the package client requests an extra
  national list, all lists in a folder are read, the loader is called directly (e.g. the onboarding check).
- A security review (2026-12) showed that on these paths, if the signer of a national list whose registrar role is RESERVED writes a
  relying party record into the list, the record looks valid and another state's relying party may become ambiguous and unresolvable.
- Today's effect: on the real network only the TR list is ACTIVE and has a registrar role. In the sandbox the AZ and KZ lists are
  ACTIVE, their registrar roles RESERVED; their signers are with the network operator. Tamga Wallet and Tamga Verify use the checked
  path. The risk is for integrators who use the package in other ways and for states that join later.
- If the `roles` object is missing entirely in the LOTL entry, the role counts as "not active". In the real, sandbox and test
  registries TR's registrar role is PROVISIONAL; the lists of states without a registrar role carry no relying parties.

# Decision

- **K1 — Every list is checked.** If a national list carries relying party records (and gate groups bound to them), that state's
  registrar role in the LOTL must be ACTIVE or PROVISIONAL. This is independent of whether the list is required, optional or the
  client's own national list.
- **K2 — A list that breaks the rule.** An optional list that breaks the rule is not loaded; that state's issuers and relying
  parties become UNKNOWN (the same result as ADR-0093 UL2). A required list that breaks the rule (including the client's own state)
  stops the loading: the client does not work with a missing or suspect trust source.
- **K3 — If the role object is missing.** If the `roles` object is missing in the LOTL entry, the registrar role is not active. No
  backward compatibility exception is made (schemas are fixed in place during the development phase); the role is written into the
  entry of a state that carries relying parties.
- **K4 — The root CA link on every list too.** The check in the same place, "an issuer in the list chains only to that list's own
  root CA", is also applied to every list. The gain is small today (the list signer already controls its own root), but the two
  rules work in the same place and in the same way; they are not misread later.
- **K5 — Which code changes.** The trust package loader (role and root checks on every list; error messages), the package
  documentation (explanation for an extra national list and loading from a folder), the loader tests (on the extra list and folder
  paths a list with a RESERVED role is rejected) and test data if needed. The list publisher also applies the same rule before
  publication: no relying party is written into the list of a state whose role is not active, and the publication stops. There is no
  change in the wallet or the verifier service (they already use the checked path); it comes with the new package release.

# Rationale / alternatives

| Option | Status | Why |
|---|---|---|
| Today's state + writing "only on an optional list" in the documentation | rejected | The role boundary comes from the LOTL; it should not depend on how the client marks the list. It stays open for an integrator who does not know the difference |
| Applying it only to extra requested lists, leaving the folder and the direct call | rejected | The same gap stays on two paths; the rule would have three different behaviours |
| **Applying it to every list (this decision)** | **accepted** | One rule, one behaviour; today it breaks no list on the real network or in the sandbox |

# Invariants

| Code | Rule |
|---|---|
| LR1 | If a national list carries a relying party record or a gate group, that state's registrar role in the LOTL is ACTIVE or PROVISIONAL; this is checked regardless of how the list is loaded. |
| LR2 | An optional list that breaks the rule is not loaded (that state is UNKNOWN); a required list stops the loading. |
| LR3 | If the LOTL entry has no `roles`, the registrar role is not active. |
| LR4 | An issuer in a national list chains only to that list's own root CA; this is checked on every list. |

# Status

**Accepted — 2026-12-04.** DECISIONS: D-TRUST-11. LR1–LR4 are binding. Written after a finding of a security review (2026-12).
The "optional list" wording in the [[ADR-0093]] implementation note (K3) is tied to this rule and a note was added to the loader
section of [[SPEC-TRUST-0001]].

Implementation order: the trust package and the list publisher, with the next package release.
