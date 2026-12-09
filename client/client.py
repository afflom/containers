"""Generated external client for a pinned Containers workspace. Use connect() from outside the clone."""
import hashlib
import json
from contextlib import asynccontextmanager
from pathlib import Path

import httpx
from jsonschema import validate
from mcp import ClientSession
from mcp.client.streamable_http import streamable_http_client

CONTRACT = json.loads(Path(__file__).with_name("contract.json").read_text())


def decision(event):
    for rule in CONTRACT["decisions"]:
        if all(p == {"field": "event", "op": "is", "value": event} for p in rule["when"]):
            return rule["then"]
    return CONTRACT["otherwise"]


class Client:
    def __init__(self, session, namespace=None):
        self.session = session
        self.namespace = namespace

    async def call(self, operation, **arguments):
        validate(arguments, CONTRACT["operations"][operation])
        target = arguments.get("namespace") if operation == "resolve_namespace" else self.namespace
        meta = {"uor/namespace": target} if target is not None else None
        result = await self.session.call_tool(operation, arguments, meta=meta)
        if result.isError:
            raise ValueError(result.content[0].text)
        if operation in CONTRACT.get("results", {}):
            validate(result.structuredContent, CONTRACT["results"][operation])
        return result.structuredContent

    async def submit_to_namespace(self, proposal, destination, *, scope="local"):
        """Record the local request and deliver its verified envelope through the destination API."""
        if self.namespace is None or self.namespace != destination.namespace:
            raise ValueError("Select the same explicit destination namespace on both clients")
        await self.call("submit_release_proposal", proposal=proposal, scope="local")
        packet = await self.call("export_namespace_submission", namespace=self.namespace, proposal=proposal)
        return await destination.call("receive_namespace_submission", scope=scope, **packet)

    async def verify_with_trace(self, *, traceparent=None, **arguments):
        """Return the verification result and its optional OpenTelemetry receipt."""
        validate(arguments, CONTRACT["operations"]["verify_revision"])
        meta = {"traceparent": traceparent} if traceparent is not None else None
        if self.namespace is not None:
            meta = {**(meta or {}), "uor/namespace": self.namespace}
        response = await self.session.call_tool("verify_revision", arguments, meta=meta)
        receipt = (response.meta or {}).get("uor/containers/otel")
        if response.isError:
            error = ValueError(response.content[0].text)
            error.trace_receipt = receipt
            raise error
        validate(response.structuredContent, CONTRACT["results"]["verify_revision"])
        return response.structuredContent, receipt

    async def read_trace(self, receipt):
        """Verify the trace block by κ and decode its OTLP/JSON payload."""
        import base64
        import cbor2
        from blake3 import blake3
        address = receipt["address"]
        result = await self.call("read_block", address=address)
        if result["address"] != address or result["outcome"] != "use":
            raise ValueError("Trace block unavailable")
        wire = base64.b64decode(result["bytes"], validate=True)
        if "blake3:" + blake3(wire).hexdigest() != address:
            raise ValueError("Trace block identity differs")
        record = cbor2.loads(wire)
        if set(record) != {"data"} or not isinstance(record["data"], bytes) or cbor2.dumps(record, canonical=True) != wire:
            raise ValueError("Invalid trace block")
        payload = json.loads(record["data"])
        spans = [s for r in payload["resourceSpans"] for group in r["scopeSpans"] for s in group["spans"]]
        if not spans or any(s["traceId"] != receipt["trace_id"] for s in spans) or not any(
            s["spanId"] == receipt["span_id"] for s in spans
        ):
            raise ValueError("Trace receipt differs from recorded spans")
        return payload

    async def apply_change(self, expected_revision, documents):
        if decision("request") != "write":
            raise ValueError("Client Prism refused change submission")
        roles = CONTRACT["mutation"]
        result = await self.call("apply_change", **{roles["base"]: expected_revision, roles["changes"]: documents})
        if decision("receipt") != "read":
            raise ValueError("Client Prism refused receipt readback")
        view = await self.call("get_prism", name=CONTRACT["root"], revision=result["revision"])
        if expected_revision not in (result["base"], result.get("base_address")) or view["revision"] != result["revision"]:
            raise ValueError("Receipt does not identify the accepted change")
        for member, submitted in documents.items():
            actual = await self.call("get_prism", name=member, revision=result["revision"])
            if actual["document"] != submitted:
                raise ValueError("Accepted member differs from the submitted document")
        return result


@asynccontextmanager
async def connect(endpoint, token=None, *, namespace=None, timeout=httpx.Timeout(5.0, read=None)):
    """Connect with an optional HTTPX timeout for workspace operations."""
    headers = {"Authorization": "Bearer " + token} if token else {}
    async with httpx.AsyncClient(headers=headers, trust_env=False, timeout=timeout) as http:
        async with streamable_http_client(endpoint, http_client=http) as (reader, writer, _):
            async with ClientSession(reader, writer) as session:
                await session.initialize()
                client = Client(session, namespace)
                state = await client.call("get_workspace")
                running = state["api"]["revision"]
                members = {name: part["model"] for name, part in state["members"].items()}
                if members != CONTRACT["members"]:
                    raise ValueError("Active suite differs from generated client pin")
                root = await client.call("get_prism", name=CONTRACT["root"], revision=running)
                model = json.dumps(root["document"], sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode()
                if hashlib.sha256(model).hexdigest() != CONTRACT["root_model"]:
                    raise ValueError("Running root differs from generated client pin")
                running_client = await client.call("get_prism", name="client", revision=running)
                client_bytes = json.dumps(running_client["document"], sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode()
                if hashlib.sha256(client_bytes).hexdigest() != CONTRACT["client_model"]:
                    raise ValueError("Running Client Prism differs from generated client pin")
                advertised = (await session.list_tools()).tools
                tools = {tool.name: tool.inputSchema for tool in advertised}
                results = {tool.name: tool.outputSchema for tool in advertised if tool.outputSchema is not None}
                if results != CONTRACT['results']:
                    raise ValueError('Running result contract differs from generated client pin')
                if tools != CONTRACT["operations"]:
                    raise ValueError("Running API differs from generated contract")
                yield client
