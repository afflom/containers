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
    def __init__(self, session):
        self.session = session

    async def call(self, operation, **arguments):
        validate(arguments, CONTRACT["operations"][operation])
        result = await self.session.call_tool(operation, arguments)
        if result.isError:
            raise ValueError(result.content[0].text)
        if operation in CONTRACT.get("results", {}):
            validate(result.structuredContent, CONTRACT["results"][operation])
        return result.structuredContent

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
async def connect(endpoint, token=None, *, timeout=httpx.Timeout(5.0, read=None)):
    """Connect with an optional HTTPX timeout for workspace operations."""
    headers = {"Authorization": "Bearer " + token} if token else {}
    async with httpx.AsyncClient(headers=headers, trust_env=False, timeout=timeout) as http:
        async with streamable_http_client(endpoint, http_client=http) as (reader, writer, _):
            async with ClientSession(reader, writer) as session:
                await session.initialize()
                client = Client(session)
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
