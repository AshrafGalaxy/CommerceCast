import math
from typing import List
from fastapi import HTTPException
import numpy as np
import pandas as pd
from sklearn.metrics import mean_absolute_error, mean_squared_error

from backend.schemas import SalesData


def calculate_metrics(actuals, preds):
    mae = mean_absolute_error(actuals, preds)
    mse = mean_squared_error(actuals, preds)
    rmse = math.sqrt(mse)

    sum_actuals = np.sum(actuals)
    wmape = 0 if sum_actuals == 0 else np.sum(np.abs(actuals - preds)) / sum_actuals
    return {"mae": mae, "rmse": rmse, "mape": wmape}


def inverse_transform(values):
    return np.expm1(values)


def preprocess_data(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()

    if "stock_level" in df.columns:
        df["is_stockout"] = np.where((df["stock_level"] == 0) & (df["y"] == 0), 1, 0)
    else:
        df["is_stockout"] = 0

    if "promotion_id" in df.columns:
        df["is_promo_active"] = np.where(
            df["promotion_id"].notnull() & (df["promotion_id"] != ""), 1, 0
        )
    else:
        df["is_promo_active"] = 0

    df["ds"] = pd.to_datetime(df["ds"]).dt.normalize()
    daily = (
        df.groupby("ds", as_index=False)
        .agg({"y": "sum", "is_promo_active": "max", "is_stockout": "max"})
        .sort_values("ds")
    )
    full_idx = pd.date_range(start=daily["ds"].min(), end=daily["ds"].max(), freq="D")
    daily = (
        daily.set_index("ds")
        .reindex(full_idx)
        .fillna({"y": 0.0, "is_promo_active": 0, "is_stockout": 0})
    )
    daily.index.name = "ds"
    daily = daily.reset_index()

    cap = daily["y"].quantile(0.95)
    if cap > 0:
        daily["y"] = np.where(daily["y"] > cap, cap, daily["y"])

    daily["y_orig"] = daily["y"]
    daily["y"] = np.log1p(daily["y"])
    return daily


def prepare_dataframe(data: List[SalesData]) -> pd.DataFrame:
    if not data or len(data) < 2:
        raise HTTPException(
            status_code=400, detail="At least 2 data points are required for forecasting."
        )

    rows = [item.model_dump() for item in data]
    df = pd.DataFrame(rows)
    df["ds"] = pd.to_datetime(df["ds"])
    df["y"] = pd.to_numeric(df["y"], errors="coerce").fillna(0.0).clip(lower=0.0)
    df = df.sort_values("ds").reset_index(drop=True)
    return preprocess_data(df)
