# Technical Spec — Food Verification Feature (POC)

## Purpose of this document

This spec describes the implementation of a **proof-of-concept** food verification feature: given an image and a structured claim about what was ordered at Chipotle, return a verdict on whether the image is consistent with the claim.

The POC has **no persistence**. The image lives only in the browser's current session. There is no database, no object storage, no user accounts. A thin backend proxy exists only to keep the VLM API key off the client.

Sections marked **[FUTURE]** describe deferred work that the POC should not paint itself into a corner on.

## 1. Scope boundary

The POC owns:

- A single-page web app where the user builds a claim and uploads a photo
- A thin backend proxy that forwards `(image, prompt)` to the VLM and returns the structured verdict
- The hardcoded Chipotle menu config and the VLM prompt

The POC does **not** own:

- Persistence of any kind — the verdict and image are forgotten when the user submits a new attempt or refreshes the page
- User accounts or authentication
- Any restaurant other than Chipotle
- Anything downstream of the verdict

## 2. Architecture overview

```
┌──────────────────┐      ┌──────────────────┐      ┌──────────────────┐
│ Browser SPA      │─────▶│ Backend proxy    │─────▶│ Vision-Language  │
│ (Vite + React)   │      │ (Hono / Node)    │      │ Model (LLM API)  │
└──────────────────┘      └──────────────────┘      └──────────────────┘
        │                         │
        ▼                         ▼
   Image lives here          VLM API key lives here
   (browser memory only)     (env var, never in browser)
```

- **Frontend:** Vite + React + TypeScript SPA. Holds the image in component state as a `File` plus a preview URL via `URL.createObjectURL`. Calls the backend with a `multipart/form-data` POST.
- **Backend:** Stateless proxy. One verification endpoint. Holds the VLM API key, builds the prompt, calls the VLM, returns the parsed structured response. No disk writes, no DB.
- **VLM:** Off-the-shelf, called over HTTPS with structured output enabled.

No database, no object storage, no cron jobs, no menu fetcher.

## 3. Tech stack

- **Frontend:** Vite + React + TypeScript. `pnpm` or `npm`.
- **Backend:** Node 20+ with [Hono](https://hono.dev/). Hono is tiny, runs on Node / Bun / Cloudflare Workers / Vercel / Netlify, so the deploy target stays open.
- **Image handling on backend:** [`sharp`](https://sharp.pixelplumbing.com/) for resizing before sending to the VLM.
- **Schema validation:** `zod` on the backend for parsing VLM responses.
- **Local dev:** Vite dev server proxies `/api/*` to the local Hono server (e.g. port 8787). Run both with `concurrently` or two terminals.
- **Deployment (local first, deploy soon):** the structure works on any of:
  - **Cloudflare Pages + Workers** (recommended): one platform, free tier, Hono runs natively on Workers.
  - **Vercel:** frontend on Vercel, Hono as a serverless function in `/api`.
  - **Render / Fly / Railway** for the backend, static-host the Vite build anywhere.

## 4. VLM provider

**Primary recommendation: Google Gemini Flash via AI Studio.** Free tier covers expected POC volume entirely, vision-capable, supports structured JSON output via `responseMimeType: "application/json"` and `responseSchema`.

**Fallback options:**

- **Anthropic Claude Haiku** — paid but cheap (single-digit dollars for the POC).
- **OpenAI GPT-4o-mini** — similar cost profile.

**Implementation guidance:** wrap the VLM call in a thin adapter so swapping providers is a one-file change:

```ts
interface VerificationProvider {
  verify(input: {
    imageBytes: Uint8Array;
    imageMimeType: string;
    restaurantName: string;
    claim: ChipotleClaim;
  }): Promise<VerificationResult>;
}
```

## 5. Chipotle menu config

Hardcoded as a TypeScript module shared by frontend (for the claim-building UI) and backend (for prompt context). No database.

```ts
export const chipotleMenu = {
  entrees: ["burrito", "bowl", "tacos", "salad", "quesadilla", "kids meal"],
  proteins: [
    "chicken", "steak", "barbacoa", "carnitas",
    "sofritas", "veggie (no protein)"
  ],
  rice: ["white rice", "brown rice", "no rice"],
  beans: ["black beans", "pinto beans", "no beans"],
  salsas: [
    "mild (tomato)", "medium (corn)",
    "hot (red chili)", "green (tomatillo)"
  ],
  toppings: [
    "fajita veggies", "cheese", "sour cream",
    "lettuce", "guacamole"
  ],
} as const;

export type ChipotleClaim = {
  entree: typeof chipotleMenu.entrees[number];
  protein: typeof chipotleMenu.proteins[number];
  rice: typeof chipotleMenu.rice[number];
  beans: typeof chipotleMenu.beans[number];
  salsas: (typeof chipotleMenu.salsas[number])[];
  toppings: (typeof chipotleMenu.toppings[number])[];
};
```

The exact options can be adjusted; this is the shape.

## 6. API contract

All endpoints are JSON. The backend is intentionally minimal.

### `POST /api/verify`

Submits a photo + claim. `multipart/form-data`.

Request fields:

- `claim` (JSON string, required) — the structured `ChipotleClaim`, e.g.:
  ```json
  {
    "entree": "bowl",
    "protein": "chicken",
    "rice": "white rice",
    "beans": "black beans",
    "salsas": ["mild (tomato)"],
    "toppings": ["fajita veggies", "cheese", "lettuce"]
  }
  ```
- `image` (file, required) — JPEG or PNG, max 10MB.

Response (200):

```json
{
  "verdict": "match",
  "confidence": 0.84,
  "reasoning": "Image clearly shows a burrito bowl with chicken, rice, and beans.",
  "detected_items": ["burrito bowl", "chicken", "white rice", "black beans", "lettuce"],
  "image_quality_notes": null
}
```

Errors:

- `400` — malformed image or claim
- `502` — upstream VLM unreachable; the frontend can prompt the user to retry

If the VLM responds but its output can't be parsed into the schema, the endpoint still returns `200` with `verdict: "error"` and a short `reasoning` describing what went wrong. The frontend renders all verdicts (`match` / `mismatch` / `uncertain` / `error`) through a single component.

The Chipotle menu is a shared TypeScript module imported directly by the frontend — there is no menu endpoint.

## 7. Verification flow

1. **Browser:** user builds a claim and selects/captures an image. The `File` is held in React state along with a `URL.createObjectURL(file)` preview.
2. **Browser → backend:** POST `multipart/form-data` with `claim` and `image`.
3. **Backend validates** the request: MIME-type whitelist (JPEG/PNG), size cap (10MB), claim shape via `zod`.
4. **Backend resizes** the image. Target long edge ≤ 1024px to keep token cost low.
5. **Backend builds the prompt** (see Section 8).
6. **Backend calls the VLM** with the resized image and prompt. Uses structured output if the provider supports it.
7. **Backend parses** the structured response. On parse failure, return `502` with the raw response embedded for debugging.
8. **Backend returns** the parsed result to the frontend.
9. **Frontend renders** the verdict alongside the in-memory image preview. No storage.

## 8. The prompt

This is the operational core of the feature. Tune carefully.

### System prompt

```
You are a food verification assistant. You receive a photograph along with a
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
```

### User prompt template

```
Restaurant: Chipotle Mexican Grill
Claimed order:
- Entrée: {entree}
- Protein: {protein}
- Rice: {rice}
- Beans: {beans}
- Salsas: {salsas joined with ", "}
- Toppings: {toppings joined with ", "}

The attached image is the user's photo of their meal. Verify whether it is
consistent with the claim. Respond in JSON.
```

### Response schema

```json
{
  "verdict": "match | mismatch | uncertain",
  "confidence": 0.0,
  "reasoning": "string, max 200 chars",
  "detected_items": ["string"],
  "image_quality_notes": "string or null"
}
```

When using Gemini, pass this as a `responseSchema`. With Claude or GPT-4o, request JSON output and validate with `zod`.

## 9. Error handling

- **VLM API failure (timeout, 5xx):** return `502` to the frontend.
- **Malformed VLM response:** return `200` with `verdict: "error"` and a short `reasoning`. Log the raw response loudly — this is a prompt-tuning signal.
- **Validation errors:** return `400` with a human-readable message.

The frontend renders `502` and `400` as a "please retry" state, with the underlying message visible for POC debugging. `verdict: "error"` is rendered through the same component as `match` / `mismatch` / `uncertain`.

## 10. Logging

The backend logs to stdout only. For each request:

- Latency
- VLM provider, model, token usage (if available)
- Verdict + confidence
- On error, the raw VLM response

No image bytes, no claim contents, no PII are persisted anywhere. There is nothing else to observe in the POC.

## 11. Configuration

All runtime config via environment variables on the backend:

- `VLM_PROVIDER` (e.g. `gemini`)
- `VLM_MODEL` (e.g. `gemini-2.5-flash`)
- `VLM_API_KEY`
- `MAX_IMAGE_MB` (default 10)
- `RESIZE_LONG_EDGE_PX` (default 1024)
- `ALLOWED_ORIGIN` (CORS allowlist; localhost in dev, the deployed origin in prod)

The frontend has no runtime config beyond the backend URL.

## 12. Security baseline (POC)

- HTTPS everywhere once deployed.
- VLM API key lives only on the backend, never in the frontend bundle.
- CORS-allowlist the frontend origin.
- **Before any public deploy:** add a shared password or basic auth on the proxy so random visitors can't burn API credits. The POC is not designed to be public-internet-safe.

## 13. What we are explicitly NOT building (POC)

These belong to **[FUTURE]** and are intentionally deferred:

- Persistence of verification attempts (DB rows for image, claim, response, verdict)
- Object storage for images
- User accounts, history, or any per-user state
- Unicafe and other restaurants
- Receipt OCR ingestion
- Perceptual hashing / duplicate-image detection
- EXIF timestamp validation, screen-photo detection, geofencing
- Order-system integration
- Fine-tuned in-house model
- Human review queue for "uncertain" verdicts
- Multi-image or video submissions
- Admin browser for past verifications

The code structure should not make these harder to add later. Concretely: keep the VLM call behind the `VerificationProvider` interface, keep the menu in a typed config, keep the API surface minimal.

## 14. Acceptance criteria

The POC is complete when:

1. A user can open the app locally, build a Chipotle claim, upload a photo, and receive a verdict within ~10 seconds end-to-end.
2. The VLM API key is never present in the frontend bundle or in network traffic out of the browser.
3. The VLM provider can be swapped via environment variable without touching frontend code.
4. The backend has no database, no object storage, no persistent state.
5. The app is runnable with `pnpm dev` (or equivalent) using a single `.env` file.

## 15. Suggested implementation order

1. Scaffold a Vite + React + TS app with a placeholder claim form and image upload.
2. Scaffold a Hono backend with a `/api/verify` route returning a stubbed verdict.
3. Wire the frontend to call the backend; render the verdict.
4. Implement the VLM adapter against Gemini Flash; replace the stub.
5. Hardcode the Chipotle menu and wire it into the claim UI + prompt.
6. Test with a handful of real Chipotle photos. Tune the prompt.
7. Deploy.

Steps 1–5 should be one focused day's work.

## 16. Open technical questions

To resolve during implementation:

- Whether to support drag-and-drop, paste-from-clipboard, or only file-picker + camera capture on the upload control. **Recommendation:** all three are cheap with `<input type="file" accept="image/*" capture="environment">` plus a drop-zone handler.
- Whether to surface `reasoning` to the user. **Recommendation:** yes during the POC — it's the fastest way to spot model failure modes by eye.
