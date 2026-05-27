# Chipotle Food Verifier (POC)

A proof-of-concept that verifies a Chipotle photo against a structured claim about what was ordered, using an off-the-shelf vision-language model.

- **No persistence.** The image lives only in the browser tab until the page is reloaded.
- **Chipotle only.** Menu is a hardcoded TypeScript constant shared between frontend and backend.
- **Thin backend proxy** keeps the VLM API key off the client.

See [product-spec.md](./product-spec.md) and [technical-spec.md](./technical-spec.md) for the full design.

## Layout

```
shared/   Chipotle menu + TypeScript types shared by web and server
server/   Hono backend on Node — single /api/verify endpoint
web/      Vite + React + TypeScript single-page app
```

## Prerequisites

- Node 20+
- A Google Gemini API key from https://aistudio.google.com/apikey (the default provider; free tier is plenty for the POC)

## Setup

```bash
npm install
cp .env.example .env
# edit .env and set VLM_API_KEY to your Gemini key
```

## Run (local dev)

```bash
npm run dev
```

This starts both processes:

- Backend at http://localhost:8787
- Frontend at http://localhost:5173

The Vite dev server proxies `/api/*` to the backend, so the frontend just calls `/api/verify` directly.

Open http://localhost:5173, build a Chipotle claim, attach a photo, and submit.

## Configuration

All backend config is via environment variables (loaded from `.env` at the repo root). See [.env.example](./.env.example).

| Var | Default | Purpose |
| --- | --- | --- |
| `VLM_PROVIDER` | `gemini` | `gemini` or `stub` (stub returns a canned response — useful for offline UI work) |
| `VLM_MODEL` | `gemini-2.5-flash` | Model id |
| `VLM_API_KEY` | _(required for gemini)_ | Provider API key |
| `ALLOWED_ORIGIN` | `http://localhost:5173` | CORS origin allowlist |
| `PORT` | `8787` | Backend port |
| `MAX_IMAGE_MB` | `10` | Upload size cap |
| `RESIZE_LONG_EDGE_PX` | `1024` | Long-edge resize target before sending to the VLM |

## Useful commands

```bash
npm run typecheck     # tsc across all workspaces
npm run build         # build server + web
npm run dev:server    # run only the backend
npm run dev:web       # run only the frontend
```

## Deploy notes

The structure is local-first but deploy-ready:

- **Frontend** → static host (Vercel, Netlify, Cloudflare Pages). `npm run build --workspace web` emits `web/dist`.
- **Backend** → Node-friendly host (Fly.io, Render, Railway, or a Vercel serverless function). The Hono app is `app.fetch`-compatible and runs on Workers too.
- Set `ALLOWED_ORIGIN` to the deployed frontend origin.
- **Before going public**, add a shared-secret header or basic auth on `/api/verify` so the proxy isn't an open invocation surface for anyone with the URL — the POC has no auth.
