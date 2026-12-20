import test from "node:test";
import assert from "node:assert/strict";
import { smileCareDental } from "../src/clinic.ts";
import { handleMessage, newConversation } from "../src/agent.ts";
import { Store } from "../src/store.ts";
import { dashboardMetrics, crmRows } from "../src/metrics.ts";
import { applyConfigUpdate } from "../src/config.ts";

test("dashboard metrics count bookings, enquiries, handoffs and time saved", () => {
  const store = new Store();
  let state = newConversation();
  state = handleMessage(smileCareDental, store, state, "cleaning price?").state;
  state = handleMessage(smileCareDental, store, state, "5:30 pm").state;
  handleMessage(smileCareDental, store, state, "I'm Rahul");
  handleMessage(smileCareDental, store, newConversation(), "severe pain and swelling");
  const metrics = dashboardMetrics(store, smileCareDental.id, 4);
  assert.equal(metrics.bookings, 1);
  assert.equal(metrics.handoffs, 1);
  assert.equal(metrics.estimatedMinutesSaved, 16);
  assert.match(metrics.timeSavedMethod, /4 conversations/);
  const rows = crmRows(store, smileCareDental.id);
  assert.equal(rows[0].stage, "Booked");
  assert.equal(rows[1].stage, "Needs staff");
});

test("owner can edit prices, hours and slots without code", () => {
  const updated = applyConfigUpdate(smileCareDental, {
    hoursLabel: "Mon–Sat, 9 am–9 pm",
    slots: ["9:30 am", "6:00 pm"],
    servicePrices: { Cleaning: "₹1,799" },
  });
  assert.equal(updated.hoursLabel, "Mon–Sat, 9 am–9 pm");
  assert.deepEqual(updated.slots, ["9:30 am", "6:00 pm"]);
  assert.equal(updated.services.find((s) => s.name === "Cleaning")?.priceLabel, "₹1,799");
  // Original config is untouched.
  assert.equal(smileCareDental.services.find((s) => s.name === "Cleaning")?.priceLabel, "₹1,499");
});

test("invalid config updates are rejected", () => {
  assert.throws(() => applyConfigUpdate(smileCareDental, { slots: [] }), /At least one slot/);
  assert.throws(
    () => applyConfigUpdate(smileCareDental, { servicePrices: { Whitening: "₹9,999" } }),
    /Unknown service/,
  );
});
