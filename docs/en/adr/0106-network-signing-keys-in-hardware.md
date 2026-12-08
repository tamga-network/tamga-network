---
document_id: ADR-0106
title: "The network's signing keys in hardware: the root on two USB HSMs, online keys in a cloud key service in an EU region"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-08
last_updated: 2026-12-08
summary: >
  The production network's signing keys are files today: the root CA key on the operator's computer; the list signer, the
  registrar, the identity service's credential and status keys and the reference verifier's key on the server. The decision is
  hybrid. (1) The root CA key is generated on two USB HSMs (one is a backup, through an encrypted backup key split into shares) and
  is used only in an offline ceremony. (2) Online signing keys are generated in a cloud key service in an EU region, validated to
  FIPS 140-3 Level 3, and cannot be exported; a service only asks it to "sign" and never sees the key. (3) In code every signature
  goes through a replaceable signer interface; file keys are refused on the production network. (4) No private enterprise
  number is needed; policy OIDs are UUID-based ([[ADR-0068]]). Accepted: 2026-12-07.
domain: Trust
related: ["[[ADR-0068]]", "[[ADR-0087]]", "[[ADR-0090]]", "[[ADR-0034]]", "[[ADR-0038]]", "[[ADR-0042]]", "[[ADR-0057]]", "[[FW-TF-0001]]", "[[SPEC-TRUST-0001]]"]
translation_of: ADR-0106
source_version: 1.0.0
---

# In short

All of the network's trust rests on a few signing keys. Someone who gets onto the server could sign a fake list with a key kept in
a file. This decision takes the keys out of files: the top-level root key moves to two USB HSMs kept in a safe, the keys that work
every day move to a cloud key service in the EU. None of the keys exists as a file again.

# Context

- [[FW-TF-0001]] requires "KMS or HSM, at least two overlapping certificates" for the list signing key and "an offline ceremony
  (two people, minutes); the fingerprint is published on a permanent page" for the root certificate. Today's setup does not meet
  this (deviation S-6: a single list signer).
- On the production network today (all ECDSA P-256 / ES256):

| Key | Signs | Where it is today |
|---|---|---|
| Root CA | CA and leaf certificates, the root CRL ([[ADR-0090]]) | File, offline |
| List signer | LOTL, country lists, LoTE, anchor log, TS 119 612 XML list | File |
| Registrar | Registration certificates (JWT, CWT) and their status list ([[ADR-0068]]) | File |
| Identity service credential and status keys | Credentials issued by the identity service and their status list | Files |
| Reference verifier | Request objects, reader identity in proximity ([[ADR-0034]]) | File |
| Access certificate authority ([[ADR-0087]]) | Access certificates and their CRL | Not yet created; issued at the root ceremony |

- A key in a file can be copied by any process or person able to read that file, and the copy leaves no trace.
- The wallet pins the list signer's certificate (a list of fingerprints), not the root CA. The root CA reaches the wallet inside
  the signed list.
- Institutions' own keys are not held by Tamga; remote signing ([[ADR-0057]]) already exists.

# Decision

**K1 — The root CA on two USB HSMs, offline.** The root key is generated inside a USB HSM with a certified secure chip and never
leaves it. The second HSM is the backup: the key reaches it only encrypted, through a backup key split into shares (at least two
shares, held by different people in different places). The two HSMs are stored in different places. The root is used only on a
computer with no internet connection, in a ceremony: to sign sub-CA and leaf certificates, the access certificate authority and the
root CRL. The ceremony is held by two people and minuted; the root certificate's fingerprint is published on a permanent page
([[FW-TF-0001]]).

**K2 — Online keys in a cloud key service in an EU region.** The list signer (JSON and XML), the registrar, the identity service's
credential and status keys, the reference verifier and the access certificate authority are generated in a cloud key service in an
EU region, validated to FIPS 140-3 Level 3; the keys cannot be exported (first choice: the Frankfurt region in the EU). A service's
identity may only "sign" and "read the public key" with its own keys; creating and deleting keys and changing permissions belong to
the administrator account, not to the service. Every signing request lands in the key service's own audit log. The network's
account is separate from the wallet provider's ([[ADR-0042]]).

**K3 — Keys are generated afresh; old files are deleted.** Today's keys exist as files, so it cannot be shown that they were never
copied; they are therefore not imported into hardware, and every key is generated anew inside it.
Order: new root (K1) → sub-keys in the cloud (K2) → the root certifies them → `national_root_cas` and the signer entry in the list
are renewed → the new list signer's fingerprint is pinned in the wallet (old and new fingerprint together for a while) → the
reference verifier's new client identifier ([[ADR-0034]]) → the old key files are deleted from the server, the operator's computer
and the backup. This is done before the first institution joins the network; as there are no real users today, old certificates
need no long transition period.

**K4 — One signer interface in code; no file keys on the production network.** List, registration certificate, CRL, credential,
status list and request object signatures take a signer, not the key itself (today's `Signer` / `IssuerSigner` shape). A key
reference may be a file (`dev-pki`) or a cloud key (`kms:`). Paths that extract the raw private key value from a file are turned
into signers. File keys are refused on the production network (as in the institution issuer service). Development and the sandbox
keep their own file PKI ([[ADR-0038]]).

**K5 — Policy OID.** The registration certificate policy stays the UUID-based OID of [[ADR-0068]]; no private enterprise number
application is needed. Whether access certificates ([[ADR-0087]]) must carry a policy OID is settled while preparing the ceremony;
if so, it is generated the same way (UUID-based).

# Rationale / alternatives

- **Everything in the cloud (root included):** the root would be tied to an online account; [[FW-TF-0001]] requires the root
  offline. Rejected.
- **Everything on USB HSMs (plugged into the server):** a physical device cannot be plugged into a virtual server; a single device
  is a single point of failure. Rejected.
- **A dedicated cloud HSM cluster:** the same assurance, with cost and operating burden out of proportion at this scale. Rejected;
  to be revisited when a qualified service is needed.
- **Files with strict permissions (today):** anyone running code on the server can read a key; contrary to [[FW-TF-0001]].
  Rejected.

# Invariants

| Code | Rule |
|---|---|
| KH1 | The production network's root CA private key exists only inside an HSM; it is used only in an offline ceremony, by two people, with minutes. |
| KH2 | The production network's online signing keys exist in a key service that does not allow export (EU region) or in an HSM; they do not exist as files. |
| KH3 | In the key service a service's identity may only sign with and read the public key of its own keys; it cannot create, delete or change permissions. |
| KH4 | On the production network services refuse a file key reference; file keys are for development and the sandbox only. |

# Status

**Accepted — 2026-12-07.** DECISIONS: D-TRUST-13. KH1–KH4 bind once the migration is complete; until then deviation S-6 stays
open. Project management chose the hybrid among three options (HSM only, cloud key service only, hybrid).

Order of work: (1) the signer interface and the cloud signer (in code, with tests; not yet connected to a real account); (2) the
cloud account and keys; (3) the root ceremony and certificates; (4) deployment, wallet pinning; (5) deletion of the old files and
closing S-6.
