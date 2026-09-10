import { createChatModel, invokeWithRetry } from '../../utils/gemini.js';
import { z } from 'zod';
import { getEmitter } from '../researchGraph.js';

const riskSchema = z.object({
  riskScore: z.number().min(0).max(10).describe('Raw risk score 0-10 (10 = highest risk/most red flags, 0 = cleanest profile)'),
  invertedScore: z.number().min(0).max(10).describe('Inverted score (10 - riskScore) for rubric: higher = safer investment'),
  riskJustification: z.string().describe('One-line justification for risk score'),
  riskLevel: z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'MINIMAL']),
  redFlags: z.array(z.object({
    flag: z.string().describe('Description of the red flag'),
    severity: z.enum(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']),
    category: z.enum(['REGULATORY', 'LEADERSHIP', 'FINANCIAL', 'OPERATIONAL', 'MACRO', 'ESG', 'COMPETITIVE', 'LEGAL']),
  })),
  regulatoryRisks: z.array(z.string()).describe('Specific regulatory/legal risks'),
  leadershipRisks: z.array(z.string()).describe('Leadership or governance concerns'),
  macroRisks: z.array(z.string()).describe('Macro-economic or sector risks'),
  claims: z.array(z.object({
    claim: z.string(),
    evidence: z.string(),
    source_url: z.string().describe('Source URL from news if available, or "llm-knowledge"'),
    confidence: z.number().min(0).max(1),
  })).min(3).max(6),
});

/**
 * Risk & Red Flags Node — Identifies investment risks using news + Gemini.
 * Uses news data passed through state from the parallel phase.
 * Scores: Risk Factors (20%) — inverted: 10 - riskScore
 */
export async function riskNode(state) {
  const emit = getEmitter(state.requestId);

  emit('node_start', { node: 'risk', message: 'Scanning for red flags and risks...' });

  const llm = createChatModel({
    temperature: 0.2,
  });

  // Pull news data already fetched by news node (if available in shared state)
  const newsArticles = state.newsResult?.rawArticles || [];
  const controversies = state.newsResult?.controversies || [];

  let riskContext = `Performing risk analysis for: ${state.fullName} (${state.ticker})\n`;
  riskContext += `Sector: ${state.sector} | Industry: ${state.industry}\n\n`;

  if (newsArticles.length > 0) {
    riskContext += `=== NEWS-DERIVED RISK SIGNALS ===\n`;
    riskContext += `Controversies identified: ${controversies.join(', ') || 'none flagged'}\n\n`;
    riskContext += `Recent articles scanned:\n`;
    newsArticles.forEach((article, i) => {
      riskContext += `[${i + 1}] "${article.title}" — ${article.source} (${article.publishedAt?.split('T')[0] || 'N/A'})\n`;
      riskContext += `    URL: ${article.url}\n`;
    });
    riskContext += '\n';
  } else {
    riskContext += `No live news data available. Risk analysis will be LLM-derived.\n\n`;
  }

  const prompt = `${riskContext}
You are a forensic investment risk analyst. Provide a comprehensive risk assessment for this company.

Risk Score Definition (0-10, HIGHER = MORE RISKY):
- 9-10: Critical red flags — regulatory action, fraud signals, imminent failure risk
- 7-8: High risk — significant regulatory exposure, leadership instability, major legal battles
- 5-6: Medium risk — some concerns but manageable, sector-level headwinds
- 3-4: Low risk — minor concerns, well-managed downside
- 0-2: Minimal risk — exemplary governance, low macro exposure, clean profile

Also compute invertedScore = (10 - riskScore) which is used in our scoring rubric so that SAFER companies score HIGHER.

Categories to evaluate:
1. Regulatory & Legal: antitrust, GDPR, sector-specific regulations, ongoing litigation
2. Leadership & Governance: CEO stability, board composition, insider selling, succession
3. Financial Risks: debt obligations, cash burn, covenant risks, accounting red flags
4. Operational: supply chain, single-point dependencies, geographic concentration
5. Macro/Market: interest rate sensitivity, FX exposure, sector cyclicality
6. ESG: environmental liabilities, social controversies, governance failures
7. Competitive Disruption: threat of new entrants, technology disruption risk

Use actual article URLs from the news data above where available.
Label claims from training knowledge as "llm-knowledge".`;

  try {
    const structuredLlm = llm.withStructuredOutput(riskSchema);
    const result = await invokeWithRetry(structuredLlm, prompt);

    emit('node_complete', {
      node: 'risk',
      riskScore: result.riskScore,
      invertedScore: result.invertedScore,
      riskLevel: result.riskLevel,
      redFlags: result.redFlags,
      claims: result.claims,
    });

    return {
      riskResult: {
        riskScore: result.riskScore,
        invertedScore: result.invertedScore,
        riskJustification: result.riskJustification,
        riskLevel: result.riskLevel,
        redFlags: result.redFlags,
        regulatoryRisks: result.regulatoryRisks,
        leadershipRisks: result.leadershipRisks,
        macroRisks: result.macroRisks,
        claims: result.claims,
      }
    };
  } catch (error) {
    console.error('[Risk Node] Error:', error.message);
    emit('node_error', { node: 'risk', error: error.message });

    return {
      riskResult: {
        riskScore: 5,
        invertedScore: 5,
        riskJustification: 'Analysis unavailable',
        riskLevel: 'MEDIUM',
        redFlags: [],
        regulatoryRisks: [],
        leadershipRisks: [],
        macroRisks: [],
        claims: [],
      },
      errors: [`risk node error: ${error.message}`],
    };
  }
}
