# CommerceCast

**CommerceCast** is an end-to-end e-commerce analytics, inventory intelligence, and demand forecasting platform. By combining statistical time-series models, gradient boosting, and AI-assisted insights, it helps businesses predict demand, manage stock levels, and simulate promotion strategies.

---

## Table of Contents

1. [Key Features](#key-features)
2. [Architecture & Security](#architecture--security)
3. [Technology Stack](#technology-stack)
4. [Quick Start](#quick-start)
5. [Testing & Quality Checks](#testing--quality-checks)
6. [Deployment](#deployment)
7. [Security Policy](#security-policy)
8. [License](#license)

---

## Key Features

### 1. Executive Dashboard

Track core store metrics in real time across Total Revenue, Total Sales, New Customers, Average Sale Value, Transaction Volume, Customer Insights (CLV, Repeat Rate, Frequency), and Recent Sales—with dynamic multi-currency formatting (`USD`, `EUR`, `GBP`, `INR`, `JPY`).

![Executive Dashboard Overview](screenshots/dashboard.png)
*Figure 1: Executive command center displaying real-time financial health, period-over-period deltas, and activity.*

### 2. Multi-Model Demand Forecasting

Forecast 7 to 90+ days out using a Python FastAPI ML engine (with automatic in-browser Double Exponential Smoothing fallback):

- **Prophet:** Captures weekly/yearly seasonality and trend changepoints.
- **XGBoost:** Models non-linear lag/rolling/EMA feature interactions with short-series fallback.
- **ARIMA:** Captures linear autocorrelation and seasonal dynamics.
- **Ensemble:** Combines Prophet, XGBoost, and Linear Regression with backtest accuracy metrics (MAE, RMSE, WMAPE).

![Sales Forecasting Engine](screenshots/forecasting.png)
*Figure 2: Sales projections distinguishing organic trends from seasonal spikes.*

### 3. Inventory Intelligence

- **Smart Reorder Points:** Evaluates stock levels against 90-day daily sales velocity and reorder thresholds.
- **Stock Status Classification:** Flags Out of Stock, Low Stock, In Stock, and Overstock SKUs with days-of-supply estimates.

![Inventory Management](screenshots/inventory.png)
*Figure 3: Inventory table highlighting low-stock, out-of-stock, and overstocked items.*

### 4. Promotion Simulator

- **Elasticity Modeling:** Uses Price Elasticity of Demand to estimate unit and revenue lift.
- **ROI Calculator:** Forecasts revenue range, discount cost, and net profit impact before campaign launch.
- **Actionable Cards:** Generates Clearance, High-Confidence, and Seasonal campaign recommendations from inventory and forecast data.

![Promotion Simulator](screenshots/promotion.png)
*Figure 4: Promotion A/B simulation before campaign launch.*

### 5. Sales Comparison

- **Period-over-Period Analysis:** Compare any two date ranges side-by-side.
- **Competitor Benchmarking:** Upload external CSV benchmarks to compare against store performance.
- **Segment Breakdown:** Tracks deltas across Products, Regions, and Categories.

![Sales Comparison Dashboard](screenshots/comparison.png)
*Figure 5: Side-by-side performance comparison by product, region, and category.*

### 6. Data Integration & Executive Reports

- **CSV Ingestion:** RFC-4180 CSV parser with 30+ column alias mappings, currency normalization, and validation toasts.
- **Cloud & Local Persistence:** Firebase Firestore persistence for user profiles, dataset metadata, and waitlist signups with fast `localStorage` caching.
- **Google Sheets Sync:** OAuth2 integration with session-expiry detection.
- **PDF & CSV Reports:** A4 report builder with live preview, `html-to-image` + `jsPDF` export, and raw CSV download.

![Data Source Configuration](screenshots/datasources.png)
*Figure 6: Google Sheets and CSV data source configuration.*

---

## Architecture & Security

- **Frontend:** Next.js 16 App Router (`not-found.tsx`, `error.tsx`, `global-error.tsx`, `dashboard/error.tsx`, `dashboard/loading.tsx`), hardened HTTP security headers (`X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, `HSTS`), and HTML-escaped markdown rendering.
- **Backend API:** FastAPI with strict Pydantic `Field` bounds, configurable CORS (`ALLOWED_ORIGINS`), optional `X-API-Key` authentication (`BACKEND_API_KEY`), sanitized error responses, and a 5-minute TTL LRU response cache (`X-Cache: HIT | MISS`).
- **Database & Auth:** Firebase Authentication (with `browserLocalPersistence` / `browserSessionPersistence` support) and Cloud Firestore protected by strict owner-scoped Security Rules (`firestore.rules`).

---

## Technology Stack

- **Frontend:** Next.js 16 (App Router, Turbopack), React 19, TypeScript
- **UI & Styling:** Shadcn UI, Tailwind CSS v4, Recharts v3, Framer Motion
- **Backend API:** Python FastAPI, Pydantic v2, Pandas (`>=2.2,<3.0`), NumPy
- **Machine Learning:** Prophet, XGBoost, Statsmodels, scikit-learn
- **AI Orchestration:** Google Genkit, Gemini 2.5 Flash (with DES fallback)
- **Authentication & Database:** Firebase Authentication, Cloud Firestore (`firestore.rules`)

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

Create `.env.local` with your Firebase Web App keys (`NEXT_PUBLIC_FIREBASE_*`) and optional backend settings:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=...
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=...
NEXT_PUBLIC_FIREBASE_PROJECT_ID=...
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=...
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=...
NEXT_PUBLIC_FIREBASE_APP_ID=...
API_URL=http://127.0.0.1:8000
BACKEND_API_KEY=your-shared-secret
```

Create `.env` with `GEMINI_API_KEY=...` for AI ensemble recommendations.

### 3. Run Locally

```powershell
# Terminal 1: Frontend (http://localhost:9002)
npm run dev

# Terminal 2: Backend (http://127.0.0.1:8000)
backend\venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload
```

---

## Testing & Quality Checks

```powershell
# Frontend checks
npm run typecheck
npm run lint
npm run build

# Backend pytest suite
.\backend\venv\Scripts\python.exe -m pytest backend/tests/test_api.py -v -p no:cacheprovider
```

---

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for Render (FastAPI) and Vercel (Next.js) production setup, environment variables, and Firestore rules deployment.

---

## Security Policy

Please review [SECURITY.md](SECURITY.md) for instructions on reporting vulnerabilities and our security practices.

---

## License

This project is licensed under the MIT License — see [LICENSE](LICENSE) for details.
