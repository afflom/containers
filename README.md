# UOR Containers

Draft workspace revision `01ffc417c0e5de5eae6a0a334f5d3c9fc8cf5cf59e03061038716f08878ecc5c`.

With Node.js 22 or newer on PATH, start the checked-in executable from this clone.

```sh
./run --address 127.0.0.1 --port 8765
```

Open http://127.0.0.1:8765/ for the specification. Connect an MCP client using Streamable HTTP at http://127.0.0.1:8765/mcp. The clone starts offline. Set CONTAINERS_API_TOKEN before startup to enable authenticated workspace mutations. A non-loopback listener requires a token.

To reproduce the binary offline, pipe prisms/run.json into node runtime/compile-cli.mjs and compare the output with the tracked WASM file. The root selects the Run Prism. Its stored rules render the [executable WASM](objects/d3daef50ee954015c8bb0fb2fe043687d8714e94200326044b9019e6134a3b1d.wasm). Instantiation starts the listener through the host socket capability. WASM selects the operation for each request. The host supplies HTTP framing and object I/O.

[Specification](SPECIFICATION.md) · [Root Prism](prisms/uor-containers.json) · [Run Prism](prisms/run.json)

Changes accepted by this clone are written under .uor/. For release publication, configure GITHUB_TOKEN and call publish_release over authenticated HTTP MCP with the desired tag and revision. The server verifies the revision on GitHub and creates a missing tag at the verified commit. get_workspace reports the accepted revision and the running revision and WASM digest.

## External client and revision model

Copy the generated client directory outside the checkout, install its requirements, and import connect from client.py. Use async with connect(endpoint, token) and await client.apply_change(expected_revision, documents). contract.json identifies the generating revision and pins the root and client models.

[Client Prism](prisms/client.json) · [Operation contract](client/contract.json) · [UML classes](models/apply_change/classes.puml) · [UML states](models/apply_change/states.puml) · [UML sequence](models/apply_change/sequence.puml)

With the workspace running locally, use `python client/verify.py http://127.0.0.1:8765/mcp` to reproduce the API migration check. This reads the live projection and applies its test changes only to disposable local copies.
