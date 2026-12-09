Download the [release client](https://afflom.github.io/containers/).

# UOR Containers

Draft workspace revision `eb86a79b69a7d0d8e30068812efa220e529df7c35923a315c17f4bd531b9d863`.

On Linux x86-64 with glibc, /proc, memfd execution and liblzma.so.5, run the checked-in native bootstrap. The verified engine and Run WASM ship in this clone. Startup works offline.

```sh
./run --address 127.0.0.1 --port 8765
```

Open http://127.0.0.1:8765/ for the specification. Connect an MCP client using Streamable HTTP at http://127.0.0.1:8765/mcp. The clone starts offline. Set CONTAINERS_API_TOKEN before startup to enable authenticated workspace mutations. A non-loopback listener requires a token.

To reproduce the binary offline, pipe prisms/run.json into node runtime/compile-cli.mjs and compare the output with the tracked WASM file. The root selects the Run Prism. Its stored rules render the [executable WASM](objects/57a853e39f23fdb000df3a76a42e3a99b383e03c3a423fcc5b60b8a40565f51d.wasm). Instantiation starts the listener through the host socket capability. WASM selects the operation for each request. The host supplies HTTP framing and object I/O.

[Specification](SPECIFICATION.md) · [Root Prism](prisms/uor-containers.json) · [Run Prism](prisms/run.json)

Changes accepted by this clone are written under .uor/. For release publication, configure GITHUB_TOKEN and call publish_release over authenticated HTTP MCP with the desired tag and revision. The server verifies the revision on GitHub and creates a missing tag at the verified commit. get_workspace reports the accepted revision and the running revision and WASM digest.

## External client and revision model

Copy the generated client directory outside the checkout, install its requirements, and import connect from client.py. Use async with connect(endpoint, token) and await client.apply_change(expected_revision, documents). contract.json identifies the generating revision and pins the root and client models.

[Client Prism](prisms/client.json) · [Operation contract](client/contract.json) · [UML classes](models/apply_change/classes.puml) · [UML states](models/apply_change/states.puml) · [UML sequence](models/apply_change/sequence.puml)

With the workspace running locally, use `python client/verify.py http://127.0.0.1:8765/mcp` to reproduce the API migration check. This reads the live projection and applies its test changes only to disposable local copies.

The object-space resolver defines κ-addressed block sequences. Use put_block and read_block through MCP. execute_block_sequence evaluates the selected Run decision. The host may grant a peer by setting CONTAINERS_BLOCK_PEER to its MCP endpoint and CONTAINERS_BLOCK_PEER_TOKEN to its independent credential. Run python client/verify-blocks.py against the MCP URL to exercise offline and federated traversal.

## Public distribution

Set CONTAINERS_PUBLIC_ORIGIN to the canonical HTTPS origin and provide CONTAINERS_TLS_CERT, CONTAINERS_TLS_KEY and CONTAINERS_API_TOKEN to run. The same listener serves HTTP MCP over TLS. Public callers can initialize, ping, list the public catalog and read a block by κ. To look up public IPFS providers, set CONTAINERS_PUBLIC_ROUTER to an HTTPS origin and call discover_revision with scope public. The workspace sends the CIDv1 representation of the requested κ to that origin. Responses are routing observations, independent of disclosure and retention. The adapter implements the JSON peer-record profile. For public advertisement configure CONTAINERS_IPNI_INDEXER as an HTTPS ingest origin and CONTAINERS_IPNI_KEY as the path to a stable Ed25519 PEM private key. On the same HTTPS listener, GET /ipni/v1/ad/head and /ipni/v1/ad/{cid} render signed chain metadata. GET or HEAD /ipfs/{cid}?format=raw serves disclosed block bytes. All mutations use HTTP MCP. On a consumer, set CONTAINERS_PUBLIC_ROUTER and CONTAINERS_PUBLIC_RETRIEVAL=internet, then call verify_revision with the revision κ and public scope. No content-peer URL is required. The loopback setting restricts verification to local test participants.

An operator reads the version with get_public_revision and submits set_public_revision with that version. Publication requires the complete local revision and a future expires value in Unix milliseconds. Withdrawal or expiry ends future reads from this origin. Copies already received can still be verified offline. advertise_revision with public scope enrolls the active disclosure version. The API persists a signed advertisement before attempting PUT /announce. Submitted means the ingest server returned HTTP 200 or 204. Index visibility and retention are separate observations. The workspace retries pending heads and reannounces after 22 hours. Withdrawal, expiry or disclosure replacement schedules a signed context removal. Previously public metadata may persist at indexers. get_public_revision reports the enrolled version and the most recent submission time for the current head at the configured indexer. An origin withdrawal affects future reads immediately. Indexer updates follow its next successful synchronization. For a public block read, the API checks the admitted policy before resolution. After preparing the response it enforces both the admitted and currently serving policies against current disclosure evidence before committing headers or bytes. Any current covering revision is sufficient. Expiry at the deadline denies the read. This boundary applies to MCP and raw GET and HEAD. The fixed empty identity CID used by the raw gateway probe has no stored content. It remains subject to the public read policy. Each admitted and current Run executable supplies its own public read policy program. It permits the fixed empty gateway probe only under a fulfillable public read Permit.

## OpenTelemetry

The OpenTelemetry Prism records authorized verify_revision traces locally and returns the trace ID, server span ID and block κ through HTTP MCP. Use the generated client’s verify_with_trace and read_trace methods to retrieve the verified OTLP/JSON document.

Acceptance records a revision in the object store. Run MUST verify its selected implementation before serving it. A failed activation MUST retain the serving generation. Each request MUST use the generation that admitted it through completion. Activation MUST bind the selected Run WASM to the Run and Access Control models that generate its public read decision. See [Run states](models/run/states.puml) and [startup and activation](models/run/sequence.puml).
