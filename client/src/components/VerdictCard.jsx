export default function VerdictCard({ verdict }) {
  if (!verdict) return null;

  const {
    verdict: v, confidence, confidencePct, thesis, oneLiner,
    rubricScore, timeHorizon, catalysts, keyRisksToMonitor,
    company, ticker, sector,
  } = verdict;

  const verdictClass = v?.toLowerCase() || 'watch';
  const confidenceDisplay = confidencePct || (confidence ? `${(confidence * 100).toFixed(0)}%` : 'N/A');

  const getVerdictEmoji = () => {
    if (v === 'INVEST') return '▲';
    if (v === 'WATCH') return '◐';
    return '▼';
  };

  const getTimeHorizonLabel = () => {
    if (timeHorizon === 'SHORT_TERM') return '< 3 months';
    if (timeHorizon === 'MEDIUM_TERM') return '3–12 months';
    if (timeHorizon === 'LONG_TERM') return '1+ year';
    return 'Any horizon';
  };

  return (
    <div className={`verdict-card verdict-card-${verdictClass}`}>
      {/* Header */}
      <div className="verdict-header">
        <div className="verdict-badge">
          <div className={`verdict-label verdict-label-${verdictClass}`}>
            {getVerdictEmoji()} {v}
          </div>
          <div className="verdict-meta">
            <div className="verdict-confidence">
              Confidence: <span>{confidenceDisplay}</span>
            </div>
            {rubricScore !== undefined && (
              <div className="verdict-score-badge">
                Rubric: {rubricScore}/10
              </div>
            )}
          </div>
        </div>
        {timeHorizon && timeHorizon !== 'ANY' && (
          <div style={{
            fontFamily: 'var(--font-mono)',
            fontSize: '0.72rem',
            color: 'var(--text-muted)',
            padding: '4px 10px',
            background: 'var(--bg-secondary)',
            border: '1px solid var(--bg-border)',
            borderRadius: '4px',
          }}>
            ⏱ {getTimeHorizonLabel()}
          </div>
        )}
      </div>

      {/* One-liner */}
      {oneLiner && (
        <div className={`verdict-oneliner verdict-oneliner-${verdictClass}`}>
          {oneLiner}
        </div>
      )}

      {/* Thesis */}
      {thesis && (
        <div className="verdict-thesis">{thesis}</div>
      )}

      {/* Details Grid */}
      {(catalysts?.length > 0 || keyRisksToMonitor?.length > 0) && (
        <div className="verdict-details-grid">
          {catalysts?.length > 0 && (
            <div className="verdict-detail-section">
              <h4>↑ Near-term Catalysts</h4>
              <ul className="verdict-list">
                {catalysts.map((c, i) => (
                  <li key={i}>{c}</li>
                ))}
              </ul>
            </div>
          )}
          {keyRisksToMonitor?.length > 0 && (
            <div className="verdict-detail-section">
              <h4>⚑ Risks to Monitor</h4>
              <ul className="verdict-list">
                {keyRisksToMonitor.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
