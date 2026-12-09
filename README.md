# UOR Containers

Draft workspace revision `7068783a788c632226acdaf9e9329e34c21d949d5897962183fa1d0788279517`.

With Node.js 22 or newer on PATH, start the checked-in executable from this clone.

```sh
./run --address 127.0.0.1 --port 8765
```

Open http://127.0.0.1:8765/ for the specification. Connect an MCP client using Streamable HTTP at http://127.0.0.1:8765/mcp. The clone starts offline. Set CONTAINERS_API_TOKEN before startup to enable authenticated workspace mutations. A non-loopback listener requires a token.

To reproduce the binary offline, pipe prisms/run.json into node runtime/compile-cli.mjs and compare the output with the tracked WASM file. The root selects the Run Prism. Its stored rules render the [executable WASM](objects/5b37fb82ac99e9403faa21274b5fd2320a8f3351272b4e477f37843bad41c49d.wasm). Instantiation starts the listener through the host socket capability. WASM selects the operation for each request. The host supplies HTTP framing and object I/O.

[Specification](SPECIFICATION.md) · [Root Prism](prisms/uor-containers.json) · [Run Prism](prisms/run.json)

Changes accepted by this clone are written under .uor/. For release publication, configure GITHUB_TOKEN and call publish_release over authenticated HTTP MCP with the desired tag and revision. The server verifies the revision on GitHub and creates a missing tag at the verified commit. get_workspace reports the accepted revision and the running revision and WASM digest.

## External client and revision model

Copy the generated client directory outside the checkout, install its requirements, and import connect from client.py. Use async with connect(endpoint, token) and await client.apply_change(expected_revision, documents). contract.json identifies the generating revision and pins the root and client models.

[Client Prism](prisms/client.json) · [Operation contract](client/contract.json) · [UML classes](models/apply_change/classes.puml) · [UML states](models/apply_change/states.puml) · [UML sequence](models/apply_change/sequence.puml)

With the workspace running locally, use `python client/verify.py http://127.0.0.1:8765/mcp` to reproduce the API migration check. This reads the live projection and applies its test changes only to disposable local copies.

The object-space resolver defines κ-addressed block sequences. Use put_block and read_block through MCP. execute_block_sequence evaluates the selected Run decision. The host may grant a peer by setting CONTAINERS_BLOCK_PEER to its MCP endpoint and CONTAINERS_BLOCK_PEER_TOKEN to its independent credential. Run python client/verify-blocks.py against the MCP URL to exercise offline and federated traversal.

## Public distribution

Set CONTAINERS_PUBLIC_ORIGIN to the canonical HTTPS origin and provide CONTAINERS_TLS_CERT, CONTAINERS_TLS_KEY and CONTAINERS_API_TOKEN to run. The same listener serves HTTP MCP over TLS. Public callers can initialize, ping, list the public catalog and read a block by κ. To look up public IPFS providers, set CONTAINERS_PUBLIC_ROUTER to an HTTPS origin and call discover_revision with scope public. The workspace sends the CIDv1 representation of the requested κ to that origin. Responses are routing observations, independent of disclosure and retention. The adapter implements the JSON peer-record profile.

An operator reads the version with get_public_revision and submits set_public_revision with that version. Publication requires the complete local revision and a future expires value in Unix milliseconds. Withdrawal or expiry ends future reads from this origin. Copies already received can still be verified offline.
