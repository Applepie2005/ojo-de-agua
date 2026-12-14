# Ojo de Agua

Ojo de Agua estima si a la parcela le queda agua. Un pequeño agricultor registra su lote, el sistema consulta el clima real, calcula una reserva de suelo y tres agentes redactan un apoyo para decidir el riego.

El nombre es del interior de Panamá: el ojo de agua es el manantial del que depende la finca.

## Qué incluye

| Pieza | Dónde está |
| --- | --- |
| Dashboard | `frontend/` — React + Vite |
| API | `backend/` — FastAPI y PostgreSQL |
| Servidor MCP | `mcp-server/` |
| Flujos | `n8n/workflows/` — clima diario y análisis multiagente |
| Arranque | `docker-compose.yml` |

La guía para levantar el stack, las cuentas demo y la demo de defensa está en [docs/README.md](docs/README.md).

## Entrega

| Se pide | Dónde está |
| --- | --- |
| Repositorio Git con ramas | `main` y `entrega/documentacion-ojo-de-agua` |
| Issues y pull request | GitHub, cuenta `Applepie2005` |
| Commits identificables | Prefijo `[agente]` o `[humano]`. Ver abajo. |
| Pruebas unitarias | `backend/tests/` |
| Pruebas automatizadas | [docs/ci/pruebas.yml](docs/ci/pruebas.yml) y [docs/PRUEBAS.md](docs/PRUEBAS.md) |
| Historial de cambios | [CHANGELOG.md](CHANGELOG.md) |
| Modelo de datos | [docs/modelo-de-datos.md](docs/modelo-de-datos.md) |
| Diagrama de arquitectura | [docs/arquitectura.md](docs/arquitectura.md) |
| README | Este archivo |
| AI Development Log | [docs/specs/ai-log.md](docs/specs/ai-log.md) |
| Specs | [docs/specs/](docs/specs/) |

Specs pedidas:

- [outcome](docs/specs/outcome.md)
- [architecture](docs/specs/architecture.md)
- [business-rules](docs/specs/business-rules.md)
- [api](docs/specs/api.md)
- [acceptance criteria](docs/specs/acceptance-criteria.md)
- [ai-log](docs/specs/ai-log.md)

Los contratos JSON de parcela, clima, balance, recomendación y alerta siguen en [docs/CONTRATOS.md](docs/CONTRATOS.md).

## Cómo correr las pruebas unitarias

Desde `backend/`:

```bash
pip install -r requirements.txt
pytest
```

No hace falta PostgreSQL: las pruebas de API usan SQLite. La definición para GitHub Actions está en [docs/ci/pruebas.yml](docs/ci/pruebas.yml). GitHub rechazó crearla en `.github/workflows/` porque el token de `Applepie2005` aún no tiene el permiso `workflow`. Con ese permiso, el mismo archivo corre `pytest` en cada push y en cada pull request.

Las pruebas de extremo a extremo del dashboard están descritas en [docs/PRUEBAS.md](docs/PRUEBAS.md) (`npm run test:e2e` dentro de `frontend/`).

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
