WORKFLOW_STEP_ORDER: tuple[str, ...] = (
    "disparo_n8n",
    "obtener_contexto",
    "agente_climatico",
    "agente_riesgo",
    "agente_riego",
    "guardar_recomendacion",
    "crear_alerta",
)

WORKFLOW_STEP_LABELS: dict[str, str] = {
    "disparo_n8n": "Disparo del webhook en n8n",
    "obtener_contexto": "Obtener contexto de parcela (API)",
    "agente_climatico": "Agente Climatico (OpenAI)",
    "agente_riesgo": "Agente de Riesgo (OpenAI)",
    "agente_riego": "Agente de Riego (OpenAI)",
    "guardar_recomendacion": "Guardar recomendacion (API)",
    "crear_alerta": "Crear alerta preventiva (API)",
}