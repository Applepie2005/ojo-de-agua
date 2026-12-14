# Business rules

Reglas que el código aplica hoy. Si una recomendación las contradice, manda la API.

## Parcela

- Cultivos: `maiz`, `arroz`, `tomate`, `platano`, `yuca`.
- Etapas: `inicial`, `desarrollo`, `media`, `final`.
- Texturas y capacidad útil: arenoso 60 mm, franco 100 mm, arcilloso 140 mm.
- La reserva inicial, si no se indica otra, es el 60 % de esa capacidad.
- Cada parcela pertenece a un usuario. Otra cuenta recibe 404 al pedirla, no una lista ajena.

## Balance diario

No hay sensor. La reserva del día es:

```text
reserva = acotar(reserva_anterior + lluvia - Kc * ET0, 0, capacidad)
```

- `Kc` sale del cultivo y de la etapa.
- Lo que pasa de la capacidad se entiende como drenaje y no se acumula.
- Un día seco, para el pronóstico, es un día con lluvia menor a 1 mm.
- `consecutive_dry_forecast_days` cuenta esos días seguidos desde la fecha de hoy hacia adelante. Se detiene en el primer día que ya no es seco.

## Riesgo

Lo calcula `risk_for` en la API:

| Nivel | Condición |
| --- | --- |
| alto | reserva menor a 30 %, o reserva menor a 50 % y 5 o más días secos por delante |
| medio | reserva menor a 50 % y no se cumplió la regla de alto |
| bajo | el resto |

## Recomendación y alerta

- El texto va en español.
- Debe decir, o conservar en el disclaimer, que el balance es estimado.
- Usa el `risk_level` de la API. El agente de riesgo no lo cambia; el respaldo de la API lo vuelve a fijar después de la respuesta del modelo.
- No da litros, horas exactas ni promesas de rendimiento.
- Con riesgo bajo no pide riego inmediato y no crea alerta.
- Con riesgo medio o alto sí puede crear alerta.
- Si ya existe recomendación para esa parcela en la fecha de hoy (Panamá), el análisis responde la guardada y no vuelve a llamar al modelo.

## Clima

- La actualización de clima no llama a OpenAI.
- La fuente de la serie guardada es `open-meteo`.
- Si el webhook responde 404, 500 o un error de workflow, la API intenta el mismo análisis con el respaldo interno. Si ese respaldo también falla, o si el webhook falla por otra causa, la API responde 503. En ningún caso se borran el clima, el balance ni las recomendaciones ya guardadas.
