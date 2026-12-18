from typing import List, Optional
from pydantic import BaseModel, Field


class SalesData(BaseModel):
    ds: str
    y: float
    promotion_id: Optional[str] = None
    stock_level: Optional[float] = None


class ForecastRequest(BaseModel):
    data: List[SalesData] = Field(..., min_length=2, max_length=50000)
    periods: int = Field(default=30, ge=1, le=365)
    model: str = "prophet"


class ComparisonRequest(BaseModel):
    data: List[SalesData] = Field(..., min_length=2, max_length=50000)
    periods: int = Field(default=30, ge=1, le=365)
    models: List[str] = Field(
        default=[
            "prophet",
            "arima",
            "xgboost",
            "ensemble",
            "linear_regression",
            "moving_average",
        ],
        min_length=1,
        max_length=10,
    )
