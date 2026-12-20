
'use client';

import { useState, useSyncExternalStore } from 'react';
import { Upload, Sheet, FileUp, Trash2, History, RotateCw, Loader2, Download, Database } from 'lucide-react';
import { generateCsvTemplate, generateDemoStoreCsv } from '@/lib/sample-dataset';
import { parseCommerceCsv } from '@/lib/csv-parser';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import useLocalStorage from '@/hooks/use-local-storage';
import { format } from 'date-fns';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useAuth, useFirestore, useUser } from '@/firebase';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { authorize, getGoogleSheet } from '@/ai/flows/google-sheets-flow';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type SalesDataHistoryItem = {
  fileName: string;
  uploadDate: string;
  size: number;
  recordCount: number;
  data: string; // The raw CSV data
};

type SalesDataStorage = {
  currentData: string;
  history: SalesDataHistoryItem[];
};

type GoogleAuthStorage = {
  accessToken: string | null;
}

type SyncConfig = {
  interval: number; // in minutes, 0 = manual
  lastSynced: string | null; // ISO date
  sheetId: string;
  sheetName: string;
};

export default function DataSourcesPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const { toast } = useToast();
  const firestore = useFirestore();
  const { user } = useUser();
  const [salesDataStorage, setSalesDataStorage] = useLocalStorage<SalesDataStorage>('sales-data', { currentData: '', history: [] });
  const [googleAuthStorage, setGoogleAuthStorage] = useLocalStorage<GoogleAuthStorage>('google-auth-token', { accessToken: null });
  const [syncConfig, setSyncConfig] = useLocalStorage<SyncConfig>('google-sheet-sync-config', {
    interval: 0,
    lastSynced: null,
    sheetId: '',
    sheetName: 'Sheet1'
  });

  const auth = useAuth();
  const [isConnecting, setIsConnecting] = useState(false);
  // Use syncConfig for state to persist inputs
  const sheetId = syncConfig.sheetId;
  const sheetName = syncConfig.sheetName;
  const [isSyncing, setIsSyncing] = useState(false);

  const isMounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const isSheetConnected = !!googleAuthStorage.accessToken;


  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    } else {
      setSelectedFile(null);
    }
  };

  const handleUpload = () => {
    if (!selectedFile) {
      toast({
        variant: "destructive",
        title: "No File Selected",
        description: "Choose a CSV file from your computer before uploading.",
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;

      if (selectedFile.type === 'text/csv' || selectedFile.name.endsWith('.csv')) {
        const parsed = parseCommerceCsv(text);

        if (parsed.totalRows === 0) {
          toast({
            variant: 'destructive',
            title: 'Empty CSV File',
            description: 'The uploaded file contains no data rows.',
          });
          return;
        }

        if (parsed.missingRequired.length > 0) {
          toast({
            variant: 'destructive',
            title: 'Missing Required Columns',
            description: `Could not find: ${parsed.missingRequired.join(', ')}. Supported aliases include order_date, qty/units_sold, and sku.`,
          });
          return;
        }

        if (parsed.rows.length === 0) {
          toast({
            variant: 'destructive',
            title: 'No Valid Rows Found',
            description: 'Every row had an invalid or missing date. Use YYYY-MM-DD, DD/MM/YYYY, or MM/DD/YYYY.',
          });
          return;
        }

        const newHistoryItem: SalesDataHistoryItem = {
          fileName: selectedFile.name,
          uploadDate: new Date().toISOString(),
          size: selectedFile.size,
          recordCount: parsed.rows.length,
          data: text,
        };

        setSalesDataStorage((prev) => ({
          currentData: text,
          history: [newHistoryItem, ...(prev?.history || [])].slice(0, 10),
        }));
        window.dispatchEvent(new Event('commercecast:data-updated'));

        if (firestore && user && (typeof navigator === 'undefined' || navigator.onLine)) {
          addDoc(collection(firestore, 'users', user.uid, 'datasets'), {
            userId: user.uid,
            fileName: selectedFile.name,
            size: selectedFile.size,
            recordCount: parsed.rows.length,
            skippedRows: parsed.skippedRows,
            uploadedAt: serverTimestamp(),
          }).catch(() => {
            // Keep localStorage persistence if Firestore write is offline/unprovisioned
          });
        }

        const aliasEntries = Object.entries(parsed.mappedColumns)
          .slice(0, 3)
          .map(([from, to]) => `${from} → ${to}`);
        const details: string[] = [`Imported ${parsed.rows.length} rows from ${selectedFile.name}.`];
        if (aliasEntries.length > 0) details.push(`Mapped: ${aliasEntries.join(', ')}.`);
        if (parsed.skippedRows > 0) details.push(`Skipped ${parsed.skippedRows} invalid row(s).`);

        toast({
          title: parsed.skippedRows > 0 ? 'Uploaded with Warnings' : 'File Uploaded Successfully',
          description: details.join(' '),
        });
        setSelectedFile(null);

      } else {
        toast({
          title: "File Type Not Supported",
          description: `Currently, only CSV files are processed. ${selectedFile.name} was not processed.`,
        });
      }
    };
    reader.onerror = (e) => {
      console.error("FileReader error:", e);
      toast({
        variant: "destructive",
        title: "Error Reading File",
        description: "There was a problem reading the file.",
      });
    };

    if (selectedFile.type === 'text/csv' || selectedFile.name.endsWith('.csv')) {
      reader.readAsText(selectedFile);
    } else {
      toast({
        title: "File Type Not Supported",
        description: `Currently, only CSV files are processed. ${selectedFile.name} was not processed.`,
      });
    }
  };

  const handleClearData = () => {
    setSalesDataStorage({ currentData: '', history: [] });
    setGoogleAuthStorage({ accessToken: null });
    window.dispatchEvent(new Event('commercecast:data-updated'));
    toast({
      title: "Dataset Cleared",
      description: "Your uploaded dataset was removed. Sample store data is now displayed.",
    });
  };

  const handleReloadHistory = (itemToReload: SalesDataHistoryItem) => {
    setSalesDataStorage(prev => ({
      ...(prev || { currentData: '', history: [] }),
      currentData: itemToReload.data,
    }));
    window.dispatchEvent(new Event('commercecast:data-updated'));
    toast({
      title: "Data Reloaded",
      description: `${itemToReload.fileName} is now the active dataset.`,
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
    setSalesDataStorage((prev) => ({
      currentData: csv,
      history: [newHistoryItem, ...(prev?.history || [])].slice(0, 10),
    }));
    window.dispatchEvent(new Event('commercecast:data-updated'));
    toast({
      title: 'Demo Dataset Loaded',
      description: `Loaded ${recordCount} records across 4 SKUs for instant testing.`,
    });
  };

  const handleGoogleConnect = async () => {
    if (!auth) {
      toast({ variant: 'destructive', title: 'Connection Unavailable', description: 'Unable to start Google sign-in right now. Please refresh and try again.' });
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
        authorize({ token }).then((accessToken) => {
          setGoogleAuthStorage({ accessToken });
          toast({
            title: 'Google Account Connected',
            description: 'You can now sync data from a Google Sheet.',
          });
        }).catch((e) => {
          console.error("Authorization flow error:", e);
          toast({
            variant: 'destructive',
            title: 'Connection Failed',
            description: e.message || 'Could not verify connection with Google.',
          });
        });
      } else {
        toast({ variant: 'destructive', title: 'Connection Failed', description: 'Could not retrieve access token from Google.' });
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Could not connect to your Google account.';
      console.error("Google sign-in popup error:", error);
      toast({
        variant: 'destructive',
        title: 'Connection Failed',
        description: msg,
      });
    } finally {
      setIsConnecting(false);
    }
  };

  const handleSheetSync = async (isAuto = false) => {
    if (!sheetId || !sheetName) {
      if (!isAuto) toast({ variant: 'destructive', title: 'Missing Information', description: 'Please provide both Sheet ID and Sheet Name.' });
      return;
    }
    if (!googleAuthStorage.accessToken) {
      if (!isAuto) toast({ variant: 'destructive', title: 'Not Connected', description: 'Google account is not connected. Please connect first.' });
      return;
    }
    setIsSyncing(true);
    try {
      const result = await getGoogleSheet({ sheetId, sheetName, accessToken: googleAuthStorage.accessToken });
      const newHistoryItem: SalesDataHistoryItem = {
        fileName: `Google Sheet: ${sheetId.substring(0, 12)}...`,
        uploadDate: new Date().toISOString(),
        size: result.length,
        recordCount: result.trim().split('\n').length - 1,
        data: result,
      };

      setSalesDataStorage(prev => ({
        currentData: result,
        history: [newHistoryItem, ...(prev?.history || [])].slice(0, 10)
      }));

      // Update last synced time
      setSyncConfig(prev => ({ ...prev, lastSynced: new Date().toISOString() }));

      if (!isAuto) {
        toast({ title: 'Sync Successful', description: 'Your dashboard is now updated with data from the Google Sheet.' });
      } else {
        toast({ title: 'Auto-Sync Complete', description: 'Background sync from Google Sheets finished.' });
      }

    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Could not fetch data from the Google Sheet. Check the ID, name, and permissions.';
      console.error("Google Sheet sync error:", error);
      if (!isAuto) toast({ variant: 'destructive', title: 'Sync Failed', description: msg });
    } finally {
      setIsSyncing(false);
    }
  };


  const currentHistory = salesDataStorage?.history || [];

  const renderStatusAlert = () => {
    if (!isMounted) {
      return <Skeleton className="h-20 w-full" />;
    }

    if (salesDataStorage?.currentData) {
      return (
        <Alert variant="default" className="rounded-lg bg-emerald-500/10 border-emerald-500/30">
          <Upload className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          <AlertTitle className="text-emerald-900 dark:text-emerald-200">Dataset Active</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3 text-emerald-800 dark:text-emerald-300">
            <span>Your workspace is synced with your uploaded dataset.</span>
            <Button variant="destructive" size="sm" onClick={handleClearData}>
              <Trash2 className="h-3.5 w-3.5" />
              Clear Data &amp; Connections
            </Button>
          </AlertDescription>
        </Alert>
      );
    } else {
      return (
        <Alert variant="default" className="rounded-lg bg-amber-500/10 border-amber-500/30">
          <Upload className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          <AlertTitle className="text-amber-900 dark:text-amber-200">Sample Store Mode</AlertTitle>
          <AlertDescription className="text-amber-800 dark:text-amber-300">
            No custom dataset uploaded yet. Upload a CSV file or load the 60-day demo store dataset below.
          </AlertDescription>
        </Alert>
      );
    }
  };


  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight font-headline">Import &amp; Sync Datasets</h1>
        <p className="text-sm text-muted-foreground">
          Upload sales CSV files, test with the 60-day demo store dataset, or connect Google Sheets.
        </p>
      </div>

      {renderStatusAlert()}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="rounded-lg border-border/70">
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md border border-primary/20 bg-primary/10 text-primary">
                <FileUp className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-base">Upload a File</CardTitle>
                <CardDescription>
                  Upload historical sales records from any standard CSV export.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid w-full max-w-sm items-center gap-2">
              <Label htmlFor="sales-file">Select file (.csv)</Label>
              <label
                htmlFor="sales-file"
                className="flex items-center justify-between gap-3 h-10 px-3 rounded-md border border-dashed border-border/80 bg-muted/20 hover:bg-muted/40 cursor-pointer text-xs transition-colors"
              >
                <span className="truncate text-foreground font-medium">
                  {selectedFile ? selectedFile.name : 'Choose CSV file...'}
                </span>
                <span className="shrink-0 px-2 py-1 rounded-md bg-background border border-border/60 text-[11px] font-medium text-muted-foreground">
                  Browse
                </span>
              </label>
              <input
                id="sales-file"
                type="file"
                accept=".csv"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button onClick={handleUpload} disabled={!selectedFile}>
                <Upload className="h-4 w-4" />
                Upload File
              </Button>
              <Button variant="outline" type="button" onClick={handleLoadDemoDataset}>
                <Database className="h-4 w-4" />
                Load Demo Dataset
              </Button>
              <Button variant="ghost" type="button" onClick={handleDownloadTemplate}>
                <Download className="h-4 w-4" />
                CSV Template
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-lg border-border/70">
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md border border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <Sheet className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-base">Connect Google Sheet</CardTitle>
                <CardDescription>
                  Sync live order data directly from a connected Google Sheet.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {!isMounted ? (
              <Skeleton className="h-10 w-48" />
            ) : !isSheetConnected ? (
              <Button onClick={handleGoogleConnect} disabled={isConnecting}>
                {isConnecting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sheet className="h-4 w-4" />}
                Connect to Google Sheets
              </Button>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-green-600">Google Account Connected</p>
                  <Button variant="destructive" size="sm" onClick={() => {
                    setGoogleAuthStorage({ accessToken: null });
                    setSyncConfig(prev => ({ ...prev, sheetId: '', sheetName: 'Sheet1', interval: 0, lastSynced: null }));
                    toast({ title: 'Disconnected', description: 'Google account disconnected and sheet details cleared.' });
                  }}>
                    Disconnect
                  </Button>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="sheet-id">Sheet ID or URL</Label>
                  <Input
                    id="sheet-id"
                    value={sheetId}
                    onChange={(e) => {
                      const val = e.target.value;
                      // Extract ID if it's a URL
                      // Format: https://docs.google.com/spreadsheets/d/SPREADSHEET_ID/edit...
                      const match = val.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
                      if (match && match[1]) {
                        setSyncConfig(prev => ({ ...prev, sheetId: match[1] }));
                      } else {
                        setSyncConfig(prev => ({ ...prev, sheetId: val }));
                      }
                    }}
                    placeholder="Enter Google Sheet ID or Paste URL"
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="sheet-name">Sheet Name (e.g., Sheet1)</Label>
                  <Input id="sheet-name" value={sheetName} onChange={(e) => setSyncConfig(prev => ({ ...prev, sheetName: e.target.value }))} placeholder="Enter Sheet Name" />
                </div>
                <Button onClick={() => handleSheetSync(false)} disabled={isSyncing}>
                  {isSyncing ? <Loader2 className=" h-4 w-4 animate-spin" /> : <RotateCw className=" h-4 w-4" />}
                  Sync Data
                </Button>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                  <h4 className="text-sm font-semibold mb-3">Auto-Sync Settings</h4>
                  <div className="grid gap-2">
                    <Label htmlFor="sync-interval">Sync Frequency</Label>
                    <Select
                      value={syncConfig.interval.toString()}
                      onValueChange={(val: string) => setSyncConfig(prev => ({ ...prev, interval: parseInt(val) }))}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select frequency" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="0">Manual (No Auto-Sync)</SelectItem>
                        <SelectItem value="2">Every 2 Minutes</SelectItem>
                        <SelectItem value="5">Every 5 Minutes</SelectItem>
                        <SelectItem value="60">Every 1 Hour</SelectItem>
                        <SelectItem value="360">Every 6 Hours</SelectItem>
                        <SelectItem value="720">Every 12 Hours</SelectItem>
                        <SelectItem value="1440">Daily (Every 24 Hours)</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground mt-1">
                      {syncConfig.interval > 0
                        ? `Data will automatically sync every ${syncConfig.interval < 60 ? `${syncConfig.interval} minutes` : `${syncConfig.interval / 60} hours`} while this page is open.`
                        : "Data will only sync when you click the button above."}
                    </p>
                  </div>
                  {syncConfig.lastSynced && (
                    <div className="mt-2 text-xs text-slate-500 flex items-center gap-1">
                      <History className="h-3 w-3" />
                      Last Synced: {new Date(syncConfig.lastSynced).toLocaleString()}
                    </div>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-lg border-border/70">
          <CardHeader>
            <CardTitle className="text-base">Schema &amp; Supported Column Aliases</CardTitle>
            <CardDescription>
              Automatic column mapping supports Shopify, WooCommerce, Amazon, and custom CSV exports.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5 text-sm">
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Required Columns
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="rounded-md border border-border/60 bg-muted/25 p-3 space-y-1">
                  <code className="font-mono text-xs font-semibold text-primary">date</code>
                  <p className="text-xs text-muted-foreground">Aliases: order_date, timestamp, created_at</p>
                </div>
                <div className="rounded-md border border-border/60 bg-muted/25 p-3 space-y-1">
                  <code className="font-mono text-xs font-semibold text-primary">sales</code>
                  <p className="text-xs text-muted-foreground">Aliases: qty, units_sold, quantity</p>
                </div>
                <div className="rounded-md border border-border/60 bg-muted/25 p-3 space-y-1">
                  <code className="font-mono text-xs font-semibold text-primary">product_id</code>
                  <p className="text-xs text-muted-foreground">Aliases: sku, item_id, product_sku</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Revenue &amp; Segmentation
                </h3>
                <ul className="space-y-1.5 text-xs text-muted-foreground">
                  <li><code className="font-mono px-1.5 py-0.5 bg-muted rounded text-foreground">revenue</code> / amount / total_sales</li>
                  <li><code className="font-mono px-1.5 py-0.5 bg-muted rounded text-foreground">unit_cost</code> &amp; <code className="font-mono px-1.5 py-0.5 bg-muted rounded text-foreground">unit_price</code></li>
                  <li><code className="font-mono px-1.5 py-0.5 bg-muted rounded text-foreground">product_category</code> &amp; <code className="font-mono px-1.5 py-0.5 bg-muted rounded text-foreground">region</code></li>
                  <li><code className="font-mono px-1.5 py-0.5 bg-muted rounded text-foreground">customer_id</code> &amp; <code className="font-mono px-1.5 py-0.5 bg-muted rounded text-foreground">payment_method</code></li>
                </ul>
              </div>
              <div className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Inventory &amp; Promotions
                </h3>
                <ul className="space-y-1.5 text-xs text-muted-foreground">
                  <li><code className="font-mono px-1.5 py-0.5 bg-muted rounded text-foreground">stock_level</code> — current units on hand</li>
                  <li><code className="font-mono px-1.5 py-0.5 bg-muted rounded text-foreground">reorder_point</code> — low-stock threshold</li>
                  <li><code className="font-mono px-1.5 py-0.5 bg-muted rounded text-foreground">promotion_id</code> — campaign tag for lift tracking</li>
                </ul>
              </div>
            </div>

            <div className="rounded-md border border-border/60 bg-muted/20 p-3 text-xs text-muted-foreground">
              Currency symbols (<code className="font-mono">$</code>, <code className="font-mono">₹</code>, <code className="font-mono">€</code>, <code className="font-mono">£</code>), thousand separators, and ISO/DD-MM-YYYY/MM-DD-YYYY dates are normalized automatically on import.
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-lg border-border/70">
          <CardHeader>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-md border border-border bg-muted/40 text-muted-foreground">
                <History className="h-4 w-4" />
              </div>
              <div>
                <CardTitle className="text-base">Upload History</CardTitle>
                <CardDescription>
                  Switch back to any of your recently imported datasets.
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {currentHistory.length > 0 ? (
              <div className="space-y-4">
                {currentHistory.map((item, index) => (
                  <div key={index} className="flex items-center justify-between p-2 rounded-md border bg-muted/50">
                    <div className="flex flex-col">
                      <span className="font-semibold text-sm">{item.fileName}</span>
                      <span className="text-xs text-muted-foreground">
                        Uploaded on {format(new Date(item.uploadDate), 'MMM d, yyyy, p')} | {item.recordCount} records
                      </span>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => handleReloadHistory(item)}>
                      <RotateCw className=" h-4 w-4" />
                      Reload
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-8">No upload history yet.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

