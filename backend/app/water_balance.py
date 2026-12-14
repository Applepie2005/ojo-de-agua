from __future__ import annotations

from dataclasses import dataclass
from datetime import date

from app.catalog import SOIL_CAPACITY_MM, get_crop


@dataclass(frozen=True)
class WeatherPoint:
    date: date
    precipitation_mm: float
    et0_mm: float


@dataclass(frozen=True)
class BalancePoint:
    date: date
    reserve_mm: float
    reserve_percent: float
    crop_water_use_mm: float
    risk_level: str
    consecutive_dry_forecast_days: int


def clamp(value: float, lower: float, upper: float) -> float:
    return max(lower, min(value, upper))


def capacity_for_texture(texture: str) -> float:
    return SOIL_CAPACITY_MM[texture]


def kc_for(crop: str, stage: str) -> float:
    return get_crop(crop).kc_for_stage(stage)


def consecutive_dry_days(weather: list[WeatherPoint], start_at: date) -> int:
    days = 0
    for point in sorted([item for item in weather if item.date >= start_at], key=lambda item: item.date):
        if point.precipitation_mm < 1:
            days += 1
        else:
            break
    return days


def risk_for(reserve_percent: float, dry_forecast_days: int) -> str:
    if reserve_percent < 30 or (reserve_percent < 50 and dry_forecast_days >= 5):
        return "alto"
    if reserve_percent < 50:
        return "medio"
    return "bajo"


def calculate_balance(
    weather: list[WeatherPoint],
    crop: str,
    stage: str,
    texture: str,
    initial_reserve_percent: float = 60.0,
    today: date | None = None,
) -> list[BalancePoint]:
    if not weather:
        return []

    ordered = sorted(weather, key=lambda item: item.date)
    capacity = capacity_for_texture(texture)
    kc = kc_for(crop, stage)
    reserve = capacity * (initial_reserve_percent / 100)
    today = today or date.today()
    dry_days = consecutive_dry_days(ordered, today)
    points: list[BalancePoint] = []

    for point in ordered:
        crop_water_use = kc * point.et0_mm
        reserve = clamp(reserve + point.precipitation_mm - crop_water_use, 0, capacity)
        reserve_percent = round((reserve / capacity) * 100, 2)
        points.append(
            BalancePoint(
                date=point.date,
                reserve_mm=round(reserve, 2),
                reserve_percent=reserve_percent,
                crop_water_use_mm=round(crop_water_use, 2),
                risk_level=risk_for(reserve_percent, dry_days),
                consecutive_dry_forecast_days=dry_days,
            )
        )

    return points
