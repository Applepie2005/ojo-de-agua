from __future__ import annotations

from datetime import date, datetime

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Parcel, WaterBalanceDaily, WeatherDaily
from app.water_balance import WeatherPoint, calculate_balance


OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"


def parse_iso_date(value: str) -> date:
    return datetime.strptime(value, "%Y-%m-%d").date()


def normalize_open_meteo_daily(payload: dict) -> list[dict]:
    daily = payload.get("daily") or {}
    dates = daily.get("time") or []
    precipitation = daily.get("precipitation_sum") or []
    temp_min = daily.get("temperature_2m_min") or []
    temp_max = daily.get("temperature_2m_max") or []
    et0 = daily.get("et0_fao_evapotranspiration") or []
    humidity = daily.get("relative_humidity_2m_mean") or []

    required = [precipitation, temp_min, temp_max, et0]
    if not dates or any(len(values) != len(dates) for values in required):
        raise ValueError("Respuesta de Open-Meteo incompleta para el calculo hidrico")

    rows = []
    for index, value in enumerate(dates):
        if et0[index] is None:
            raise ValueError("Open-Meteo no devolvio ET0 para una fecha requerida")
        rows.append(
            {
                "date": parse_iso_date(value),
                "precipitation_mm": float(precipitation[index] or 0),
                "temp_min_c": float(temp_min[index] or 0),
                "temp_max_c": float(temp_max[index] or 0),
                "et0_mm": float(et0[index]),
                "relative_humidity_mean": float(humidity[index]) if index < len(humidity) and humidity[index] is not None else None,
            }
        )
    return rows


def upsert_weather(db: Session, parcel: Parcel, rows: list[dict]) -> None:
    for row in rows:
        existing = db.scalar(
            select(WeatherDaily).where(WeatherDaily.parcel_id == parcel.id, WeatherDaily.date == row["date"])
        )
        if existing:
            for key, value in row.items():
                setattr(existing, key, value)
        else:
            db.add(WeatherDaily(parcel_id=parcel.id, **row))
    db.flush()


def recalculate_balance(db: Session, parcel: Parcel) -> list[WaterBalanceDaily]:
    weather_rows = list(
        db.scalars(select(WeatherDaily).where(WeatherDaily.parcel_id == parcel.id).order_by(WeatherDaily.date.asc()))
    )
    points = [
        WeatherPoint(date=row.date, precipitation_mm=row.precipitation_mm, et0_mm=row.et0_mm)
        for row in weather_rows
    ]
    balances = calculate_balance(
        points,
        crop=parcel.crop,
        stage=parcel.stage,
        texture=parcel.texture,
        initial_reserve_percent=parcel.initial_reserve_percent,
    )
    persisted: list[WaterBalanceDaily] = []
    for balance in balances:
        existing = db.scalar(
            select(WaterBalanceDaily).where(WaterBalanceDaily.parcel_id == parcel.id, WaterBalanceDaily.date == balance.date)
        )
        values = {
            "reserve_mm": balance.reserve_mm,
            "reserve_percent": balance.reserve_percent,
            "crop_water_use_mm": balance.crop_water_use_mm,
            "risk_level": balance.risk_level,
            "consecutive_dry_forecast_days": balance.consecutive_dry_forecast_days,
        }
        if existing:
            for key, value in values.items():
                setattr(existing, key, value)
            persisted.append(existing)
        else:
            row = WaterBalanceDaily(parcel_id=parcel.id, date=balance.date, **values)
            db.add(row)
            persisted.append(row)
    db.flush()
    return persisted


async def fetch_open_meteo(latitude: float, longitude: float) -> dict:
    params = {
        "latitude": latitude,
        "longitude": longitude,
        "daily": ",".join(
            [
                "precipitation_sum",
                "temperature_2m_min",
                "temperature_2m_max",
                "et0_fao_evapotranspiration",
                "relative_humidity_2m_mean",
            ]
        ),
        "timezone": "America/Panama",
        "past_days": 7,
        "forecast_days": 7,
    }
    async with httpx.AsyncClient(timeout=20) as client:
        response = await client.get(OPEN_METEO_URL, params=params)
        response.raise_for_status()
        return response.json()


async def update_parcel_weather(db: Session, parcel: Parcel) -> list[WaterBalanceDaily]:
    payload = await fetch_open_meteo(parcel.latitude, parcel.longitude)
    rows = normalize_open_meteo_daily(payload)
    upsert_weather(db, parcel, rows)
    balances = recalculate_balance(db, parcel)
    db.commit()
    return balances
