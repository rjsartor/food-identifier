import { useMemo, useState } from "react";
import {
  chipotleMenu,
  type ChipotleClaim,
  type VerificationResult,
} from "@food-id/shared";
import { ClaimPicker } from "./ClaimPicker.js";
import { ImagePicker } from "./ImagePicker.js";
import { VerdictView } from "./VerdictView.js";
import { verify } from "./api.js";

const defaultClaim: ChipotleClaim = {
  entree: "bowl",
  protein: "chicken",
  rice: "white rice",
  beans: "black beans",
  salsas: ["mild (tomato)"],
  toppings: ["cheese", "lettuce"],
};

type Status =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "result"; result: VerificationResult }
  | { kind: "error"; message: string };

export function App() {
  const [claim, setClaim] = useState<ChipotleClaim>(defaultClaim);
  const [image, setImage] = useState<File | null>(null);
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  const previewUrl = useMemo(
    () => (image ? URL.createObjectURL(image) : null),
    [image],
  );

  async function handleSubmit() {
    if (!image) return;
    setStatus({ kind: "loading" });
    try {
      const result = await verify(claim, image);
      setStatus({ kind: "result", result });
    } catch (err) {
      setStatus({
        kind: "error",
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  function handleNewImage(file: File | null) {
    setImage(file);
    setStatus({ kind: "idle" });
  }

  return (
    <main className="app">
      <h1>Chipotle Food Verifier</h1>
      <p className="subtitle">
        POC — pick what you ordered, snap a photo, get a verdict.
      </p>

      <ClaimPicker menu={chipotleMenu} claim={claim} onChange={setClaim} />

      <ImagePicker
        previewUrl={previewUrl}
        onChange={handleNewImage}
      />

      <button
        type="button"
        className="primary"
        onClick={handleSubmit}
        disabled={!image || status.kind === "loading"}
      >
        {status.kind === "loading" ? "Verifying…" : "Verify"}
      </button>

      {status.kind === "result" && <VerdictView result={status.result} />}
      {status.kind === "error" && (
        <section>
          <h2>Error</h2>
          <div className="error-box">{status.message}</div>
        </section>
      )}
    </main>
  );
}
