import { readWithClaude } from "./ocr-claude.js";
import { makePdf, preloadPdf } from "./export-pdf.js";
import { evaluate, afterSave } from "./alerts.js";
import { drawChart } from "./chart.js";
import { makeBackup, parseBackup, mergeReadings, BackupError } from "./backup.js";
import { photoDate } from "./exif.js";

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
function updateReading(reading) {
  store.saveReadings(store.readings().map(r => (r.id === reading.id ? reading : r)));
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
  if (!groups.length) { box.innerHTML = "Touchez le bouton du bras mesuré, puis photographiez l'écran du tensiomètre. Vous pouvez aussi saisir les chiffres à la main."; return; }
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
    toast("Pour lire une photo, ajoutez votre clé API ici. Sans clé, utilisez « Saisir à la main » sur l'accueil.", 8000);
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
      const [canvas, taken] = await Promise.all([fileToCanvas(file), photoDate(file)]);
      // Appareil photo : c'est maintenant. Galerie : la photo peut dater, on le signale si on ne sait pas.
      processPhoto(canvas, { ts: taken, unknown: !taken && id === "#file-gallery" });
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

async function processPhoto(canvas, when = { ts: null, unknown: false }) {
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
  openConfirm(dataUrl, values, note, when);
}

// Le même écran sert à vérifier une photo, à saisir une mesure à la main et à corriger une prise.
let mode = "photo";      // "photo", "manual" ou "edit"
let editing = null;      // prise en cours de correction
let whenShown = "";      // date proposée dans le champ
let whenExact = null;    // instant exact correspondant (null : maintenant, au moment d'enregistrer)

const CONFIRM_TEXT = {
  photo: { title: "Vérifiez les chiffres", cancel: "Reprendre" },
  manual: { title: "Saisir une mesure", cancel: "Annuler" },
  edit: { title: "Corriger une prise", cancel: "Annuler" },
};

function setConfirmMode(name, { ts = null, sys, dia, pulse } = {}) {
  mode = name;
  $("#confirm-title").textContent = CONFIRM_TEXT[name].title;
  $("#confirm-retake").textContent = CONFIRM_TEXT[name].cancel;
  $("#confirm-photo").hidden = name !== "photo";
  $("#confirm-arm").hidden = name !== "photo";
  $("#manual-arm").hidden = name === "photo";
  whenExact = ts;
  whenShown = toLocalInput(ts ?? Date.now());
  $("#in-when").value = whenShown;
  $("#in-sys").value = sys ?? "";
  $("#in-dia").value = dia ?? "";
  $("#in-pulse").value = pulse ?? "";
  $("#confirm-warning").hidden = true;
  warnedOnce = false;
}

/** Valeur d'un champ datetime-local, à l'heure du téléphone. */
function toLocalInput(ts) {
  const d = new Date(ts);
  return `${isoDay(d)}T${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function selectManualArm(arm) {
  captureArm = arm;
  document.querySelectorAll("#manual-arm button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.arm === arm)));
}

function openManual() {
  setConfirmMode("manual");
  // Bras présélectionné seulement si la personne n'en mesure qu'un : sinon, choix explicite.
  const arms = new Set(store.readings().map(r => r.arm));
  selectManualArm(arms.size === 1 ? [...arms][0] : null);
  $("#confirm-note").textContent = "Choisissez le bras et recopiez les chiffres du tensiomètre.";
  show("confirm");
}

function openEdit(reading) {
  setConfirmMode("edit", reading);
  editing = reading;
  selectManualArm(reading.arm);
  $("#confirm-note").textContent = "Corrigez le bras, la date ou les chiffres de cette prise.";
  show("confirm");
}

$("#manual-btn").addEventListener("click", openManual);
document.querySelectorAll("#manual-arm button").forEach(b => b.addEventListener("click", () => {
  selectManualArm(b.dataset.arm);
  warnedOnce = false;
  $("#confirm-warning").hidden = true;
}));

/** @param when { ts, unknown } : date de la photo si elle est connue ; unknown si elle devrait l'être et ne l'est pas */
function openConfirm(dataUrl, v, note, when) {
  setConfirmMode("photo", { ...v, ts: when.ts });
  $("#confirm-photo").src = dataUrl;
  $("#confirm-arm").textContent = ARM_NAME[captureArm];
  $("#confirm-arm").className = `arm-chip ${captureArm}`;
  const dateNote = when.unknown ? " Date de la photo inconnue : vérifiez aussi la date et l'heure."
    : when.ts ? ` Date lue dans la photo : ${formatWhen(when.ts)}.` : "";
  $("#confirm-note").textContent = (note || "Comparez avec l'écran du tensiomètre et corrigez si besoin.") + dateNote;
  show("confirm");
}

$("#confirm-retake").addEventListener("click", () => {
  if (mode === "photo") startCapture(captureArm);
  else show(mode === "edit" ? "history" : "home");
});

let warnedOnce = false;
$("#confirm-form").addEventListener("input", () => { warnedOnce = false; $("#confirm-warning").hidden = true; });

$("#confirm-form").addEventListener("submit", e => {
  e.preventDefault();
  const sys = parseInt($("#in-sys").value, 10);
  const dia = parseInt($("#in-dia").value, 10);
  const pulseRaw = $("#in-pulse").value.trim();
  const pulse = pulseRaw ? parseInt(pulseRaw, 10) : null;

  const now = Date.now();
  const when = $("#in-when").value;
  const ts = when === whenShown ? whenExact ?? now : new Date(when).getTime();
  const block = msg => { const w = $("#confirm-warning"); w.textContent = msg; w.hidden = false; };
  if (!captureArm) return block("Choisissez le bras mesuré.");
  if (!Number.isFinite(ts)) return block("Indiquez la date et l'heure de la mesure.");
  if (ts > now) return block("La date et l'heure sont dans le futur : corrigez-les.");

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

  const isEdit = mode === "edit";
  const values = { arm: captureArm, ts, sys, dia, pulse };
  const reading = isEdit
    ? { ...editing, ...values }
    : { id: `${now}-${Math.random().toString(36).slice(2, 8)}`, ...values, method: mode === "manual" ? "manual" : "claude" };
  if (isEdit) updateReading(reading); else addReading(reading);

  const g = groupReadings(store.readings()).find(x => x.items.some(r => r.id === reading.id));
  show(isEdit ? "history" : "home");
  // Pas de consigne immédiate (« reprenez votre tension ») pour une mesure ancienne saisie après coup.
  const alert = g && now - ts < 24 * 60 * 60 * 1000 && afterSave(g, reading);
  if (alert) {
    showAlertModal(alert);
  } else if (isEdit) {
    toast(`Prise corrigée : ${sys}/${dia}${pulse ? `, pouls ${pulse}` : ""}, ${ARM_NAME[captureArm].toLowerCase()}, ${formatWhen(ts)}.`, 6000);
  } else if (g && g.items.length > 1) {
    toast(`Enregistré. Moyenne des ${g.items.length} prises de ce quart d'heure : ${g.sys}/${g.dia}${g.pulse ? `, pouls ${g.pulse}` : ""}.`, 6000);
  } else {
    toast(`Enregistré : ${sys}/${dia}${pulse ? `, pouls ${pulse}` : ""}${ts !== now ? ` (${formatWhen(ts)})` : ""}.`);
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
              <span class="detail-actions">
                <button type="button" class="edit" data-edit="${r.id}">Modifier</button>
                <button type="button" data-del="${r.id}">Supprimer</button>
              </span>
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
  const edit = e.target.closest("[data-edit]");
  if (edit) {
    const reading = store.readings().find(r => r.id === edit.dataset.edit);
    if (reading) openEdit(reading);
    return;
  }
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

$("#export-pdf").addEventListener("click", async () => {
  const btn = $("#export-pdf");
  const arm = document.querySelector('input[name="export-arm"]:checked').value; // "both", "L" ou "R"
  const period = document.querySelector('input[name="period"]:checked').value;
  const from = periodStart(period);
  const to = new Date();
  const groups = groupReadings(store.readings())
    .filter(g => (arm === "both" || g.arm === arm) && (!from || g.start >= from.getTime()))
    .reverse(); // ordre chronologique
  if (!groups.length) {
    toast(`Aucune mesure ${arm === "both" ? "" : `du ${ARM_NAME[arm].toLowerCase()} `}sur cette période.`);
    return;
  }
  btn.disabled = true;
  const label = btn.textContent;
  btn.textContent = "Préparation du PDF…";
  try {
    const blob = await makePdf({ groups, periodLabel: PERIOD_LABEL[period], from: from || new Date(groups[0].start), to });
    const slug = { "7": "7-jours", "15": "15-jours", month: "1-mois", all: "tout" }[period];
    const armSlug = { both: "", L: "bras-gauche_", R: "bras-droit_" }[arm];
    const name = `tension_${armSlug}${slug}_${isoDay(to)}.pdf`;
    await shareFile(new File([blob], name, { type: "application/pdf" }), "Relevé de tension");
  } catch (err) {
    console.error(err);
    toast("Le PDF n'a pas pu être créé (il faut internet la première fois).");
  } finally {
    btn.disabled = false;
    btn.textContent = label;
  }
});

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
// Renvoie false si la personne a annulé le partage.
async function shareFile(file, title) {
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title }); return true; }
    catch (err) { if (err.name === "AbortError") return false; }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return true;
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
  $("#backup-last").textContent = s.lastBackup
    ? `Dernière sauvegarde : ${formatWhen(s.lastBackup)}.`
    : "Aucune sauvegarde faite depuis ce téléphone.";
}

$("#backup-btn").addEventListener("click", async () => {
  const readings = store.readings();
  if (!readings.length) { toast("Aucune mesure à sauvegarder."); return; }
  const now = new Date();
  const file = new File([makeBackup(readings, now)], `tension_sauvegarde_${isoDay(now)}.txt`, { type: "text/plain" });
  if (!await shareFile(file, "Sauvegarde Ma tension")) return;
  store.saveSettings({ ...store.settings(), lastBackup: now.getTime() });
  renderSettings();
  toast(`Sauvegarde créée : ${readings.length} prise${readings.length > 1 ? "s" : ""}. Gardez ce fichier ailleurs que sur ce téléphone.`, 7000);
});

$("#restore-file").addEventListener("change", async e => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const { readings, invalid } = parseBackup(await file.text());
    const { merged, added, already } = mergeReadings(store.readings(), readings);
    const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;
    const ignored = invalid ? ` ${plural(invalid, "ligne illisible a été ignorée", "lignes illisibles ont été ignorées")}.` : "";
    if (!added) {
      toast(`Rien à restaurer : ${already ? "toutes les prises du fichier sont déjà sur ce téléphone" : "le fichier ne contient aucune prise valide"}.${ignored}`, 7000);
      return;
    }
    const question = `Ajouter ${plural(added, "prise", "prises")} à ce téléphone ?`
      + (already ? `\n${plural(already, "prise du fichier est déjà présente", "prises du fichier sont déjà présentes")}.` : "")
      + "\nVos mesures actuelles sont conservées.";
    if (!confirm(question)) return;
    store.saveReadings(merged);
    toast(`${plural(added, "prise restaurée", "prises restaurées")}.${ignored}`, 7000);
  } catch (err) {
    console.error(err);
    toast(err instanceof BackupError ? err.message : "La restauration a échoué : vos mesures n'ont pas été modifiées.", 7000);
  } finally {
    e.target.value = ""; // permet de rechoisir le même fichier
  }
});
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
