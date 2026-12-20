'use server';
/**
 * @fileOverview This file defines a Genkit flow for generating plain-language summaries of dashboard data with actionable advice using an LLM.
 *
 * - generateBusinessInsights - A function that generates business insights from dashboard data.
 * - GenerateBusinessInsightsInput - The input type for the generateBusinessInsights function.
 * - GenerateBusinessInsightsOutput - The return type for the generateBusinessInsights function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const GenerateBusinessInsightsInputSchema = z.object({
  dashboardData: z.string().describe('The dashboard data to analyze.'),
});
export type GenerateBusinessInsightsInput = z.infer<typeof GenerateBusinessInsightsInputSchema>;

const GenerateBusinessInsightsOutputSchema = z.object({
  summary: z.string().describe('A plain-language summary of the dashboard data. Format this using Markdown.'),
  actionableAdvice: z.string().describe('Actionable advice based on the dashboard data. Format this as a Markdown list.'),
});
export type GenerateBusinessInsightsOutput = z.infer<typeof GenerateBusinessInsightsOutputSchema>;

type ParsedRow = {
  date?: string;
  sales?: number;
  revenue?: number;
  product_id?: string;
  product_category?: string;
  region?: string;
  stock_level?: number;
  reorder_point?: number;
};

function buildStatisticalInsightsFallback(rawJson: string): GenerateBusinessInsightsOutput {
  let rows: ParsedRow[] = [];
  try {
    const parsed = JSON.parse(rawJson);
    if (Array.isArray(parsed)) rows = parsed as ParsedRow[];
  } catch {
    rows = [];
  }

  if (rows.length === 0) {
    return {
      summary: 'No transaction records were available to summarize for the current filter selection.',
      actionableAdvice: '- Upload or select a dataset with at least one sales record.\n- Broaden active date, region, or category filters to inspect trends.',
    };
  }

  let totalUnits = 0;
  let totalRevenue = 0;
  const categoryRev = new Map<string, number>();
  const regionRev = new Map<string, number>();
  const skuUnits = new Map<string, number>();
  const lowStockSkus = new Set<string>();

  for (const row of rows) {
    const units = Number(row.sales) || 0;
    const rev = Number(row.revenue) || 0;
    totalUnits += units;
    totalRevenue += rev;

    if (row.product_category && row.product_category !== 'N/A') {
      categoryRev.set(row.product_category, (categoryRev.get(row.product_category) || 0) + rev);
    }
    if (row.region && row.region !== 'N/A') {
      regionRev.set(row.region, (regionRev.get(row.region) || 0) + rev);
    }
    if (row.product_id) {
      skuUnits.set(row.product_id, (skuUnits.get(row.product_id) || 0) + units);
      if (row.stock_level !== undefined && row.stock_level <= (row.reorder_point ?? 30)) {
        lowStockSkus.add(row.product_id);
      }
    }
  }

  const topEntry = (m: Map<string, number>) =>
    Array.from(m.entries()).sort((a, b) => b[1] - a[1])[0]?.[0];

  const topCategory = topEntry(categoryRev);
  const topRegion = topEntry(regionRev);
  const topSku = topEntry(skuUnits);

  const summaryParts = [
    `Analyzed **${rows.length.toLocaleString()}** transactions totaling **${totalUnits.toLocaleString()}** units sold and **${Math.round(totalRevenue).toLocaleString()}** in recorded revenue.`,
  ];
  if (topCategory || topRegion) {
    summaryParts.push(
      `Performance is led by ${topCategory ? `**${topCategory}**` : 'your top category'}${topRegion ? ` in **${topRegion}**` : ''}.`
    );
  }

  const advice: string[] = [];
  if (topSku) {
    advice.push(`- Prioritize inventory allocation for **${topSku}**, your highest-volume SKU in this period.`);
  }
  if (lowStockSkus.size > 0) {
    const sample = Array.from(lowStockSkus).slice(0, 3).join(', ');
    advice.push(`- Review restock orders for **${lowStockSkus.size}** low-stock SKU(s) (${sample}) on the Inventory page.`);
  }
  if (topCategory) {
    advice.push(`- Run targeted promotions or bundle offers around **${topCategory}** to compound momentum.`);
  }
  advice.push('- Generate a demand forecast in **AI Forecasting** to plan upcoming replenishment windows.');

  return {
    summary: summaryParts.join(' '),
    actionableAdvice: advice.join('\n'),
  };
}

export async function generateBusinessInsights(input: GenerateBusinessInsightsInput): Promise<GenerateBusinessInsightsOutput> {
  try {
    return await generateBusinessInsightsFlow(input);
  } catch (error) {
    console.warn('AI insights unavailable, returning data-driven summary fallback:', error);
    return buildStatisticalInsightsFallback(input.dashboardData);
  }
}

const prompt = ai.definePrompt({
  name: 'generateBusinessInsightsPrompt',
  input: {schema: GenerateBusinessInsightsInputSchema},
  output: {schema: GenerateBusinessInsightsOutputSchema},
  prompt: `You are a professional business analyst. Analyze the following dashboard data and provide a concise, plain-language summary and a list of actionable advice.

Use Markdown for formatting. For the actionable advice, use a bulleted list.

Dashboard Data: {{{dashboardData}}}
`,
});

const generateBusinessInsightsFlow = ai.defineFlow(
  {
    name: 'generateBusinessInsightsFlow',
    inputSchema: GenerateBusinessInsightsInputSchema,
    outputSchema: GenerateBusinessInsightsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
