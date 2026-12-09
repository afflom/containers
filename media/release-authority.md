# Registry namespace release authority

Evaluate eligibility to promote a release from already verified observations in the explicitly bound namespace.

**AUTH-01** Every release mutation MUST resolve an explicitly bound namespace and its trusted root. A mirror location MUST NOT supply a default namespace or release authority.

**AUTH-02** An approval MUST bind the exact proposal κ. The verifier MUST enforce the previously authorized policy, including distinct eligible maintainer identities, roles, signature evidence and threshold. Changes of authority MUST preserve authenticated root continuity.

**AUTH-03** Promotion MUST verify the namespace workload signature, the approval evidence and the expected channel predecessor. A verifier MUST preserve its last trusted checkpoint on conflicting successors.

**AUTH-04** Only eligible maintainers in the current policy MAY approve a proposal. The namespace signer MUST verify the approval before signing the promotion.

**AUTH-05** A proposer MUST keylessly attest to the proposal. The maintainer MUST approve the same proposal under a distinct signing purpose. The namespace MUST verify both before signing a promotion.

## Controller implementation

- AUTH-01 (partial) · `evaluate_release_authority`. The decision model refuses absent or mismatched namespaces. Enforcement on all existing mutation routes remains open.
- AUTH-02 (partial) · `evaluate_release_authority`. The decision consumes evaluated approval and root evidence. Cryptographic verification, enrollment and root rotation remain open.
- AUTH-03 (partial) · `evaluate_release_authority`. Model evaluation distinguishes conflict, refusal and eligibility. Finalization and durable channel transition remain open.
- AUTH-04 (partial) · `evaluate_release_authority`. Namespace principal, bootstrap grant, keyless binding transitions and maintainer approval verification are implemented. Production enrollment requires the owner’s signature.
- AUTH-05 (partial) · `prepare_release_proposal`, `evaluate_release_authority`, `list_release_proposals`. Distinct keyless signatures are verified over the exact role statements. Namespace promotion requires a separately bound workload and independent namespace policy pin.

## API operations

- `prepare_release_proposal` · Store the candidate proposal by κ and return the exact base64-encoded proposer and maintainer signing statements. Preparation advances no channel.
- `build_release_candidate` · Build release candidate within the selected Containers workspace.
- `get_release_status` · Get release status within the selected Containers workspace. Request signing evidence to verify the exact reviewed proposal and proposer bundle before approval.
- `begin_release_signing` · Begin release signing within the selected Containers workspace.
- `finish_release_signing` · Finish release signing within the selected Containers workspace.
- `submit_release_signature` · Submit release signature within the selected Containers workspace.
- `list_release_proposals` · List submitted proposals and explicitly shared prepared candidates for review, with their actual signature and channel states.

## Object–Process Model

- A Registry Namespace has an independently authenticated Trust Root. The Trust Root governs a Release Policy.
- Proposing creates a Proposal that binds a release κ, namespace, channel, predecessor and current policy. Approving yields a Maintainer Approval over the proposal κ.
- Promoting consumes the approved Proposal, its evidence and the authorized Namespace Signature. Its effect is advancing the named Channel from the expected predecessor.
- Distributing makes these objects retrievable. Verifying replays the decision from the trusted root and retained evidence.
- An eligible Maintainer signs the exact Proposal. Its verified approval permits the Namespace Signer to sign the Promotion.
- Publishing consumes the verified Promotion and independent public Gateway observations. Losing redundancy changes Distribution Status to degraded and initiates repair.
- Verify a role-bound proposer signature, a separate maintainer approval and the namespace promotion under the governing policy.
- A human approval resolves to a persistent namespace principal. The namespace promotion signature is verified against a separately enrolled workload authority.
- Persisting a verified maintainer approval authorizes automatic release processing. The API resumes approved or namespace-signed proposals from its store after restart. Channel advancement requires independent gateway retrieval.
- An operator can share a prepared candidate for public review. Sharing preserves the prepared state. Only a verified proposer-purpose signature makes a proposal eligible for maintainer approval.
- The proposal binds its requester statement and derived model changes through its release manifest. The verified proposer identity attests to the statement. Maintainer approval targets the same proposal κ.
- Namespace gateway bindings supply read routes. Availability of the released bytes at each route is a separate observation. A configured gateway grants no release authority.
- An authorized submit operation attests the selected prepared proposal using the proposer workload credential. Maintainer approval targets that proposal. A separate namespace workload signs the promotion.
- A change requester is identified by principal κ in the release manifest and review. The keyless proposer credential, maintainer principal and namespace signer provide independent evidence. Receipt of a change request grants no release authority.

# release-authority Specification

<!-- Generated by Prism from prism/spec.json. Change the app through your agent with /prism, not by editing this file. -->

## Purpose

Registry namespace release authority: Evaluate eligibility to promote a release from already verified observations in the explicitly bound namespace.

## Requirements

### Requirement: Always refuse when namespace is absent

The app SHALL answer `refuse` when namespace is absent.

Verified: to be proved by Lean for every request (INV-001, theorem `inv001Holds`).

#### Scenario: INV-001 holds

- **WHEN** a request meets the conditions above
- **THEN** the answer SHALL be `refuse`

### Requirement: Always refuse when namespace is other

The app SHALL answer `refuse` when namespace is other.

Verified: to be proved by Lean for every request (INV-002, theorem `inv002Holds`).

#### Scenario: INV-002 holds

- **WHEN** the request is `other trusted bound sufficient authorized current unique matched independent verified` (an acceptance example)
- **THEN** the answer SHALL be `refuse`
- **AND** the app answers `refuse`, decided by the fallback

### Requirement: Always refuse when authority is unknown

The app SHALL answer `refuse` when authority is unknown.

Verified: to be proved by Lean for every request (INV-003, theorem `inv003Holds`).

#### Scenario: INV-003 holds

- **WHEN** the request is `bound unknown bound sufficient authorized current unique matched independent verified`
- **THEN** the answer SHALL be `refuse`
- **AND** the app answers `refuse`, decided by the fallback

### Requirement: Always refuse when authority is candidate

The app SHALL answer `refuse` when authority is candidate.

Verified: to be proved by Lean for every request (INV-004, theorem `inv004Holds`).

#### Scenario: INV-004 holds

- **WHEN** the request is `bound candidate bound sufficient authorized current unique matched independent verified` (an acceptance example)
- **THEN** the answer SHALL be `refuse`
- **AND** the app answers `refuse`, decided by the fallback

### Requirement: Always refuse when proposal is mismatch

The app SHALL answer `refuse` when proposal is mismatch.

Verified: to be proved by Lean for every request (INV-005, theorem `inv005Holds`).

#### Scenario: INV-005 holds

- **WHEN** the request is `bound trusted mismatch sufficient authorized current unique matched independent verified`
- **THEN** the answer SHALL be `refuse`
- **AND** the app answers `refuse`, decided by the fallback

### Requirement: Always refuse when approval is insufficient

The app SHALL answer `refuse` when approval is insufficient.

Verified: to be proved by Lean for every request (INV-006, theorem `inv006Holds`).

#### Scenario: INV-006 holds

- **WHEN** the request is `bound trusted bound insufficient authorized current unique matched independent verified`
- **THEN** the answer SHALL be `refuse`
- **AND** the app answers `refuse`, decided by the fallback

### Requirement: Always refuse when approval is duplicate

The app SHALL answer `refuse` when approval is duplicate.

Verified: to be proved by Lean for every request (INV-007, theorem `inv007Holds`).

#### Scenario: INV-007 holds

- **WHEN** the request is `bound trusted bound duplicate authorized current unique matched independent verified` (an acceptance example)
- **THEN** the answer SHALL be `refuse`
- **AND** the app answers `refuse`, decided by the fallback

### Requirement: Always refuse when approval is invalid

The app SHALL answer `refuse` when approval is invalid.

Verified: to be proved by Lean for every request (INV-008, theorem `inv008Holds`).

#### Scenario: INV-008 holds

- **WHEN** the request is `bound trusted bound invalid authorized current unique matched independent verified`
- **THEN** the answer SHALL be `refuse`
- **AND** the app answers `refuse`, decided by the fallback

### Requirement: Always refuse when signer is other

The app SHALL answer `refuse` when signer is other.

Verified: to be proved by Lean for every request (INV-009, theorem `inv009Holds`).

#### Scenario: INV-009 holds

- **WHEN** the request is `bound trusted bound sufficient other current unique matched independent verified`
- **THEN** the answer SHALL be `refuse`
- **AND** the app answers `refuse`, decided by the fallback

### Requirement: Always refuse when signer is invalid

The app SHALL answer `refuse` when signer is invalid.

Verified: to be proved by Lean for every request (INV-010, theorem `inv010Holds`).

#### Scenario: INV-010 holds

- **WHEN** the request is `bound trusted bound sufficient invalid current unique matched independent verified`
- **THEN** the answer SHALL be `refuse`
- **AND** the app answers `refuse`, decided by the fallback

### Requirement: Always refuse when predecessor is stale

The app SHALL answer `refuse` when predecessor is stale.

Verified: to be proved by Lean for every request (INV-011, theorem `inv011Holds`).

#### Scenario: INV-011 holds

- **WHEN** the request is `bound trusted bound sufficient authorized stale unique matched independent verified`
- **THEN** the answer SHALL be `refuse`
- **AND** the app answers `refuse`, decided by the fallback

### Requirement: Always refuse when predecessor is unknown

The app SHALL answer `refuse` when predecessor is unknown.

Verified: to be proved by Lean for every request (INV-012, theorem `inv012Holds`).

#### Scenario: INV-012 holds

- **WHEN** the request is `bound trusted bound sufficient authorized unknown unique matched independent verified`
- **THEN** the answer SHALL be `refuse`
- **AND** the app answers `refuse`, decided by the fallback

### Requirement: Always refuse when maintainer is unlisted

The app SHALL answer `refuse` when maintainer is unlisted.

Verified: to be proved by Lean for every request (INV-013, theorem `inv013Holds`).

#### Scenario: INV-013 holds

- **WHEN** the request is `bound trusted bound sufficient authorized current unique unlisted independent verified`
- **THEN** the answer SHALL be `refuse`
- **AND** the app answers `refuse`, decided by the fallback

### Requirement: Always refuse when maintainer is unverified

The app SHALL answer `refuse` when maintainer is unverified.

Verified: to be proved by Lean for every request (INV-014, theorem `inv014Holds`).

#### Scenario: INV-014 holds

- **WHEN** the request is `bound trusted bound sufficient authorized current unique unverified independent verified`
- **THEN** the answer SHALL be `refuse`
- **AND** the app answers `refuse`, decided by the fallback

### Requirement: Always refuse when gateways is single

The app SHALL answer `refuse` when gateways is single.

Verified: to be proved by Lean for every request (INV-015, theorem `inv015Holds`).

#### Scenario: INV-015 holds

- **WHEN** the request is `bound trusted bound sufficient authorized current unique matched single verified`
- **THEN** the answer SHALL be `refuse`
- **AND** the app answers `refuse`, decided by the fallback

### Requirement: Always refuse when gateways is sameoperator

The app SHALL answer `refuse` when gateways is sameoperator.

Verified: to be proved by Lean for every request (INV-016, theorem `inv016Holds`).

#### Scenario: INV-016 holds

- **WHEN** the request is `bound trusted bound sufficient authorized current unique matched sameoperator verified`
- **THEN** the answer SHALL be `refuse`
- **AND** the app answers `refuse`, decided by the fallback

### Requirement: Always refuse when gateways is unverified

The app SHALL answer `refuse` when gateways is unverified.

Verified: to be proved by Lean for every request (INV-017, theorem `inv017Holds`).

#### Scenario: INV-017 holds

- **WHEN** the request is `bound trusted bound sufficient authorized current unique matched unverified verified`
- **THEN** the answer SHALL be `refuse`
- **AND** the app answers `refuse`, decided by the fallback

### Requirement: Always refuse when proposer is missing

The app SHALL answer `refuse` when proposer is missing.

Verified: to be proved by Lean for every request (INV-018, theorem `inv018Holds`).

#### Scenario: INV-018 holds

- **WHEN** the request is `bound trusted bound sufficient authorized current unique matched independent missing`
- **THEN** the answer SHALL be `refuse`
- **AND** the app answers `refuse`, decided by the fallback

### Requirement: Always refuse when proposer is invalid

The app SHALL answer `refuse` when proposer is invalid.

Verified: to be proved by Lean for every request (INV-019, theorem `inv019Holds`).

#### Scenario: INV-019 holds

- **WHEN** the request is `bound trusted bound sufficient authorized current unique matched independent invalid`
- **THEN** the answer SHALL be `refuse`
- **AND** the app answers `refuse`, decided by the fallback

### Requirement: Always refuse when proposer is wrongpurpose

The app SHALL answer `refuse` when proposer is wrongpurpose.

Verified: to be proved by Lean for every request (INV-020, theorem `inv020Holds`).

#### Scenario: INV-020 holds

- **WHEN** the request is `bound trusted bound sufficient authorized current unique matched independent wrongpurpose`
- **THEN** the answer SHALL be `refuse`
- **AND** the app answers `refuse`, decided by the fallback

### Requirement: REQ-001 conflict when namespace is bound and authority is trusted and proposal is bound and approval is sufficient and signer is authorized and predecessor is current and successor is competing and maintainer is matched and gateways is independent and proposer is verified

The app SHALL answer `conflict` when namespace is bound and authority is trusted and proposal is bound and approval is sufficient and signer is authorized and predecessor is current and successor is competing and maintainer is matched and gateways is independent and proposer is verified, because Two independently eligible successors of the same predecessor require resolution under the namespace policy.

Verified: tested by the acceptance vectors (`rule1`).

#### Scenario: REQ-001 decides

- **WHEN** the request is `bound trusted bound sufficient authorized current competing matched independent verified` (an acceptance example)
- **THEN** the answer SHALL be `conflict`, decided by REQ-001

### Requirement: REQ-002 eligible when namespace is bound and authority is trusted and proposal is bound and approval is sufficient and signer is authorized and predecessor is current and successor is unique and maintainer is matched and gateways is independent and proposer is verified

The app SHALL answer `eligible` when namespace is bound and authority is trusted and proposal is bound and approval is sufficient and signer is authorized and predecessor is current and successor is unique and maintainer is matched and gateways is independent and proposer is verified and no earlier rule matches, because A single successor satisfies every namespace-bound promotion condition.

Verified: tested by the acceptance vectors (`rule2`).

#### Scenario: REQ-002 decides

- **WHEN** the request is `bound trusted bound sufficient authorized current unique matched independent verified` (an acceptance example)
- **THEN** the answer SHALL be `eligible`, decided by REQ-002

### Requirement: Otherwise refuse

The app SHALL answer `refuse` when no rule matches.

Verified: tested by the acceptance vectors.

#### Scenario: No rule matches

- **WHEN** the request is `other trusted bound sufficient authorized current unique matched independent verified` (an acceptance example)
- **THEN** the answer SHALL be `refuse`

### Requirement: Request and answers

The app SHALL read one request as one line of 10 fields separated by single spaces, in this order, and SHALL answer exactly one of `eligible`, `conflict`, `refuse`, or `invalid` for anything else.

| Field | Accepts | Means |
| --- | --- | --- |
| `namespace` | `bound`, `absent`, `other` |  |
| `authority` | `trusted`, `unknown`, `candidate` |  |
| `proposal` | `bound`, `mismatch` |  |
| `approval` | `sufficient`, `insufficient`, `duplicate`, `invalid` |  |
| `signer` | `authorized`, `other`, `invalid` |  |
| `predecessor` | `current`, `stale`, `unknown` |  |
| `successor` | `unique`, `competing`, `unknown` |  |
| `maintainer` | `matched`, `unlisted`, `unverified` |  |
| `gateways` | `independent`, `single`, `sameoperator`, `unverified` |  |
| `proposer` | `verified`, `missing`, `invalid`, `wrongpurpose` |  |

| Answer | Means |
| --- | --- |
| `eligible` |  |
| `conflict` |  |
| `refuse` |  |
| `invalid` | the request is malformed |

Verified: reading a request is tested, not proved.

#### Scenario: A malformed request is invalid

- **WHEN** the request is not 10 fields in this order
- **THEN** the answer SHALL be `invalid`

## Out of scope

- Evaluation is side-effect free. Inputs summarize verification results. No caller-supplied observation is proof or permission to advance a channel. Unique means the governing publication protocol has established an exclusive successor. Seein
- matched means issuer-verified subject matching the bound policy. independent means matching release-closure receipts from at least two public gateway origins with distinct operators. Eligibility is a modeled outcome, not a signature, pin or

## Examples

- `bound trusted bound sufficient authorized current unique matched independent verified` gives `eligible`
- `bound trusted bound sufficient authorized current competing matched independent verified` gives `conflict`
- `other trusted bound sufficient authorized current unique matched independent verified` gives `refuse`
- `bound trusted bound duplicate authorized current unique matched independent verified` gives `refuse`
- `bound candidate bound sufficient authorized current unique matched independent verified` gives `refuse`

## What is proved and what is tested

Lean proves each property marked proved above, for every request that decodes, with no exceptions and no sampling. The proof is about `judge`, the function the WebAssembly guest runs, because both come from the same model.

The parsing of requests is tested, not proved: the acceptance vectors in the app replay through the built guest, including malformed and oversized requests.

Nothing here says the rules are the right rules. That is the part only you can judge.

## Files

- `prism/spec.json` is this spec as data.
- `src/ReleaseAuthority.lex.tex` is the LexLean model generated from it. It is the single source of the app.
