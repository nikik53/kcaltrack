// Lokaler Entwicklungsserver: liefert public/ aus und leitet /api/analyze an die Funktion weiter.
// Start: OPENAI_API_KEY=... node scripts/dev-server.js   (oder MOCK_AI=1 node scripts/dev-server.js zum Testen ohne KI)
import http from "node:http";
import fs from "node:fs/promises";
import path from "node:path";
import handler from "../api/analyze.js";
import statsHandler from "../api/stats.js";

const PORT = process.env.PORT || 3000;
const ROOT = path.join(import.meta.dirname, "..", "public");
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml",
};

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/api/analyze") {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    req.body = raw;
    res.status = (code) => { res.statusCode = code; return res; };
    res.json = (obj) => { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(obj)); };
    return handler(req, res);
  }
  if (url.pathname === "/api/stats") return statsHandler(req, res);
  const file = path.join(ROOT, path.normalize(url.pathname === "/" ? "/index.html" : url.pathname));
  if (!file.startsWith(ROOT)) { res.statusCode = 403; return res.end(); }
  try {
    const data = await fs.readFile(file);
    res.setHeader("Content-Type", TYPES[path.extname(file)] || "application/octet-stream");
    res.end(data);
  } catch {
    res.statusCode = 404; res.end("Nicht gefunden");
  }
}).listen(PORT, () => console.log(`Kcaltrack läuft auf http://localhost:${PORT}`));
