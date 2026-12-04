---
document_id: ADR-0101
title: "Someone who sees the QR cannot get a presentation running through the browser (DC API) rejected"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-04
last_updated: 2026-12-04
summary: >
  When a page opens a presentation with the browser's Digital Credentials API (or with ISO 18013-7 Annex C), it also shows a QR
  as a fallback. Someone who fetches the request in the QR a single time — anyone who sees the screen — can make the whole
  presentation REJECTED by sending a fake decline or five broken responses; even if the person approves in the browser, the
  response is turned away. ADR-0067 counted the race condition as a residual risk; in this case not even a race is needed.
  Decision: if the presentation has a branchless response path (DC API, Annex C), a decline and the attempt limit on the QR branch
  close only that branch, not the presentation. Accepted: 2026-12-04.
domain: Protocol
related: ["[[ADR-0067]]", "[[ADR-0017]]", "[[SPEC-PROTO-0002]]", "[[SPEC-API-0001]]"]
translation_of: ADR-0101
source_version: 1.0.0
---

# In short

While a person who pressed the "Sign in with Tamga" button on a computer is sharing their credential through the browser, someone
who sees the screen can scan the QR next to it and say "I decline"; the site thinks the person declined. No data leaks, but the
transaction breaks. Decision: while the browser path is open, a decline coming from the QR closes only the QR side.

# Context

- **Today's rule.** [[ADR-0067]]: every fetch of the request address in the QR opens a separate branch; a wallet decline closes only
  its own branch. The presentation becomes REJECTED only if it has had exactly one fetch and that branch is closed (RQ2). A decrypted
  but invalid response is an attempt on its own branch only; at the fifth attempt the branch closes, and with a single fetch the
  presentation too (RQ4). The browser path (DC API) is not a branch (RQ6). "Residual risk": if an attacker fetches the QR before the
  real wallet and declines, the presentation becomes REJECTED; the RP opens a new presentation.
- **The problem.** A security review (2026-12) showed that when a presentation is opened with the DC API (the page kit makes this
  the default if the browser supports it) the real person never fetches the QR; their response comes through the browser path. So
  a single fetch of the QR by someone who sees the screen (screen sharing, video call, kiosk) is always "the one fetch": when they
  decline, the presentation becomes REJECTED at once and the person's real response from the browser is turned away. There is no
  race to win. The same result is reached by the attacker sending five broken responses to their own branch. The person's data does
  not leak; the harm is a broken transaction and a false "the person declined" record at the site. On a retry the new QR can be
  broken the same way.
- The hosted verifier already protects the browser path against broken responses; it does not protect against this decline path.

# Decision

The chosen option is **B — while a branchless path exists, the QR branch cannot close the presentation**:

- **K1.** If the presentation was also opened with a branchless response path (DC API or Annex C), a decline or the attempt limit on
  a QR branch closes only that branch; the presentation stays open until it expires, regardless of the number of fetches, and the
  first valid presentation wins (as with a presentation that had several fetches).
- **K2.** A decline on the branchless path itself (a decline by the wallet in the browser, a response without a credential in
  Annex C) makes the presentation REJECTED at once, as today: only the page that opened the presentation knows that path's key.
- **K3.** The cost: if the person scans the QR with their phone and declines on the phone, the page does not see at once that the
  presentation was declined; the presentation stays open until its 5-minute lifetime ends. The page kit shows the person its own
  "cancel / try again" option; the RP knows this.
- **K4.** For a presentation opened with the QR only (no branchless path) [[ADR-0067]] stays as it is.

**Code that changes:** `@tamga-network/verifier` (the branch set receives the "a branchless path exists" information; in
that case a decline and the attempt limit do not complete the presentation), the reference verifier (provides this information for a
presentation opened with a DC API origin), the page kit (try again option), tests; notes in [[SPEC-PROTO-0002]] §7.4 and
[[SPEC-API-0001]]. Rule that changes: the "with a single fetch the presentation is REJECTED" part of [[ADR-0067]] RQ2 and RQ4 ("…and
the presentation has no branchless path" is added); a note in the "Residual risk" section.

# Rationale / alternatives

| Option | Status | Why |
|---|---|---|
| A — As today; a note in "Residual risk" | rejected | No change in code, but anyone who sees the screen can break every attempt; not even a race is needed |
| **B — While a branchless path exists, the QR branch cannot close the presentation** | **accepted** | A small change, within the standard; the real person's browser path is protected. The cost is K3 |
| B' — A QR decline is ignored only after the page has started the browser path | rejected | The attacker can decline before the person presses the button; stays open |
| C — A session proof for a decline (a signed decline or an extra secret) | rejected | Non-standard; [[ADR-0067]] rejected a signed decline on the same grounds (outside OpenID4VP, the ARF privacy principle) |

# Invariants

| Code | Rule |
|---|---|
| BD1 | In a presentation that also has a branchless response path (DC API, Annex C), a decline or the attempt limit on a QR branch closes only that branch; it does not make the presentation REJECTED. |
| BD2 | A decline on the branchless path itself makes the presentation REJECTED. |

# Status

**Accepted — 2026-12-04.** DECISIONS: D-PROTO-7. BD1–BD2 are binding. Written after a finding of a security review (2026-12);
option B was accepted. The "if there was a single fetch the presentation is REJECTED" part of [[ADR-0067]] RQ2 and RQ4 narrowed
with this decision: only if the presentation has no branchless path.

Implementation order: the verifier package and the reference verifier, then the page kit.
