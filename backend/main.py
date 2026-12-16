
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Optional
import logging
import pandas as pd
import numpy as np

# Silence optional plotly import warning from prophet.plot (API returns JSON only)
logging.getLogger("prophet.plot").disabled = True

from prophet import Prophet
from statsmodels.tsa.arima.model import ARIMA
import xgboost as xgb
from sklearn.metrics import mean_absolute_error, mean_squared_error
from sklearn.linear_model import LinearRegression
import math
import itertools
import warnings
import gc

# Suppress warnings for cleaner logs
warnings.filterwarnings("ignore")

from fastapi.middleware.cors import CORSMiddleware

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

class SalesData(BaseModel):
    ds: str  # Date YYYY-MM-DD
    y: float # Sales value
    promotion_id: Optional[str] = None
    stock_level: Optional[float] = None

class ForecastRequest(BaseModel):
    data: List[SalesData]
    periods: int = 30
    model: str = "prophet" # prophet, xgboost, arima, ensemble, linear_regression, moving_average, naive

class ComparisonRequest(BaseModel):
    data: List[SalesData]
    periods: int = 30
    models: List[str] = ["prophet", "arima", "xgboost", "ensemble", "linear_regression", "moving_average"]

@app.get("/")
def read_root():
    return {"status": "ok", "message": "Forecasting API is running"}


@app.get("/health")
def health_check():
    return {"status": "healthy"}

def calculate_metrics(actuals, preds):
    mae = mean_absolute_error(actuals, preds)
    mse = mean_squared_error(actuals, preds)
    rmse = math.sqrt(mse)
    
    # WMAPE
    sum_actuals = np.sum(actuals)
    if sum_actuals == 0:
        wmape = 0
    else:
        wmape = np.sum(np.abs(actuals - preds)) / sum_actuals
        
    return {"mae": mae, "rmse": rmse, "mape": wmape}

def preprocess_data(df):
    df = df.copy()

    # 0. Handle Stock Level (Censored Demand) & Promo Flag before daily aggregation
    if 'stock_level' in df.columns:
        df['is_stockout'] = np.where((df['stock_level'] == 0) & (df['y'] == 0), 1, 0)
    else:
        df['is_stockout'] = 0

    if 'promotion_id' in df.columns:
        df['is_promo_active'] = np.where(df['promotion_id'].notnull() & (df['promotion_id'] != ""), 1, 0)
    else:
        df['is_promo_active'] = 0

    # 1. Aggregate multi-SKU rows into daily totals and reindex continuous daily dates
    df['ds'] = pd.to_datetime(df['ds']).dt.normalize()
    daily = (
        df.groupby('ds', as_index=False)
        .agg({'y': 'sum', 'is_promo_active': 'max', 'is_stockout': 'max'})
        .sort_values('ds')
    )
    full_idx = pd.date_range(start=daily['ds'].min(), end=daily['ds'].max(), freq='D')
    daily = daily.set_index('ds').reindex(full_idx).fillna({'y': 0.0, 'is_promo_active': 0, 'is_stockout': 0})
    daily.index.name = 'ds'
    daily = daily.reset_index()

    # 2. Cap Outliers (95th percentile) when series has variance
    cap = daily['y'].quantile(0.95)
    if cap > 0:
        daily['y'] = np.where(daily['y'] > cap, cap, daily['y'])

    # 3. Log Transformation
    daily['y_orig'] = daily['y']
    daily['y'] = np.log1p(daily['y'])

    return daily

def inverse_transform(values):
    return np.expm1(values)

def train_predict_prophet(df, periods):
    # Minimal Memory Configuration
    # 1. uncertainty_samples=0 (Disables uncertainty interval calculation, huge RAM saver)
    # 2. n_changepoints=5 (Reduces model complexity)
    model = Prophet(
        uncertainty_samples=0,
        n_changepoints=5,
        yearly_seasonality='auto',
        weekly_seasonality='auto',
        daily_seasonality='auto'
    )
    
    # Add holidays if strictly necessary, but skipping for memory
    # model.add_country_holidays(country_name='US') 
    
    model.fit(df)
    
    future = model.make_future_dataframe(periods=periods)
    
    # Predict
    forecast = model.predict(future)
    
    # Extract results immediately and delete heavy objects
    result_df = forecast[['ds', 'yhat']].tail(periods)
    preds_log = result_df['yhat'].values
    
    # Aggressive Cleanup
    del model
    del forecast
    del future
    gc.collect()
    
    return inverse_transform(preds_log), result_df['ds'].values

def train_predict_arima(history, periods):
    # Expanded Grid Search for ARIMA
    p_values = [0, 1, 2, 4]
    d_values = [0, 1, 2]
    q_values = [0, 1, 2]
    best_aic = float("inf")
    best_model = None

    for p, d, q in itertools.product(p_values, d_values, q_values):
        try:
            # Force weekly seasonality as requested
            model = ARIMA(history, order=(p, d, q), seasonal_order=(0, 1, 1, 7))
            model_fit = model.fit()
            if model_fit.aic < best_aic:
                best_aic = model_fit.aic
                best_model = model_fit
        except:
            continue
    
    if best_model is None:
        try:
            best_model = ARIMA(history, order=(1, 1, 1), seasonal_order=(0, 1, 1, 7)).fit()
        except:
            best_model = ARIMA(history, order=(1, 1, 1)).fit()

    forecast_log = best_model.forecast(steps=periods)
    return inverse_transform(forecast_log.values), best_model

def create_features(df, include_seasonal=True):
    df = df.copy()
    df['day_of_week'] = df['ds'].dt.dayofweek
    df['day_of_month'] = df['ds'].dt.day
    df['is_weekend'] = df['day_of_week'].apply(lambda x: 1 if x >= 5 else 0)
    df['dow_sin'] = np.sin(2 * np.pi * df['day_of_week'] / 7.0)
    df['dow_cos'] = np.cos(2 * np.pi * df['day_of_week'] / 7.0)

    if include_seasonal:
        df['month'] = df['ds'].dt.month
        df['month_sin'] = np.sin(2 * np.pi * df['month'] / 12.0)
        df['month_cos'] = np.cos(2 * np.pi * df['month'] / 12.0)
        df['day_of_year'] = df['ds'].dt.dayofyear
        df['week_of_year'] = df['ds'].dt.isocalendar().week.astype(int)
        df['quarter'] = df['ds'].dt.quarter
    return df

def train_predict_xgboost(df, periods):
    # Check data length for adaptive features
    include_seasonal = len(df) >= 365
    df_features = create_features(df, include_seasonal=include_seasonal)

    # Lags (including Lag 1)
    for lag in [1, 7, 14, 30]:
        df_features[f'lag_{lag}'] = df_features['y'].shift(lag)

    # Rolling & EMA Features
    df_features['rolling_mean_7'] = df_features['y'].shift(1).rolling(window=7).mean()
    df_features['rolling_std_7'] = df_features['y'].shift(1).rolling(window=7).std()
    df_features['rolling_mean_30'] = df_features['y'].shift(1).rolling(window=30).mean()
    df_features['ema_7'] = df_features['y'].shift(1).ewm(span=7, adjust=False).mean()

    df_features = df_features.dropna()
    if len(df_features) < 10:
        return train_predict_linear_regression(df, periods)

    features = [
        'day_of_week', 'day_of_month', 'is_weekend', 'dow_sin', 'dow_cos',
        'lag_1', 'lag_7', 'lag_14', 'lag_30',
        'rolling_mean_7', 'rolling_std_7', 'rolling_mean_30', 'ema_7',
    ]

    if 'is_promo_active' in df.columns:
        features.append('is_promo_active')

    if include_seasonal:
        features.extend(['month', 'month_sin', 'month_cos', 'day_of_year', 'week_of_year', 'quarter'])
    
    X = df_features[features]
    y = df_features['y']
    
    model = xgb.XGBRegressor(
        objective='reg:squarederror',
        n_estimators=1000,
        learning_rate=0.01,
        max_depth=6,
        early_stopping_rounds=50
    )
    
    split_idx = int(len(X) * 0.85)
    X_train, X_val = X.iloc[:split_idx], X.iloc[split_idx:]
    y_train, y_val = y.iloc[:split_idx], y.iloc[split_idx:]
    
    model.fit(X_train, y_train, eval_set=[(X_val, y_val)], verbose=False)
    
    # Recursive Forecasting
    last_date = df['ds'].iloc[-1]
    future_dates = pd.date_range(start=last_date + pd.Timedelta(days=1), periods=periods)
    
    full_df = df_features.copy()
    future_preds = []
    
    for date in future_dates:
        new_row = pd.DataFrame({'ds': [date]})
        new_row = create_features(new_row, include_seasonal=include_seasonal)
        
        current_idx = len(full_df)
        full_df = pd.concat([full_df, new_row], ignore_index=True)
        
        for lag in [1, 7, 14, 30]:
            full_df.loc[current_idx, f'lag_{lag}'] = full_df['y'].shift(lag).iloc[current_idx]
            
        full_df.loc[current_idx, 'rolling_mean_7'] = full_df['y'].shift(1).rolling(window=7).mean().iloc[current_idx]
        full_df.loc[current_idx, 'rolling_std_7'] = full_df['y'].shift(1).rolling(window=7).std().iloc[current_idx]
        full_df.loc[current_idx, 'rolling_mean_30'] = full_df['y'].shift(1).rolling(window=30).mean().iloc[current_idx]
        full_df.loc[current_idx, 'ema_7'] = full_df['y'].shift(1).ewm(span=7, adjust=False).mean().iloc[current_idx]
        
        # Carry forward promo status if possible (or assume 0 for future)
        if 'is_promo_active' in full_df.columns:
             full_df.loc[current_idx, 'is_promo_active'] = 0 # Assume no promo in future for now unless provided
        
        pred_log = model.predict(full_df.loc[[current_idx]][features])[0]
        future_preds.append(pred_log)
        full_df.loc[current_idx, 'y'] = pred_log

    return inverse_transform(np.array(future_preds)), future_dates

def train_predict_linear_regression(df, periods):
    # Regression Analysis using same features as XGBoost (simplified)
    include_seasonal = len(df) >= 365
    df_features = create_features(df, include_seasonal=include_seasonal)
    
    df_features['time_index'] = np.arange(len(df))
    
    features = ['time_index', 'day_of_week', 'is_weekend']
    if include_seasonal:
        features.append('month')
    
    X = df_features[features]
    y = df_features['y']
    
    model = LinearRegression()
    model.fit(X, y)
    
    last_date = df['ds'].iloc[-1]
    future_dates = pd.date_range(start=last_date + pd.Timedelta(days=1), periods=periods)
    
    future_df = pd.DataFrame({'ds': future_dates})
    future_df = create_features(future_df, include_seasonal=include_seasonal)
    future_df['time_index'] = np.arange(len(df), len(df) + periods)
    
    preds_log = model.predict(future_df[features])
    return inverse_transform(preds_log), future_dates

def train_predict_moving_average(df, periods):
    # Simple Moving Average (Last 7 days)
    # On log scale
    last_7_avg = df['y'].iloc[-7:].mean()
    preds_log = np.full(periods, last_7_avg)
    
    last_date = df['ds'].iloc[-1]
    future_dates = pd.date_range(start=last_date + pd.Timedelta(days=1), periods=periods)
    
    return inverse_transform(preds_log), future_dates

def train_predict_naive(df, periods):
    # Historical / Naive (Last value)
    last_val = df['y'].iloc[-1]
    preds_log = np.full(periods, last_val)
    
    last_date = df['ds'].iloc[-1]
    future_dates = pd.date_range(start=last_date + pd.Timedelta(days=1), periods=periods)
    
    return inverse_transform(preds_log), future_dates

def prepare_dataframe(data: List[SalesData]) -> pd.DataFrame:
    if not data or len(data) < 2:
        raise HTTPException(status_code=400, detail="At least 2 data points are required for forecasting.")

    rows = [item.model_dump() for item in data]
    df = pd.DataFrame(rows)
    df['ds'] = pd.to_datetime(df['ds'])
    df['y'] = pd.to_numeric(df['y'], errors='coerce').fillna(0.0).clip(lower=0.0)
    df = df.sort_values('ds').reset_index(drop=True)
    return preprocess_data(df)


def run_model(model_name: str, df: pd.DataFrame, periods: int):
    name = model_name.lower().strip()
    last_date = df['ds'].iloc[-1]
    default_dates = pd.date_range(start=last_date + pd.Timedelta(days=1), periods=periods)

    if name == "prophet":
        preds, dates = train_predict_prophet(df, periods)
        return np.asarray(preds, dtype=float), pd.to_datetime(dates)
    if name == "arima":
        preds, _ = train_predict_arima(df['y'].reset_index(drop=True), periods)
        return np.asarray(preds, dtype=float), default_dates
    if name == "xgboost":
        if len(df) < 40:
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
    actuals = [round(float(v), 2) for v in test_df['y_orig'].values]
    dates = [pd.Timestamp(d).strftime("%Y-%m-%d") for d in test_df['ds'].values]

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
