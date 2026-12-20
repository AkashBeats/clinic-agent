import test from "node:test";
import assert from "node:assert/strict";
import { smileCareDental } from "../src/clinic.ts";
import { handleMessage, newConversation } from "../src/agent.ts";
import { Store } from "../src/store.ts";

test("price question answers from clinic config and offers slots", () => {
  const store = new Store();
  const result = handleMessage(smileCareDental, store, newConversation(), "How much is cleaning? Any slot tomorrow?");
  assert.match(result.reply, /₹1,499/);
  assert.match(result.reply, /5:30 pm/);
  assert.equal(result.state.stage, "choose_slot");
});

test("happy path books, logs lead and schedules reminder", () => {
  const store = new Store();
  let state = newConversation();
  state = handleMessage(smileCareDental, store, state, "cleaning price?").state;
  state = handleMessage(smileCareDental, store, state, "tomorrow 5:30 pm").state;
  const result = handleMessage(smileCareDental, store, state, "I'm Rahul");
  assert.match(result.reply, /Booked, Rahul/);
  assert.equal(store.bookings.length, 1);
  assert.equal(store.leads[0].status, "booked");
  assert.ok(result.actions.includes("schedule_reminder"));
});

test("double booking is blocked with alternatives", () => {
  const store = new Store();
  store.book({ clinicId: smileCareDental.id, patientName: "Asha", treatment: "Cleaning", dayLabel: "tomorrow", slot: "5:30 pm" });
  let state = newConversation();
  state = handleMessage(smileCareDental, store, state, "cleaning").state;
  const result = handleMessage(smileCareDental, store, state, "5:30 pm");
  assert.match(result.reply, /taken/);
  assert.equal(store.bookings.length, 1);
});

test("urgent pain hands off and never diagnoses", () => {
  const store = new Store();
  const result = handleMessage(smileCareDental, store, newConversation(), "I have severe pain and swelling");
  assert.equal(result.state.stage, "handoff");
  assert.match(result.reply, /cannot diagnose/);
  assert.ok(result.actions.includes("alert_staff:urgent"));
});

test("timings FAQ and unknown fallback stay safe", () => {
  const store = new Store();
  const timings = handleMessage(smileCareDental, store, newConversation(), "what are your timings?");
  assert.match(timings.reply, /10 am–8 pm/);
  const fallback = handleMessage(smileCareDental, store, newConversation(), "hello there");
  assert.match(fallback.reply, /prices, timings and booking/);
});

test("maybe later logs an enquiry and schedules one follow-up", () => {
  const store = new Store();
  let state = newConversation();
  state = handleMessage(smileCareDental, store, state, "root canal cost?").state;
  const result = handleMessage(smileCareDental, store, state, "maybe later");
  assert.equal(store.leads[0].status, "enquired");
  assert.ok(result.actions.includes("schedule_followup"));
});
