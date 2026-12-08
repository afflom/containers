# UOR Containers

Draft workspace revision `1411bda886d21368e25fa6cf32b185ad1c458408bec2ce66d9227ecdfaeb4dc2`.

With Node.js 22 or newer on PATH, start the checked-in executable from this clone.

```sh
./run --address 127.0.0.1 --port 8765
```

Open http://127.0.0.1:8765/ for the specification. Connect an MCP client using Streamable HTTP at http://127.0.0.1:8765/mcp. The clone starts offline. Set CONTAINERS_API_TOKEN before startup to enable authenticated workspace mutations. A non-loopback listener requires a token.

To reproduce the binary offline, pipe prisms/run.json into node runtime/compile-cli.mjs and compare the output with the tracked WASM file. The root selects the Run Prism. Its stored rules render the [executable WASM](objects/3d51b7435cb7d5587b9837cbf6b891a84bc2729f08a58f232d7ef8aa7713fc92.wasm). Instantiation starts the listener through the host socket capability. WASM selects the operation for each request. The host supplies HTTP framing and object I/O.

[Specification](SPECIFICATION.md) · [Root Prism](prisms/uor-containers.json) · [Run Prism](prisms/run.json)

Changes accepted by this clone are written under .uor/. For release publication, configure GITHUB_TOKEN and call publish_release over authenticated HTTP MCP with a Git tag already containing the requested workspace revision.
