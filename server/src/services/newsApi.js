import axios from 'axios';

/**
 * Fetches news from NewsAPI free tier.
 * Falls back gracefully if API key is missing.
 * Free tier: 100 req/day at newsapi.org
 */
export async function fetchNews(companyName, ticker) {
  const apiKey = process.env.NEWS_API_KEY;

  if (!apiKey) {
    return {
      available: false,
      error: 'NEWS_API_KEY not configured — using LLM-derived sentiment',
      articles: []
    };
  }

  try {
    const query = `${companyName} OR ${ticker} stock`;
    const url = `https://newsapi.org/v2/everything`;

    const response = await axios.get(url, {
      params: {
        q: query,
        language: 'en',
        sortBy: 'relevancy',
        pageSize: 15,
        apiKey,
      },
      timeout: 8000,
    });

    const articles = (response.data.articles || []).map(article => ({
      title: article.title,
      description: article.description,
      url: article.url,
      source: article.source?.name,
      publishedAt: article.publishedAt,
      author: article.author,
    })).filter(a => a.title && !a.title.includes('[Removed]'));

    return {
      available: true,
      source: 'NewsAPI',
      totalResults: response.data.totalResults,
      articles,
    };
  } catch (error) {
    console.error('[NewsAPI] Error:', error.message);
    return {
      available: false,
      error: `NewsAPI error: ${error.message}`,
      articles: []
    };
  }
}
