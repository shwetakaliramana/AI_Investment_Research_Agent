import axios from 'axios';

/**
 * Fetches company overview from Alpha Vantage free tier.
 * Falls back gracefully if API key is missing.
 * Free tier: 25 req/day at alphavantage.co
 */
export async function fetchAlphaVantageOverview(ticker) {
  const apiKey = process.env.ALPHA_VANTAGE_KEY;

  if (!apiKey) {
    return {
      available: false,
      error: 'ALPHA_VANTAGE_KEY not configured — using Yahoo Finance data only',
    };
  }

  try {
    const response = await axios.get('https://www.alphavantage.co/query', {
      params: {
        function: 'OVERVIEW',
        symbol: ticker,
        apikey: apiKey,
      },
      timeout: 8000,
    });

    const data = response.data;

    // Alpha Vantage returns empty object or "Note" key when rate-limited
    if (!data.Symbol || data.Note || data.Information) {
      const msg = data.Note || data.Information || 'No data returned';
      return { available: false, error: msg };
    }

    return {
      available: true,
      source: 'Alpha Vantage',
      source_url: `https://www.alphavantage.co/`,
      data: {
        symbol: data.Symbol,
        name: data.Name,
        description: data.Description,
        sector: data.Sector,
        industry: data.Industry,
        marketCap: data.MarketCapitalization,
        peRatio: data.PERatio,
        pegRatio: data.PEGRatio,
        bookValue: data.BookValue,
        dividendYield: data.DividendYield,
        eps: data.EPS,
        revenuePerShareTTM: data.RevenuePerShareTTM,
        profitMargin: data.ProfitMargin,
        operatingMarginTTM: data.OperatingMarginTTM,
        returnOnAssetsTTM: data.ReturnOnAssetsTTM,
        returnOnEquityTTM: data.ReturnOnEquityTTM,
        revenueTTM: data.RevenueTTM,
        grossProfitTTM: data.GrossProfitTTM,
        quarterlyRevenueGrowthYOY: data.QuarterlyRevenueGrowthYOY,
        quarterlyEarningsGrowthYOY: data.QuarterlyEarningsGrowthYOY,
        analystTargetPrice: data.AnalystTargetPrice,
        week52High: data['52WeekHigh'],
        week52Low: data['52WeekLow'],
        beta: data.Beta,
      }
    };
  } catch (error) {
    console.error('[Alpha Vantage] Error:', error.message);
    return { available: false, error: error.message };
  }
}
