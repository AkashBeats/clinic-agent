import { createHmac, timingSafeEqual } from "node:crypto";

/** Official WhatsApp Business Platform (Cloud API) adapter.
 *  Works direct with Meta or through a BSP that exposes the same API shape.
 *  Env: WHATSAPP_VERIFY_TOKEN, WHATSAPP_APP_SECRET, WHATSAPP_ACCESS_TOKEN,
 *       WHATSAPP_PHONE_NUMBER_ID */

export function verifyWebhookChallenge(query: URLSearchParams): string | null {
  const mode = query.get("hub.mode");
  const token = query.get("hub.verify_token");
  const challenge = query.get("hub.challenge");
  if (mode === "subscribe" && token && token === process.env.WHATSAPP_VERIFY_TOKEN) {
    return challenge;
  }
  return null;
}

export function verifySignature(rawBody: string, signatureHeader: string | undefined): boolean {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!appSecret) return true; // not configured yet (demo); set it before go-live
  if (!signatureHeader?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", appSecret).update(rawBody).digest("hex");
  const given = signatureHeader.slice("sha256=".length);
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export interface InboundMessage {
  from: string;
  text: string;
  messageId: string;
}

export function parseInbound(payload: unknown): InboundMessage[] {
  const messages: InboundMessage[] = [];
  const entries = (payload as { entry?: unknown[] })?.entry ?? [];
  for (const entry of entries as Array<Record<string, unknown>>) {
    for (const change of (entry.changes as Array<Record<string, unknown>>) ?? []) {
      const value = change.value as Record<string, unknown> | undefined;
      for (const msg of (value?.messages as Array<Record<string, unknown>>) ?? []) {
        const text = (msg.text as Record<string, unknown> | undefined)?.body;
        if (typeof text === "string" && typeof msg.from === "string") {
          messages.push({ from: msg.from, text, messageId: String(msg.id ?? "") });
        }
      }
    }
  }
  return messages;
}

export async function sendWhatsAppText(to: string, body: string): Promise<{ sent: boolean; reason?: string }> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) {
    return { sent: false, reason: "WhatsApp credentials not configured" };
  }
  const res = await fetch(`https://graph.facebook.com/v21.0/${phoneNumberId}/messages`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body } }),
  });
  if (!res.ok) return { sent: false, reason: `Graph API ${res.status}` };
  return { sent: true };
}
