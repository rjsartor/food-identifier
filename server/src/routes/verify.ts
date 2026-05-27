import { Hono } from "hono";
import { z } from "zod";
import { chipotleMenu } from "@food-id/shared";
import type { ChipotleClaim, VerificationResult } from "@food-id/shared";
import { resizeImage } from "../lib/image.js";
import { getProvider } from "../providers/index.js";

const MAX_IMAGE_MB = Number(process.env.MAX_IMAGE_MB ?? 10);
const MAX_IMAGE_BYTES = MAX_IMAGE_MB * 1024 * 1024;
const ALLOWED_MIME = new Set(["image/jpeg", "image/png"]);

const claimSchema = z.object({
  entree: z.enum(chipotleMenu.entrees as unknown as [string, ...string[]]),
  protein: z.enum(chipotleMenu.proteins as unknown as [string, ...string[]]),
  rice: z.enum(chipotleMenu.rice as unknown as [string, ...string[]]),
  beans: z.enum(chipotleMenu.beans as unknown as [string, ...string[]]),
  salsas: z.array(z.enum(chipotleMenu.salsas as unknown as [string, ...string[]])),
  toppings: z.array(z.enum(chipotleMenu.toppings as unknown as [string, ...string[]])),
});

export const verifyRoute = new Hono();

verifyRoute.post("/", async (c) => {
  const started = Date.now();

  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    return c.json({ error: "expected multipart/form-data" }, 400);
  }

  const claimRaw = form.get("claim");
  const imageEntry = form.get("image");

  if (typeof claimRaw !== "string") {
    return c.json({ error: "missing 'claim' field" }, 400);
  }
  if (!(imageEntry instanceof File)) {
    return c.json({ error: "missing 'image' file" }, 400);
  }
  if (!ALLOWED_MIME.has(imageEntry.type)) {
    return c.json(
      { error: `unsupported image type: ${imageEntry.type}. expected jpeg or png` },
      400,
    );
  }
  if (imageEntry.size > MAX_IMAGE_BYTES) {
    return c.json(
      { error: `image too large (max ${MAX_IMAGE_MB}MB)` },
      413,
    );
  }

  let claim;
  try {
    claim = claimSchema.parse(JSON.parse(claimRaw)) as ChipotleClaim;
  } catch (err) {
    return c.json(
      { error: "invalid claim", detail: err instanceof Error ? err.message : String(err) },
      400,
    );
  }

  const rawBytes = new Uint8Array(await imageEntry.arrayBuffer());
  const resized = await resizeImage(rawBytes);

  const provider = getProvider();
  let result: VerificationResult;
  try {
    result = await provider.verify({
      imageBytes: resized.bytes,
      imageMimeType: resized.mimeType,
      claim,
    });
  } catch (err) {
    console.error("[verify] VLM call failed:", err);
    return c.json(
      { error: "upstream VLM failure", detail: err instanceof Error ? err.message : String(err) },
      502,
    );
  }

  console.log(
    `[verify] ${Date.now() - started}ms verdict=${result.verdict} confidence=${result.confidence}`,
  );

  return c.json(result);
});
