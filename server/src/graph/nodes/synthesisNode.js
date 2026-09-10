import { createChatModel, invokeWithRetry } from '../../utils/gemini.js';
import { z } from 'zod';
import { getEmitter } from '../researchGraph.js';

const synthesisSchema = z.object({
  dimensionScores: z.object({
    financialHealth: z.object({
      score: z.number().min(0).max(10),
      weight: z.number(),
      weightedScore: z.number(),
      justification: z.string(),
      node: z.string(),
    }),
    growthMomentum: z.object({
      score: z.number().min(0).max(10),
      weight: z.number(),
      weightedScore: z.number(),
      justification: z.string(),
      node: z.string(),
    }),
    marketPosition: z.object({
      score: z.number().min(0).max(10),
      weight: z.number(),
      weightedScore: z.number(),
      justification: z.string(),
      node: z.string(),
    }),
    sentiment: z.object({
      score: z.number().min(0).max(10),
      weight: z.number(),
      weightedScore: z.number(),
      justification: z.string(),
      node: z.string(),
    }),
    riskFactors: z.object({
      score: z.number().min(0).max(10),
      weight: z.number(),
      weightedScore: z.number(),
      justification: z.string(),
      node: z.string(),
    }),
  }),
  weightedTotal: z.number().min(0).max(10).describe('Weighted average of all dimension scores'),
  summary: z.string().describe('2-3 sentence synthesis of the investment picture'),
  keyStrengths: z.array(z.string()).min(2).max(4),
  keyWeaknesses: z.array(z.string()).min(2).max(4),
  preliminaryVerdict: z.enum(['INVEST', 'WATCH', 'PASS']).describe('Based on weighted total and thresholds'),
});

/**
 * SCORING RUBRIC:
 * ┌───────────────────┬────────┬─────────────────────────────────────┐
 * │ Dimension         │ Weight │ Source Node                          │
 * ├───────────────────┼────────┼─────────────────────────────────────┤
 * │ Financial Health  │  25%   │ financialsNode (financialHealthScore) │
 * │ Growth Momentum   │  20%   │ financialsNode (growthMomentumScore)  │
 * │ Market Position   │  20%   │ competitiveNode (marketPositionScore) │
 * │ Sentiment & News  │  15%   │ newsNode (sentimentScore)             │
 * │ Risk Factors      │  20%   │ riskNode (invertedScore)              │
 * └───────────────────┴────────┴─────────────────────────────────────┘
 *
 * VERDICT THRESHOLDS:
 * weightedTotal >= 6.5  → INVEST
 * weightedTotal >= 4.5  → WATCH
 * weightedTotal < 4.5   → PASS
 */
export async function synthesisNode(state) {
  const emit = getEmitter(state.requestId);

  emit('node_start', { node: 'synthesis', message: 'Applying weighted scoring rubric...' });

  const { financialsResult, newsResult, competitiveResult, riskResult } = state;

  // Apply weighted rubric
  const WEIGHTS = {
    financialHealth: 0.25,
    growthMomentum: 0.20,
    marketPosition: 0.20,
    sentiment: 0.15,
    riskFactors: 0.20,
  };

  const scores = {
    financialHealth: financialsResult?.financialHealthScore ?? 5,
    growthMomentum: financialsResult?.growthMomentumScore ?? 5,
    marketPosition: competitiveResult?.marketPositionScore ?? 5,
    sentiment: newsResult?.sentimentScore ?? 5,
    riskFactors: riskResult?.invertedScore ?? 5, // inverted: safer = higher score
  };

  const weightedTotal = Object.entries(WEIGHTS).reduce((total, [dim, weight]) => {
    return total + scores[dim] * weight;
  }, 0);

  const preliminaryVerdict = weightedTotal >= 6.5 ? 'INVEST' : weightedTotal >= 4.5 ? 'WATCH' : 'PASS';

  const dimensionScores = {
    financialHealth: {
      score: scores.financialHealth,
      weight: WEIGHTS.financialHealth,
      weightedScore: parseFloat((scores.financialHealth * WEIGHTS.financialHealth).toFixed(3)),
      justification: financialsResult?.financialHealthJustification || 'No data',
      node: 'financials',
    },
    growthMomentum: {
      score: scores.growthMomentum,
      weight: WEIGHTS.growthMomentum,
      weightedScore: parseFloat((scores.growthMomentum * WEIGHTS.growthMomentum).toFixed(3)),
      justification: financialsResult?.growthMomentumJustification || 'No data',
      node: 'financials',
    },
    marketPosition: {
      score: scores.marketPosition,
      weight: WEIGHTS.marketPosition,
      weightedScore: parseFloat((scores.marketPosition * WEIGHTS.marketPosition).toFixed(3)),
      justification: competitiveResult?.marketPositionJustification || 'No data',
      node: 'competitive',
    },
    sentiment: {
      score: scores.sentiment,
      weight: WEIGHTS.sentiment,
      weightedScore: parseFloat((scores.sentiment * WEIGHTS.sentiment).toFixed(3)),
      justification: newsResult?.sentimentJustification || 'No data',
      node: 'news',
    },
    riskFactors: {
      score: scores.riskFactors,
      weight: WEIGHTS.riskFactors,
      weightedScore: parseFloat((scores.riskFactors * WEIGHTS.riskFactors).toFixed(3)),
      justification: riskResult?.riskJustification || 'No data',
      node: 'risk',
    },
  };

  // Use Gemini to write a synthesis narrative
  const llm = createChatModel({
    temperature: 0.3,
  });

  const synthesisPrompt = `You are synthesizing an investment analysis for ${state.fullName} (${state.ticker}).

RUBRIC SCORES:
- Financial Health: ${scores.financialHealth}/10 (weight: 25%) → weighted: ${dimensionScores.financialHealth.weightedScore}
- Growth Momentum: ${scores.growthMomentum}/10 (weight: 20%) → weighted: ${dimensionScores.growthMomentum.weightedScore}
- Market Position: ${scores.marketPosition}/10 (weight: 20%) → weighted: ${dimensionScores.marketPosition.weightedScore}
- Sentiment & News: ${scores.sentiment}/10 (weight: 15%) → weighted: ${dimensionScores.sentiment.weightedScore}
- Risk Factors: ${scores.riskFactors}/10 (weight: 20%, inverted) → weighted: ${dimensionScores.riskFactors.weightedScore}

WEIGHTED TOTAL: ${weightedTotal.toFixed(2)}/10
PRELIMINARY VERDICT: ${preliminaryVerdict} (thresholds: ≥6.5=INVEST, 4.5-6.4=WATCH, <4.5=PASS)

Key financial metrics: ${JSON.stringify(financialsResult?.keyMetrics || {})}
Competitive moat: ${competitiveResult?.moatType || 'unknown'}
Overall sentiment: ${newsResult?.overallSentiment || 'unknown'}
Risk level: ${riskResult?.riskLevel || 'unknown'}
Red flags: ${riskResult?.redFlags?.length || 0} flagged

Write a 2-3 sentence synthesis summary, 2-4 key strengths, and 2-4 key weaknesses. Be direct and analytical.`;

  try {
    const structuredLlm = llm.withStructuredOutput(synthesisSchema);
    const result = await invokeWithRetry(structuredLlm, synthesisPrompt);

    const finalSynthesis = {
      dimensionScores: result.dimensionScores || dimensionScores,
      weightedTotal: parseFloat(weightedTotal.toFixed(2)),
      summary: result.summary,
      keyStrengths: result.keyStrengths,
      keyWeaknesses: result.keyWeaknesses,
      preliminaryVerdict,
      rubricWeights: WEIGHTS,
      verdictThresholds: { INVEST: 6.5, WATCH: 4.5 },
    };

    emit('node_complete', {
      node: 'synthesis',
      weightedTotal: finalSynthesis.weightedTotal,
      preliminaryVerdict,
      dimensionScores: finalSynthesis.dimensionScores,
    });

    return { synthesisResult: finalSynthesis };
  } catch (error) {
    console.error('[Synthesis Node] Error:', error.message);
    emit('node_error', { node: 'synthesis', error: error.message });

    const fallbackSynthesis = {
      dimensionScores,
      weightedTotal: parseFloat(weightedTotal.toFixed(2)),
      summary: `${state.fullName} scores ${weightedTotal.toFixed(2)}/10 on the investment rubric — ${preliminaryVerdict}.`,
      keyStrengths: ['Scores computed from research data'],
      keyWeaknesses: ['Narrative synthesis unavailable'],
      preliminaryVerdict,
      rubricWeights: WEIGHTS,
      verdictThresholds: { INVEST: 6.5, WATCH: 4.5 },
    };

    emit('node_complete', {
      node: 'synthesis',
      weightedTotal: fallbackSynthesis.weightedTotal,
      preliminaryVerdict,
    });

    return { synthesisResult: fallbackSynthesis, errors: [`synthesis LLM error: ${error.message}`] };
  }
}
