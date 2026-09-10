import ThemeToggle from './ThemeToggle.jsx';

export default function Header() {
  return (
    <header className="header">
      <div className="header-brand">
        <div className="header-logo">📈</div>
        <div>
          <div className="header-title">AlphaEdge</div>
          <div className="header-subtitle">AI Research Terminal</div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <span className="header-badge">LangGraph.js</span>
        <span className="header-badge" style={{ background: 'rgba(59,130,246,0.1)', color: '#3b82f6', border: '1px solid rgba(59,130,246,0.2)' }}>
          Gemini Flash
        </span>
        <ThemeToggle />
        <a
          href="https://github.com/piyushrana31/AI-Investor"
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontFamily: 'var(--font-mono)',
            fontSize: '0.72rem',
            color: 'var(--text-muted)',
            textDecoration: 'none',
            padding: '4px 10px',
            borderRadius: '4px',
            border: '1px solid var(--bg-border)',
            transition: 'color 150ms ease, border-color 150ms ease',
          }}
          onMouseEnter={e => { e.target.style.color = 'var(--text-primary)'; e.target.style.borderColor = 'rgba(255,255,255,0.15)'; }}
          onMouseLeave={e => { e.target.style.color = 'var(--text-muted)'; e.target.style.borderColor = 'var(--bg-border)'; }}
        >
          GitHub
        </a>
      </div>
    </header>
  );
}
