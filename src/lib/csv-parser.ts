export type CanonicalSalesRow = {
  date: string;
  sales: number;
  product_id: string;
  revenue?: number;
  unit_price?: number;
  unit_cost?: number;
  product_category?: string;
  product_sub_category?: string;
  region?: string;
  sub_region?: string;
  customer_id?: string;
  customer_age?: number;
  customer_gender?: string;
  payment_method?: string;
  promotion_id?: string;
  stock_level?: number;
  reorder_point?: number;
  predicted_sales?: number;
  [key: string]: string | number | undefined;
};

export type CsvParseResult = {
  rows: CanonicalSalesRow[];
  companyName: string | null;
  mappedColumns: Record<string, string>;
  missingRequired: string[];
  skippedRows: number;
  totalRows: number;
};

const COLUMN_ALIASES: Record<string, string> = {
  // date
  date: 'date',
  order_date: 'date',
  sale_date: 'date',
  transaction_date: 'date',
  created_at: 'date',
  timestamp: 'date',
  ds: 'date',
  // sales / quantity
  sales: 'sales',
  quantity: 'sales',
  qty: 'sales',
  units: 'sales',
  units_sold: 'sales',
  order_qty: 'sales',
  sold: 'sales',
  // product_id
  product_id: 'product_id',
  'product id': 'product_id',
  sku: 'product_id',
  item_id: 'product_id',
  product: 'product_id',
  product_name: 'product_id',
  // revenue
  revenue: 'revenue',
  total: 'revenue',
  amount: 'revenue',
  gross_sales: 'revenue',
  net_sales: 'revenue',
  total_price: 'revenue',
  sales_amount: 'revenue',
  // unit_price & unit_cost
  unit_price: 'unit_price',
  price: 'unit_price',
  unit_cost: 'unit_cost',
  cost: 'unit_cost',
  cogs: 'unit_cost',
  // category
  product_category: 'product_category',
  'product category': 'product_category',
  category: 'product_category',
  product_subcategory: 'product_sub_category',
  product_sub_category: 'product_sub_category',
  'sub category': 'product_sub_category',
  subcategory: 'product_sub_category',
  // geography
  region: 'region',
  state: 'region',
  country: 'region',
  sub_region: 'sub_region',
  city: 'sub_region',
  // customer & payment
  customer_id: 'customer_id',
  customer_age: 'customer_age',
  age: 'customer_age',
  customer_gender: 'customer_gender',
  gender: 'customer_gender',
  payment_method: 'payment_method',
  payment: 'payment_method',
  // promo & inventory
  promotion_id: 'promotion_id',
  promo_id: 'promotion_id',
  promo: 'promotion_id',
  discount_code: 'promotion_id',
  stock_level: 'stock_level',
  'stock level': 'stock_level',
  stock: 'stock_level',
  inventory: 'stock_level',
  on_hand: 'stock_level',
  reorder_point: 'reorder_point',
  'reorder point': 'reorder_point',
  reorder_level: 'reorder_point',
  // forecast
  predicted_sales: 'predicted_sales',
  yhat: 'predicted_sales',
};

const NUMERIC_FIELDS = new Set([
  'sales',
  'revenue',
  'unit_price',
  'unit_cost',
  'customer_age',
  'stock_level',
  'reorder_point',
  'predicted_sales',
]);

function detectDelimiter(headerLine: string): ',' | '\t' | ';' {
  const counts: Record<',' | '\t' | ';', number> = { ',': 0, '\t': 0, ';': 0 };
  let inQuotes = false;
  for (let i = 0; i < headerLine.length; i++) {
    const ch = headerLine[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && (ch === ',' || ch === '\t' || ch === ';')) {
      counts[ch]++;
    }
  }
  if (counts['\t'] > counts[','] && counts['\t'] >= counts[';']) return '\t';
  if (counts[';'] > counts[',']) return ';';
  return ',';
}

function parseCsvLine(line: string, delimiter: ',' | '\t' | ';' = ','): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function jsonRecordsToCsv(records: Record<string, unknown>[]): string {
  if (!Array.isArray(records) || records.length === 0) return '';
  const headerSet = new Set<string>();
  records.forEach((rec) => {
    if (rec && typeof rec === 'object') {
      Object.keys(rec).forEach((k) => headerSet.add(k));
    }
  });
  const headers = Array.from(headerSet);
  if (headers.length === 0) return '';
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...records.map((rec) => headers.map((h) => escapeCsvCell(rec?.[h])).join(',')),
  ];
  return lines.join('\n');
}

export function cleanNumericValue(raw: string | number | undefined): number | undefined {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : undefined;
  if (!raw) return undefined;
  const cleaned = raw.replace(/[$€£¥₹,\s]/g, '').trim();
  if (!cleaned) return undefined;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : undefined;
}

function isValidCalendarYmd(y: number, m: number, d: number): boolean {
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return false;
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const probe = new Date(Date.UTC(y, m - 1, d));
  return (
    probe.getUTCFullYear() === y &&
    probe.getUTCMonth() === m - 1 &&
    probe.getUTCDate() === d
  );
}

export function normalizeDateString(
  raw: string | undefined,
  preferDayFirst: boolean = false
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Already YYYY-MM-DD (or ISO timestamp starting with YYYY-MM-DD)
  const isoMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|T|\s)/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (!isValidCalendarYmd(y, m, d)) return null;
    return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  // DD/MM/YYYY or DD-MM-YYYY or MM/DD/YYYY
  const slashMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (slashMatch) {
    const a = Number(slashMatch[1]);
    const b = Number(slashMatch[2]);
    const y = Number(slashMatch[3]);
    const [m, d] = a > 12 ? [b, a] : b > 12 ? [a, b] : preferDayFirst ? [b, a] : [a, b];
    if (isValidCalendarYmd(y, m, d)) {
      return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
    return null;
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = parsed.getMonth() + 1;
    const d = parsed.getDate();
    if (isValidCalendarYmd(y, m, d)) {
      return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }
  return null;
}

export function parseCommerceCsv(csv: string): CsvParseResult {
  if (!csv || !csv.trim()) {
    return {
      rows: [],
      companyName: null,
      mappedColumns: {},
      missingRequired: ['date', 'sales'],
      skippedRows: 0,
      totalRows: 0,
    };
  }

  const normalizedText = csv.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rawLines = normalizedText.split('\n').filter((l) => l.trim().length > 0);
  if (rawLines.length === 0) {
    return {
      rows: [],
      companyName: null,
      mappedColumns: {},
      missingRequired: ['date', 'sales'],
      skippedRows: 0,
      totalRows: 0,
    };
  }

  let companyName: string | null = null;
  let headerIndex = 0;
  if (rawLines[0].toLowerCase().includes('company name')) {
    const firstCols = parseCsvLine(rawLines[0]);
    const rawCompany = firstCols[0] || '';
    const colonIdx = rawCompany.indexOf(':');
    companyName = (colonIdx >= 0 ? rawCompany.slice(colonIdx + 1) : firstCols[1] || '').trim() || null;
    headerIndex = 1;
  }

  if (rawLines.length <= headerIndex + 1) {
    return {
      rows: [],
      companyName,
      mappedColumns: {},
      missingRequired: ['date', 'sales'],
      skippedRows: 0,
      totalRows: 0,
    };
  }

  const delimiter = detectDelimiter(rawLines[headerIndex]);
  const rawHeaders = parseCsvLine(rawLines[headerIndex], delimiter);
  const mappedColumns: Record<string, string> = {};
  const canonicalHeaders = rawHeaders.map((raw) => {
    const key = raw.toLowerCase().replace(/['"]/g, '').trim();
    const normalizedKey = key.replace(/\s+/g, '_');
    const canonical = COLUMN_ALIASES[key] || COLUMN_ALIASES[normalizedKey] || normalizedKey;
    if (canonical !== key) {
      mappedColumns[raw] = canonical;
    }
    return canonical;
  });

  const missingRequired: string[] = [];
  if (!canonicalHeaders.includes('date')) missingRequired.push('date');
  if (!canonicalHeaders.includes('sales') && !canonicalHeaders.includes('predicted_sales')) {
    missingRequired.push('sales');
  }

  const dateColIdx = canonicalHeaders.indexOf('date');
  let sawDayFirst = false;
  let sawMonthFirst = false;
  if (dateColIdx >= 0) {
    for (let i = headerIndex + 1; i < rawLines.length; i++) {
      const vals = parseCsvLine(rawLines[i], delimiter);
      const rawDate = vals[dateColIdx]?.trim();
      if (!rawDate) continue;
      const m = rawDate.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
      if (m) {
        const a = Number(m[1]);
        const b = Number(m[2]);
        if (a > 12) sawDayFirst = true;
        if (b > 12) sawMonthFirst = true;
      }
    }
  }
  const preferDayFirst = sawDayFirst && !sawMonthFirst;

  const nonNegativeFields = new Set(['sales', 'predicted_sales', 'revenue', 'unit_price', 'unit_cost', 'stock_level', 'reorder_point']);
  const rows: CanonicalSalesRow[] = [];
  let skippedRows = 0;

  for (let i = headerIndex + 1; i < rawLines.length; i++) {
    const values = parseCsvLine(rawLines[i], delimiter);
    if (values.every((v) => !v)) continue;

    const record: Record<string, string | number | undefined> = {};
    let rawDateVal: string | undefined;
    canonicalHeaders.forEach((header, idx) => {
      const val = values[idx];
      if (val === undefined || val === '') return;
      if (header === 'date') {
        rawDateVal = val;
      } else if (NUMERIC_FIELDS.has(header)) {
        const num = cleanNumericValue(val);
        if (num !== undefined) {
          record[header] = nonNegativeFields.has(header) ? Math.max(0, num) : num;
        }
      } else {
        record[header] = val;
      }
    });

    const normalizedDate = normalizeDateString(rawDateVal, preferDayFirst);
    if (!normalizedDate) {
      skippedRows++;
      continue;
    }
    record.date = normalizedDate;

    const salesVal =
      typeof record.sales === 'number'
        ? Math.max(0, record.sales)
        : typeof record.predicted_sales === 'number'
          ? Math.max(0, record.predicted_sales)
          : 0;
    record.sales = salesVal;
    if (record.revenue === undefined && typeof record.unit_price === 'number' && salesVal > 0) {
      record.revenue = Number((record.unit_price * salesVal).toFixed(2));
    }

    rows.push({
      date: normalizedDate,
      sales: salesVal,
      product_id: String(record.product_id || 'SKU-DEFAULT'),
      ...record,
    } as CanonicalSalesRow);
  }

  return {
    rows,
    companyName,
    mappedColumns,
    missingRequired,
    skippedRows,
    totalRows: rawLines.length - headerIndex - 1,
  };
}
