---
document_id: ADR-0110
title: "The intermediary is recorded per intended use: a verifier can use the intermediated and the direct path together"
status: Active
review_status: Completed
version: 1.0.0
created: 2026-12-26
last_updated: 2026-12-26
summary: >
  Before this decision the information "this verifier uses an intermediary" sat only at the root of the verifier's registration,
  and the publisher wrote the intermediary into the registration certificate of every intended use of that verifier. Because the
  wallet does not accept an intermediated certificate in a direct request, an organisation could not verify both through an
  intermediary and with its own software. Decision: (K1) the relationship stays at the root, and which use runs through which
  intermediary is written on the use record in the `via_intermediary` field; a use without the field is direct; (K2) one use is
  one path; (K3) the publisher writes no intermediary into the certificate of a direct use; (K4) the wallet, the hosted verifier and
  the verification pipeline compute the scope by the path of the request; (K5) a direct certificate in an intermediated request is
  refused by an explicit rule; (K6) checks in the registry tool and the publisher; (K7) a sandbox example and an end-to-end scene.
  Rules IU1–IU6.
domain: Trust
related: ["[[ADR-0017]]", "[[ADR-0024]]", "[[ADR-0026]]", "[[ADR-0029]]", "[[ADR-0034]]", "[[ADR-0046]]", "[[ADR-0056]]", "[[ADR-0074]]", "[[ADR-0097]]", "[[ADR-0100]]", "[[ADR-0103]]", "[[ADR-0104]]", "[[ADR-0109]]", "[[SPEC-TRUST-0001]]", "[[SPEC-PROTO-0002]]", "[[SPEC-API-0001]]", "[[GUIDE-0008]]"]
translation_of: ADR-0110
source_version: 1.0.0
---

# In short

An organisation can verify in two ways: through the service of an intermediary (for example the hosted verifier) or with its own
software. Before this decision the registration recorded "this organisation uses an intermediary" for the organisation as a whole,
so it could not use both ways together. Decision: this is recorded for each intended use separately. A use is either direct or carried out through
exactly one named intermediary. The intermediary's authority does not grow: an intermediary can only request the attributes of the
uses bound to it.

# Context

**State before the decision.** The intermediary model was set up by [[ADR-0017]] K7: an intermediary verifier opens a request on behalf of a
verifier (`tamga_on_behalf_of`); the wallet shows the name of the principal verifier. The relationship is written in both records:
the principal verifier lists the intermediary in `uses_intermediaries`, the intermediary lists the principal verifier in
`served_relying_parties` (`SPEC-PROTO-0002/PV14`). Both fields are at the root of the verifier record ([[SPEC-TRUST-0001]];
`packages/trust/src/types.ts`).

| Place | Behaviour before the decision |
|---|---|
| Publisher (`apps/trust-publisher/src/wrprc.ts`) | If `uses_intermediaries` is set at the root, it writes `intermediary` (the intermediary's identifier and name) into the registration certificate of **every** use of the verifier; it takes the **first** intermediary in the list that is active and has written the relationship on its side. If the intermediary is not active or the relationship is not mutual, it issues no certificate for that verifier. |
| Wallet core, registration certificate check (`packages/wallet-core/src/wrprc.ts`) | Binds the certificate to the access certificate that signed the request by the organisation identifier: `intermediary.sub` in an intermediated certificate, `sub` in a direct one, must equal the signer's identifier. A certificate carrying `intermediary` does not count in a request that is not made on behalf of anyone (a direct request). In an intermediated request `sub` must equal the value derived from the principal verifier's identifier in the trust list ([[ADR-0104]] IB1). |
| Wallet core, registration check (`packages/wallet-core/src/oid4vp.ts`) | In an intermediated request it checks that the relationship is written in both records; it computes the scope from the union of **all** current uses of the principal verifier for that credential type. |
| Hosted verifier (`apps/verify`, AP6) and verification pipeline (`packages/verifier`, E3) | Compute the scope the same way, from the union of all current uses of the verifier for that type. E3 does not look at the registration certificate. |

**Problem.** Every certificate of a verifier with an intermediary at the root is intermediated; the wallet refuses these in a
direct request. As a result:

1. An organisation cannot verify both through an intermediary and with its own software. If it wants both, it has to open a second
   domain name and a second registration.
2. Because only the first intermediary is written into the registration certificate, an organisation cannot use different
   intermediaries for different tasks either.
3. The behaviour of [[ADR-0109]] K1 ("for an out-of-scope request the wallet warns; if the person shares anyway, the verification
   pipeline rejects at step E3") cannot be shown in an end-to-end scene: only a verifier running its own software can send a
   request that exceeds its scope (the hosted verifier does not create such a request, AP6); all example verifiers in the sandbox
   are intermediated.

**European Union framework.** Implementing Regulation (EU) 2025/848 Annex I lists two items in the verifier's registration data:
an indication that it relies upon an intermediary (point 14) and an association to the intermediary it relies upon (point 15). Annex V, point 3(j) of the Regulation requires the registration certificate to carry this information; ARF requirement RPRC_04 specifies what the association consists of when the subject of the certificate uses an intermediary (the unique identifier of the intermediary and the intermediary's Relying Party Service identifier); ETSI TS 119 475 defines the `intermediary` attribute for it ([[ADR-0026]],
[[ADR-0097]]). The ARF requirements on intermediaries concern the principal verifier indicating the single registration
certificate the intermediary is to include in the request (RPI_05) and the intermediary, when requested, requesting a presentation and including its own access certificate and the registration certificate indicated by the principal verifier (RPI_06); RPRC_19 requires a single registration certificate, for the current service and intended use, in each request. A registration certificate is issued for each combination of intended use and Relying Party Service (RPRC_09); ETSI TS 119 475 provides for a separate certificate per intermediary and states that the `intermediary` field is omitted when the relying party communicates directly with the wallet. Separating the intermediary information per use does not conflict with this framework; the EU sources, however, do not define this information on the intended-use record (the Regulation keeps it at relying-party level, the technical specification at service level), so this decision is a detail beyond what the EU texts write. The registration-level statement stays where it is: Annex I points 14–15 for the verifier's record, and point 16, added by Regulation (EU) 2026/1730, for the intermediary's record.

**Direction from project management (2026-12-26).** Open a per-use distinction in the registration, "this use is direct / this use
runs through that intermediary", so that an organisation can use both paths together.

# Decision

**K1 — The relationship stays at the root; the path is written on the use record.** `uses_intermediaries` at the root of the
verifier record and `served_relying_parties` in the intermediary's record stay as they are: they state "this verifier works with
these intermediaries" and are written by both parties (PV14, [[ADR-0017]] K7; Annex I points 14–15 for the verifier's record, and point 16, added by Regulation (EU) 2026/1730, for the intermediary's record). The optional field
`via_intermediary` is added to the use record (`scopes[]`); its value is the permanent identifier of the intermediary that carries
out that use (`dns_name`, [[ADR-0034]]).

- If the field is **absent**, the use is **direct**: the request is signed with the verifier's own access certificate.
- If the field is **present**, the use is carried out only through that intermediary. The value must be in the root
  `uses_intermediaries` list.

In the rest of the text "the intermediary field of the use" is the `via_intermediary` field. There is no inheritance: a use
without the field is direct even when the root lists an intermediary.

In the development stage no backward compatibility is written ([[ADR-0029]]): the rule "if the root has an intermediary, all uses
are intermediated" goes away; existing records are corrected in place (the field is added to every use that stays intermediated).

**K2 — One use is one path.** A use is either direct or bound to a single intermediary. If the same task is to be done both ways,
two separate uses are registered (two `scope_id` values, two registration certificates); both may be grouped under the same service
(`service_id`, [[ADR-0046]]). A verifier may bind different uses to different intermediaries; the limit "only the first
intermediary is written into the registration certificate" goes away.

**K3 — The publisher issues the certificate according to the path of the use.**

- Direct use: the certificate has no `intermediary`. The certificate's `sub` must equal the organisation identifier in the
  verifier's own access certificate ([[ADR-0026]] K3); otherwise no certificate is issued.
- Intermediated use: `intermediary` is written from the intermediary named in the use's intermediary field (today's form: `sub`,
  `sname`). If the intermediary is not active or the relationship is not written in both records, the certificate of **that use
  only** is not issued; the verifier's other uses are not affected. The organisation identifier check is made against the
  intermediary's access certificate (as today).

The format of the registration certificate does not change; only which certificate carries `intermediary` changes.

**K4 — The scope is computed by the path of the request; the intermediary's authority does not grow.** Before the decision the scope was, in three
places, the union of all uses of the verifier for that type. If only the publisher changed, the intermediary could also request the
attributes registered for the verifier's direct use (and the reverse). So all three places look at the path of the request:

| Place | Direct request | Intermediated request |
|---|---|---|
| Wallet core (registration check: name, purpose, scope, over-asking) | Only uses **without** the intermediary field count | Only uses whose intermediary field names **the intermediary that signed the request** count |
| Hosted verifier (AP6: policy scope check and the choice of the registration certificate to attach) | — (in a request opened with its own registration, the hosted verifier counts its own direct uses) | Only uses whose intermediary field names **itself** count; the certificate of another use is not attached |
| Verification pipeline (E3) | Only uses without the intermediary field count | The caller states which intermediary opened the presentation; only uses bound to that intermediary count |

If no use counts, the scope is empty: in the wallet every requested attribute is out of scope (the warning of [[ADR-0109]] K1),
AP6 does not create the request, E3 rejects. If the verifier has no use at all on that path, there is no registration certificate
for that path either; the request cannot carry a valid certificate and the wallet refuses it without a warning ([[ADR-0100]]).
If the "intermediary that opened the presentation" input of E3 (the optional `viaIntermediary` of the verification input of
`@tamga-network/verifier`; its value is the intermediary's `dns_name`) is not given, the request is treated as direct (fail
closed: the attributes of intermediated uses do not count).

The condition that the relationship is written in both records (PV14) stays as it is; K4 adds a use-level filter on top of it.
[[ADR-0017]] HV6 ("the wallet checks the scope against the principal verifier's record") narrows: against the uses of the principal
verifier's record **that are bound to that intermediary**.

**K5 — In an intermediated request only an intermediated certificate counts.** Before the decision the two directions were protected differently:

- An intermediated certificate in a direct request: refused by an explicit rule (corrected in the context of [[ADR-0104]]).
- A direct certificate in a request signed by the intermediary: it was refused **indirectly**. The `sub` of a direct certificate is
  the principal verifier's identifier; it does not match the identifier in the access certificate of the intermediary that signed
  the request. If the intermediary and the principal verifier carry the same organisation identifier (two domain names of the same
  legal person), this indirect protection does not work.

The rule is written explicitly. In a request made on behalf of a verifier (`tamga_on_behalf_of`) the registration
certificate must carry `intermediary`, and `intermediary.sub` must equal the organisation identifier of the signer of the request;
if it does not, the certificate does not belong to this request and the request is refused ([[ADR-0056]] K10). The two directions
become symmetric: each certificate is valid only on the path it was issued for.

**K6 — Checks in the registry tool and the publisher.**

| # | Check | Where | Result |
|---|---|---|---|
| 1 | The intermediary field of the use is among the allowed fields of the registry source (an unknown field is not published, TL11) | publisher, onboarding tool | the field is recognised |
| 2 | The value is a `dns_name` in list form and is not the verifier's own name | registry tool, publisher | application refused / publication stops |
| 3 | The value is in the root `uses_intermediaries` list | registry tool, publisher | application refused / publication stops |
| 4 | Every intermediary at the root appears in at least one use (no unused statement remains) | registry tool, publisher | application refused / publication stops |
| 5 | The named intermediary is registered and active, and has written the relationship on its side | registry tool (today's check), publisher (K3) | application refused / the certificate of that use is not issued |
| 6 | The own access certificate of a verifier with a direct use carries the organisation identifier, equal to the one in the record | registry tool (today's check), publisher (K3) | application refused / no certificate issued |

**K7 — Sandbox example and end-to-end scene.** The intermediary field is added to the intermediated uses of the example verifiers
in the sandbox list (behaviour stays the same). The fictional employer (the hiring example) gets a **second, direct use** for the
same credential type; the certificate of this use carries no `intermediary`. The following step is added to the hiring scene
(end-to-end scene 17):

1. The employer sends a direct request with its own access certificate, attaching the registration certificate of its direct use;
   the request also asks for an attribute that is in none of its registered uses but is present in the credential.
2. The wallet core does not refuse the request; it reports the out-of-scope attribute as over-asking ([[ADR-0109]] K1: warning,
   default is not to share).
3. The person shares despite the warning.
4. The verification pipeline rejects the presentation at step E3 ("scope exceeded").

This way [[ADR-0109]] K1 is proven end to end as well as by unit tests. The current steps of the scene (intermediated request, four
attributes, only the employer reads the result, `policy_exceeds_scope`) stay as they are.

## What does not change

- The `uses_intermediaries` and `served_relying_parties` fields in the trust list, PV14, and [[ADR-0104]] IB1–IB2.
- The format and attribute names of the registration certificate ([[ADR-0026]], [[ADR-0097]]); the registration certificate status
  list.
- The wallet's consent screen rules: in an intermediated request the name of the principal verifier is shown; for an out-of-scope
  request there is a warning ([[ADR-0109]]).
- Proximity ([[ADR-0103]]): the reader signs with its own certificate; there is no request "on behalf of a verifier". The
  reader's registration certificate check is not changed by this decision (see closed question 6).
- Chain projection ([[ADR-0074]]): the intermediary list in the verifier profile is derived from the root relationship; it does
  not change because the root stays the same. Whether the use-level path enters the projection is handled separately when the chain
  is opened.

## Closed questions (decision of project management, 2026-12-26)

The six open questions of the draft were closed with the acceptance:

1. **Name of the field:** `via_intermediary`. It reads as "this use goes via that intermediary" and cannot be confused with the
   `intermediary` object in the registration certificate. The other candidates (`intermediary`, `intermediated_by`) were not
   chosen.
2. **Meaning of an absent field:** the use is direct. The root intermediary is not inherited by a use; there is no special value
   for "direct".
3. **Unused root statement (K6/4):** publication stops (the warning-only option was not chosen).
4. **Input of the verification pipeline (K4, E3):** the optional `viaIntermediary` of the verification input of
   `@tamga-network/verifier` (its value is the `dns_name` of the intermediary that opened the presentation). The same information
   is given to the policy scope check and to the choice of the registration certificate as an optional last parameter. No new
   package, subpath or category was opened.
5. **Second use in the sandbox (K7):** the direct use of the fictional employer is `hiring-direct-1` (service `hiring`); the same
   credential type and the same four attributes; the purpose text states verification "with its own software".
6. **Intermediated certificate in proximity:** not changed by this decision. Counting only the certificate of a direct use in
   proximity is a matter for a separate decision.

# Rationale / alternatives

| Option | Status | Why |
|---|---|---|
| **A — Relationship at the root, path on the use record; absent means direct** | **accepted** | Root fields, PV14 and the mapping to Annex I points 14–16 stay the same; one new field; each certificate bound to one path; several intermediaries are solved as well |
| B — Default at the root, override on the use | rejected | Existing records would not change; but a special value for "direct" and a two-layer rule would be needed |
| C — Remove the root field, read the relationship from the uses only | rejected | Changes PV14, the published record type, the registry tool and the chain projection; the registration-level statement of Annex I item 14 becomes a derived value; no gain |
| D — Second domain name and second registration (a separate verifier record for the direct path) | rejected | Before the decision this was the only way out. The same organisation appears as two verifiers in the wallet; per-site pseudonyms and history split in two; a second access certificate and a second registration must be maintained; it does not describe the real situation (one organisation, two paths) |
| E — Imitate the direct request in the scene with the hosted verifier's own registration | rejected | The scene would test the intermediary's record, not the employer's; it does not solve the real problem (an organisation cannot use both paths together); the hosted verifier does not create a request beyond its scope anyway (AP6), so the scene would have to break that rule |
| F — Let the wallet accept an intermediated certificate in a direct request too | rejected | Reopens the gap closed in the context of [[ADR-0104]]: it becomes unclear on which path a certificate is valid |
| G — Change only the publisher; keep the scope computation | rejected | The intermediary could pass the attributes registered for the verifier's direct use through AP6 and E3 (E3 does not look at the certificate); the goal "the intermediary's authority does not grow" does not hold |

**Security consequences.**

- The intermediary's authority narrows, it does not grow: before the decision the intermediary could request the attributes of all
  uses of the principal verifier for that type; with this decision only those of the uses bound to it (K4).
- Each certificate is valid on one path (K5): an intermediated certificate does not count in a direct request, a direct certificate
  does not count in the intermediary's request.
- The direct path brings no new trust assumption: the verifier's own access certificate is already in its record and is bound to
  the organisation identifier at registration (K6/6).
- The name shown to the person does not change: on both paths the registered name of the principal verifier is shown.

# Invariants

| Code | Rule |
|---|---|
| IU1 | A use is either direct or bound to a single intermediary; the binding is written on the use record. A use without the field is direct. |
| IU2 | The intermediary named by a use is in the verifier's root intermediary list; the relationship is written in both records (PV14). |
| IU3 | The publisher writes no `intermediary` into the registration certificate of a direct use; into that of an intermediated use it writes only the intermediary of that use. |
| IU4 | The scope is computed by the path of the request: in a direct request only direct uses count, in an intermediated request only uses bound to that intermediary (wallet, AP6, E3). |
| IU5 | In a request made on behalf of a verifier only a registration certificate that carries `intermediary`, with `intermediary.sub` belonging to the signer of the request, counts; in a request made on behalf of no one a certificate carrying `intermediary` does not count. |
| IU6 | If the intermediary that opened the presentation is not given to the verification pipeline, the request is treated as direct. |

# Impact

- **Code:** `packages/trust` (use schema), `apps/trust-publisher` (certificate issuance, registry source field list, registry tool
  checks, sandbox registry source), `packages/onboard` (use field list), `packages/wallet-core` (use filter in the registration
  check; the K5 rule), `packages/verifier` (AP6, certificate choice, E3 input), `apps/verify` (states the path when opening the
  request) and tests.
- **Documents:** [[SPEC-TRUST-0001]] (use record field), [[SPEC-PROTO-0002]] (registration certificate section, intermediated
  request), [[SPEC-API-0001]] (AP6, E3), the implementation note of [[ADR-0017]] (narrowing of HV6), [[GUIDE-0008]] (registration
  guide: two paths), the sections of the framework documents that describe the intermediary model.
- **Release order:** packages → hosted verifier and publisher → sandbox list. An older version of the wallet core keeps looking at
  the root relationship; intermediated uses work the same for it.

# Status

**Accepted — 2026-12-26.** DECISIONS: D-REG-9. Project management accepted the decision and closed the open questions (the field
name is `via_intermediary`; a use without the field is direct; the others as proposed in the draft). The code, the specifications
and the sandbox registry source were updated on the same day; the registry of the real network has no joined verifier, so only the
schema and the checks went in there.

**Implementation note — 2026-12-26 (K6).** Records are not deleted, so ended uses and closed records stay in the source; hence
two necessary clarifications: (1) the intermediary of an ended use may no longer be written in the root list — K6/3 is checked
only on uses that have not ended (the format and "not its own name" check, K6/2, applies to an ended use as well; the schema
tests every use). (2) In a closed record (`REVOKED` / `RETIRED`) every use has ended and the record no longer changes — K6/4 is
not checked there. In K6/4 only valid (not ended) uses count: if an intermediary written at the root appears only in ended uses,
publication stops (closed question 3); the declaration is removed from the root or a valid use bound to the intermediary is
written. The registration tool's `end-use` command removes the declaration from both records when the ended use was the last valid use of the intermediary; the same command is used for a use that expired on its own.

**Implementation note — 2026-12-26 (binding of the certificate to the use; implementation of K4–K5 and IU4–IU5).** The
organisation identifier that binds a registration certificate to the request does not separate the paths on its own: an
intermediary and an institution, or two intermediaries, may carry the same number. The wallet core therefore compares the
certificate's use identifier (`intended_use_id`) with the record: in a direct request it must be the identifier of a direct use
of the signer, in an intermediated request that of a use of the principal verifier bound to the intermediary that signed the
request; otherwise the certificate is invalid and no approval is given. If the signer is not registered in the list there is no
record to compare with and the binding is not checked ([[ADR-0100]] UR3 is unchanged). The embedded disclosure policy applies
the same separation: in a request made on behalf of a verifier a certificate without `intermediary` carries no permission. In
the export of the transaction log the purpose and the privacy policy are taken from the use on the path of the request.

**Implementation note — 2026-12-26 (verifier side; implementation of K4 and IU4, IU6).** In a presentation it opens on behalf of
someone else, the hosted verifier computes the scope only if its own record is active and the relationship is written in both
records ([[ADR-0017]] K7); otherwise the verifier counts as unregistered (AP6 and E3 stay closed). The verification pipeline
rejects a presentation at E3 when its audience is a certificate identifier (`x509_hash:`), the record given does not belong to
that identifier and no intermediary was stated: if an intermediary passes the principal verifier's record and forgets to state
the path, the direct scope is not accepted. The registry tool checks K6/5 on an application and on a new use.
