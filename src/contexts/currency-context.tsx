'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

export type CurrencyCode = 'USD' | 'EUR' | 'GBP' | 'INR' | 'JPY';

type CurrencyContextType = {
    currency: CurrencyCode;
    symbol: string;
    setCurrency: (currency: CurrencyCode) => void;
    formatCurrency: (amount: number, options?: { compact?: boolean; maximumFractionDigits?: number }) => string;
};

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

export const currencyMap: Record<CurrencyCode, { locale: string; currency: string; symbol: string }> = {
    USD: { locale: 'en-US', currency: 'USD', symbol: '$' },
    EUR: { locale: 'de-DE', currency: 'EUR', symbol: '€' },
    GBP: { locale: 'en-GB', currency: 'GBP', symbol: '£' },
    INR: { locale: 'en-IN', currency: 'INR', symbol: '₹' },
    JPY: { locale: 'ja-JP', currency: 'JPY', symbol: '¥' },
};

export function formatCurrencyValue(
    amount: number,
    currencyCode: CurrencyCode = 'INR',
    options?: { compact?: boolean; maximumFractionDigits?: number }
): string {
    const entry = currencyMap[currencyCode] ?? currencyMap.INR;
    const safeAmount = Number.isFinite(amount) ? amount : 0;
    return new Intl.NumberFormat(entry.locale, {
        style: 'currency',
        currency: entry.currency,
        notation: options?.compact ? 'compact' : 'standard',
        compactDisplay: options?.compact ? 'short' : undefined,
        minimumFractionDigits: 0,
        maximumFractionDigits: options?.maximumFractionDigits ?? (options?.compact ? 1 : 2),
    }).format(safeAmount);
}

export function getCurrencySymbol(currencyCode: CurrencyCode = 'INR'): string {
    return (currencyMap[currencyCode] ?? currencyMap.INR).symbol;
}

export function CurrencyProvider({ children }: { children: React.ReactNode }) {
    const [currency, setCurrency] = useState<CurrencyCode>('INR');

    useEffect(() => {
        const readCurrency = () => {
            const savedCurrency = localStorage.getItem('app-currency') as CurrencyCode | null;
            if (savedCurrency && currencyMap[savedCurrency]) {
                setCurrency(savedCurrency);
            }
        };
        readCurrency();
        const onStorage = (e: StorageEvent) => {
            if (e.key === 'app-currency') readCurrency();
        };
        window.addEventListener('storage', onStorage);
        return () => window.removeEventListener('storage', onStorage);
    }, []);

    const updateCurrency = useCallback((newCurrency: CurrencyCode) => {
        if (!currencyMap[newCurrency]) return;
        setCurrency(newCurrency);
        localStorage.setItem('app-currency', newCurrency);
    }, []);

    const formatCurrency = useCallback(
        (amount: number, options?: { compact?: boolean; maximumFractionDigits?: number }) =>
            formatCurrencyValue(amount, currency, options),
        [currency]
    );

    const symbol = getCurrencySymbol(currency);

    return (
        <CurrencyContext.Provider value={{ currency, symbol, setCurrency: updateCurrency, formatCurrency }}>
            {children}
        </CurrencyContext.Provider>
    );
}

export const useCurrency = () => {
    const context = useContext(CurrencyContext);
    if (context === undefined) {
        throw new Error('useCurrency must be used within a CurrencyProvider');
    }
    return context;
};
