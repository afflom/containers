# UOR Container Specification

Determine whether the complete suite specification is eligible for emission from its verified Prism model.

**UOR-01** Changing the host’s resolver scope alone MUST preserve the authorization decision for an otherwise identical guest network request.

**UOR-02** The sole native entrypoint MUST be run. It MUST start the HTTP server bound to the specified address and port.

**UOR-03** Every external workspace read or mutation MUST go through the single HTTP API. The browser and HTTP MCP interfaces MUST dispatch to that API under the applicable grant.

**UOR-04** The generated external client MUST use HTTP MCP for workspace operations. Only the workspace API may commit authoritative mutations to the object store.

**UOR-05** After acceptance, the workspace MUST maintain the distribution intent independently of client connection lifetime. A client disconnect MUST preserve the intent.

**UOR-06** A feature mutation MUST update the root and every member as one suite revision. The workspace MUST resolve each component and its imported contracts at that revision and generate the specification and projections from the same accepted root.

**UOR-07** The workspace MUST preserve the prior accepted revision on an unresolved binding, a failed component invariant or a stale base revision. It MAY reuse evidence only for identical model, dependency and verifier inputs. Run MUST authorize apply_change under the admitted and serving revisions before the accepted root advances.

**UOR-08** Every protected operation MUST bind to the Access Control Prism. A consumer MUST enforce the applicable decision and obligations for its own operation.

**UOR-09** The root MUST select the executable representation rendered from its Run Prism. A repository projection MUST include that representation, the executable run launcher, and the inputs required to serve the selected local revision offline.

**UOR-10** The workspace MUST derive its HTTP MCP API and external client contract from the accepted root and every member Prism. Every component decision, declared public operation and normative requirement MUST be reachable through that API.

**UOR-11** Verification of a local revision MUST check the manifest identity, exact suite membership, each stored model and rendered Markdown object, and the selected executable. It MUST recompute each JSON member address and compare every recorded identity before returning a successful result.

**UOR-12** Storage, distribution and execution of a block sequence MUST identify every continuation solely by its κ. Replacing a continuation MUST give the changed entry a new κ and MUST preserve entries and tails already stored.

**UOR-13** A workspace MUST derive the revision κ from the canonical descriptor of the accepted snapshot. Given that κ it MUST verify the declared manifest, exact member set, all model and rendered objects, and the selected executable before reporting success. A verifier MUST preserve its accepted head and MUST apply the current peer policy to every remote lookup.

**UOR-14** The root MUST include the OpenTelemetry component. For a recorded verification, the controller MUST distinguish the executing workspace revision and dispatch executable from the revision it verified. A trace or parent supplied by a caller MUST NOT grant authority.

**UOR-15** The descriptor, manifest and root declaration MUST agree on target membership independently of the serving revision.

**UOR-16** The Container Engine MUST accept the image revision κ as the execution input, verify its closure, select its declared executable and verify platform compatibility and authority before executing it. The release API image and a pulled image MUST follow the same execution contract.

## Controller implementation

- UOR-01 (bound) · `evaluate_guest_network_authority`, `evaluate_object_space_resolver`. Guest and resolver decisions consume independent model inputs.
- UOR-02 (bound) · `get_workspace`. The native run launcher supplies address and port to the server started by WASM.
- UOR-03 (bound) · `get_specification`, `get_executable`. Browser reads and MCP calls use the shared controller under the effective grant.
- UOR-04 (bound) · `apply_change`. The external client submits changes through HTTP MCP. The workspace store commits the accepted revision.
- UOR-05 (bound) · `request_pin`, `get_pin`. The workspace owns accepted intent independently of the client session.
- UOR-06 (bound) · `apply_change`, `get_projection`, `verify_revision`. A candidate includes every member at one revision with checked import references and generated representations.
- UOR-07 (bound) · `apply_change`. Commit checks the base revision, bindings and component invariants. Cached renders bind the model, its imported sources, declared component dependencies and the running renderer and builder. The generated mutation program consumes the authenticated grant and current-base fact and refuses unfulfillable obligations. The store rechecks authority at the atomic root update.
- UOR-08 (bound) · `apply_change`, `execute_block_sequence`, `publish_release`, `read_block`. Selected policy decisions and obligations bind protected effects. Public block reads enforce the admitted and current policies at response commit.
- UOR-09 (bound) · `get_projection`, `get_executable`. Offline startup uses the launcher, host inputs and exact executable in the repository projection.
- UOR-10 (bound) · `get_workspace`, `get_prism`. The controller composes the tool catalog and per-requirement bindings from the complete suite.
- UOR-11 (bound) · `verify_revision`. The local verification operation checks exact membership and each declared stored representation.
- UOR-12 (bound) · `put_block`, `read_block`, `execute_block_sequence`. The resolver and Run bindings share one immutable block store and one block decoder.
- UOR-13 (bound) · `verify_revision`. Local and peer verification compare all snapshot objects against the same manifest and resolve each sequence by κ.
- UOR-14 (bound) · `verify_revision`, `evaluate_otel`. The generated suite checks the tracing profile, and the server span records the active revision, dispatch executable κ and successfully verified revision κ.
- UOR-15 (bound) · `verify_revision`. Run verifies the served or historical target. A manifest that predates the optional JSON κ uses its existing model identity.
- UOR-16 (partial) · `verify_revision`, `get_executable`, `execute_block_sequence`. Verification and executable-block dispatch exist. A common image-by-revision execution operation and platform compatibility check remain open.

## API operations

- `apply_change` · Commit a proposed suite change against its expected revision.
- `get_prism` · Resolve the complete component model at a revision.
- `get_projection` · Render the workspace media from a revision.
- `get_specification` · Read the specification rendered from the root and its components.
- `get_workspace` · Read the accepted revision, running executable, and complete API feature index.
- `verify_revision` · Verify a local revision and report its κ, or traverse a supplied revision κ locally or through an authorized peer. An optional revision asserts the expected manifest identity. With public scope, discover HTTP gateway providers from the root κ and verify each fetched block.

## Object–Process Model

- Resolver Policy and Effective Guest Grant are distinct objects.
- Resolving requires Resolver Policy. Authorizing requires Effective Guest Grant.
- Resolving yields Resolution Decision. Authorizing yields Access Decision.
- Starting uses Address and Port and changes HTTP Server from stopped to listening.
- Workspace API exposes Browser Interface and HTTP MCP Interface. External Client uses HTTP MCP Interface.
- Recording uses Workspace API and changes Object Store. Maintaining requires recorded Retention Intent and uses Distribution Authority.
- Mutating consumes a proposed feature change and uses the current Suite Revision.
- Composing relates each Component Prism to its imported contracts and yields the complete candidate Suite Revision.
- Acceptance changes the current Suite Revision atomically. Rendering uses the accepted Suite Revision.
- Submitting uses Expected Revision and Proposed Documents and yields Change Request.
- Resolving transforms a permitted Change Request into a candidate suite revision.
- Committing changes the accepted Root Revision only when the candidate is valid and the expected root is current.
- Refusing preserves the accepted Root Revision. Committing preserves the Running Server’s Startup Revision.
- Generating reads the parameter roles and types from the Apply Change model and yields the HTTP MCP schema and client contract.
- Verifying uses isolated projections of the accepted revision and compares the generated contract, running operation, client pin, and change receipt.
- Composing requires the accepted Root Prism and every member Prism and yields the Workspace API.
- Accepting a suite revision changes the Active API. Starting determines the Startup Revision of the listening process.
- Verifying a Local Revision uses its Manifest, Member Models, Specification Media and Selected Executable. Verifying yields the identities of the checked objects.
- Revision verification starts at the revision κ and consumes the manifest, each declared model and rendering, and the selected executable. Verification leaves the accepted revision unchanged.
- Mutation compares the expected base with the current accepted revision. A change derives the next revision κ while retaining the κ links of unchanged member representations.
- The root contains the OpenTelemetry Prism. Recording observes an operation under its applicable access decision and yields a trace block without advancing the root revision.
- Acceptance creates the revision. Run activation determines which accepted revision serves requests.
- Revision Verifying consumes a Target Block Sequence. The Resolver supplies verified wire bytes. The admitted Run Executable decides κ equality and canonical sequence layout as each block arrives.
- Manifest Verifying consumes the target manifest, closure descriptor and root declaration. The admitted Run Executable decides exact membership, member naming, executable binding and equality of manifest digests.
- A public read retains its admitted implementation. Releasing bytes also requires the policy of the revision serving at response commit.
- Changing the Access Control Prism can change the Run Executable even when the Run Prism document is unchanged.
- Change Authorization consumes the authenticated grant and the expected revision match. The admitted and serving Run programs authorize the transition before Object Storage advances the accepted root.
- An Image is identified by its revision κ. Its closure contains the selected executable and the platform binding needed to start it.
- Pulling transforms a requested Image into an available Image by resolving its closure within the permitted scope. A complete local closure satisfies Pulling offline. Pinning records a separate retention intent.
- Executing consumes an image revision κ, verifies its closure, and selects the executable declared by that image. The Container Engine starts the verified executable under its effective grant.
- The Platform starts the Containers API image through run. After startup the API consumes inputs and produces outputs with zero calls from the API to its host.
- The Containers specification and API are released in uor/containers. The namespace publishes through independently operated public IPFS gateways. Mirrors may reproduce a signed release from its κ.
- A Release binds a verified revision to immutable IPFS artifacts. A namespace declares its Channels. A Channel selects a Release through its accepted Promotion. Preparing or signing a Proposal preserves the current channel head.
- The agent and Manager instantiate the revision-selected Containers API. Namespace inspection consumes an explicit namespace and revision κ. A mirror can deliver the Manager bytes. The origin of those bytes confers no namespace authority.
- The HTTP MCP controller delegates a mutation to the local Containers API. Accepting a local change binds its requester in the revision manifest. Submitting the resulting proposal records a namespace request independently of signing or publication.
- The ordinary browser management interface consumes the namespace HTTP MCP signing service for enrollment and approval. The namespace advances a channel only after the Release Authority verifies promotion and Distribution verifies publication.

## Changing an accepted revision

- proposed → refused when permission denied. Effect: retain accepted root.
- proposed → refused when base is stale. Effect: retain accepted root.
- proposed → resolving when authority permits and base matches. Effect: resolve candidate members and bindings.
- resolving → refused when binding or invariant fails. Effect: retain accepted root.
- resolving → accepted when candidate identical. Effect: return existing revision.
- resolving → accepted when candidate valid and root swap succeeds. Effect: return committed revision.
- resolving → refused when root advanced concurrently. Effect: preserve winning revision.

[Class model](models/apply_change/classes.puml) · [State model](models/apply_change/states.puml) · [Sequence model](models/apply_change/sequence.puml)

## Revision identity and closure

The κ of the canonical uor/containers/revision/1 DAG-CBOR descriptor, wrapped in the resolver’s deterministic block sequence.

- executable — CID of the selected WASM byte sequence
- kind — uor/containers/revision/1
- manifest — CID of canonical DAG-CBOR accepted manifest
- markdown — UTF-8
- members — exact map by name to model and markdown CIDs
- model — DAG-CBOR Prism document
- sequence — Use 262144-octet payloads counted from the end, with a possibly shorter first payload. The empty stream is a single terminal block.

The manifest records provenance. Ancestry, standards documents, DHT discovery and retention evidence are outside the verified revision snapshot.

[Revision class model](models/revision/classes.puml) · [Verification sequence](models/revision/sequence.puml)

## Specification coverage

- client and API — Every member contributes its decision model, operation bindings and traceable requirements to the API. apply_change is typed by its operation model. Cross-standard conformance evidence is partial.
- computation and platforms — Partial: Run binds core WASM. Complete host ABI and platform conformance.
- distribution, transport and federation — The API owns a private Kademlia provider-record federation over HTTP MCP. Local operation remains offline. Until-release retention, authorized peer repair, advertisement and lookup are implemented. Private routing renewal and finite leases remain open. The public HTTPS MCP binding serves explicitly disclosed closures without shared credentials. Public provider lookup implements IPFS Delegated Routing V1 over HTTPS. Public IPNI advertisement and raw HTTPS retrieval bind disclosed closures. Native Amino routing and independent retention evidence remain open.
- identity and object storage — Revision and executable identities are κ roots. The API verifies the snapshot closure and records provider acknowledgements in its private federation. Ancestry closure and independently verifiable third-party retention evidence remain open.
- identity and releases — The namespace principal κ persists across provider changes. Release candidates include a self-contained client, specification, namespace policy and management console. Publication requires a namespace workload credential, an independent namespace-policy pin, IPFS retention and two verified public gateways.
- identity, policy and access control — The selected local XACML policy governs modeled host operations. The enforcement point checks the authenticated grant, applicable decision and mandatory obligations before the effect. General XACML engine conformance is outside the implemented profile.
- logging and monitoring — OpenTelemetry is a member Prism. Operator verification traces bind Run dispatch, access decisions and verified revision identity to a κ-addressed OTLP/JSON document. Metrics, logs and network export remain open.
- orchestration and lifecycle — Open: bind orchestration and lifecycle obligations to existing standards and owning Prisms.
- security and threats — Partial: reconcile component threat models across the suite and bind mitigations to requirements.

## Imported publications

- [bcp14.2119](https://www.rfc-editor.org/rfc/rfc2119.txt) · RFC 2119
- [bcp14.8174](https://www.rfc-editor.org/rfc/rfc8174.txt) · RFC 8174
- [dht.routing](https://specs.ipfs.tech/routing/kad-dht/) · IPFS Kademlia DHT, 2025-11-20
- [ipfs.gateway.raw](https://specs.ipfs.tech/http-gateways/trustless-gateway/) · Trustless Gateway, 2026-03-05, raw block profile
- [ipfs.http-routing](https://specs.ipfs.tech/routing/http-routing-v1/) · Delegated Routing V1 HTTP API, 2026-07-29
- [ipld.dag-cbor](https://ipld.io/specs/codecs/dag-cbor/spec/) · DAG-CBOR specification
- [ipni.advertisement](https://github.com/ipni/specs/blob/main/IPNI.md) · IPNI advertisement and direct announce specification
- [ipni.http-provider](https://github.com/ipni/specs/blob/main/IPNI_HTTP_PROVIDER.md) · IPNI HTTP Provider, work in progress
- [json.jcs](https://www.rfc-editor.org/rfc/rfc8785.txt) · RFC 8785
- [json.schema](https://unpkg.com/ajv@8.17.1/dist/refs/json-schema-2020-12/schema.json) · Draft 2020-12
- [mcp.http](https://raw.githubusercontent.com/modelcontextprotocol/modelcontextprotocol/2025-11-25/docs/specification/2025-11-25/basic/transports.mdx) · 2025-11-25
- [mcp.tools](https://raw.githubusercontent.com/modelcontextprotocol/modelcontextprotocol/2025-11-25/schema/2025-11-25/schema.json) · 2025-11-25
- [mcp.trace-context](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/seps/414-request-meta.md) · MCP SEP-414, final
- [otel.otlp](https://opentelemetry.io/docs/specs/otlp/) · OpenTelemetry Protocol 1.12.0
- [otel.trace](https://opentelemetry.io/docs/specs/otel/trace/api/) · OpenTelemetry Tracing API
- [pinning](https://raw.githubusercontent.com/ipfs/pinning-services-api-spec/v1.0.0/ipfs-pinning-service.yaml) · 1.0.0
- [sigstore.bundle](https://docs.sigstore.dev/about/bundle/) · Sigstore bundle format, accessed 2026-12-09
- [sigstore.fulcio](https://docs.sigstore.dev/certificate_authority/overview/) · Fulcio overview, accessed 2026-12-09
- [tuf.root](https://theupdateframework.github.io/specification/v1.0.34/) · TUF 1.0.34
- [uor.addr.json](https://raw.githubusercontent.com/UOR-Foundation/uor-addr/v0.4.0/CONFORMANCE.md) · UOR-ADDR v0.4.0
- [w3c.trace-context](https://www.w3.org/TR/trace-context/) · W3C Trace Context Level 1, 2021-11-23
- [wasm.core](https://www.w3.org/TR/2019/REC-wasm-core-1-20191205/) · W3C Recommendation, 2019-12-05, baseline host-import constructs
- [xacml.core](https://docs.oasis-open.org/xacml/3.0/xacml-3.0-core-spec-os-en.html) · OASIS Standard, 2013-01-22
- [xacml.schema](https://docs.oasis-open.org/xacml/3.0/xacml-core-v3-schema-wd-17.xsd) · OASIS XACML 3.0 Core, normative schema

# uor-containers Specification

<!-- Generated by Prism from prism/spec.json. Change the app through your agent with /prism, not by editing this file. -->

## Purpose

UOR Container Specification: Determine whether the complete suite specification is eligible for emission from its verified Prism model.

## Requirements

### Requirement: Always pending when suite is pending

The app SHALL answer `pending` when suite is pending.

Verified: to be proved by Lean for every request (INV-001, theorem `inv001Holds`).

#### Scenario: INV-001 holds

- **WHEN** the request is `pending verified verified verified pending verified` (an acceptance example)
- **THEN** the answer SHALL be `pending`
- **AND** the app answers `pending`, decided by the fallback

### Requirement: Always pending when members is pending

The app SHALL answer `pending` when members is pending.

Verified: to be proved by Lean for every request (INV-002, theorem `inv002Holds`).

#### Scenario: INV-002 holds

- **WHEN** the request is `verified pending verified verified pending verified` (an acceptance example)
- **THEN** the answer SHALL be `pending`
- **AND** the app answers `pending`, decided by the fallback

### Requirement: Always pending when composition is pending

The app SHALL answer `pending` when composition is pending.

Verified: to be proved by Lean for every request (INV-003, theorem `inv003Holds`).

#### Scenario: INV-003 holds

- **WHEN** the request is `verified verified pending verified pending verified` (an acceptance example)
- **THEN** the answer SHALL be `pending`
- **AND** the app answers `pending`, decided by the fallback

### Requirement: Always pending when wording is pending

The app SHALL answer `pending` when wording is pending.

Verified: to be proved by Lean for every request (INV-004, theorem `inv004Holds`).

#### Scenario: INV-004 holds

- **WHEN** the request is `verified verified verified pending pending verified` (an acceptance example)
- **THEN** the answer SHALL be `pending`
- **AND** the app answers `pending`, decided by the fallback

### Requirement: Always pending when access is pending

The app SHALL answer `pending` when access is pending.

Verified: to be proved by Lean for every request (INV-005, theorem `inv005Holds`).

#### Scenario: INV-005 holds

- **WHEN** the request is `verified verified verified verified pending verified` (an acceptance example)
- **THEN** the answer SHALL be `pending`
- **AND** the app answers `pending`, decided by the fallback

### Requirement: Always pending when sources is pending

The app SHALL answer `pending` when sources is pending.

Verified: to be proved by Lean for every request (INV-006, theorem `inv006Holds`).

#### Scenario: INV-006 holds

- **WHEN** the request is `verified verified verified verified pending pending` (an acceptance example)
- **THEN** the answer SHALL be `pending`
- **AND** the app answers `pending`, decided by the fallback

### Requirement: REQ-001 eligible when suite is verified and members is verified and composition is verified and wording is verified and access is verified and sources is verified

The app SHALL answer `eligible` when suite is verified and members is verified and composition is verified and wording is verified and access is verified and sources is verified, because The suite and every component have complete facets and verified features, the component contracts compose, and the emitted normative wording conforms to RFC 2119 as updated by RFC 8174.

Verified: tested by the acceptance vectors (`rule1`).

#### Scenario: REQ-001 decides

- **WHEN** the request is `verified verified verified verified verified verified` (an acceptance example)
- **THEN** the answer SHALL be `eligible`, decided by REQ-001

### Requirement: Otherwise pending

The app SHALL answer `pending` when no rule matches.

Verified: tested by the acceptance vectors.

#### Scenario: No rule matches

- **WHEN** the request is `verified verified verified verified pending verified` (an acceptance example)
- **THEN** the answer SHALL be `pending`

### Requirement: Request and answers

The app SHALL read one request as one line of 6 fields separated by single spaces, in this order, and SHALL answer exactly one of `eligible`, `pending`, or `invalid` for anything else.

| Field | Accepts | Means |
| --- | --- | --- |
| `suite` | `verified`, `pending` |  |
| `members` | `verified`, `pending` |  |
| `composition` | `verified`, `pending` |  |
| `wording` | `verified`, `pending` |  |
| `access` | `verified`, `pending` |  |
| `sources` | `verified`, `pending` |  |

| Answer | Means |
| --- | --- |
| `eligible` |  |
| `pending` |  |
| `invalid` | the request is malformed |

Verified: reading a request is tested, not proved.

#### Scenario: A malformed request is invalid

- **WHEN** the request is not 6 fields in this order
- **THEN** the answer SHALL be `invalid`

## Out of scope

- The release decision consumes evidence for suite, members, composition, wording and workspace access.

## Examples

- `verified verified verified verified pending verified` gives `pending`
- `verified verified verified verified pending pending` gives `pending`
- `verified verified verified verified verified verified` gives `eligible`
- `verified verified verified verified verified pending` gives `pending`
- `verified verified verified pending pending verified` gives `pending`
- `verified verified verified pending pending pending` gives `pending`
- `verified verified verified pending verified verified` gives `pending`
- `verified verified verified pending verified pending` gives `pending`
- `verified verified pending verified pending verified` gives `pending`
- `verified verified pending verified pending pending` gives `pending`
- `verified verified pending verified verified verified` gives `pending`
- `verified verified pending verified verified pending` gives `pending`
- `verified verified pending pending pending verified` gives `pending`
- `verified verified pending pending pending pending` gives `pending`
- `verified verified pending pending verified verified` gives `pending`
- `verified verified pending pending verified pending` gives `pending`
- `verified pending verified verified pending verified` gives `pending`
- `verified pending verified verified pending pending` gives `pending`
- `verified pending verified verified verified verified` gives `pending`
- `verified pending verified verified verified pending` gives `pending`
- `verified pending verified pending pending verified` gives `pending`
- `verified pending verified pending pending pending` gives `pending`
- `verified pending verified pending verified verified` gives `pending`
- `verified pending verified pending verified pending` gives `pending`
- `verified pending pending verified pending verified` gives `pending`
- `verified pending pending verified pending pending` gives `pending`
- `verified pending pending verified verified verified` gives `pending`
- `verified pending pending verified verified pending` gives `pending`
- `verified pending pending pending pending verified` gives `pending`
- `verified pending pending pending pending pending` gives `pending`
- `verified pending pending pending verified verified` gives `pending`
- `verified pending pending pending verified pending` gives `pending`
- `pending verified verified verified pending verified` gives `pending`
- `pending verified verified verified pending pending` gives `pending`
- `pending verified verified verified verified verified` gives `pending`
- `pending verified verified verified verified pending` gives `pending`
- `pending verified verified pending pending verified` gives `pending`
- `pending verified verified pending pending pending` gives `pending`
- `pending verified verified pending verified verified` gives `pending`
- `pending verified verified pending verified pending` gives `pending`
- `pending verified pending verified pending verified` gives `pending`
- `pending verified pending verified pending pending` gives `pending`
- `pending verified pending verified verified verified` gives `pending`
- `pending verified pending verified verified pending` gives `pending`
- `pending verified pending pending pending verified` gives `pending`
- `pending verified pending pending pending pending` gives `pending`
- `pending verified pending pending verified verified` gives `pending`
- `pending verified pending pending verified pending` gives `pending`
- `pending pending verified verified pending verified` gives `pending`
- `pending pending verified verified pending pending` gives `pending`
- `pending pending verified verified verified verified` gives `pending`
- `pending pending verified verified verified pending` gives `pending`
- `pending pending verified pending pending verified` gives `pending`
- `pending pending verified pending pending pending` gives `pending`
- `pending pending verified pending verified verified` gives `pending`
- `pending pending verified pending verified pending` gives `pending`
- `pending pending pending verified pending verified` gives `pending`
- `pending pending pending verified pending pending` gives `pending`
- `pending pending pending verified verified verified` gives `pending`
- `pending pending pending verified verified pending` gives `pending`
- `pending pending pending pending pending verified` gives `pending`
- `pending pending pending pending pending pending` gives `pending`
- `pending pending pending pending verified verified` gives `pending`
- `pending pending pending pending verified pending` gives `pending`

## What is proved and what is tested

Lean proves each property marked proved above, for every request that decodes, with no exceptions and no sampling. The proof is about `judge`, the function the WebAssembly guest runs, because both come from the same model.

The parsing of requests is tested, not proved: the acceptance vectors in the app replay through the built guest, including malformed and oversized requests.

Nothing here says the rules are the right rules. That is the part only you can judge.

## Files

- `prism/spec.json` is this spec as data.
- `src/UorContainers.lex.tex` is the LexLean model generated from it. It is the single source of the app.
