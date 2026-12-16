from typing import List, Optional
from pydantic import BaseModel


class SalesData(BaseModel):
    ds: str
    y: float
    promotion_id: Optional[str] = None
    stock_level: Optional[float] = None


class ForecastRequest(BaseModel):
    data: List[SalesData]
    periods: int = 30
    model: str = "prophet"


class ComparisonRequest(BaseModel):
    data: List[SalesData]
    periods: int = 30
    models: List[str] = [
        "prophet",
        "arima",
        "xgboost",
        "ensemble",
        "linear_regression",
        "moving_average",
    ]
