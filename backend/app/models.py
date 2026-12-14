from datetime import date, datetime, timezone

from sqlalchemy import Boolean, Date, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    parcels: Mapped[list["Parcel"]] = relationship(back_populates="user", cascade="all, delete-orphan")


class Crop(Base):
    __tablename__ = "crops"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    kc_initial: Mapped[float] = mapped_column(Float)
    kc_development: Mapped[float] = mapped_column(Float)
    kc_mid: Mapped[float] = mapped_column(Float)
    kc_late: Mapped[float] = mapped_column(Float)


class Parcel(Base):
    __tablename__ = "parcels"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    name: Mapped[str] = mapped_column(String(120))
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    crop: Mapped[str] = mapped_column(String(50))
    stage: Mapped[str] = mapped_column(String(30))
    texture: Mapped[str] = mapped_column(String(30))
    initial_reserve_percent: Mapped[float] = mapped_column(Float, default=60.0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    user: Mapped[User] = relationship(back_populates="parcels")
    weather: Mapped[list["WeatherDaily"]] = relationship(back_populates="parcel", cascade="all, delete-orphan")
    balances: Mapped[list["WaterBalanceDaily"]] = relationship(back_populates="parcel", cascade="all, delete-orphan")
    recommendations: Mapped[list["Recommendation"]] = relationship(back_populates="parcel", cascade="all, delete-orphan")
    alerts: Mapped[list["Alert"]] = relationship(back_populates="parcel", cascade="all, delete-orphan")
    workflow_runs: Mapped[list["WorkflowRun"]] = relationship(back_populates="parcel", cascade="all, delete-orphan")


class WeatherDaily(Base):
    __tablename__ = "weather_daily"
    __table_args__ = (UniqueConstraint("parcel_id", "date", name="uq_weather_parcel_date"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    parcel_id: Mapped[int] = mapped_column(ForeignKey("parcels.id"), index=True)
    date: Mapped[date] = mapped_column(Date, index=True)
    precipitation_mm: Mapped[float] = mapped_column(Float)
    temp_min_c: Mapped[float] = mapped_column(Float)
    temp_max_c: Mapped[float] = mapped_column(Float)
    et0_mm: Mapped[float] = mapped_column(Float)
    relative_humidity_mean: Mapped[float | None] = mapped_column(Float, nullable=True)
    source: Mapped[str] = mapped_column(String(50), default="open-meteo")

    parcel: Mapped[Parcel] = relationship(back_populates="weather")


class WaterBalanceDaily(Base):
    __tablename__ = "water_balance_daily"
    __table_args__ = (UniqueConstraint("parcel_id", "date", name="uq_balance_parcel_date"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    parcel_id: Mapped[int] = mapped_column(ForeignKey("parcels.id"), index=True)
    date: Mapped[date] = mapped_column(Date, index=True)
    reserve_mm: Mapped[float] = mapped_column(Float)
    reserve_percent: Mapped[float] = mapped_column(Float)
    crop_water_use_mm: Mapped[float] = mapped_column(Float)
    risk_level: Mapped[str] = mapped_column(String(20))
    consecutive_dry_forecast_days: Mapped[int] = mapped_column(Integer, default=0)

    parcel: Mapped[Parcel] = relationship(back_populates="balances")


class Recommendation(Base):
    __tablename__ = "recommendations"
    __table_args__ = (UniqueConstraint("parcel_id", "analysis_date", name="uq_recommendation_parcel_day"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    parcel_id: Mapped[int] = mapped_column(ForeignKey("parcels.id"), index=True)
    analysis_date: Mapped[date] = mapped_column(Date, index=True)
    climate_summary: Mapped[str] = mapped_column(Text)
    risk_summary: Mapped[str] = mapped_column(Text)
    recommendation_text: Mapped[str] = mapped_column(Text)
    risk_level: Mapped[str] = mapped_column(String(20))
    disclaimer: Mapped[str] = mapped_column(Text)
    source: Mapped[str] = mapped_column(String(50), default="n8n-openai")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    parcel: Mapped[Parcel] = relationship(back_populates="recommendations")


class Alert(Base):
    __tablename__ = "alerts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    parcel_id: Mapped[int] = mapped_column(ForeignKey("parcels.id"), index=True)
    date: Mapped[date] = mapped_column(Date, index=True)
    risk_level: Mapped[str] = mapped_column(String(20))
    message: Mapped[str] = mapped_column(Text)
    seen: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    parcel: Mapped[Parcel] = relationship(back_populates="alerts")


class WorkflowRun(Base):
    __tablename__ = "workflow_runs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    parcel_id: Mapped[int] = mapped_column(ForeignKey("parcels.id"), index=True)
    status: Mapped[str] = mapped_column(String(30), default="queued")
    current_step: Mapped[str | None] = mapped_column(String(50), nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    parcel: Mapped[Parcel] = relationship(back_populates="workflow_runs")
    steps: Mapped[list["WorkflowRunStep"]] = relationship(
        back_populates="run", cascade="all, delete-orphan", order_by="WorkflowRunStep.id"
    )


class WorkflowRunStep(Base):
    __tablename__ = "workflow_run_steps"
    __table_args__ = (UniqueConstraint("run_id", "step_key", name="uq_workflow_run_step"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    run_id: Mapped[int] = mapped_column(ForeignKey("workflow_runs.id"), index=True)
    step_key: Mapped[str] = mapped_column(String(50))
    status: Mapped[str] = mapped_column(String(20), default="pending")
    message: Mapped[str | None] = mapped_column(Text, nullable=True)
    detail: Mapped[str | None] = mapped_column(Text, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)

    run: Mapped[WorkflowRun] = relationship(back_populates="steps")
