# Registry namespace release authority

Evaluate eligibility to promote a release from already verified observations in the explicitly bound namespace.

**AUTH-01** Every release mutation MUST resolve an explicitly bound namespace and its trusted root. A mirror location MUST NOT supply a default namespace or release authority.

**AUTH-02** An eligible principal MUST sign the exact v2 transition using a credential active at the signed binding head. Trust policy changes MUST preserve authenticated root continuity.

**AUTH-03** A recipient MUST verify the principal signature, binding history, proposer attestation and expected predecessor. Conflicting successors MUST preserve the last trusted checkpoint.

**AUTH-04** The publishing worker MUST use the accepted principal signature as channel authority. Retries MUST preserve its signed bytes and report publication only after independent readback.

**AUTH-05** Proposal submission and channel authorization MUST use distinct signing purposes. Verify both signatures under the pinned policy before publication.

## Controller implementation

- AUTH-01 (partial) · `evaluate_release_authority`. The decision model refuses absent or mismatched namespaces. Enforcement on all existing mutation routes remains open.
- AUTH-02 (partial) · `evaluate_release_authority`, `begin_release_signing`, `submit_release_signature`, `deploy_approved_release`, `get_release_status`. Session and admission check the signed binding. Authenticated production root rotation remains unqualified.
- AUTH-03 (partial) · `evaluate_release_authority`, `begin_release_signing`, `submit_release_signature`, `deploy_approved_release`, `get_release_status`. The recipient and publisher replay the same public transition verifier. Public gateway observations require a configured live channel.
- AUTH-04 (partial) · `evaluate_release_authority`, `begin_release_signing`, `submit_release_signature`, `deploy_approved_release`, `get_release_status`. The publisher verifies the admitted principal bundle and records the channel only after independent readback. Production publication remains unobserved.
- AUTH-05 (partial) · `prepare_release_proposal`, `evaluate_release_authority`, `list_release_proposals`, `begin_release_signing`, `submit_release_signature`, `deploy_approved_release`, `get_release_status`. Proposer evidence and maintainer transition evidence are verified over separate immutable statements.

## API operations

- `prepare_release_proposal` · Prepare a proposal and its proposer statement. Approval bytes become available from get_release_status once the proposer and the maintainer binding are present.
- `build_release_candidate` · Build release candidate within the selected Containers workspace.
- `get_release_status` · Get release status within the selected Containers workspace. Request signing evidence to verify the exact reviewed proposal and proposer bundle before approval.
- `begin_release_signing` · Begin release signing within the selected Containers workspace.
- `finish_release_signing` · Finish release signing within the selected Containers workspace.
- `submit_release_signature` · Submit release signature within the selected Containers workspace.
- `list_release_proposals` · List submitted proposals and explicitly shared prepared candidates for review, with their actual signature and channel states.
- `export_release_approval` · Read the historical principal evidence and keyless approval for one proposal. The publisher independently verifies and admits this evidence.

## Object–Process Model

- A Registry Namespace has an independently authenticated Trust Root. The Trust Root governs a Release Policy.
- Distributing makes these objects retrievable. Verifying replays the decision from the trusted root and retained evidence.
- Publishing consumes the verified Promotion and independent public Gateway observations. Losing redundancy changes Distribution Status to degraded and initiates repair.
- An operator can share a prepared candidate for public review. Sharing preserves the prepared state. Only a verified proposer-purpose signature makes a proposal eligible for maintainer approval.
- The proposal binds its requester statement and derived model changes through its release manifest. The verified proposer identity attests to the statement. Maintainer approval targets the same proposal κ.
- Namespace gateway bindings supply read routes. Availability of the released bytes at each route is a separate observation. A configured gateway grants no release authority.
- Verify the principal and binding head at signature admission. The keyless credential must be active at that head and the principal must be eligible under the independently selected policy.
- The eligible namespace principal keylessly authorizes the exact channel transition. The publishing worker can retry the accepted transition. Any changed signed field requires a new signature.
- Bind the complete transition at the start of the OIDC session and recheck it when accepting the bundle.
- A publisher claims a single successor for a predecessor. A recipient advances from a trusted checkpoint or genesis only after matching independent gateway observations. A historical proof authenticates the recorded transition without asserting global freshness.
- The principal authorizes uor.release.channel-transition.v2 with these signed fields in order: type, namespace, policy, channel, expectedPredecessor, proposal, release, revision, proposerAttestation, principal, bindingHead.
- UTF-8 compact JSON in the declared field order; the genesis predecessor is JSON null. κ values address the exact bytes.
- Replay genesis grant, predecessor links, credential changes and their purpose-specific keyless proofs through the signed binding head. Historical validity is evaluated at that head.
- The Console begins at the independently pinned policy checkpoint or genesis and retains its verified head during the session. A fresh session replays earlier same-policy transitions by κ. Incomplete ancestry, conflict, or unavailable evidence does not advance the checkpoint. A cross-policy checkpoint requires independently authenticated continuity.
- Prepared proposals under a prior policy retain their original policy κ. A v1 approval does not authorize a v2 channel transition. Historical v1 evidence is interpreted with its pinned v1 verifier.
- The proposer workload attests only the immutable submission. The browser maintainer authorizes the channel transition. A public mirror opens the signing participant at its modeled HTTPS origin.
- A publishing participant configured for the signing origin sends verified proposal envelopes and imports completed binding and approval evidence. It rechecks the signed transition locally before recording approval and running the ordinary DHT publication worker.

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
