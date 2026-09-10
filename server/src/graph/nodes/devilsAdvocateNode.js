import { createChatModel, invokeWithRetry } from '../../utils/gemini.js';
import { z } from 'zod';
import { getEmitter } from '../researchGraph.js';

const devilsAdvocateSchema = z.object({
  alternateVerdict: z.enum(['INVEST', 'WATCH', 'PASS']).describe('What verdict would the devil argue for'),
  confidenceInAlternate: z.number().min(0).max(1).describe('How strong is the devil\'s case (0-1)'),
  coreCounterThesis: z.string().describe('2-3 sentence core argument against the primary verdict'),
  counterArguments: z.array(z.object({
    argument: z.string().describe('The counter-argument'),
    strength: z.enum(['STRONG', 'MODERATE', 'WEAK']).describe('How compelling this counter-argument is'),
    rebuttal: z.string().describe('How the primary thesis might rebut this argument'),
  })).min(3).max(5),
  blindSpots: z.array(z.string()).describe('Potential blind spots in the primary analysis'),
  scenarioAnalysis: z.object({
    bullCase: z.string().describe('Best case scenario description'),
    bearCase: z.string().describe('Worst case scenario description'),
    baseCase: z.string().describe('Most likely scenario description'),
  }),
  stressTestResult: z.enum(['HOLDS', 'WEAKENS', 'FAILS']).describe('Whether the primary verdict holds under stress testing'),
});

/**
 * Devil's Advocate Node — Argues the opposite of the synthesis verdict.
 * This is the most intellectually honest part of the analysis — it
 * stress-tests the primary conclusion and surfaces genuine counterpoints.
 * This is the most memorable/differentiating UI element.
 */
export async function devilsAdvocateNode(state) {
  const emit = getEmitter(state.requestId);

  emit('node_start', { node: 'devilsAdvocate', message: 'Running devil\'s advocate stress test...' });

  const llm = createChatModel({
    temperature: 0.6, // Higher temperature for more creative counter-arguments
  });

  const synthesis = state.synthesisResult;
  const primaryVerdict = synthesis?.preliminaryVerdict;

  const oppositePosition = {
    'INVEST': 'PASS or WATCH (argue against investing)',
    'WATCH': 'PASS (argue this is riskier than a WATCH suggests)',
    'PASS': 'INVEST or WATCH (argue the market is pricing in too much pessimism)',
  }[primaryVerdict] || 'the opposite position';

  const prompt = `You are a devil's advocate analyst whose job is to argue AGAINST the following investment conclusion.

PRIMARY ANALYSIS SUMMARY:
Company: ${state.fullName} (${state.ticker})
Sector: ${state.sector}
Weighted Score: ${synthesis?.weightedTotal}/10
Primary Verdict: ${primaryVerdict}
Primary Summary: ${synthesis?.summary}

DIMENSION SCORES:
- Financial Health: ${synthesis?.dimensionScores?.financialHealth?.score}/10
- Growth Momentum: ${synthesis?.dimensionScores?.growthMomentum?.score}/10
- Market Position: ${synthesis?.dimensionScores?.marketPosition?.score}/10
- Sentiment & News: ${synthesis?.dimensionScores?.sentiment?.score}/10
- Risk Factors (inverted): ${synthesis?.dimensionScores?.riskFactors?.score}/10

Key Strengths: ${synthesis?.keyStrengths?.join('; ') || 'N/A'}
Key Weaknesses: ${synthesis?.keyWeaknesses?.join('; ') || 'N/A'}

TASK: Argue convincingly FOR ${oppositePosition}.

You MUST:
1. Find genuine weaknesses in the bull/bear case, not strawmen
2. Identify what the primary analysis might have missed or underweighted
3. Surface non-obvious risks or opportunities
4. Be intellectually honest about the strength of each counter-argument
5. Provide a scenario analysis (bull/bear/base case)
6. Conclude: does the primary verdict HOLD, WEAKEN, or FAIL under stress testing?

This is not meant to be sycophantic — be genuinely critical of the primary analysis.`;

  try {
    const structuredLlm = llm.withStructuredOutput(devilsAdvocateSchema);
    const result = await invokeWithRetry(structuredLlm, prompt);

    emit('node_complete', {
      node: 'devilsAdvocate',
      alternateVerdict: result.alternateVerdict,
      confidenceInAlternate: result.confidenceInAlternate,
      stressTestResult: result.stressTestResult,
      counterArguments: result.counterArguments,
      coreCounterThesis: result.coreCounterThesis,
      blindSpots: result.blindSpots,
      scenarioAnalysis: result.scenarioAnalysis,
      primaryVerdict,
    });

    return {
      devilsAdvocateResult: {
        primaryVerdict,
        alternateVerdict: result.alternateVerdict,
        confidenceInAlternate: result.confidenceInAlternate,
        coreCounterThesis: result.coreCounterThesis,
        counterArguments: result.counterArguments,
        blindSpots: result.blindSpots,
        scenarioAnalysis: result.scenarioAnalysis,
        stressTestResult: result.stressTestResult,
      }
    };
  } catch (error) {
    console.error('[Devil\'s Advocate Node] Error:', error.message);
    emit('node_error', { node: 'devilsAdvocate', error: error.message });

    return {
      devilsAdvocateResult: {
        primaryVerdict,
        alternateVerdict: primaryVerdict === 'INVEST' ? 'PASS' : 'INVEST',
        confidenceInAlternate: 0.3,
        coreCounterThesis: 'Devil\'s advocate analysis unavailable.',
        counterArguments: [],
        blindSpots: [],
        scenarioAnalysis: { bullCase: 'N/A', bearCase: 'N/A', baseCase: 'N/A' },
        stressTestResult: 'HOLDS',
      },
      errors: [`devil's advocate node error: ${error.message}`],
    };
  }
}
