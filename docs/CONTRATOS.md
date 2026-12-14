# Contratos principales

## Parcela

```json
{
  "name": "Lote maiz Chiriqui",
  "latitude": 8.43,
  "longitude": -82.43,
  "crop": "maiz",
  "stage": "inicial",
  "texture": "franco",
  "initial_reserve_percent": 60
}
```

Cultivos soportados: `maiz`, `arroz`, `tomate`, `platano`, `yuca`.

Etapas: `inicial`, `desarrollo`, `media`, `final`.

Texturas: `arenoso`, `franco`, `arcilloso`.

## Clima diario

```json
{
  "date": "2027-01-01",
  "precipitation_mm": 4.2,
  "temp_min_c": 22.1,
  "temp_max_c": 31.7,
  "et0_mm": 3.8,
  "relative_humidity_mean": 78.4,
  "source": "open-meteo"
}
```

## Balance hidrico diario

```json
{
  "date": "2027-01-01",
  "reserve_mm": 57.4,
  "reserve_percent": 57.4,
  "crop_water_use_mm": 1.33,
  "risk_level": "bajo",
  "consecutive_dry_forecast_days": 0
}
```

## Recomendacion

```json
{
  "parcel_id": 1,
  "climate_summary": "Resumen del clima observado y pronostico.",
  "risk_summary": "Riesgo medio segun el balance calculado por la API.",
  "recommendation_text": "Texto de apoyo a la decision del agricultor.",
  "risk_level": "medio",
  "disclaimer": "",
  "source": "n8n-openai"
}
```

## Alerta

```json
{
  "parcel_id": 1,
  "date": "2027-01-01",
  "risk_level": "medio",
  "message": "Alerta preventiva por posible estres hidrico.",
  "seen": false
}
```

## Herramientas MCP

Todas delegan en la API interna y requieren la clave de servicio configurada en el servidor MCP.

- `obtener_parcela`: recibe `parcel_id` y devuelve parcela, clima, balance y ultimo balance.
- `obtener_clima`: recibe `parcel_id` y devuelve la serie climatica.
- `obtener_balance`: recibe `parcel_id` y devuelve la serie de balance.
- `guardar_recomendacion`: guarda el resultado del flujo multiagente.
- `crear_alerta`: crea alerta solo para riesgo `medio` o `alto`.

## Endpoints principales

Publicos con JWT:

- `POST /auth/registro`
- `POST /auth/login`
- `GET /auth/me`
- `GET /catalogo`
- `GET /parcelas`
- `POST /parcelas`
- `GET /parcelas/{id}`
- `PATCH /parcelas/{id}`
- `DELETE /parcelas/{id}`
- `GET /parcelas/{id}/clima`
- `GET /parcelas/{id}/balance`
- `POST /parcelas/{id}/clima/actualizar`
- `POST /parcelas/{id}/analisis`
- `GET /parcelas/{id}/recomendaciones`
- `GET /parcelas/{id}/alertas`

Internos con `X-Service-Key`:

- `GET /interno/parcelas`
- `GET /interno/parcelas/{id}/contexto`
- `POST /interno/parcelas/{id}/clima/actualizar`
- `POST /interno/recomendaciones`
- `POST /interno/alertas`
