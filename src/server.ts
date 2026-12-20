import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { smileCareDental } from "./clinic.ts";
import type { ClinicConfig } from "./clinic.ts";
import { handleMessage, newConversation } from "./agent.ts";
import type { ConversationState } from "./agent.ts";
import { Store } from "./store.ts";
import { dashboardMetrics, crmRows } from "./metrics.ts";
import { applyConfigUpdate } from "./config.ts";

const store = new Store();
const sessions = new Map<string, ConversationState>();
let clinic: ClinicConfig = smileCareDental;
let conversationsHandled = 0;
const port = Number(process.env.PORT || 3000);
const here = dirname(fileURLToPath(import.meta.url));

function sendJson(res: import("node:http").ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

function readBody(req: import("node:http").IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 16_384) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });
    req.on("end", () => resolve(raw));
    req.on("error", reject);
  });
}

const server = createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/health") {
    sendJson(res, 200, { ok: true, service: "clinic-agent", clinic: clinic.name });
    return;
  }

  if (req.method === "GET" && (req.url === "/" || req.url === "/dashboard")) {
    const html = readFileSync(join(here, "..", "public", "dashboard.html"), "utf8");
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(html);
    return;
  }

  if (req.method === "GET" && req.url === "/api/dashboard") {
    sendJson(res, 200, {
      clinic,
      metrics: dashboardMetrics(store, clinic.id, conversationsHandled),
      crm: crmRows(store, clinic.id),
      bookings: store.bookings,
    });
    return;
  }

  if (req.method === "POST" && req.url === "/api/clinic/config") {
    try {
      const body = JSON.parse((await readBody(req)) || "{}");
      clinic = applyConfigUpdate(clinic, body);
      sendJson(res, 200, { ok: true, clinic });
    } catch (error) {
      sendJson(res, 400, { error: error instanceof Error ? error.message : "Invalid config update" });
    }
    return;
  }

  // Demo chat endpoint. The WhatsApp BSP webhook adapter will call the same
  // handleMessage core once a provider and clinic number are connected.
  if (req.method === "POST" && req.url === "/demo/message") {
    try {
      const body = JSON.parse((await readBody(req)) || "{}");
      const sessionId = String(body.sessionId || "demo").slice(0, 80);
      const text = String(body.text || "").slice(0, 2_000);
      if (sessions.size > 1_000 && !sessions.has(sessionId)) sessions.clear();
      const state = sessions.get(sessionId) || newConversation();
      const result = handleMessage(clinic, store, state, text);
      sessions.set(sessionId, result.state);
      conversationsHandled += 1;
      sendJson(res, 200, {
        reply: result.reply,
        actions: result.actions,
        leads: store.leads,
        bookings: store.bookings,
      });
    } catch {
      sendJson(res, 400, { error: "Invalid JSON body. Send { sessionId, text }." });
    }
    return;
  }

  sendJson(res, 404, { error: "Not found. Try GET /dashboard, GET /health or POST /demo/message." });
});

server.listen(port, () => {
  console.log(`clinic-agent listening on http://localhost:${port} (dashboard at /dashboard)`);
});
