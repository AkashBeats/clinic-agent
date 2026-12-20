import type { ClinicConfig } from "./clinic.ts";

export interface ConfigUpdate {
  name?: string;
  area?: string;
  address?: string;
  hoursLabel?: string;
  slots?: string[];
  googleReviewUrl?: string;
  servicePrices?: Record<string, string>;
}

/** Validate and apply an owner edit to clinic config. Prices only change here. */
export function applyConfigUpdate(clinic: ClinicConfig, update: ConfigUpdate): ClinicConfig {
  const next: ClinicConfig = {
    ...clinic,
    services: clinic.services.map((s) => ({ ...s, keywords: [...s.keywords] })),
    slots: [...clinic.slots],
  };
  if (update.name !== undefined) {
    if (!update.name.trim()) throw new Error("Clinic name cannot be empty");
    next.name = update.name.trim();
  }
  if (update.area !== undefined) next.area = update.area.trim();
  if (update.address !== undefined) next.address = update.address.trim();
  if (update.hoursLabel !== undefined) {
    if (!update.hoursLabel.trim()) throw new Error("Hours cannot be empty");
    next.hoursLabel = update.hoursLabel.trim();
  }
  if (update.slots !== undefined) {
    if (!Array.isArray(update.slots) || update.slots.length === 0) {
      throw new Error("At least one slot is required");
    }
    next.slots = update.slots.map((s) => String(s).trim()).filter(Boolean);
  }
  if (update.googleReviewUrl !== undefined) next.googleReviewUrl = update.googleReviewUrl.trim();
  if (update.servicePrices) {
    for (const [serviceName, priceLabel] of Object.entries(update.servicePrices)) {
      const service = next.services.find((s) => s.name.toLowerCase() === serviceName.toLowerCase());
      if (!service) throw new Error(`Unknown service: ${serviceName}`);
      if (!String(priceLabel).trim()) throw new Error(`Price for ${serviceName} cannot be empty`);
      service.priceLabel = String(priceLabel).trim();
    }
  }
  return next;
}
