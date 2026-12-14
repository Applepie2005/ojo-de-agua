import os
from typing import Any

import httpx
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel


API_BASE_URL = os.getenv("API_BASE_URL", "http://api:8000")
SERVICE_KEY = os.getenv("MCP_SERVICE_KEY", "change-this-service-key")

app = FastAPI(title="AgroInteligente MCP Server", version="0.1.0")


class ToolCall(BaseModel):
    arguments: dict[str, Any] = {}


class JsonRpcRequest(BaseModel):
    jsonrpc: str = "2.0"
    id: int | str | None = None
    method: str
    params: dict[str, Any] | None = None


async def api_request(method: str, path: str, json: dict | None = None) -> Any:
    headers = {"X-Service-Key": SERVICE_KEY}
    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.request(method, f"{API_BASE_URL}{path}", headers=headers, json=json)
        if response.status_code >= 400:
            raise HTTPException(status_code=response.status_code, detail=response.text)
        return response.json()


TOOLS = [
    {
        "name": "obtener_parcela",
        "description": "Obtiene el contexto completo de una parcela: datos, clima y balance.",
        "inputSchema": {
            "type": "object",
            "properties": {"parcel_id": {"type": "integer"}},
            "required": ["parcel_id"],
        },
    },
    {
        "name": "obtener_clima",
        "description": "Obtiene la serie climatica diaria guardada para una parcela.",
        "inputSchema": {
            "type": "object",
            "properties": {"parcel_id": {"type": "integer"}},
            "required": ["parcel_id"],
        },
    },
    {
        "name": "obtener_balance",
        "description": "Obtiene la serie de balance hidrico estimado para una parcela.",
        "inputSchema": {
            "type": "object",
            "properties": {"parcel_id": {"type": "integer"}},
            "required": ["parcel_id"],
        },
    },
    {
        "name": "guardar_recomendacion",
        "description": "Guarda la recomendacion generada por el flujo multiagente.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "parcel_id": {"type": "integer"},
                "climate_summary": {"type": "string"},
                "risk_summary": {"type": "string"},
                "recommendation_text": {"type": "string"},
                "risk_level": {"type": "string"},
                "source": {"type": "string"},
            },
            "required": ["parcel_id", "climate_summary", "risk_summary", "recommendation_text", "risk_level"],
        },
    },
    {
        "name": "crear_alerta",
        "description": "Crea una alerta preventiva para riesgo medio o alto.",
        "inputSchema": {
            "type": "object",
            "properties": {
                "parcel_id": {"type": "integer"},
                "risk_level": {"type": "string"},
                "message": {"type": "string"},
            },
            "required": ["parcel_id", "risk_level", "message"],
        },
    },
]


async def call_tool(name: str, arguments: dict[str, Any]) -> Any:
    parcel_id = arguments.get("parcel_id")
    if name == "obtener_parcela":
        return await api_request("GET", f"/interno/parcelas/{parcel_id}/contexto")
    if name == "obtener_clima":
        context = await api_request("GET", f"/interno/parcelas/{parcel_id}/contexto")
        return context["weather"]
    if name == "obtener_balance":
        context = await api_request("GET", f"/interno/parcelas/{parcel_id}/contexto")
        return context["balances"]
    if name == "guardar_recomendacion":
        return await api_request("POST", "/interno/recomendaciones", json=arguments)
    if name == "crear_alerta":
        return await api_request("POST", "/interno/alertas", json=arguments)
    raise HTTPException(status_code=404, detail=f"Herramienta desconocida: {name}")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/tools")
def list_tools_http() -> dict[str, Any]:
    return {"tools": TOOLS}


@app.post("/tools/{tool_name}")
async def call_tool_http(tool_name: str, payload: ToolCall) -> Any:
    return await call_tool(tool_name, payload.arguments)


@app.post("/mcp")
async def mcp(request: JsonRpcRequest) -> dict[str, Any]:
    try:
        if request.method == "initialize":
            result = {
                "protocolVersion": "2024-11-05",
                "serverInfo": {"name": "agrointeligente-mcp", "version": "0.1.0"},
                "capabilities": {"tools": {}},
            }
        elif request.method == "tools/list":
            result = {"tools": TOOLS}
        elif request.method == "tools/call":
            params = request.params or {}
            name = params.get("name")
            arguments = params.get("arguments") or {}
            result = {
                "content": [
                    {
                        "type": "text",
                        "text": str(await call_tool(name, arguments)),
                    }
                ]
            }
        else:
            return {"jsonrpc": "2.0", "id": request.id, "error": {"code": -32601, "message": "Metodo no soportado"}}
        return {"jsonrpc": "2.0", "id": request.id, "result": result}
    except HTTPException as exc:
        return {"jsonrpc": "2.0", "id": request.id, "error": {"code": exc.status_code, "message": str(exc.detail)}}
