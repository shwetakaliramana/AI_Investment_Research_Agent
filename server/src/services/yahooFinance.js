import YahooFinanceClass from 'yahoo-finance2';

// Suppress verbose yahoo-finance2 library notices in console
const originalLog = console.log;
console.log = function (...args) {
  const msg = args.join(' ');
  if (msg.includes('yahoo-finance-api-feedback')) {
    return;
  }
  originalLog.apply(console, args);
};

const originalWarn = console.warn;
console.warn = function (...args) {
  const msg = args.join(' ');
  if (msg.includes('expected a redirect to guce.yahoo.com')) {
    return;
  }
  originalWarn.apply(console, args);
};

const yahooFinance = typeof YahooFinanceClass === 'function' && YahooFinanceClass.prototype
  ? new YahooFinanceClass({
      logger: {
        info: () => {},
        warn: () => {},
        error: () => {},
        debug: () => {}
      }
    })
  : YahooFinanceClass;

if (typeof yahooFinance.suppressNotices === 'function') {
  yahooFinance.suppressNotices(['yahooSurvey']);
}

/**
 * Fetches financial data from Yahoo Finance (no API key required).
 * Uses the unofficial v10 quoteSummary endpoint via yahoo-finance2 package.
 */
export async function fetchYahooFinanceData(ticker) {
  try {
    const [quote, summary] = await Promise.all([
      (typeof yahooFinance.quote === 'function' 
        ? yahooFinance.quote(ticker) 
        : Promise.resolve(null)).catch(() => null),
      (typeof yahooFinance.quoteSummary === 'function' 
        ? yahooFinance.quoteSummary(ticker, {
            modules: ['financialData', 'defaultKeyStatistics', 'assetProfile', 'earnings', 'incomeStatementHistory']
          }) 
        : Promise.resolve(null)).catch(() => null),
    ]);

    if (!quote && !summary) {
      return { available: false, error: 'Yahoo Finance data unavailable for this ticker' };
    }

    const financialData = summary?.financialData || {};
    const keyStats = summary?.defaultKeyStatistics || {};
    const profile = summary?.assetProfile || {};
    const earnings = summary?.earnings || {};

    return {
      available: true,
      source: 'Yahoo Finance',
      source_url: `https://finance.yahoo.com/quote/${ticker}`,
      data: {
        ticker,
        currentPrice: quote?.regularMarketPrice ?? financialData.currentPrice?.raw,
        currency: quote?.currency || 'USD',
        marketCap: quote?.marketCap ?? null,
        marketCapFormatted: formatMarketCap(quote?.marketCap),
        trailingPE: keyStats?.trailingPE?.raw ?? null,
        forwardPE: keyStats?.forwardPE?.raw ?? null,
        priceToBook: keyStats?.priceToBook?.raw ?? null,
        totalRevenue: financialData?.totalRevenue?.raw ?? null,
        revenueGrowth: financialData?.revenueGrowth?.raw ?? null,
        revenueGrowthPct: financialData?.revenueGrowth?.raw
          ? `${(financialData.revenueGrowth.raw * 100).toFixed(1)}%`
          : 'N/A',
        grossMargins: financialData?.grossMargins?.raw ?? null,
        grossMarginsPct: financialData?.grossMargins?.raw
          ? `${(financialData.grossMargins.raw * 100).toFixed(1)}%`
          : 'N/A',
        operatingMargins: financialData?.operatingMargins?.raw ?? null,
        operatingMarginsPct: financialData?.operatingMargins?.raw
          ? `${(financialData.operatingMargins.raw * 100).toFixed(1)}%`
          : 'N/A',
        debtToEquity: financialData?.debtToEquity?.raw ?? null,
        returnOnEquity: financialData?.returnOnEquity?.raw ?? null,
        returnOnEquityPct: financialData?.returnOnEquity?.raw
          ? `${(financialData.returnOnEquity.raw * 100).toFixed(1)}%`
          : 'N/A',
        freeCashflow: financialData?.freeCashflow?.raw ?? null,
        currentRatio: financialData?.currentRatio?.raw ?? null,
        quickRatio: financialData?.quickRatio?.raw ?? null,
        targetHighPrice: financialData?.targetHighPrice?.raw ?? null,
        targetLowPrice: financialData?.targetLowPrice?.raw ?? null,
        targetMeanPrice: financialData?.targetMeanPrice?.raw ?? null,
        recommendationMean: financialData?.recommendationMean?.raw ?? null,
        numberOfAnalystOpinions: financialData?.numberOfAnalystOpinions?.raw ?? null,
        '52WeekHigh': quote?.fiftyTwoWeekHigh ?? null,
        '52WeekLow': quote?.fiftyTwoWeekLow ?? null,
        sector: profile?.sector ?? null,
        industry: profile?.industry ?? null,
        employeeCount: profile?.fullTimeEmployees ?? null,
        website: profile?.website ?? null,
        earningsQuarterlyGrowth: keyStats?.earningsQuarterlyGrowth?.raw ?? null,
        pegRatio: keyStats?.pegRatio?.raw ?? null,
      }
    };
  } catch (error) {
    console.error(`[Yahoo Finance] Error fetching ${ticker}:`, error.message);
    return { available: false, error: error.message };
  }
}

function formatMarketCap(value) {
  if (!value) return 'N/A';
  if (value >= 1e12) return `$${(value / 1e12).toFixed(2)}T`;
  if (value >= 1e9) return `$${(value / 1e9).toFixed(2)}B`;
  if (value >= 1e6) return `$${(value / 1e6).toFixed(2)}M`;
  return `$${value.toLocaleString()}`;
}
