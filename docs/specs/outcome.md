# Outcome

## Para quién

Para un pequeño agricultor que tiene una o varias parcelas y decide el riego mirando el cielo y el suelo, sin sensor de humedad.

## Resultado que debe poder mostrar

Al terminar una sesión en el dashboard, el agricultor tiene:

1. Una cuenta propia. Otro agricultor no ve sus parcelas.
2. Una parcela con nombre, coordenada, cultivo, etapa, textura y reserva inicial.
3. Una serie de clima real (lluvia, temperaturas, ET0) traída de Open-Meteo para esa coordenada.
4. Un balance hídrico estimado por día: reserva en milímetros, reserva en porcentaje, consumo del cultivo y nivel de riesgo.
5. Una recomendación del día, en español, que respeta el riesgo calculado por la API.
6. Una alerta si el riesgo es medio o alto, y ninguna alerta nueva si el riesgo es bajo.

## Fuera de alcance

- No hay sensor de campo.
- No se prometen litros, horas de riego ni rendimiento.
- El paso a un servidor Ubuntu es opcional. La defensa acepta el stack local con Docker.
- El servidor MCP es una puerta hacia la API. El flujo de n8n que se entrega llama a la API por HTTP.

## Cómo se reconoce el éxito

La demo de [docs/README.md](../README.md) recorre cuenta, parcela, clima, análisis y aislamiento entre dos usuarios. Las pruebas de `backend/tests/` cubren el balance, el aislamiento y la reutilización de la recomendación del día.
