# Ojo de Agua — guía de arranque

Ojo de Agua es un prototipo para pequeños agricultores. Permite registrar parcelas, consultar clima real de Open-Meteo, calcular un balance hídrico estimado y solicitar una recomendación de apoyo generada por tres agentes coordinados en n8n.

El nombre viene del interior: el ojo de agua es el manantial de la finca. Solo se conservan con el nombre anterior la base de PostgreSQL (`agrointeligente`) y los volúmenes de Docker (`agrointeligente_*`): cambiarlos crearía una base y volúmenes vacíos y se perderían los datos del entorno que ya corre.

## Componentes

- `backend/`: API FastAPI, autenticacion, parcelas, ETL Open-Meteo, balance hidrico y endpoints internos.
- `frontend/`: dashboard React + Vite.
- `mcp-server/`: herramientas HTTP/MCP que llaman a la API interna.
- `n8n/workflows/`: workflows exportables de clima diario y analisis multiagente.
- `docker-compose.yml`: PostgreSQL, API, frontend, MCP y n8n.

## Arranque local

1. Copia las variables:

```bash
cp .env.example .env
```

2. Edita `.env` y cambia al menos:

```bash
JWT_SECRET=un-secreto-local
SERVICE_KEY=una-clave-interna
MCP_SERVICE_KEY=una-clave-interna
OPENAI_API_KEY=sk-...
```

`SERVICE_KEY` y `MCP_SERVICE_KEY` deben tener el mismo valor.

3. Levanta el stack:

```bash
docker compose up --build
```

4. Abre:

- Dashboard: http://localhost:5173
- API: http://localhost:8000/docs
- n8n: http://localhost:5678
- MCP Server: http://localhost:8010/health

## Cuentas demo (desarrollo)

Al arrancar la API se crean estas cuentas si no existen:

| Correo | Contrasena |
|--------|------------|
| `agricultor@demo.com` | `AgroDemo123` |
| `agricultor@example.com` | `agro12345` |

## Demo recomendada

1. Entra con una cuenta demo o crea una cuenta nueva en el dashboard.
2. Crea una parcela con coordenadas de ejemplo: latitud `8.43`, longitud `-82.43`.
3. Pulsa **Actualizar clima**. La API consulta Open-Meteo, guarda la serie diaria y recalcula el balance.
4. Pulsa **Analizar**. La API llama al webhook de n8n. Si existe una recomendacion del dia, reutiliza esa recomendacion y evita una llamada nueva a OpenAI.
5. Repite con un segundo usuario y confirma que no ve la parcela del primero.

## n8n

Al levantar Docker, el contenedor `n8n` importa automaticamente los workflows de `n8n/workflows/` la primera vez:

- `clima_diario.json`: cron diario a las 06:00. No usa OpenAI.
- `analisis_multiagente.json`: webhook POST `/webhook/analisis`. Ejecuta Agente Climatico, Agente de Riesgo y Agente de Riego.

Si el analisis devuelve **404** en el webhook (tras duplicar flujos o importar a mano), borre solo el volumen de n8n y vuelva a levantar el servicio (vuelve a pedir cuenta en `http://localhost:5678`):

```bash
docker compose rm -sf n8n
docker volume rm agrointeligente_n8n-data
docker compose up -d --build n8n
```

No use `docker compose down -v` si no quiere borrar tambien PostgreSQL.

En el dashboard, la pestana **Workflow n8n** muestra el progreso paso a paso y el historial de ejecuciones.

El workflow de analisis usa `OPENAI_API_KEY`, `OPENAI_MODEL`, `API_BASE_URL` y `SERVICE_KEY` desde el entorno.

Si tu version de n8n tiene cliente MCP, puedes reemplazar las llamadas HTTP internas por las herramientas del MCP Server. El contrato de herramientas queda en `http://localhost:8010/tools`.

## Supuestos del balance

- No hay sensor fisico de humedad.
- La reserva inicial se asume en 60% de la capacidad util.
- Capacidad util por textura: arenoso 60 mm, franco 100 mm, arcilloso 140 mm.
- Formula diaria: `reserva = acotar(reserva + lluvia - Kc * ET0, 0, capacidad)`.
- El exceso se interpreta como drenaje.
- La regla de riesgo la calcula la API:
  - Alto: reserva menor a 30%, o reserva menor a 50% y 5 dias secos previstos.
  - Medio: reserva menor a 50%.
  - Bajo: el resto.

## Despliegue Ubuntu opcional

En Ubuntu 24.04 LTS instala Docker y Docker Compose, copia el proyecto, configura `.env` y ejecuta:

```bash
docker compose up -d --build
```

Para una defensa academica local, el hito aceptado es el stack local. El paso a Ubuntu es opcional.
