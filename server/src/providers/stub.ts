import type { VerificationProvider } from "./index.js";

export const stubProvider: VerificationProvider = {
  async verify({ claim }) {
    return {
      verdict: "match",
      confidence: 0.5,
      reasoning: `stub provider — claim was: ${claim.entree} with ${claim.protein}`,
      detected_items: [claim.entree, claim.protein, ...claim.toppings],
      image_quality_notes: null,
    };
  },
};
