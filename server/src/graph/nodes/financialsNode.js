import { createChatModel, invokeWithRetry } from '../../utils/gemini.js';
import { z } from 'zod';
import { getEmitter } from '../researchGraph.js';
import { fetchYahooFinanceData } from '../../services/yahooFinance.js';
import { fetchAlphaVantageOverview } from '../../services/alphaVantage.js';

const financialsSchema = z.object({
  financialHealthScore: z.number().min(0).max(10).describe('Score 0-10 for financial health (revenue, margins, debt)'),
  growthMomentumScore: z.number().min(0).max(10).describe('Score 0-10 for growth momentum (YoY growth, guidance, expansion)'),
  financialHealthJustification: z.string().describe('One-line justification for financial health score'),
  growthMomentumJustification: z.string().describe('One-line justification for growth momentum score'),
  claims: z.array(z.object({
    claim: z.string().describe('Specific factual claim about the company finances'),
    evidence: z.string().describe('Evidence or data point supporting the claim'),
    source_url: z.string().describe('Source URL or "llm-knowledge" if from model knowledge'),
    confidence: z.number().min(0).max(1).describe('Confidence level 0-1'),
  })).min(3).max(6),
  keyMetrics: z.object({
    revenueGrowth: z.string().describe('Revenue growth rate or estimate'),
    grossMargin: z.string().describe('Gross margin percentage or estimate'),
    debtLevel: z.string().describe('Debt situation description (low/medium/high/critical)'),
    cashPosition: z.string().describe('Cash/liquidity situation description'),
    profitability: z.string().describe('Profitability status description'),
  }),
  dataAvailable: z.boolean().describe('Whether real financial data was available'),
  dataSources: z.array(z.string()).describe('List of data sources used'),
});

/**
 * Financials Node — Evaluates financial health and growth momentum.
 * Fetches real data from Yahoo Finance and Alpha Vantage, then uses
 * Gemini to score and analyze the financial picture.
 * Scores: Financial Health (25%) + Growth Momentum (20%)
 */
export async function financialsNode(state) {
  const emit = getEmitter(state.requestId);

  emit('node_start', { node: 'financials', message: 'Fetching financial data...' });

  const llm = createChatModel({
    temperature: 0.2,
  });

  // Fetch real financial data in parallel
  const [yahooData, alphaData] = await Promise.all([
    fetchYahooFinanceData(state.ticker),
    fetchAlphaVantageOverview(state.ticker),
  ]);

  const dataAvailable = yahooData.available || alphaData.available;

  // Build context for LLM analysis
  let financialContext = `Analyzing financial health and growth momentum for: ${state.fullName} (${state.ticker})\n`;
  financialContext += `Sector: ${state.sector} | Industry: ${state.industry}\n\n`;

  if (yahooData.available) {
    const d = yahooData.data;
    financialContext += `=== YAHOO FINANCE DATA (Live) ===\n`;
    financialContext += `Current Price: ${d.currency} ${d.currentPrice ?? 'N/A'}\n`;
    financialContext += `Market Cap: ${d.marketCapFormatted}\n`;
    financialContext += `P/E Ratio (Trailing): ${d.trailingPE?.toFixed(2) ?? 'N/A'}\n`;
    financialContext += `P/E Ratio (Forward): ${d.forwardPE?.toFixed(2) ?? 'N/A'}\n`;
    financialContext += `Revenue Growth (YoY): ${d.revenueGrowthPct}\n`;
    financialContext += `Gross Margins: ${d.grossMarginsPct}\n`;
    financialContext += `Operating Margins: ${d.operatingMarginsPct}\n`;
    financialContext += `Return on Equity: ${d.returnOnEquityPct}\n`;
    financialContext += `Debt to Equity: ${d.debtToEquity?.toFixed(2) ?? 'N/A'}\n`;
    financialContext += `Free Cash Flow: ${formatLargeNumber(d.freeCashflow)}\n`;
    financialContext += `Current Ratio: ${d.currentRatio?.toFixed(2) ?? 'N/A'}\n`;
    financialContext += `Quick Ratio: ${d.quickRatio?.toFixed(2) ?? 'N/A'}\n`;
    financialContext += `52-Week Range: ${d['52WeekLow'] ?? 'N/A'} - ${d['52WeekHigh'] ?? 'N/A'}\n`;
    financialContext += `Analyst Target (Mean): ${d.currency} ${d.targetMeanPrice ?? 'N/A'}\n`;
    financialContext += `Quarterly Earnings Growth YoY: ${d.earningsQuarterlyGrowth ? `${(d.earningsQuarterlyGrowth * 100).toFixed(1)}%` : 'N/A'}\n`;
    financialContext += `Source: ${yahooData.source_url}\n\n`;
  }

  if (alphaData.available) {
    const d = alphaData.data;
    financialContext += `=== ALPHA VANTAGE DATA ===\n`;
    financialContext += `Profit Margin: ${d.profitMargin ? `${(parseFloat(d.profitMargin) * 100).toFixed(1)}%` : 'N/A'}\n`;
    financialContext += `Revenue (TTM): ${formatLargeNumber(parseFloat(d.revenueTTM))}\n`;
    financialContext += `Quarterly Revenue Growth (YoY): ${d.quarterlyRevenueGrowthYOY ? `${(parseFloat(d.quarterlyRevenueGrowthYOY) * 100).toFixed(1)}%` : 'N/A'}\n`;
    financialContext += `EPS: ${d.eps}\n`;
    financialContext += `Beta: ${d.beta}\n\n`;
  }

  if (!dataAvailable) {
    financialContext += `=== NO LIVE DATA AVAILABLE ===\n`;
    financialContext += `Please use your training knowledge to assess this company's financial health.\n`;
    financialContext += `Clearly indicate that analysis is based on LLM knowledge, not live data.\n\n`;
  }

  const prompt = `${financialContext}
Based on the data above (or your training knowledge if no live data), provide a structured financial analysis with:
1. A Financial Health Score (0-10): evaluating revenue, margins, debt levels, and cash position
   - 8-10: Excellent financials, strong margins, minimal debt
   - 6-7: Good financials with some concerns
   - 4-5: Mixed financials, some risks
   - 2-3: Weak financials, significant concerns
   - 0-1: Critical financial distress

2. A Growth Momentum Score (0-10): evaluating YoY growth, guidance signals, expansion
   - 8-10: Strong growth acceleration, positive guidance
   - 6-7: Solid growth, steady expansion
   - 4-5: Modest growth or growth deceleration
   - 2-3: Stagnant or declining growth
   - 0-1: Significant growth contraction

For each claim, provide the source URL from the data above where available, or "llm-knowledge" if derived from model training.`;

  try {
    const structuredLlm = llm.withStructuredOutput(financialsSchema);
    const result = await invokeWithRetry(structuredLlm, prompt);

    emit('node_complete', {
      node: 'financials',
      scores: {
        financialHealth: result.financialHealthScore,
        growthMomentum: result.growthMomentumScore,
      },
      claims: result.claims,
      keyMetrics: result.keyMetrics,
      dataAvailable,
    });

    return {
      financialsResult: {
        financialHealthScore: result.financialHealthScore,
        growthMomentumScore: result.growthMomentumScore,
        financialHealthJustification: result.financialHealthJustification,
        growthMomentumJustification: result.growthMomentumJustification,
        claims: result.claims,
        keyMetrics: result.keyMetrics,
        dataAvailable,
        dataSources: result.dataSources,
        rawData: {
          yahoo: yahooData.available ? yahooData.data : null,
          alpha: alphaData.available ? alphaData.data : null,
        }
      }
    };
  } catch (error) {
    console.error('[Financials Node] LLM Error:', error.message);
    emit('node_error', { node: 'financials', error: error.message });

    return {
      financialsResult: {
        financialHealthScore: 5,
        growthMomentumScore: 5,
        financialHealthJustification: 'Analysis unavailable due to error',
        growthMomentumJustification: 'Analysis unavailable due to error',
        claims: [{ claim: 'Financial analysis failed', evidence: error.message, source_url: 'system', confidence: 0 }],
        keyMetrics: { revenueGrowth: 'N/A', grossMargin: 'N/A', debtLevel: 'N/A', cashPosition: 'N/A', profitability: 'N/A' },
        dataAvailable: false,
        dataSources: [],
        rawData: null,
      },
      errors: [`financials node error: ${error.message}`],
    };
  }
}

function formatLargeNumber(value) {
  if (!value || isNaN(value)) return 'N/A';
  if (value >= 1e12) return `$${(value / 1e12).toFixed(2)}T`;
  if (value >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
  if (value >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
  return `$${value.toLocaleString()}`;
}
