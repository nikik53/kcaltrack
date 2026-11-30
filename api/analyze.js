// Vercel Serverless Function: POST /api/analyze
// Body: { text?: string, image?: { data: base64, mediaType: "image/jpeg" } }
import { analyzeMeal } from "../lib/analyze.js";
import { userForCode } from "../lib/users.js";
import { countUsage } from "../lib/usage.js";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Nur POST erlaubt." });
    return;
  }

  // Zugangsschutz: jede Person hat einen eigenen Code (siehe lib/users.js).
  const user = userForCode(req.headers["x-app-key"]);
  if (!user) {
    res.status(401).json({ error: "Falscher Zugangscode. Bitte in den Einstellungen eintragen." });
    return;
  }

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const text = typeof body.text === "string" ? body.text.slice(0, 1000) : "";
  let image;
  if (body.image?.data) {
    if (!ALLOWED_TYPES.includes(body.image.mediaType)) {
      res.status(400).json({ error: "Bildformat wird nicht unterstützt." });
      return;
    }
    image = { data: String(body.image.data), mediaType: body.image.mediaType };
  }
  if (!image && !text.trim()) {
    res.status(400).json({ error: "Bitte ein Foto oder einen Text angeben." });
    return;
  }

  try {
    const estimate = await analyzeMeal({ image, text });
    await countUsage(user);
    res.status(200).json(estimate);
  } catch (err) {
    console.error(err);
    const status = err?.status === 429 ? 429 : 500;
    res.status(status).json({
      error: status === 429
        ? "Gerade zu viele Anfragen, bitte kurz warten."
        : err?.message?.startsWith("Die KI") ? err.message : "Schätzung fehlgeschlagen. Bitte nochmal versuchen.",
    });
  }
}
