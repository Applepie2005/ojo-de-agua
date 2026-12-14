import os

os.environ["DATABASE_URL"] = "sqlite:///./test_agrointeligente.db"
os.environ["JWT_SECRET"] = "test-secret"
os.environ["SERVICE_KEY"] = "test-service-key"
os.environ["N8N_ANALYSIS_WEBHOOK_URL"] = "http://n8n.invalid/webhook"

from fastapi.testclient import TestClient

from app.database import Base, SessionLocal, engine
from app.main import app, seed_catalog


def reset_database() -> None:
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_catalog(db)


def auth_headers(client: TestClient, email: str) -> dict[str, str]:
    password = "agro12345"
    client.post("/auth/registro", json={"email": email, "password": password})
    response = client.post("/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def parcel_payload(name: str) -> dict:
    return {
        "name": name,
        "latitude": 8.43,
        "longitude": -82.43,
        "crop": "maiz",
        "stage": "inicial",
        "texture": "franco",
        "initial_reserve_percent": 60,
    }


def test_users_only_see_their_own_parcels() -> None:
    reset_database()
    with TestClient(app) as client:
        headers_a = auth_headers(client, "a@example.com")
        headers_b = auth_headers(client, "b@example.com")

        created = client.post("/parcelas", json=parcel_payload("Parcela A"), headers=headers_a)
        assert created.status_code == 201
        parcel_id = created.json()["id"]

        assert client.get("/parcelas", headers=headers_a).json()[0]["name"] == "Parcela A"
        assert client.get("/parcelas", headers=headers_b).json() == []
        assert client.get(f"/parcelas/{parcel_id}", headers=headers_b).status_code == 404


def test_daily_analysis_is_reused_when_recommendation_exists() -> None:
    reset_database()
    with TestClient(app) as client:
        headers = auth_headers(client, "cache@example.com")
        parcel = client.post("/parcelas", json=parcel_payload("Parcela cache"), headers=headers).json()

        saved = client.post(
            "/interno/recomendaciones",
            headers={"X-Service-Key": "test-service-key"},
            json={
                "parcel_id": parcel["id"],
                "climate_summary": "Semana seca con poca lluvia.",
                "risk_summary": "Riesgo medio calculado por la API.",
                "recommendation_text": "Revise el cultivo y considere riego moderado si el suelo se observa seco.",
                "risk_level": "medio",
            },
        )
        assert saved.status_code == 200
        saved_id = saved.json()["id"]

        updated = client.post(
            "/interno/recomendaciones",
            headers={"X-Service-Key": "test-service-key"},
            json={
                "parcel_id": parcel["id"],
                "climate_summary": "Llovio por la tarde.",
                "risk_summary": "Riesgo bajo calculado por la API.",
                "recommendation_text": "Mantenga la observacion del cultivo. Esta recomendacion es de apoyo.",
                "risk_level": "bajo",
            },
        )
        assert updated.status_code == 200
        assert updated.json()["id"] == saved_id
        assert updated.json()["climate_summary"] == "Llovio por la tarde."

        response = client.post(f"/parcelas/{parcel['id']}/analisis", headers=headers)
        assert response.status_code == 200
        body = response.json()
        assert body["status"] == "cached"
        assert body["recommendation"]["risk_level"] == "bajo"
        assert body["recommendation"]["climate_summary"] == "Llovio por la tarde."
