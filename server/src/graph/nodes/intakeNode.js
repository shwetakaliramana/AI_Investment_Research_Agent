import { createChatModel, invokeWithRetry } from '../../utils/gemini.js';
import { z } from 'zod';
import { getEmitter } from '../researchGraph.js';

const intakeSchema = z.object({
  ticker: z.string().describe('Stock ticker symbol (e.g., AAPL, TSLA, RELIANCE.NS)'),
  exchange: z.string().describe('Stock exchange (e.g., NASDAQ, NYSE, NSE, BSE)'),
  fullName: z.string().describe('Full official company name'),
  sector: z.string().describe('Business sector (e.g., Technology, Healthcare, Energy)'),
  industry: z.string().describe('Specific industry (e.g., Consumer Electronics, Semiconductors)'),
  description: z.string().describe('2-3 sentence description of what the company does'),
  isPublic: z.boolean().describe('Whether the company is publicly traded'),
  country: z.string().describe('Country where the company is headquartered'),
  marketType: z.enum(['US', 'INTERNATIONAL', 'UNKNOWN']).describe('Market type for data source selection'),
});

/**
 * Intake Node — Disambiguates company name and resolves ticker/sector.
 * Uses Gemini LLM knowledge to identify the company.
 */
export async function intakeNode(state) {
  const emit = getEmitter(state.requestId);
  const llm = createChatModel({
    temperature: 0.1,
  });

  emit('node_start', { node: 'intake', message: 'Identifying company and resolving ticker...' });

  try {
    const structuredLlm = llm.withStructuredOutput(intakeSchema);
    const result = await invokeWithRetry(
      structuredLlm,
      `You are a financial data specialist. The user wants to research this company: "${state.companyName}"
      
      Resolve this to a publicly traded company:
      1. Determine the most likely stock ticker symbol (including exchange suffix like .NS for Indian NSE stocks, .L for London, etc.)
      2. If it's an Indian company, use the NSE ticker with .NS suffix (e.g., RELIANCE.NS, TCS.NS, INFY.NS)
      3. Return comprehensive metadata about the company
      4. If the company is not publicly traded, still provide what information you know
      
      Be precise and accurate with the ticker symbol.`
    );

    emit('node_complete', {
      node: 'intake',
      ticker: result.ticker,
      exchange: result.exchange,
      fullName: result.fullName,
      sector: result.sector,
      industry: result.industry,
      country: result.country,
      description: result.description,
    });

    return {
      ticker: result.ticker,
      exchange: result.exchange,
      fullName: result.fullName,
      sector: result.sector,
      industry: result.industry,
      companyDescription: result.description,
      isPublic: result.isPublic,
      country: result.country,
      marketType: result.marketType,
    };
  } catch (error) {
    console.error('[Intake Node] Error:', error.message);
    emit('node_error', { node: 'intake', error: error.message });

    // Graceful fallback
    const fallbackTicker = state.companyName.toUpperCase().replace(/\s+/g, '');
    return {
      ticker: fallbackTicker,
      exchange: 'UNKNOWN',
      fullName: state.companyName,
      sector: 'Unknown',
      industry: 'Unknown',
      companyDescription: `Research target: ${state.companyName}`,
      isPublic: true,
      country: 'Unknown',
      marketType: 'UNKNOWN',
      errors: [`Intake node failed: ${error.message}`],
    };
  }
}
