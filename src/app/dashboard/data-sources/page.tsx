'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  Upload,
  Sheet,
  Trash2,
  History,
  RotateCw,
  Loader2,
  Download,
  Database,
  Search,
  X,
  Link2,
  ClipboardPaste,
  CheckCircle2,
} from 'lucide-react';
import { generateCsvTemplate, generateDemoStoreCsv } from '@/lib/sample-dataset';
import { jsonRecordsToCsv, parseCommerceCsv } from '@/lib/csv-parser';
import { fetchRemoteDataset } from '@/actions/data-sources';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import useLocalStorage from '@/hooks/use-local-storage';
import { format } from 'date-fns';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useAuth, useFirestore, useUser } from '@/firebase';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { authorize, getGoogleSheet } from '@/ai/flows/google-sheets-flow';
import { Skeleton } from '@/components/ui/skeleton';
import { DataSourcesSkeleton } from '@/components/page-skeletons';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';

type SalesDataHistoryItem = {
  fileName: string;
  uploadDate: string;
  size: number;
  recordCount: number;
  data: string;
};

type SalesDataStorage = {
  currentData: string;
  history: SalesDataHistoryItem[];
};

type GoogleAuthStorage = {
  accessToken: string | null;
};

type SyncConfig = {
  interval: number;
  lastSynced: string | null;
  sheetId: string;
  sheetName: string;
};

type SchemaFieldDoc = {
  field: string;
  group: 'Required' | 'Revenue & Cost' | 'Product & Geography' | 'Customer & Payment' | 'Inventory, Promo & Forecast';
  aliases: string[];
  description: string;
};

const SCHEMA_FIELDS: SchemaFieldDoc[] = [
  {
    field: 'date',
    group: 'Required',
    aliases: ['order_date', 'sale_date', 'transaction_date', 'created_at', 'timestamp', 'ds'],
    description: 'Transaction or order date (ISO, DD/MM/YYYY, or MM/DD/YYYY).',
  },
  {
    field: 'sales',
    group: 'Required',
    aliases: ['quantity', 'qty', 'units', 'units_sold', 'order_qty', 'sold'],
    description: 'Units sold per row or order line.',
  },
  {
    field: 'product_id',
    group: 'Required',
    aliases: ['product id', 'sku', 'item_id', 'product', 'product_name'],
    description: 'Unique product identifier or SKU.',
  },
  {
    field: 'revenue',
    group: 'Revenue & Cost',
    aliases: ['total', 'amount', 'gross_sales', 'net_sales', 'total_price', 'sales_amount'],
    description: 'Line revenue; auto-calculated from sales × unit_price if omitted.',
  },
  {
    field: 'unit_price',
    group: 'Revenue & Cost',
    aliases: ['price'],
    description: 'Selling price per unit.',
  },
  {
    field: 'unit_cost',
    group: 'Revenue & Cost',
    aliases: ['cost', 'cogs'],
    description: 'Unit cost used for gross margin, COGS, and net profit KPIs.',
  },
  {
    field: 'predicted_sales',
    group: 'Revenue & Cost',
    aliases: ['yhat'],
    description: 'Optional baseline forecast values for backtesting or comparison.',
  },
  {
    field: 'product_category',
    group: 'Product & Geography',
    aliases: ['product category', 'category'],
    description: 'Top-level category for filtering and category breakdowns.',
  },
  {
    field: 'product_sub_category',
    group: 'Product & Geography',
    aliases: ['product_subcategory', 'sub category', 'subcategory'],
    description: 'Sub-category drilldown dimension.',
  },
  {
    field: 'region',
    group: 'Product & Geography',
    aliases: ['state', 'country'],
    description: 'Primary sales region or territory.',
  },
  {
    field: 'sub_region',
    group: 'Product & Geography',
    aliases: ['city'],
    description: 'City or secondary regional breakdown.',
  },
  {
    field: 'customer_id',
    group: 'Customer & Payment',
    aliases: [],
    description: 'Customer identifier used for CLV, repeat rate, and churn.',
  },
  {
    field: 'customer_age',
    group: 'Customer & Payment',
    aliases: ['age'],
    description: 'Customer age for demographic bracket charts.',
  },
  {
    field: 'customer_gender',
    group: 'Customer & Payment',
    aliases: ['gender'],
    description: 'Customer gender for segment distribution.',
  },
  {
    field: 'payment_method',
    group: 'Customer & Payment',
    aliases: ['payment'],
    description: 'Payment type (Card, UPI, Cash, NetBanking, etc.).',
  },
  {
    field: 'stock_level',
    group: 'Inventory, Promo & Forecast',
    aliases: ['stock level', 'stock', 'inventory', 'on_hand'],
    description: 'Current units on hand for stockout & reorder alerts.',
  },
  {
    field: 'reorder_point',
    group: 'Inventory, Promo & Forecast',
    aliases: ['reorder point', 'reorder_level'],
    description: 'Minimum stock threshold before triggering restock alerts.',
  },
  {
    field: 'promotion_id',
    group: 'Inventory, Promo & Forecast',
    aliases: ['promo_id', 'promo', 'discount_code'],
    description: 'Campaign or coupon tag for promotional lift analysis.',
  },
];

const SCHEMA_GROUPS: SchemaFieldDoc['group'][] = [
  'Required',
  'Revenue & Cost',
  'Product & Geography',
  'Customer & Payment',
  'Inventory, Promo & Forecast',
];

function formatUploadDateSafe(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Unknown date';
  return format(parsed, 'MMM d, yyyy, p');
}

function normalizeJsonOrTabularToCsv(
  rawText: string,
  formatMode: 'auto' | 'csv' | 'tsv' | 'json' = 'auto'
): { csvText: string; error?: string } {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { csvText: '', error: 'The provided content is empty.' };
  }

  if (formatMode === 'csv' && (trimmed.startsWith('[') || trimmed.startsWith('{'))) {
    return {
      csvText: '',
      error: 'Selected CSV format, but input looks like JSON. Switch format to Auto or JSON Array.',
    };
  }

  if (formatMode === 'tsv' && !trimmed.includes('\t')) {
    return {
      csvText: '',
      error: 'Selected TSV format, but no tab-delimited columns were detected.',
    };
  }

  if (formatMode === 'json' || (formatMode === 'auto' && (trimmed.startsWith('[') || trimmed.startsWith('{')))) {
    try {
      const parsedJson: unknown = JSON.parse(trimmed);
      const records = Array.isArray(parsedJson)
        ? parsedJson
        : parsedJson && typeof parsedJson === 'object'
          ? (['data', 'rows', 'items', 'records', 'orders']
            .map((k) => (parsedJson as Record<string, unknown>)[k])
            .find((v) => Array.isArray(v)) as unknown[] | undefined)
          : undefined;

      if (!records || records.length === 0) {
        return {
          csvText: '',
          error: 'JSON input must be an array of objects or contain a data/rows/items array.',
        };
      }

      const objectRows = records.filter(
        (item): item is Record<string, unknown> => Boolean(item && typeof item === 'object' && !Array.isArray(item))
      );
      return { csvText: jsonRecordsToCsv(objectRows) };
    } catch {
      return { csvText: '', error: 'Invalid JSON syntax. Check brackets and quotes.' };
    }
  }

  return { csvText: rawText };
}

export default function DataSourcesPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [pastedText, setPastedText] = useState('');
  const [pasteFormat, setPasteFormat] = useState<'auto' | 'csv' | 'tsv' | 'json'>('auto');
  const [remoteCsvUrl, setRemoteCsvUrl] = useState('');
  const [remoteJsonUrl, setRemoteJsonUrl] = useState('');
  const [isFetchingRemote, setIsFetchingRemote] = useState(false);
  const [schemaQuery, setSchemaQuery] = useState('');

  const { toast } = useToast();
  const firestore = useFirestore();
  const { user } = useUser();
  const [salesDataStorage, setSalesDataStorage, isSalesHydrated] = useLocalStorage<SalesDataStorage>('sales-data', {
    currentData: '',
    history: [],
  });
  const [googleAuthStorage, setGoogleAuthStorage] = useLocalStorage<GoogleAuthStorage>('google-auth-token', {
    accessToken: null,
  });
  const [syncConfig, setSyncConfig] = useLocalStorage<SyncConfig>('google-sheet-sync-config', {
    interval: 0,
    lastSynced: null,
    sheetId: '',
    sheetName: 'Sheet1',
  });

  const auth = useAuth();
  const [isConnecting, setIsConnecting] = useState(false);
  const sheetId = syncConfig.sheetId;
  const sheetName = syncConfig.sheetName;
  const [isSyncing, setIsSyncing] = useState(false);

  const isMounted = useSyncExternalStore(
    () => () => { },
    () => true,
    () => false
  );

  const isSheetConnected = !!googleAuthStorage.accessToken;

  const activeDatasetStats = useMemo(() => {
    const csv = salesDataStorage?.currentData;
    if (!csv || !csv.trim()) return null;
    const parsed = parseCommerceCsv(csv);
    if (parsed.rows.length === 0) return null;
    const skus = new Set(parsed.rows.map((r) => r.product_id).filter(Boolean));
    const dates = parsed.rows.map((r) => r.date).filter(Boolean).sort();
    return {
      records: parsed.rows.length,
      skus: skus.size,
      skippedRows: parsed.skippedRows,
      mappedColumns: Object.entries(parsed.mappedColumns),
      previewRows: parsed.rows.slice(0, 5),
      dateSpan: dates.length > 0 ? `${dates[0]} → ${dates[dates.length - 1]}` : 'N/A',
    };
  }, [salesDataStorage?.currentData]);

  const filteredSchemaFields = useMemo(() => {
    const q = schemaQuery.trim().toLowerCase();
    if (!q) return SCHEMA_FIELDS;
    return SCHEMA_FIELDS.filter(
      (item) =>
        item.field.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        item.aliases.some((a) => a.toLowerCase().includes(q))
    );
  }, [schemaQuery]);

  const commitImportedCsv = useCallback(
    (rawCsvText: string, sourceLabel: string, sizeBytes?: number, silent = false): boolean => {
      const parsed = parseCommerceCsv(rawCsvText);

      if (parsed.totalRows === 0) {
        if (!silent) {
          toast({
            variant: 'destructive',
            title: 'Empty Dataset',
            description: 'The provided source contains no data rows.',
          });
        }
        return false;
      }

      if (parsed.missingRequired.length > 0) {
        if (!silent) {
          toast({
            variant: 'destructive',
            title: 'Missing Required Columns',
            description: `Could not find: ${parsed.missingRequired.join(', ')}. Supported aliases include order_date, qty/units_sold, and sku.`,
          });
        }
        return false;
      }

      if (parsed.rows.length === 0) {
        if (!silent) {
          toast({
            variant: 'destructive',
            title: 'No Valid Rows Found',
            description: 'Every row had an invalid or missing date. Use YYYY-MM-DD, DD/MM/YYYY, or MM/DD/YYYY.',
          });
        }
        return false;
      }

      const byteSize = sizeBytes ?? rawCsvText.length;
      const newHistoryItem: SalesDataHistoryItem = {
        fileName: sourceLabel,
        uploadDate: new Date().toISOString(),
        size: byteSize,
        recordCount: parsed.rows.length,
        data: rawCsvText,
      };

      const deduped = (salesDataStorage?.history || []).filter(
        (h) => !(h.fileName === newHistoryItem.fileName && h.data === newHistoryItem.data)
      );
      const candidateHistories: SalesDataHistoryItem[][] = [
        [newHistoryItem, ...deduped].slice(0, 10),
        [newHistoryItem, ...deduped].slice(0, 3),
        [newHistoryItem],
        [],
      ];

      let persisted = false;
      let chosenHistory: SalesDataHistoryItem[] = candidateHistories[0];
      let evictedHistory = false;

      for (let i = 0; i < candidateHistories.length; i++) {
        const cand = candidateHistories[i];
        try {
          window.localStorage.setItem(
            'sales-data',
            JSON.stringify({ currentData: rawCsvText, history: cand })
          );
          chosenHistory = cand;
          persisted = true;
          evictedHistory = i > 0;
          break;
        } catch {
          // Try trimming older raw CSV snapshots from history to fit browser quota
        }
      }

      if (!persisted) {
        if (!silent) {
          toast({
            variant: 'destructive',
            title: 'Storage Quota Exceeded',
            description: 'This dataset is too large for browser local storage. Try filtering or reducing the file size.',
          });
        }
        return false;
      }

      setSalesDataStorage({
        currentData: rawCsvText,
        history: chosenHistory,
      });
      window.dispatchEvent(new Event('commercecast:data-updated'));

      if (evictedHistory && !silent) {
        toast({
          title: 'Older History Trimmed',
          description: 'Trimmed older upload snapshots to fit this dataset within browser storage.',
        });
      }

      if (firestore && user && (typeof navigator === 'undefined' || navigator.onLine)) {
        addDoc(collection(firestore, 'users', user.uid, 'datasets'), {
          userId: user.uid,
          fileName: sourceLabel,
          size: byteSize,
          recordCount: parsed.rows.length,
          skippedRows: parsed.skippedRows,
          uploadedAt: serverTimestamp(),
        }).catch(() => {
          // Keep localStorage persistence if Firestore write is offline/unprovisioned
        });
      }

      if (!silent) {
        const aliasEntries = Object.entries(parsed.mappedColumns)
          .slice(0, 3)
          .map(([from, to]) => `${from} → ${to}`);
        const details: string[] = [`Imported ${parsed.rows.length} rows from ${sourceLabel}.`];
        if (aliasEntries.length > 0) details.push(`Mapped: ${aliasEntries.join(', ')}.`);
        if (parsed.skippedRows > 0) details.push(`Skipped ${parsed.skippedRows} invalid row(s).`);

        toast({
          title: parsed.skippedRows > 0 ? 'Imported with Warnings' : 'Dataset Imported',
          description: details.join(' '),
        });
      }
      return true;
    },
    [firestore, salesDataStorage?.history, setSalesDataStorage, toast, user]
  );

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setSelectedFile(file || null);
  };

  const handleDrop = (event: React.DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const file = event.dataTransfer.files?.[0];
    if (file) setSelectedFile(file);
  };

  const handleUpload = () => {
    if (!selectedFile) {
      toast({
        variant: 'destructive',
        title: 'No File Selected',
        description: 'Choose a CSV, TSV, or JSON file before uploading.',
      });
      return;
    }

    const lowerName = selectedFile.name.toLowerCase();
    const isSupported =
      selectedFile.type === 'text/csv' ||
      selectedFile.type === 'text/tab-separated-values' ||
      selectedFile.type === 'application/json' ||
      lowerName.endsWith('.csv') ||
      lowerName.endsWith('.tsv') ||
      lowerName.endsWith('.json');

    if (!isSupported) {
      toast({
        variant: 'destructive',
        title: 'File Type Not Supported',
        description: `Supported formats are .csv, .tsv, and .json. ${selectedFile.name} was not processed.`,
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = (e.target?.result as string) || '';
      const normalized = lowerName.endsWith('.json')
        ? normalizeJsonOrTabularToCsv(text)
        : { csvText: text };

      if (normalized.error) {
        toast({
          variant: 'destructive',
          title: 'Invalid JSON File',
          description: normalized.error,
        });
        return;
      }

      if (commitImportedCsv(normalized.csvText, selectedFile.name, selectedFile.size)) {
        setSelectedFile(null);
      }
    };
    reader.onerror = () => {
      toast({
        variant: 'destructive',
        title: 'Error Reading File',
        description: 'There was a problem reading the selected file.',
      });
    };
    reader.readAsText(selectedFile);
  };

  const handleImportPasted = () => {
    const normalized = normalizeJsonOrTabularToCsv(pastedText, pasteFormat);
    if (normalized.error) {
      toast({
        variant: 'destructive',
        title: 'Could Not Parse Pasted Data',
        description: normalized.error,
      });
      return;
    }
    if (commitImportedCsv(normalized.csvText, 'Pasted Snippet')) {
      setPastedText('');
    }
  };

  const handleFetchRemote = async (formatType: 'csv' | 'json') => {
    const targetUrl = (formatType === 'csv' ? remoteCsvUrl : remoteJsonUrl).trim();
    if (!targetUrl) {
      toast({
        variant: 'destructive',
        title: 'URL Required',
        description: `Paste an https:// ${formatType.toUpperCase()} feed URL first.`,
      });
      return;
    }

    setIsFetchingRemote(true);
    try {
      const result = await fetchRemoteDataset({ url: targetUrl, format: formatType });
      if (!result.ok) {
        toast({
          variant: 'destructive',
          title: 'Remote Sync Failed',
          description: result.error,
        });
        return;
      }

      const hostLabel = (() => {
        try {
          return new URL(targetUrl).hostname;
        } catch {
          return 'remote-feed';
        }
      })();
      const label = `${formatType.toUpperCase()}: ${hostLabel}`;
      if (commitImportedCsv(result.csvText, label)) {
        if (formatType === 'csv') setRemoteCsvUrl('');
        else setRemoteJsonUrl('');
      }
    } finally {
      setIsFetchingRemote(false);
    }
  };

  const handleClearData = () => {
    setSalesDataStorage({ currentData: '', history: [] });
    setGoogleAuthStorage({ accessToken: null });
    setSyncConfig({
      interval: 0,
      lastSynced: null,
      sheetId: '',
      sheetName: 'Sheet1',
    });
    window.dispatchEvent(new Event('commercecast:data-updated'));
    toast({
      title: 'Dataset Cleared',
      description: 'Your active dataset, upload history, and Google Sheets sync settings were cleared.',
    });
  };

  const handleReloadHistory = (itemToReload: SalesDataHistoryItem) => {
    setSalesDataStorage((prev) => ({
      ...(prev || { currentData: '', history: [] }),
      currentData: itemToReload.data,
    }));
    window.dispatchEvent(new Event('commercecast:data-updated'));
    toast({
      title: 'Data Reloaded',
      description: `${itemToReload.fileName} is now the active dataset.`,
    });
  };

  const handleDeleteHistoryItem = (indexToRemove: number) => {
    setSalesDataStorage((prev) => ({
      currentData: prev?.currentData || '',
      history: (prev?.history || []).filter((_, idx) => idx !== indexToRemove),
    }));
    toast({
      title: 'History Entry Removed',
      description: 'Removed that snapshot from your upload history.',
    });
  };

  const handleDownloadTemplate = () => {
    const csv = generateCsvTemplate();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'commercecast-template.csv';
    link.click();
    URL.revokeObjectURL(url);
    toast({
      title: 'Template Downloaded',
      description: 'commercecast-template.csv is ready to fill with your store data.',
    });
  };

  const handleLoadDemoDataset = () => {
    const csv = generateDemoStoreCsv();
    const recordCount = csv.trim().split('\n').length - 2;
    const newHistoryItem: SalesDataHistoryItem = {
      fileName: 'demo-store-60d.csv',
      uploadDate: new Date().toISOString(),
      size: csv.length,
      recordCount,
      data: csv,
    };
    setSalesDataStorage((prev) => {
      const deduped = (prev?.history || []).filter(
        (h) => !(h.fileName === newHistoryItem.fileName && h.data === newHistoryItem.data)
      );
      return {
        currentData: csv,
        history: [newHistoryItem, ...deduped].slice(0, 10),
      };
    });
    window.dispatchEvent(new Event('commercecast:data-updated'));
    toast({
      title: 'Demo Dataset Loaded',
      description: `Loaded ${recordCount} records across 4 SKUs for instant testing.`,
    });
  };

  const handleGoogleConnect = async () => {
    if (!auth) {
      toast({
        variant: 'destructive',
        title: 'Connection Unavailable',
        description: 'Unable to start Google sign-in right now. Please refresh and try again.',
      });
      return;
    }
    setIsConnecting(true);
    const provider = new GoogleAuthProvider();
    provider.addScope('https://www.googleapis.com/auth/spreadsheets.readonly');

    try {
      const result = await signInWithPopup(auth, provider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken;

      if (token) {
        authorize({ token })
          .then((accessToken) => {
            setGoogleAuthStorage({ accessToken });
            window.dispatchEvent(new Event('commercecast:data-updated'));
            toast({
              title: 'Google Account Connected',
              description: 'You can now sync data from a Google Sheet.',
            });
          })
          .catch((e) => {
            toast({
              variant: 'destructive',
              title: 'Connection Failed',
              description: e instanceof Error ? e.message : 'Could not verify connection with Google.',
            });
          });
      } else {
        toast({
          variant: 'destructive',
          title: 'Connection Failed',
          description: 'Could not retrieve access token from Google.',
        });
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Could not connect to your Google account.';
      toast({
        variant: 'destructive',
        title: 'Connection Failed',
        description: msg,
      });
    } finally {
      setIsConnecting(false);
    }
  };

  const handleSheetSync = useCallback(
    async (isAuto = false) => {
      if (!sheetId || !sheetName) {
        if (!isAuto) {
          toast({
            variant: 'destructive',
            title: 'Missing Information',
            description: 'Please provide both Sheet ID and Sheet Name.',
          });
        }
        return;
      }
      if (!googleAuthStorage.accessToken) {
        if (!isAuto) {
          toast({
            variant: 'destructive',
            title: 'Not Connected',
            description: 'Google account is not connected. Please connect first.',
          });
        }
        return;
      }
      setIsSyncing(true);
      try {
        const result = await getGoogleSheet({
          sheetId,
          sheetName,
          accessToken: googleAuthStorage.accessToken,
        });
        const saved = commitImportedCsv(
          result,
          `Google Sheet: ${sheetId.substring(0, 12)}...`,
          result.length,
          true
        );
        if (saved) {
          setSyncConfig((prev) => ({ ...prev, lastSynced: new Date().toISOString() }));
          toast({
            title: isAuto ? 'Auto-Sync Complete' : 'Sync Successful',
            description: isAuto
              ? 'Background sync from Google Sheets finished.'
              : 'Your dashboard is now updated with data from the Google Sheet.',
          });
        }
      } catch (error: unknown) {
        const msg =
          error instanceof Error
            ? error.message
            : 'Could not fetch data from the Google Sheet. Check the ID, name, and permissions.';
        if (!isAuto) {
          toast({ variant: 'destructive', title: 'Sync Failed', description: msg });
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [commitImportedCsv, googleAuthStorage.accessToken, setSyncConfig, sheetId, sheetName, toast]
  );

  // Active auto-sync interval when configured and connected
  useEffect(() => {
    if (!isSheetConnected || !sheetId || syncConfig.interval <= 0) return;
    const ms = syncConfig.interval * 60 * 1000;
    const timerId = window.setInterval(() => {
      void handleSheetSync(true);
    }, ms);
    return () => window.clearInterval(timerId);
  }, [handleSheetSync, isSheetConnected, sheetId, syncConfig.interval]);

  const currentHistory = salesDataStorage?.history || [];

  const renderStatusAlert = () => {
    if (!isMounted) {
      return <Skeleton className="h-20 w-full rounded-lg" />;
    }

    if (salesDataStorage?.currentData) {
      return (
        <Alert variant="default" className="rounded-lg bg-emerald-500/10 border-emerald-500/30">
          <Database className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <AlertTitle className="text-emerald-900 dark:text-emerald-200">Dataset Active</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3 text-emerald-800 dark:text-emerald-300">
            <div className="space-y-1">
              <p>Your workspace is synced and ready across Dashboard, Inventory, and Forecasting.</p>
              {activeDatasetStats && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <Badge variant="outline" className="rounded-full border-emerald-500/40 bg-emerald-500/10">
                    {activeDatasetStats.records.toLocaleString()} records
                  </Badge>
                  <Badge variant="outline" className="rounded-full border-emerald-500/40 bg-emerald-500/10">
                    {activeDatasetStats.skus.toLocaleString()} SKUs
                  </Badge>
                  <Badge variant="outline" className="rounded-full border-emerald-500/40 bg-emerald-500/10">
                    {activeDatasetStats.dateSpan}
                  </Badge>
                </div>
              )}
            </div>
            <Button variant="destructive" size="sm" onClick={handleClearData} className="rounded-md">
              <Trash2 className="h-3.5 w-3.5" />
              Clear Data &amp; Connections
            </Button>
          </AlertDescription>
        </Alert>
      );
    }

    return (
      <Alert variant="default" className="rounded-lg bg-amber-500/10 border-amber-500/30">
        <Upload className="h-4 w-4 text-amber-600 dark:text-amber-400" />
        <AlertTitle className="text-amber-900 dark:text-amber-200">No Dataset Loaded</AlertTitle>
        <AlertDescription className="text-amber-800 dark:text-amber-300">
          Upload a CSV/TSV/JSON file, paste spreadsheet rows, sync a remote URL/Google Sheet, or load the 60-day demo dataset below.
        </AlertDescription>
      </Alert>
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">Import &amp; Sync Datasets</h1>
        <p className="text-sm text-muted-foreground">
          Ingest CSV, TSV, JSON, clipboard data, Google Sheets, or live public feeds.
        </p>
      </div>

      {renderStatusAlert()}

      {!isMounted || !isSalesHydrated ? (
        <DataSourcesSkeleton />
      ) : (
      <>
      {/* Balanced 2x2 Row-Aligned Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* ROW 1 LEFT: Import Dataset */}
        <Card className="rounded-lg border-border/70 flex flex-col">
          <CardHeader className="pb-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Import
            </p>
            <CardTitle className="text-base">Import Dataset</CardTitle>
            <CardDescription>
              Upload .csv, .tsv, or .json files, or paste tabular rows from Excel or Google Sheets.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col">
            <Tabs defaultValue="file" className="flex-1 flex flex-col space-y-4">
              <TabsList className="grid w-full grid-cols-2 h-9">
                <TabsTrigger value="file" className="text-xs">
                  <Upload className="mr-1.5 h-3.5 w-3.5" />
                  File Upload
                </TabsTrigger>
                <TabsTrigger value="paste" className="text-xs">
                  <ClipboardPaste className="mr-1.5 h-3.5 w-3.5" />
                  Paste CSV / JSON
                </TabsTrigger>
              </TabsList>

              <TabsContent value="file" className="mt-0 min-h-[176px] flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <Label htmlFor="sales-file">Select file (.csv, .tsv, .json)</Label>
                  <label
                    htmlFor="sales-file"
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    className={cn(
                      'flex items-center justify-between gap-3 min-h-[72px] px-3.5 py-3 rounded-md border border-dashed cursor-pointer text-xs transition-colors',
                      isDragging
                        ? 'border-primary bg-primary/5'
                        : 'border-border/80 bg-muted/20 hover:bg-muted/40'
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-foreground font-medium">
                        {selectedFile ? selectedFile.name : 'Drop CSV, TSV, or JSON here or click to browse...'}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {selectedFile
                          ? `${(selectedFile.size / 1024).toFixed(1)} KB ready to import`
                          : 'Supports .csv, .tsv, and .json exports'}
                      </p>
                    </div>
                    <span className="shrink-0 px-2.5 py-1 rounded-md bg-background border border-border/60 text-[11px] font-medium text-muted-foreground">
                      Browse
                    </span>
                  </label>
                  <input
                    id="sales-file"
                    type="file"
                    accept=".csv,.tsv,.json,text/csv,text/tab-separated-values,application/json"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button size="sm" onClick={handleUpload} disabled={!selectedFile} className="rounded-md">
                    <Upload className="h-3.5 w-3.5" />
                    Upload File
                  </Button>
                  <Button variant="outline" size="sm" type="button" onClick={handleLoadDemoDataset} className="rounded-md">
                    <Database className="h-3.5 w-3.5" />
                    Load Demo Dataset
                  </Button>
                  <Button variant="ghost" size="sm" type="button" onClick={handleDownloadTemplate} className="rounded-md">
                    <Download className="h-3.5 w-3.5" />
                    CSV Template
                  </Button>
                </div>
              </TabsContent>

              <TabsContent value="paste" className="mt-0 min-h-[176px] flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Label htmlFor="paste-dataset">Paste Data</Label>
                    <div className="flex items-center gap-1.5">
                      <Select
                        value={pasteFormat}
                        onValueChange={(v) => setPasteFormat(v as 'auto' | 'csv' | 'tsv' | 'json')}
                      >
                        <SelectTrigger aria-label="Paste format" className="h-7 w-[112px] text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="auto">Auto-Detect</SelectItem>
                          <SelectItem value="csv">CSV (,)</SelectItem>
                          <SelectItem value="tsv">TSV (Tab)</SelectItem>
                          <SelectItem value="json">JSON Array</SelectItem>
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs rounded-md"
                        onClick={() => {
                          if (pasteFormat === 'json') {
                            setPastedText(
                              JSON.stringify(
                                [
                                  { date: '2026-01-01', sales: 12, product_id: 'SKU-101', revenue: 480 },
                                  { date: '2026-01-02', sales: 18, product_id: 'SKU-102', revenue: 720 },
                                ],
                                null,
                                2
                              )
                            );
                          } else if (pasteFormat === 'tsv') {
                            setPastedText(
                              'date\tsales\tproduct_id\trevenue\n2026-01-01\t12\tSKU-101\t480\n2026-01-02\t18\tSKU-102\t720'
                            );
                          } else {
                            setPastedText(
                              'date,sales,product_id,revenue\n2026-01-01,12,SKU-101,480\n2026-01-02,18,SKU-102,720'
                            );
                          }
                        }}
                      >
                        Example
                      </Button>
                      {pastedText && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs rounded-md text-muted-foreground"
                          onClick={() => setPastedText('')}
                        >
                          Clear
                        </Button>
                      )}
                    </div>
                  </div>
                  <Textarea
                    id="paste-dataset"
                    value={pastedText}
                    onChange={(e) => setPastedText(e.target.value)}
                    placeholder={
                      pasteFormat === 'json'
                        ? '[{"date":"2026-01-01","sales":12,"product_id":"SKU-101","revenue":480}]'
                        : pasteFormat === 'tsv'
                          ? 'date\tsales\tproduct_id\trevenue\n2026-01-01\t12\tSKU-101\t480'
                          : 'date,sales,product_id,revenue\n2026-01-01,12,SKU-101,480'
                    }
                    className="h-[88px] font-mono text-xs resize-none rounded-md"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-muted-foreground">
                    {pastedText.trim()
                      ? `${pastedText.trim().split('\n').length} line(s) ready`
                      : 'Supports Excel & Sheets clipboard paste'}
                  </span>
                  <Button
                    size="sm"
                    type="button"
                    onClick={handleImportPasted}
                    disabled={!pastedText.trim()}
                    className="rounded-md"
                  >
                    <ClipboardPaste className="h-3.5 w-3.5" />
                    Import Pasted Data
                  </Button>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* ROW 1 RIGHT: Cloud & Remote Sync */}
        <Card className="rounded-lg border-border/70 flex flex-col">
          <CardHeader className="pb-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Cloud Sync
            </p>
            <CardTitle className="text-base">Cloud &amp; Remote Sync</CardTitle>
            <CardDescription>
              Connect Google Sheets via OAuth or pull live feeds from any public CSV or JSON URL.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col">
            <Tabs defaultValue="sheets" className="flex-1 flex flex-col space-y-4">
              <TabsList className="grid w-full grid-cols-3 h-9">
                <TabsTrigger value="sheets" className="text-xs">Google Sheets</TabsTrigger>
                <TabsTrigger value="csv-url" className="text-xs">Public CSV URL</TabsTrigger>
                <TabsTrigger value="json-url" className="text-xs">JSON API</TabsTrigger>
              </TabsList>

              <TabsContent value="sheets" className="mt-0 min-h-[176px] flex flex-col justify-between">
                {!isMounted ? (
                  <Skeleton className="h-24 w-full rounded-md" />
                ) : !isSheetConnected ? (
                  <div className="flex-1 flex flex-col justify-between gap-4">
                    <div className="rounded-md border border-dashed border-border/70 bg-muted/20 p-3.5 space-y-1.5">
                      <p className="text-xs font-medium text-foreground">OAuth Spreadsheet Sync</p>
                      <ul className="space-y-1 text-xs text-muted-foreground">
                        <li>• Read-only access to selected private or shared Google Sheets</li>
                        <li>• Supports auto-sync intervals from 2 mins to 24 hrs</li>
                      </ul>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-[11px] text-muted-foreground">
                        Token stays in your browser
                      </span>
                      <Button size="sm" onClick={handleGoogleConnect} disabled={isConnecting} className="rounded-md shrink-0">
                        {isConnecting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sheet className="h-3.5 w-3.5" />}
                        Connect Google Sheets
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="outline" className="rounded-full border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        Google Account Connected
                      </Badge>
                      <Button
                        variant="destructive"
                        size="sm"
                        className="rounded-md"
                        onClick={() => {
                          setGoogleAuthStorage({ accessToken: null });
                          setSyncConfig((prev) => ({ ...prev, sheetId: '', sheetName: 'Sheet1', interval: 0, lastSynced: null }));
                          window.dispatchEvent(new Event('commercecast:data-updated'));
                          toast({ title: 'Disconnected', description: 'Google account disconnected and sheet details cleared.' });
                        }}
                      >
                        Disconnect
                      </Button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="sheet-id">Sheet ID or URL</Label>
                        <Input
                          id="sheet-id"
                          value={sheetId}
                          onChange={(e) => {
                            const val = e.target.value;
                            const match = val.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
                            if (match && match[1]) {
                              setSyncConfig((prev) => ({ ...prev, sheetId: match[1] }));
                            } else {
                              setSyncConfig((prev) => ({ ...prev, sheetId: val }));
                            }
                          }}
                          placeholder="Sheet ID or URL"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="sheet-name">Sheet Name</Label>
                        <Input
                          id="sheet-name"
                          value={sheetName}
                          onChange={(e) => setSyncConfig((prev) => ({ ...prev, sheetName: e.target.value }))}
                          placeholder="Sheet1"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <Button size="sm" onClick={() => handleSheetSync(false)} disabled={isSyncing} className="rounded-md">
                        {isSyncing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCw className="h-3.5 w-3.5" />}
                        Sync Data
                      </Button>
                      <div className="w-48">
                        <Select
                          value={syncConfig.interval.toString()}
                          onValueChange={(val: string) => setSyncConfig((prev) => ({ ...prev, interval: parseInt(val, 10) }))}
                        >
                          <SelectTrigger aria-label="Auto-sync frequency">
                            <SelectValue placeholder="Sync frequency" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="0">Manual Sync</SelectItem>
                            <SelectItem value="2">Every 2 Minutes</SelectItem>
                            <SelectItem value="5">Every 5 Minutes</SelectItem>
                            <SelectItem value="60">Every 1 Hour</SelectItem>
                            <SelectItem value="360">Every 6 Hours</SelectItem>
                            <SelectItem value="720">Every 12 Hours</SelectItem>
                            <SelectItem value="1440">Daily (24 Hours)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    {syncConfig.lastSynced && (
                      <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                        <History className="h-3.5 w-3.5" />
                        Last synced: {formatUploadDateSafe(syncConfig.lastSynced)}
                      </p>
                    )}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="csv-url" className="mt-0 min-h-[176px] flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <Label htmlFor="remote-csv-url">Public CSV or Published Google Sheet URL</Label>
                  <Input
                    id="remote-csv-url"
                    type="url"
                    value={remoteCsvUrl}
                    onChange={(e) => setRemoteCsvUrl(e.target.value)}
                    placeholder="https://docs.google.com/spreadsheets/d/.../pub?output=csv"
                  />
                  <p className="text-xs text-muted-foreground">
                    In Google Sheets, use File → Share → Publish to web → Comma-separated values (.csv).
                  </p>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] text-muted-foreground">
                    Works without OAuth on any public https:// CSV link
                  </span>
                  <Button
                    size="sm"
                    type="button"
                    disabled={isFetchingRemote || !remoteCsvUrl.trim()}
                    onClick={() => handleFetchRemote('csv')}
                    className="rounded-md shrink-0"
                  >
                    {isFetchingRemote ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />}
                    Fetch CSV
                  </Button>
                </div>
              </TabsContent>

              <TabsContent value="json-url" className="mt-0 min-h-[176px] flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <Label htmlFor="remote-json-url">Public REST / JSON Feed URL</Label>
                  <Input
                    id="remote-json-url"
                    type="url"
                    value={remoteJsonUrl}
                    onChange={(e) => setRemoteJsonUrl(e.target.value)}
                    placeholder="https://api.example.com/v1/sales-export.json"
                  />
                  <p className="text-xs text-muted-foreground">
                    Automatically maps JSON object arrays or &#123; data / rows / items &#125; envelopes into CommerceCast columns.
                  </p>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[11px] text-muted-foreground">
                    Fetches server-side with a 10s timeout &amp; 5 MB cap
                  </span>
                  <Button
                    size="sm"
                    type="button"
                    disabled={isFetchingRemote || !remoteJsonUrl.trim()}
                    onClick={() => handleFetchRemote('json')}
                    className="rounded-md shrink-0"
                  >
                    {isFetchingRemote ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />}
                    Fetch JSON
                  </Button>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>

        {/* ROW 2 LEFT: Upload History */}
        <Card className="rounded-lg border-border/70 flex flex-col">
          <CardHeader className="pb-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              History
            </p>
            <CardTitle className="text-base">Upload History</CardTitle>
            <CardDescription>
              Switch back to or remove any of your recently imported datasets.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col justify-between">
            {currentHistory.length > 0 ? (
              <div className="divide-y divide-border/60 rounded-md border border-border/70 bg-muted/15 max-h-[260px] overflow-y-auto">
                {currentHistory.map((item, index) => {
                  const isActive = item.data === salesDataStorage?.currentData;
                  return (
                    <div
                      key={`${item.fileName}-${item.uploadDate}-${index}`}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-sm truncate">{item.fileName}</p>
                          {isActive && (
                            <Badge variant="outline" className="rounded-full border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] px-1.5 py-0">
                              Active
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {formatUploadDateSafe(item.uploadDate)} · {item.recordCount.toLocaleString()} records · {(item.size / 1024).toFixed(1)} KB
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isActive}
                          onClick={() => handleReloadHistory(item)}
                          className="rounded-md"
                        >
                          <RotateCw className="h-3.5 w-3.5" />
                          {isActive ? 'Loaded' : 'Reload'}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Remove ${item.fileName}`}
                          onClick={() => handleDeleteHistoryItem(index)}
                          className="rounded-md text-muted-foreground hover:text-destructive px-2"
                        >
                          <X className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex-1 flex items-center justify-center rounded-md border border-dashed border-border/60 py-8">
                <p className="text-sm text-muted-foreground">No upload history yet.</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* ROW 2 RIGHT: Dataset Health & Live Preview */}
        <Card className="rounded-lg border-border/70 flex flex-col">
          <CardHeader className="pb-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Diagnostics
            </p>
            <CardTitle className="text-base">Dataset Health &amp; Preview</CardTitle>
            <CardDescription>
              {activeDatasetStats
                ? 'Live column mapping diagnostics and sample rows from your active dataset.'
                : 'Quick readiness checklist before importing your first dataset.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 space-y-4">
            {activeDatasetStats ? (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {activeDatasetStats.mappedColumns.length > 0 ? (
                    activeDatasetStats.mappedColumns.slice(0, 6).map(([from, to]) => (
                      <Badge key={from} variant="secondary" className="rounded-md text-[11px] font-mono font-normal">
                        {from} → {to}
                      </Badge>
                    ))
                  ) : (
                    <Badge variant="secondary" className="rounded-md text-[11px] font-normal">
                      Canonical schema matched directly
                    </Badge>
                  )}
                  {activeDatasetStats.skippedRows > 0 && (
                    <Badge variant="outline" className="rounded-md border-amber-500/40 text-amber-600 dark:text-amber-400 text-[11px]">
                      {activeDatasetStats.skippedRows} skipped row(s)
                    </Badge>
                  )}
                </div>

                <div className="rounded-md border border-border/70 overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="h-8 text-xs">Date</TableHead>
                        <TableHead className="h-8 text-xs">SKU</TableHead>
                        <TableHead className="h-8 text-xs text-right">Sales</TableHead>
                        <TableHead className="h-8 text-xs text-right">Revenue</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {activeDatasetStats.previewRows.map((row, idx) => (
                        <TableRow key={`${row.date}-${row.product_id}-${idx}`}>
                          <TableCell className="py-1.5 text-xs font-mono">{row.date}</TableCell>
                          <TableCell className="py-1.5 text-xs truncate max-w-[120px]">{row.product_id}</TableCell>
                          <TableCell className="py-1.5 text-xs text-right tabular-nums">{row.sales}</TableCell>
                          <TableCell className="py-1.5 text-xs text-right tabular-nums">
                            {row.revenue !== undefined ? row.revenue.toLocaleString() : '—'}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </>
            ) : (
              <ul className="space-y-2.5 text-xs text-muted-foreground">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>
                    Required fields: <code className="font-mono text-foreground">date</code>,{' '}
                    <code className="font-mono text-foreground">sales</code>, and{' '}
                    <code className="font-mono text-foreground">product_id</code> (or aliases like <code className="font-mono">sku</code>, <code className="font-mono">qty</code>).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>
                    Accepts CSV, TSV, Excel copy-paste, JSON arrays, OAuth Google Sheets, and public HTTPS feeds.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                  <span>
                    Currency symbols and date formats normalize automatically on import.
                  </span>
                </li>
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Full-Width Schema & Column Aliases Card */}
        <Card className="rounded-lg border-border/70 lg:col-span-2">
          <CardHeader className="pb-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Schema
                </p>
                <CardTitle className="text-base">
                  Supported Columns &amp; Aliases ({SCHEMA_FIELDS.length} fields)
                </CardTitle>
                <CardDescription>
                  Automatic mapping handles Shopify, WooCommerce, Amazon, and custom CSV/JSON exports.
                </CardDescription>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={schemaQuery}
                  onChange={(e) => setSchemaQuery(e.target.value)}
                  placeholder="Filter columns or aliases..."
                  className="h-8 pl-8 text-xs rounded-md"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-5 text-sm">
            {filteredSchemaFields.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No schema fields or aliases match &quot;{schemaQuery}&quot;.
              </p>
            ) : (
              SCHEMA_GROUPS.map((group) => {
                const items = filteredSchemaFields.filter((f) => f.group === group);
                if (items.length === 0) return null;
                return (
                  <div key={group} className="space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      {group}
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {items.map((item) => (
                        <div
                          key={item.field}
                          className="rounded-md border border-border/60 bg-muted/25 p-3 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <code className="font-mono text-xs font-semibold text-primary">
                              {item.field}
                            </code>
                            {item.group === 'Required' && (
                              <Badge variant="outline" className="rounded-full text-[10px] px-1.5 py-0">
                                Required
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            {item.description}
                          </p>
                          {item.aliases.length > 0 && (
                            <p className="text-[11px] text-muted-foreground/90">
                              Aliases:{' '}
                              <span className="font-mono text-foreground/80">
                                {item.aliases.join(', ')}
                              </span>
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}

            <div className="rounded-md border border-border/60 bg-muted/20 p-3 text-xs text-muted-foreground">
              Currency symbols (<code className="font-mono">$</code>, <code className="font-mono">₹</code>, <code className="font-mono">€</code>, <code className="font-mono">£</code>, <code className="font-mono">¥</code>), thousand separators, and ISO / DD-MM-YYYY / MM-DD-YYYY dates are normalized automatically on import.
            </div>
          </CardContent>
        </Card>
      </div>
      </>
      )}
    </div>
  );
}
