import { useState } from 'react';

export default function DevilsAdvocate({ data }) {
  const [isOpen, setIsOpen] = useState(false);

  if (!data) return null;

  const {
    alternateVerdict,
    confidenceInAlternate,
    coreCounterThesis,
    counterArguments,
    blindSpots,
    scenarioAnalysis,
    stressTestResult,
    primaryVerdict,
  } = data;

  return (
    <div className="card devils-advocate-card">
      <div className="card-header">
        <div className="card-title" style={{ color: '#ef4444' }}>
          <span>⚔</span> Devil's Advocate
          <span style={{
            fontFamily: 'var(--font-mono)',
            fontSize: '0.65rem',
            background: 'rgba(239,68,68,0.15)',
            color: '#ef4444',
            padding: '2px 8px',
            borderRadius: '3px',
            border: '1px solid rgba(239,68,68,0.3)',
            marginLeft: '8px',
          }}>
            Argues {alternateVerdict}
          </span>
        </div>
        <button
          id="devils-advocate-toggle"
          className="da-toggle-btn"
          onClick={() => setIsOpen(prev => !prev)}
          aria-expanded={isOpen}
        >
          {isOpen ? '▲ Collapse' : '▼ Expand'}
        </button>
      </div>

      {/* Always show stress test result */}
      <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--bg-border)', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
          Primary verdict stress test:
        </div>
        <span className={`stress-badge stress-${stressTestResult}`}>{stressTestResult}</span>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
          · Devil's confidence: {confidenceInAlternate ? `${(confidenceInAlternate * 100).toFixed(0)}%` : 'N/A'}
        </div>
      </div>

      {/* Collapsible body */}
      {isOpen && (
        <div className="da-body" style={{ animation: 'slideInUp 0.3s ease' }}>
          {/* Counter thesis */}
          {coreCounterThesis && (
            <div className="da-counter-thesis">
              {coreCounterThesis}
            </div>
          )}

          {/* Counter arguments */}
          {counterArguments?.length > 0 && (
            <div className="da-arguments">
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px' }}>
                Counter-Arguments
              </div>
              {counterArguments.map((arg, i) => (
                <div key={i} className="da-argument">
                  <div className="da-argument-header">
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                      #{i + 1}
                    </span>
                    <span className={`da-strength-badge strength-${arg.strength}`}>
                      {arg.strength}
                    </span>
                  </div>
                  <div className="da-argument-text">{arg.argument}</div>
                  {arg.rebuttal && (
                    <div className="da-rebuttal">{arg.rebuttal}</div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Scenario analysis */}
          {scenarioAnalysis && (
            <div style={{ marginBottom: '16px' }}>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '10px' }}>
                Scenario Analysis
              </div>
              <div className="da-scenarios">
                <div className="da-scenario scenario-bull">
                  <div className="da-scenario-label">▲ Bull Case</div>
                  <div className="da-scenario-text">{scenarioAnalysis.bullCase}</div>
                </div>
                <div className="da-scenario scenario-base">
                  <div className="da-scenario-label">◐ Base Case</div>
                  <div className="da-scenario-text">{scenarioAnalysis.baseCase}</div>
                </div>
                <div className="da-scenario scenario-bear">
                  <div className="da-scenario-label">▼ Bear Case</div>
                  <div className="da-scenario-text">{scenarioAnalysis.bearCase}</div>
                </div>
              </div>
            </div>
          )}

          {/* Blind spots */}
          {blindSpots?.length > 0 && (
            <div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: '8px' }}>
                Potential Blind Spots in Primary Analysis
              </div>
              <ul style={{ listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {blindSpots.map((spot, i) => (
                  <li key={i} style={{
                    fontSize: '0.78rem',
                    color: 'var(--text-secondary)',
                    paddingLeft: '14px',
                    position: 'relative',
                    lineHeight: '1.4',
                  }}>
                    <span style={{
                      position: 'absolute',
                      left: 0,
                      color: '#ef4444',
                    }}>!</span>
                    {spot}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
