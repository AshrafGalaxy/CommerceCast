import warnings

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import numpy as np
import pandas as pd

from backend.forecasters import run_model
from backend.preprocessing import calculate_metrics, prepare_dataframe
from backend.schemas import ComparisonRequest, ForecastRequest, SalesData

warnings.filterwarnings("ignore")

app = FastAPI(title="CommerceCast Forecasting API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def read_root():
    return {"status": "ok", "message": "Forecasting API is running"}


@app.get("/health")
def health_check():
    return {"status": "healthy"}


@app.post("/forecast")
async def forecast(request: ForecastRequest):
    df = prepare_dataframe(request.data)
    preds, dates = run_model(request.model, df, request.periods)
    results = []
    for dt, val in zip(dates, preds):
        yhat = max(0.0, float(val))
        results.append({
            "ds": pd.Timestamp(dt).strftime("%Y-%m-%d"),
            "yhat": round(yhat, 2),
            "yhat_lower": round(max(0.0, yhat * 0.88), 2),
            "yhat_upper": round(yhat * 1.12, 2),
        })
    return results


@app.post("/compare")
async def compare_models(request: ComparisonRequest):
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
        except Exception as exc:
            models_output[model_name] = {
                "metrics": {"mae": 0.0, "rmse": 0.0, "mape": 0.0},
                "forecast": [],
                "error": str(exc),
            }

    return {
        "dates": dates,
        "actuals": actuals,
        "models": models_output,
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
