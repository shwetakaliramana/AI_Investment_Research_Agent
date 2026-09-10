import { useEffect, useRef } from 'react';

const DIMENSION_CONFIG = {
  financialHealth:  { label: 'Financial Health',   weight: '25%', node: 'financials', emoji: '💰' },
  growthMomentum:   { label: 'Growth Momentum',    weight: '20%', node: 'financials', emoji: '📈' },
  marketPosition:   { label: 'Market Position',    weight: '20%', node: 'competitive', emoji: '⬡' },
  sentiment:        { label: 'Sentiment & News',   weight: '15%', node: 'news',        emoji: '📰' },
  riskFactors:      { label: 'Risk Factors',       weight: '20%', node: 'risk',        emoji: '⚑' },
};

function getBarClass(score) {
  if (score >= 6.5) return 'bar-high';
  if (score >= 4.5) return 'bar-mid';
  return 'bar-low';
}

function getScoreClass(score) {
  if (score >= 6.5) return 'score-high';
  if (score >= 4.5) return 'score-mid';
  return 'score-low';
}

function ScoreBar({ score, animated }) {
  const barRef = useRef(null);

  useEffect(() => {
    if (barRef.current && animated) {
      // Trigger animation by setting width after mount
      setTimeout(() => {
        if (barRef.current) {
          barRef.current.style.width = `${(score / 10) * 100}%`;
        }
      }, 50);
    }
  }, [score, animated]);

  return (
    <div className="rubric-bar-track">
      <div
        ref={barRef}
        className={`rubric-bar-fill ${getBarClass(score)}`}
        style={{ width: animated ? '0%' : `${(score / 10) * 100}%` }}
      />
    </div>
  );
}

export default function ScoringRubric({ dimensionScores, weightedTotal, verdict }) {
  const getVerdictColor = () => {
    if (verdict === 'INVEST') return 'var(--invest-color)';
    if (verdict === 'WATCH') return 'var(--watch-color)';
    return 'var(--pass-color)';
  };

  return (
    <div>
      {/* Header row */}
      <div className="rubric-row rubric-row-header">
        <span className="rubric-header-label">Dimension</span>
        <span className="rubric-header-label" style={{ textAlign: 'center' }}>Weight</span>
        <span className="rubric-header-label" style={{ textAlign: 'center' }}>Score</span>
        <span className="rubric-header-label">Distribution</span>
      </div>

      {/* Dimension rows */}
      <div className="rubric-table">
        {Object.entries(DIMENSION_CONFIG).map(([key, config]) => {
          const dimData = dimensionScores?.[key];
          const score = dimData?.score ?? 5;
          const justification = dimData?.justification || '';

          return (
            <div key={key} className="rubric-row">
              {/* Dimension name */}
              <div>
                <div className="rubric-dimension">
                  <span style={{ marginRight: '6px' }}>{config.emoji}</span>
                  {config.label}
                </div>
                <span className="rubric-node-tag">via {config.node} node</span>
              </div>

              {/* Weight */}
              <div className="rubric-weight">{config.weight}</div>

              {/* Score */}
              <div className={`rubric-score-cell ${getScoreClass(score)}`}>
                {score.toFixed(1)}
              </div>

              {/* Bar + justification */}
              <div className="rubric-bar-cell">
                <ScoreBar score={score} animated={true} />
                {justification && (
                  <span className="rubric-justification">{justification}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Total row */}
      {weightedTotal !== undefined && (
        <div className="rubric-total-row">
          <div>
            <div className="rubric-total-label">Weighted Total</div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', marginTop: '2px' }}>
              ≥6.5=INVEST · 4.5-6.4=WATCH · &lt;4.5=PASS
            </div>
          </div>
          <div>
            <div className={`rubric-total-score`} style={{ color: getVerdictColor() }}>
              {weightedTotal.toFixed(2)}<span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>/10</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
