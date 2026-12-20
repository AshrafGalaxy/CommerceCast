from datetime import date, timedelta
from fastapi.testclient import TestClient

from backend.main import app


client = TestClient(app)


def _sample_sales(days: int = 35):
    start = date(2026, 1, 1)
    return [
        {
            "date": (start + timedelta(days=i)).isoformat(),
            "sales": 20 + (i % 7) * 3,
            "product_id": "SKU-101",
            "revenue": float((20 + (i % 7) * 3) * 25),
        }
        for i in range(days)
    ]


def test_root_and_health():
    root_res = client.get("/")
    assert root_res.status_code == 200

    health_res = client.get("/health")
    assert health_res.status_code == 200
    assert health_res.json()["status"] == "ok"


def test_forecast_croston_and_arima():
    payload = {
        "data": _sample_sales(30),
        "horizon": 7,
        "aggregation_period": 1,
        "model": "croston-sba",
    }
    res = client.post("/forecast", json=payload)
    assert res.status_code == 200
    body = res.json()
    assert len(body["forecast"]) == 7
    assert body["metrics"]["wmape"] >= 0


def test_forecast_rejects_invalid_horizon():
    payload = {
        "data": _sample_sales(10),
        "horizon": 0,
        "aggregation_period": 1,
        "model": "auto",
    }
    res = client.post("/forecast", json=payload)
    assert res.status_code == 422
