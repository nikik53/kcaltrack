// Zugangscodes: jede Person bekommt einen eigenen Code.
// Vercel-Variable APP_USERS, z. B.:  Anna=sonne42, Max=berg77
// APP_PASSWORD funktioniert weiterhin als zusätzlicher Code (Name "Ich").

function loadUsers() {
  const users = new Map(); // code -> name
  for (const part of (process.env.APP_USERS || "").split(",")) {
    const i = part.indexOf("=");
    if (i < 1) continue;
    const name = part.slice(0, i).trim();
    const code = part.slice(i + 1).trim();
    if (name && code) users.set(code, name);
  }
  if (process.env.APP_PASSWORD) users.set(process.env.APP_PASSWORD, "Ich");
  return users;
}

/**
 * Gibt den Namen zum Code zurück, oder null wenn der Code falsch ist.
 * Ist gar kein Code eingerichtet, ist die App offen (Name "anonym").
 */
export function userForCode(code) {
  const users = loadUsers();
  if (users.size === 0) return "anonym";
  return users.get(String(code || "").trim()) ?? null;
}
