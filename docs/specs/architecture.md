# Architecture

El diagrama y el recorrido de un análisis están en [docs/arquitectura.md](../arquitectura.md). Esta nota fija las decisiones que ese diagrama no debe contradecir.

## Decisiones

1. **Un solo cálculo del riesgo.** Vive en `backend/app/water_balance.py`. n8n, el respaldo de la API y el dashboard muestran ese nivel. Ningún agente lo sustituye.
2. **La redacción va aparte del número.** Tres papeles, en este orden: agente climático, agente de riesgo, agente de riego. El climático y el de riesgo no recomiendan riego.
3. **Una recomendación por parcela y por día.** La segunda llamada del mismo día reutiliza la fila guardada.
4. **La base solo la toca la API.** El dashboard usa JWT. n8n y el MCP usan `X-Service-Key` sobre rutas `/interno`.
5. **El clima diario no gasta el modelo.** El cron de las 06:00 (`America/Panama`) solo actualiza Open-Meteo y el balance.
6. **Zona horaria de negocio:** `America/Panama`, aunque las marcas `created_at` se guardan en UTC.

## Componentes

| Componente | Responsabilidad |
| --- | --- |
| `frontend/` | Sesión, formulario de parcela, gráficas de lluvia y reserva, riesgo, alertas y progreso del workflow |
| `backend/app/main.py` | Rutas públicas e internas |
| `backend/app/etl.py` | Descarga y guarda la serie de Open-Meteo |
| `backend/app/water_balance.py` | Reserva, consumo y riesgo |
| `backend/app/catalog.py` | Cultivos, Kc, etapas y capacidad por textura |
| `backend/app/agents_orchestrator.py` | Mismo flujo de tres agentes si n8n falla |
| `mcp-server/server.py` | `obtener_parcela`, `obtener_clima`, `obtener_balance`, `guardar_recomendacion`, `crear_alerta` |
| `n8n/workflows/clima_diario.json` | Actualización diaria sin OpenAI |
| `n8n/workflows/analisis_multiagente.json` | Webhook `POST /webhook/analisis` |

## Despliegue local

`docker-compose.yml` levanta PostgreSQL, API, frontend, MCP y n8n. Los puertos locales son 5432, 8000, 5173, 8010 y 5678.
