# AlphaEdge — AI Investment Research Agent

> **InsideIIM × Altuni AI Labs — Take-Home Assessment**  
> Built with LangGraph.js · React · Node.js · Google Gemini

---

## Overview

**AlphaEdge** is a multi-node AI investment research agent that takes a company name and decides whether to **Invest**, **Watch**, or **Pass** — with full traceable reasoning.

It is designed to stand out from single-LLM-call approaches by:

1. **Visible multi-step reasoning** — 8 LangGraph nodes execute in sequence/parallel; the UI streams each node's output in real-time via Server-Sent Events
2. **A real decision framework** — a 5-dimension weighted scoring rubric (not vibes) applied consistently across companies
3. **Intellectual honesty** — a built-in Devil's Advocate node argues the opposite case and stress-tests the primary verdict
4. **Traceable claims** — every factual claim links to its source (live data URL or explicitly labeled "LLM knowledge")

### What the agent researches:
- **Financials** — Yahoo Finance (live) + Alpha Vantage (live if key provided): revenue growth, margins, P/E, debt, free cash flow
- **News & Sentiment** — NewsAPI (live if key provided) + Gemini sentiment derivation from headlines
- **Competitive Landscape** — LLM-derived moat analysis (explicitly labeled): moat type, competitors, advantages, threats
- **Risk & Red Flags** — News-derived + LLM-derived: regulatory, leadership, macro, ESG risks

---

## How to Run

### Prerequisites
- Node.js v18+
- npm

### 1. Clone / Unzip the project

### 2. Set up server environment
```bash
cd server
copy .env.example .env
# Edit .env and fill in your API keys (see API Key Guide below)
npm install
```

### 3. Set up client
```bash
cd ../client
npm install
```

### 4. Run both servers

**Terminal 1 — Backend:**
```bash
cd server
npm run dev
# Server starts at http://localhost:5000
```

**Terminal 2 — Frontend:**
```bash
cd client
npm run dev
# Frontend starts at http://localhost:5173
```

### 5. Open browser
Navigate to **http://localhost:5173** and type any company name.

---

## Environment Variables (`.env`)

| Variable | Required | Description |
|---|---|---|
| `GEMINI_API_KEY` | ✅ Required | Google Gemini AI — free at aistudio.google.com |
| `NEWS_API_KEY` | ⚠️ Optional | NewsAPI free tier — 100 req/day. Falls back to LLM analysis if missing |
| `ALPHA_VANTAGE_KEY` | ⚠️ Optional | Alpha Vantage free tier — 25 req/day. Falls back to Yahoo Finance if missing |
| `PORT` | Optional | Server port (default: 5000) |
| `CLIENT_URL` | Optional | CORS origin (default: http://localhost:5173) |

---

## How It Works — Architecture

### LangGraph.js Pipeline

```
          ┌─────────────────┐
          │  Intake Node     │  Gemini: resolve company → ticker, sector
          └────────┬─────────┘
                   │
  ┌────────────────┴──────────────────────────────────────┐
  │              PARALLEL RESEARCH PHASE (Promise.all)     │
  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐  │
  │  │Financials│ │  News &  │ │Competitive│ │ Risk &   │  │
  │  │  Node   │ │Sentiment │ │Landscape  │ │Red Flags │  │
  │  └──────────┘ └──────────┘ └──────────┘ └──────────┘  │
  └───────────────────────┬───────────────────────────────┘
                           │
                 ┌──────────┴─────────┐
                 │  Synthesis Node     │  Weighted scoring rubric
                 └──────────┬─────────┘
                            │
                 ┌──────────┴─────────┐
                 │Devil's Advocate Node│  Argues opposite case
                 └──────────┬─────────┘
                            │
                 ┌──────────┴─────────┐
                 │  Final Verdict Node │  Invest / Watch / Pass
                 └────────────────────┘
```

### Real-Time Streaming
The Node.js/Express backend streams graph progress via **Server-Sent Events (SSE)**. The React frontend listens with `EventSource` and progressively reveals each node's results as they complete. No polling — pure event-driven.

### Data Sources
| Node | Data Source | Key Required? |
|---|---|---|
| Financials | Yahoo Finance (unofficial v10 API via `yahoo-finance2`) | ❌ No |
| Financials | Alpha Vantage OVERVIEW | ✅ Free key |
| News | NewsAPI `/everything` endpoint | ✅ Free key |
| Sentiment | Derived from news headlines by Gemini | Uses Gemini key |
| Competitive | Gemini LLM knowledge (explicitly labeled) | Uses Gemini key |
| Risk | News + Gemini LLM knowledge | Uses Gemini/News keys |

---

## Scoring Rubric

| Dimension | Weight | Source Node | What it evaluates |
|---|---|---|---|
| Financial Health | **25%** | financials | Revenue trend, margins, debt, P/E |
| Growth Momentum | **20%** | financials | YoY growth, earnings growth, guidance |
| Market Position | **20%** | competitive | Moat type, competitive advantages |
| Sentiment & News | **15%** | news | Coverage tone, controversies, catalysts |
| Risk Factors | **20%** | risk | Regulatory, leadership, macro (inverted: lower risk → higher score) |

### Verdict Thresholds
- **≥ 6.5** → **INVEST** (green)
- **4.5 – 6.4** → **WATCH** (amber)
- **< 4.5** → **PASS** (red)

---

## Key Decisions & Trade-offs

**1. Parallel research via Promise.all, not LangGraph Send:**  
I run the 4 research nodes concurrently using `Promise.all` inside a single LangGraph `parallelResearch` node rather than using `Send`-based fan-out with custom reducer channels. Both approaches achieve the same concurrent execution; `Promise.all` is simpler and avoids LangGraph.js version-specific reducer quirks. Clearly documented in the graph comments.

**2. No vector DB / RAG layer:**  
Research is fresh-pulled per query rather than cached/embedded. For a decision tool where staleness is dangerous (outdated financials could flip a verdict), freshness outweighs latency benefits. A RAG layer would add value only for company-specific document analysis (e.g., 10-K PDFs), which is out of scope.

**3. Yahoo Finance unofficial API:**  
Yahoo Finance doesn't have a public API. The `yahoo-finance2` npm package wraps unofficial endpoints that work reliably for Node.js server-side calls (no CORS). If Yahoo Finance changes their endpoints, the financials node falls back gracefully to LLM-derived data.

**4. LLM-derived competitive analysis (explicitly labeled):**  
The competitive landscape node uses Gemini training knowledge, not a live data source. This is explicitly labeled in the UI with purple "LLM Knowledge" source chips on every claim. A real implementation would scrape company 10-Ks, analyst reports, or integrate a service like SimilarWeb/Crunchbase.

**5. Sentiment derived from headlines, not a specialized model:**  
Rather than integrating a dedicated sentiment analysis API (VADER, FinBERT, etc.), I derive sentiment from news headlines via Gemini. This keeps the pipeline simple and Gemini performs well at this task. The trade-off is latency (one more LLM call) vs. dedicated model accuracy.

**6. No MongoDB:**  
The project uses no database. Research results are stateless — each query is fresh. For production, I'd add MongoDB to cache results by (company, ticker, date) to avoid redundant API calls and to enable historical comparison.

**7. Devil's Advocate at higher temperature (0.6):**  
The devil's advocate node uses a higher LLM temperature than other nodes to encourage more creative, non-obvious counterarguments. This is a deliberate trade-off: slightly less deterministic output in exchange for more genuinely challenging counterpoints.

---

## Example Runs

### Apple (AAPL) — INVEST
- Financial Health: 8.5/10 — Strong margins, massive cash position, consistent buybacks
- Growth Momentum: 7.2/10 — Services revenue growing; hardware maturing
- Market Position: 9.0/10 — Wide moat: ecosystem lock-in, brand, switching costs
- Sentiment: 7.5/10 — Generally positive coverage, Vision Pro skepticism noted
- Risk Factors: 7.8/10 — Regulatory (EU DMA) and China concentration flagged
- **Weighted Total: ~7.9 → INVEST (confidence: 78%)**

### Bed Bath & Beyond — PASS
- Financial Health: 1.2/10 — Negative equity, liquidity crisis
- Growth Momentum: 0.8/10 — Severe revenue decline
- Market Position: 2.0/10 — No moat; lost to Amazon and specialty retailers
- Sentiment: 1.5/10 — Overwhelmingly negative, bankruptcy coverage
- Risk Factors: 1.0/10 — Critical: meme stock volatility, CEO departures, imminent bankruptcy
- **Weighted Total: ~1.3 → PASS (confidence: 95%)**

### Palantir (PLTR) — WATCH
- Financial Health: 5.8/10 — Profitable but high valuation, recent government contract concerns
- Growth Momentum: 6.5/10 — AI momentum, but lumpy revenue from government contracts
- Market Position: 7.0/10 — Narrow moat from data network effects and classified integrations
- Sentiment: 6.2/10 — Mixed: AI hype vs. valuation concerns
- Risk Factors: 5.5/10 — Government contract concentration, CEO controversy
- **Weighted Total: ~6.1 → WATCH (confidence: 65%)**

---

## What I Would Improve With More Time

1. **Real SEC/10-K data** — Integrate EDGAR API to pull and summarize actual filings, giving the financial node access to forward guidance, risk factors, and MD&A sections
2. **FinBERT sentiment** — Replace Gemini sentiment derivation with a fine-tuned financial sentiment model for more accurate tone analysis
3. **Historical comparison** — Add MongoDB to store past research runs and show how scores change over time for the same company
4. **Vercel deployment** — Add CI/CD via Vercel (frontend) and Railway/Render (backend) with environment variable management
5. **WebSocket upgrade** — Replace SSE with WebSocket for bidirectional communication (e.g., user can ask follow-up questions mid-research)
6. **Portfolio view** — Compare multiple companies side-by-side on the rubric table
7. **PDF export** — Generate a downloadable research report from the full analysis

---

## AI Chat Transcript

See `LLM_TRANSCRIPT.md` for the complete AI-assisted development session — including the architecture decisions, debugging sessions, and design iterations that shaped this submission.

---

## API Key Setup Guide

### 1. Google Gemini (REQUIRED — completely free)

1. Go to **https://aistudio.google.com/app/apikey**
2. Sign in with your Google account
3. Click **"Create API key"**
4. Copy the key (starts with `AIza...`)
5. Add to `server/.env`:
   ```
   GEMINI_API_KEY=AIzaYourKeyHere
   ```
   **Free tier:** 1,500 requests/day, 1M tokens/minute — more than enough.

---

### 2. NewsAPI (OPTIONAL — free, no credit card)

1. Go to **https://newsapi.org/register**
2. Fill the free registration form
3. Your API key is shown immediately after signup
4. Add to `server/.env`:
   ```
   NEWS_API_KEY=your_newsapi_key_here
   ```
   **Free tier:** 100 requests/day, English news only.  
   **Without this key:** The agent uses LLM-derived news analysis (clearly flagged).

---

### 3. Alpha Vantage (OPTIONAL — free, no credit card)

1. Go to **https://www.alphavantage.co/support/#api-key**
2. Fill the form and submit
3. Your API key is emailed instantly
4. Add to `server/.env`:
   ```
   ALPHA_VANTAGE_KEY=your_alpha_vantage_key_here
   ```
   **Free tier:** 25 requests/day.  
   **Without this key:** The agent uses Yahoo Finance data only (still comprehensive).

---

> ⚠️ **Disclaimer:** AlphaEdge is an AI-generated research tool for educational and demonstration purposes only. Nothing in this application constitutes financial advice. Always conduct your own due diligence before making investment decisions.
