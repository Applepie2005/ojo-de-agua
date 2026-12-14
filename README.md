# Ojo de Agua

Ojo de Agua estima si a una parcela le queda agua. Un pequeño agricultor registra su lote, el sistema consulta el clima real de esa coordenada, calcula una reserva de suelo y tres agentes redactan, en español, un apoyo para decidir el riego.

El nombre es del interior de Panamá: el ojo de agua es el manantial del que depende la finca.

## Objetivo

Ayudar a quien decide el riego mirando el cielo y el suelo, sin sensor de humedad, a saber si la parcela todavía tiene reserva y qué conviene hacer hoy.

El número lo calcula la API. Los agentes solo explican ese resultado: no cambian el nivel de riesgo ni prometen litros, horas de riego o rendimiento.

## Outcome

Al terminar una sesión en el dashboard, el agricultor tiene:

1. Una cuenta propia. Otro agricultor no ve sus parcelas.
2. Una parcela con nombre, coordenada, cultivo, etapa, textura y reserva inicial.
3. Una serie de clima real (lluvia, temperaturas y ET0) traída de Open-Meteo para esa coordenada.
4. Un balance hídrico estimado por día: reserva en milímetros, reserva en porcentaje, consumo del cultivo y nivel de riesgo.
5. Una recomendación del día, en español, que respeta el riesgo calculado por la API.
6. Una alerta si el riesgo es medio o alto, y ninguna alerta nueva si el riesgo es bajo.

El detalle está en [docs/specs/outcome.md](docs/specs/outcome.md).

## Alcance

El prototipo cubre el stack local con Docker: cuenta, parcela, clima, balance, recomendación, alerta y el aislamiento entre dos usuarios.

Queda fuera de este entregable un sensor de campo, una dosis de riego en litros u horas, una promesa de rendimiento y el despliegue en Ubuntu. La defensa acepta el stack local. El servidor MCP no abre PostgreSQL: llama a la misma API que usa n8n.

Las reglas de cultivo, reserva y riesgo están en [docs/specs/business-rules.md](docs/specs/business-rules.md).

## Funcionalidades

- **Cuenta.** Registro e inicio de sesión. Cada persona solo ve sus parcelas.
- **Parcelas.** Alta con nombre, coordenadas, cultivo (`maiz`, `arroz`, `tomate`, `platano`, `yuca`), etapa y textura del suelo.
- **Clima.** Descarga de lluvia, temperaturas, humedad y ET0 desde Open-Meteo, más un pronóstico para los días siguientes.
- **Balance hídrico.** Reserva estimada por día y riesgo bajo, medio o alto, a partir de la lluvia y del consumo del cultivo.
- **Análisis.** Tres agentes (climático, de riesgo y de riego) redactan la recomendación del día. Si ya existe una de hoy, se reutiliza.
- **Alertas.** Se crean cuando el riesgo es medio o alto.
- **Panel.** Resumen, parcelas, clima, balance e historial, con gráficas de lluvia y reserva.
- **Clima diario.** A las 06:00, hora de Panamá, un flujo actualiza clima y balance de las parcelas. Ese flujo no llama al modelo.
- **Herramientas MCP.** Consulta de parcela, clima y balance, y escritura de recomendación y alerta, siempre a través de la API.

## Arquitectura

La API guarda los datos, descarga el clima y calcula el balance y el riesgo. n8n ordena a los tres agentes. El dashboard muestra el resultado. Open-Meteo aporta la serie diaria. OpenAI redacta en español.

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

Si n8n no responde, la API repite el mismo orden de agentes en `agents_orchestrator.py`. El recorrido completo está en [docs/arquitectura.md](docs/arquitectura.md) y las decisiones fijas en [docs/specs/architecture.md](docs/specs/architecture.md).

## Tecnologías

| Pieza | Tecnología |
| --- | --- |
| Dashboard | React y Vite. El contenedor lo sirve Nginx. |
| API | Python 3.12, FastAPI, SQLAlchemy y JWT |
| Base de datos | PostgreSQL 17 |
| Orquestación | n8n 1.98.2 |
| Agentes | OpenAI (`gpt-4o-mini` por defecto) |
| Clima | Open-Meteo |
| Servidor MCP | Python, HTTP y JSON-RPC hacia la API |
| Arranque | Docker Compose |

## Requisitos

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (o Docker Engine con Compose v2).
- Una clave de OpenAI si quieres que el análisis redacte con el modelo. Sin esa clave el clima y el balance sí funcionan; el texto del análisis depende de que n8n o el respaldo de la API puedan llamar al modelo.
- Puertos libres: `5173` (dashboard), `8000` (API), `5432` (PostgreSQL), `5678` (n8n) y `8010` (MCP).

## Instalación

En la raíz del repositorio:

```bash
git clone https://github.com/Applepie2005/ojo-de-agua.git
cd ojo-de-agua
```

Copia el archivo de variables. En PowerShell:

```powershell
Copy-Item .env.example .env
```

En bash:

```bash
cp .env.example .env
```

## Configuración

Abre `.env` y cambia al menos estos valores:

```bash
JWT_SECRET=un-secreto-local
SERVICE_KEY=una-clave-interna
MCP_SERVICE_KEY=una-clave-interna
OPENAI_API_KEY=sk-...
```

`SERVICE_KEY` y `MCP_SERVICE_KEY` deben ser el mismo valor. La API usa el primero para aceptar a n8n; el servidor MCP usa el segundo para llamar a la API.

| Variable | Para qué sirve |
| --- | --- |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Base local. El nombre `agrointeligente` conserva los datos del volumen que ya existe. |
| `JWT_SECRET` | Firma la sesión del dashboard. |
| `SERVICE_KEY` y `MCP_SERVICE_KEY` | Clave interna de n8n y del MCP. Deben coincidir. |
| `OPENAI_API_KEY` | Redacción de la recomendación. |
| `OPENAI_MODEL` | Modelo. Por defecto `gpt-4o-mini`. |
| `VITE_API_URL` | Dirección de la API que usa el navegador. En local, `http://localhost:8000`. |
| `CORS_ORIGINS` | Orígenes permitidos del dashboard. |

El resto de `.env.example` ya apunta a los servicios de Docker (`postgres`, `api`, `n8n`). No hace falta cambiarlo para correr en esta máquina.

## Ejecución

Desde la raíz del proyecto:

```bash
docker compose up -d --build
```

La primera vez descarga imágenes y construye API, dashboard, MCP y n8n. Cuando termine, abre:

| Qué | Dirección |
| --- | --- |
| Dashboard | http://localhost:5173 |
| Documentación de la API | http://localhost:8000/docs |
| n8n | http://localhost:5678 |
| Salud del MCP | http://localhost:8010/health |

Para ver los logs: `docker compose logs -f`. Para detener los contenedores sin borrar la base: `docker compose down`. `docker compose down -v` borra también PostgreSQL y los datos de n8n.

Al arrancar, n8n importa los flujos de `n8n/workflows/` la primera vez: clima diario a las 06:00 y el análisis en `POST /webhook/analisis`. Si el análisis responde 404 en el webhook, el arreglo está en [docs/README.md](docs/README.md).

## Primer uso

La API crea estas cuentas si todavía no existen:

| Correo | Contraseña |
| --- | --- |
| `agricultor@demo.com` | `AgroDemo123` |
| `agricultor@example.com` | `agro12345` |

También puedes registrar una cuenta nueva en el dashboard.

1. Entra con una cuenta.
2. Crea una parcela. Coordenadas de ejemplo: latitud `8.43`, longitud `-82.43`.
3. Pulsa **Actualizar clima**. La API consulta Open-Meteo, guarda la serie y recalcula el balance.
4. Pulsa **Analizar**. Si ya hay una recomendación de hoy, la reutiliza.
5. Entra con el otro usuario y comprueba que no ve la parcela del primero.

## Pruebas

Desde `backend/`, sin PostgreSQL (las pruebas de API usan SQLite):

```bash
pip install -r requirements.txt
pytest
```

GitHub Actions corre ese mismo `pytest` en cada push y en cada pull request (`.github/workflows/pruebas.yml`). Las pruebas del dashboard están en [docs/PRUEBAS.md](docs/PRUEBAS.md) (`npm run test:e2e` dentro de `frontend/`).

## Documentación de la entrega

El índice con la ruta de cada entregable está en [ENTREGABLES.md](ENTREGABLES.md).

| Se pide | Dónde está |
| --- | --- |
| Repositorio Git con ramas | `main` y `entrega/documentacion-ojo-de-agua` |
| Issues y pull request | GitHub, cuenta `Applepie2005` |
| Commits identificables | Prefijo `[agente]` o `[humano]`. Ver abajo. |
| Pruebas unitarias | `backend/tests/` |
| Pruebas automatizadas | [`.github/workflows/pruebas.yml`](.github/workflows/pruebas.yml) y [docs/PRUEBAS.md](docs/PRUEBAS.md) |
| Historial de cambios | [CHANGELOG.md](CHANGELOG.md) |
| Modelo de datos | [docs/modelo-de-datos.md](docs/modelo-de-datos.md) |
| Contratos JSON | [docs/CONTRATOS.md](docs/CONTRATOS.md) |
| Guía de arranque ampliada | [docs/README.md](docs/README.md) |
| Specs | [docs/specs/](docs/specs/) |

Specs: [outcome](docs/specs/outcome.md), [architecture](docs/specs/architecture.md), [business-rules](docs/specs/business-rules.md), [api](docs/specs/api.md), [acceptance criteria](docs/specs/acceptance-criteria.md) y [ai-log](docs/specs/ai-log.md).

## Identidad de los commits

Cada mensaje empieza con quién hizo el cambio:

- `[agente]` — un agente de código. El autor de Git es `Agente Cursor <agente@ojo-de-agua.local>`.
- `[humano]` — una persona. El autor de Git es la cuenta real de quien commitea.

Un commit de persona se ve así:

```text
[humano] Ajusta el texto de la alerta de riesgo alto

Identidad: humano
```

La línea base del prototipo y esta documentación las registró el agente. Los commits que haga la cuenta `Applepie2005` con el prefijo `[humano]` quedan distinguibles en `git log`.
