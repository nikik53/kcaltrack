// Gemeinsame Logik: schätzt Kalorien und Makros einer Mahlzeit mit Claude.
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";

const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";

const Item = z.object({
  name: z.string(),
  amount: z.string(),
  kcal: z.number(),
  protein_g: z.number(),
  carbs_g: z.number(),
  fat_g: z.number(),
});

const MealEstimate = z.object({
  title: z.string(),
  items: z.array(Item),
  kcal: z.number(),
  protein_g: z.number(),
  carbs_g: z.number(),
  fat_g: z.number(),
  confidence: z.enum(["hoch", "mittel", "niedrig"]),
  note: z.string(),
});

const SYSTEM = `Du bist ein erfahrener Ernährungsberater. Du schätzt Kalorien und Makronährstoffe von Mahlzeiten anhand eines Fotos und/oder einer kurzen Beschreibung.

Regeln:
- Erkenne die einzelnen Bestandteile und schätze realistische Portionsgrößen (Teller, Besteck, Hände, Verpackungen als Größenreferenz nutzen).
- Angaben des Nutzers im Text (Menge, Marke, Zubereitung, "nur die Hälfte gegessen") haben Vorrang vor dem, was du im Bild vermutest.
- Berücksichtige versteckte Kalorien wie Öl, Butter, Saucen und Dressings, wenn sie typisch sind.
- Werte pro Bestandteil angeben; die Gesamtwerte sind die Summe.
- kcal ganzzahlig, Makros in Gramm auf eine Nachkommastelle.
- title: kurzer deutscher Name der Mahlzeit (max. 5 Wörter).
- amount: Menge auf Deutsch, z. B. "ca. 150 g" oder "1 Scheibe".
- note: ein kurzer Satz auf Deutsch, was unsicher war oder angenommen wurde. Leer lassen, wenn nichts zu sagen ist.
- Wenn auf dem Bild kein Essen und kein Getränk zu sehen ist und der Text auch keins beschreibt: items leer, alle Werte 0, confidence "niedrig", und in note erklären, warum.`;

const client = new Anthropic();

/**
 * @param {{ image?: { data: string, mediaType: string }, text?: string }} input
 */
export async function analyzeMeal({ image, text }) {
  if (process.env.MOCK_AI === "1") return mockEstimate(text);

  const content = [];
  if (image) {
    content.push({
      type: "image",
      source: { type: "base64", media_type: image.mediaType, data: image.data },
    });
  }
  content.push({
    type: "text",
    text: text?.trim()
      ? `Beschreibung des Nutzers: ${text.trim()}`
      : "Keine Beschreibung, bitte nur anhand des Fotos schätzen.",
  });

  const response = await client.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: "low", format: zodOutputFormat(MealEstimate) },
    system: SYSTEM,
    messages: [{ role: "user", content }],
  });

  if (response.stop_reason === "refusal") {
    throw new Error("Die KI konnte diese Anfrage nicht bearbeiten.");
  }
  if (!response.parsed_output) {
    throw new Error("Die KI hat keine verwertbare Antwort geliefert.");
  }
  return response.parsed_output;
}

function mockEstimate(text) {
  return {
    title: text?.trim() ? text.trim().slice(0, 30) : "Testmahlzeit",
    items: [
      { name: "Vollkornbrot", amount: "2 Scheiben", kcal: 220, protein_g: 8, carbs_g: 40, fat_g: 2.5 },
      { name: "Rührei", amount: "2 Eier", kcal: 200, protein_g: 13, carbs_g: 1.5, fat_g: 15 },
    ],
    kcal: 420,
    protein_g: 21,
    carbs_g: 41.5,
    fat_g: 17.5,
    confidence: "mittel",
    note: "Testmodus: keine echte KI-Schätzung.",
  };
}
