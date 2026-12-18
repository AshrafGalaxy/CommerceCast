'use server';

type ForecastData = {
    ds: string;
    yhat: number;
    yhat_lower: number;
    yhat_upper: number;
};

function getBackendHeaders(): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (process.env.BACKEND_API_KEY) {
        headers['X-API-Key'] = process.env.BACKEND_API_KEY;
    }
    return headers;
}

function getApiUrl(): string {
    return process.env.API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:8000';
}

type SalesInputRow = {
    date: string;
    sales?: number | string;
    promotion_id?: string | number | null;
    stock_level?: number | string;
};

export async function getPythonForecast(model: string, salesData: SalesInputRow[], periods: number): Promise<ForecastData[]> {
    const apiUrl = getApiUrl();
    try {
        const response = await fetch(`${apiUrl}/forecast`, {
            method: 'POST',
            headers: getBackendHeaders(),
            body: JSON.stringify({
                data: salesData.map(d => ({
                    ds: d.date,
                    y: typeof d.sales === 'number' ? d.sales : parseFloat(String(d.sales ?? '')) || 0,
                    promotion_id: d.promotion_id ? String(d.promotion_id) : null,
                    stock_level: typeof d.stock_level === 'number' ? d.stock_level : (parseFloat(String(d.stock_level ?? '')) || 0)
                })),
                periods,
                model,
            }),
            cache: 'no-store'
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Python API Error: ${response.status} ${errorText}`);
        }

        return response.json();
    } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : String(error);
        console.error("Forecast error:", error);
        throw new Error(`Failed to fetch forecast: ${msg}`);
    }
}

export type ComparisonResult = {
    dates: string[];
    actuals: number[];
    models: {
        [key: string]: {
            metrics: {
                mae: number;
                rmse: number;
                mape: number;
            };
            forecast: number[];
            error?: string;
        };
    };
};

export async function compareModels(models: string[], salesData: SalesInputRow[], periods: number): Promise<ComparisonResult> {
    const apiUrl = getApiUrl();
    try {
        const response = await fetch(`${apiUrl}/compare`, {
            method: 'POST',
            headers: getBackendHeaders(),
            body: JSON.stringify({
                data: salesData.map(d => ({
                    ds: d.date,
                    y: typeof d.sales === 'number' ? d.sales : parseFloat(String(d.sales ?? '')) || 0
                })),
                periods,
                models,
            }),
            cache: 'no-store'
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Python API Error: ${response.status} ${errorText}`);
        }

        return response.json();
    } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : String(error);
        console.error("Comparison error:", error);
        throw new Error(`Failed to compare models: ${msg}`);
    }
}
