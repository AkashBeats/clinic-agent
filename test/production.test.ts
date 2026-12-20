import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHmac } from "node:crypto";
import { smileCareDental } from "../src/clinic.ts";
import { Store } from "../src/store.ts";
import { JsonPersistence } from "../src/persistence.ts";
import { checkPassword, createSessionToken, verifySessionToken } from "../src/auth.ts";
import { parseInbound, verifySignature, verifyWebhookChallenge } from "../src/whatsapp.ts";
import { classifyIntent, keywordIntent } from "../src/llm.ts";
import { JobQueue } from "../src/jobs.ts";

test("persistence survives restart", () => {
  const file = join(mkdtempSync(join(tmpdir(), "clinic-")), "store.json");
  const persistence = new JsonPersistence(file);
  const store = new Store();
  store.logLead({ clinicId: "c1", patientName: "Rahul", treatment: "Cleaning", slot: "tomorrow 5:30 pm", source: "WhatsApp", status: "booked" });
  store.book({ clinicId: "c1", patientName: "Rahul", treatment: "Cleaning", dayLabel: "tomorrow", slot: "5:30 pm" });
  persistence.save({ clinic: smileCareDental, leads: store.leads, bookings: store.bookings, conversationsHandled: 3 });
  const loaded = persistence.load(smileCareDental);
  assert.equal(loaded.store.leads.length, 1);
  assert.equal(loaded.store.bookings.length, 1);
  assert.equal(loaded.conversationsHandled, 3);
  assert.equal(loaded.store.isSlotFree("c1", "tomorrow", "5:30 pm"), false);
});

test("owner auth: password check and session expiry", () => {
  process.env.OWNER_PASSWORD = "s3cret-owner";
  process.env.SESSION_SECRET = "test-secret";
  assert.equal(checkPassword("s3cret-owner"), true);
  assert.equal(checkPassword("wrong"), false);
  const token = createSessionToken(1_000_000);
  assert.equal(verifySessionToken(token, 1_000_001), true);
  assert.equal(verifySessionToken(token, 1_000_000 + 8 * 24 * 3600_000), false);
  assert.equal(verifySessionToken(token + "x", 1_000_001), false);
  delete process.env.OWNER_PASSWORD;
  delete process.env.SESSION_SECRET;
});

test("whatsapp webhook verification, signature and parsing", () => {
  process.env.WHATSAPP_VERIFY_TOKEN = "verify-me";
  process.env.WHATSAPP_APP_SECRET = "app-secret";
  const query = new URLSearchParams({ "hub.mode": "subscribe", "hub.verify_token": "verify-me", "hub.challenge": "12345" });
  assert.equal(verifyWebhookChallenge(query), "12345");
  query.set("hub.verify_token", "nope");
  assert.equal(verifyWebhookChallenge(query), null);

  const body = JSON.stringify({ entry: [{ changes: [{ value: { messages: [{ from: "919999999999", id: "wamid.1", text: { body: "cleaning price?" } }] } }] }] });
  const sig = "sha256=" + createHmac("sha256", "app-secret").update(body).digest("hex");
  assert.equal(verifySignature(body, sig), true);
  assert.equal(verifySignature(body, "sha256=deadbeef"), false);
  const parsed = parseInbound(JSON.parse(body));
  assert.deepEqual(parsed, [{ from: "919999999999", text: "cleaning price?", messageId: "wamid.1" }]);
  delete process.env.WHATSAPP_VERIFY_TOKEN;
  delete process.env.WHATSAPP_APP_SECRET;
});

test("intent layer: urgency never delegated, keyword fallback works", async () => {
  assert.equal(keywordIntent("how much for root canal?").intent, "price");
  assert.equal(keywordIntent("clinic timings Sunday?").intent, "timings");
  const urgent = await classifyIntent("severe swelling, need help");
  assert.equal(urgent.intent, "urgent");
  assert.equal(urgent.source, "keyword");
});

test("jobs schedule from actions and run when due", () => {
  const queue = new JobQueue();
  const now = new Date("2026-12-20T10:00:00Z");
  queue.scheduleFromActions(["schedule_reminder", "schedule_review_request"], "Rahul", "Cleaning", "tomorrow 5:30 pm", now);
  assert.equal(queue.jobs.length, 2);
  assert.equal(queue.runDue("SmileCare Dental", "https://example.com/review", now).length, 0);
  const later = new Date(now.getTime() + 31 * 3600_000);
  const sent = queue.runDue("SmileCare Dental", "https://example.com/review", later);
  assert.equal(sent.length, 2);
  assert.match(sent[0].message, /reminder/);
  assert.match(sent[1].message, /Google review/);
  assert.equal(queue.runDue("SmileCare Dental", "x", later).length, 0);
});
