# Product Spec — Food Verification Feature (POC)

## Overview

This document specifies a single feature: **given a photograph and a claim about what food the photo shows, return a verdict on whether the photo is consistent with the claim.** This POC is scoped to **Chipotle only**.

The POC is intentionally minimal: no persistence, no accounts, no history. The image lives only in the user's current browser session until they get a verdict.

How the verdict is used by a broader application — points, rewards, social feeds — is out of scope.

## Goals

The POC exists to answer one question well enough to inform an invest/no-invest decision:

> *Does a stock VLM, given a Chipotle photo and a structured claim, return useful verdicts in practice?*

**POC goals:**

1. Ship the verification flow end-to-end with an off-the-shelf VLM, no custom training.
2. Get a qualitative read on Chipotle-specific failure modes (e.g. protein discrimination: chicken vs. steak vs. barbacoa, salsa identification, bowl-vs-burrito framing).
3. Inform the decision to invest in the full feature (persistence, multi-restaurant, fraud-aware, etc.).

**Non-goals:**

- Persistence of any kind — no database, no saved history, no corpus generation. All deferred.
- Multi-restaurant support (Unicafe and others — deferred).
- High verification accuracy.
- Fraud / adversarial resistance.
- Production-grade latency or scale.
- Anything downstream of the verdict.

## Inputs and outputs

**Inputs:**

- An image of the food (captured or uploaded via the browser)
- A claim — a structured description of what the user says they ordered at Chipotle

**Output:**

- A verdict: `match`, `mismatch`, or `uncertain`
- A confidence score
- Human-readable reasoning
- Detected items in the image

The output is shown immediately and is not stored anywhere. Submitting a new attempt or refreshing the page clears the previous result.

## User-facing behavior

The user flow:

1. Open the app. Chipotle is the only restaurant; no selection needed.
2. Build a claim: pick entrée type (burrito, bowl, tacos, salad, quesadilla), protein (chicken, steak, barbacoa, carnitas, sofritas, veggie), and toppings (rice, beans, salsas, fajita veggies, cheese, sour cream, lettuce, guacamole).
3. Capture or upload a photo of the meal.
4. Submit. The verdict appears within a few seconds.
5. The image stays on screen after the verdict returns. The user can tweak the claim and re-submit against the same photo without re-uploading. The image and verdict are cleared only when the user starts a new attempt (picks a new photo) or refreshes the page.

The verdict surface is intentionally simple: a clear "verified" / "couldn't verify" / "please retry" message. The model's reasoning may be shown for POC debugging; it doesn't need to be polished.

## POC scope

In scope:

- Chipotle only — single static menu, hardcoded in the app
- Image upload + claim submission + verdict return
- A single-page web app that holds the image and verdict in browser state only

Out of scope:

- Persistence — no DB, no object storage, no user history, no logged corpus
- Receipt OCR
- Fraud / adversarial detection
- Custom ML training
- Restaurants beyond Chipotle (including Unicafe — deferred to a follow-on)
- Anything downstream of the verdict (points, prizes, accounts, social features)
- Production scale-out

## Success criteria

The POC succeeds if, after demoing with a small set of real Chipotle photos (~10–30), we can answer:

- Does the model return reasonable verdicts on photos a real user might submit?
- What are the dominant failure modes visible by eye? (protein confusion, lighting, partial views, salsa/topping discrimination)
- Is the UX flow workable for a real user, or does anything need to change before we invest further?

We are optimizing for a **go/no-go decision**, not an accuracy number.

## Future considerations

Outside the POC scope but worth designing toward:

- **Persistence:** DB + object storage to log every attempt for review and future training data.
- **Unicafe and other restaurants:** rotating-menu integration. The current single-restaurant code should not paint us into a corner here.
- **Receipt OCR** as a complementary verification signal.
- **Fine-tuned model** trained on a logged corpus once we have one.
- **Verdict explanations to the user** once reasoning is reliable enough to surface.
- **Fraud resistance:** EXIF checks, perceptual hashing for dedup, screen-photo detection.

The POC is small enough that any of these can be added as a follow-on without rework.

## Open product questions

To revisit after the POC:

- Should the verification be synchronous (user waits) or asynchronous? **POC default:** synchronous.
- How do we surface "uncertain" verdicts to the user — soft pass, soft fail, or queue for review?
- Should the feature support multi-item submissions (a tray with multiple dishes)? **POC default:** one claim per submission.
