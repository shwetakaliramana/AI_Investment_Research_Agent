import { createChatModel, invokeWithRetry } from '../../utils/gemini.js';
import { z } from 'zod';
import { getEmitter } from '../researchGraph.js';

const competitiveSchema = z.object({
  marketPositionScore: z.number().min(0).max(10).describe('Score 0-10 for competitive position and market moat'),
  marketPositionJustification: z.string().describe('One-line justification for market position score'),
  moatType: z.enum([
    'WIDE_MOAT',
    'NARROW_MOAT',
    'NO_MOAT',
    'ERODING_MOAT',
    'EMERGING_MOAT'
  ]).describe('Type of economic moat'),
  moatDescription: z.string().describe('Description of the competitive moat or lack thereof'),
  topCompetitors: z.array(z.object({
    name: z.string(),
    threat_level: z.enum(['HIGH', 'MEDIUM', 'LOW']),
    reason: z.string(),
  })).min(2).max(5),
  competitiveAdvantages: z.array(z.string()).describe('Key competitive advantages'),
  competitiveThreats: z.array(z.string()).describe('Key competitive threats'),
  marketShareTrend: z.enum(['GAINING', 'STABLE', 'LOSING', 'UNKNOWN']),
  claims: z.array(z.object({
    claim: z.string(),
    evidence: z.string(),
    source_url: z.string(),
    confidence: z.number().min(0).max(1),
  })).min(3).max(6),
  dataSource: z.enum(['llm-derived']).describe('Always llm-derived for competitive analysis'),
});

/**
 * Competitive Landscape Node — Analyzes competitive position using Gemini LLM.
 * NOTE: This node is explicitly LLM-derived — no external API needed.
 * The JSON output clearly labels all claims as "llm-knowledge".
 * Scores: Market Position (20%)
 */
export async function competitiveNode(state) {
  const emit = getEmitter(state.requestId);

  emit('node_start', { node: 'competitive', message: 'Mapping competitive landscape...' });

  const llm = createChatModel({
    temperature: 0.3,
  });

  const prompt = `You are a competitive intelligence analyst. Provide a comprehensive competitive landscape analysis for:

Company: ${state.fullName} (${state.ticker})
Sector: ${state.sector}
Industry: ${state.industry}
Description: ${state.companyDescription}

IMPORTANT: This analysis is explicitly LLM-derived from training knowledge. Set source_url to "llm-knowledge" for all claims. Be intellectually honest about confidence levels.

Assess:
1. Market Position Score (0-10):
   - 9-10: Dominant market leader, near-unassailable position, wide moat
   - 7-8: Strong position with meaningful advantages, narrow moat
   - 5-6: Competitive but vulnerable, limited moat
   - 3-4: Weak position, significant competitive pressure
   - 0-2: Losing to competition, existential competitive threats

2. Economic Moat: What sustainable competitive advantages does it have?
   - Network effects, switching costs, cost advantages, intangible assets, efficient scale

3. Top 3-5 competitors with their threat level

4. Key advantages AND threats (be balanced and intellectually honest)

5. Market share trend: is the company gaining or losing ground?

Be specific about what makes this company's moat wide, narrow, or absent.`;

  try {
    const structuredLlm = llm.withStructuredOutput(competitiveSchema);
    const result = await invokeWithRetry(structuredLlm, prompt);

    emit('node_complete', {
      node: 'competitive',
      score: result.marketPositionScore,
      moatType: result.moatType,
      competitors: result.topCompetitors,
      claims: result.claims,
    });

    return {
      competitiveResult: {
        marketPositionScore: result.marketPositionScore,
        marketPositionJustification: result.marketPositionJustification,
        moatType: result.moatType,
        moatDescription: result.moatDescription,
        topCompetitors: result.topCompetitors,
        competitiveAdvantages: result.competitiveAdvantages,
        competitiveThreats: result.competitiveThreats,
        marketShareTrend: result.marketShareTrend,
        claims: result.claims,
        dataSource: 'llm-derived',
        disclaimer: '⚠️ Competitive analysis is LLM-derived from training data, not real-time sources.',
      }
    };
  } catch (error) {
    console.error('[Competitive Node] Error:', error.message);
    emit('node_error', { node: 'competitive', error: error.message });

    return {
      competitiveResult: {
        marketPositionScore: 5,
        marketPositionJustification: 'Analysis unavailable',
        moatType: 'NO_MOAT',
        moatDescription: 'Unable to determine',
        topCompetitors: [],
        competitiveAdvantages: [],
        competitiveThreats: [],
        marketShareTrend: 'UNKNOWN',
        claims: [],
        dataSource: 'llm-derived',
        disclaimer: '⚠️ Competitive analysis unavailable due to error.',
      },
      errors: [`competitive node error: ${error.message}`],
    };
  }
}
