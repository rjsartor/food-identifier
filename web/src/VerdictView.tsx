import type { VerificationResult } from "@food-id/shared";

const LABELS: Record<VerificationResult["verdict"], string> = {
  match: "Verified",
  mismatch: "Couldn't verify",
  uncertain: "Please retry",
  error: "Error",
};

export function VerdictView({ result }: { result: VerificationResult }) {
  return (
    <section>
      <h2>Verdict</h2>
      <div className={`verdict ${result.verdict}`}>
        <span className={`verdict-label ${result.verdict}`}>
          {LABELS[result.verdict]}
        </span>
        <span className="confidence">
          confidence {Math.round(result.confidence * 100)}%
        </span>
        <p className="reasoning">{result.reasoning}</p>
        {result.detected_items.length > 0 && (
          <div className="detected">
            Detected: {result.detected_items.join(", ")}
          </div>
        )}
        {result.image_quality_notes && (
          <div className="detected">
            Image notes: {result.image_quality_notes}
          </div>
        )}
      </div>
    </section>
  );
}
