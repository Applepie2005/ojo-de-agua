# API

La referencia interactiva, con el stack levantado, es `http://localhost:8000/docs`. Los cuerpos de parcela, clima, balance, recomendación y alerta están en [docs/CONTRATOS.md](../CONTRATOS.md).

Autenticación de las rutas del agricultor: `Authorization: Bearer <JWT>`.

Autenticación de las rutas internas: cabecera `X-Service-Key` igual a `SERVICE_KEY`. El MCP usa el mismo valor en `MCP_SERVICE_KEY`.

## Públicas

| Método | Ruta | Para qué |
| --- | --- | --- |
| GET | `/health` | `{"status":"ok"}` |
| GET | `/catalogo` | cultivos, etapas y texturas |
| POST | `/auth/registro` | crea cuenta |
| POST | `/auth/login` | devuelve el token |
| GET | `/auth/me` | usuario del token |
| GET | `/parcelas` | parcelas del usuario |
| POST | `/parcelas` | crea parcela |
| GET | `/parcelas/{id}` | detalle, si es suya |
| PATCH | `/parcelas/{id}` | actualiza |
| DELETE | `/parcelas/{id}` | borra en cascada |
| GET | `/parcelas/{id}/clima` | serie guardada |
| GET | `/parcelas/{id}/balance` | serie de balance |
| POST | `/parcelas/{id}/clima/actualizar` | Open-Meteo y recálculo. No usa OpenAI |
| POST | `/parcelas/{id}/analisis` | recomendación del día o llamada a n8n |
| GET | `/parcelas/{id}/recomendaciones` | historial |
| GET | `/parcelas/{id}/alertas` | alertas de la parcela |
| PATCH | `/alertas/{id}/vista` | marca la alerta como vista |
| GET | `/parcelas/{id}/workflow-runs` | ejecuciones del análisis |
| GET | `/workflow-runs/{id}` | una ejecución con sus pasos |

## Internas

Pensadas para n8n y para el MCP. No las llama el navegador.

| Método | Ruta | Para qué |
| --- | --- | --- |
| GET | `/interno/parcelas` | listado para el cron de clima |
| GET | `/interno/parcelas/{id}/contexto` | parcela, clima, balance y último balance |
| POST | `/interno/parcelas/{id}/clima/actualizar` | misma actualización de clima, sin JWT |
| POST | `/interno/recomendaciones` | guarda el texto de los agentes |
| POST | `/interno/alertas` | crea alerta solo si el riesgo es medio o alto |
| POST | `/interno/workflow-runs/{id}/pasos` | actualiza un paso |
| POST | `/interno/workflow-runs/{id}/completar` | cierra la ejecución |

## Herramientas MCP

En `http://localhost:8010/tools`. Cada POST a `/tools/{nombre}` lleva `{"arguments": {...}}` y el servidor reenvía a la API interna.

| Herramienta | Argumento principal | Efecto |
| --- | --- | --- |
| `obtener_parcela` | `parcel_id` | contexto completo |
| `obtener_clima` | `parcel_id` | serie climática |
| `obtener_balance` | `parcel_id` | serie de balance |
| `guardar_recomendacion` | textos y `risk_level` | persiste la recomendación |
| `crear_alerta` | `parcel_id`, riesgo y mensaje | alerta solo en riesgo medio o alto |

También acepta JSON-RPC en el mismo servicio, para un cliente MCP que hable ese protocolo.
