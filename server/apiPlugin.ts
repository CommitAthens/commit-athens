import type { IncomingMessage, ServerResponse } from "node:http";
import { readFileSync } from "node:fs";
import type { Plugin } from "vite";
import { createSessionStore } from "./sessions.ts";

const MAX_BODY_BYTES = 6 * 1024 * 1024;

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

function readJson(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size <= MAX_BODY_BYTES) chunks.push(c); // keep draining so we can still reply
    });
    req.on("end", () => {
      if (size > MAX_BODY_BYTES) {
        reject(Object.assign(new Error("body too large"), { status: 413 }));
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(new Error("invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

/** Adds the /api/sessions routes to the Vite dev server. See docs/SPEC.md "API". */
export function apiPlugin(): Plugin {
  const store = createSessionStore();
  return {
    name: "scanplay-api",
    configureServer(server) {
      // The public https URL from `npm run tunnel` (it tees cloudflared output to .tunnel.log).
      // The laptop stays on localhost; only the QR code points at the tunnel.
      server.middlewares.use("/api/public-url", (_req, res) => {
        let url: string | null = null;
        try {
          const log = readFileSync(".tunnel.log", "utf8");
          url =
            log.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/g)?.pop() ??
            null;
        } catch {
          // no tunnel running
        }
        send(res, 200, { url });
      });

      server.middlewares.use("/api/sessions", (req, res) => {
        // One line per API call in the dev-server terminal, to debug phone <-> laptop.
        res.on("finish", () =>
          console.log(
            `[api] ${req.method} /api/sessions${req.url} -> ${res.statusCode}`,
          ),
        );
        void handle(req, res).catch((err: unknown) => {
          const status =
            err instanceof Error &&
            "status" in err &&
            typeof err.status === "number"
              ? err.status
              : 400;
          send(res, status, {
            error: err instanceof Error ? err.message : "bad request",
          });
        });
      });

      async function handle(req: IncomingMessage, res: ServerResponse) {
        // req.url is relative to the mount path, e.g. "/", "/abc123", "/abc123/frames"
        const parts = (req.url ?? "/").split("?")[0].split("/").filter(Boolean);
        if (req.method === "POST" && parts.length === 0)
          return send(res, 201, store.create());
        if (req.method === "GET" && parts.length === 1) {
          const s = store.get(parts[0]);
          return s
            ? send(res, 200, s)
            : send(res, 404, { error: "session not found" });
        }
        if (
          req.method === "POST" &&
          parts.length === 2 &&
          parts[1] === "frames"
        ) {
          const body = (await readJson(req)) as { frames?: unknown };
          const result = store.upload(parts[0], body.frames);
          if (result === null)
            return send(res, 404, { error: "session not found" });
          if (typeof result === "string")
            return send(res, 400, { error: result });
          return send(res, 200, result);
        }
        send(res, 404, { error: "not found" });
      }
    },
  };
}
