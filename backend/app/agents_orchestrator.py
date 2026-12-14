from __future__ import annotations

import json
from typing import Any

import httpx
from sqlalchemy.orm import Session

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.config import business_today, get_settings
from app.models import Alert, Parcel, Recommendation, WaterBalanceDaily, WorkflowRun
from app.schemas import RecommendationCreate
from app.workflow_service import finish_run, set_run_step


def _recommendation_for_today(db: Session, parcel_id: int) -> Recommendation | None:
    return db.scalar(
        select(Recommendation).where(
            Recommendation.parcel_id == parcel_id,
            Recommendation.analysis_date == business_today(),
        )
    )


def _fill_recommendation(row: Recommendation, payload: RecommendationCreate, risk_level: str) -> None:
    row.climate_summary = payload.climate_summary
    row.risk_summary = payload.risk_summary
    row.recommendation_text = payload.recommendation_text
    row.risk_level = risk_level
    row.source = payload.source


def save_recommendation(db: Session, payload: RecommendationCreate) -> Recommendation:
    latest_balance = db.scalar(
        select(WaterBalanceDaily).where(WaterBalanceDaily.parcel_id == payload.parcel_id).order_by(WaterBalanceDaily.date.desc())
    )
    risk_level = latest_balance.risk_level if latest_balance else payload.risk_level
    existing = _recommendation_for_today(db, payload.parcel_id)
    if existing:
        _fill_recommendation(existing, payload, risk_level)
        recommendation = existing
    else:
        recommendation = Recommendation(
            parcel_id=payload.parcel_id,
            analysis_date=business_today(),
            climate_summary=payload.climate_summary,
            risk_summary=payload.risk_summary,
            recommendation_text=payload.recommendation_text,
            risk_level=risk_level,
            disclaimer="",
            source=payload.source,
        )
        db.add(recommendation)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        existing = _recommendation_for_today(db, payload.parcel_id)
        if existing is None:
            raise
        _fill_recommendation(existing, payload, risk_level)
        db.commit()
        recommendation = existing
    db.refresh(recommendation)
    return recommendation




def _step_message(value: Any) -> str:
    if isinstance(value, (dict, list)):
        return json.dumps(value, ensure_ascii=False)
    return str(value)


def _text_field(value: Any, default: str = "") -> str:
    if value is None:
        return default
    if isinstance(value, (dict, list)):
        return json.dumps(value, ensure_ascii=False)
    text = str(value).strip()
    return text or default


async def _openai_json(system_prompt: str, user_content: str) -> dict[str, Any]:
    settings = get_settings()
    if not settings.openai_api_key:
        raise RuntimeError("OPENAI_API_KEY no configurada en la API (respaldo interno).")

    payload = {
        "model": settings.openai_model,
        "temperature": 0.2,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_content},
        ],
    }
    async with httpx.AsyncClient(timeout=90) as client:
        response = await client.post(
            "https://api.openai.com/v1/chat/completions",
            headers={"Authorization": f"Bearer {settings.openai_api_key}"},
            json=payload,
        )
        response.raise_for_status()
    body = response.json()
    content = body["choices"][0]["message"]["content"]
    return json.loads(content)


async def run_internal_orchestration(db: Session, run: WorkflowRun, parcel: Parcel) -> None:
    settings = get_settings()
    from app.main import build_context

    context = build_context(db, parcel)
    context_json = context.model_dump(mode="json")

    set_run_step(db, run, "obtener_contexto", "running", "Consultando contexto de parcela en la API (respaldo).")
    set_run_step(db, run, "obtener_contexto", "ok", "Contexto cargado desde la API.")

    set_run_step(db, run, "agente_climatico", "running", "Agente Climatico (respaldo API + OpenAI).")
    climate = await _openai_json(
        "Eres el Agente Climatico de AgroInteligente. Resume solo clima observado y pronostico. "
        "No recomiendes riego. Responde JSON con climate_summary.",
        f"Contexto: {json.dumps(context_json, ensure_ascii=False)}",
    )
    set_run_step(
        db,
        run,
        "agente_climatico",
        "ok",
        _step_message(climate.get("climate_summary", "Resumen climatico generado.")),
    )

    set_run_step(db, run, "agente_riesgo", "running", "Agente de Riesgo (respaldo API + OpenAI).")
    latest_risk = context.latest_balance.risk_level if context.latest_balance else "bajo"
    risk = await _openai_json(
        "Eres el Agente de Riesgo. Usa el nivel de riesgo calculado por la API sin cambiarlo. "
        "No recomiendes riego. Responde JSON con risk_level y risk_summary.",
        f"Contexto: {json.dumps(context_json, ensure_ascii=False)} "
        f"Resumen climatico: {json.dumps(climate, ensure_ascii=False)} "
        f"Riesgo API: {latest_risk}",
    )
    risk["risk_level"] = latest_risk
    set_run_step(
        db,
        run,
        "agente_riesgo",
        "ok",
        _step_message(risk.get("risk_summary", f"Riesgo {latest_risk}.")),
    )

    set_run_step(db, run, "agente_riego", "running", "Agente de Riego (respaldo API + OpenAI).")
    irrigation = await _openai_json(
        "Eres el Agente de Riego. Redacta apoyo a la decision, no instrucciones infalibles. "
        "No des litros ni horas exactas. "
        f"Respeta risk_level={latest_risk}. Responde JSON con recommendation_text y alert_message.",
        f"Contexto: {json.dumps(context_json, ensure_ascii=False)} Riesgo: {json.dumps(risk, ensure_ascii=False)}",
    )
    set_run_step(db, run, "agente_riego", "ok", "Recomendacion redactada.")

    set_run_step(db, run, "guardar_recomendacion", "running", "Guardando recomendacion en la API.")
    recommendation_payload = RecommendationCreate(
        parcel_id=parcel.id,
        climate_summary=_text_field(climate.get("climate_summary"), "Resumen climatico no disponible."),
        risk_summary=_text_field(risk.get("risk_summary"), f"Riesgo {latest_risk}."),
        recommendation_text=_text_field(irrigation.get("recommendation_text"), "Sin recomendacion."),
        risk_level=latest_risk,
        source="api-openai-fallback",
    )
    save_recommendation(db, recommendation_payload)
    set_run_step(db, run, "guardar_recomendacion", "ok", "Recomendacion guardada.")

    if latest_risk == "bajo":
        set_run_step(db, run, "crear_alerta", "skipped", "Riesgo bajo: no se crea alerta.")
    else:
        set_run_step(db, run, "crear_alerta", "running", "Creando alerta preventiva.")
        alert = Alert(
            parcel_id=parcel.id,
            date=business_today(),
            risk_level=latest_risk,
            message=irrigation.get("alert_message", "Alerta preventiva por riesgo hidrico."),
        )
        db.add(alert)
        db.commit()
        set_run_step(db, run, "crear_alerta", "ok", alert.message)

    finish_run(
        db,
        run,
        "completed",
        f"Respaldo interno ({settings.openai_model}) porque n8n no estuvo disponible.",
    )