import type { ClinicConfig, Service } from "./clinic.ts";
import type { Store } from "./store.ts";

export type Stage = "start" | "choose_slot" | "ask_name" | "booked" | "handoff" | "closed";

export interface ConversationState {
  stage: Stage;
  treatment: string;
  slot: string;
  patientName: string;
}

export interface AgentResult {
  reply: string;
  state: ConversationState;
  actions: string[];
}

export function newConversation(): ConversationState {
  return { stage: "start", treatment: "", slot: "", patientName: "" };
}

const URGENT = ["severe pain", "swelling", "fever", "bleeding", "broken tooth", "accident", "pus"];
const LATER = ["later", "not now", "maybe", "think", "tomorrow maybe"];

function findService(clinic: ClinicConfig, text: string): Service | undefined {
  return clinic.services.find((s) => s.keywords.some((k) => text.includes(k)));
}

function findSlot(clinic: ClinicConfig, text: string): string | undefined {
  const normalized = text.replace(/\s+/g, " ").trim();
  return clinic.slots.find((slot) => {
    const compact = slot.replace(":00", "").replace(" ", "");
    return normalized.includes(slot) || normalized.replace(/ /g, "").includes(compact);
  });
}

function freeSlots(clinic: ClinicConfig, store: Store, dayLabel: string): string[] {
  return clinic.slots.filter((slot) => store.isSlotFree(clinic.id, dayLabel, slot));
}

/**
 * Deterministic agent core. The LLM layer (added next) only maps messy patient
 * phrasing to these intents and rephrases FAQ answers; booking, prices and
 * handoff rules stay in code so they cannot be hallucinated.
 */
export function handleMessage(
  clinic: ClinicConfig,
  store: Store,
  state: ConversationState,
  rawText: string,
  dayLabel = "tomorrow",
): AgentResult {
  const text = rawText.toLowerCase().trim();
  const next: ConversationState = { ...state };

  // 1. Safety first: urgency always hands off, never diagnoses.
  if (URGENT.some((w) => text.includes(w))) {
    next.stage = "handoff";
    store.logLead({
      clinicId: clinic.id,
      patientName: next.patientName || "Unknown",
      treatment: next.treatment || "Urgent enquiry",
      slot: "",
      source: "WhatsApp",
      status: "handoff",
    });
    return {
      reply:
        "I am sorry you are in pain. I cannot diagnose, so I have alerted our staff right away. If swelling, fever or bleeding increases, please visit urgent care now.",
      state: next,
      actions: ["alert_staff:urgent", "log_lead:handoff"],
    };
  }

  // 2. Name capture completes a booking.
  if (next.stage === "ask_name") {
    const match = rawText.match(/(?:i am|i'm|my name is)\s+([a-zA-Z]+)/i);
    const name = match ? match[1] : rawText.trim().split(/\s+/)[0];
    next.patientName = name.charAt(0).toUpperCase() + name.slice(1);
    const booked = store.book({
      clinicId: clinic.id,
      patientName: next.patientName,
      treatment: next.treatment,
      dayLabel,
      slot: next.slot,
    });
    if (!booked) {
      const alternatives = freeSlots(clinic, store, dayLabel);
      next.stage = "choose_slot";
      next.slot = "";
      return {
        reply: `Sorry ${next.patientName}, that slot just got taken. Available ${dayLabel}: ${alternatives.join(", ")}. Which works for you?`,
        state: next,
        actions: ["booking_conflict"],
      };
    }
    next.stage = "booked";
    store.logLead({
      clinicId: clinic.id,
      patientName: next.patientName,
      treatment: next.treatment,
      slot: `${dayLabel} ${next.slot}`,
      source: "WhatsApp",
      status: "booked",
    });
    return {
      reply: `Booked, ${next.patientName}. ${next.treatment} ${dayLabel} at ${next.slot}, ${clinic.address}. Reply RESCHEDULE anytime to change.`,
      state: next,
      actions: ["log_lead:booked", "schedule_reminder", "schedule_review_request"],
    };
  }

  // 3. Slot choice.
  if (next.stage === "choose_slot") {
    if (LATER.some((w) => text.includes(w))) {
      next.stage = "closed";
      store.logLead({
        clinicId: clinic.id,
        patientName: next.patientName || "Unknown",
        treatment: next.treatment,
        slot: "",
        source: "WhatsApp",
        status: "enquired",
      });
      return {
        reply: "No problem. I will check in once tomorrow in case you still want a slot.",
        state: next,
        actions: ["log_lead:enquired", "schedule_followup"],
      };
    }
    const slot = findSlot(clinic, text);
    if (slot) {
      if (!store.isSlotFree(clinic.id, dayLabel, slot)) {
        const alternatives = freeSlots(clinic, store, dayLabel);
        return {
          reply: `That slot is taken. Available ${dayLabel}: ${alternatives.join(", ")}. Which works for you?`,
          state: next,
          actions: ["booking_conflict"],
        };
      }
      next.slot = slot;
      next.stage = "ask_name";
      return {
        reply: `Great, holding ${dayLabel} ${slot} for you. May I have your name?`,
        state: next,
        actions: ["hold_slot"],
      };
    }
  }

  // 4. Reschedule / confirm after booking.
  if (text.includes("reschedule")) {
    next.stage = "choose_slot";
    const alternatives = freeSlots(clinic, store, dayLabel);
    return {
      reply: `Sure. Available slots ${dayLabel}: ${alternatives.join(", ")}. Which should I move you to?`,
      state: next,
      actions: ["reschedule_started"],
    };
  }
  if (next.stage === "booked" && text.includes("confirm")) {
    return {
      reply: `Confirmed. See you ${dayLabel} at ${next.slot}, ${next.patientName}.`,
      state: next,
      actions: ["appointment_confirmed"],
    };
  }

  // 5. FAQs from clinic config only.
  if (text.includes("timing") || text.includes("open") || text.includes("hours")) {
    return {
      reply: `We are open ${clinic.hoursLabel}. ${clinic.closedLabel}. Want me to book a slot?`,
      state: next,
      actions: ["faq:hours"],
    };
  }
  if (text.includes("where") || text.includes("location") || text.includes("address")) {
    return {
      reply: `We are at ${clinic.address}. Want me to book a slot?`,
      state: next,
      actions: ["faq:location"],
    };
  }
  if (text.includes("parking")) {
    return { reply: clinic.parkingLabel, state: next, actions: ["faq:parking"] };
  }
  if (text.includes("insurance")) {
    return { reply: clinic.insuranceLabel, state: next, actions: ["faq:insurance"] };
  }

  // 6. Service price / booking intent.
  const service = findService(clinic, text);
  if (service) {
    next.treatment = service.name;
    next.stage = "choose_slot";
    const alternatives = freeSlots(clinic, store, dayLabel);
    return {
      reply: `${service.name} is ${service.priceLabel}. Available ${dayLabel}: ${alternatives.join(", ")}. Which works for you?`,
      state: next,
      actions: ["faq:price", "offer_slots"],
    };
  }
  if (text.includes("book") || text.includes("appointment") || text.includes("slot")) {
    next.treatment = next.treatment || "Consultation";
    next.stage = "choose_slot";
    const alternatives = freeSlots(clinic, store, dayLabel);
    return {
      reply: `Sure. Available ${dayLabel}: ${alternatives.join(", ")}. Which works for you?`,
      state: next,
      actions: ["offer_slots"],
    };
  }

  // 7. Safe fallback: menu, then handoff if still stuck (handled by caller policy).
  return {
    reply: `Hi, thanks for messaging ${clinic.name}. I can help with prices, timings and booking a slot. What do you need?`,
    state: next,
    actions: ["fallback_menu"],
  };
}

export function reminderMessage(clinic: ClinicConfig, name: string, treatment: string, dayLabel: string, slot: string): string {
  return `Reminder: ${name}, your ${treatment.toLowerCase()} at ${clinic.name} is ${dayLabel} at ${slot}. Reply Confirm or Reschedule.`;
}

export function reviewRequestMessage(clinic: ClinicConfig, name: string): string {
  return `Thanks for visiting ${clinic.name}, ${name}. Hope you are feeling better. If we did well, a Google review helps other patients find us: ${clinic.googleReviewUrl}`;
}
