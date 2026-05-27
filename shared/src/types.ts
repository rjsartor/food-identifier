import type {
  ChipotleBeans,
  ChipotleEntree,
  ChipotleProtein,
  ChipotleRice,
  ChipotleSalsa,
  ChipotleTopping,
} from "./menu.js";

export interface ChipotleClaim {
  entree: ChipotleEntree;
  protein: ChipotleProtein;
  rice: ChipotleRice;
  beans: ChipotleBeans;
  salsas: ChipotleSalsa[];
  toppings: ChipotleTopping[];
}

export type Verdict = "match" | "mismatch" | "uncertain" | "error";

export interface VerificationResult {
  verdict: Verdict;
  confidence: number;
  reasoning: string;
  detected_items: string[];
  image_quality_notes: string | null;
}
