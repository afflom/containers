# Object-space resolver

Determine the next resolution action for an addressed representation under the host's permitted lookup scope.

**RES-01** A resolver operating in local scope MUST return a local miss when the requested representation is absent and MUST NOT issue a peer query for that lookup.

**RES-02** A resolver MUST refuse a locally supplied representation that fails verification against the requested κ.

**RES-03** A host MAY enable federated resolution. After a local miss, peer lookup requires authorization for that query and peer.

**RES-04** For an application/json member Prism, the resolver MUST derive its κ label using the pinned UOR-ADDR JSON realization and its BLAKE3 axis.

**RES-05** Local resolution MUST select a member of the requested revision and verify its stored representation and κ label before returning its document. A local miss MUST leave the workspace and its network authority unchanged.

**RES-06** A block MUST be a canonical DAG-CBOR map containing data as a byte string and optionally next as a CIDv1 DAG-CBOR BLAKE3-256 link. Its κ MUST be BLAKE3-256 over the complete encoded map. The resolver MUST verify the bytes before use. The payload MUST contain at most 262144 octets and MUST be nonempty if next is present.

**RES-07** Public resolution MUST require an explicit public scope and host network authority. It MUST verify the requested κ before retaining or using each raw block. Returned provider addresses MUST pass current destination policy and network-scope checks before connection. Local resolution MUST remain offline.

## Controller implementation

- RES-01 (bound) · `resolve_prism`. Local lookup is scoped to a revision and uses only the local store.
- RES-02 (bound) · `resolve_prism`. Stored-object integrity and recomputation of the JSON label precede disclosure.
- RES-03 (partial) · `evaluate_object_space_resolver`, `discover_revision`, `verify_revision`, `execute_block_sequence`, `resolve_namespace`. Host configuration and the current access policy gate direct and discovered peers. Revision verification and block execution support federated misses. Named Prism lookup remains local.
- RES-04 (bound) · `get_prism_address`. The resolver uses the pinned UOR-ADDR implementation and checks its module identity.
- RES-05 (bound) · `resolve_prism`. Resolution checks the selected manifest and member identity and leaves the workspace unchanged.
- RES-06 (bound) · `put_block`, `read_block`. DAG-CBOR canonical encoding and links. Immutable insertion and verified lookup bind the complete block to κ.
- RES-07 (bound) · `verify_revision`. The resolver uses one root provider lookup for a traversal, pins each connection to its checked address, verifies TLS and admits canonical blocks by κ.

## API operations

- `get_prism_address` · Compute the UOR-ADDR JSON label for a verified member of the selected revision.
- `resolve_prism` · Resolve a local JSON member by its κ label within the selected revision and return its verified document.
- `put_block` · Store a canonical block from base64 payload octets and an optional continuation κ.
- `read_block` · Read verified canonical block bytes locally by κ.
- `resolve_namespace` · Inspect a named namespace and optional Prism at an explicit revision κ. Local scope is the default. Inspection grants no release authority.

## Object–Process Model

- Resolving requires Object Address and Resolver Policy.
- Local Store is an instrument of Resolving.
- Resolving yields Resolution Decision.
- Resolution Decision can be use, refuse, unavailable, or query peer.
- Addressing uses a Member Prism of a selected Root Revision and yields its JSON κ Label.
- Resolving uses the requested κ Label and a member of that revision. Verifying checks the stored member and recomputes its JSON κ Label. Only a match yields the document.
- A block holds payload octets and optionally the κ of its continuation. More than one block can continue at the same block.
- Resolving verifies the canonical block bytes against the requested κ. Executing consumes verified payloads in sequence.
- Public block lookup uses local closure membership and effective disclosure. Unavailable and undisclosed blocks yield the same response.
- When public resolution encounters a local miss, the resolver discovers providers of the root by CID and verifies every block from a permitted HTTPS gateway before admission. Resolution leaves the consumer revision head unchanged.
- Resolving computes BLAKE3 over the canonical block wire bytes. During revision verification the serving Run Executable decides whether the digest matches the requested κ.
- Pulling reuses verified resident blocks and resolves missing blocks only within the permitted scope. The image revision κ determines the closure.
- Resolve release, proposal, policy, predecessor, signature bundles and revision closure by κ. Keep gateway origins separate from object identity.
- Namespace inspection verifies the requested revision κ, manifest, namespace policy and selected member. It neither installs an executable nor advances a channel.

## Block sequences

A DAG-CBOR block carries payload bytes and may carry its continuation as a CIDv1 dag-cbor blake3-256 link. Its address covers both fields. The maximum payload is 262144 octets.

[UML class model](models/block-sequence/classes.puml)

# object-space-resolver Specification

<!-- Generated by Prism from prism/spec.json. Change the app through your agent with /prism, not by editing this file. -->

## Purpose

Object-space resolver: Determine the next resolution action for an addressed representation under the host's permitted lookup scope.

## Requirements

### Requirement: Never querypeer when scope is local

The app SHALL NOT answer `querypeer` when scope is local.

Verified: to be proved by Lean for every request (INV-001, theorem `inv001Holds`).

#### Scenario: INV-001 holds

- **WHEN** the request is `match local` (an acceptance example)
- **THEN** the answer SHALL NOT be `querypeer`
- **AND** the app answers `use`, decided by REQ-001

### Requirement: Always refuse when local is mismatch

The app SHALL answer `refuse` when local is mismatch.

Verified: to be proved by Lean for every request (INV-002, theorem `inv002Holds`).

#### Scenario: INV-002 holds

- **WHEN** the request is `mismatch local` (an acceptance example)
- **THEN** the answer SHALL be `refuse`
- **AND** the app answers `refuse`, decided by REQ-002

### Requirement: Always use when local is match

The app SHALL answer `use` when local is match.

Verified: to be proved by Lean for every request (INV-003, theorem `inv003Holds`).

#### Scenario: INV-003 holds

- **WHEN** the request is `match local` (an acceptance example)
- **THEN** the answer SHALL be `use`
- **AND** the app answers `use`, decided by REQ-001

### Requirement: Always unavailable when local is absent and scope is local

The app SHALL answer `unavailable` when local is absent and scope is local.

Verified: to be proved by Lean for every request (INV-004, theorem `inv004Holds`).

#### Scenario: INV-004 holds

- **WHEN** the request is `absent local` (an acceptance example)
- **THEN** the answer SHALL be `unavailable`
- **AND** the app answers `unavailable`, decided by the fallback

### Requirement: REQ-001 use when local is match

The app SHALL answer `use` when local is match, because The requested representation is present and verified.

Verified: tested by the acceptance vectors (`rule1`).

#### Scenario: REQ-001 decides

- **WHEN** the request is `match local` (an acceptance example)
- **THEN** the answer SHALL be `use`, decided by REQ-001

### Requirement: REQ-002 refuse when local is mismatch

The app SHALL answer `refuse` when local is mismatch and no earlier rule matches, because The resident bytes fail identity verification.

Verified: tested by the acceptance vectors (`rule2`).

#### Scenario: REQ-002 decides

- **WHEN** the request is `mismatch local` (an acceptance example)
- **THEN** the answer SHALL be `refuse`, decided by REQ-002

### Requirement: REQ-003 querypeer when local is absent and scope is federated

The app SHALL answer `querypeer` when local is absent and scope is federated and no earlier rule matches, because The host may query an authorized resolver peer for this object.

Verified: tested by the acceptance vectors (`rule3`).

#### Scenario: REQ-003 decides

- **WHEN** the request is `absent federated` (an acceptance example)
- **THEN** the answer SHALL be `querypeer`, decided by REQ-003

### Requirement: REQ-004 querypeer when local is absent and scope is public

The app SHALL answer `querypeer` when local is absent and scope is public and no earlier rule matches, because Public scope permits lookup of an advertised raw gateway after a local miss.

Verified: tested by the acceptance vectors (`rule4`).

#### Scenario: REQ-004 decides

- **WHEN** the request is `absent public`
- **THEN** the answer SHALL be `querypeer`, decided by REQ-004

### Requirement: Otherwise unavailable

The app SHALL answer `unavailable` when no rule matches.

Verified: tested by the acceptance vectors.

#### Scenario: No rule matches

- **WHEN** the request is `absent local` (an acceptance example)
- **THEN** the answer SHALL be `unavailable`

### Requirement: Request and answers

The app SHALL read one request as one line of 2 fields separated by single spaces, in this order, and SHALL answer exactly one of `use`, `refuse`, `unavailable`, `querypeer`, or `invalid` for anything else.

| Field | Accepts | Means |
| --- | --- | --- |
| `local` | `match`, `mismatch`, `absent` | Observation from the local store for the requested representation: verified match, failed identity verification, or absence. |
| `scope` | `local`, `federated`, `public` | Effective lookup scope for this object. Local confines lookup to the local store. Federated permits a query to a peer authorized for this lookup. Public permits policy-controlled HTTPS block retrieval after provider discovery. |

| Answer | Means |
| --- | --- |
| `use` | Use the locally verified representation. |
| `refuse` | Refuse the representation after failed identity verification. |
| `unavailable` | Report a miss within the permitted lookup scope. |
| `querypeer` | Request a lookup from an authorized resolver peer. |
| `invalid` | the request is malformed |

Verified: reading a request is tested, not proved.

#### Scenario: A malformed request is invalid

- **WHEN** the request is not 2 fields in this order
- **THEN** the answer SHALL be `invalid`

## Out of scope

- A miss in local scope says nothing about existence elsewhere.
- Guest network authority is independent.
- The object address and permitted peers are inputs to the surrounding resolver operation.

## Examples

- `match local` gives `use`
- `match federated` gives `use`
- `mismatch local` gives `refuse`
- `mismatch federated` gives `refuse`
- `absent local` gives `unavailable`
- `absent federated` gives `querypeer`

## What is proved and what is tested

Lean proves each property marked proved above, for every request that decodes, with no exceptions and no sampling. The proof is about `judge`, the function the WebAssembly guest runs, because both come from the same model.

The parsing of requests is tested, not proved: the acceptance vectors in the app replay through the built guest, including malformed and oversized requests.

Nothing here says the rules are the right rules. That is the part only you can judge.

## Files

- `prism/spec.json` is this spec as data.
- `src/ObjectSpaceResolver.lex.tex` is the LexLean model generated from it. It is the single source of the app.
