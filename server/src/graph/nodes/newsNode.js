import { createChatModel, invokeWithRetry } from '../../utils/gemini.js';
import { z } from 'zod';
import { getEmitter } from '../researchGraph.js';
import { fetchNews } from '../../services/newsApi.js';

const newsSchema = z.object({
  sentimentScore: z.number().min(0).max(10).describe('Score 0-10 for overall news sentiment and coverage quality (10 = very positive, 0 = very negative)'),
  sentimentJustification: z.string().describe('One-line justification for the sentiment score'),
  overallSentiment: z.enum(['VERY_POSITIVE', 'POSITIVE', 'NEUTRAL', 'NEGATIVE', 'VERY_NEGATIVE']).describe('Overall sentiment classification'),
  sentimentBreakdown: z.object({
    positive: z.number().describe('Percentage of positive articles (0-100)'),
    neutral: z.number().describe('Percentage of neutral articles (0-100)'),
    negative: z.number().describe('Percentage of negative articles (0-100)'),
  }),
  claims: z.array(z.object({
    claim: z.string().describe('Specific claim about news coverage or sentiment'),
    evidence: z.string().describe('Specific article headline or news item supporting the claim'),
    source_url: z.string().describe('URL of the source article, or "llm-knowledge" if inferred'),
    confidence: z.number().min(0).max(1),
  })).min(3).max(6),
  recentHeadlines: z.array(z.string()).describe('3-5 most relevant recent headlines'),
  controversies: z.array(z.string()).describe('Any notable controversies or negative coverage themes'),
  positiveSignals: z.array(z.string()).describe('Positive news signals or catalysts'),
  dataAvailable: z.boolean(),
});

/**
 * News & Sentiment Node — Fetches real news, derives sentiment via Gemini.
 * Scores: Sentiment & News (15%)
 */
export async function newsNode(state) {
  const emit = getEmitter(state.requestId);

  emit('node_start', { node: 'news', message: 'Scanning news and analyzing sentiment...' });

  const llm = createChatModel({
    temperature: 0.2,
  });

  // Fetch real news
  const newsData = await fetchNews(state.fullName || state.companyName, state.ticker);

  let newsContext = `Analyzing news coverage and market sentiment for: ${state.fullName} (${state.ticker})\n`;
  newsContext += `Sector: ${state.sector}\n\n`;

  if (newsData.available && newsData.articles.length > 0) {
    newsContext += `=== LIVE NEWS DATA (NewsAPI) ===\n`;
    newsContext += `Total results found: ${newsData.totalResults}\n`;
    newsContext += `Recent articles analyzed: ${newsData.articles.length}\n\n`;

    newsData.articles.forEach((article, i) => {
      newsContext += `[${i + 1}] "${article.title}"\n`;
      newsContext += `    Source: ${article.source} | Date: ${article.publishedAt?.split('T')[0] || 'N/A'}\n`;
      if (article.description) {
        newsContext += `    Summary: ${article.description.substring(0, 200)}...\n`;
      }
      newsContext += `    URL: ${article.url}\n\n`;
    });
  } else {
    newsContext += `=== NO LIVE NEWS DATA ===\n`;
    newsContext += `Reason: ${newsData.error}\n`;
    newsContext += `Please use your training knowledge to assess recent news coverage and market sentiment.\n`;
    newsContext += `Clearly indicate when analysis is based on LLM knowledge.\n\n`;
  }

  const prompt = `${newsContext}
Based on the news data above (or training knowledge if no live data), provide:

1. A Sentiment Score (0-10) where:
   - 9-10: Overwhelmingly positive coverage, strong catalysts
   - 7-8: Mostly positive, constructive narrative
   - 5-6: Mixed sentiment, no clear direction
   - 3-4: Mostly negative coverage, headwinds
   - 0-2: Severe negative coverage, crisis signals

2. Sentiment breakdown (% positive/neutral/negative)
3. Key claims backed by specific article headlines with source URLs
4. Identify controversies or risks visible in news
5. Positive signals or upcoming catalysts

For claims, use the actual article URLs from the news data above where available.`;

  try {
    const structuredLlm = llm.withStructuredOutput(newsSchema);
    const result = await invokeWithRetry(structuredLlm, prompt);

    emit('node_complete', {
      node: 'news',
      score: result.sentimentScore,
      overallSentiment: result.overallSentiment,
      claims: result.claims,
      recentHeadlines: result.recentHeadlines,
      dataAvailable: newsData.available,
    });

    return {
      newsResult: {
        sentimentScore: result.sentimentScore,
        sentimentJustification: result.sentimentJustification,
        overallSentiment: result.overallSentiment,
        sentimentBreakdown: result.sentimentBreakdown,
        claims: result.claims,
        recentHeadlines: result.recentHeadlines,
        controversies: result.controversies,
        positiveSignals: result.positiveSignals,
        dataAvailable: newsData.available,
        rawArticles: newsData.available ? newsData.articles.slice(0, 5) : [],
      }
    };
  } catch (error) {
    console.error('[News Node] LLM Error:', error.message);
    emit('node_error', { node: 'news', error: error.message });

    return {
      newsResult: {
        sentimentScore: 5,
        sentimentJustification: 'Analysis unavailable',
        overallSentiment: 'NEUTRAL',
        sentimentBreakdown: { positive: 33, neutral: 34, negative: 33 },
        claims: [],
        recentHeadlines: [],
        controversies: [],
        positiveSignals: [],
        dataAvailable: false,
        rawArticles: [],
      },
      errors: [`news node error: ${error.message}`],
    };
  }
}
