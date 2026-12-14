# Diagrama de arquitectura

Ojo de Agua separa la decisión numérica de la redacción. La API calcula clima y balance. Los agentes solo explican ese resultado. El servidor MCP no habla con PostgreSQL: llama a la misma API interna que usa n8n.

```mermaid
flowchart TB
  subgraph usuario [Agricultor]
    Panel[Dashboard React]
  end

  subgraph aplicacion [Ojo de Agua]
    API[API FastAPI]
    MCP[Servidor MCP]
    N8N[n8n]
    DB[(PostgreSQL)]
  end

  subgraph externos [Servicios externos]
    Meteo[Open-Meteo]
    LLM[OpenAI]
  end

  Panel -->|JWT| API
  API --> DB
  API -->|serie diaria| Meteo
  API -->|webhook de analisis| N8N
  N8N -->|X-Service-Key| API
  N8N --> LLM
  MCP -->|X-Service-Key| API
```

## Recorrido de un análisis

1. El dashboard pide `POST /parcelas/{id}/analisis` con el JWT del agricultor.
2. Si ya hay una recomendación de hoy para esa parcela, la API la devuelve y no llama a OpenAI.
3. Si no hay, la API abre una ejecución (`workflow_runs`) y llama al webhook de n8n.
4. n8n lee el contexto en `GET /interno/parcelas/{id}/contexto`.
5. El agente climático resume lo observado y el pronóstico.
6. El agente de riesgo explica el nivel que ya calculó la API. No lo cambia.
7. El agente de riego redacta el apoyo a la decisión, sin litros ni horas exactas.
8. n8n guarda la recomendación y, si el riesgo es medio o alto, crea una alerta.
9. Cada paso queda en `workflow_run_steps` y el dashboard lo muestra en la pestaña del workflow.

Si n8n no responde, la API tiene un respaldo en `agents_orchestrator.py` con el mismo orden de agentes.

El flujo `clima_diario` corre a las 06:00, hora de Panamá. Recorre las parcelas y actualiza clima y balance. No usa OpenAI.

## Límites de cada pieza

| Pieza | Hace | No hace |
| --- | --- | --- |
| Dashboard | Cuenta, parcela, gráficas, análisis y alertas | No calcula el balance |
| API | Auth, persistencia, ETL, balance, riesgo, caché diaria | No redacta el texto de riego cuando n8n está sano |
| n8n | Ordena a los tres agentes y escribe recomendación y alerta | No consulta Open-Meteo directo |
| MCP | Expone herramientas HTTP/JSON-RPC hacia la API | No abre la base |
| Open-Meteo | Lluvia, temperatura, ET0 y humedad | No conoce la parcela |
| OpenAI | Redacta resúmenes en español | No decide el nivel de riesgo |
