// Übersicht, wer wie oft schätzt: GET /api/stats?code=<ADMIN_CODE>
import { readUsage, usageEnabled } from "../lib/usage.js";

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export default async function handler(req, res) {
  const admin = process.env.ADMIN_CODE;
  const code = new URL(req.url, "http://x").searchParams.get("code");
  const send = (status, body) => {
    res.statusCode = status;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.end(`<!DOCTYPE html><html lang="de"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Kcaltrack – Nutzung</title>
<style>body{font-family:system-ui,sans-serif;background:#0f172a;color:#e2e8f0;padding:16px}
table{border-collapse:collapse;width:100%}th,td{padding:8px;border-bottom:1px solid #334155;text-align:left}
td.n{text-align:right}th.n{text-align:right}</style></head><body>${body}</body></html>`);
  };

  if (!admin) return send(503, "<p>ADMIN_CODE ist in Vercel nicht gesetzt.</p>");
  if (code !== admin) return send(401, "<p>Falscher Code.</p>");
  if (!usageEnabled) return send(503, "<p>Keine Datenbank verbunden (Upstash Redis in Vercel hinzufügen).</p>");

  try {
    const rows = await readUsage();
    const fmt = (iso) => iso ? new Date(iso).toLocaleString("de-AT", { timeZone: "Europe/Vienna", dateStyle: "short", timeStyle: "short" }) : "–";
    const body = rows.length === 0 ? "<p>Noch keine Schätzungen.</p>" : `
<h1>Nutzung</h1>
<table><tr><th>Name</th><th class="n">Dieser Monat</th><th class="n">Letzter Monat</th><th class="n">Gesamt</th><th>Zuletzt</th></tr>
${rows.map((r) => `<tr><td>${esc(r.name)}</td><td class="n">${r.month}</td><td class="n">${r.lastMonth}</td><td class="n">${r.total}</td><td>${fmt(r.last)}</td></tr>`).join("")}
</table>`;
    send(200, body);
  } catch (err) {
    console.error(err);
    send(500, "<p>Daten konnten nicht geladen werden.</p>");
  }
}
