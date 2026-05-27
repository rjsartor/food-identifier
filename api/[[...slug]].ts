import { handle } from "@hono/node-server/vercel";
import type { IncomingMessage, ServerResponse } from "node:http";
import app from "../server/src/app.js";

const honoHandler = handle(app);

function readRawBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  if (req.method !== "GET" && req.method !== "HEAD" && !("rawBody" in req)) {
    (req as IncomingMessage & { rawBody: Buffer }).rawBody = await readRawBody(req);
  }
  return honoHandler(req as Parameters<typeof honoHandler>[0], res as Parameters<typeof honoHandler>[1]);
}
