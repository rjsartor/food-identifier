import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import type { VerificationProvider } from "./index.js";
import type { VerificationResult } from "@food-id/shared";
import { buildSystemPrompt, buildUserPrompt } from "../lib/prompt.js";

const SYSTEM_PROMPT = buildSystemPrompt();
const VLM_TIMEOUT_MS = 25_000;
const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 1_500;

const resultSchema = z.object({
  verdict: z.enum(["match", "mismatch", "uncertain"]),
  confidence: z.number().min(0).max(1),
  reasoning: z.string(),
  detected_items: z.array(z.string()),
  image_quality_notes: z.string().nullable(),
});

let cachedClient: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  if (cachedClient) return cachedClient;
  const apiKey = process.env.VLM_API_KEY;
  if (!apiKey) {
    throw new Error("VLM_API_KEY env var is required for the Gemini provider");
  }
  cachedClient = new GoogleGenAI({ apiKey });
  return cachedClient;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  const timeout = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error(`Gemini API timed out after ${ms}ms`)), ms),
  );
  return Promise.race([promise, timeout]);
}

export const geminiProvider: VerificationProvider = {
  async verify({ imageBytes, imageMimeType, claim }) {
    const client = getClient();
    const model = process.env.VLM_MODEL ?? "gemini-2.5-flash";
    const userPrompt = buildUserPrompt(claim);

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      if (attempt > 0) {
        await new Promise((r) => setTimeout(r, RETRY_DELAY_MS * attempt));
      }
      try {
        return await attemptVerify(client, model, userPrompt, imageBytes, imageMimeType);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const retryable = msg.includes("503") || msg.includes("UNAVAILABLE") || msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED");
        if (!retryable || attempt === MAX_RETRIES) throw err;
        console.warn(`[gemini] attempt ${attempt + 1} failed (${msg}), retrying...`);
      }
    }
    throw new Error("all retries exhausted");
  },
};

async function attemptVerify(
  client: GoogleGenAI,
  model: string,
  userPrompt: string,
  imageBytes: Uint8Array,
  imageMimeType: string,
): Promise<VerificationResult> {
  const response = await withTimeout(
    client.models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: [
            { text: userPrompt },
            {
              inlineData: {
                mimeType: imageMimeType,
                data: Buffer.from(imageBytes).toString("base64"),
              },
            },
          ],
        },
      ],
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            verdict: {
              type: Type.STRING,
              enum: ["match", "mismatch", "uncertain"],
            },
            confidence: { type: Type.NUMBER },
            reasoning: { type: Type.STRING },
            detected_items: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            image_quality_notes: { type: Type.STRING, nullable: true },
          },
          required: [
            "verdict",
            "confidence",
            "reasoning",
            "detected_items",
            "image_quality_notes",
          ],
          propertyOrdering: [
            "verdict",
            "confidence",
            "reasoning",
            "detected_items",
            "image_quality_notes",
          ],
        },
      },
    }),
    VLM_TIMEOUT_MS,
  );

  const text = response.text;
  if (!text) {
    console.error("[gemini] empty response", JSON.stringify(response, null, 2));
    return {
      verdict: "error",
      confidence: 0,
      reasoning: "VLM returned an empty response",
      detected_items: [],
      image_quality_notes: null,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    console.error("[gemini] failed to JSON.parse response:", text);
    return {
      verdict: "error",
      confidence: 0,
      reasoning: "VLM response was not valid JSON",
      detected_items: [],
      image_quality_notes: null,
    };
  }

  const result = resultSchema.safeParse(parsed);
  if (!result.success) {
    console.error("[gemini] response did not match schema:", text, result.error);
    return {
      verdict: "error",
      confidence: 0,
      reasoning: "VLM response did not match expected schema",
      detected_items: [],
      image_quality_notes: null,
    };
  }

  return result.data as VerificationResult;
}
