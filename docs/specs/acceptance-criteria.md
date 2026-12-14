# Acceptance criteria

Un criterio se da por cumplido cuando la prueba citada pasa o cuando la demo manual de [docs/PRUEBAS.md](../PRUEBAS.md) se puede repetir.

## Cuentas y parcelas

- Dado un correo nuevo, `POST /auth/registro` y `POST /auth/login` permiten llamar rutas con JWT.
- Dadas dos cuentas, la segunda no ve la parcela de la primera: la lista llega vacía y el detalle responde 404. Cubierto por `test_users_only_see_their_own_parcels`.
- Una parcela acepta solo cultivos, etapas y texturas del catálogo.

## Clima y balance

- `POST /parcelas/{id}/clima/actualizar` guarda clima y balance sin llamar a OpenAI.
- Con lluvia por encima de la capacidad, la reserva queda en el tope de la textura (arenoso: 60 mm). Cubierto por `test_balance_clamps_reserve_and_changes_with_kc`.
- El consumo del cultivo baja la reserva en los días siguientes sin lluvia. Misma prueba.
- El riesgo es bajo en 70 %, medio en 45 % sin racha seca, alto en 29 %, y alto en 45 % con 5 días secos. Cubierto por `test_risk_levels_include_dry_forecast_rule`.

## Análisis

- Si ya hay recomendación de hoy, `POST /parcelas/{id}/analisis` devuelve esa misma recomendación. Cubierto por `test_daily_analysis_is_reused_when_recommendation_exists`.
- La recomendación está en español, indica que el balance es estimado y usa el riesgo de la API.
- No contiene litros, horas exactas ni una promesa de cosecha.
- Con riesgo bajo, el texto no pide riego inmediato y no se crea alerta.
- Con riesgo medio o alto, puede existir una alerta de esa parcela.
- Si el webhook responde 404, 500 o un error de workflow, la API intenta el respaldo interno. Si no puede completar el análisis, responde 503 y permanecen el clima, el balance y las recomendaciones ya guardadas.

## Dashboard

Con `npm run test:e2e` en `frontend/`, o a mano en `http://localhost:5173`:

- Se puede registrar una cuenta.
- Se puede crear una parcela (ejemplo de defensa: latitud `8.43`, longitud `-82.43`, maíz, etapa inicial, franco).
- Tras actualizar el clima se ven lluvia, ET0, reserva estimada y riesgo.
- Tras analizar se ve la recomendación.
- El panel muestra el nombre **Ojo de Agua**.

## MCP y n8n

- `GET /health` de la API responde `{"status":"ok"}`.
- Una herramienta MCP, por ejemplo `obtener_parcela`, responde con datos que vienen de la API.
- `clima_diario.json` no tiene nodos de OpenAI.
- `analisis_multiagente.json` corre en este orden: agente climático, agente de riesgo, agente de riego, guardar recomendación, crear alerta si el riesgo es medio o alto.
