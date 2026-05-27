import type { ChipotleClaim } from "@food-id/shared";

export function buildSystemPrompt(): string {
  return `You are a food verification assistant. You receive a photograph along with a
claim about what food is shown. Your job is to determine whether the photograph
is consistent with the claim.

You MUST respond with valid JSON matching the schema provided. Do not include
any text outside the JSON.

Be generous in your matching. Real photos taken by users are imperfect: poor
lighting, partial views, food obscured by packaging. Small variations from
idealized presentations are normal. The goal is to catch clear mismatches, not
enforce strict visual resemblance.

Verdict definitions:
- "match": the image is plausibly the claimed item. When in doubt, lean toward match.
- "mismatch": the image clearly shows different food, no food at all, or something unrelated.
- "uncertain": image is too blurry, dark, or obscured to make a confident judgment.

The restaurant is Chipotle. Pay particular attention to protein discrimination —
chicken, steak, barbacoa, carnitas, sofritas, and veggie all look different and
you should flag a mismatch if the visible protein clearly disagrees with the claim.`;
}

export function buildUserPrompt(claim: ChipotleClaim): string {
  const salsas = claim.salsas.length > 0 ? claim.salsas.join(", ") : "none";
  const toppings = claim.toppings.length > 0 ? claim.toppings.join(", ") : "none";
  return `Restaurant: Chipotle Mexican Grill
Claimed order:
- Entrée: ${claim.entree}
- Protein: ${claim.protein}
- Rice: ${claim.rice}
- Beans: ${claim.beans}
- Salsas: ${salsas}
- Toppings: ${toppings}

The attached image is the user's photo of their meal. Verify whether it is
consistent with the claim. Respond in JSON.`;
}
