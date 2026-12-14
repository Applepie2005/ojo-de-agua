from datetime import date, timedelta

from app.water_balance import WeatherPoint, calculate_balance, risk_for


def test_balance_clamps_reserve_and_changes_with_kc() -> None:
    start = date(2027, 1, 1)
    weather = [
        WeatherPoint(date=start, precipitation_mm=120, et0_mm=4),
        WeatherPoint(date=start + timedelta(days=1), precipitation_mm=0, et0_mm=8),
        WeatherPoint(date=start + timedelta(days=2), precipitation_mm=0, et0_mm=8),
    ]

    points = calculate_balance(weather, crop="maiz", stage="media", texture="arenoso", today=start)

    assert points[0].reserve_mm == 60
    assert points[0].reserve_percent <= 100
    assert points[-1].reserve_mm < points[0].reserve_mm


def test_risk_levels_include_dry_forecast_rule() -> None:
    assert risk_for(70, 0) == "bajo"
    assert risk_for(45, 0) == "medio"
    assert risk_for(29, 0) == "alto"
    assert risk_for(45, 5) == "alto"
