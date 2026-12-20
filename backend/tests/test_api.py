from datetime import date, timedelta
from fastapi.testclient import TestClient

from backend.main import app

client = TestClient(app)


def _make_series(days: int = 60, base: float = 100.0, start: date = date(2025, 1, 1)):
    rows = []
    for i in range(days):
        dt = (start + timedelta(days=i)).isoformat()
        y = base + (i % 7) * 5.0 + i * 0.5
        rows.append(
            {
                "ds": dt,
                "y": y,
                "promotion_id": "PROMO1" if i % 15 == 0 else None,
                "stock_level": 0.0 if i == 10 else 50.0,
            }
        )
    return rows


def test_root_and_health():
    res_root = client.get("/")
    assert res_root.status_code == 200
    assert res_root.json()["status"] == "ok"

    res_health = client.get("/health")
    assert res_health.status_code == 200
    assert res_health.json() == {"status": "healthy"}


def test_forecast_ttl_cache_headers():
    payload = {"data": _make_series(days=10), "periods": 5, "model": "naive"}
    first = client.post("/forecast", json=payload)
    assert first.status_code == 200
    assert first.headers.get("x-cache") == "MISS"

    second = client.post("/forecast", json=payload)
    assert second.status_code == 200
    assert second.headers.get("x-cache") == "HIT"
    assert second.json() == first.json()


def test_forecast_all_supported_models():
    data = _make_series(days=60)
    models = [
        "prophet",
        "arima",
        "xgboost",
        "linear_regression",
        "moving_average",
        "naive",
        "ensemble",
    ]
    for model_name in models:
        res = client.post("/forecast", json={"data": data, "periods": 7, "model": model_name})
        assert res.status_code == 200, f"{model_name} failed: {res.text}"
        body = res.json()
        assert len(body) == 7
        for item in body:
            assert set(item.keys()) == {"ds", "yhat", "yhat_lower", "yhat_upper"}
            assert item["yhat"] >= 0.0
            assert item["yhat_lower"] >= 0.0
            assert item["yhat_upper"] >= item["yhat"]


def test_forecast_short_series_and_validation_errors(monkeypatch):
    # Fewer than 2 points -> 422 (Pydantic min_length=2)
    res_one = client.post("/forecast", json={"data": [{"ds": "2025-01-01", "y": 10.0}], "periods": 5})
    assert res_one.status_code == 422

    # Periods out of bounds -> 422
    res_bad_periods = client.post(
        "/forecast",
        json={"data": _make_series(days=10), "periods": 500, "model": "linear_regression"},
    )
    assert res_bad_periods.status_code == 422

    # Optional BACKEND_API_KEY enforcement
    monkeypatch.setenv("BACKEND_API_KEY", "test-secret-key")
    res_unauth = client.post(
        "/forecast",
        json={"data": _make_series(days=10), "periods": 5, "model": "linear_regression"},
    )
    assert res_unauth.status_code == 401
    res_auth = client.post(
        "/forecast",
        headers={"X-API-Key": "test-secret-key"},
        json={"data": _make_series(days=10), "periods": 5, "model": "linear_regression"},
    )
    assert res_auth.status_code == 200
    monkeypatch.delenv("BACKEND_API_KEY", raising=False)

    # Unsupported model -> 400
    res_bad_model = client.post(
        "/forecast",
        json={"data": _make_series(days=10), "periods": 5, "model": "unknown_model"},
    )
    assert res_bad_model.status_code == 400

    # Short series (<40 days) for xgboost falls back to linear regression
    res_short_xgb = client.post(
        "/forecast",
        json={"data": _make_series(days=10), "periods": 5, "model": "xgboost"},
    )
    assert res_short_xgb.status_code == 200
    assert len(res_short_xgb.json()) == 5


def test_forecast_preprocessing_aggregation_missing_dates_and_negatives():
    # Duplicate dates (multi-SKU), gap day (2025-01-02), and negative y
    payload = {
        "data": [
            {"ds": "2025-01-01", "y": 20.0},
            {"ds": "2025-01-01", "y": 30.0},
            {"ds": "2025-01-03", "y": -15.0},
            {"ds": "2025-01-04", "y": 40.0},
        ],
        "periods": 3,
        "model": "moving_average",
    }
    res = client.post("/forecast", json=payload)
    assert res.status_code == 200
    body = res.json()
    assert len(body) == 3
    assert body[0]["ds"] == "2025-01-05"
    assert all(row["yhat"] >= 0.0 for row in body)


def test_compare_models_and_error_isolation():
    data = _make_series(days=50)
    res = client.post(
        "/compare",
        json={
            "data": data,
            "periods": 7,
            "models": ["linear_regression", "moving_average", "xgboost", "nonexistent"],
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert len(body["dates"]) == 7
    assert len(body["actuals"]) == 7

    for valid in ["linear_regression", "moving_average", "xgboost"]:
        entry = body["models"][valid]
        assert "error" not in entry
        assert len(entry["forecast"]) == 7
        assert set(entry["metrics"].keys()) == {"mae", "rmse", "mape"}

    assert "error" in body["models"]["nonexistent"]
    assert body["models"]["nonexistent"]["forecast"] == []


def test_compare_preserves_holdout_peaks_without_global_clipping():
    data = _make_series(days=30, base=10.0)
    data[-1]["y"] = 500.0
    res = client.post(
        "/compare",
        json={"data": data, "periods": 5, "models": ["moving_average"]},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["actuals"][-1] == 500.0


def test_xgboost_medium_and_long_series_predictions_are_valid():
    # 45-day series (<60) falls back cleanly; 65-day series trains XGBoost with full 30-day lag window
    for days in (45, 65):
        data = _make_series(days=days, base=25.0)
        res = client.post(
            "/forecast",
            json={"data": data, "periods": 10, "model": "xgboost"},
        )
        assert res.status_code == 200
        body = res.json()
        assert len(body) == 10
        assert all(row["yhat"] >= 0.0 for row in body)


def test_arima_short_and_constant_series_fallback():
    for days, base in [(2, 15.0), (10, 20.0), (12, 0.0)]:
        data = [{"ds": f"2025-01-{i+1:02d}", "y": base} for i in range(days)]
        res = client.post(
            "/forecast",
            json={"data": data, "periods": 5, "model": "arima"},
        )
        assert res.status_code == 200
        body = res.json()
        assert len(body) == 5
        assert all(row["yhat"] >= 0.0 for row in body)


def test_forecast_conformal_intervals_widen_with_horizon():
    data = _make_series(days=35, base=50.0)
    res = client.post(
        "/forecast",
        json={"data": data, "periods": 10, "model": "linear_regression"},
    )
    assert res.status_code == 200
    body = res.json()
    assert len(body) == 10
    first_width = body[0]["yhat_upper"] - body[0]["yhat_lower"]
    last_width = body[-1]["yhat_upper"] - body[-1]["yhat_lower"]
    assert last_width > first_width
    assert all(row["yhat_lower"] >= 0.0 for row in body)
    assert all(row["yhat_lower"] <= row["yhat"] <= row["yhat_upper"] for row in body)
