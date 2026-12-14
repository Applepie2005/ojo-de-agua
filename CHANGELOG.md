# Historial de cambios

El formato sigue [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

## [Unreleased]

### Agregado

- Specs de entrega: outcome, architecture, business-rules, api, acceptance criteria y ai-log.
- Modelo de datos y diagrama de arquitectura final.
- Definición de GitHub Actions en `docs/ci/pruebas.yml`. Falta copiarla a `.github/workflows/` cuando el token tenga el permiso `workflow`.
- Convención de commits `[agente]` y `[humano]`.

### Cambiado

- El producto se llama **Ojo de Agua** en el panel, la API, el servidor MCP, el paquete del frontend y los flujos de n8n.
- La sesión del navegador usa la clave `ojo-de-agua-token` y arrastra una sesión guardada como `agro-token`.
- El arranque de n8n reconoce los flujos con el nombre nuevo y con el anterior, así no se duplican al reiniciar.

### Conservado

- Base de PostgreSQL `agrointeligente` y volúmenes de Docker `agrointeligente_*`, para no perder los datos existentes.

## [0.1.0] — línea base

### Agregado

- API FastAPI con cuentas, parcelas, clima Open-Meteo, balance hídrico y análisis diario.
- Dashboard React para registrar la parcela, ver reserva y riesgo, y pedir el análisis.
- Servidor MCP con herramientas que delegan en la API interna.
- Flujos n8n de clima diario (sin OpenAI) y análisis con agente climático, agente de riesgo y agente de riego.
- Pruebas unitarias del balance y de la API (aislamiento entre agricultores y reutilización del análisis del día).
- Pruebas e2e del dashboard con Playwright.
- Contratos y estrategia de pruebas en `docs/`.
