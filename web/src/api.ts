import type { ChipotleClaim, VerificationResult } from "@food-id/shared";

export async function verify(
  claim: ChipotleClaim,
  image: File,
): Promise<VerificationResult> {
  const form = new FormData();
  form.append("claim", JSON.stringify(claim));
  form.append("image", image);

  const res = await fetch("/api/verify", {
    method: "POST",
    body: form,
  });

  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const text = await res.text();
      const parsed = JSON.parse(text);
      detail = parsed.detail ?? parsed.error ?? text;
    } catch {
      // leave detail as the status code
    }
    const isCapacity = res.status === 502 && (detail.includes("503") || detail.includes("UNAVAILABLE") || detail.includes("high demand"));
    if (isCapacity) throw new Error("Gemini is overloaded right now — please try again in a few seconds.");
    throw new Error(`verify failed (${res.status}): ${detail}`);
  }

  return (await res.json()) as VerificationResult;
}
