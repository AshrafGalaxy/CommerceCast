# CommerceCast

**CommerceCast** is an end-to-end e-commerce analytics and demand forecasting platform. By combining statistical time-series models, gradient boosting, and AI-assisted insights, it helps businesses predict demand, manage inventory, and simulate promotion strategies.

---

## Table of Contents

1. [Key Features](#key-features)
2. [Technology Stack](#technology-stack)
3. [Quick Start](#quick-start)
4. [Security Policy](#security-policy)
5. [License](#license)

---

## Key Features

### 1. Executive Dashboard

Track core store metrics in real time across Revenue, Net Profit, Customer Lifetime Value (CLV), Churn Rate, and Inventory Velocity.

![Executive Dashboard Overview](screenshots/dashboard.png)
*Figure 1: Executive command center displaying real-time financial health and activity.*

### 2. AI Demand Forecasting

Forecast 30 to 90 days out using a multi-model engine:

- **Prophet:** Captures weekly/yearly seasonality and holiday effects.
- **XGBoost:** Models non-linear trends and lag/rolling feature interactions.
- **ARIMA:** Captures linear autocorrelation and short-term dynamics.
- **Ensemble:** Combines model outputs with historical accuracy metrics (MAE, RMSE, WMAPE).

![Sales Forecasting Engine](screenshots/forecasting.png)
*Figure 2: Sales projections distinguishing organic trends from seasonal spikes.*

### 3. Inventory Intelligence

- **ABC Analysis:** Segments SKUs into A, B, and C tiers using revenue contribution.
- **Smart Reorder Points:** Calculates thresholds from lead time demand and safety stock.
- **Stock Status:** Classifies inventory into Overstock, Healthy, and Low Stock with action cues.

![Inventory Management](screenshots/inventory.png)
*Figure 3: Inventory table highlighting low-stock and overstocked items.*

### 4. Promotion Simulator

- **Elasticity Modeling:** Uses Price Elasticity of Demand to estimate volume lift.
- **ROI Calculator:** Forecasts revenue impact, margin changes, and net ROI before launch.
- **Scenario Planning:** Compares discount tiers side-by-side.

![Promotion Simulator](screenshots/promotion.png)
*Figure 4: Promotion A/B simulation before campaign launch.*

### 5. Sales Comparison

- **Time Travel Analysis:** Compare any two date ranges side-by-side.
- **Competitor Benchmarking:** Upload external CSV benchmarks to compare against store performance.
- **Metric Deltas:** Tracks percentage change across Revenue, Units Sold, and Average Order Value (AOV).

![Sales Comparison Dashboard](screenshots/comparison.png)
*Figure 5: Side-by-side performance comparison by product and region.*

### 6. Data Integration

- **Local-First Storage:** Fast browser-based persistence for uploaded datasets.
- **Google Sheets Sync:** OAuth2 integration for syncing spreadsheet data.
- **CSV Import:** Drag-and-drop upload for historical sales records.

![Data Source Configuration](screenshots/datasources.png)
*Figure 6: Google Sheets and CSV data source configuration.*

---

## Technology Stack

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript
- **UI & Styling:** Shadcn UI, Tailwind CSS v4, Recharts v3, Framer Motion
- **Backend API:** Python FastAPI, Pandas, NumPy
- **Machine Learning:** Prophet, XGBoost, Statsmodels, scikit-learn
- **AI Orchestration:** Google Genkit, Gemini 2.5 Flash
- **Authentication & Rules:** Firebase Authentication, Firestore Security Rules

---

## Quick Start

### 1. Install Dependencies

```powershell
# Frontend
npm install

# Backend
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 2. Configure Environment

Create `.env.local` with your Firebase Web App keys (`NEXT_PUBLIC_FIREBASE_*`) and `.env` with `GEMINI_API_KEY`.

### 3. Run Locally

```powershell
# Terminal 1: Frontend (http://localhost:9002)
npm run dev

# Terminal 2: Backend (http://127.0.0.1:8000)
backend\venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```

---

## Security Policy

Please review [SECURITY.md](SECURITY.md) for instructions on reporting vulnerabilities and our security practices.

---

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.
