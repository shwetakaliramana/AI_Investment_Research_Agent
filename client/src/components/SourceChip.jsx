export default function SourceChip({ url }) {
  if (!url) return null;

  const isLLM = !url || url === 'llm-knowledge' || url.includes('llm');
  const isValidUrl = url && url.startsWith('http');

  if (isLLM) {
    return (
      <span className="source-chip source-chip-llm" title="Derived from LLM training knowledge">
        <span className="source-chip-dot" />
        LLM Knowledge
      </span>
    );
  }

  if (isValidUrl) {
    const domain = (() => {
      try { return new URL(url).hostname.replace('www.', ''); }
      catch { return url.substring(0, 20); }
    })();

    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="source-chip source-chip-live"
        title={url}
      >
        <span className="source-chip-dot" />
        {domain}
        <span>↗</span>
      </a>
    );
  }

  return (
    <span className="source-chip source-chip-llm">
      <span className="source-chip-dot" />
      {url}
    </span>
  );
}
