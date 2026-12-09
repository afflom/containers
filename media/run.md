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
