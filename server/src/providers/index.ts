import type { ChipotleClaim, VerificationResult } from "@food-id/shared";
import { geminiProvider } from "./gemini.js";
import { stubProvider } from "./stub.js";

export interface VerificationProvider {
  verify(input: {
    imageBytes: Uint8Array;
    imageMimeType: string;
    claim: ChipotleClaim;
  }): Promise<VerificationResult>;
}

export function getProvider(): VerificationProvider {
  const name = (process.env.VLM_PROVIDER ?? "gemini").toLowerCase();
  switch (name) {
    case "stub":
      return stubProvider;
    case "gemini":
      return geminiProvider;
    default:
      throw new Error(`unknown VLM_PROVIDER: ${name}`);
  }
}
