import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { smileCareDental } from "./clinic.ts";
import type { ClinicConfig } from "./clinic.ts";
import { handleMessage, newConversation } from "./agent.ts";
import type { ConversationState } from "./agent.ts";
import { dashboardMetrics, crmRows } from "./metrics.ts";
import { applyConfigUpdate } from "./config.ts";
import { JsonPersistence } from "./persistence.ts";
import { authEnabled, checkPassword, createSessionToken, isAuthorised } from "./auth.ts";
import { parseInbound, sendWhatsAppText, verifySignature, verifyWebhookChallenge } from "./whatsapp.ts";
import { JobQueue } from "./jobs.ts";

const persistence = new JsonPersistence(process.env.DATA_FILE || join(process.cwd(), "data", "store.json"));
const loaded = persistence.load(smileCareDental);
const store = loaded.store;
let clinic: ClinicConfig = loaded.clinic;
let conversationsHandled = loaded.conversationsHandled;
const sessions = new Map<string, ConversationState>();
const jobs = new JobQueue();
jobs.jobs = loaded.jobs;
const port = Number(process.env.PORT || 3000);
const here = dirname(fileURLToPath(import.meta.url));

function persist(): void {
  persistence.save({ clinic, leads: store.leads, bookings: store.bookings, conversationsHandled, jobs: jobs.jobs });
}

function sendJson(res: import("node:http").ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

function readBody(req: import("node:http").IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 65_536) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });
    req.on("end", () => resolve(raw));
    req.on("error", reject);
  });
}

function requireAuth(req: import("node:http").IncomingMessage, res: import("node:http").ServerResponse): boolean {
  if (isAuthorised(req.headers.cookie, req.headers.authorization)) return true;
  sendJson(res, 401, { error: "Login required. POST /api/login with your owner password." });
  return false;
}

function processPatientMessage(sessionId: string, text: string) {
  const state = sessions.get(sessionId) || newConversation();
  const result = handleMessage(clinic, store, state, text);
  sessions.set(sessionId, result.state);
  conversationsHandled += 1;
  const lastLead = store.leads[store.leads.length - 1];
  if (lastLead) {
    jobs.scheduleFromActions(result.actions, lastLead.patientName, lastLead.treatment, lastLead.slot);
  }
  persist();
  return result;
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://localhost");

  if (req.method === "GET" && url.pathname === "/health") {
    sendJson(res, 200, { ok: true, service: "clinic-agent", clinic: clinic.name, auth: authEnabled() });
    return;
  }

  if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/dashboard" || url.pathname === "/onboard")) {
    const page = url.pathname === "/onboard" ? "onboard.html" : "dashboard.html";
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(readFileSync(join(here, "..", "public", page), "utf8"));
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/login") {
    try {
      const body = JSON.parse((await readBody(req)) || "{}");
      if (!authEnabled()) {
        sendJson(res, 200, { ok: true, note: "Demo mode: OWNER_PASSWORD not set, auth disabled." });
        return;
      }
      if (!checkPassword(String(body.password || ""))) {
        sendJson(res, 401, { error: "Wrong password" });
        return;
      }
      res.writeHead(200, {
        "content-type": "application/json",
        "set-cookie": `clinic_session=${createSessionToken()}; HttpOnly; Path=/; Max-Age=604800; SameSite=Lax`,
      });
      res.end(JSON.stringify({ ok: true }));
    } catch {
      sendJson(res, 400, { error: "Invalid JSON body." });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/dashboard") {
    if (!requireAuth(req, res)) return;
    sendJson(res, 200, {
      clinic,
      metrics: dashboardMetrics(store, clinic.id, conversationsHandled),
      crm: crmRows(store, clinic.id),
      bookings: store.bookings,
      jobs: jobs.jobs,
    });
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/clinic/config") {
    if (!requireAuth(req, res)) return;
    try {
      const body = JSON.parse((await readBody(req)) || "{}");
      clinic = applyConfigUpdate(clinic, body);
      persist();
      sendJson(res, 200, { ok: true, clinic });
    } catch (error) {
      sendJson(res, 400, { error: error instanceof Error ? error.message : "Invalid config update" });
    }
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/crm/stage") {
    if (!requireAuth(req, res)) return;
    try {
      const body = JSON.parse((await readBody(req)) || "{}");
      const lead = store.leads[Number(body.index)];
      const stage = String(body.stage || "");
      if (!lead || !["booked", "enquired", "handoff"].includes(stage)) {
        sendJson(res, 400, { error: "Send { index, stage: booked|enquired|handoff }" });
        return;
      }
      lead.status = stage as typeof lead.status;
      persist();
      sendJson(res, 200, { ok: true, crm: crmRows(store, clinic.id) });
    } catch {
      sendJson(res, 400, { error: "Invalid JSON body." });
    }
    return;
  }

  if (req.method === "GET" && url.pathname === "/api/crm/export.csv") {
    if (!requireAuth(req, res)) return;
    const rows = crmRows(store, clinic.id);
    const csv = ["patient,treatment,slot,source,stage,created_at"]
      .concat(rows.map((r) => [r.patient, r.treatment, r.slot, r.source, r.stage, r.createdAt]
        .map((v) => `"${String(v).replaceAll('"', '""')}"`).join(",")))
      .join("\n");
    res.writeHead(200, { "content-type": "text/csv", "content-disposition": "attachment; filename=crm.csv" });
    res.end(csv);
    return;
  }

  if (req.method === "POST" && url.pathname === "/api/jobs/run-due") {
    if (!requireAuth(req, res)) return;
    const sent = jobs.runDue(clinic.name, clinic.googleReviewUrl);
    persist();
    sendJson(res, 200, { ok: true, sent: sent.map((s) => ({ kind: s.job.kind, message: s.message })) });
    return;
  }

  // WhatsApp Cloud API webhook (Meta or BSP with the same shape).
  if (req.method === "GET" && url.pathname === "/webhook/whatsapp") {
    const challenge = verifyWebhookChallenge(url.searchParams);
    if (challenge) {
      res.writeHead(200, { "content-type": "text/plain" });
      res.end(challenge);
    } else {
      sendJson(res, 403, { error: "Webhook verification failed" });
    }
    return;
  }

  if (req.method === "POST" && url.pathname === "/webhook/whatsapp") {
    const raw = await readBody(req).catch(() => "");
    if (!verifySignature(raw, req.headers["x-hub-signature-256"] as string | undefined)) {
      sendJson(res, 403, { error: "Invalid signature" });
      return;
    }
    try {
      const payload = JSON.parse(raw || "{}");
      for (const msg of parseInbound(payload)) {
        const result = processPatientMessage(`wa:${msg.from}`, msg.text);
        await sendWhatsAppText(msg.from, result.reply);
      }
      sendJson(res, 200, { ok: true });
    } catch {
      sendJson(res, 400, { error: "Invalid webhook payload" });
    }
    return;
  }

  if (req.method === "POST" && url.pathname === "/demo/message") {
    try {
      const body = JSON.parse((await readBody(req)) || "{}");
      const sessionId = String(body.sessionId || "demo").slice(0, 80);
      const text = String(body.text || "").slice(0, 2_000);
      if (sessions.size > 1_000 && !sessions.has(sessionId)) sessions.clear();
      const result = processPatientMessage(sessionId, text);
      sendJson(res, 200, { reply: result.reply, actions: result.actions, leads: store.leads, bookings: store.bookings });
    } catch {
      sendJson(res, 400, { error: "Invalid JSON body. Send { sessionId, text }." });
    }
    return;
  }

  sendJson(res, 404, { error: "Not found. Try GET /dashboard, /onboard, /health or POST /demo/message." });
});

server.listen(port, () => {
  console.log(`clinic-agent listening on http://localhost:${port} (dashboard /dashboard, onboarding /onboard)`);
  if (!authEnabled()) console.log("WARNING: demo mode, OWNER_PASSWORD not set, dashboard APIs are open.");
});
