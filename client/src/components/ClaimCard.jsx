import SourceChip from './SourceChip.jsx';

export default function ClaimCard({ claim, compact = false }) {
  if (!claim) return null;

  const { claim: text, evidence, source_url, confidence } = claim;

  return (
    <div className="claim-card">
      <div className="claim-text">{text}</div>
      {!compact && evidence && (
        <div className="claim-evidence">📎 {evidence}</div>
      )}
      <div className="claim-footer">
        <SourceChip url={source_url} />
        {confidence !== undefined && (
          <span className="claim-confidence">
            {(confidence * 100).toFixed(0)}% confidence
          </span>
        )}
      </div>
    </div>
  );
}
