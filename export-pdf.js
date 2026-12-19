// Relevé PDF d'un bras sur une période : résumé + tableau chronologique, prêt à imprimer ou envoyer.
// jsPDF (licence MIT) est chargé au premier usage puis gardé en cache par le service worker.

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
const INK = [29, 35, 43], MUTED = [93, 102, 112], LINE = [221, 215, 203], SOFT = [244, 241, 234];

/**
 * @param {{arm:"L"|"R", armName:string, groups:Array, periodLabel:string, from:Date, to:Date}} o
 *        groups : mesures (moyennes au quart d'heure) dans l'ordre chronologique
 * @returns {Promise<Blob>}
 */
export async function makeArmPdf({ arm, armName, groups, periodLabel, from, to }) {
  await loadJsPdf();
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const PW = 210, PH = 297, M = 18, W = PW - 2 * M;
  const color = COLORS[arm];
  let y = M;

  // --- En-tête ---
  doc.setFillColor(...color);
  doc.rect(0, 0, PW, 6, "F");
  y += 4;
  doc.setFont("helvetica", "bold").setFontSize(20).setTextColor(...INK);
  doc.text("Relevé de tension artérielle", M, y);
  y += 9;
  doc.setFontSize(15).setTextColor(...color);
  doc.text(armName, M, y);
  y += 7;
  doc.setFont("helvetica", "normal").setFontSize(11).setTextColor(...MUTED);
  doc.text(`${periodLabel} : du ${fmtDate(from)} au ${fmtDate(to)}`, M, y);
  y += 5;
  doc.text(`Document créé le ${fmtDate(to)} à ${fmtTime(to)}`, M, y);
  y += 8;

  // --- Résumé ---
  const n = groups.length;
  const takes = groups.reduce((a, g) => a + g.items.length, 0);
  const mean = k => Math.round(groups.reduce((a, g) => a + g[k], 0) / n);
  const withPulse = groups.filter(g => g.pulse != null);
  const pulseMean = withPulse.length ? Math.round(withPulse.reduce((a, g) => a + g.pulse, 0) / withPulse.length) : null;
  const hi = groups.reduce((a, g) => (g.sys > a.sys || (g.sys === a.sys && g.dia > a.dia) ? g : a));
  const lo = groups.reduce((a, g) => (g.sys < a.sys || (g.sys === a.sys && g.dia < a.dia) ? g : a));

  const boxH = 34;
  doc.setFillColor(...SOFT);
  doc.roundedRect(M, y, W, boxH, 3, 3, "F");
  const col = W / 3;
  const stat = (i, title, big, small) => {
    const x = M + 6 + i * col;
    doc.setFont("helvetica", "normal").setFontSize(9.5).setTextColor(...MUTED);
    doc.text(title, x, y + 8);
    doc.setFont("helvetica", "bold").setFontSize(18).setTextColor(...INK);
    doc.text(big, x, y + 17);
    doc.setFont("helvetica", "normal").setFontSize(9.5).setTextColor(...MUTED);
    small.forEach((line, k) => doc.text(line, x, y + 23 + k * 4.5));
  };
  stat(0, "Moyenne de la période", `${mean("sys")}/${mean("dia")}`,
    ["mmHg" + (pulseMean != null ? `  -  pouls ${pulseMean} /min` : ""), `${n} mesure${n > 1 ? "s" : ""} (${takes} prise${takes > 1 ? "s" : ""})`]);
  stat(1, "La plus haute", `${hi.sys}/${hi.dia}`, [`le ${fmtDate(new Date(hi.start))}`, `à ${fmtTime(new Date(hi.start))}`]);
  stat(2, "La plus basse", `${lo.sys}/${lo.dia}`, [`le ${fmtDate(new Date(lo.start))}`, `à ${fmtTime(new Date(lo.start))}`]);
  y += boxH + 10;

  // --- Tableau ---
  const cols = [
    { title: "Jour", x: M + 2, w: 62 },
    { title: "Heure", x: M + 66, w: 20 },
    { title: "Systolique", x: M + 90, w: 22, right: true },
    { title: "Diastolique", x: M + 116, w: 22, right: true },
    { title: "Pouls", x: M + 142, w: 14, right: true },
    { title: "Prises", x: M + 160, w: 12, right: true },
  ];
  const rowH = 7.5;
  const header = () => {
    doc.setFillColor(...color);
    doc.rect(M, y, W, 8, "F");
    doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(255, 255, 255);
    cols.forEach(c => doc.text(c.title, c.right ? c.x + c.w : c.x, y + 5.4, { align: c.right ? "right" : "left" }));
    doc.setFontSize(8).setFont("helvetica", "normal").setTextColor(...MUTED);
    doc.text("mmHg", cols[2].x + cols[2].w, y - 1.5, { align: "right" });
    doc.text("mmHg", cols[3].x + cols[3].w, y - 1.5, { align: "right" });
    doc.text("/min", cols[4].x + cols[4].w, y - 1.5, { align: "right" });
    y += 8;
  };
  y += 3;
  header();

  let lastDay = "";
  let shade = false;
  for (const g of groups) {
    if (y + rowH > PH - 22) {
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
    if (newDay) doc.text(fmtDayLong(d), cols[0].x, base);
    doc.text(fmtTime(d), cols[1].x, base);
    doc.setFont("helvetica", "bold");
    doc.text(String(g.sys), cols[2].x + cols[2].w, base, { align: "right" });
    doc.text(String(g.dia), cols[3].x + cols[3].w, base, { align: "right" });
    doc.setFont("helvetica", "normal");
    doc.text(g.pulse != null ? String(g.pulse) : "-", cols[4].x + cols[4].w, base, { align: "right" });
    doc.setTextColor(...MUTED);
    doc.text(String(g.items.length), cols[5].x + cols[5].w, base, { align: "right" });
    lastDay = dayKey;
    y += rowH;
  }

  // --- Pied de page sur chaque page ---
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setDrawColor(...LINE); doc.setLineWidth(0.3);
    doc.line(M, PH - 16, M + W, PH - 16);
    doc.setFont("helvetica", "normal").setFontSize(8.5).setTextColor(...MUTED);
    doc.text("Chaque ligne est la moyenne des prises faites sur ce bras dans le même quart d'heure (colonne Prises).",
      M, PH - 11.5);
    doc.text(`${armName} - ${periodLabel}`, M, PH - 7.5);
    doc.text(`Page ${i} / ${pages}`, M + W, PH - 7.5, { align: "right" });
  }

  return doc.output("blob");
}

function fmtDate(d) { return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" }); }
function fmtTime(d) { return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }); }
function fmtDayLong(d) {
  const s = d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
