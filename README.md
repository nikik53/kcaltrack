# Kcaltrack

Einfacher Kalorien-Tracker fürs iPhone (Web-App, auf den Home-Bildschirm installierbar).

- Tagesziele für kcal, Protein, Kohlenhydrate, Fett
- Mahlzeit per Foto, Foto + Text oder nur Text erfassen
- KI (OpenAI oder Claude) schätzt kcal und Makros und trägt sie automatisch ein
- Einträge antippen zum Korrigieren oder Löschen, mit ‹ › durch frühere Tage blättern

## Aufbau

- `public/` – die App (HTML/CSS/JS, kein Build-Schritt). Daten liegen nur lokal am iPhone (localStorage).
- `api/analyze.js` – Server-Funktion, die das Foto an Claude schickt. Der API-Key bleibt am Server.
- `lib/analyze.js` – Prompt und Antwortformat für die Schätzung.

## Online stellen (Vercel, kostenloser Hobby-Plan)

1. Code in ein GitHub-Repo legen.
2. Auf vercel.com mit GitHub anmelden → „Add New Project“ → Repo auswählen → Deploy.
3. Unter Settings → Environment Variables eintragen:
   - `OPENAI_API_KEY` – API-Key von platform.openai.com (oder stattdessen `ANTHROPIC_API_KEY` von console.anthropic.com)
   - `APP_PASSWORD` – ein selbst gewählter Zugangscode (schützt den Key vor Fremden)
   - optional `APP_USERS` – eigene Codes für weitere Personen, z. B. `Anna=sonne42, Max=berg77`
   - optional `ADMIN_CODE` – Code für die Nutzungsübersicht unter `/api/stats?code=<ADMIN_CODE>`
4. Optional für die Nutzungsübersicht: unter Storage bzw. Marketplace „Upstash for Redis“ (Free) hinzufügen und mit dem Projekt verbinden. Die nötigen Variablen setzt Vercel dann selbst.
5. Neu deployen. Die App läuft dann unter `https://<name>.vercel.app`.

## Am iPhone installieren

Adresse in Safari öffnen → Teilen → „Zum Home-Bildschirm“. Beim ersten Start Ziele und den Zugangscode eintragen.

## Lokal testen

```
npm install
MOCK_AI=1 npm run dev            # ohne KI, mit Testwerten
OPENAI_API_KEY=... npm run dev     # mit echter KI
```

Optional: `OPENAI_MODEL` (Standard `gpt-6.1-terra`) bzw. `CLAUDE_MODEL` (Standard `claude-opus-5-5`) um ein anderes Modell zu wählen. Ist `OPENAI_API_KEY` gesetzt, wird OpenAI verwendet.
