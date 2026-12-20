import gc
import itertools
import logging
from fastapi import HTTPException
import numpy as np
import pandas as pd

# Silence optional plotly import warning from prophet.plot (API returns JSON only)
logging.getLogger("prophet.plot").disabled = True

from prophet import Prophet
from sklearn.linear_model import LinearRegression
from statsmodels.tsa.arima.model import ARIMA
import xgboost as xgb

from backend.preprocessing import inverse_transform


def train_predict_prophet(df: pd.DataFrame, periods: int):
    model = Prophet(
        uncertainty_samples=0,
        n_changepoints=5,
        yearly_seasonality="auto",
        weekly_seasonality="auto",
        daily_seasonality="auto",
    )
    model.fit(df)
    future = model.make_future_dataframe(periods=periods)
    forecast = model.predict(future)

    result_df = forecast[["ds", "yhat"]].tail(periods)
    preds_log = result_df["yhat"].values
    dates = result_df["ds"].values

    del model, forecast, future
    gc.collect()
    return inverse_transform(preds_log), dates


def train_predict_arima(history, periods: int):
    if len(history) < 4 or float(history.std() or 0.0) == 0.0:
        fallback_log = np.full(periods, float(history.iloc[-7:].mean()))
        return inverse_transform(fallback_log), None

    use_seasonal = len(history) >= 21
    p_values = [0, 1, 2, 4] if use_seasonal else [0, 1, 2]
    d_values = [0, 1, 2] if use_seasonal else [0, 1]
    q_values = [0, 1, 2] if use_seasonal else [0, 1]
    best_aic = float("inf")
    best_model = None

    for p, d, q in itertools.product(p_values, d_values, q_values):
        try:
            model = (
                ARIMA(history, order=(p, d, q), seasonal_order=(0, 1, 1, 7))
                if use_seasonal
                else ARIMA(history, order=(p, d, q))
            )
            model_fit = model.fit()
            if model_fit.aic < best_aic:
                best_aic = model_fit.aic
                best_model = model_fit
        except Exception:
            continue

    if best_model is None:
        try:
            if use_seasonal:
                best_model = ARIMA(history, order=(1, 1, 1), seasonal_order=(0, 1, 1, 7)).fit()
            else:
                best_model = ARIMA(history, order=(1, 1, 0)).fit()
        except Exception:
            try:
                best_model = ARIMA(history, order=(1, 1, 1)).fit()
            except Exception:
                fallback_log = np.full(periods, float(history.iloc[-7:].mean()))
                return inverse_transform(fallback_log), None

    forecast_log = best_model.forecast(steps=periods)
    return inverse_transform(forecast_log.values), best_model


def create_features(df: pd.DataFrame, include_seasonal: bool = True) -> pd.DataFrame:
    df = df.copy()
    df["day_of_week"] = df["ds"].dt.dayofweek
    df["day_of_month"] = df["ds"].dt.day
    df["is_weekend"] = df["day_of_week"].apply(lambda x: 1 if x >= 5 else 0)
    df["dow_sin"] = np.sin(2 * np.pi * df["day_of_week"] / 7.0)
    df["dow_cos"] = np.cos(2 * np.pi * df["day_of_week"] / 7.0)

    if include_seasonal:
        df["month"] = df["ds"].dt.month
        df["month_sin"] = np.sin(2 * np.pi * df["month"] / 12.0)
        df["month_cos"] = np.cos(2 * np.pi * df["month"] / 12.0)
        df["day_of_year"] = df["ds"].dt.dayofyear
        df["week_of_year"] = df["ds"].dt.isocalendar().week.astype(int)
        df["quarter"] = df["ds"].dt.quarter
    return df


def train_predict_linear_regression(df: pd.DataFrame, periods: int):
    include_seasonal = len(df) >= 365
    df_features = create_features(df, include_seasonal=include_seasonal)
    df_features["time_index"] = np.arange(len(df))

    features = ["time_index", "day_of_week", "is_weekend"]
    if include_seasonal:
        features.append("month")

    model = LinearRegression()
    model.fit(df_features[features], df_features["y"])

    last_date = df["ds"].iloc[-1]
    future_dates = pd.date_range(start=last_date + pd.Timedelta(days=1), periods=periods)
    future_df = create_features(pd.DataFrame({"ds": future_dates}), include_seasonal=include_seasonal)
    future_df["time_index"] = np.arange(len(df), len(df) + periods)

    preds_log = model.predict(future_df[features])
    return inverse_transform(preds_log), future_dates


def train_predict_xgboost(df: pd.DataFrame, periods: int):
    include_seasonal = len(df) >= 365
    df_features = create_features(df, include_seasonal=include_seasonal)

    for lag in [1, 7, 14, 30]:
        df_features[f"lag_{lag}"] = df_features["y"].shift(lag)

    df_features["rolling_mean_7"] = df_features["y"].shift(1).rolling(window=7).mean()
    df_features["rolling_std_7"] = df_features["y"].shift(1).rolling(window=7).std()
    df_features["rolling_mean_30"] = df_features["y"].shift(1).rolling(window=30).mean()
    df_features["ema_7"] = df_features["y"].shift(1).ewm(span=7, adjust=False).mean()

    df_features = df_features.dropna()
    if len(df) < 60 or len(df_features) < 20:
        return train_predict_linear_regression(df, periods)

    features = [
        "day_of_week",
        "day_of_month",
        "is_weekend",
        "dow_sin",
        "dow_cos",
        "lag_1",
        "lag_7",
        "lag_14",
        "lag_30",
        "rolling_mean_7",
        "rolling_std_7",
        "rolling_mean_30",
        "ema_7",
    ]
    if "is_promo_active" in df.columns:
        features.append("is_promo_active")
    if include_seasonal:
        features.extend(["month", "month_sin", "month_cos", "day_of_year", "week_of_year", "quarter"])

    X = df_features[features]
    y = df_features["y"]

    if len(X) >= 30:
        model = xgb.XGBRegressor(
            objective="reg:squarederror",
            n_estimators=1000,
            learning_rate=0.01,
            max_depth=6,
            early_stopping_rounds=50,
        )
        split_idx = int(len(X) * 0.85)
        model.fit(
            X.iloc[:split_idx],
            y.iloc[:split_idx],
            eval_set=[(X.iloc[split_idx:], y.iloc[split_idx:])],
            verbose=False,
        )
    else:
        model = xgb.XGBRegressor(
            objective="reg:squarederror",
            n_estimators=150,
            learning_rate=0.03,
            max_depth=4,
        )
        model.fit(X, y, verbose=False)

    last_date = df["ds"].iloc[-1]
    future_dates = pd.date_range(start=last_date + pd.Timedelta(days=1), periods=periods)
    # Seed recursive history from raw preprocessed df (at least 60 rows) so 30-day lags never evaluate to NaN
    full_df = df.tail(60)[["ds", "y"] + (["is_promo_active"] if "is_promo_active" in df.columns else [])].copy().reset_index(drop=True)
    future_preds = []

    for date in future_dates:
        new_row = create_features(pd.DataFrame({"ds": [date]}), include_seasonal=include_seasonal)
        current_idx = len(full_df)
        full_df = pd.concat([full_df, new_row], ignore_index=True)

        for lag in [1, 7, 14, 30]:
            full_df.loc[current_idx, f"lag_{lag}"] = full_df["y"].shift(lag).iloc[current_idx]

        full_df.loc[current_idx, "rolling_mean_7"] = (
            full_df["y"].shift(1).rolling(window=7).mean().iloc[current_idx]
        )
        full_df.loc[current_idx, "rolling_std_7"] = (
            full_df["y"].shift(1).rolling(window=7).std().iloc[current_idx]
        )
        full_df.loc[current_idx, "rolling_mean_30"] = (
            full_df["y"].shift(1).rolling(window=30).mean().iloc[current_idx]
        )
        full_df.loc[current_idx, "ema_7"] = (
            full_df["y"].shift(1).ewm(span=7, adjust=False).mean().iloc[current_idx]
        )

        if "is_promo_active" in full_df.columns:
            # Baseline horizon assumes unscheduled future promotions are inactive unless provided
            full_df.loc[current_idx, "is_promo_active"] = 0

        pred_log = model.predict(full_df.loc[[current_idx]][features])[0]
        future_preds.append(pred_log)
        full_df.loc[current_idx, "y"] = pred_log

    return inverse_transform(np.array(future_preds)), future_dates


def train_predict_moving_average(df: pd.DataFrame, periods: int):
    last_7_avg = df["y"].iloc[-7:].mean()
    preds_log = np.full(periods, last_7_avg)
    last_date = df["ds"].iloc[-1]
    future_dates = pd.date_range(start=last_date + pd.Timedelta(days=1), periods=periods)
    return inverse_transform(preds_log), future_dates


def train_predict_naive(df: pd.DataFrame, periods: int):
    last_val = df["y"].iloc[-1]
    preds_log = np.full(periods, last_val)
    last_date = df["ds"].iloc[-1]
    future_dates = pd.date_range(start=last_date + pd.Timedelta(days=1), periods=periods)
    return inverse_transform(preds_log), future_dates


def run_model(model_name: str, df: pd.DataFrame, periods: int):
    name = model_name.lower().strip()
    last_date = df["ds"].iloc[-1]
    default_dates = pd.date_range(start=last_date + pd.Timedelta(days=1), periods=periods)

    if name == "prophet":
        preds, dates = train_predict_prophet(df, periods)
        return np.asarray(preds, dtype=float), pd.to_datetime(dates)
    if name == "arima":
        preds, _ = train_predict_arima(df["y"].reset_index(drop=True), periods)
        return np.asarray(preds, dtype=float), default_dates
    if name == "xgboost":
        if len(df) < 60:
            preds, dates = train_predict_linear_regression(df, periods)
            return np.asarray(preds, dtype=float), pd.to_datetime(dates)
        preds, dates = train_predict_xgboost(df, periods)
        return np.asarray(preds, dtype=float), pd.to_datetime(dates)
    if name == "linear_regression":
        preds, dates = train_predict_linear_regression(df, periods)
        return np.asarray(preds, dtype=float), pd.to_datetime(dates)
    if name == "moving_average":
        preds, dates = train_predict_moving_average(df, periods)
        return np.asarray(preds, dtype=float), pd.to_datetime(dates)
    if name == "naive":
        preds, dates = train_predict_naive(df, periods)
        return np.asarray(preds, dtype=float), pd.to_datetime(dates)
    if name == "ensemble":
        candidate_preds = []
        for sub_model in ["prophet", "xgboost", "linear_regression"]:
            try:
                p, _ = run_model(sub_model, df, periods)
                if len(p) == periods and not np.isnan(p).any():
                    candidate_preds.append(p)
            except Exception:
                continue
        if not candidate_preds:
            preds, dates = train_predict_moving_average(df, periods)
            return np.asarray(preds, dtype=float), pd.to_datetime(dates)
        return np.mean(candidate_preds, axis=0), default_dates

    raise HTTPException(status_code=400, detail=f"Unsupported model: {model_name}")
