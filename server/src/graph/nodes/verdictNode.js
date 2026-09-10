import { createChatModel, invokeWithRetry } from '../../utils/gemini.js';
import { z } from 'zod';
import { getEmitter } from '../researchGraph.js';

const verdictSchema = z.object({
  verdict: z.enum(['INVEST', 'WATCH', 'PASS']).describe('Final investment verdict'),
  confidence: z.number().min(0).max(1).describe('Confidence in the verdict (0-1)'),
  thesis: z.string().describe('One compelling paragraph investment thesis or anti-thesis'),
  oneLiner: z.string().max(250).describe('One punchy sentence summarizing the verdict'),
  timeHorizon: z.enum(['SHORT_TERM', 'MEDIUM_TERM', 'LONG_TERM', 'ANY']).describe('Recommended investment horizon'),
  keyRisksToMonitor: z.array(z.string()).min(2).max(4).describe('Key things to watch that could change the verdict'),
  catalysts: z.array(z.string()).min(1).max(3).describe('Near-term catalysts that could move the stock'),
  finalNotes: z.string().describe('Any final caveats, disclaimers, or important context'),
});

/**
 * Final Verdict Node — Synthesizes all analysis into the final Invest/Watch/Pass decision.
 * Takes weighted rubric score + devil's advocate stress test into account.
 * Final verdict may differ from preliminary if devil's advocate is very strong.
 */
export async function verdictNode(state) {
  const emit = getEmitter(state.requestId);

  emit('node_start', { node: 'verdict', message: 'Issuing final investment verdict...' });

  const llm = createChatModel({
    temperature: 0.2,
  });

  const synthesis = state.synthesisResult;
  const da = state.devilsAdvocateResult;

  const prompt = `You are the final investment committee that must issue a definitive verdict.

COMPANY: ${state.fullName} (${state.ticker}) | ${state.sector}
DESCRIPTION: ${state.companyDescription}

WEIGHTED RUBRIC SCORE: ${synthesis?.weightedTotal}/10
PRELIMINARY VERDICT: ${synthesis?.preliminaryVerdict}

SCORING BREAKDOWN:
- Financial Health (25%): ${synthesis?.dimensionScores?.financialHealth?.score}/10
- Growth Momentum (20%): ${synthesis?.dimensionScores?.growthMomentum?.score}/10
- Market Position (20%): ${synthesis?.dimensionScores?.marketPosition?.score}/10
- Sentiment & News (15%): ${synthesis?.dimensionScores?.sentiment?.score}/10
- Risk Factors (20%, inverted): ${synthesis?.dimensionScores?.riskFactors?.score}/10

KEY STRENGTHS: ${synthesis?.keyStrengths?.join('; ')}
KEY WEAKNESSES: ${synthesis?.keyWeaknesses?.join('; ')}

DEVIL'S ADVOCATE RESULT:
- Alternate Verdict Argued: ${da?.alternateVerdict}
- Confidence in Alternate: ${(da?.confidenceInAlternate * 100).toFixed(0)}%
- Core Counter-Thesis: ${da?.coreCounterThesis}
- Stress Test Result: ${da?.stressTestResult}
- Top Counter-Arguments: ${da?.counterArguments?.slice(0, 2).map(c => c.argument).join('; ') || 'None'}

VERDICT THRESHOLDS: ≥6.5 = INVEST | 4.5-6.4 = WATCH | <4.5 = PASS

Issue your final verdict. Consider whether the devil's advocate stress test should change the preliminary verdict.
If stressTestResult is FAILS, you may want to downgrade. If HOLDS strongly, maintain the preliminary verdict.

Write a compelling, direct investment thesis paragraph (not a wall of caveats).
Confidence should reflect both the rubric certainty AND the stress test result.

Add appropriate disclaimer that this is AI-generated research, not financial advice.`;

  try {
    const structuredLlm = llm.withStructuredOutput(verdictSchema);
    const result = await invokeWithRetry(structuredLlm, prompt);

    const finalVerdict = {
      verdict: result.verdict,
      confidence: result.confidence,
      confidencePct: `${(result.confidence * 100).toFixed(0)}%`,
      thesis: result.thesis,
      oneLiner: result.oneLiner,
      timeHorizon: result.timeHorizon,
      keyRisksToMonitor: result.keyRisksToMonitor,
      catalysts: result.catalysts,
      finalNotes: result.finalNotes,
      rubricScore: synthesis?.weightedTotal,
      stressTestResult: da?.stressTestResult,
      generatedAt: new Date().toISOString(),
      company: state.fullName,
      ticker: state.ticker,
    };

    emit('node_complete', {
      node: 'verdict',
      verdict: result.verdict,
      confidence: result.confidence,
      oneLiner: result.oneLiner,
    });

    emit('verdict', {
      verdict: result.verdict,
      confidence: result.confidence,
      confidencePct: finalVerdict.confidencePct,
      thesis: result.thesis,
      oneLiner: result.oneLiner,
      rubricScore: synthesis?.weightedTotal,
      company: state.fullName,
      ticker: state.ticker,
      sector: state.sector,
      timeHorizon: result.timeHorizon,
      catalysts: result.catalysts,
      keyRisksToMonitor: result.keyRisksToMonitor,
    });

    return { verdictResult: finalVerdict };
  } catch (error) {
    console.error('[Verdict Node] Error:', error.message);
    emit('node_error', { node: 'verdict', error: error.message });

    const fallbackVerdict = {
      verdict: synthesis?.preliminaryVerdict || 'WATCH',
      confidence: 0.5,
      confidencePct: '50%',
      thesis: `Based on a weighted rubric score of ${synthesis?.weightedTotal}/10, the preliminary verdict is ${synthesis?.preliminaryVerdict}. Full thesis generation failed.`,
      oneLiner: `${state.fullName}: ${synthesis?.preliminaryVerdict} (score: ${synthesis?.weightedTotal}/10)`,
      timeHorizon: 'MEDIUM_TERM',
      keyRisksToMonitor: ['Monitor for significant news developments'],
      catalysts: ['Upcoming earnings release'],
      finalNotes: 'This is AI-generated research. Not financial advice.',
      rubricScore: synthesis?.weightedTotal,
      stressTestResult: da?.stressTestResult,
      generatedAt: new Date().toISOString(),
      company: state.fullName,
      ticker: state.ticker,
    };

    emit('verdict', {
      verdict: fallbackVerdict.verdict,
      confidence: fallbackVerdict.confidence,
      confidencePct: fallbackVerdict.confidencePct,
      thesis: fallbackVerdict.thesis,
      oneLiner: fallbackVerdict.oneLiner,
      rubricScore: fallbackVerdict.rubricScore,
      company: state.fullName,
      ticker: state.ticker,
    });

    return { verdictResult: fallbackVerdict, errors: [`verdict node error: ${error.message}`] };
  }
}
