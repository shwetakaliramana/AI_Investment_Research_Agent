import ClaimCard from './ClaimCard.jsx';

export default function NodeCard({ config, state, isLast }) {
  const { key, label, icon, description } = config;
  const { status, message, data, claims } = state;

  const getStatusText = () => {
    if (status === 'idle') return 'Waiting';
    if (status === 'running') return 'Running';
    if (status === 'complete') return 'Done';
    if (status === 'error') return 'Error';
    return '';
  };

  const getScore = () => {
    if (!data) return null;
    if (data.score !== null && data.score !== undefined) return data.score;
    if (data.scores) {
      const vals = Object.values(data.scores);
      return vals.length ? (vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1) : null;
    }
    return null;
  };

  const score = getScore();

  return (
    <div className={`pipeline-node-item status-${status}`} style={{ padding: '2px 0' }}>
      <div className="pipeline-node-connector">
        <div className={`pipeline-node-dot status-${status}`} />
      </div>

      <div className="pipeline-node-content" style={{ flex: 1, padding: '8px 8px 14px 6px' }}>
        {/* Node header */}
        <div className="pipeline-node-header">
          <div className="pipeline-node-name">
            <span style={{ marginRight: '6px', opacity: 0.7 }}>{icon}</span>
            {label}
          </div>
          <span className={`pipeline-node-status status-${status}`}>
            {getStatusText()}
          </span>
        </div>

        {/* Description when idle */}
        {status === 'idle' && (
          <div className="pipeline-node-message" style={{ opacity: 0.5 }}>
            {description}
          </div>
        )}

        {/* Running message */}
        {status === 'running' && (
          <div className="pipeline-node-message">
            <span style={{ marginRight: '6px', animation: 'pulse-dot 1s infinite', display: 'inline-block' }}>◌</span>
            {message || description}
          </div>
        )}

        {/* Complete: show score + summary claims */}
        {status === 'complete' && data && (
          <div>
            {score !== null && (
              <div className="pipeline-node-score">
                <span>Score:</span>
                <span style={{ fontWeight: 700, color: getScoreColor(score) }}>
                  {parseFloat(score).toFixed(1)}/10
                </span>
              </div>
            )}

            {/* Special complete messages */}
            {key === 'synthesis' && data.weightedTotal && (
              <div className="pipeline-node-score" style={{ marginTop: '6px', background: 'rgba(139,92,246,0.1)', borderColor: 'rgba(139,92,246,0.3)', color: '#8b5cf6' }}>
                <span>Weighted Total:</span>
                <span style={{ fontWeight: 700 }}>{data.weightedTotal}/10</span>
                {data.preliminaryVerdict && (
                  <span style={{
                    padding: '1px 6px',
                    borderRadius: '3px',
                    background: getVerdictBg(data.preliminaryVerdict),
                    color: getVerdictColor(data.preliminaryVerdict),
                    fontSize: '0.65rem',
                  }}>
                    {data.preliminaryVerdict}
                  </span>
                )}
              </div>
            )}

            {key === 'devilsAdvocate' && data.stressTestResult && (
              <div className="pipeline-node-score" style={{ marginTop: '6px', background: 'rgba(239,68,68,0.1)', borderColor: 'rgba(239,68,68,0.3)', color: '#ef4444' }}>
                Stress Test: <span className={`stress-badge stress-${data.stressTestResult}`}>{data.stressTestResult}</span>
              </div>
            )}

            {key === 'verdict' && data.verdict && (
              <div className={`pipeline-node-score`} style={{
                marginTop: '6px',
                background: getVerdictBg(data.verdict),
                borderColor: getVerdictBorderColor(data.verdict),
                color: getVerdictColor(data.verdict),
                fontSize: '0.85rem',
                fontWeight: 700,
              }}>
                {data.verdict}
                {data.confidence && (
                  <span style={{ fontWeight: 400, fontSize: '0.7rem', color: 'inherit', opacity: 0.8 }}>
                    {' '}({(data.confidence * 100).toFixed(0)}% confidence)
                  </span>
                )}
              </div>
            )}

            {/* Claims preview (first 2) */}
            {claims && claims.length > 0 && (
              <div className="pipeline-node-claims" style={{ marginTop: '10px' }}>
                {claims.slice(0, 2).map((claim, i) => (
                  <ClaimCard key={i} claim={claim} compact />
                ))}
                {claims.length > 2 && (
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', paddingLeft: '4px' }}>
                    +{claims.length - 2} more claims
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Error */}
        {status === 'error' && (
          <div className="pipeline-node-message" style={{ color: 'var(--pass-color)' }}>
            ⚠ {message}
          </div>
        )}
      </div>
    </div>
  );
}

function getScoreColor(score) {
  const s = parseFloat(score);
  if (s >= 6.5) return 'var(--invest-color)';
  if (s >= 4.5) return 'var(--watch-color)';
  return 'var(--pass-color)';
}

function getVerdictColor(verdict) {
  if (verdict === 'INVEST') return 'var(--invest-color)';
  if (verdict === 'WATCH') return 'var(--watch-color)';
  return 'var(--pass-color)';
}

function getVerdictBg(verdict) {
  if (verdict === 'INVEST') return 'var(--invest-bg)';
  if (verdict === 'WATCH') return 'var(--watch-bg)';
  return 'var(--pass-bg)';
}

function getVerdictBorderColor(verdict) {
  if (verdict === 'INVEST') return 'var(--invest-border)';
  if (verdict === 'WATCH') return 'var(--watch-border)';
  return 'var(--pass-border)';
}
