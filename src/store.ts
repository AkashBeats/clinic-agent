export interface Lead {
  clinicId: string;
  patientName: string;
  treatment: string;
  slot: string;
  source: string;
  status: "booked" | "enquired" | "handoff";
  createdAt: string;
}

export interface Booking {
  clinicId: string;
  patientName: string;
  treatment: string;
  dayLabel: string;
  slot: string;
}

/**
 * In-memory store for the demo and tests.
 * Production replaces this with PostgreSQL; keep the same interface so the
 * agent logic does not change.
 */
export class Store {
  leads: Lead[] = [];
  bookings: Booking[] = [];

  isSlotFree(clinicId: string, dayLabel: string, slot: string): boolean {
    return !this.bookings.some(
      (b) => b.clinicId === clinicId && b.dayLabel === dayLabel && b.slot === slot,
    );
  }

  book(booking: Booking): boolean {
    if (!this.isSlotFree(booking.clinicId, booking.dayLabel, booking.slot)) return false;
    this.bookings.push(booking);
    return true;
  }

  logLead(lead: Omit<Lead, "createdAt">): Lead {
    const row: Lead = { ...lead, createdAt: new Date().toISOString() };
    this.leads.push(row);
    return row;
  }
}
