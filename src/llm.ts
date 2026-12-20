/** LLM intent layer. The LLM only classifies intent and extracts entities;
 *  prices, slots and booking decisions always come from clinic config and the
 *  deterministic agent. Env: LLM_API_KEY, LLM_BASE_URL (OpenAI-compatible),
 *  LLM_MODEL. Without a key, keyword fallback is used. */

export type Intent =
  | "price" | "booking" | "timings" | "location" | "urgent" | "reschedule" | "other";

export interface IntentResult {
  intent: Intent;
  treatment?: string;
  source: "llm" | "keyword";
}

const URGENT = /(severe|swelling|fever|bleeding|unbearable|emergency|pus|trauma)/i;

export function keywordIntent(text: string): IntentResult {
  const t = text.toLowerCase();
  if (URGENT.test(t)) return { intent: "urgent", source: "keyword" };
  if (/(reschedule|change.*(time|slot|appointment))/.test(t)) return { intent: "reschedule", source: "keyword" };
  if (/(price|cost|charge|how much|fees|rate)/.test(t)) return { intent: "price", source: "keyword" };
  if (/(book|appointment|slot|visit|come)/.test(t)) return { intent: "booking", source: "keyword" };
  if (/(time|timing|open|close|hours|sunday)/.test(t)) return { intent: "timings", source: "keyword" };
  if (/(where|location|address|direction|parking)/.test(t)) return { intent: "location", source: "keyword" };
  return { intent: "other", source: "keyword" };
}

export async function classifyIntent(text: string): Promise<IntentResult> {
  // Urgency is never delegated to the LLM.
  if (URGENT.test(text)) return { intent: "urgent", source: "keyword" };
  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey) return keywordIntent(text);
  try {
    const base = process.env.LLM_BASE_URL || "https://api.openai.com/v1";
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: process.env.LLM_MODEL || "gpt-4o-mini",
        temperature: 0,
        messages: [
          {
            role: "system",
            content:
              "Classify a dental clinic patient message. Reply with JSON only: " +
              '{"intent":"price|booking|timings|location|urgent|reschedule|other","treatment":"optional"}. ' +
              "The message may mix English with Tamil or Hindi words. Never invent prices.",
          },
          { role: "user", content: text.slice(0, 500) },
        ],
      }),
    });
    if (!res.ok) return keywordIntent(text);
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const parsed = JSON.parse(data.choices?.[0]?.message?.content ?? "{}") as {
      intent?: string;
      treatment?: string;
    };
    const allowed: Intent[] = ["price", "booking", "timings", "location", "urgent", "reschedule", "other"];
    if (parsed.intent && allowed.includes(parsed.intent as Intent)) {
      return { intent: parsed.intent as Intent, treatment: parsed.treatment, source: "llm" };
    }
    return keywordIntent(text);
  } catch {
    return keywordIntent(text);
  }
}
