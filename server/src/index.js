import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import researchRoutes from './routes/research.js';

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());

// Routes
app.use('/api', researchRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'AI Investment Research Agent',
    timestamp: new Date().toISOString(),
    env: {
      gemini: !!process.env.GEMINI_API_KEY,
      newsApi: !!process.env.NEWS_API_KEY,
      alphaVantage: !!process.env.ALPHA_VANTAGE_KEY,
    }
  });
});

app.listen(PORT, () => {
  console.log(`\n🚀 AI Investment Agent Server running on http://localhost:${PORT}`);
  console.log(`📊 API Keys loaded:`);
  console.log(`   Gemini:        ${process.env.GEMINI_API_KEY ? '✅' : '❌ (required!)'}`);
  console.log(`   NewsAPI:       ${process.env.NEWS_API_KEY ? '✅' : '⚠️  (optional — using LLM fallback)'}`);
  console.log(`   Alpha Vantage: ${process.env.ALPHA_VANTAGE_KEY ? '✅' : '⚠️  (optional — using Yahoo Finance)'}`);
  console.log('');
});

export default app;
