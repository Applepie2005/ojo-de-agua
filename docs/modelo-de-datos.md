# Modelo de datos

PostgreSQL guarda cuentas, parcelas y el resultado diario del clima y del balance. El catálogo de cultivos vive en la tabla `crops`, pero la parcela guarda el nombre del cultivo como texto (`maiz`, `arroz`, `tomate`, `platano`, `yuca`). Así el historial de una parcela no cambia si después se edita un Kc.

```mermaid
erDiagram
  USERS ||--o{ PARCELS : posee
  PARCELS ||--o{ WEATHER_DAILY : "una fila por fecha"
  PARCELS ||--o{ WATER_BALANCE_DAILY : "una fila por fecha"
  PARCELS ||--o{ RECOMMENDATIONS : "una por dia"
  PARCELS ||--o{ ALERTS : dispara
  PARCELS ||--o{ WORKFLOW_RUNS : ejecuta
  WORKFLOW_RUNS ||--o{ WORKFLOW_RUN_STEPS : detalla
  CROPS }o..o{ PARCELS : "el nombre coincide con crops.name"
```

## users

Cuenta del agricultor. La contraseña se guarda con hash. Un usuario no lee parcelas de otro: las consultas filtran por `user_id`.

| Columna | Tipo | Notas |
| --- | --- | --- |
| id | entero | clave |
| email | texto | único |
| hashed_password | texto | |
| created_at | fecha-hora | UTC |

## crops

Coeficiente de cultivo (Kc) por etapa. Se siembra al arrancar la API desde `backend/app/catalog.py`.

| Columna | Tipo | Notas |
| --- | --- | --- |
| id | entero | clave |
| name | texto | único |
| kc_initial | número | etapa `inicial` |
| kc_development | número | etapa `desarrollo` |
| kc_mid | número | etapa `media` |
| kc_late | número | etapa `final` |

## parcels

| Columna | Tipo | Notas |
| --- | --- | --- |
| id | entero | clave |
| user_id | entero | FK a `users` |
| name | texto | |
| latitude, longitude | número | punto que se consulta en Open-Meteo |
| crop | texto | cultivo soportado |
| stage | texto | `inicial`, `desarrollo`, `media`, `final` |
| texture | texto | `arenoso`, `franco`, `arcilloso` |
| initial_reserve_percent | número | por defecto 60 |
| created_at | fecha-hora | UTC |

Borrar la parcela borra clima, balance, recomendaciones, alertas y ejecuciones.

## weather_daily

Una fila por parcela y fecha (`uq_weather_parcel_date`).

| Columna | Notas |
| --- | --- |
| precipitation_mm | lluvia del día |
| temp_min_c, temp_max_c | |
| et0_mm | evapotranspiración de referencia |
| relative_humidity_mean | puede ir vacía |
| source | `open-meteo` |

## water_balance_daily

Una fila por parcela y fecha (`uq_balance_parcel_date`). La escribe la API al recalcular. No la escriben los agentes.

| Columna | Notas |
| --- | --- |
| reserve_mm | reserva acotada entre 0 y la capacidad de la textura |
| reserve_percent | porcentaje de esa capacidad |
| crop_water_use_mm | `Kc * ET0` de ese día |
| risk_level | `bajo`, `medio` o `alto` |
| consecutive_dry_forecast_days | días seguidos, desde hoy, con lluvia menor a 1 mm |

## recommendations

Una recomendación por parcela y día (`uq_recommendation_parcel_day`). Si el análisis se pide otra vez el mismo día, se reutiliza esta fila.

| Columna | Notas |
| --- | --- |
| analysis_date | día de negocio en `America/Panama` |
| climate_summary, risk_summary, recommendation_text | texto de los tres agentes |
| risk_level | el de la API, copiado |
| disclaimer | aviso de que el balance es estimado |
| source | `n8n-openai` o `api-openai-fallback` |

## alerts

Aviso cuando el riesgo es `medio` o `alto`. Con riesgo `bajo` no se crea.

| Columna | Notas |
| --- | --- |
| date | día de la alerta |
| risk_level | |
| message | texto corto |
| seen | el agricultor puede marcarla vista |

## workflow_runs y workflow_run_steps

Una ejecución del análisis y el estado de cada paso (`obtener_contexto`, `agente_climatico`, `agente_riesgo`, `agente_riego`, `guardar_recomendacion`, `crear_alerta`).

`workflow_runs.status` pasa por `queued` y termina en un estado final. `current_step` indica el paso visible en el dashboard. Cada paso tiene `status` (`pending`, `running`, `ok`, `skipped`), un mensaje y un detalle opcional. El par `run_id` + `step_key` es único.
