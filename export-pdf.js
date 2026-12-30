// Relevé PDF pour le médecin : par bras, moyennes (période, matin, soir) et graphique, puis tableau chronologique.
// Police standard du PDF : pas de caractère hors WinAnsi (« ≥ » par exemple) dans les textes.
// jsPDF (licence MIT) est chargé au premier usage puis gardé en cache par le service worker.

import { THRESHOLDS } from "./alerts.js";

const JSPDF_URL = "https://cdn.jsdelivr.net/npm/jspdf@4.2.1/dist/jspdf.umd.min.js";

let loading = null;
function loadJsPdf() {
  if (window.jspdf) return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = JSPDF_URL;
    s.onload = resolve;
    s.onerror = () => { loading = null; s.remove(); reject(new Error("jsPDF")); };
    document.head.appendChild(s);
  });
  return loading;
}
export function preloadPdf() { loadJsPdf().catch(() => {}); }

const COLORS = { L: [47, 95, 158], R: [46, 125, 91] };
const ARM_NAME = { L: "Bras gauche", R: "Bras droit" };
const INK = [29, 35, 43], MUTED = [93, 102, 112], LINE = [221, 215, 203], SOFT = [244, 241, 234];
const PW = 210, PH = 297, M = 18, W = PW - 2 * M;
const BOTTOM = PH - 22; // limite basse du contenu, au-dessus du pied de page

// Matin : 4 h à 12 h. Soir : 17 h à 4 h. L'après-midi ne compte que dans la moyenne de la période.
export const isMorning = ts => { const h = new Date(ts).getHours(); return h >= 4 && h < 12; };
export const isEvening = ts => { const h = new Date(ts).getHours(); return h >= 17 || h < 4; };

/** Moyennes d'un ensemble de mesures (chaque mesure = moyenne au quart d'heure), ou null. */
export function summarize(groups) {
  if (!groups.length) return null;
  const mean = arr => (arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null);
  return {
    n: groups.length,
    sys: mean(groups.map(g => g.sys)),
    dia: mean(groups.map(g => g.dia)),
    pulse: mean(groups.map(g => g.pulse).filter(v => v != null)),
  };
}

/**
 * @param {{groups:Array, periodLabel:string, from:Date, to:Date}} o
 *        groups : mesures (moyennes au quart d'heure) dans l'ordre chronologique, d'un bras ou des deux
 * @returns {Promise<Blob>}
 */
export async function makePdf({ groups, periodLabel, from, to }) {
  await loadJsPdf();
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const arms = ["L", "R"].filter(a => groups.some(g => g.arm === a));
  const both = arms.length === 2;
  const color = both ? INK : COLORS[arms[0]];
  const armsLabel = both ? "Bras gauche et bras droit" : ARM_NAME[arms[0]];
  let y = M;

  // --- En-tête ---
  doc.setFillColor(...color);
  doc.rect(0, 0, PW, 6, "F");
  y += 4;
  doc.setFont("helvetica", "bold").setFontSize(20).setTextColor(...INK);
  doc.text("Relevé de tension artérielle", M, y);
  y += 7;
  doc.setFont("helvetica", "normal").setFontSize(11).setTextColor(...MUTED);
  doc.text(`${armsLabel} - ${periodLabel} : du ${fmtDate(from)} au ${fmtDate(to)}`, M, y);
  y += 5;
  doc.text(`Automesure à domicile. Document créé le ${fmtDate(to)} à ${fmtTime(to)}`, M, y);
  y += 9;

  // --- Par bras : résumé et graphique (même échelle pour les deux bras) ---
  const scale = yScale(groups);
  for (const arm of arms) {
    const mine = groups.filter(g => g.arm === arm);
    y = drawSummary(doc, y, arm, mine);
    y = drawPdfChart(doc, y, mine, { color: COLORS[arm], from: from.getTime(), to: to.getTime(), scale });
  }

  // --- Tableau ---
  if (y + 30 > BOTTOM) { doc.addPage(); y = M + 4; }
  drawTable(doc, y, groups, { both, color });

  // --- Pied de page sur chaque page ---
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setDrawColor(...LINE); doc.setLineWidth(0.3);
    doc.line(M, PH - 18, M + W, PH - 18);
    doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(...MUTED);
    doc.text("Mesure : moyenne des prises faites sur un même bras dans le même quart d'heure (colonne Prises).", M, PH - 14);
    doc.text("Matin : de 4 h à 12 h. Soir : de 17 h à 4 h.", M, PH - 10);
    doc.text(`${armsLabel} - ${periodLabel}`, M, PH - 6);
    doc.text(`Page ${i} / ${pages}`, M + W, PH - 6, { align: "right" });
  }

  return doc.output("blob");
}

function drawSummary(doc, y, arm, groups) {
  const all = summarize(groups);
  const takes = groups.reduce((a, g) => a + g.items.length, 0);
  const hi = groups.reduce((a, g) => (g.sys > a.sys || (g.sys === a.sys && g.dia > a.dia) ? g : a));
  const lo = groups.reduce((a, g) => (g.sys < a.sys || (g.sys === a.sys && g.dia < a.dia) ? g : a));
  const plural = (n, word) => `${n} ${word}${n > 1 ? "s" : ""}`;

  doc.setFont("helvetica", "bold").setFontSize(14).setTextColor(...COLORS[arm]);
  doc.text(ARM_NAME[arm], M, y + 1);
  doc.setFont("helvetica", "normal").setFontSize(9.5).setTextColor(...MUTED);
  doc.text(`${plural(all.n, "mesure")} (${plural(takes, "prise")})`, M + W, y + 1, { align: "right" });
  y += 4;

  const boxH = 26;
  doc.setFillColor(...SOFT);
  doc.roundedRect(M, y, W, boxH, 3, 3, "F");
  const col = W / 5;
  const cell = (i, title, big, small) => {
    const x = M + 4 + i * col;
    doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(...MUTED);
    doc.text(title, x, y + 7);
    doc.setFont("helvetica", "bold").setFontSize(16).setTextColor(...INK);
    doc.text(big, x, y + 14.5);
    doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(...MUTED);
    doc.text(small, x, y + 20.5);
  };
  const average = (i, title, s, withCount) => cell(i, title, s ? `${s.sys}/${s.dia}` : "-",
    !s ? "aucune mesure" : withCount ? plural(s.n, "mesure") : s.pulse != null ? `pouls ${s.pulse} /min` : "mmHg");
  const extreme = (i, title, g) => cell(i, title, `${g.sys}/${g.dia}`,
    `${new Date(g.start).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "2-digit" })} à ${fmtTime(new Date(g.start))}`);
  average(0, "Moyenne", all, false);
  average(1, "Matin", summarize(groups.filter(g => isMorning(g.start))), true);
  average(2, "Soir", summarize(groups.filter(g => isEvening(g.start))), true);
  extreme(3, "La plus haute", hi);
  extreme(4, "La plus basse", lo);
  return y + boxH + 4;
}

function yScale(groups) {
  const min = Math.min(70, ...groups.map(g => g.dia));
  const max = Math.max(150, ...groups.map(g => g.sys));
  return { min: Math.floor(min / 10) * 10 - 5, max: Math.ceil(max / 10) * 10 + 5 };
}

function weeklyAverages(groups, from) {
  const WEEK = 7 * 86400000;
  const weeks = new Map();
  for (const g of groups) {
    const k = Math.floor((g.start - from) / WEEK);
    if (!weeks.has(k)) weeks.set(k, []);
    weeks.get(k).push(g);
  }
  return [...weeks.values()].map(list => ({
    ...summarize(list),
    start: list.reduce((a, g) => a + g.start, 0) / list.length,
  }));
}

function drawPdfChart(doc, y, groups, { color, from, to, scale }) {
  const H = 50, x0 = M + 9, x1 = M + W - 11, yTop = y + 2, yBot = y + H;
  const span = Math.max(1, to - from);
  const X = ts => x0 + ((ts - from) / span) * (x1 - x0);
  const Y = v => yBot - ((v - scale.min) / (scale.max - scale.min)) * (yBot - yTop);

  // Graduations et seuils d'automesure
  doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(...MUTED);
  doc.setDrawColor(...LINE).setLineWidth(0.15);
  for (let v = Math.ceil(scale.min / 20) * 20; v <= scale.max; v += 20) {
    doc.line(x0, Y(v), x1, Y(v));
    doc.text(String(v), x0 - 1.5, Y(v) + 1, { align: "right" });
  }
  doc.setDrawColor(178, 106, 0).setTextColor(138, 82, 0).setLineWidth(0.25);
  doc.setLineDashPattern([1.2, 1.2], 0);
  for (const v of [THRESHOLDS.home.sys, THRESHOLDS.home.dia]) {
    doc.line(x0, Y(v), x1, Y(v));
    doc.text(`seuil ${v}`, x1 + 1, Y(v) + 1);
  }
  doc.setLineDashPattern([], 0);

  // Dates : 7 repères au plus, chacun à minuit
  const days = Math.max(1, Math.ceil(span / 86400000));
  const step = Math.ceil(days / 7);
  const format = days > 300 ? { day: "2-digit", month: "2-digit", year: "2-digit" } : { day: "2-digit", month: "2-digit" };
  doc.setTextColor(...MUTED).setDrawColor(...LINE);
  const tick = new Date(from); tick.setHours(0, 0, 0, 0);
  if (tick.getTime() < from) tick.setDate(tick.getDate() + 1);
  for (; tick.getTime() <= to; tick.setDate(tick.getDate() + step)) {
    const x = X(tick.getTime());
    doc.line(x, yBot, x, yBot + 1);
    doc.text(tick.toLocaleDateString("fr-FR", format), x, yBot + 4, { align: "center" });
  }

  // Longue période : une moyenne par semaine, sinon la courbe est illisible.
  const weekly = days > 92;
  if (weekly) groups = weeklyAverages(groups, from);

  // Systolique : points pleins. Diastolique : points blancs cerclés.
  const r = groups.length > 120 ? 0.35 : groups.length > 50 ? 0.6 : 0.9;
  doc.setDrawColor(...color).setLineWidth(groups.length > 120 ? 0.25 : 0.45);
  for (const key of ["sys", "dia"]) {
    for (let i = 1; i < groups.length; i++) {
      doc.line(X(groups[i - 1].start), Y(groups[i - 1][key]), X(groups[i].start), Y(groups[i][key]));
    }
    doc.setFillColor(...(key === "sys" ? color : [255, 255, 255]));
    for (const g of groups) doc.circle(X(g.start), Y(g[key]), r, "FD");
  }

  // Légende
  const ly = yBot + 8.5;
  doc.setFontSize(8).setLineWidth(0.45);
  doc.setFillColor(...color); doc.circle(x0 + 1, ly - 1, 0.9, "FD");
  doc.text("Systolique", x0 + 3.5, ly);
  doc.setFillColor(255, 255, 255); doc.circle(x0 + 23, ly - 1, 0.9, "FD");
  doc.text("Diastolique (mmHg)", x0 + 25.5, ly);
  doc.text(`${weekly ? "Un point : moyenne d'une semaine. " : ""}Pointillés : seuils d'automesure ${THRESHOLDS.home.sys}/${THRESHOLDS.home.dia}`, x1, ly, { align: "right" });
  return ly + 10;
}

function drawTable(doc, y, groups, { both, color }) {
  const cols = {
    day: { title: "Jour", x: M + 2, w: 58 },
    time: { title: "Heure", x: M + 62, w: 14 },
    ...(both && { arm: { title: "Bras", x: M + 78, w: 16 } }),
    sys: { title: "Systolique", x: M + 94, w: 22, right: true },
    dia: { title: "Diastolique", x: M + 118, w: 22, right: true },
    pulse: { title: "Pouls", x: M + 143, w: 14, right: true },
    takes: { title: "Prises", x: M + 160, w: 12, right: true },
  };
  const rowH = 7.5;
  const put = (c, txt, base) => doc.text(txt, c.right ? c.x + c.w : c.x, base, { align: c.right ? "right" : "left" });
  const header = () => {
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(...MUTED);
    put(cols.sys, "mmHg", y - 1.5); put(cols.dia, "mmHg", y - 1.5); put(cols.pulse, "/min", y - 1.5);
    doc.setFillColor(...color);
    doc.rect(M, y, W, 8, "F");
    doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(255, 255, 255);
    Object.values(cols).forEach(c => put(c, c.title, y + 5.4));
    y += 8;
  };
  header();

  let lastDay = "";
  let shade = false;
  for (const g of groups) {
    if (y + rowH > BOTTOM) {
      doc.addPage();
      y = M + 4;
      header();
      lastDay = "";
    }
    const d = new Date(g.start);
    const dayKey = d.toDateString();
    const newDay = dayKey !== lastDay;
    if (newDay) {
      shade = !shade;
      if (lastDay) { doc.setDrawColor(...LINE); doc.setLineWidth(0.3); doc.line(M, y, M + W, y); }
    }
    if (shade) { doc.setFillColor(250, 248, 244); doc.rect(M, y, W, rowH, "F"); }
    const base = y + 5.2;
    doc.setFont("helvetica", "normal").setFontSize(10.5).setTextColor(...INK);
    if (newDay) put(cols.day, fmtDayLong(d), base);
    put(cols.time, fmtTime(d), base);
    put(cols.pulse, g.pulse != null ? String(g.pulse) : "-", base);
    doc.setFont("helvetica", "bold");
    put(cols.sys, String(g.sys), base);
    put(cols.dia, String(g.dia), base);
    if (both) { doc.setTextColor(...COLORS[g.arm]); put(cols.arm, g.arm === "L" ? "Gauche" : "Droit", base); }
    doc.setFont("helvetica", "normal").setTextColor(...MUTED);
    put(cols.takes, String(g.items.length), base);
    lastDay = dayKey;
    y += rowH;
  }
}

function fmtDate(d) { return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" }); }
function fmtTime(d) { return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }); }
function fmtDayLong(d) {
  const s = d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
