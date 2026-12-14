# Estrategia de pruebas

## Automaticas

Desde `backend/`:

```bash
pytest
```

Cobertura incluida:

- Balance hidrico: topes de reserva, consumo por Kc y regla de riesgo.
- API: registro/login, aislamiento de parcelas entre dos agricultores y reutilizacion del analisis diario.

Desde `frontend/`:

```bash
npm run test:e2e
```

Cobertura incluida con Playwright:

- Registro de cuenta en el dashboard.
- Creacion de parcela.
- Actualizacion de clima y balance con API mockeada.
- Visualizacion de riesgo, reserva estimada, alerta y recomendacion.

## Manuales del dashboard

1. Levantar el stack con `docker compose up --build`.
2. Entrar a http://localhost:5173.
3. Crear usuario A.
4. Crear una parcela con latitud `8.43`, longitud `-82.43`, cultivo `maiz`, etapa `inicial`, textura `franco`.
5. Pulsar **Actualizar clima**.
6. Confirmar que aparecen lluvia, ET0, reserva estimada y riesgo.
7. Pulsar **Analizar**.
8. Confirmar que aparece una recomendacion.
9. Crear usuario B.
10. Confirmar que usuario B no ve la parcela de usuario A.

## Manuales de API

- `GET /health` devuelve `{"status":"ok"}`.
- `POST /parcelas/{id}/clima/actualizar` no llama a OpenAI.
- `POST /parcelas/{id}/analisis` devuelve `cached` si ya existe una recomendacion de hoy.
- Si n8n u OpenAI fallan, la API devuelve un error controlado y conserva clima, balance y recomendaciones anteriores.

## Manuales de MCP

1. Abrir http://localhost:8010/tools.
2. Ejecutar una llamada HTTP a una herramienta, por ejemplo:

```bash
curl -X POST http://localhost:8010/tools/obtener_parcela \
  -H "Content-Type: application/json" \
  -d "{\"arguments\":{\"parcel_id\":1}}"
```

3. Confirmar que la respuesta viene de la API y no de acceso directo a PostgreSQL.

## Manuales de n8n

- Importar `n8n/workflows/clima_diario.json` y verificar que no hay nodos OpenAI.
- Importar `n8n/workflows/analisis_multiagente.json`.
- Ejecutar el webhook con una parcela que ya tenga balance.
- Confirmar orden:
  1. Agente Climatico.
  2. Agente de Riesgo.
  3. Agente de Riego.
  4. Guardar recomendacion.
  5. Crear alerta si el riesgo es medio o alto.

## Criterios de coherencia de recomendaciones

- Debe estar en espanol.
- Debe indicar que el balance es estimado.
- Debe usar el nivel de riesgo calculado por la API.
- Debe evitar litros, horas exactas o promesas de rendimiento.
- Si el riesgo es bajo, debe evitar pedir riego inmediato.
