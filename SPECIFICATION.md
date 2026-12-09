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
- identity and releases — The eligible namespace principal keylessly authorizes the exact channel transition. The publishing worker can retry the accepted transition. Any changed signed field requires a new signature.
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


# UOR Containers Access Control

Expose the decision returned by the imported policy contract to the consuming Prism.

**AC-01** A consumer MUST bind the applicable imported policy or policy set and enforce its decision and obligations according to the selected enforcement profile.

**ACCESS-PUBLIC** The public grant MUST permit only MCP initialization, ping, public tool discovery and reads of disclosed blocks. It MUST NOT grant workspace or routing administration. At public block response commit the API MUST enforce the read decision and obligations of the admitted revision and the currently serving revision. A public Permit MUST include the DIST-12 obligation. Run MUST render the public read decision from the selected policy. A non-permit decision or an unfulfillable first applicable Permit MUST withhold the representation.

## Controller implementation

- AC-01 (bound) · `apply_change`, `execute_block_sequence`, `publish_release`. Current policy ID and version resolve locally. The deny-biased enforcement point checks the applicable decision and fulfills required obligations before invoking the protected effect.
- ACCESS-PUBLIC (bound) · `read_block`. The selected policy and access decision model specialize the public read WASM export. The admitted and currently serving programs each govern release.

## Applicable policy

The accepted revision selects [urn:uor:containers:workspace-access](models/access-control/policy.xml), version 1.1, with deny-biased enforcement.

## Object–Process Model

- Deciding uses the applicable Policy or Policy Set and yields Policy Decision.
- Enforcing uses Policy Decision and its applicable Obligations.
- Policy selection resolves the exact policy ID and version within the accepted Access Control Prism.
- The enforcement point evaluates the current policy using the component action and the authenticated grant. A Permit releases the effect only after all its obligations succeed.
- A distinct federation credential permits the routing exchange and reading published blocks. Each outbound call enforces the current destination policy.
- A public caller has a distinct grant. The grant permits protocol initialization, ping, discovery of public tools, and reading a block covered by an active public disclosure. Other operations require their existing grants.
- Recording a trace requires the operator grant and the current otel/record decision. Receiving a traceparent leaves all grants unchanged.
- Public Block Releasing requires a permitted read and fulfillment of the DIST-12 disclosure obligation. The admitted policy and the currently serving policy govern release.
- Selecting uses the public read operation and public grant against the ordered rules of the selected policy. An unfulfilled Permit ends selection. Rendering binds this decision to the revision executable.
- Run Rendering consumes the selected mutation rule and the Access Control decision model. A matching Permit can authorize Changing only when its obligations can be fulfilled.
- Release Authorization checks the governing policy, the proposer attestation, and the eligible principal’s transition signature at its verified binding head. The publishing worker distributes those bytes after authorization.
- The current uor/containers approval threshold is one. Only the namespace principal in its maintainer policy can approve a proposal. Namespace signing consumes the approved proposal and is a separate workload identity.
- An operator may prepare an unsigned proposal. A proposer identity confers no approval or namespace signing grant.
- The namespace principal holds approval authority. Enrolling, linking and removing OIDC-derived credentials preserves that principal.
- A local participant may review and sign. Each identity or release operation enforces its own policy. Provisioning, importing state and requesting deployment retries require the operator grant. Keyless evidence authorizes the identity or release transition.
- The MCP namespace target must agree with the active namespace for ordinary operations and with the explicit lookup namespace for inspection. Reading a pinned revision grants no mutation authority.
- A public Manager transport may carry the enumerated participant operations from opaque and gateway origins without ambient credentials. The origin grants no identity or release permission. Requests must select the active namespace explicitly.
- Only an authorized operator can initialize its requester binding or import change requests. A requester principal cannot authorize a maintainer approval or a channel promotion.

# access-control Specification

<!-- Generated by Prism from prism/spec.json. Change the app through your agent with /prism, not by editing this file. -->

## Purpose

UOR Containers Access Control: Expose the decision returned by the imported policy contract to the consuming Prism.

## Requirements

### Requirement: Always permit when decision is xacml-permit

The app SHALL answer `permit` when decision is xacml-permit.

Verified: to be proved by Lean for every request (INV-001, theorem `inv001Holds`).

#### Scenario: INV-001 holds

- **WHEN** the request is `xacml-permit` (an acceptance example)
- **THEN** the answer SHALL be `permit`
- **AND** the app answers `permit`, decided by REQ-001

### Requirement: Always deny when decision is xacml-deny

The app SHALL answer `deny` when decision is xacml-deny.

Verified: to be proved by Lean for every request (INV-002, theorem `inv002Holds`).

#### Scenario: INV-002 holds

- **WHEN** the request is `xacml-deny` (an acceptance example)
- **THEN** the answer SHALL be `deny`
- **AND** the app answers `deny`, decided by REQ-002

### Requirement: Always indeterminate when decision is xacml-indeterminate

The app SHALL answer `indeterminate` when decision is xacml-indeterminate.

Verified: to be proved by Lean for every request (INV-003, theorem `inv003Holds`).

#### Scenario: INV-003 holds

- **WHEN** the request is `xacml-indeterminate` (an acceptance example)
- **THEN** the answer SHALL be `indeterminate`
- **AND** the app answers `indeterminate`, decided by REQ-003

### Requirement: Always not-applicable when decision is xacml-notapplicable

The app SHALL answer `not-applicable` when decision is xacml-notapplicable.

Verified: to be proved by Lean for every request (INV-004, theorem `inv004Holds`).

#### Scenario: INV-004 holds

- **WHEN** the request is `xacml-notapplicable` (an acceptance example)
- **THEN** the answer SHALL be `not-applicable`
- **AND** the app answers `not-applicable`, decided by the fallback

### Requirement: REQ-001 permit when decision is xacml-permit

The app SHALL answer `permit` when decision is xacml-permit.

Verified: tested by the acceptance vectors (`rule1`).

#### Scenario: REQ-001 decides

- **WHEN** the request is `xacml-permit` (an acceptance example)
- **THEN** the answer SHALL be `permit`, decided by REQ-001

### Requirement: REQ-002 deny when decision is xacml-deny

The app SHALL answer `deny` when decision is xacml-deny and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule2`).

#### Scenario: REQ-002 decides

- **WHEN** the request is `xacml-deny` (an acceptance example)
- **THEN** the answer SHALL be `deny`, decided by REQ-002

### Requirement: REQ-003 indeterminate when decision is xacml-indeterminate

The app SHALL answer `indeterminate` when decision is xacml-indeterminate and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule3`).

#### Scenario: REQ-003 decides

- **WHEN** the request is `xacml-indeterminate` (an acceptance example)
- **THEN** the answer SHALL be `indeterminate`, decided by REQ-003

### Requirement: Otherwise not-applicable

The app SHALL answer `not-applicable` when no rule matches.

Verified: tested by the acceptance vectors.

#### Scenario: No rule matches

- **WHEN** the request is `xacml-notapplicable` (an acceptance example)
- **THEN** the answer SHALL be `not-applicable`

### Requirement: Request and answers

The app SHALL read one request as one line of 1 field separated by single spaces, in this order, and SHALL answer exactly one of `permit`, `deny`, `indeterminate`, `not-applicable`, or `invalid` for anything else.

| Field | Accepts | Means |
| --- | --- | --- |
| `decision` | `xacml-permit`, `xacml-deny`, `xacml-indeterminate`, `xacml-notapplicable` |  |

| Answer | Means |
| --- | --- |
| `permit` |  |
| `deny` |  |
| `indeterminate` |  |
| `not-applicable` |  |
| `invalid` | the request is malformed |

Verified: reading a request is tested, not proved.

#### Scenario: A malformed request is invalid

- **WHEN** the request is not 1 field in this order
- **THEN** the answer SHALL be `invalid`

## Examples

- `xacml-permit` gives `permit`
- `xacml-deny` gives `deny`
- `xacml-indeterminate` gives `indeterminate`
- `xacml-notapplicable` gives `not-applicable`

## What is proved and what is tested

Lean proves each property marked proved above, for every request that decodes, with no exceptions and no sampling. The proof is about `judge`, the function the WebAssembly guest runs, because both come from the same model.

The parsing of requests is tested, not proved: the acceptance vectors in the app replay through the built guest, including malformed and oversized requests.

Nothing here says the rules are the right rules. That is the part only you can judge.

## Files

- `prism/spec.json` is this spec as data.
- `src/AccessControl.lex.tex` is the LexLean model generated from it. It is the single source of the app.


# External Containers client

Submit one expected-revision mutation over HTTP MCP and read the generated specification at the accepted revision.

**CLIENT-01** The generated client MUST bind its operations to the root specification used to generate it.

**CLIENT-02** The external client MUST submit a change through the HTTP MCP interface and identify the expected workspace revision.

**CLIENT-03** Each release MUST distribute a client binary carrying its revision-pinned API image and complete offline startup closure through the authorized namespace distribution. A mirror MAY reproduce the verified binary.

## Controller implementation

- CLIENT-01 (bound) · `get_workspace`, `get_prism`. The external client checks member identities and the advertised contract before yielding a session.
- CLIENT-02 (bound) · `apply_change`. The generated client submits the modeled expected revision and reads accepted members back.
- CLIENT-03 (partial) · `get_projection`, `publish_release`. The mirror reproduces the v0.1.0 bootstrap binary. An authorized namespace release and its public IPFS gateway evidence remain outstanding.

## Object–Process Model

- Generating uses Client Prism and Root Specification and yields External Client.
- Submitting uses External Client, Expected Revision and Proposed Documents and yields Change Request.
- Submitting requires HTTP MCP Interface.
- A release client carries the Containers API image identified by the release revision. Its local closure supplies the input for offline startup.
- The release image contains the generated client contract, the API seed, the platform engine closure and a native launcher. Starting the binary materializes that revision locally. Connecting uses the pinned client over HTTP MCP.
- Resolve a named channel within the explicit namespace and verify its promotion before following the artifact CIDs. A pinned release can be checked offline.
- The Prism Container Platform Manager is generated for the release, public IPFS gateways and mirrors. It resolves the modeled HTTPS API and reviews the submitted proposals of its namespace. Signing a proposal authorizes the API to advance its release lifecycle.
- A published Manager renders the namespace proposal inventory from the object store. Reviewing proposals, inspecting artifacts and resolving channels are available on mirrors before connecting for signing.
- The Manager presents the requester, verified signer, comparison baseline, facet changes, and declared threat controls. A mirror displays a cached preview. Release authorization belongs to the namespace API.
- Opening the Manager instantiates the selected Run WASM and starts the API inside the browser. Local MCP requests can inspect the revision and review models. The browser can resolve and verify signed proposal packets without delegating verification to a mirror.
- The Manager carries the immutable κ blocks for its component Prisms. Browser and agent expose the same namespace inspection operation. Opening a projected Manager requires no connection to the delivery origin.
- Browser signing requests pass through the browser MCP controller. It checks the verified review against the namespace participant, starts the issuer challenge and observes the recorded identity, approval and deployment.
- The Manager presents the requester principal from the immutable proposal alongside the proposer and approver evidence. It distinguishes a received request from a signed proposal.
- An independent recipient supplies a trusted policy κ, policy bytes, channel, promotion evidence and release manifest to client/verify-transition.mjs. It verifies a historical transition without consulting a mutable channel or claiming current availability.

# client Specification

<!-- Generated by Prism from prism/spec.json. Change the app through your agent with /prism, not by editing this file. -->

## Purpose

External Containers client: Submit one expected-revision mutation over HTTP MCP and read the generated specification at the accepted revision.

## Requirements

### Requirement: Always write when event is request

The app SHALL answer `write` when event is request.

Verified: to be proved by Lean for every request (INV-001, theorem `inv001Holds`).

#### Scenario: INV-001 holds

- **WHEN** the request is `request` (an acceptance example)
- **THEN** the answer SHALL be `write`
- **AND** the app answers `write`, decided by REQ-001

### Requirement: Always read when event is receipt

The app SHALL answer `read` when event is receipt.

Verified: to be proved by Lean for every request (INV-002, theorem `inv002Holds`).

#### Scenario: INV-002 holds

- **WHEN** the request is `receipt` (an acceptance example)
- **THEN** the answer SHALL be `read`
- **AND** the app answers `read`, decided by REQ-002

### Requirement: Always generate when event is snapshot

The app SHALL answer `generate` when event is snapshot.

Verified: to be proved by Lean for every request (INV-003, theorem `inv003Holds`).

#### Scenario: INV-003 holds

- **WHEN** the request is `snapshot` (an acceptance example)
- **THEN** the answer SHALL be `generate`
- **AND** the app answers `generate`, decided by REQ-003

### Requirement: Always done when event is rendered

The app SHALL answer `done` when event is rendered.

Verified: to be proved by Lean for every request (INV-004, theorem `inv004Holds`).

#### Scenario: INV-004 holds

- **WHEN** the request is `rendered` (an acceptance example)
- **THEN** the answer SHALL be `done`
- **AND** the app answers `done`, decided by REQ-004

### Requirement: Always stop when event is refusal

The app SHALL answer `stop` when event is refusal.

Verified: to be proved by Lean for every request (INV-005, theorem `inv005Holds`).

#### Scenario: INV-005 holds

- **WHEN** the request is `refusal` (an acceptance example)
- **THEN** the answer SHALL be `stop`
- **AND** the app answers `stop`, decided by the fallback

### Requirement: Always stop when event is incomplete

The app SHALL answer `stop` when event is incomplete.

Verified: to be proved by Lean for every request (INV-006, theorem `inv006Holds`).

#### Scenario: INV-006 holds

- **WHEN** the request is `incomplete` (an acceptance example)
- **THEN** the answer SHALL be `stop`
- **AND** the app answers `stop`, decided by the fallback

### Requirement: REQ-001 write when event is request

The app SHALL answer `write` when event is request.

Verified: tested by the acceptance vectors (`rule1`).

#### Scenario: REQ-001 decides

- **WHEN** the request is `request` (an acceptance example)
- **THEN** the answer SHALL be `write`, decided by REQ-001

### Requirement: REQ-002 read when event is receipt

The app SHALL answer `read` when event is receipt and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule2`).

#### Scenario: REQ-002 decides

- **WHEN** the request is `receipt` (an acceptance example)
- **THEN** the answer SHALL be `read`, decided by REQ-002

### Requirement: REQ-003 generate when event is snapshot

The app SHALL answer `generate` when event is snapshot and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule3`).

#### Scenario: REQ-003 decides

- **WHEN** the request is `snapshot` (an acceptance example)
- **THEN** the answer SHALL be `generate`, decided by REQ-003

### Requirement: REQ-004 done when event is rendered

The app SHALL answer `done` when event is rendered and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule4`).

#### Scenario: REQ-004 decides

- **WHEN** the request is `rendered` (an acceptance example)
- **THEN** the answer SHALL be `done`, decided by REQ-004

### Requirement: Otherwise stop

The app SHALL answer `stop` when no rule matches.

Verified: tested by the acceptance vectors.

#### Scenario: No rule matches

- **WHEN** the request is `refusal` (an acceptance example)
- **THEN** the answer SHALL be `stop`

### Requirement: Request and answers

The app SHALL read one request as one line of 1 field separated by single spaces, in this order, and SHALL answer exactly one of `write`, `read`, `generate`, `done`, `stop`, or `invalid` for anything else.

| Field | Accepts | Means |
| --- | --- | --- |
| `event` | `request`, `receipt`, `snapshot`, `rendered`, `refusal`, `incomplete` |  |

| Answer | Means |
| --- | --- |
| `write` |  |
| `read` |  |
| `generate` |  |
| `done` |  |
| `stop` |  |
| `invalid` | the request is malformed |

Verified: reading a request is tested, not proved.

#### Scenario: A malformed request is invalid

- **WHEN** the request is not 1 field in this order
- **THEN** the answer SHALL be `invalid`

## Examples

- `request` gives `write`
- `receipt` gives `read`
- `snapshot` gives `generate`
- `rendered` gives `done`
- `refusal` gives `stop`
- `incomplete` gives `stop`

## What is proved and what is tested

Lean proves each property marked proved above, for every request that decodes, with no exceptions and no sampling. The proof is about `judge`, the function the WebAssembly guest runs, because both come from the same model.

The parsing of requests is tested, not proved: the acceptance vectors in the app replay through the built guest, including malformed and oversized requests.

Nothing here says the rules are the right rules. That is the part only you can judge.

## Files

- `prism/spec.json` is this spec as data.
- `src/Client.lex.tex` is the LexLean model generated from it. It is the single source of the app.


# UOR Container Distribution

Determine how the workspace submits and retains the graph of an accepted distribution intent while its external client uses HTTP MCP.

**DIST-01** The external client MUST submit the root κ, declared closure and requested retention through HTTP MCP. The workspace MUST verify the identity of every supplied or reused object before accepting evidence of its distribution.

**DIST-02** The workspace MUST have current authority for the operation and destination before it causes network traffic. Base local execution MUST work with distribution disabled. Distribution MUST preserve the accepted workspace root and guest network authority.

**DIST-03** Submission MUST make the verified closure available in the selected scope and publish routing information sufficient to locate it. Implementations MAY transfer bytes to storage participants and publish references in the DHT. The workspace MUST record admission only on a matching acknowledgement.

**DIST-04** Pin requests MUST bind the root, closure, distribution scope, retention terms and a distinguishable intent. Confirmation MUST come from an authorized retention participant or participants and cover every required object for those terms. The workspace MUST ignore stale, partial or mismatched evidence.

**DIST-05** The workspace MUST track the retention terms and the validity of discovery records separately. While retention is desired it MUST schedule renewal and republication where required, with lead time under their respective terms. Refreshing discovery alone MUST NOT extend a pin.

**DIST-06** Before reporting a pin as current, including after restart, the workspace MUST evaluate its evidence against the current time, terms and known failures. On expiry or known loss it MUST report degraded retention. When authorized and reachable, it MUST repair or resubmit missing content and obtain fresh confirmation.

**DIST-07** Retries after timeouts or restarts MUST reconcile the same intent without creating independent pins. Recovery MUST preserve or reconstruct the target, desired retention, current evidence and outstanding work. A retry of older work MUST NOT reverse a later release.

**DIST-08** Withdrawal MUST stop the current pin claim immediately. The workspace MUST reconcile release when authorized and reachable, and MUST report completion only on matching confirmation. Release MUST affect only this intent, preserving independent pins on shared objects.

**DIST-09** The workspace MUST durably record intent before acknowledging acceptance. Client disconnect MUST preserve the recorded intent and distribution state. The workspace MUST continue reconciling that intent subject to current authority and reachability.

**DIST-10** Local traversal MUST issue no peer query. On a federated miss, the API MAY query the configured content peer or discover a provider within the enabled federation. The API MUST authorize the operation and destination before each outbound request and MUST verify returned bytes against the requested κ before admission. Transport framing MUST preserve the canonical block bytes.

**DIST-11** When federation is enabled, run MUST implement advertisement, provider lookup and routing exchange inside the workspace API. Workspace mutations MUST use its modeled controller. Public transfer and index synchronization MAY render read-only media on the same HTTPS listener. Base execution MUST work offline without an external DHT client or daemon.

**DIST-12** The API MUST verify local closure before public disclosure. Unauthenticated reads MUST require current coverage by a disclosed revision. Withdrawal and expiry MUST stop subsequent reads covered solely by that disclosure. Publication MUST preserve the workspace head, pin evidence and routing state. Immediately before committing a public MCP block response or raw GET or HEAD response, the API MUST re-evaluate coverage using current disclosure records and the current time. When no covering disclosure remains, it MUST withhold the representation and its success metadata.

**DIST-13** Public provider lookup MUST require an explicit public scope and current authority for the configured HTTPS router. The API MUST preserve the revision block identity in the CID query, omit workspace credentials, and keep returned observations separate from disclosure and retention evidence.

**DIST-14** Public advertisement MUST bind the signed provider identity, active disclosure and verified closure to the transfer protocol served by this API. The API MUST persist the head before announcing, enforce current destination policy on each attempt, retry pending submission and publish a removal when the enrolled disclosure ends. Ingest acknowledgment MUST NOT count as independent discoverability or retention evidence.

**DIST-15** The Registry MUST resolve an image closure by revision κ within the permitted scope. A complete local closure MUST be usable offline. Pulling MUST preserve retention intent.

**DIST-16** Publication MUST verify release availability through at least two independent public IPFS gateway operators. The namespace MUST report degraded availability and initiate repair if that minimum is lost.

**DIST-17** A public mirror MUST derive every release link and download target from the published namespace promotion and resolve the corresponding artifact through IPFS. Without a verified publication it MUST omit those links and download controls.

**DIST-18** Each release MUST include the management console in the signed manifest and verify its bytes at independent public IPFS gateways before channel advancement.

**DIST-19** The API MUST render identical enrollment signing bytes for the console, static mirrors and the IPFS directory. Enrollment media MUST exclude device sessions, private keys and bearer credentials.

## Controller implementation

- DIST-01 (partial) · `request_pin`, `verify_revision`, `advertise_revision`. Pin requests identify the revision closure and retention terms. Advertisement verifies the complete local closure and records matching routing acknowledgements. Finite retention terms remain open.
- DIST-02 (partial) · `request_pin`, `evaluate_distribution`, `advertise_revision`, `discover_revision`, `dht_exchange`. Local execution and local retention run offline. Direct retrieval and private federation publication, callback and lookup enforce the current operation and destination policy. Guest network authority remains independent.
- DIST-03 (bound) · `advertise_revision`, `discover_revision`, `dht_exchange`. The private MCP federation publishes a verified revision and records admission only after receiving the matching acknowledgement from its routing participants.
- DIST-04 (partial) · `request_pin`, `get_pin`. The receiving workspace confirms only after verifying the entire revision locally. Observations bind the intent, scope, terms, participant, revision and block count. External participant receipt validation remains open.
- DIST-05 (partial) · `get_pin`, `advertise_revision`. The IPNI publisher retries pending submissions after restart and reannounces its head at the modeled interval, without changing retention evidence. Finite leases and private routing renewal remain open.
- DIST-06 (partial) · `get_pin`. Current status rechecks local closure, including after restart. Missing blocks degrade a confirmed intent and federated maintenance can repair them. Finite expiry and corrupt-block replacement remain open.
- DIST-07 (partial) · `request_pin`, `get_pin`, `release_pin`. The immutable intent and withdrawal marker govern retries and restart. External provider request correlation remains open.
- DIST-08 (partial) · `release_pin`, `get_pin`. Local participant withdrawal terminates one intent, including in-flight repair. External provider release acknowledgement remains open.
- DIST-09 (bound) · `request_pin`, `get_pin`. A durable enrolled intent survives MCP disconnect. The participant resumes eligible reconciliation at startup and checks current authority before outbound effects.
- DIST-10 (bound) · `execute_block_sequence`, `discover_revision`, `verify_revision`. A configured content peer takes precedence. Otherwise the enabled private federation supplies candidate providers over /mcp. Closure traversal verifies each received block and can reuse the verified local copy offline.
- DIST-11 (bound) · `advertise_revision`, `discover_revision`, `dht_exchange`. The generated controller handles all three operations in process through /mcp. Every outgoing request uses the current federation policy.
- DIST-12 (bound) · `set_public_revision`, `get_public_revision`, `read_block`. Public MCP, raw GET and HEAD recheck latest committed disclosure membership and deadline before handing the response to HTTP.
- DIST-13 (bound) · `discover_revision`. The generated discover_revision operation queries the configured router over HTTPS, recognizes JSON peer records, and never follows provider-supplied addresses.
- DIST-14 (bound) · `advertise_revision`, `get_public_revision`, `read_block`. The API signs an IPNI chain, submits its head, and serves raw DAG-CBOR blocks from the same disclosure checked by read_block.
- DIST-15 (partial) · `verify_revision`, `discover_revision`. Scoped revision verification can resolve missing blocks. The common image pull and execution path remains to be demonstrated for the packaged API image and a separately acquired image.
- DIST-16 (partial) · `evaluate_release_authority`. The promotion model refuses single, unverified and same-operator coverage. Live checks, rechecks and repair remain open.
- DIST-17 (partial) · `get_projection`. The generated landing page omits links and download controls while the API has no verified publication. Rendering the artifacts of a promoted release requires the namespace publication verifier.
- DIST-18 (partial) · `build_release_candidate`, `deploy_approved_release`. Candidate construction and verified IPFS pin import and gateway readback are bound. Live publication requires provisioned namespace authority.
- DIST-19 (bound) · `get_projection`, `publish_enrollment_request`, `submit_release_proposal`, `discover_release_proposals`, `export_namespace_submission`, `receive_namespace_submission`. The projection emits the signing statement, portable review page and UnixFS directory CAR. The local API checks the change κ before interactive signing.

## API operations

- `publish_release` · Deploy the approved proposal under its governing namespace policy and expected channel predecessor.
- `publish_repository` · Publish a revision to the Git repository mirror.
- `request_pin` · Record the intent and verify retention when it names a supported revision closure.
- `get_pin` · Read the intent and recheck the participant’s complete local closure before reporting current retention.
- `release_pin` · Withdraw this intent at the retaining workspace and stop its pending maintenance.
- `advertise_revision` · Advertise a revision in a private federation or, with explicit public scope and active disclosure, through a signed IPNI provider chain.
- `discover_revision` · Discover providers of a revision κ through the configured private federation (default) or public HTTPS routing service.
- `dht_exchange` · Process a provider or routing message inside this workspace API.
- `set_public_revision` · Authorize public reads of the verified local closure until a Unix millisecond deadline, or withdraw the disclosure at its observed version.
- `get_public_revision` · Inspect the effective disclosure and its version for a revision κ.
- `deploy_approved_release` · Deploy approved release within the selected Containers workspace.
- `publish_enrollment_request` · Pin the public enrollment directory and verify its documents through two independently operated public gateways.
- `submit_release_proposal` · Record an attributed proposal in the local namespace. Explicit local scope stages it for API handoff. Public scope also requests keyless attestation and verified DHT distribution.
- `discover_release_proposals` · Discover and verify signed proposal reviews from the configured namespace IPNS record.
- `export_namespace_submission` · Export an accepted change request and its immutable review for a namespace participant.
- `receive_namespace_submission` · Verify and record a change request for this namespace, before approval and deployment.

## Object–Process Model

- Container Graph consists of a root object and the dependency closure selected for distribution.
- Submitting requires Container Graph and Distribution Authority. The external client initiates Submitting through the Containers API. Submitting yields Admission Evidence.
- Pinning requires an admitted Container Graph and a Retention Intent. Pinning yields Retention Evidence.
- Renewing affects Retention Evidence. Republishing affects Routing Information.
- Retention Evidence exhibits Validity. Expiring or Losing changes Distribution Status from pinned to degraded.
- Repairing uses Container Graph and Retention Intent. Releasing affects Retention Intent.
- External Client requests Retention Intent through HTTP MCP. Recording creates durable Retention Intent.
- Workspace handles Maintaining. Maintaining requires Retention Intent. Client Session can be connected or disconnected.
- Requesting retention records a durable intent for the exact revision closure at the receiving workspace.
- Confirming retention uses locally verified blocks and produces a time-stamped observation for the intent.
- Losing a required block degrades previously confirmed retention. Repairing retrieves missing blocks from an authorized peer when the accepted scope permits it.
- Withdrawing retention ends the commitment of one intent and prevents its pending work from reactivating it.
- The workspace API owns its routing table and provider records. Publication verifies the local closure and sends its κ to reachable routing participants.
- Receiving a provider record checks the claimed provider at its authorized MCP origin. An acknowledgement binds the accepting participant, provider and revision κ.
- Resolving a federated miss may discover a provider via the same HTTP MCP API. Supplied bytes must verify before use.
- A pending advertisement answers the provider challenge only during publication. At least one matching acknowledgement commits the local advertisement and enables federation reads of its verified closure. Discovery returns the unexpired local receipt when present. Expired and interrupted attempts do not grant access. An unreachable routing table and an answered lookup with no providers are distinct outcomes.
- Verifying a local Revision Closure precedes public disclosure. Serving uses the current Disclosure, Clock and requested Block. A block shared by closures remains readable while any applicable Disclosure is active.
- Public discovery derives the CID from the revision κ, uses an authorized HTTPS router, and yields provider observations. Observations grant neither pin evidence nor permission to contact a returned address.
- Public Advertising requires an active Disclosure and Provider Identity. It produces a signed Advertisement for every block in the verified closure. Indexer acknowledgment yields submission evidence.
- Expiry and withdrawal end origin reads and require a signed removal of the advertised context. Repair uses the durable head and the current destination policy.
- Withdrawing ends one disclosure. A Block may belong to multiple disclosed revisions. Public Releasing requires at least one current covering disclosure when the API commits its response.
- Public gateway retrieval resolves immutable proposal, approval and promotion objects. Their presence or arrival order supplies no authority to advance a channel.
- Distributing a namespace release requires its signed promotion and independently verified public IPFS gateway availability. Mirroring follows the canonical namespace object by κ.
- Mirror navigation resolves the artifacts selected by the published namespace promotion on IPFS. A mirror with no verified publication displays its status.
- Publish the signed release closure on IPFS. Advance the selected channel from its expected predecessor after verifying independent gateway retrieval. Resolve mirror targets from that publication.
- Publishing pins the management console and release artifacts, signed promotion and binding evidence, then verifies their contents through independent public gateways before recording a channel successor.
- Public enrollment media are distributable before the first namespace release. Their CAR contains the review page and the byte-exact enrollment statement. Mirroring these public objects preserves release channel state.
- An operator may publish the enrollment directory before any channel advances. A successful pin returns its directory CID only after the review page and statement are retrieved from two independent gateway operators.
- Submitting distributes the proposer-signed review directory to IPFS and publishes its IPNS name. Discovering resolves the namespace name and verifies the immutable review and proposer signature. Mirroring reproduces a dated observation and grants no authority.
- Inspection consumes local κ blocks first. On a miss, the agent may use its authorized federation or public provider routes. On explicit public lookup the browser can retrieve raw CID blocks from configured namespace gateways and verify κ before use.
- Deploying produces a browsable UnixFS release directory including its Manager, HTTP worker, manifest and promotion evidence. The publisher binds the channel IPNS name to the directory. Independent gateway readback precedes local channel advancement.
- A Manager opened independently of the publisher resolves the channel name at separate gateways, replays principal binding history and verifies the channel transition and release manifest, and exposes the deployed artifacts after matching promotion readback.
- Namespace intake verifies the immutable proposal, manifest, revision reference, requester and review before committing a κ-addressed receipt. Another authorized namespace API can receive the same envelope and return the same receipt. Received revisions still require closure resolution and release authorization.
- A local-scope submission stays in its namespace intake. Public submission adds a durable publication intent. The release worker retries that intent when the credential and distribution bindings are available.
- The proposer signature travels with an attested submission. Materialization verifies the revision and artifact hashes, sizes and UnixFS CIDs. A receiver can approve and deploy the verified candidate without installing the proposed revision as its own active implementation.
- Publish promotion evidence as a κ-addressed DAG-CBOR block sequence in the CAR and verify its raw blocks on independent public gateways. A recipient can follow predecessor κ links back to its trusted checkpoint or genesis.

## Public distribution

Set CONTAINERS_PUBLIC_ORIGIN to the canonical HTTPS origin and provide CONTAINERS_TLS_CERT, CONTAINERS_TLS_KEY and CONTAINERS_API_TOKEN to run. The same listener serves HTTP MCP over TLS. Public callers can initialize, ping, list the public catalog and read a block by κ. To look up public IPFS providers, set CONTAINERS_PUBLIC_ROUTER to an HTTPS origin and call discover_revision with scope public. The workspace sends the CIDv1 representation of the requested κ to that origin. Responses are routing observations, independent of disclosure and retention. The adapter implements the JSON peer-record profile. For public advertisement configure CONTAINERS_IPNI_INDEXER as an HTTPS ingest origin and CONTAINERS_IPNI_KEY as the path to a stable Ed25519 PEM private key. On the same HTTPS listener, GET /ipni/v1/ad/head and /ipni/v1/ad/{cid} render signed chain metadata. GET or HEAD /ipfs/{cid}?format=raw serves disclosed block bytes. All mutations use HTTP MCP. On a consumer, set CONTAINERS_PUBLIC_ROUTER and CONTAINERS_PUBLIC_RETRIEVAL=internet, then call verify_revision with the revision κ and public scope. No content-peer URL is required. The loopback setting restricts verification to local test participants.

An operator reads the version with get_public_revision and submits set_public_revision with that version. Publication requires the complete local revision and a future expires value in Unix milliseconds. Withdrawal or expiry ends future reads from this origin. Copies already received can still be verified offline. advertise_revision with public scope enrolls the active disclosure version. The API persists a signed advertisement before attempting PUT /announce. Submitted means the ingest server returned HTTP 200 or 204. Index visibility and retention are separate observations. The workspace retries pending heads and reannounces after 22 hours. Withdrawal, expiry or disclosure replacement schedules a signed context removal. Previously public metadata may persist at indexers. get_public_revision reports the enrolled version and the most recent submission time for the current head at the configured indexer. An origin withdrawal affects future reads immediately. Indexer updates follow its next successful synchronization. For a public block read, the API checks the admitted policy before resolution. After preparing the response it enforces both the admitted and currently serving policies against current disclosure evidence before committing headers or bytes. Any current covering revision is sufficient. Expiry at the deadline denies the read. This boundary applies to MCP and raw GET and HEAD. The fixed empty identity CID used by the raw gateway probe has no stored content. It remains subject to the public read policy. Each admitted and current Run executable supplies its own public read policy program. It permits the fixed empty gateway probe only under a fulfillable public read Permit.

## Routing federation

HTTP MCP carries FIND_NODE, ADD_PROVIDER, GET_PROVIDERS and a self-record check. The profile uses endpoint identities inside a private federation. Public libp2p wire interoperability is outside this profile.

A private federation names a participant by its configured canonical MCP URL. Contact coordinates are SHA-256 of that URL; content routing coordinates are SHA-256 of the block multihash.

CONTAINERS_FEDERATION_URL enables routing in run. CONTAINERS_FEDERATION_DOMAIN authorizes HTTPS port 443 within one DNS domain, or explicit loopback HTTP for a local federation. CONTAINERS_FEDERATION_BOOTSTRAP is a JSON array of authorized MCP starting contacts. CONTAINERS_FEDERATION_TOKEN is a separate shared credential scoped to routing and reading advertised blocks.

## Revision retention

Submit the revision κ as both root and closure with terms until-release. Local scope verifies resident content. Federated scope permits authorized repair.

A retained observation requires successful local verification of every reachable revision block. A federated request permits the participant to retrieve missing blocks under the current peer lookup policy. Withdrawal ends only this intent. Its tombstone also applies to older requests after restart. A retention observation makes no DHT advertisement or routing claim.

## Pin renewal

The existing accepted intent supplies the terms. A current authorized confirmation covering its complete closure can update retention evidence.

The workspace received confirmation that a provider record was republished. Only the discovery record validity may change.

# distribution Specification

<!-- Generated by Prism from prism/spec.json. Change the app through your agent with /prism, not by editing this file. -->

## Purpose

UOR Container Distribution: Determine how the workspace submits and retains the graph of an accepted distribution intent while its external client uses HTTP MCP.

## Requirements

### Requirement: Always local when state is local and event is submit and network is offline

The app SHALL answer `local` when state is local and event is submit and network is offline, because Base operation remains local when distribution is offline.

Verified: to be proved by Lean for every request (INV-001, theorem `inv001Holds`).

#### Scenario: INV-001 holds

- **WHEN** the request is `local submit offline`
- **THEN** the answer SHALL be `local`
- **AND** the app answers `local`, decided by the fallback

### Requirement: Never pinned when state is sending and event is admitted

The app SHALL NOT answer `pinned` when state is sending and event is admitted, because Admission alone cannot establish retention.

Verified: to be proved by Lean for every request (INV-002, theorem `inv002Holds`).

#### Scenario: INV-002 holds

- **WHEN** the request is `sending admitted permitted`
- **THEN** the answer SHALL NOT be `pinned`
- **AND** the app answers `submitted`, decided by REQ-003

### Requirement: Always pending when state is pending and event is observed

The app SHALL answer `pending` when state is pending and event is observed, because Routing records and unbound or partial receipts cannot confirm a pin.

Verified: to be proved by Lean for every request (INV-003, theorem `inv003Holds`).

#### Scenario: INV-003 holds

- **WHEN** the request is `pending observed permitted` (an acceptance example)
- **THEN** the answer SHALL be `pending`
- **AND** the app answers `pending`, decided by REQ-017

### Requirement: Always pinned when state is pending and event is retained

The app SHALL answer `pinned` when state is pending and event is retained, because Current matching retention evidence confirms the pending intent.

Verified: to be proved by Lean for every request (INV-004, theorem `inv004Holds`).

#### Scenario: INV-004 holds

- **WHEN** the request is `pending retained permitted`
- **THEN** the answer SHALL be `pinned`
- **AND** the app answers `pinned`, decided by REQ-006

### Requirement: Always degraded when state is pinned and event is lost

The app SHALL answer `degraded` when state is pinned and event is lost, because Expiry or loss removes the current pin claim, even offline.

Verified: to be proved by Lean for every request (INV-005, theorem `inv005Holds`).

#### Scenario: INV-005 holds

- **WHEN** the request is `pinned lost offline` (an acceptance example)
- **THEN** the answer SHALL be `degraded`
- **AND** the app answers `degraded`, decided by REQ-010

### Requirement: Always pinned when state is pinned and event is maintain

The app SHALL answer `pinned` when state is pinned and event is maintain, because Refresh attempts preserve a still-valid pin.

Verified: to be proved by Lean for every request (INV-006, theorem `inv006Holds`).

#### Scenario: INV-006 holds

- **WHEN** the request is `pinned maintain permitted`
- **THEN** the answer SHALL be `pinned`
- **AND** the app answers `pinned`, decided by REQ-008

### Requirement: Always releasing when state is releasing and event is retained

The app SHALL answer `releasing` when state is releasing and event is retained, because Late completion cannot resurrect withdrawn intent.

Verified: to be proved by Lean for every request (INV-007, theorem `inv007Holds`).

#### Scenario: INV-007 holds

- **WHEN** the request is `releasing retained permitted`
- **THEN** the answer SHALL be `releasing`
- **AND** the app answers `releasing`, decided by REQ-020

### Requirement: Always sending when state is degraded and event is submit and network is permitted

The app SHALL answer `sending` when state is degraded and event is submit and network is permitted, because Authorized repair returns through submission.

Verified: to be proved by Lean for every request (INV-008, theorem `inv008Holds`).

#### Scenario: INV-008 holds

- **WHEN** the request is `degraded submit permitted`
- **THEN** the answer SHALL be `sending`
- **AND** the app answers `sending`, decided by REQ-011

### Requirement: Always local when state is local and event is disconnect

The app SHALL answer `local` when state is local and event is disconnect, because Connection lifetime is independent of the recorded intent.

Verified: to be proved by Lean for every request (INV-009, theorem `inv009Holds`).

#### Scenario: INV-009 holds

- **WHEN** the request is `local disconnect permitted`
- **THEN** the answer SHALL be `local`
- **AND** the app answers `local`, decided by the fallback

### Requirement: Always sending when state is sending and event is disconnect

The app SHALL answer `sending` when state is sending and event is disconnect, because Connection lifetime is independent of the recorded intent.

Verified: to be proved by Lean for every request (INV-010, theorem `inv010Holds`).

#### Scenario: INV-010 holds

- **WHEN** the request is `sending disconnect permitted`
- **THEN** the answer SHALL be `sending`
- **AND** the app answers `sending`, decided by REQ-015

### Requirement: Always submitted when state is submitted and event is disconnect

The app SHALL answer `submitted` when state is submitted and event is disconnect, because Connection lifetime is independent of the recorded intent.

Verified: to be proved by Lean for every request (INV-011, theorem `inv011Holds`).

#### Scenario: INV-011 holds

- **WHEN** the request is `submitted disconnect permitted`
- **THEN** the answer SHALL be `submitted`
- **AND** the app answers `submitted`, decided by REQ-016

### Requirement: Always pending when state is pending and event is disconnect

The app SHALL answer `pending` when state is pending and event is disconnect, because Connection lifetime is independent of the recorded intent.

Verified: to be proved by Lean for every request (INV-012, theorem `inv012Holds`).

#### Scenario: INV-012 holds

- **WHEN** the request is `pending disconnect permitted`
- **THEN** the answer SHALL be `pending`
- **AND** the app answers `pending`, decided by REQ-017

### Requirement: Always pinned when state is pinned and event is disconnect

The app SHALL answer `pinned` when state is pinned and event is disconnect, because Connection lifetime is independent of the recorded intent.

Verified: to be proved by Lean for every request (INV-013, theorem `inv013Holds`).

#### Scenario: INV-013 holds

- **WHEN** the request is `pinned disconnect permitted`
- **THEN** the answer SHALL be `pinned`
- **AND** the app answers `pinned`, decided by REQ-018

### Requirement: Always degraded when state is degraded and event is disconnect

The app SHALL answer `degraded` when state is degraded and event is disconnect, because Connection lifetime is independent of the recorded intent.

Verified: to be proved by Lean for every request (INV-014, theorem `inv014Holds`).

#### Scenario: INV-014 holds

- **WHEN** the request is `degraded disconnect permitted`
- **THEN** the answer SHALL be `degraded`
- **AND** the app answers `degraded`, decided by REQ-019

### Requirement: Always releasing when state is releasing and event is disconnect

The app SHALL answer `releasing` when state is releasing and event is disconnect, because Connection lifetime is independent of the recorded intent.

Verified: to be proved by Lean for every request (INV-015, theorem `inv015Holds`).

#### Scenario: INV-015 holds

- **WHEN** the request is `releasing disconnect permitted`
- **THEN** the answer SHALL be `releasing`
- **AND** the app answers `releasing`, decided by REQ-020

### Requirement: Always released when state is released and event is disconnect

The app SHALL answer `released` when state is released and event is disconnect, because Connection lifetime is independent of the recorded intent.

Verified: to be proved by Lean for every request (INV-016, theorem `inv016Holds`).

#### Scenario: INV-016 holds

- **WHEN** the request is `released disconnect permitted`
- **THEN** the answer SHALL be `released`
- **AND** the app answers `released`, decided by REQ-021

### Requirement: Always local when state is local and event is republished

The app SHALL answer `local` when state is local and event is republished, because Publishing routing information preserves the retention state.

Verified: to be proved by Lean for every request (INV-017, theorem `inv017Holds`).

#### Scenario: INV-017 holds

- **WHEN** the request is `local republished permitted`
- **THEN** the answer SHALL be `local`
- **AND** the app answers `local`, decided by the fallback

### Requirement: Always sending when state is sending and event is republished

The app SHALL answer `sending` when state is sending and event is republished, because Publishing routing information preserves the retention state.

Verified: to be proved by Lean for every request (INV-018, theorem `inv018Holds`).

#### Scenario: INV-018 holds

- **WHEN** the request is `sending republished permitted`
- **THEN** the answer SHALL be `sending`
- **AND** the app answers `sending`, decided by REQ-015

### Requirement: Always submitted when state is submitted and event is republished

The app SHALL answer `submitted` when state is submitted and event is republished, because Publishing routing information preserves the retention state.

Verified: to be proved by Lean for every request (INV-019, theorem `inv019Holds`).

#### Scenario: INV-019 holds

- **WHEN** the request is `submitted republished permitted`
- **THEN** the answer SHALL be `submitted`
- **AND** the app answers `submitted`, decided by REQ-016

### Requirement: Always pending when state is pending and event is republished

The app SHALL answer `pending` when state is pending and event is republished, because Publishing routing information preserves the retention state.

Verified: to be proved by Lean for every request (INV-020, theorem `inv020Holds`).

#### Scenario: INV-020 holds

- **WHEN** the request is `pending republished permitted`
- **THEN** the answer SHALL be `pending`
- **AND** the app answers `pending`, decided by REQ-017

### Requirement: Always pinned when state is pinned and event is republished

The app SHALL answer `pinned` when state is pinned and event is republished, because Publishing routing information preserves the retention state.

Verified: to be proved by Lean for every request (INV-021, theorem `inv021Holds`).

#### Scenario: INV-021 holds

- **WHEN** the request is `pinned republished permitted`
- **THEN** the answer SHALL be `pinned`
- **AND** the app answers `pinned`, decided by REQ-018

### Requirement: Always degraded when state is degraded and event is republished

The app SHALL answer `degraded` when state is degraded and event is republished, because Publishing routing information preserves the retention state.

Verified: to be proved by Lean for every request (INV-022, theorem `inv022Holds`).

#### Scenario: INV-022 holds

- **WHEN** the request is `degraded republished permitted`
- **THEN** the answer SHALL be `degraded`
- **AND** the app answers `degraded`, decided by REQ-019

### Requirement: Always releasing when state is releasing and event is republished

The app SHALL answer `releasing` when state is releasing and event is republished, because Publishing routing information preserves the retention state.

Verified: to be proved by Lean for every request (INV-023, theorem `inv023Holds`).

#### Scenario: INV-023 holds

- **WHEN** the request is `releasing republished permitted`
- **THEN** the answer SHALL be `releasing`
- **AND** the app answers `releasing`, decided by REQ-020

### Requirement: Always released when state is released and event is republished

The app SHALL answer `released` when state is released and event is republished, because Publishing routing information preserves the retention state.

Verified: to be proved by Lean for every request (INV-024, theorem `inv024Holds`).

#### Scenario: INV-024 holds

- **WHEN** the request is `released republished permitted`
- **THEN** the answer SHALL be `released`
- **AND** the app answers `released`, decided by REQ-021

### Requirement: Always released when state is released

The app SHALL answer `released` when state is released, because released is a final state (UML 2.5.1 FinalState): a run that reaches it stays there.

Verified: to be proved by Lean for every request (INV-025, theorem `inv025Holds`).

#### Scenario: INV-025 holds

- **WHEN** the request is `released submit permitted`
- **THEN** the answer SHALL be `released`
- **AND** the app answers `released`, decided by REQ-021

### Requirement: REQ-001 sending when state is local and event is submit and network is permitted

The app SHALL answer `sending` when state is local and event is submit and network is permitted, because Submit the verified closure to the selected DHT scope.

Verified: tested by the acceptance vectors (`rule1`).

#### Scenario: REQ-001 decides

- **WHEN** the request is `local submit permitted`
- **THEN** the answer SHALL be `sending`, decided by REQ-001

### Requirement: REQ-002 sending when state is sending and event is submit and network is permitted

The app SHALL answer `sending` when state is sending and event is submit and network is permitted and no earlier rule matches, because Retry or reconcile the same submission after an uncertain result.

Verified: tested by the acceptance vectors (`rule2`).

#### Scenario: REQ-002 decides

- **WHEN** the request is `sending submit permitted`
- **THEN** the answer SHALL be `sending`, decided by REQ-002

### Requirement: REQ-003 submitted when state is sending and event is admitted

The app SHALL answer `submitted` when state is sending and event is admitted and no earlier rule matches, because Record verified admission for this target.

Verified: tested by the acceptance vectors (`rule3`).

#### Scenario: REQ-003 decides

- **WHEN** the request is `sending admitted permitted`
- **THEN** the answer SHALL be `submitted`, decided by REQ-003

### Requirement: REQ-004 pending when state is submitted and event is pin and network is permitted

The app SHALL answer `pending` when state is submitted and event is pin and network is permitted and no earlier rule matches, because Request retention for this intent.

Verified: tested by the acceptance vectors (`rule4`).

#### Scenario: REQ-004 decides

- **WHEN** the request is `submitted pin permitted`
- **THEN** the answer SHALL be `pending`, decided by REQ-004

### Requirement: REQ-005 pending when state is pending and event is pin and network is permitted

The app SHALL answer `pending` when state is pending and event is pin and network is permitted and no earlier rule matches, because Retry or reconcile the outstanding pin.

Verified: tested by the acceptance vectors (`rule5`).

#### Scenario: REQ-005 decides

- **WHEN** the request is `pending pin permitted`
- **THEN** the answer SHALL be `pending`, decided by REQ-005

### Requirement: REQ-006 pinned when state is pending and event is retained

The app SHALL answer `pinned` when state is pending and event is retained and no earlier rule matches, because Record the retention evidence and its validity conditions.

Verified: tested by the acceptance vectors (`rule6`).

#### Scenario: REQ-006 decides

- **WHEN** the request is `pending retained permitted`
- **THEN** the answer SHALL be `pinned`, decided by REQ-006

### Requirement: REQ-007 degraded when state is pending and event is lost

The app SHALL answer `degraded` when state is pending and event is lost and no earlier rule matches, because Record failed or incomplete retention.

Verified: tested by the acceptance vectors (`rule7`).

#### Scenario: REQ-007 decides

- **WHEN** the request is `pending lost permitted`
- **THEN** the answer SHALL be `degraded`, decided by REQ-007

### Requirement: REQ-008 pinned when state is pinned and event is maintain and network is permitted

The app SHALL answer `pinned` when state is pinned and event is maintain and network is permitted and no earlier rule matches, because Refresh retention or renew the routing announcement as each becomes due.

Verified: tested by the acceptance vectors (`rule8`).

#### Scenario: REQ-008 decides

- **WHEN** the request is `pinned maintain permitted`
- **THEN** the answer SHALL be `pinned`, decided by REQ-008

### Requirement: REQ-009 pinned when state is pinned and event is retained

The app SHALL answer `pinned` when state is pinned and event is retained and no earlier rule matches, because Record renewed evidence for this intent and recalculate its validity.

Verified: tested by the acceptance vectors (`rule9`).

#### Scenario: REQ-009 decides

- **WHEN** the request is `pinned retained permitted`
- **THEN** the answer SHALL be `pinned`, decided by REQ-009

### Requirement: REQ-010 degraded when state is pinned and event is lost

The app SHALL answer `degraded` when state is pinned and event is lost and no earlier rule matches, because Stop reporting the pin as current.

Verified: tested by the acceptance vectors (`rule10`).

#### Scenario: REQ-010 decides

- **WHEN** the request is `pinned lost offline` (an acceptance example)
- **THEN** the answer SHALL be `degraded`, decided by REQ-010

### Requirement: REQ-011 sending when state is degraded and event is submit and network is permitted

The app SHALL answer `sending` when state is degraded and event is submit and network is permitted and no earlier rule matches, because Resubmit the verified closure and re-establish retention.

Verified: tested by the acceptance vectors (`rule11`).

#### Scenario: REQ-011 decides

- **WHEN** the request is `degraded submit permitted`
- **THEN** the answer SHALL be `sending`, decided by REQ-011

### Requirement: REQ-012 releasing when state is releasing and event is release and network is permitted

The app SHALL answer `releasing` when state is releasing and event is release and network is permitted and no earlier rule matches, because Retry or reconcile release for this intent.

Verified: tested by the acceptance vectors (`rule12`).

#### Scenario: REQ-012 decides

- **WHEN** the request is `releasing release permitted`
- **THEN** the answer SHALL be `releasing`, decided by REQ-012

### Requirement: REQ-013 released when state is releasing and event is removed

The app SHALL answer `released` when state is releasing and event is removed and no earlier rule matches, because Close this intent and ignore late confirmations.

Verified: tested by the acceptance vectors (`rule13`).

#### Scenario: REQ-013 decides

- **WHEN** the request is `releasing removed permitted`
- **THEN** the answer SHALL be `released`, decided by REQ-013

### Requirement: REQ-014 releasing when state is not local and state is not released and state is not releasing and event is release

The app SHALL answer `releasing` when state is not local and state is not released and state is not releasing and event is release and no earlier rule matches, because Withdraw locally and queue release of this intent.

Verified: tested by the acceptance vectors (`rule14`).

#### Scenario: REQ-014 decides

- **WHEN** the request is `sending release permitted`
- **THEN** the answer SHALL be `releasing`, decided by REQ-014

### Requirement: REQ-015 sending when state is sending

The app SHALL answer `sending` when state is sending and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule15`).

#### Scenario: REQ-015 decides

- **WHEN** the request is `sending submit offline`
- **THEN** the answer SHALL be `sending`, decided by REQ-015

### Requirement: REQ-016 submitted when state is submitted

The app SHALL answer `submitted` when state is submitted and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule16`).

#### Scenario: REQ-016 decides

- **WHEN** the request is `submitted submit permitted`
- **THEN** the answer SHALL be `submitted`, decided by REQ-016

### Requirement: REQ-017 pending when state is pending

The app SHALL answer `pending` when state is pending and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule17`).

#### Scenario: REQ-017 decides

- **WHEN** the request is `pending observed permitted` (an acceptance example)
- **THEN** the answer SHALL be `pending`, decided by REQ-017

### Requirement: REQ-018 pinned when state is pinned

The app SHALL answer `pinned` when state is pinned and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule18`).

#### Scenario: REQ-018 decides

- **WHEN** the request is `pinned submit permitted`
- **THEN** the answer SHALL be `pinned`, decided by REQ-018

### Requirement: REQ-019 degraded when state is degraded

The app SHALL answer `degraded` when state is degraded and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule19`).

#### Scenario: REQ-019 decides

- **WHEN** the request is `degraded submit offline`
- **THEN** the answer SHALL be `degraded`, decided by REQ-019

### Requirement: REQ-020 releasing when state is releasing

The app SHALL answer `releasing` when state is releasing and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule20`).

#### Scenario: REQ-020 decides

- **WHEN** the request is `releasing submit permitted`
- **THEN** the answer SHALL be `releasing`, decided by REQ-020

### Requirement: REQ-021 released when state is released

The app SHALL answer `released` when state is released and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule21`).

#### Scenario: REQ-021 decides

- **WHEN** the request is `released submit permitted`
- **THEN** the answer SHALL be `released`, decided by REQ-021

### Requirement: Otherwise local

The app SHALL answer `local` when no rule matches.

Verified: tested by the acceptance vectors.

#### Scenario: No rule matches

- **WHEN** the request is `local submit offline`
- **THEN** the answer SHALL be `local`

### Requirement: The first matching rule decides

The app SHALL try REQ-001, REQ-002, REQ-003, REQ-004, REQ-005, REQ-006, REQ-007, REQ-008, REQ-009, REQ-010, REQ-011, REQ-012, REQ-013, REQ-014, REQ-015, REQ-016, REQ-017, REQ-018, REQ-019, REQ-020, REQ-021 in that order, and the first rule that matches SHALL decide.

Verified: tested by the acceptance vectors.

#### Scenario: Two rules match

- **WHEN** the request is `pinned lost offline` (an acceptance example)
- **THEN** the answer SHALL be `degraded`, decided by REQ-010, the earlier rule

### Requirement: Request and answers

The app SHALL read one request as one line of 3 fields separated by single spaces, in this order, and SHALL answer exactly one of `local`, `sending`, `submitted`, `pending`, `pinned`, `degraded`, `releasing`, `released`, or `invalid` for anything else.

| Field | Accepts | Means |
| --- | --- | --- |
| `state` | `local`, `sending`, `submitted`, `pending`, `pinned`, `degraded`, `releasing`, `released` |  |
| `event` | `submit`, `admitted`, `pin`, `retained`, `maintain`, `lost`, `release`, `removed`, `observed`, `disconnect`, `republished` |  |
| `network` | `permitted`, `offline` | Authority and reachability for outbound distribution in the selected scope. Local HTTP MCP can remain available with federation offline. |

| Answer | Means |
| --- | --- |
| `local` | Only local content is in scope. Distribution is idle. |
| `sending` | Submission is in progress or its acknowledgement is unknown. |
| `submitted` | The selected distribution scope has acknowledged admission of the verified content. |
| `pending` | A retention request is outstanding. |
| `pinned` | Current evidence covers the complete requested closure under the agreed retention terms. |
| `degraded` | The retention intent remains active and lacks current confirmation. |
| `releasing` | The client withdrew its retention intent and awaits release confirmation. |
| `released` | Release of this intent was confirmed. A new intent starts a separate lifecycle. |
| `invalid` | the request is malformed |

Verified: reading a request is tested, not proved.

#### Scenario: A malformed request is invalid

- **WHEN** the request is not 3 fields in this order
- **THEN** the answer SHALL be `invalid`

## Examples

- `pending observed permitted` gives `pending`
- `pinned lost offline` gives `degraded`

## What is proved and what is tested

Lean proves each property marked proved above, for every request that decodes, with no exceptions and no sampling. The proof is about `judge`, the function the WebAssembly guest runs, because both come from the same model.

The parsing of requests is tested, not proved: the acceptance vectors in the app replay through the built guest, including malformed and oversized requests.

Nothing here says the rules are the right rules. That is the part only you can judge.

## Files

- `prism/spec.json` is this spec as data.
- `src/Distribution.lex.tex` is the LexLean model generated from it. It is the single source of the app.


# Guest network authority

Apply the effective grant to a particular guest, operation and destination.

**NET-01** The runtime MUST deny a guest network request outside the guest’s effective grant for the operation and destination.

## Controller implementation

- NET-01 (partial) · `evaluate_guest_network_authority`. The guest decision model refuses uncovered requests. A networked guest host enforcing this decision for actual destinations remains open.

## Object–Process Model

- Guest Network Request and Effective Guest Grant are instruments of Authorizing.
- Authorizing yields Access Decision.
- Access Decision can be allow or deny.
- An image obtained from a public channel retains the guest network policy of its execution scope.

# guest-network-authority Specification

<!-- Generated by Prism from prism/spec.json. Change the app through your agent with /prism, not by editing this file. -->

## Purpose

Guest network authority: Apply the effective grant to a particular guest, operation and destination.

## Requirements

### Requirement: Always deny when grant is excludes

The app SHALL answer `deny` when grant is excludes.

Verified: to be proved by Lean for every request (INV-001, theorem `inv001Holds`).

#### Scenario: INV-001 holds

- **WHEN** the request is `excludes` (an acceptance example)
- **THEN** the answer SHALL be `deny`
- **AND** the app answers `deny`, decided by the fallback

### Requirement: REQ-001 allow when grant is covers

The app SHALL answer `allow` when grant is covers, because The effective grant covers the requested operation and destination.

Verified: tested by the acceptance vectors (`rule1`).

#### Scenario: REQ-001 decides

- **WHEN** the request is `covers` (an acceptance example)
- **THEN** the answer SHALL be `allow`, decided by REQ-001

### Requirement: Otherwise deny

The app SHALL answer `deny` when no rule matches.

Verified: tested by the acceptance vectors.

#### Scenario: No rule matches

- **WHEN** the request is `excludes` (an acceptance example)
- **THEN** the answer SHALL be `deny`

### Requirement: Request and answers

The app SHALL read one request as one line of 1 field separated by single spaces, in this order, and SHALL answer exactly one of `allow`, `deny`, or `invalid` for anything else.

| Field | Accepts | Means |
| --- | --- | --- |
| `grant` | `covers`, `excludes` |  |

| Answer | Means |
| --- | --- |
| `allow` |  |
| `deny` |  |
| `invalid` | the request is malformed |

Verified: reading a request is tested, not proved.

#### Scenario: A malformed request is invalid

- **WHEN** the request is not 1 field in this order
- **THEN** the answer SHALL be `invalid`

## Out of scope

- The input is the result of grant matching. Credential issuance, matching syntax, delivery and transport success are outside this decision.

## Examples

- `covers` gives `allow`
- `excludes` gives `deny`

## What is proved and what is tested

Lean proves each property marked proved above, for every request that decodes, with no exceptions and no sampling. The proof is about `judge`, the function the WebAssembly guest runs, because both come from the same model.

The parsing of requests is tested, not proved: the acceptance vectors in the app replay through the built guest, including malformed and oversized requests.

Nothing here says the rules are the right rules. That is the part only you can judge.

## Files

- `prism/spec.json` is this spec as data.
- `src/GuestNetworkAuthority.lex.tex` is the LexLean model generated from it. It is the single source of the app.


# Namespace identity

Resolve a credential within the selected namespace.

**ID-01** A change of provider MUST preserve the namespace principal. A new binding MUST verify both possession and existing authority, except for the anchored genesis enrollment.

## Controller implementation

- ID-01 (partial) · `get_namespace_identity`, `prepare_identity_change`, `submit_identity_proof`, `export_identity_history`, `import_identity_history`, `get_participant_identity`. Verified keyless bundles and single-successor commits enforce linkage. Recovery after loss of all bindings remains open.

## API operations

- `export_identity_history` · Export identity history within the selected Containers workspace.
- `import_identity_history` · Import identity history within the selected Containers workspace.
- `get_namespace_identity` · Get namespace identity within the selected Containers workspace.
- `prepare_identity_change` · Prepare identity change within the selected Containers workspace.
- `begin_identity_signing` · Begin identity signing within the selected Containers workspace.
- `submit_identity_proof` · Submit identity proof within the selected Containers workspace.
- `get_participant_identity` · Resolve the authenticated local participant’s durable principal in the selected namespace.

## Object–Process Model

- A Namespace Principal has an immutable genesis κ. A verified keyless certificate binds an issuer and certificate subject to that principal.
- Enrolling consumes the anchored bootstrap grant. Linking consumes distinct purpose-bound proofs from an active and a candidate credential over the same predecessor-bound change. Removing consumes authorization from a remaining credential.
- Identical email strings across issuers create no binding. Losing every active credential requires a separately governed recovery transition.
- An approval records its namespace principal and binding head. Promotion checks the active credential and carries the original binding evidence.
- The object store renders an immutable first-enrollment request. Static mirrors and IPFS distribute its signing bytes and review page. The API admits proofs against the current binding head.
- The authenticated operator of a Containers API installation has a persistent requester principal in each selected namespace. Its κ is computed from its public genesis. The namespace maintainer principal and its authorization are resolved independently.
- The Containers signing provider produces a keyless possession proof during first enrollment. The credential must equal the independent genesis grant.
- Replay genesis grant, predecessor links, credential changes and their purpose-specific keyless proofs through the signed binding head. Historical validity is evaluated at that head.
- The HTTPS signing participant reconstructs namespace identity from verified binding evidence in durable storage. First enrollment and signing-session completion commit atomically.

# namespace-identity Specification

<!-- Generated by Prism from prism/spec.json. Change the app through your agent with /prism, not by editing this file. -->

## Purpose

Namespace identity: Resolve a credential within the selected namespace.

## Requirements

### Requirement: Always refuse when credential is revoked

The app SHALL answer `refuse` when credential is revoked.

Verified: to be proved by Lean for every request (INV-001, theorem `inv001Holds`).

#### Scenario: INV-001 holds

- **WHEN** the request is `revoked`
- **THEN** the answer SHALL be `refuse`
- **AND** the app answers `refuse`, decided by the fallback

### Requirement: REQ-001 resolve when credential is bound

The app SHALL answer `resolve` when credential is bound.

Verified: tested by the acceptance vectors (`rule1`).

#### Scenario: REQ-001 decides

- **WHEN** the request is `bound` (an acceptance example)
- **THEN** the answer SHALL be `resolve`, decided by REQ-001

### Requirement: Otherwise refuse

The app SHALL answer `refuse` when no rule matches.

Verified: tested by the acceptance vectors.

#### Scenario: No rule matches

- **WHEN** the request is `unknown` (an acceptance example)
- **THEN** the answer SHALL be `refuse`

### Requirement: Request and answers

The app SHALL read one request as one line of 1 field separated by single spaces, in this order, and SHALL answer exactly one of `resolve`, `refuse`, or `invalid` for anything else.

| Field | Accepts | Means |
| --- | --- | --- |
| `credential` | `bound`, `unknown`, `revoked` |  |

| Answer | Means |
| --- | --- |
| `resolve` |  |
| `refuse` |  |
| `invalid` | the request is malformed |

Verified: reading a request is tested, not proved.

#### Scenario: A malformed request is invalid

- **WHEN** the request is not 1 field in this order
- **THEN** the answer SHALL be `invalid`

## Examples

- `bound` gives `resolve`
- `unknown` gives `refuse`

## What is proved and what is tested

Lean proves each property marked proved above, for every request that decodes, with no exceptions and no sampling. The proof is about `judge`, the function the WebAssembly guest runs, because both come from the same model.

The parsing of requests is tested, not proved: the acceptance vectors in the app replay through the built guest, including malformed and oversized requests.

Nothing here says the rules are the right rules. That is the part only you can judge.

## Files

- `prism/spec.json` is this spec as data.
- `src/NamespaceIdentity.lex.tex` is the LexLean model generated from it. It is the single source of the app.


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


# OpenTelemetry

Record an authorized sampled verification as a local OpenTelemetry trace.

**OTEL-01** The workspace MUST apply the selected access decision before recording a verification trace. A sampled authorized verification MUST correlate the actual Run dispatch, access check and verification spans under its server span. A failing effect MUST close its span with error status.

**OTEL-02** The workspace MUST store completed traces as OTLP JSON in the local κ-addressed object store. The trace receipt MUST identify both the server span and its trace block. Recording MUST preserve the workspace head and require no network connection.

**OTEL-03** The workspace MUST accept valid W3C traceparent in MCP request metadata. Trace context MUST NOT grant authority. Request arguments, credentials, baggage, raw errors and response payloads MUST be excluded from recorded attributes.

**OTEL-04** A recorded verification MUST identify the serving implementation and dispatch executable by κ independently of the revision verified.

## Controller implementation

- OTEL-01 (bound) · `verify_revision`, `evaluate_otel`. The official trace SDK records only the stages executed. Parent sampling and the component decision govern recording.
- OTEL-02 (bound) · `verify_revision`, `read_block`. The official OTLP serializer writes an immutable block. A generated client checks the block digest and the trace and server-span identities.
- OTEL-03 (bound) · `verify_revision`, `evaluate_otel`. The W3C propagator extracts traceparent, the local policy controls recording, and a fixed set of attributes identifies the active workspace and verified revision.
- OTEL-04 (bound) · `verify_revision`. The root span receives the implementation and host κ from the admitted generation and the verified target κ from the result.

## Object–Process Model

- Verifying uses the selected Workspace Revision and Run Executable. Observing uses the permitted sampling decision.
- Observing records dispatch, authorization and verification as child spans when each occurs. Encoding produces a trace block. The receipt identifies its trace ID, server span ID and block κ.
- A trace records an observation. The result and the workspace revision remain independent of telemetry availability.
- Verification observes the implementation that admitted the request. Its target revision is independently resolved.
- Record the proposal, channel predecessor, promotion and release identities on publication events. Signing credentials are excluded from telemetry.

## Verification traces

An authorized verify_revision request returns its usual result. A recorded request also returns trace_id, span_id and address in result._meta["uor/containers/otel"]. The generated client exposes verify_with_trace() and read_trace(receipt). The address identifies a local block containing an OTLP/JSON ExportTraceServiceRequest. Reading that block uses the existing read_block policy. Evidence belongs to the observing workspace and survives restart.

MCP _meta.traceparent takes precedence over the HTTP traceparent header. An invalid parent starts a new trace. An unsampled parent suppresses recording.

[Class model](../models/otel/classes.puml) · [State model](../models/otel/states.puml) · [Sequence model](../models/otel/sequence.puml)

# otel Specification

<!-- Generated by Prism from prism/spec.json. Change the app through your agent with /prism, not by editing this file. -->

## Purpose

OpenTelemetry: Record an authorized sampled verification as a local OpenTelemetry trace.

## Requirements

### Requirement: Always drop when sampling is unsampled

The app SHALL answer `drop` when sampling is unsampled.

Verified: to be proved by Lean for every request (INV-001, theorem `inv001Holds`).

#### Scenario: INV-001 holds

- **WHEN** the request is `unsampled` (an acceptance example)
- **THEN** the answer SHALL be `drop`
- **AND** the app answers `drop`, decided by the fallback

### Requirement: REQ-001 record when sampling is sampled

The app SHALL answer `record` when sampling is sampled, because The parent permits recording or this request starts a new trace.

Verified: tested by the acceptance vectors (`rule1`).

#### Scenario: REQ-001 decides

- **WHEN** the request is `sampled` (an acceptance example)
- **THEN** the answer SHALL be `record`, decided by REQ-001

### Requirement: Otherwise drop

The app SHALL answer `drop` when no rule matches.

Verified: tested by the acceptance vectors.

#### Scenario: No rule matches

- **WHEN** the request is `unsampled` (an acceptance example)
- **THEN** the answer SHALL be `drop`

### Requirement: Request and answers

The app SHALL read one request as one line of 1 field separated by single spaces, in this order, and SHALL answer exactly one of `record`, `drop`, or `invalid` for anything else.

| Field | Accepts | Means |
| --- | --- | --- |
| `sampling` | `sampled`, `unsampled` |  |

| Answer | Means |
| --- | --- |
| `record` |  |
| `drop` |  |
| `invalid` | the request is malformed |

Verified: reading a request is tested, not proved.

#### Scenario: A malformed request is invalid

- **WHEN** the request is not 1 field in this order
- **THEN** the answer SHALL be `invalid`

## Out of scope

- The access-control decision precedes recording. The current signal binding covers verification traces.

## Examples

- `sampled` gives `record`
- `unsampled` gives `drop`

## What is proved and what is tested

Lean proves each property marked proved above, for every request that decodes, with no exceptions and no sampling. The proof is about `judge`, the function the WebAssembly guest runs, because both come from the same model.

The parsing of requests is tested, not proved: the acceptance vectors in the app replay through the built guest, including malformed and oversized requests.

Nothing here says the rules are the right rules. That is the part only you can judge.

## Files

- `prism/spec.json` is this spec as data.
- `src/Otel.lex.tex` is the LexLean model generated from it. It is the single source of the app.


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


# Run

Start the HTTP listener from the rendered core WebAssembly module and dispatch workspace requests under the supplied host grant.

**RUN-01** The workspace MUST render the server WASM from the stored Run Prism. The repository MUST project those exact bytes as application/wasm.

**RUN-02** The launcher MUST resolve the root-selected server, verify its artifact digest, and instantiate it with the supplied host capabilities. The module start function MUST initiate the listener.

**RUN-03** The server MUST dispatch HTTP MCP operations through the rendered Run decision. Publication MUST enforce namespace release authority in addition to caller authorization.

**RUN-04** The workspace status MUST report the revision and SHA-256 of the WASM instantiated by this process, alongside the currently accepted revision. Accepting a change MUST preserve those running values until the process starts again.

**RUN-05** Publication MUST bind the verified release κ to a proposal approved under the current namespace policy. The namespace MUST sign its promotion and MUST verify the required independent gateway coverage before advancing the channel.

**RUN-06** Run MUST consume the verified payloads in continuation order. For the selected executable and equal dispatch inputs it MUST produce the same decision independent of transfer framing, host placement and peer availability when all required blocks are local.

**RUN-07** Acceptance records a revision in the object store. Run MUST verify its selected implementation before serving it. A failed activation MUST retain the serving generation. Each request MUST use the generation that admitted it through completion.

**RUN-08** During revision verification the serving Run WASM MUST compare the complete requested and observed block κ values and MUST reject invalid sequence boundaries.

**RUN-09** The serving Run WASM MUST decide exact target Prism membership, target executable binding, and equality of the target manifest digests used by closure verification.

**RUN-10** The Platform MUST expose run as the sole native startup command for the Containers API image. After startup the API MUST make zero calls to its host.

## Controller implementation

- RUN-01 (bound) · `get_executable`, `get_projection`. The projection includes the executable bytes rendered from the stored Run model.
- RUN-02 (bound) · `get_workspace`, `get_executable`. Native run verifies the selected bytes and instantiates the module with the listener capability.
- RUN-03 (partial) · `publish_release`, `get_workspace`. Dispatch and operator checks are active. Namespace publication is refused while the trusted keyless verifier and signer binding are unresolved.
- RUN-04 (bound) · `get_workspace`, `apply_change`. The controller distinguishes startup and accepted revisions after a change.
- RUN-05 (partial) · `publish_release`. The modeled transition refuses missing approval, invalid workload authority and insufficient gateway coverage. Cryptographic promotion and ongoing availability checks remain open.
- RUN-06 (bound) · `execute_block_sequence`. The streaming compiler verifies payload length and BLAKE3 against the revision-selected executable before instantiation.
- RUN-07 (bound) · `get_workspace`, `verify_revision`. The bootstrap verifies the engine block sequence. Run binds the verified WASM and its selected controller modules to each admitted request.
- RUN-08 (bound) · `verify_revision`. The resolver hashes canonical wire bytes. The Run exports compare all 256 digest bits, allow a short initial block, and require a full payload in every continuation block. Only a single terminal block may be empty.
- RUN-09 (bound) · `verify_revision`. The adapter decodes maps, validates name syntax, hashes and orders their existing text keys. Run compares the ordered inputs, rejects duplicate or missing members and checks the required root and executable component. Manifest SHA-256 retains its distinct identity domain.
- RUN-10 (partial) · `get_workspace`, `verify_revision`. Native startup and offline verification exist. The serving adapter still uses host storage, clocks and network facilities. Post-start host-call isolation remains open.

## API operations

- `get_executable` · Resolve the rendered Run WASM at a revision.
- `execute_block_sequence` · Evaluate Run dispatch over verified executable blocks. An operator may request federated lookup using the configured content peer or the enabled private federation.

## Object–Process Model

- Rendering requires the stored Run Prism and yields Executable WASM.
- Starting requires Root Revision and Executable WASM. Starting invokes Listening.
- Dispatching uses the current grant and yields a workspace operation.
- Starting determines Running Revision and Running Executable. Accepting determines Current Revision.
- Activating resolves the accepted suite and instantiates its rendered dispatch module for the existing listener.
- Mirroring uses exactly the files of the selected projection. The Git commit retains its predecessor as history.
- Binding uses an operation declared by its owning Prism and a host implementation. Dispatching invokes that implementation when the Run decision and effective grant allow it.
- Executing follows continuation κ values until a terminal block and evaluates the selected Run dispatch with the supplied route and grant.
- Bootstrapping consumes the locally projected engine blocks and starts Run. Resolving uses the accepted revision and yields the verified implementation. Activating changes the serving revision.
- Admitting binds a request to one serving implementation. Failure preserves the previous serving implementation.
- Block Verifying consumes the requested κ, the BLAKE3 digest of the wire bytes, the payload length, its position and continuation presence. The serving Run Executable yields acceptance or refusal.
- Membership Verifying uses ordered κ values of existing DAG-CBOR member names. Comparing detects missing, unexpected or duplicate names and requires the root and Run component. The verifier carries its state within one call to verify_revision.
- Disclosure Checking uses the current time and the latest deadline among covering disclosures. The selected Run Executable permits release while any covering deadline is in the future.
- Run Rendering consumes the selected Access Control policy and the public read binding. Its first applicable rule and permit obligations determine the public read program. Run Executing consumes current disclosure facts to decide release.
- Change Authorization is rendered from the selected Access Control policy for the modeled mutation. A change grant and a current base are necessary to advance the root.
- The native run command starts the release image. The image execution contract belongs to the root operation model. The current Run Prism supplies the existing executable, dispatch and activation bindings.
- Publication consumes a namespace-authorized promotion of the verified release κ. A transport or mirror receipt cannot authorize it.
- Bind the executable selected by the release revision to the container engine and platform. Activation remains separate from channel publication.
- The running controller checks an explicit MCP namespace target before dispatch. A namespace lookup can read a separately pinned revision without switching the active implementation.

# run Specification

<!-- Generated by Prism from prism/spec.json. Change the app through your agent with /prism, not by editing this file. -->

## Purpose

Run: Start the HTTP listener from the rendered core WebAssembly module and dispatch workspace requests under the supplied host grant.

## Requirements

### Requirement: Always refuse when grant is none

The app SHALL answer `refuse` when grant is none.

Verified: to be proved by Lean for every request (INV-001, theorem `inv001Holds`).

#### Scenario: INV-001 holds

- **WHEN** the request is `page none`
- **THEN** the answer SHALL be `refuse`
- **AND** the app answers `refuse`, decided by REQ-001

### Requirement: Never mutate when grant is reader

The app SHALL NOT answer `mutate` when grant is reader.

Verified: to be proved by Lean for every request (INV-002, theorem `inv002Holds`).

#### Scenario: INV-002 holds

- **WHEN** the request is `page reader`
- **THEN** the answer SHALL NOT be `mutate`
- **AND** the app answers `spec`, decided by REQ-009

### Requirement: Never publish when grant is reader

The app SHALL NOT answer `publish` when grant is reader.

Verified: to be proved by Lean for every request (INV-003, theorem `inv003Holds`).

#### Scenario: INV-003 holds

- **WHEN** the request is `page reader`
- **THEN** the answer SHALL NOT be `publish`
- **AND** the app answers `spec`, decided by REQ-009

### Requirement: Always advanced when route is advanced and grant is reader

The app SHALL answer `advanced` when route is advanced and grant is reader.

Verified: to be proved by Lean for every request (INV-004, theorem `inv004Holds`).

#### Scenario: INV-004 holds

- **WHEN** the request is `advanced reader`
- **THEN** the answer SHALL be `advanced`
- **AND** the app answers `advanced`, decided by REQ-012

### Requirement: Always advanced when route is advanced and grant is operator

The app SHALL answer `advanced` when route is advanced and grant is operator.

Verified: to be proved by Lean for every request (INV-005, theorem `inv005Holds`).

#### Scenario: INV-005 holds

- **WHEN** the request is `advanced operator`
- **THEN** the answer SHALL be `advanced`
- **AND** the app answers `advanced`, decided by REQ-012

### Requirement: REQ-001 refuse when grant is none

The app SHALL answer `refuse` when grant is none.

Verified: tested by the acceptance vectors (`rule1`).

#### Scenario: REQ-001 decides

- **WHEN** the request is `page none`
- **THEN** the answer SHALL be `refuse`, decided by REQ-001

### Requirement: REQ-002 lifecycle when grant is participant and route is lifecycle

The app SHALL answer `lifecycle` when grant is participant and route is lifecycle and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule2`).

#### Scenario: REQ-002 decides

- **WHEN** the request is `lifecycle participant`
- **THEN** the answer SHALL be `lifecycle`, decided by REQ-002

### Requirement: REQ-003 refuse when grant is participant

The app SHALL answer `refuse` when grant is participant and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule3`).

#### Scenario: REQ-003 decides

- **WHEN** the request is `page participant`
- **THEN** the answer SHALL be `refuse`, decided by REQ-003

### Requirement: REQ-004 hello when route is initialize

The app SHALL answer `hello` when route is initialize and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule4`).

#### Scenario: REQ-004 decides

- **WHEN** the request is `initialize operator`
- **THEN** the answer SHALL be `hello`, decided by REQ-004

### Requirement: REQ-005 pong when route is ping

The app SHALL answer `pong` when route is ping and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule5`).

#### Scenario: REQ-005 decides

- **WHEN** the request is `ping operator`
- **THEN** the answer SHALL be `pong`, decided by REQ-005

### Requirement: REQ-006 catalog when route is list

The app SHALL answer `catalog` when route is list and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule6`).

#### Scenario: REQ-006 decides

- **WHEN** the request is `list operator`
- **THEN** the answer SHALL be `catalog`, decided by REQ-006

### Requirement: REQ-007 readblock when route is readblock

The app SHALL answer `readblock` when route is readblock and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule7`).

#### Scenario: REQ-007 decides

- **WHEN** the request is `readblock operator`
- **THEN** the answer SHALL be `readblock`, decided by REQ-007

### Requirement: REQ-008 refuse when grant is public

The app SHALL answer `refuse` when grant is public and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule8`).

#### Scenario: REQ-008 decides

- **WHEN** the request is `page public`
- **THEN** the answer SHALL be `refuse`, decided by REQ-008

### Requirement: REQ-009 spec when route is page

The app SHALL answer `spec` when route is page and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule9`).

#### Scenario: REQ-009 decides

- **WHEN** the request is `page operator`
- **THEN** the answer SHALL be `spec`, decided by REQ-009

### Requirement: REQ-010 wasm when route is binary

The app SHALL answer `wasm` when route is binary and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule10`).

#### Scenario: REQ-010 decides

- **WHEN** the request is `binary operator`
- **THEN** the answer SHALL be `wasm`, decided by REQ-010

### Requirement: REQ-011 workspace when route is workspace

The app SHALL answer `workspace` when route is workspace and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule11`).

#### Scenario: REQ-011 decides

- **WHEN** the request is `workspace operator`
- **THEN** the answer SHALL be `workspace`, decided by REQ-011

### Requirement: REQ-012 advanced when route is advanced

The app SHALL answer `advanced` when route is advanced and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule12`).

#### Scenario: REQ-012 decides

- **WHEN** the request is `advanced operator`
- **THEN** the answer SHALL be `advanced`, decided by REQ-012

### Requirement: REQ-013 model when route is prism

The app SHALL answer `model` when route is prism and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule13`).

#### Scenario: REQ-013 decides

- **WHEN** the request is `prism operator`
- **THEN** the answer SHALL be `model`, decided by REQ-013

### Requirement: REQ-014 spec when route is specification

The app SHALL answer `spec` when route is specification and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule14`).

#### Scenario: REQ-014 decides

- **WHEN** the request is `specification operator`
- **THEN** the answer SHALL be `spec`, decided by REQ-014

### Requirement: REQ-015 wasm when route is executable

The app SHALL answer `wasm` when route is executable and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule15`).

#### Scenario: REQ-015 decides

- **WHEN** the request is `executable operator`
- **THEN** the answer SHALL be `wasm`, decided by REQ-015

### Requirement: REQ-016 mutate when route is change and grant is operator

The app SHALL answer `mutate` when route is change and grant is operator and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule16`).

#### Scenario: REQ-016 decides

- **WHEN** the request is `change operator`
- **THEN** the answer SHALL be `mutate`, decided by REQ-016

### Requirement: REQ-017 publish when route is release and grant is operator

The app SHALL answer `publish` when route is release and grant is operator and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule17`).

#### Scenario: REQ-017 decides

- **WHEN** the request is `release operator`
- **THEN** the answer SHALL be `publish`, decided by REQ-017

### Requirement: REQ-018 projection when route is export

The app SHALL answer `projection` when route is export and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule18`).

#### Scenario: REQ-018 decides

- **WHEN** the request is `export operator`
- **THEN** the answer SHALL be `projection`, decided by REQ-018

### Requirement: REQ-019 mirror when route is mirror and grant is operator

The app SHALL answer `mirror` when route is mirror and grant is operator and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule19`).

#### Scenario: REQ-019 decides

- **WHEN** the request is `mirror operator`
- **THEN** the answer SHALL be `mirror`, decided by REQ-019

### Requirement: REQ-020 evaluate when route is decision

The app SHALL answer `evaluate` when route is decision and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule20`).

#### Scenario: REQ-020 decides

- **WHEN** the request is `decision operator`
- **THEN** the answer SHALL be `evaluate`, decided by REQ-020

### Requirement: REQ-021 recordpin when route is pinrequest and grant is operator

The app SHALL answer `recordpin` when route is pinrequest and grant is operator and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule21`).

#### Scenario: REQ-021 decides

- **WHEN** the request is `pinrequest operator`
- **THEN** the answer SHALL be `recordpin`, decided by REQ-021

### Requirement: REQ-022 readpin when route is pinread and grant is operator

The app SHALL answer `readpin` when route is pinread and grant is operator and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule22`).

#### Scenario: REQ-022 decides

- **WHEN** the request is `pinread operator`
- **THEN** the answer SHALL be `readpin`, decided by REQ-022

### Requirement: REQ-023 withdrawpin when route is pinrelease and grant is operator

The app SHALL answer `withdrawpin` when route is pinrelease and grant is operator and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule23`).

#### Scenario: REQ-023 decides

- **WHEN** the request is `pinrelease operator`
- **THEN** the answer SHALL be `withdrawpin`, decided by REQ-023

### Requirement: REQ-024 prismaddress when route is prismaddress

The app SHALL answer `prismaddress` when route is prismaddress and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule24`).

#### Scenario: REQ-024 decides

- **WHEN** the request is `prismaddress operator`
- **THEN** the answer SHALL be `prismaddress`, decided by REQ-024

### Requirement: REQ-025 resolveprism when route is resolveprism

The app SHALL answer `resolveprism` when route is resolveprism and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule25`).

#### Scenario: REQ-025 decides

- **WHEN** the request is `resolveprism operator`
- **THEN** the answer SHALL be `resolveprism`, decided by REQ-025

### Requirement: REQ-026 verifyrevision when route is verifyrevision

The app SHALL answer `verifyrevision` when route is verifyrevision and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule26`).

#### Scenario: REQ-026 decides

- **WHEN** the request is `verifyrevision operator`
- **THEN** the answer SHALL be `verifyrevision`, decided by REQ-026

### Requirement: REQ-027 putblock when route is putblock and grant is operator

The app SHALL answer `putblock` when route is putblock and grant is operator and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule27`).

#### Scenario: REQ-027 decides

- **WHEN** the request is `putblock operator`
- **THEN** the answer SHALL be `putblock`, decided by REQ-027

### Requirement: REQ-028 executeblocks when route is executeblocks and grant is operator

The app SHALL answer `executeblocks` when route is executeblocks and grant is operator and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule28`).

#### Scenario: REQ-028 decides

- **WHEN** the request is `executeblocks operator`
- **THEN** the answer SHALL be `executeblocks`, decided by REQ-028

### Requirement: REQ-029 advertise when route is advertise and grant is operator

The app SHALL answer `advertise` when route is advertise and grant is operator and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule29`).

#### Scenario: REQ-029 decides

- **WHEN** the request is `advertise operator`
- **THEN** the answer SHALL be `advertise`, decided by REQ-029

### Requirement: REQ-030 discover when route is discover and grant is operator

The app SHALL answer `discover` when route is discover and grant is operator and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule30`).

#### Scenario: REQ-030 decides

- **WHEN** the request is `discover operator`
- **THEN** the answer SHALL be `discover`, decided by REQ-030

### Requirement: REQ-031 exchange when route is exchange

The app SHALL answer `exchange` when route is exchange and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule31`).

#### Scenario: REQ-031 decides

- **WHEN** the request is `exchange operator`
- **THEN** the answer SHALL be `exchange`, decided by REQ-031

### Requirement: REQ-032 disclosure when route is disclosure and grant is operator

The app SHALL answer `disclosure` when route is disclosure and grant is operator and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule32`).

#### Scenario: REQ-032 decides

- **WHEN** the request is `disclosure operator`
- **THEN** the answer SHALL be `disclosure`, decided by REQ-032

### Requirement: REQ-033 publicstate when route is publicstate and grant is operator

The app SHALL answer `publicstate` when route is publicstate and grant is operator and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule33`).

#### Scenario: REQ-033 decides

- **WHEN** the request is `publicstate operator`
- **THEN** the answer SHALL be `publicstate`, decided by REQ-033

### Requirement: REQ-034 prepareproposal when route is prepareproposal and grant is operator

The app SHALL answer `prepareproposal` when route is prepareproposal and grant is operator and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule34`).

#### Scenario: REQ-034 decides

- **WHEN** the request is `prepareproposal operator`
- **THEN** the answer SHALL be `prepareproposal`, decided by REQ-034

### Requirement: REQ-035 lifecycle when route is lifecycle

The app SHALL answer `lifecycle` when route is lifecycle and no earlier rule matches.

Verified: tested by the acceptance vectors (`rule35`).

#### Scenario: REQ-035 decides

- **WHEN** the request is `lifecycle operator`
- **THEN** the answer SHALL be `lifecycle`, decided by REQ-035

### Requirement: Otherwise refuse

The app SHALL answer `refuse` when no rule matches.

Verified: tested by the acceptance vectors.

#### Scenario: No rule matches

- **WHEN** the request is `change reader`
- **THEN** the answer SHALL be `refuse`

### Requirement: The first matching rule decides

The app SHALL try REQ-001, REQ-002, REQ-003, REQ-004, REQ-005, REQ-006, REQ-007, REQ-008, REQ-009, REQ-010, REQ-011, REQ-012, REQ-013, REQ-014, REQ-015, REQ-016, REQ-017, REQ-018, REQ-019, REQ-020, REQ-021, REQ-022, REQ-023, REQ-024, REQ-025, REQ-026, REQ-027, REQ-028, REQ-029, REQ-030, REQ-031, REQ-032, REQ-033, REQ-034, REQ-035 in that order, and the first rule that matches SHALL decide.

Verified: tested by the acceptance vectors.

#### Scenario: Two rules match

- **WHEN** the request is `page none`
- **THEN** the answer SHALL be `refuse`, decided by REQ-001, the earlier rule

### Requirement: Request and answers

The app SHALL read one request as one line of 2 fields separated by single spaces, in this order, and SHALL answer exactly one of `spec`, `wasm`, `hello`, `pong`, `catalog`, `workspace`, `advanced`, `model`, `mutate`, `publish`, `projection`, `mirror`, `refuse`, `evaluate`, `recordpin`, `readpin`, `withdrawpin`, `prismaddress`, `resolveprism`, `verifyrevision`, `putblock`, `readblock`, `executeblocks`, `advertise`, `discover`, `exchange`, `disclosure`, `publicstate`, `prepareproposal`, `lifecycle`, or `invalid` for anything else.

| Field | Accepts | Means |
| --- | --- | --- |
| `route` | `page`, `binary`, `initialize`, `ping`, `list`, `workspace`, `advanced`, `prism`, `specification`, `executable`, `change`, `release`, `export`, `mirror`, `unknown`, `decision`, `pinrequest`, `pinread`, `pinrelease`, `prismaddress`, `resolveprism`, `verifyrevision`, `putblock`, `readblock`, `executeblocks`, `advertise`, `discover`, `exchange`, `disclosure`, `publicstate`, `prepareproposal`, `lifecycle` |  |
| `grant` | `operator`, `reader`, `none`, `federation`, `public`, `participant` |  |

| Answer | Means |
| --- | --- |
| `spec` |  |
| `wasm` |  |
| `hello` |  |
| `pong` |  |
| `catalog` |  |
| `workspace` |  |
| `advanced` |  |
| `model` |  |
| `mutate` |  |
| `publish` |  |
| `projection` |  |
| `mirror` |  |
| `refuse` |  |
| `evaluate` |  |
| `recordpin` |  |
| `readpin` |  |
| `withdrawpin` |  |
| `prismaddress` |  |
| `resolveprism` |  |
| `verifyrevision` |  |
| `putblock` |  |
| `readblock` |  |
| `executeblocks` |  |
| `advertise` |  |
| `discover` |  |
| `exchange` |  |
| `disclosure` |  |
| `publicstate` |  |
| `prepareproposal` |  |
| `lifecycle` |  |
| `invalid` | the request is malformed |

Verified: reading a request is tested, not proved.

#### Scenario: A malformed request is invalid

- **WHEN** the request is not 2 fields in this order
- **THEN** the answer SHALL be `invalid`

## Examples

No example yet.

## What is proved and what is tested

Lean proves each property marked proved above, for every request that decodes, with no exceptions and no sampling. The proof is about `judge`, the function the WebAssembly guest runs, because both come from the same model.

The parsing of requests is tested, not proved: the acceptance vectors in the app replay through the built guest, including malformed and oversized requests.

Nothing here says the rules are the right rules. That is the part only you can judge.

## Files

- `prism/spec.json` is this spec as data.
- `src/Run.lex.tex` is the LexLean model generated from it. It is the single source of the app.
