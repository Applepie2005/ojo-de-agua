from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.catalog import CROPS, SOIL_CAPACITY_MM, STAGES


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    created_at: datetime


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ParcelBase(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    crop: str
    stage: str
    texture: str
    initial_reserve_percent: float = Field(default=60.0, ge=0, le=100)

    @field_validator("crop")
    @classmethod
    def valid_crop(cls, value: str) -> str:
        normalized = value.strip().lower()
        if normalized not in CROPS:
            raise ValueError("Cultivo no soportado")
        return normalized

    @field_validator("stage")
    @classmethod
    def valid_stage(cls, value: str) -> str:
        normalized = value.strip().lower()
        if normalized not in STAGES:
            raise ValueError("Etapa no soportada")
        return normalized

    @field_validator("texture")
    @classmethod
    def valid_texture(cls, value: str) -> str:
        normalized = value.strip().lower()
        if normalized not in SOIL_CAPACITY_MM:
            raise ValueError("Textura no soportada")
        return normalized


class ParcelCreate(ParcelBase):
    pass


class ParcelUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)
    crop: str | None = None
    stage: str | None = None
    texture: str | None = None
    initial_reserve_percent: float | None = Field(default=None, ge=0, le=100)

    @field_validator("crop")
    @classmethod
    def valid_crop(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip().lower()
        if normalized not in CROPS:
            raise ValueError("Cultivo no soportado")
        return normalized

    @field_validator("stage")
    @classmethod
    def valid_stage(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip().lower()
        if normalized not in STAGES:
            raise ValueError("Etapa no soportada")
        return normalized

    @field_validator("texture")
    @classmethod
    def valid_texture(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip().lower()
        if normalized not in SOIL_CAPACITY_MM:
            raise ValueError("Textura no soportada")
        return normalized


class ParcelOut(ParcelBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    created_at: datetime


class CatalogOut(BaseModel):
    crops: dict[str, dict[str, float]]
    stages: list[str]
    textures: dict[str, float]


class WeatherDailyOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    date: date
    precipitation_mm: float
    temp_min_c: float
    temp_max_c: float
    et0_mm: float
    relative_humidity_mean: float | None
    source: str


class WaterBalanceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    date: date
    reserve_mm: float
    reserve_percent: float
    crop_water_use_mm: float
    risk_level: str
    consecutive_dry_forecast_days: int


class RecommendationCreate(BaseModel):
    parcel_id: int
    climate_summary: str
    risk_summary: str
    recommendation_text: str
    risk_level: str
    source: str = "n8n-openai"


class RecommendationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    parcel_id: int
    analysis_date: date
    climate_summary: str
    risk_summary: str
    recommendation_text: str
    risk_level: str
    disclaimer: str
    source: str
    created_at: datetime


class AlertCreate(BaseModel):
    parcel_id: int
    risk_level: str
    message: str


class AlertOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    parcel_id: int
    date: date
    risk_level: str
    message: str
    seen: bool
    created_at: datetime


class AnalysisResponse(BaseModel):
    status: str
    recommendation: RecommendationOut | None = None
    message: str
    workflow_run_id: int | None = None


class WorkflowRunStepOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    step_key: str
    status: str
    message: str | None
    detail: str | None
    updated_at: datetime


class WorkflowRunOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    parcel_id: int
    status: str
    current_step: str | None
    error_message: str | None
    created_at: datetime
    finished_at: datetime | None
    steps: list[WorkflowRunStepOut] = []


class WorkflowStepUpdate(BaseModel):
    step_key: str
    status: str
    message: str | None = None
    detail: str | None = None


class WorkflowRunComplete(BaseModel):
    status: str = "completed"
    message: str | None = None


class ParcelContext(BaseModel):
    parcel: ParcelOut
    latest_balance: WaterBalanceOut | None
    weather: list[WeatherDailyOut]
    balances: list[WaterBalanceOut]
    disclaimer: str
