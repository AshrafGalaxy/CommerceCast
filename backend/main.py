from collections import OrderedDict
import hashlib
import json
import math
import os
import secrets
import time
import warnings

from fastapi import Depends, FastAPI, Header, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
import numpy as np
import pandas as pd

from backend.forecasters import run_model
from backend.preprocessing import calculate_metrics, prepare_dataframe
from backend.schemas import ComparisonRequest, ForecastRequest, SalesData

warnings.filterwarnings("ignore")

app = FastAPI(title="CommerceCast Forecasting API")

_raw_origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:9002,http://127.0.0.1:9002")
_allowed_origins = [origin.strip() for origin in _raw_origins.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "X-API-Key"],
)


_CACHE_TTL_SECONDS = 300
_CACHE_MAX_ENTRIES = 64
_response_cache: OrderedDict[str, tuple[float, object]] = OrderedDict()


def _cache_key(prefix: str, payload: object) -> str:
    serialized = json.dumps(payload, sort_keys=True, default=str)
    digest = hashlib.sha256(serialized.encode("utf-8")).hexdigest()
    return f"{prefix}:{digest}"


def _cache_get(key: str):
    entry = _response_cache.get(key)
    if not entry:
        return None
    ts, value = entry
    if time.monotonic() - ts > _CACHE_TTL_SECONDS:
        _response_cache.pop(key, None)
        return None
    _response_cache.move_to_end(key)
    return value


def _cache_set(key: str, value: object) -> None:
    _response_cache[key] = (time.monotonic(), value)
    _response_cache.move_to_end(key)
    while len(_response_cache) > _CACHE_MAX_ENTRIES:
        _response_cache.popitem(last=False)


def verify_api_key(x_api_key: str | None = Header(default=None, alias="X-API-Key")):
    expected = os.getenv("BACKEND_API_KEY")
    if not expected:
        return
    if not x_api_key or not secrets.compare_digest(x_api_key, expected):
        raise HTTPException(status_code=401, detail="Invalid or missing API key.")


@app.get("/")
def read_root():
    return {"status": "ok", "message": "Forecasting API is running"}


@app.get("/health")
def health_check():
    return {"status": "healthy"}


def _compute_conformal_base_radius(model_name: str, df: pd.DataFrame) -> float:
    y_orig = np.asarray(df["y_orig"].values, dtype=float)
    std_fallback = float(np.std(y_orig)) * 1.28 if len(y_orig) > 1 else 0.0

    if len(df) < 8:
        return std_fallback

    cal_len = min(14, max(3, len(df) // 5))
    if len(df) - cal_len < 4:
        return std_fallback

    try:
        train_cal = df.iloc[:-cal_len].copy()
        actual_cal = y_orig[-cal_len:]
        cal_preds, _ = run_model(model_name, train_cal, cal_len)
        cal_preds_arr = np.maximum(0.0, np.asarray(cal_preds, dtype=float)[:cal_len])
        if len(cal_preds_arr) == len(actual_cal):
            residuals = np.abs(actual_cal - cal_preds_arr)
            q80 = float(np.quantile(residuals, 0.8))
            return max(q80, std_fallback * 0.25)
    except Exception:
        pass

    return std_fallback


@app.post("/forecast", dependencies=[Depends(verify_api_key)])
async def forecast(request: ForecastRequest, response: Response):
    key = _cache_key("forecast", request.model_dump())
    cached = _cache_get(key)
    if cached is not None:
        response.headers["X-Cache"] = "HIT"
        return cached

    df = prepare_dataframe(request.data)
    preds, dates = run_model(request.model, df, request.periods)
    base_radius = _compute_conformal_base_radius(request.model, df)
    cal_scale = max(7.0, float(min(14, max(3, len(df) // 5))))

    results = []
    for step_idx, (dt, val) in enumerate(zip(dates, preds)):
        yhat = max(0.0, float(val))
        radius = base_radius * math.sqrt(1.0 + step_idx / cal_scale)
        results.append({
            "ds": pd.Timestamp(dt).strftime("%Y-%m-%d"),
            "yhat": round(yhat, 2),
            "yhat_lower": round(max(0.0, yhat - radius), 2),
            "yhat_upper": round(yhat + radius, 2),
        })
    _cache_set(key, results)
    response.headers["X-Cache"] = "MISS"
    return results


@app.post("/compare", dependencies=[Depends(verify_api_key)])
async def compare_models(request: ComparisonRequest, response: Response):
    key = _cache_key("compare", request.model_dump())
    cached = _cache_get(key)
    if cached is not None:
        response.headers["X-Cache"] = "HIT"
        return cached

    df = prepare_dataframe(request.data)
    eval_len = min(request.periods, max(1, len(df) // 5))
    if len(df) - eval_len < 2:
        eval_len = 1

    train_df = df.iloc[:-eval_len].copy()
    test_df = df.iloc[-eval_len:].copy()
    actuals = [round(float(v), 2) for v in test_df["y_orig"].values]
    dates = [pd.Timestamp(d).strftime("%Y-%m-%d") for d in test_df["ds"].values]

    models_output = {}
    for model_name in request.models:
        try:
            preds, _ = run_model(model_name, train_df, eval_len)
            preds_arr = np.maximum(0.0, np.asarray(preds, dtype=float)[:eval_len])
            metrics = calculate_metrics(np.asarray(actuals, dtype=float), preds_arr)
            models_output[model_name] = {
                "metrics": {
                    "mae": round(float(metrics["mae"]), 4),
                    "rmse": round(float(metrics["rmse"]), 4),
                    "mape": round(float(metrics["mape"]), 4),
                },
                "forecast": [round(float(v), 2) for v in preds_arr],
            }
        except Exception:
            models_output[model_name] = {
                "metrics": {"mae": 0.0, "rmse": 0.0, "mape": 0.0},
                "forecast": [],
                "error": "Model evaluation failed for this series.",
            }

    payload = {
        "dates": dates,
        "actuals": actuals,
        "models": models_output,
    }
    _cache_set(key, payload)
    response.headers["X-Cache"] = "MISS"
    return payload


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
