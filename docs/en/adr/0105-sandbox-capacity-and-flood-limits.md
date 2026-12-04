---
document_id: ADR-0105
title: "Fair share in the sandbox: test institution slots, offers and sample verification pages"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-04
last_updated: 2026-12-04
summary: >
  Three public functions of the sandbox can be locked up by a single client: "Try your institution" (30 slots and, service-wide, 10
  openings per 10 minutes), the credential offer for sample persons and the sample verification pages. The decision has two parts.
  (1) A fair share in the reverse proxy in front of the server: the per-address limit is at most one third of the shared limit; the
  address stays only in the proxy's memory, is not passed to the application and is written to no log. Since the proxy's smallest
  unit is 1 per minute, the shared opening quota rises to 30 per 10 minutes. (2) Slots rotate: if the 30 slots are full, the oldest
  test institution with no activity for 2 hours is also removed to free a slot (even if it has records). Changes ADR-0041 K7 and the
  wording of TI6. Proof of work or a single-use token is not added today. Accepted: 2026-12-04.
domain: Services
related: ["[[ADR-0038]]", "[[ADR-0041]]", "[[ADR-0016]]", "[[ADR-0019]]"]
translation_of: ADR-0105
source_version: 1.0.0
---

# In short

The sandbox is open to everyone and should stay so. But one person should not be able to hold all the slots or the whole quota and
keep others out. Decision: a small share for everyone, idle slots come back; no one is asked for identity or personal information.

# Context

- [[ADR-0041]] K7: at most 30 test institutions at a time, service-wide at most 10 openings per 10 minutes. When the 30 slots are
  full, only an **empty** institution (no records and no issued credentials, at least 30 minutes old) is removed to free a slot. TI6:
  the limits are applied without using IP addresses. The aim was "the limit cannot be used up by anyone to lock others out".
- A security review (2026-12) showed these weaknesses:
  1. A single record makes an institution "not empty" and protects it from removal. Someone who fills the slots can stop others from
     opening a test institution until the nightly reset.
  2. The per-address opening limit in the proxy is wider than the service-wide shared quota; a single address can keep the shared
     quota full all the time. For anonymous presentation opening the opposite ratio is already applied (the per-address limit is at
     most one quarter of the shared bucket).
  3. The portal does not limit the number of pending offers for sample persons; every pending offer makes the issuing service run
     regular status queries.
  4. The portal's sample verification page opens a new presentation at the verifier each time it is opened; this path falls outside
     the anonymous presentation opening limit and is subject only to the portal's general limit.
- Only the availability of the sandbox is affected; no data leaks, and the real network's lists and credentials are not affected.
- The proxy already applies per-address limits on public endpoints today; the address is only in the proxy's memory, and the access
  log does not write addresses (G2: no Tamga infrastructure logs IP addresses). The proxy's smallest limit unit is "1 per minute".

# Decision

- **K1 — Fair share in the proxy.** On every public endpoint that spends a shared quota, the per-address limit is at most one third
  of the shared limit (per /64 for IPv6). Values:
  - opening a test institution: 1 per minute per address (burst 2); the shared opening quota rises from 10 to 30 per 10 minutes, so
    one address uses at most one third of the shared quota. The quota increase makes the list publisher run more often; it is measured
    before implementation;
  - sample person offer: 6 per minute per address; the portal tracks at most 2000 pending offers (one address at most 180 within the
    30-minute offer lifetime, i.e. less than one tenth);
  - sample verification page: 10 per minute per address; since the verifier's presentation opening bucket refills at 120 per minute,
    one address uses less than one tenth of it.
- **K2 — The address only in the proxy's memory.** The applications do not see, store or use the client address as a limit key. The
  proxy uses the address only for the in-memory counter; the address is written neither to the access log nor to the error log
  (including the line of a request rejected because of the limit). "Without using IP addresses" in TI6 is about the application
  layer; the proxy's in-memory counter does not contradict it.
- **K3 — Slots rotate ([[ADR-0041]] K7 changes).** If a new opening comes while the 30 slots are full, the institution to remove is
  chosen like this: first the oldest empty institution (as today, at least 30 minutes old); if there is none, the oldest of those
  whose last activity (console sign-in, record change, offer, credential issuance) is older than 2 hours. Credentials issued by the
  removed institution can no longer be verified in the sandbox; the result is the same as the nightly reset. If there is no suitable
  institution, the user is told to wait.
- **K4 — The portal limits its own load.** The number of pending offers and presentations has an upper limit; when the limit is
  reached, tracking of the oldest is dropped. Status queries do not overlap and are made once per institution in each round. A
  pending presentation in the same browser session is reused.
- **K5 — Which code changes.** The proxy configuration (new limit zones; a rejected request writes no line with an address to the
  error log), the sandbox test institution module of the issuing service (shared quota, last activity time, the selection in K3),
  the sandbox portal (K4) and the description of the limits in [[ADR-0041]] and in the sandbox guide.

# Rationale / alternatives

| Option | Status | Why |
|---|---|---|
| Fair share in the proxy only | incomplete | Stops a single address; a client with many addresses can still fill the 30 slots and lock them with records |
| Slot rotation only | incomplete | Slots rotate, but a single address can still keep the shared opening quota full all the time |
| Passing a temporary key derived from the address to the application (keeping the shared quota the same and counting the per-address share in the application) | rejected (today) | Gives an exact ratio but brings a value derived from the address into the application; loosens TI6. Revisited if K1 is not enough |
| Proof of work (a computing puzzle in the browser) or a single-use token | rejected (today) | Slow on phones, lowers accessibility; an external verification service carries personal data |
| Opening with an e-mail or an account | rejected | [[ADR-0041]] chose not to collect personal data |
| **Fair share + slot rotation + portal limits (this decision)** | **accepted** | Asks for no personal information; a single client cannot lock it; the address enters neither the application nor the logs |

# Invariants

| Code | Rule |
|---|---|
| SY1 | In the sandbox, on every public endpoint that spends a shared quota, the per-address limit is at most one third of the shared limit. |
| SY2 | The client address is used only in the counter in the proxy's memory; it is not passed to the application and is written to no log (including rejected request lines). |
| SY3 | While the 30 slots are full, the oldest empty test institution, or if there is none the oldest test institution with no activity for 2 hours, is removed to free a slot. |
| SY4 | The sandbox portal limits the number of pending offers and presentations; status queries do not overlap. |

# Status

**Accepted — 2026-12-04.** DECISIONS: D-TRUST-12. SY1–SY4 are binding. Written after findings of a security review (2026-12); the
numbers (one third, 30 openings per 10 minutes, 2 hours, 2000) were accepted as proposed. [[ADR-0041]] K7 (the shared opening
quota; "only an empty institution is removed") changed by this decision and the wording of TI6 became "no IP address is used in
the application layer; the proxy only counts in memory".

Implementation order: the proxy configuration and the sandbox services (the issuing service's test institution module, the sandbox
portal), in the sandbox only; then the limits described in the sandbox guide.
