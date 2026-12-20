import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { Store } from "./store.ts";
import type { ClinicConfig } from "./clinic.ts";
import type { Job } from "./jobs.ts";

export interface PersistedState {
  clinic: ClinicConfig;
  leads: Store["leads"];
  bookings: Store["bookings"];
  conversationsHandled: number;
  jobs?: Job[];
}

/** JSON file persistence with atomic replace. Swap for PostgreSQL at scale;
 *  the Store interface stays the same. */
export class JsonPersistence {
  filePath: string;
  constructor(filePath: string) {
    this.filePath = filePath;
  }

  load(fallbackClinic: ClinicConfig): { store: Store; clinic: ClinicConfig; conversationsHandled: number; jobs: Job[] } {
    const store = new Store();
    if (!existsSync(this.filePath)) {
      return { store, clinic: fallbackClinic, conversationsHandled: 0, jobs: [] };
    }
    const data = JSON.parse(readFileSync(this.filePath, "utf8")) as PersistedState;
    store.leads = data.leads ?? [];
    store.bookings = data.bookings ?? [];
    return {
      store,
      clinic: data.clinic ?? fallbackClinic,
      conversationsHandled: data.conversationsHandled ?? 0,
      jobs: data.jobs ?? [],
    };
  }

  save(state: PersistedState): void {
    mkdirSync(dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.tmp`;
    writeFileSync(tmp, JSON.stringify(state, null, 2));
    renameSync(tmp, this.filePath);
  }
}
