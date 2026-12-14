from datetime import date

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException, Response, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.auth import create_access_token, get_current_user, hash_password, verify_password, verify_service_key
from app.catalog import CROPS, SOIL_CAPACITY_MM, STAGES
from app.config import business_today, get_settings
from app.database import Base, SessionLocal, engine, get_db
from app.etl import recalculate_balance, update_parcel_weather
from app.models import Alert, Crop, Parcel, Recommendation, User, WaterBalanceDaily, WeatherDaily, WorkflowRun
from app.schemas import (
    AlertCreate,
    AlertOut,
    AnalysisResponse,
    CatalogOut,
    LoginRequest,
    ParcelContext,
    ParcelCreate,
    ParcelOut,
    ParcelUpdate,
    RecommendationCreate,
    RecommendationOut,
    Token,
    UserCreate,
    UserOut,
    WaterBalanceOut,
    WeatherDailyOut,
    WorkflowRunComplete,
    WorkflowRunOut,
    WorkflowStepUpdate,
)
from app.agents_orchestrator import run_internal_orchestration, save_recommendation
from app.workflow_service import create_workflow_run, finish_run, get_run_or_404, set_run_step
from app.workflow_tracking import WORKFLOW_STEP_LABELS


settings = get_settings()

app = FastAPI(title="AgroInteligente API", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


DEMO_USERS: tuple[tuple[str, str], ...] = (
    ("agricultor@demo.com", "AgroDemo123"),
    ("agricultor@example.com", "agro12345"),
)


def seed_catalog(db: Session) -> None:
    for crop in CROPS.values():
        existing = db.scalar(select(Crop).where(Crop.name == crop.name))
        if existing:
            continue
        db.add(
            Crop(
                name=crop.name,
                kc_initial=crop.kc_initial,
                kc_development=crop.kc_development,
                kc_mid=crop.kc_mid,
                kc_late=crop.kc_late,
            )
        )
    db.commit()


def seed_demo_users(db: Session) -> None:
    for email, password in DEMO_USERS:
        if db.scalar(select(User).where(User.email == email)):
            continue
        db.add(User(email=email, hashed_password=hash_password(password)))
    db.commit()


@app.on_event("startup")
def on_startup() -> None:
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_catalog(db)
        seed_demo_users(db)


def owned_parcel_or_404(db: Session, user: User, parcel_id: int) -> Parcel:
    parcel = db.scalar(select(Parcel).where(Parcel.id == parcel_id, Parcel.user_id == user.id))
    if not parcel:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Parcela no encontrada")
    return parcel


def service_parcel_or_404(db: Session, parcel_id: int) -> Parcel:
    parcel = db.get(Parcel, parcel_id)
    if not parcel:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Parcela no encontrada")
    return parcel


def service_guard(x_service_key: str | None = Header(default=None, alias="X-Service-Key")) -> None:
    verify_service_key(x_service_key)


def owned_workflow_run_or_404(db: Session, user: User, run_id: int) -> WorkflowRun:
    run = db.scalar(
        select(WorkflowRun)
        .join(Parcel)
        .where(WorkflowRun.id == run_id, Parcel.user_id == user.id)
        .options(selectinload(WorkflowRun.steps))
    )
    if not run:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Ejecucion de workflow no encontrada")
    return run


def latest_recommendation(db: Session, parcel_id: int, analysis_date: date | None = None) -> Recommendation | None:
    query = select(Recommendation).where(Recommendation.parcel_id == parcel_id)
    if analysis_date:
        query = query.where(Recommendation.analysis_date == analysis_date)
    return db.scalar(query.order_by(Recommendation.analysis_date.desc(), Recommendation.created_at.desc()))


def build_context(db: Session, parcel: Parcel) -> ParcelContext:
    weather = list(
        db.scalars(select(WeatherDaily).where(WeatherDaily.parcel_id == parcel.id).order_by(WeatherDaily.date.asc()))
    )
    balances = list(
        db.scalars(
            select(WaterBalanceDaily).where(WaterBalanceDaily.parcel_id == parcel.id).order_by(WaterBalanceDaily.date.asc())
        )
    )
    latest_balance = balances[-1] if balances else None
    return ParcelContext(
        parcel=parcel,
        weather=weather,
        balances=balances,
        latest_balance=latest_balance,
        disclaimer="",
    )


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.get("/catalogo", response_model=CatalogOut)
def catalog() -> CatalogOut:
    crops = {
        crop.name: {
            "kc_initial": crop.kc_initial,
            "kc_development": crop.kc_development,
            "kc_mid": crop.kc_mid,
            "kc_late": crop.kc_late,
        }
        for crop in CROPS.values()
    }
    return CatalogOut(crops=crops, stages=list(STAGES), textures=SOIL_CAPACITY_MM)


@app.post("/auth/registro", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def register(payload: UserCreate, db: Session = Depends(get_db)) -> User:
    existing = db.scalar(select(User).where(User.email == payload.email.lower()))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="El correo ya esta registrado")
    user = User(email=payload.email.lower(), hashed_password=hash_password(payload.password))
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@app.post("/auth/login", response_model=Token)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> Token:
    user = db.scalar(select(User).where(User.email == payload.email.lower()))
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Correo o contrasena invalidos")
    return Token(access_token=create_access_token(str(user.id)))


@app.get("/auth/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user)) -> User:
    return current_user


@app.get("/parcelas", response_model=list[ParcelOut])
def list_parcels(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[Parcel]:
    return list(db.scalars(select(Parcel).where(Parcel.user_id == current_user.id).order_by(Parcel.created_at.desc())))


@app.post("/parcelas", response_model=ParcelOut, status_code=status.HTTP_201_CREATED)
def create_parcel(
    payload: ParcelCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Parcel:
    parcel = Parcel(user_id=current_user.id, **payload.model_dump())
    db.add(parcel)
    db.commit()
    db.refresh(parcel)
    return parcel


@app.get("/parcelas/{parcel_id}", response_model=ParcelOut)
def get_parcel(parcel_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> Parcel:
    return owned_parcel_or_404(db, current_user, parcel_id)


@app.patch("/parcelas/{parcel_id}", response_model=ParcelOut)
def update_parcel(
    parcel_id: int,
    payload: ParcelUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Parcel:
    parcel = owned_parcel_or_404(db, current_user, parcel_id)
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(parcel, key, value)
    recalculate_balance(db, parcel)
    db.commit()
    db.refresh(parcel)
    return parcel


@app.delete("/parcelas/{parcel_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_parcel(parcel_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> Response:
    parcel = owned_parcel_or_404(db, current_user, parcel_id)
    db.delete(parcel)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@app.get("/parcelas/{parcel_id}/clima", response_model=list[WeatherDailyOut])
def parcel_weather(parcel_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[WeatherDaily]:
    owned_parcel_or_404(db, current_user, parcel_id)
    return list(db.scalars(select(WeatherDaily).where(WeatherDaily.parcel_id == parcel_id).order_by(WeatherDaily.date.asc())))


@app.get("/parcelas/{parcel_id}/balance", response_model=list[WaterBalanceOut])
def parcel_balance(
    parcel_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[WaterBalanceDaily]:
    owned_parcel_or_404(db, current_user, parcel_id)
    return list(
        db.scalars(select(WaterBalanceDaily).where(WaterBalanceDaily.parcel_id == parcel_id).order_by(WaterBalanceDaily.date.asc()))
    )


@app.post("/parcelas/{parcel_id}/clima/actualizar", response_model=list[WaterBalanceOut])
async def update_weather(
    parcel_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[WaterBalanceDaily]:
    parcel = owned_parcel_or_404(db, current_user, parcel_id)
    try:
        return await update_parcel_weather(db, parcel)
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"No se pudo actualizar Open-Meteo: {exc}") from exc


@app.post("/parcelas/{parcel_id}/analisis", response_model=AnalysisResponse)
async def analyze_parcel(
    parcel_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnalysisResponse:
    parcel = owned_parcel_or_404(db, current_user, parcel_id)
    today = business_today()
    cached = latest_recommendation(db, parcel.id, today)
    if cached:
        return AnalysisResponse(
            status="cached",
            recommendation=cached,
            message="Se reutilizo el analisis de hoy.",
            workflow_run_id=None,
        )

    balances = db.scalar(select(WaterBalanceDaily).where(WaterBalanceDaily.parcel_id == parcel.id))
    if not balances:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Actualiza el clima antes de analizar la parcela")

    run = create_workflow_run(db, parcel.id)
    set_run_step(db, run, "disparo_n8n", "running", "Enviando solicitud al webhook de n8n...")
    try:
        async with httpx.AsyncClient(timeout=90) as client:
            response = await client.post(
                settings.n8n_analysis_webhook_url,
                json={"parcel_id": parcel.id, "run_id": run.id},
                headers={"X-Service-Key": settings.service_key},
            )
            response.raise_for_status()
        set_run_step(db, run, "disparo_n8n", "ok", "Webhook de n8n respondio correctamente.")
    except Exception as exc:
        error_text = str(exc)
        set_run_step(
            db,
            run,
            "disparo_n8n",
            "error",
            "n8n no respondio al webhook.",
            error_text,
        )
        if "404" in error_text or "500" in error_text or "Error in workflow" in error_text:
            try:
                await run_internal_orchestration(db, run, parcel)
            except Exception as fallback_exc:
                finish_run(db, run, "failed", str(fallback_exc))
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail=f"n8n no disponible y el respaldo interno fallo: {fallback_exc}",
                ) from fallback_exc
        else:
            finish_run(db, run, "failed", error_text)
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=f"No se pudo ejecutar el workflow multiagente: {exc}",
            ) from exc

    db.expire_all()
    recommendation = latest_recommendation(db, parcel.id, today)
    run = db.get(WorkflowRun, run.id)
    if run and run.status not in {"completed", "failed"}:
        if recommendation:
            finish_run(db, run, "completed")
        else:
            finish_run(db, run, "failed", "El workflow termino sin guardar recomendacion.")
    return AnalysisResponse(
        status="completed" if recommendation else "processing",
        recommendation=recommendation,
        message="Workflow multiagente ejecutado. Consulta la pestana Workflow n8n para ver el detalle.",
        workflow_run_id=run.id if run else None,
    )


@app.get("/parcelas/{parcel_id}/recomendaciones", response_model=list[RecommendationOut])
def recommendations(
    parcel_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[Recommendation]:
    owned_parcel_or_404(db, current_user, parcel_id)
    return list(
        db.scalars(
            select(Recommendation)
            .where(Recommendation.parcel_id == parcel_id)
            .order_by(Recommendation.analysis_date.desc(), Recommendation.created_at.desc())
        )
    )


@app.get("/parcelas/{parcel_id}/alertas", response_model=list[AlertOut])
def alerts(parcel_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> list[Alert]:
    owned_parcel_or_404(db, current_user, parcel_id)
    return list(db.scalars(select(Alert).where(Alert.parcel_id == parcel_id).order_by(Alert.date.desc(), Alert.created_at.desc())))


@app.get("/parcelas/{parcel_id}/workflow-runs", response_model=list[WorkflowRunOut])
def list_workflow_runs(
    parcel_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[WorkflowRun]:
    owned_parcel_or_404(db, current_user, parcel_id)
    return list(
        db.scalars(
            select(WorkflowRun)
            .where(WorkflowRun.parcel_id == parcel_id)
            .options(selectinload(WorkflowRun.steps))
            .order_by(WorkflowRun.created_at.desc())
        )
    )


@app.get("/workflow-runs/{run_id}", response_model=WorkflowRunOut)
def get_workflow_run(run_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> WorkflowRun:
    return owned_workflow_run_or_404(db, current_user, run_id)


@app.patch("/alertas/{alert_id}/vista", response_model=AlertOut)
def mark_alert_seen(alert_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> Alert:
    alert = db.scalar(select(Alert).join(Parcel).where(Alert.id == alert_id, Parcel.user_id == current_user.id))
    if not alert:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alerta no encontrada")
    alert.seen = True
    db.commit()
    db.refresh(alert)
    return alert


@app.get("/interno/parcelas", dependencies=[Depends(service_guard)])
def internal_parcels(db: Session = Depends(get_db)) -> list[dict[str, int]]:
    return [{"id": parcel_id} for parcel_id in db.scalars(select(Parcel.id).order_by(Parcel.id.asc()))]


@app.get("/interno/parcelas/{parcel_id}/contexto", response_model=ParcelContext, dependencies=[Depends(service_guard)])
def internal_context(parcel_id: int, db: Session = Depends(get_db)) -> ParcelContext:
    parcel = service_parcel_or_404(db, parcel_id)
    return build_context(db, parcel)


@app.post("/interno/parcelas/{parcel_id}/clima/actualizar", response_model=list[WaterBalanceOut], dependencies=[Depends(service_guard)])
async def internal_update_weather(parcel_id: int, db: Session = Depends(get_db)) -> list[WaterBalanceDaily]:
    parcel = service_parcel_or_404(db, parcel_id)
    try:
        return await update_parcel_weather(db, parcel)
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=f"No se pudo actualizar Open-Meteo: {exc}") from exc


@app.post("/interno/recomendaciones", response_model=RecommendationOut, dependencies=[Depends(service_guard)])
def internal_save_recommendation(payload: RecommendationCreate, db: Session = Depends(get_db)) -> Recommendation:
    parcel = service_parcel_or_404(db, payload.parcel_id)
    return save_recommendation(db, payload.model_copy(update={"parcel_id": parcel.id}))


@app.post("/interno/workflow-runs/{run_id}/pasos", dependencies=[Depends(service_guard)])
def internal_workflow_step(run_id: int, payload: WorkflowStepUpdate, db: Session = Depends(get_db)) -> dict[str, str]:
    run = get_run_or_404(db, run_id)
    label = WORKFLOW_STEP_LABELS.get(payload.step_key, payload.step_key)
    message = payload.message or label
    set_run_step(db, run, payload.step_key, payload.status, message, payload.detail)
    return {"status": "ok"}


@app.post("/interno/workflow-runs/{run_id}/completar", dependencies=[Depends(service_guard)])
def internal_workflow_complete(run_id: int, payload: WorkflowRunComplete, db: Session = Depends(get_db)) -> WorkflowRunOut:
    run = get_run_or_404(db, run_id)
    for step in run.steps:
        if step.status in {"pending", "running"}:
            step.status = "ok"
    finish_run(db, run, payload.status, payload.message)
    return get_run_or_404(db, run_id)


@app.post("/interno/alertas", response_model=AlertOut, dependencies=[Depends(service_guard)])
def internal_create_alert(payload: AlertCreate, db: Session = Depends(get_db)) -> Alert:
    service_parcel_or_404(db, payload.parcel_id)
    if payload.risk_level == "bajo":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No se crean alertas para riesgo bajo")
    alert = Alert(parcel_id=payload.parcel_id, date=business_today(), risk_level=payload.risk_level, message=payload.message)
    db.add(alert)
    db.commit()
    db.refresh(alert)
    return alert
