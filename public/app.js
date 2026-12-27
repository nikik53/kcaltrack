// Kcaltrack – alles läuft im Browser, Daten liegen in localStorage auf dem Gerät.
const $ = (id) => document.getElementById(id);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};
const DEFAULT_GOALS = { kcal: 2000, protein_g: 150, carbs_g: 200, fat_g: 65 };

let goals = store.get("kt.goals", null);
let entries = store.get("kt.entries", []);
let viewDate = todayKey();
let photo = null; // { data, mediaType, thumb }
let editingId = null;

function todayKey(d = new Date()) {
  const z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
function shiftDay(key, delta) {
  const [y, m, d] = key.split("-").map(Number);
  return todayKey(new Date(y, m - 1, d + delta));
}
function dayLabel(key) {
  const t = todayKey();
  if (key === t) return "Heute";
  if (key === shiftDay(t, -1)) return "Gestern";
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("de-AT", { weekday: "short", day: "numeric", month: "short" });
}
const fmt = (n) => Math.round(n).toLocaleString("de-AT");
const saveEntries = () => store.set("kt.entries", entries.filter((e) => !e.pending));

// ---------- Anzeige ----------
function render() {
  const g = goals || DEFAULT_GOALS;
  const day = entries.filter((e) => e.date === viewDate).sort((a, b) => a.ts - b.ts);
  const sum = { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0 };
  for (const e of day) if (!e.pending) for (const k in sum) sum[k] += Number(e[k]) || 0;

  $("dayLabel").textContent = dayLabel(viewDate);
  $("nextDay").disabled = viewDate >= todayKey();

  const left = g.kcal - sum.kcal;
  $("kcalLeft").textContent = fmt(Math.abs(left));
  $("kcalLeftLabel").textContent = left >= 0 ? "kcal übrig" : "kcal drüber";
  $("kcalEaten").textContent = fmt(sum.kcal);
  $("kcalGoal").textContent = fmt(g.kcal);
  const ring = $("kcalRing");
  const C = 2 * Math.PI * 52;
  ring.style.strokeDasharray = C;
  const progress = Math.min(sum.kcal / (g.kcal || 1), 1);
  ring.style.strokeDashoffset = C * (1 - progress);
  ring.classList.toggle("over", left < 0);
  // Glanzstreifen läuft mit (eigener Umfang, weil leicht kleinerer Radius).
  const hl = $("kcalRingHl"), Ch = 2 * Math.PI * 50;
  hl.style.strokeDasharray = Ch;
  hl.style.strokeDashoffset = Ch * (1 - progress);
  hl.style.visibility = progress > 0 ? "visible" : "hidden";

  for (const el of document.querySelectorAll(".macro")) {
    const k = el.dataset.key;
    el.querySelector(".m-val").textContent = `${fmt(sum[k])} / ${fmt(g[k])} g`;
    const fill = el.querySelector(".fill");
    fill.style.width = `${Math.min((sum[k] / (g[k] || 1)) * 100, 100)}%`;
    fill.classList.toggle("over", sum[k] > g[k] * 1.1);
  }

  const list = $("entries");
  list.innerHTML = "";
  for (const e of day) {
    const li = document.createElement("li");
    li.className = "entry" + (e.pending ? " pending" : "");
    const pic = e.thumb ? Object.assign(document.createElement("img"), { src: e.thumb, alt: "" })
                        : Object.assign(document.createElement("div"), { className: "ph", textContent: "🍽️" });
    const info = document.createElement("div");
    info.className = "info";
    const name = Object.assign(document.createElement("div"), { className: "name", textContent: e.pending ? "Wird geschätzt …" : e.title });
    const meta = Object.assign(document.createElement("div"), { className: "meta" });
    meta.textContent = e.pending ? (e.text || "Foto") :
      `${new Date(e.ts).toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" })} · P ${fmt(e.protein_g)} · KH ${fmt(e.carbs_g)} · F ${fmt(e.fat_g)}`;
    info.append(name, meta);
    const kcal = Object.assign(document.createElement("div"), { className: "kcal", textContent: e.pending ? "" : `${fmt(e.kcal)} kcal` });
    li.append(pic, info, kcal);
    if (!e.pending) li.onclick = () => openEdit(e.id);
    list.append(li);
  }
  $("emptyHint").hidden = day.length > 0;
  renderStreak();
}

// ---------- Streak ----------
// Ein Tag zählt, wenn mindestens eine Mahlzeit eingetragen ist.
// Der Streak läuft weiter, solange heute noch nichts eingetragen ist (bis Mitternacht Zeit).
function streakInfo() {
  const days = new Set(entries.filter((e) => !e.pending).map((e) => e.date));
  const today = todayKey();
  const doneToday = days.has(today);
  let current = 0;
  for (let d = doneToday ? today : shiftDay(today, -1); days.has(d); d = shiftDay(d, -1)) current++;
  let best = 0, run = 0, prev = null;
  for (const d of [...days].sort()) {
    run = prev && shiftDay(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return { days, today, doneToday, current, best, total: days.size };
}

function renderStreak() {
  const s = streakInfo();
  $("streakCount").textContent = s.current;
  $("streakBtn").classList.toggle("off", !s.doneToday);
  $("streakBtn").setAttribute("aria-label", `Streak: ${s.current} Tage`);
  if (!$("streakDialog").open) return;

  $("sCurrent").textContent = s.current;
  $("sSub").textContent = s.current === 1 ? "Tag in Folge" : "Tage in Folge";
  $("sHero").classList.toggle("off", !s.doneToday);
  $("sBest").textContent = s.best;
  $("sTotal").textContent = s.total;
  $("sHint").textContent = s.doneToday
    ? "Heute erledigt! Komm morgen wieder, um deinen Streak zu verlängern."
    : s.current > 0
      ? "Trag heute noch eine Mahlzeit ein, sonst verlierst du deinen Streak."
      : "Trag heute eine Mahlzeit ein, um einen neuen Streak zu starten.";

  const week = $("sWeek");
  week.innerHTML = "";
  for (let i = 6; i >= 0; i--) {
    const key = shiftDay(s.today, -i);
    const [y, m, d] = key.split("-").map(Number);
    const cell = document.createElement("div");
    cell.className = (s.days.has(key) ? "done" : "") + (i === 0 ? " today" : "");
    cell.textContent = new Date(y, m - 1, d).toLocaleDateString("de-AT", { weekday: "short" }).replace(".", "");
    cell.append(Object.assign(document.createElement("div"), { className: "dot", textContent: "✓" }));
    week.append(cell);
  }
}
$("streakBtn").onclick = () => { $("streakDialog").showModal(); renderStreak(); };

function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.hidden = true), 4000);
}

// ---------- Foto ----------
async function loadImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}
function resize(img, maxSide, quality) {
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * scale);
  c.height = Math.round(img.naturalHeight * scale);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", quality);
}
$("photoInput").onchange = async (ev) => {
  const file = ev.target.files?.[0];
  if (!file) return;
  try {
    const img = await loadImage(file);
    const full = resize(img, 1280, 0.82);
    photo = { data: full.split(",")[1], mediaType: "image/jpeg", thumb: resize(img, 160, 0.7) };
    $("photoPreview").src = full;
    $("photoPreview").hidden = false;
    $("photoHint").hidden = true;
    $("photoPick").classList.add("has-photo");
    $("removePhoto").hidden = false;
  } catch {
    toast("Foto konnte nicht geladen werden.");
  }
  ev.target.value = "";
};
function clearPhoto() {
  photo = null;
  $("photoPreview").hidden = true;
  $("photoPreview").removeAttribute("src");
  $("photoHint").hidden = false;
  $("photoPick").classList.remove("has-photo");
  $("removePhoto").hidden = true;
}
$("removePhoto").onclick = clearPhoto;

// ---------- Erfassen ----------
$("addBtn").onclick = () => {
  $("addError").hidden = true;
  $("addDialog").showModal();
};
$("addForm").onsubmit = async (ev) => {
  ev.preventDefault();
  const text = $("mealText").value.trim();
  if (!photo && !text) {
    $("addError").textContent = "Bitte ein Foto machen oder kurz beschreiben, was du gegessen hast.";
    $("addError").hidden = false;
    return;
  }
  const sent = { photo, text };
  const now = new Date();
  // Der Eintrag landet auf dem gerade angezeigten Tag (auch zum Nachtragen).
  const date = viewDate;
  const pending = { id: crypto.randomUUID(), date, ts: now.getTime(), pending: true, text, thumb: photo?.thumb };
  entries.push(pending);
  $("addDialog").close();
  $("mealText").value = "";
  clearPhoto();
  render();

  try {
    const res = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-app-key": store.get("kt.key", "") },
      body: JSON.stringify({ text, image: sent.photo ? { data: sent.photo.data, mediaType: sent.photo.mediaType } : undefined }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `Fehler ${res.status}`);
    if (!data.items?.length && !data.kcal) throw new Error(data.note || "Kein Essen erkannt.");
    const before = streakInfo();
    Object.assign(pending, {
      pending: false,
      title: data.title || text || "Mahlzeit",
      kcal: Math.round(data.kcal), protein_g: data.protein_g, carbs_g: data.carbs_g, fat_g: data.fat_g,
      items: data.items, note: data.note, confidence: data.confidence,
    });
    saveEntries();
    render();
    const after = streakInfo();
    if (after.current > before.current) {
      // Erste Mahlzeit des Tages: Streak wächst.
      $("streakBtn").classList.remove("bump");
      void $("streakBtn").offsetWidth; // Animation neu starten
      $("streakBtn").classList.add("bump");
      toast(`${pending.title}: ${fmt(pending.kcal)} kcal · 🔥 ${after.current} ${after.current === 1 ? "Tag" : "Tage"} Streak!`);
    } else {
      toast(`${pending.title}: ${fmt(pending.kcal)} kcal eingetragen`);
    }
  } catch (err) {
    entries = entries.filter((e) => e.id !== pending.id);
    render();
    // Eingaben zurückgeben, damit nichts verloren geht.
    $("mealText").value = sent.text;
    if (sent.photo) {
      photo = sent.photo;
      $("photoPreview").src = `data:${sent.photo.mediaType};base64,${sent.photo.data}`;
      $("photoPreview").hidden = false;
      $("photoHint").hidden = true;
      $("photoPick").classList.add("has-photo");
      $("removePhoto").hidden = false;
    }
    $("addError").textContent = err.message === "Failed to fetch" ? "Keine Verbindung zum Server." : err.message;
    $("addError").hidden = false;
    $("addDialog").showModal();
  }
};

// ---------- Bearbeiten ----------
function openEdit(id) {
  const e = entries.find((x) => x.id === id);
  if (!e) return;
  editingId = id;
  $("eTitle").value = e.title;
  $("eKcal").value = Math.round(e.kcal);
  $("eProtein").value = round1(e.protein_g);
  $("eCarbs").value = round1(e.carbs_g);
  $("eFat").value = round1(e.fat_g);
  const box = $("eItems");
  box.innerHTML = "";
  for (const it of e.items || []) {
    const row = document.createElement("div");
    row.className = "row";
    const l = document.createElement("span");
    l.innerHTML = "<b></b> ";
    l.querySelector("b").textContent = it.name;
    l.append(it.amount || "");
    const r = Object.assign(document.createElement("span"), { textContent: `${fmt(it.kcal)} kcal` });
    row.append(l, r);
    box.append(row);
  }
  $("eNote").textContent = [e.confidence ? `Sicherheit der Schätzung: ${e.confidence}.` : "", e.note || ""].join(" ").trim();
  $("editDialog").showModal();
}
const round1 = (n) => Math.round((Number(n) || 0) * 10) / 10;
$("editForm").onsubmit = (ev) => {
  ev.preventDefault();
  const e = entries.find((x) => x.id === editingId);
  if (e) {
    Object.assign(e, {
      title: $("eTitle").value.trim() || e.title,
      kcal: Number($("eKcal").value) || 0,
      protein_g: Number($("eProtein").value) || 0,
      carbs_g: Number($("eCarbs").value) || 0,
      fat_g: Number($("eFat").value) || 0,
    });
    saveEntries();
    render();
  }
  $("editDialog").close();
};
$("deleteEntry").onclick = () => {
  entries = entries.filter((x) => x.id !== editingId);
  saveEntries();
  render();
  $("editDialog").close();
};

// ---------- Einstellungen ----------
function openSettings() {
  const g = goals || DEFAULT_GOALS;
  $("gKcal").value = g.kcal;
  $("gProtein").value = g.protein_g;
  $("gCarbs").value = g.carbs_g;
  $("gFat").value = g.fat_g;
  $("gKey").value = store.get("kt.key", "");
  $("gTheme").value = store.get("kt.theme", "neu");
  $("settingsDialog").showModal();
}
$("openSettings").onclick = openSettings;
$("settingsForm").onsubmit = (ev) => {
  ev.preventDefault();
  goals = {
    kcal: Number($("gKcal").value) || 0,
    protein_g: Number($("gProtein").value) || 0,
    carbs_g: Number($("gCarbs").value) || 0,
    fat_g: Number($("gFat").value) || 0,
  };
  store.set("kt.goals", goals);
  store.set("kt.key", $("gKey").value.trim());
  store.set("kt.theme", $("gTheme").value);
  applyTheme();
  $("settingsDialog").close();
  render();
};

// Design umschalten: "neu" = style.css, "classic" = classic.css (das alte Design).
function applyTheme() {
  const classic = store.get("kt.theme", "neu") === "classic";
  $("themeCss").setAttribute("href", classic ? "/classic.css" : "/style.css");
  document.querySelector('meta[name="theme-color"]').content = classic ? "#0f172a" : "#121212";
}

// ---------- Allgemein ----------
for (const btn of document.querySelectorAll("[data-close]")) btn.onclick = () => btn.closest("dialog").close();
for (const d of document.querySelectorAll("dialog")) d.addEventListener("click", (ev) => { if (ev.target === d) d.close(); });
$("prevDay").onclick = () => { viewDate = shiftDay(viewDate, -1); render(); };
$("nextDay").onclick = () => { if (viewDate < todayKey()) { viewDate = shiftDay(viewDate, 1); render(); } };
document.addEventListener("visibilitychange", () => { if (!document.hidden) render(); });

applyTheme();
render();
if (!goals) openSettings();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
