// Talking to the local server: worlds, ingredients, and the desk (what the interface
// keeps with a world). The game endpoints live in game.js.

export async function api(path, options) {
  let res;
  try {
    res = await fetch(path, options);
  } catch {
    throw Object.assign(new Error("offline"), { code: "offline" });
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || res.statusText), data, { status: res.status });
  return data;
}

export const send = (path, body, method = "POST") => api(path, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body || {}) });

const worldPath = (id) => `/api/worlds/${encodeURIComponent(id)}`;

export const loadWorld = (id, full = false) => api(`${worldPath(id)}${full ? "?view=full" : ""}`);
export const loadDesk = (id) => api(`${worldPath(id)}/desk`).catch(() => ({}));
export const saveDesk = (id, desk) => send(`${worldPath(id)}/desk`, desk, "PUT");
export const saveStyle = (id, style) => send(`${worldPath(id)}/style`, { style }, "PUT");
export const saveLead = (id, lead) => send(`${worldPath(id)}/lead`, { lead }, "PUT");
/** Has the commission for a new world written from a few words: `{ draft, text, ms }`. */
export const writeDraft = (body) => send("/api/draft", body);
export const trashWorld = (id) => api(worldPath(id), { method: "DELETE" });
/** Brings a world written for an earlier level up to the newest. Takes a minute or more; answers with what was added. */
export const upgradeWorld = (id) => send(`${worldPath(id)}/upgrade`);
export const resumeWorld = (id) => send(`${worldPath(id)}/resume`);
export const stopWorld = (id) => send(`${worldPath(id)}/stop`);
export const eventsUrl = (id) => `${worldPath(id)}/events`;

const ERRORS = {
  "no-cli": "Claude Code wurde auf diesem Computer nicht gefunden. Installiere es und melde dich einmal mit dem Befehl «claude» an.",
  login: "Claude Code ist nicht angemeldet. Öffne ein Terminal, starte «claude» und melde dich mit deinem Claude-Konto an. Starte Kodex danach über «Kodex starten» und nicht aus der Claude-App heraus.",
  limit: "Das Limit deines Claude-Abos ist im Moment erreicht. Was fertig ist, bleibt erhalten; mach später weiter.",
  busy: "Es wird gerade schon eine Welt geschrieben. Warte, bis sie fertig ist, oder halte sie an.",
  offline: "Der Server von Kodex antwortet nicht. Läuft «Kodex starten» noch?",
  "not-built": "Das Spiel selbst ist in dieser Fassung noch nicht eingebaut. Die Welt kannst du schon lesen.",
};

/** A failure in words the player can act on. */
export const explain = (err) => ERRORS[err?.code] || err?.message || "Etwas ist schiefgegangen.";
