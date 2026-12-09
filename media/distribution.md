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
