import { readWithClaude } from "./ocr-claude.js";
import { makeArmPdf, preloadPdf } from "./export-pdf.js";
import { evaluate, afterSave } from "./alerts.js";
import { drawChart } from "./chart.js";

// ---------------------------------------------------------------------------
// Données
// ---------------------------------------------------------------------------
const READINGS_KEY = "tension.readings.v1";
const SETTINGS_KEY = "tension.settings.v1";
const WINDOW_MS = 15 * 60 * 1000; // un quart d'heure
const ARM_NAME = { L: "Bras gauche", R: "Bras droit" };
const ARM_SHORT = { L: "G", R: "D" };

const store = {
  readings() {
    try { return JSON.parse(localStorage.getItem(READINGS_KEY)) || []; } catch { return []; }
  },
  saveReadings(list) { localStorage.setItem(READINGS_KEY, JSON.stringify(list)); },
  settings() {
    const def = { apiKey: "" };
    try { return { ...def, ...JSON.parse(localStorage.getItem(SETTINGS_KEY)) }; } catch { return def; }
  },
  saveSettings(s) { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); },
};

function addReading(r) {
  const list = store.readings();
  list.push(r);
  store.saveReadings(list);
}
function deleteReading(id) {
  store.saveReadings(store.readings().filter(r => r.id !== id));
}

/**
 * Regroupe les prises : pour un même bras, toute prise faite moins de 15 minutes
 * après la première prise du groupe rejoint ce groupe. Chaque groupe porte la moyenne.
 * Les prises brutes restent enregistrées (on peut en supprimer une, la moyenne se recalcule).
 */
export function groupReadings(readings) {
  const sorted = [...readings].sort((a, b) => a.ts - b.ts);
  const open = {};
  const groups = [];
  for (const r of sorted) {
    let g = open[r.arm];
    if (!g || r.ts - g.start >= WINDOW_MS) {
      g = { arm: r.arm, start: r.ts, items: [] };
      groups.push(g);
      open[r.arm] = g;
    }
    g.items.push(r);
  }
  for (const g of groups) {
    g.sys = avg(g.items.map(r => r.sys));
    g.dia = avg(g.items.map(r => r.dia));
    g.pulse = avg(g.items.map(r => r.pulse).filter(v => v != null));
  }
  return groups.sort((a, b) => b.start - a.start);
}
const avg = arr => (arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null);

// ---------------------------------------------------------------------------
// Navigation
// ---------------------------------------------------------------------------
const $ = sel => document.querySelector(sel);
let current = "home";

function show(name) {
  document.querySelectorAll(".screen").forEach(s => s.classList.toggle("active", s.id === `screen-${name}`));
  if (name !== "camera") stopCamera();
  current = name;
  if (name === "home") renderHome();
  if (name === "history") renderHistory();
  if (name === "settings") renderSettings();
  if (name === "export") preloadPdf();
  window.scrollTo(0, 0);
}
document.addEventListener("click", e => {
  const go = e.target.closest("[data-go]");
  if (go) show(go.dataset.go);
});

let toastTimer;
function toast(msg, ms = 4000) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), ms);
}

// ---------------------------------------------------------------------------
// Accueil
// ---------------------------------------------------------------------------
document.querySelectorAll(".arm-btn").forEach(btn =>
  btn.addEventListener("click", () => startCapture(btn.dataset.arm)));

function renderHome() {
  const box = $("#last-summary");
  const groups = groupReadings(store.readings());
  const banner = $("#home-alert");
  const top = evaluate(groups).find(a => a.level === "urgent" || a.level === "warning");
  banner.hidden = !top;
  if (top) {
    banner.className = `alert-banner ${top.level}`;
    banner.textContent = top.title;
  }
  if (!groups.length) { box.innerHTML = "Touchez le bouton du bras mesuré, puis photographiez l'écran du tensiomètre."; return; }
  const parts = ["L", "R"].map(arm => {
    const g = groups.find(x => x.arm === arm);
    if (!g) return "";
    return `<div>${ARM_NAME[arm]} : <strong>${g.sys}/${g.dia}</strong>${g.pulse ? ` · ${g.pulse} /min` : ""}
      <br><small>${formatWhen(g.start)}${g.items.length > 1 ? ` · moyenne de ${g.items.length} prises` : ""}</small></div>`;
  }).filter(Boolean);
  box.innerHTML = `<div style="margin-bottom:4px">Dernières mesures</div>${parts.join('<div style="height:8px"></div>')}`;
}

// ---------------------------------------------------------------------------
// Photo
// ---------------------------------------------------------------------------
let captureArm = "L";
let stream = null;
const video = $("#video");

async function startCapture(arm) {
  captureArm = arm;
  const s = store.settings();
  if (!s.apiKey) {
    toast("Ajoutez d'abord votre clé API dans les Réglages.", 6000);
    show("settings");
    return;
  }

  if (!navigator.mediaDevices?.getUserMedia) {
    $("#file-camera").click(); // repli : appareil photo natif
    return;
  }
  $("#cam-arm").textContent = ARM_NAME[arm];
  $("#cam-arm").className = `cam-arm ${arm}`;
  $("#frame span").textContent = "Placez l'écran du tensiomètre dans le cadre";
  show("camera");
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      audio: false,
    });
    video.srcObject = stream;
    await video.play().catch(() => {});
  } catch {
    // Caméra refusée ou indisponible : le bouton rond ouvrira l'appareil photo du téléphone.
    $("#frame span").textContent = "Caméra indisponible ici. Touchez le bouton rond pour ouvrir l'appareil photo.";
  }
}

function stopCamera() {
  if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  video.srcObject = null;
}

$("#cam-cancel").addEventListener("click", () => show("home"));

$("#cam-shoot").addEventListener("click", () => {
  if (!video.videoWidth) { $("#file-camera").click(); return; }
  const canvas = cropFromVideo();
  stopCamera();
  processPhoto(canvas);
});

for (const id of ["#file-gallery", "#file-camera"]) {
  $(id).addEventListener("change", async e => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    stopCamera();
    try {
      const canvas = await fileToCanvas(file);
      processPhoto(canvas);
    } catch {
      toast("Impossible d'ouvrir cette image.");
      show("home");
    }
  });
}

// Recadre l'image vidéo sur le cadre blanc affiché à l'écran (object-fit: cover).
function cropFromVideo() {
  const vw = video.videoWidth, vh = video.videoHeight;
  const box = video.getBoundingClientRect();
  const fr = $("#frame").getBoundingClientRect();
  const scale = Math.max(box.width / vw, box.height / vh);
  const offX = (box.width - vw * scale) / 2;
  const offY = (box.height - vh * scale) / 2;
  let sx = (fr.left - box.left - offX) / scale;
  let sy = (fr.top - box.top - offY) / scale;
  let sw = fr.width / scale, sh = fr.height / scale;
  sx = Math.max(0, sx); sy = Math.max(0, sy);
  sw = Math.min(vw - sx, sw); sh = Math.min(vh - sy, sh);
  return drawToCanvas(video, sx, sy, sw, sh);
}

async function fileToCanvas(file) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (bmp) return drawToCanvas(bmp, 0, 0, bmp.width, bmp.height);
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    return drawToCanvas(img, 0, 0, img.naturalWidth, img.naturalHeight);
  } finally { URL.revokeObjectURL(url); }
}

function drawToCanvas(src, sx, sy, sw, sh, maxSide = 1568) {
  const k = Math.min(1, maxSide / Math.max(sw, sh));
  const c = document.createElement("canvas");
  c.width = Math.round(sw * k); c.height = Math.round(sh * k);
  c.getContext("2d").drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
}

// ---------------------------------------------------------------------------
// Lecture puis vérification
// ---------------------------------------------------------------------------

async function processPhoto(canvas) {
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  $("#reading-photo").src = dataUrl;
  $("#reading-status").textContent = "Lecture des chiffres…";
  show("reading");

  const { apiKey } = store.settings();
  let values = { sys: null, dia: null, pulse: null };
  let note = "";
  try {
    values = await readWithClaude(dataUrl, apiKey);
    if (values.sys == null || values.dia == null) note = "Certaines valeurs n'ont pas été lues : complétez-les.";
  } catch (err) {
    console.error(err);
    note = (err && err.message) || "La lecture a échoué : saisissez les valeurs.";
  }
  openConfirm(dataUrl, values, note);
}

function openConfirm(dataUrl, v, note) {
  $("#confirm-photo").src = dataUrl;
  $("#confirm-arm").textContent = ARM_NAME[captureArm];
  $("#confirm-arm").className = `arm-chip ${captureArm}`;
  $("#confirm-note").textContent = note || "Comparez avec l'écran du tensiomètre et corrigez si besoin.";
  $("#in-sys").value = v.sys ?? "";
  $("#in-dia").value = v.dia ?? "";
  $("#in-pulse").value = v.pulse ?? "";
  $("#confirm-warning").hidden = true;
  show("confirm");
}

$("#confirm-retake").addEventListener("click", () => startCapture(captureArm));

let warnedOnce = false;
$("#confirm-form").addEventListener("input", () => { warnedOnce = false; $("#confirm-warning").hidden = true; });

$("#confirm-form").addEventListener("submit", e => {
  e.preventDefault();
  const sys = parseInt($("#in-sys").value, 10);
  const dia = parseInt($("#in-dia").value, 10);
  const pulseRaw = $("#in-pulse").value.trim();
  const pulse = pulseRaw ? parseInt(pulseRaw, 10) : null;

  const issues = [];
  if (!(sys >= 60 && sys <= 260)) issues.push("la systolique semble inhabituelle");
  if (!(dia >= 30 && dia <= 160)) issues.push("la diastolique semble inhabituelle");
  if (sys <= dia) issues.push("la systolique devrait être plus grande que la diastolique");
  if (pulse != null && !(pulse >= 30 && pulse <= 220)) issues.push("le pouls semble inhabituel");
  if (issues.length && !warnedOnce) {
    warnedOnce = true;
    const w = $("#confirm-warning");
    w.textContent = `Vérifiez : ${issues.join(", ")}. Touchez Enregistrer à nouveau pour confirmer.`;
    w.hidden = false;
    return;
  }
  warnedOnce = false;

  const now = Date.now();
  addReading({
    id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
    arm: captureArm, ts: now, sys, dia, pulse,
    method: "claude",
  });

  const g = groupReadings(store.readings()).find(x => x.arm === captureArm);
  show("home");
  const alert = g && afterSave(g);
  if (alert) {
    showAlertModal(alert);
  } else if (g && g.items.length > 1) {
    toast(`Enregistré. Moyenne des ${g.items.length} prises de ce quart d'heure : ${g.sys}/${g.dia}${g.pulse ? `, pouls ${g.pulse}` : ""}.`, 6000);
  } else {
    toast(`Enregistré : ${sys}/${dia}${pulse ? `, pouls ${pulse}` : ""}.`);
  }
});

// ---------------------------------------------------------------------------
// Alertes
// ---------------------------------------------------------------------------
const LEVEL_LABEL = { urgent: "Urgent", warning: "À signaler", info: "Conseil", ok: "Dans la norme" };

function renderAlerts(groups) {
  const box = $("#history-alerts");
  box.textContent = "";
  const alerts = evaluate(groups);
  for (const a of alerts) {
    const card = document.createElement("div");
    card.className = `alert ${a.level}`;
    const h = document.createElement("h4");
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = LEVEL_LABEL[a.level];
    h.append(badge, document.createTextNode(a.title));
    const p = document.createElement("p");
    p.textContent = a.text;
    card.append(h, p);
    if (a.action === "call") {
      const call = document.createElement("a");
      call.className = "call"; call.href = "tel:15"; call.textContent = "Appeler le 15";
      card.append(call);
    }
    box.append(card);
  }
  if (alerts.length) {
    const foot = document.createElement("p");
    foot.className = "alert-foot";
    foot.textContent = "Information indicative, basée sur les recommandations de la HAS et des sociétés de cardiologie : elle ne remplace pas l'avis de votre médecin.";
    box.append(foot);
  }
}

function showAlertModal(a) {
  const modal = $("#modal");
  modal.querySelector(".modal-card").className = `modal-card ${a.level}`;
  $("#modal-title").textContent = a.title;
  const body = $("#modal-body");
  body.textContent = "";
  const para = txt => { const p = document.createElement("p"); p.textContent = txt; body.append(p); };
  para(a.intro);
  if (a.signs) {
    para("Appelez immédiatement le 15 (ou le 112) si vous avez l'un de ces signes :");
    const ul = document.createElement("ul");
    for (const s of a.signs) { const li = document.createElement("li"); li.textContent = s; ul.append(li); }
    body.append(ul);
  }
  if (a.after) para(a.after);
  const actions = $("#modal-actions");
  actions.textContent = "";
  if (a.level === "urgent") {
    const call = document.createElement("a");
    call.className = "btn-call"; call.href = "tel:15"; call.textContent = "Appeler le 15";
    actions.append(call);
  }
  const ok = document.createElement("button");
  ok.type = "button"; ok.className = "btn-secondary"; ok.textContent = "J'ai compris";
  ok.addEventListener("click", () => { modal.hidden = true; });
  actions.append(ok);
  modal.hidden = false;
  ok.focus();
}

// ---------------------------------------------------------------------------
// Graphique
// ---------------------------------------------------------------------------
const chartState = { arm: null, days: 30 };

function renderChart(groups = groupReadings(store.readings())) {
  const host = $("#chart");
  const empty = $("#chart-empty");
  document.querySelectorAll("#chart-arm button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.arm === chartState.arm)));
  document.querySelectorAll("#chart-range button").forEach(b => b.setAttribute("aria-pressed", String(Number(b.dataset.days) === chartState.days)));
  const to = Date.now();
  const mine = groups.filter(g => g.arm === chartState.arm).sort((a, b) => a.start - b.start);
  const start = new Date(to); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - (chartState.days - 1));
  const from = chartState.days ? start.getTime() : (mine[0]?.start ?? to);
  const shown = mine.filter(g => g.start >= from);
  if (!shown.length) {
    host.textContent = "";
    empty.hidden = false;
    empty.textContent = `Aucune mesure du ${ARM_NAME[chartState.arm].toLowerCase()} sur cette période.`;
    return;
  }
  empty.hidden = true;
  drawChart(host, shown, { arm: chartState.arm, from, to });
}

document.querySelectorAll("#chart-arm button").forEach(b => b.addEventListener("click", () => {
  chartState.arm = b.dataset.arm; renderChart();
}));
document.querySelectorAll("#chart-range button").forEach(b => b.addEventListener("click", () => {
  chartState.days = Number(b.dataset.days); renderChart();
}));
let chartWidth = 0;
new ResizeObserver(entries => {
  const w = Math.round(entries[0].contentRect.width);
  if (w && w !== chartWidth && current === "history") { chartWidth = w; renderChart(); }
}).observe($("#chart"));

// ---------------------------------------------------------------------------
// Historique
// ---------------------------------------------------------------------------
function renderHistory() {
  const list = $("#history-list");
  const groups = groupReadings(store.readings());
  renderAlerts(groups);
  $("#chart-card").hidden = !groups.length;
  if (!groups.length) { list.innerHTML = `<p class="empty">Aucune mesure pour l'instant.</p>`; return; }
  if (!chartState.arm || !groups.some(g => g.arm === chartState.arm)) chartState.arm = groups[0].arm;
  renderChart(groups);

  const byDay = new Map();
  for (const g of groups) {
    const key = new Date(g.start).toDateString();
    if (!byDay.has(key)) byDay.set(key, []);
    byDay.get(key).push(g);
  }
  list.innerHTML = "";
  for (const [, items] of byDay) {
    const day = document.createElement("div");
    day.className = "day";
    day.innerHTML = `<h3>${formatDay(items[0].start)}</h3>`;
    for (const g of items) {
      const el = document.createElement("div");
      el.className = "entry";
      el.innerHTML = `
        <button type="button" aria-expanded="false">
          <span class="time">${formatTime(g.start)}</span>
          <span class="arm ${g.arm}" title="${ARM_NAME[g.arm]}">${ARM_SHORT[g.arm]}</span>
          <span class="bp">${g.sys}/${g.dia}</span>
          <span class="meta">${g.pulse ? `♥ ${g.pulse}` : ""}${g.items.length > 1 ? `<br>moy. ${g.items.length} prises` : ""}</span>
        </button>
        <div class="detail">
          ${g.items.map(r => `
            <div class="detail-row">
              <span>${formatTime(r.ts)} · ${r.sys}/${r.dia}${r.pulse ? ` · ♥ ${r.pulse}` : ""}</span>
              <button type="button" data-del="${r.id}">Supprimer</button>
            </div>`).join("")}
        </div>`;
      const head = el.querySelector("button");
      head.addEventListener("click", () => {
        const open = el.classList.toggle("open");
        head.setAttribute("aria-expanded", String(open));
      });
      day.appendChild(el);
    }
    list.appendChild(day);
  }
}

$("#history-list").addEventListener("click", e => {
  const del = e.target.closest("[data-del]");
  if (!del) return;
  if (confirm("Supprimer cette prise ? La moyenne sera recalculée.")) {
    deleteReading(del.dataset.del);
    renderHistory();
  }
});

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------
const PERIOD_LABEL = { "7": "7 derniers jours", "15": "15 derniers jours", month: "1 mois", all: "Depuis le début" };

function periodStart(period) {
  if (period === "all") return null;
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  if (period === "7") d.setDate(d.getDate() - 6);        // aujourd'hui + les 6 jours précédents
  else if (period === "15") d.setDate(d.getDate() - 14);
  else if (period === "month") d.setMonth(d.getMonth() - 1);
  return d;
}

document.querySelectorAll("[data-export]").forEach(btn => btn.addEventListener("click", async () => {
  const arm = btn.dataset.export;
  const period = document.querySelector('input[name="period"]:checked').value;
  const from = periodStart(period);
  const to = new Date();
  const groups = groupReadings(store.readings())
    .filter(g => g.arm === arm && (!from || g.start >= from.getTime()))
    .reverse(); // ordre chronologique
  if (!groups.length) {
    toast(`Aucune mesure du ${ARM_NAME[arm].toLowerCase()} sur cette période.`);
    return;
  }
  btn.disabled = true;
  const label = btn.textContent;
  btn.textContent = "Préparation du PDF…";
  try {
    const blob = await makeArmPdf({
      armName: ARM_NAME[arm], arm, groups,
      periodLabel: PERIOD_LABEL[period],
      from: from || new Date(groups[0].start), to,
    });
    const slug = { "7": "7-jours", "15": "15-jours", month: "1-mois", all: "tout" }[period];
    const name = `tension_${arm === "L" ? "bras-gauche" : "bras-droit"}_${slug}_${isoDay(to)}.pdf`;
    await shareFile(new File([blob], name, { type: "application/pdf" }), `Tension - ${ARM_NAME[arm]}`);
  } catch (err) {
    console.error(err);
    toast("Le PDF n'a pas pu être créé (il faut internet la première fois).");
  } finally {
    btn.disabled = false;
    btn.textContent = label;
  }
}));

$("#export-csv").addEventListener("click", async () => {
  const groups = groupReadings(store.readings()).reverse();
  if (!groups.length) { toast("Aucune mesure à exporter."); return; }
  const rows = [["Date", "Heure", "Bras", "Systolique (mmHg)", "Diastolique (mmHg)", "Pouls (/min)", "Nombre de prises"]];
  for (const g of groups) {
    const d = new Date(g.start);
    rows.push([d.toLocaleDateString("fr-FR"), formatTime(g.start), ARM_NAME[g.arm], g.sys, g.dia, g.pulse ?? "", g.items.length]);
  }
  const csv = "\ufeff" + rows.map(r => r.join(";")).join("\r\n");
  await shareFile(new File([csv], `tension_${isoDay(new Date())}.csv`, { type: "text/csv" }), "Mes mesures de tension");
});

// Partage (téléphone : Mail, WhatsApp, Fichiers…) ou, à défaut, téléchargement.
async function shareFile(file, title) {
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title }); return; }
    catch (err) { if (err.name === "AbortError") return; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function isoDay(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// ---------------------------------------------------------------------------
// Réglages
// ---------------------------------------------------------------------------
function renderSettings() {
  const s = store.settings();
  $("#apikey").value = s.apiKey;
}
$("#apikey").addEventListener("change", () => {
  const s = store.settings();
  s.apiKey = $("#apikey").value.trim();
  store.saveSettings(s);
  toast(s.apiKey ? "Clé enregistrée sur ce téléphone." : "Clé effacée.");
});
$("#wipe-btn").addEventListener("click", () => {
  if (confirm("Effacer définitivement toutes les mesures de ce téléphone ? Cette action est irréversible.")) {
    store.saveReadings([]);
    toast("Toutes les mesures ont été effacées.");
  }
});

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------
function formatTime(ts) {
  return new Date(ts).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}
function formatDay(ts) {
  const d = new Date(ts);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diff = Math.round((today - new Date(d).setHours(0, 0, 0, 0)) / 86400000);
  if (diff === 0) return "Aujourd'hui";
  if (diff === 1) return "Hier";
  return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: today.getFullYear() === d.getFullYear() ? undefined : "numeric" });
}
function formatWhen(ts) {
  return `${formatDay(ts)} à ${formatTime(ts)}`;
}

// ---------------------------------------------------------------------------
// Démarrage
// ---------------------------------------------------------------------------
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
navigator.storage?.persist?.().catch(() => {});
show("home");
