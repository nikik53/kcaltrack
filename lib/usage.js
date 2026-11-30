// Nutzungszähler in Upstash Redis (über die Vercel-Integration "Upstash for Redis").
// Ohne Datenbank wird nichts gezählt, die App funktioniert trotzdem.

const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

export const usageEnabled = Boolean(URL_ && TOKEN);

async function redis(commands) {
  const res = await fetch(`${URL_}/pipeline`, {
    method: "POST",
    headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(commands),
  });
  if (!res.ok) throw new Error(`Redis-Fehler ${res.status}`);
  return (await res.json()).map((r) => r.result);
}

const monthKey = (d = new Date()) => d.toISOString().slice(0, 7); // z. B. "2026-11"

/** Zählt eine erfolgreiche Schätzung für diese Person. Fehler werden nur geloggt. */
export async function countUsage(name) {
  if (!usageEnabled) return;
  try {
    await redis([
      ["HINCRBY", "usage:total", name, 1],
      ["HINCRBY", `usage:${monthKey()}`, name, 1],
      ["HSET", "usage:last", name, new Date().toISOString()],
    ]);
  } catch (err) {
    console.error("Zählen fehlgeschlagen:", err);
  }
}

const toObject = (flat) => {
  const o = {};
  for (let i = 0; i < (flat?.length || 0); i += 2) o[flat[i]] = flat[i + 1];
  return o;
};

/** Liefert pro Person: gesamt, diesen Monat, letzten Monat, zuletzt benutzt. */
export async function readUsage() {
  const now = new Date();
  const prev = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1));
  const [total, month, lastMonth, last] = (await redis([
    ["HGETALL", "usage:total"],
    ["HGETALL", `usage:${monthKey(now)}`],
    ["HGETALL", `usage:${monthKey(prev)}`],
    ["HGETALL", "usage:last"],
  ])).map(toObject);
  return Object.keys(total)
    .map((name) => ({
      name,
      total: Number(total[name]) || 0,
      month: Number(month[name]) || 0,
      lastMonth: Number(lastMonth[name]) || 0,
      last: last[name] || "",
    }))
    .sort((a, b) => b.month - a.month || b.total - a.total);
}
