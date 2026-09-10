import { useState, useCallback } from 'react';
import Header from './components/Header.jsx';
import SearchBar from './components/SearchBar.jsx';
import ResearchPipeline from './components/ResearchPipeline.jsx';
import VerdictCard from './components/VerdictCard.jsx';
import ScoringRubric from './components/ScoringRubric.jsx';
import DevilsAdvocate from './components/DevilsAdvocate.jsx';

const INITIAL_STATE = {
  status: 'idle', // idle | searching | complete | error
  company: null,
  nodes: {
    intake: { status: 'idle', message: '', data: null },
    financials: { status: 'idle', message: '', data: null, score: null, claims: [] },
    news: { status: 'idle', message: '', data: null, score: null, claims: [] },
    competitive: { status: 'idle', message: '', data: null, score: null, claims: [] },
    risk: { status: 'idle', message: '', data: null, score: null, claims: [] },
    synthesis: { status: 'idle', message: '', data: null },
    devilsAdvocate: { status: 'idle', message: '', data: null },
    verdict: { status: 'idle', message: '', data: null },
  },
  synthesis: null,
  devilsAdvocate: null,
  verdict: null,
  error: null,
};

export default function App() {
  const [state, setState] = useState(INITIAL_STATE);

  const updateNode = useCallback((nodeName, updates) => {
    setState(prev => ({
      ...prev,
      nodes: {
        ...prev.nodes,
        [nodeName]: { ...prev.nodes[nodeName], ...updates },
      }
    }));
  }, []);

  const handleResearch = useCallback((companyName) => {
    // Reset state
    setState({
      ...INITIAL_STATE,
      status: 'searching',
      company: companyName,
    });

    const url = `/api/research?company=${encodeURIComponent(companyName)}`;
    const eventSource = new EventSource(url);

    eventSource.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        handleSSEEvent(data);
      } catch (err) {
        console.error('SSE parse error:', err);
      }
    };

    eventSource.onerror = () => {
      eventSource.close();
      setState(prev => ({
        ...prev,
        status: 'error',
        error: 'Connection to research server lost. Please ensure the server is running.',
      }));
    };

    function handleSSEEvent(data) {
      switch (data.event) {
        case 'status':
          break;

        case 'phase_start':
          // Research phase starting — set all 4 nodes to 'running' momentarily
          break;

        case 'node_start': {
          const { node, message } = data;
          setState(prev => ({
            ...prev,
            nodes: {
              ...prev.nodes,
              [node]: { ...prev.nodes[node], status: 'running', message: message || 'Processing...' },
            }
          }));
          break;
        }

        case 'node_complete': {
          const { node, ...nodeData } = data;
          setState(prev => ({
            ...prev,
            nodes: {
              ...prev.nodes,
              [node]: {
                ...prev.nodes[node],
                status: 'complete',
                message: 'Complete',
                data: nodeData,
                score: nodeData.score ?? nodeData.scores ?? null,
                claims: nodeData.claims || [],
              },
            }
          }));
          break;
        }

        case 'node_error': {
          const { node, error } = data;
          setState(prev => ({
            ...prev,
            nodes: {
              ...prev.nodes,
              [node]: { ...prev.nodes[node], status: 'error', message: error },
            }
          }));
          break;
        }

        case 'phase_complete':
          break;

        case 'verdict': {
          setState(prev => ({
            ...prev,
            verdict: data,
          }));
          break;
        }

        case 'done': {
          eventSource.close();
          setState(prev => ({
            ...prev,
            status: 'complete',
          }));
          break;
        }

        case 'error': {
          setState(prev => ({
            ...prev,
            status: 'error',
            error: data.message,
          }));
          break;
        }
      }
    }

    return () => eventSource.close();
  }, []);

  const isSearching = state.status === 'searching';
  const isComplete = state.status === 'complete';
  const hasResults = isSearching || isComplete;

  // Get synthesis data from synthesis node
  const synthesisData = state.nodes.synthesis?.data;
  const devilsAdvocateData = state.nodes.devilsAdvocate?.data;
  const intakeData = state.nodes.intake?.data;

  return (
    <div className="app-container">
      <Header />
      <main className="main-content">

        {/* Hero + Search */}
        <section className="hero-section">
          <div className="hero-eyebrow">
            LangGraph · Multi-Agent · Real-Time Research
          </div>
          <h1 className="hero-title">
            AI Investment<br />
            <span>Research Agent</span>
          </h1>
          <p className="hero-desc">
            Multi-node LangGraph pipeline that researches any company across 5 dimensions,
            applies a weighted scoring rubric, stress-tests with devil's advocate reasoning,
            and issues a traceable Invest / Watch / Pass verdict.
          </p>
          <SearchBar onSearch={handleResearch} isLoading={isSearching} />
        </section>

        {/* Error Banner */}
        {state.status === 'error' && (
          <div className="error-banner">
            <span style={{ fontSize: '1.2rem' }}>⚠</span>
            <span className="error-banner-text">{state.error}</span>
          </div>
        )}

        {/* Research Results */}
        {hasResults && (
          <>
            {/* Company Header (from intake) */}
            {intakeData && (
              <div className="company-header">
                <div className="company-header-top">
                  <div className="company-name-block">
                    <div className="company-fullname">{intakeData.fullName || state.company}</div>
                    <div className="company-meta">
                      <span className="company-ticker">{intakeData.ticker}</span>
                      {intakeData.exchange && <span className="company-exchange">{intakeData.exchange}</span>}
                      {intakeData.sector && <span className="company-sector">{intakeData.sector}</span>}
                      {intakeData.country && <span className="company-exchange">{intakeData.country}</span>}
                    </div>
                  </div>
                </div>
                {intakeData.description && (
                  <p className="company-description">{intakeData.description}</p>
                )}
              </div>
            )}

            <div className="research-layout">
              {/* LEFT: Pipeline Panel */}
              <div className="pipeline-panel card">
                <div className="card-header">
                  <div className="card-title">
                    <span>⬡</span> Research Pipeline
                  </div>
                  {isSearching && (
                    <div className="header-badge" style={{ animation: 'pulse-dot 1.5s infinite' }}>
                      LIVE
                    </div>
                  )}
                  {isComplete && (
                    <div className="header-badge">DONE</div>
                  )}
                </div>
                <div className="card-body" style={{ padding: '12px 16px' }}>
                  <ResearchPipeline nodes={state.nodes} />
                </div>
              </div>

              {/* RIGHT: Results Panel */}
              <div className="results-panel">

                {/* Verdict Card */}
                {state.verdict && (
                  <VerdictCard verdict={state.verdict} />
                )}

                {/* Scoring Rubric */}
                {synthesisData?.dimensionScores && (
                  <div className="card rubric-card">
                    <div className="card-header">
                      <div className="card-title">
                        <span>◈</span> Scoring Rubric
                      </div>
                      <span className="header-badge">5 DIMENSIONS</span>
                    </div>
                    <div className="card-body">
                      <ScoringRubric
                        dimensionScores={synthesisData.dimensionScores}
                        weightedTotal={synthesisData.weightedTotal}
                        verdict={state.verdict?.verdict}
                      />
                    </div>
                  </div>
                )}

                {/* Devil's Advocate */}
                {devilsAdvocateData && (
                  <DevilsAdvocate data={devilsAdvocateData} />
                )}

              </div>
            </div>
          </>
        )}

      </main>

      <footer className="disclaimer">
        <p>⚠ AlphaEdge is AI-generated investment research for educational purposes only.</p>
        <p>This is NOT financial advice. Always conduct your own due diligence before making investment decisions.</p>
        <p style={{ marginTop: '8px', opacity: 0.6 }}>
          Powered by LangGraph.js · Google Gemini · Yahoo Finance · NewsAPI · Alpha Vantage
        </p>
      </footer>
    </div>
  );
}
