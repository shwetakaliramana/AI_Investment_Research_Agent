import NodeCard from './NodeCard.jsx';

const NODE_CONFIG = [
  {
    key: 'intake',
    label: 'Intake & Disambiguation',
    icon: '◎',
    description: 'Resolves company name → ticker, sector',
    parallel: false,
  },
  {
    key: 'financials',
    label: 'Financial Research',
    icon: '▦',
    description: 'Yahoo Finance + Alpha Vantage',
    parallel: true,
  },
  {
    key: 'news',
    label: 'News & Sentiment',
    icon: '◈',
    description: 'NewsAPI + Gemini sentiment analysis',
    parallel: true,
  },
  {
    key: 'competitive',
    label: 'Competitive Landscape',
    icon: '⬡',
    description: 'Market moat, competitors (LLM-derived)',
    parallel: true,
  },
  {
    key: 'risk',
    label: 'Risk & Red Flags',
    icon: '⚑',
    description: 'Regulatory, leadership, macro risks',
    parallel: true,
  },
  {
    key: 'synthesis',
    label: 'Synthesis & Scoring',
    icon: '◉',
    description: 'Weighted rubric: 5 dimensions',
    parallel: false,
  },
  {
    key: 'devilsAdvocate',
    label: "Devil's Advocate",
    icon: '⚔',
    description: 'Stress-tests primary verdict',
    parallel: false,
  },
  {
    key: 'verdict',
    label: 'Final Verdict',
    icon: '★',
    description: 'Invest / Watch / Pass + confidence',
    parallel: false,
  },
];

export default function ResearchPipeline({ nodes }) {
  const parallelNodes = NODE_CONFIG.filter(n => n.parallel);
  const allParallelDone = parallelNodes.every(n => nodes[n.key]?.status === 'complete');
  const anyParallelRunning = parallelNodes.some(n => nodes[n.key]?.status === 'running');

  return (
    <div className="pipeline-node">
      {NODE_CONFIG.map((config, index) => {
        const nodeState = nodes[config.key] || { status: 'idle', message: '', data: null };
        const isFirst = index === 0;
        const isLast = index === NODE_CONFIG.length - 1;

        // Show parallel bracket for the 4 research nodes
        const showParallelStart = config.key === 'financials';
        const showParallelEnd = config.key === 'risk';

        return (
          <div key={config.key}>
            {showParallelStart && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '6px 0 6px 14px',
                borderLeft: '2px dashed var(--bg-border)',
                marginLeft: '27px',
              }}>
                <span style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.65rem',
                  color: 'var(--text-muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                }}>
                  ⫘ Parallel Research Phase
                </span>
                {anyParallelRunning && !allParallelDone && (
                  <span className="header-badge" style={{
                    animation: 'pulse-dot 1.2s infinite',
                    fontSize: '0.6rem',
                  }}>RUNNING</span>
                )}
                {allParallelDone && (
                  <span className="header-badge">DONE</span>
                )}
              </div>
            )}

            <div
              className="pipeline-node-item"
              style={{
                paddingLeft: config.parallel ? '24px' : '0',
                borderLeft: config.parallel ? '2px dashed var(--bg-border)' : 'none',
                marginLeft: config.parallel ? '27px' : '0',
              }}
            >
              <NodeCard
                config={config}
                state={nodeState}
                isLast={isLast}
              />
            </div>

            {showParallelEnd && (
              <div style={{
                height: '8px',
                borderLeft: '2px dashed var(--bg-border)',
                marginLeft: '27px',
              }} />
            )}
          </div>
        );
      })}
    </div>
  );
}
