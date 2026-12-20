import type { Store } from "./store.ts";

export interface DashboardMetrics {
  conversationsHandled: number;
  bookings: number;
  enquiries: number;
  handoffs: number;
  afterHoursCaptured: number;
  estimatedMinutesSaved: number;
  timeSavedMethod: string;
  pipeline: Record<string, number>;
}

/**
 * Honest metrics: time saved is an estimate with the method shown to the clinic.
 * Default assumption: a manual WhatsApp reply + booking takes staff ~4 minutes.
 */
export function dashboardMetrics(
  store: Store,
  clinicId: string,
  conversationsHandled: number,
  afterHoursCaptured = 0,
  minutesPerManualConversation = 4,
): DashboardMetrics {
  const leads = store.leads.filter((l) => l.clinicId === clinicId);
  const bookings = store.bookings.filter((b) => b.clinicId === clinicId);
  const pipeline: Record<string, number> = {
    enquiry: leads.filter((l) => l.status === "enquired").length,
    booked: leads.filter((l) => l.status === "booked").length,
    handoff: leads.filter((l) => l.status === "handoff").length,
  };
  return {
    conversationsHandled,
    bookings: bookings.length,
    enquiries: pipeline.enquiry,
    handoffs: pipeline.handoff,
    afterHoursCaptured,
    estimatedMinutesSaved: conversationsHandled * minutesPerManualConversation,
    timeSavedMethod: `${conversationsHandled} conversations × ${minutesPerManualConversation} min average manual handling`,
    pipeline,
  };
}

export function crmRows(store: Store, clinicId: string) {
  return store.leads
    .filter((l) => l.clinicId === clinicId)
    .map((l) => ({
      patient: l.patientName,
      treatment: l.treatment,
      slot: l.slot,
      source: l.source,
      stage: l.status === "booked" ? "Booked" : l.status === "handoff" ? "Needs staff" : "Enquiry",
      createdAt: l.createdAt,
    }));
}
