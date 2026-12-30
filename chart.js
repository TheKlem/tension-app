// Graphique d'évolution : systolique et diastolique d'un bras dans le temps.
// SVG dessiné à la largeur du conteneur ; lignes de seuil 135/85 en pointillés ;
// réticule + bulle au doigt ou à la souris. Le tableau de l'historique sert de vue détaillée.

import { THRESHOLDS } from "./alerts.js";

const NS = "http://www.w3.org/2000/svg";
const DAY = 86400000;
const COLORS = { L: "#2f5f9e", R: "#2e7d5b" };
const INK = "#1d232b", MUTED = "#5d6670", GRID = "#e9e4da", SURFACE = "#ffffff";

/**
 * @param {HTMLElement} host   conteneur (position: relative)
 * @param {Array} groups       mesures du bras, dans l'ordre chronologique
 * @param {{arm:"L"|"R", from:number, to:number}} opt
 */
export function drawChart(host, groups, { arm, from, to }) {
  host.textContent = "";
  const W = Math.max(260, host.clientWidth);
  const H = 242;
  const m = { top: 26, // place pour l'étiquette SYS au-dessus du point le plus haut
    right: 58, bottom: 26, left: 34 };
  const pw = W - m.left - m.right, ph = H - m.top - m.bottom;
  const color = COLORS[arm];

  // Échelles
  const span = Math.max(to - from, DAY);
  const x = t => m.left + ((t - from) / span) * pw;
  const lo = Math.floor(Math.min(THRESHOLDS.home.dia - 15, ...groups.map(g => g.dia)) / 10) * 10;
  const hi = Math.ceil(Math.max(THRESHOLDS.home.sys + 15, ...groups.map(g => g.sys)) / 10) * 10;
  const y = v => m.top + (1 - (v - lo) / (hi - lo)) * ph;

  const svg = el("svg", { width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img",
    "aria-label": `Évolution de la tension, ${arm === "L" ? "bras gauche" : "bras droit"} : ${groups.length} mesures` });

  // Grille et axe des ordonnées (pas de 20 mmHg)
  for (let v = Math.ceil(lo / 20) * 20; v <= hi; v += 20) {
    svg.append(el("line", { x1: m.left, x2: m.left + pw, y1: y(v), y2: y(v), stroke: GRID, "stroke-width": 1 }));
    svg.append(text(m.left - 6, y(v) + 4, String(v), { anchor: "end", fill: MUTED, size: 11 }));
  }

  // Axe du temps : 3 à 5 dates
  const ticks = Math.min(5, Math.max(2, Math.floor(pw / 80)));
  for (let i = 0; i <= ticks; i++) {
    const t = from + (span * i) / ticks;
    const anchor = i === 0 ? "start" : i === ticks ? "end" : "middle";
    svg.append(text(x(t), H - 8, shortDate(t, span), { anchor, fill: MUTED, size: 11 }));
  }

  // Lignes de seuil (pointillés, couleur secondaire), avec leur nom et leur valeur
  for (const [v, name] of [[THRESHOLDS.home.sys, "seuil 135"], [THRESHOLDS.home.dia, "seuil 85"]]) {
    svg.append(el("line", { x1: m.left, x2: m.left + pw, y1: y(v), y2: y(v), stroke: MUTED,
      "stroke-width": 1.5, "stroke-dasharray": "6 4" }));
    svg.append(text(m.left + pw + 6, y(v) + 4, name, { fill: MUTED, size: 11 }));
  }

  // Courbes
  const pts = groups.map(g => ({ g, x: x(g.start), ys: y(g.sys), yd: y(g.dia) }));
  for (const key of ["ys", "yd"]) {
    if (pts.length > 1) {
      svg.append(el("path", { d: pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p[key].toFixed(1)}`).join(""),
        fill: "none", stroke: color, "stroke-width": 2, "stroke-linejoin": "round", "stroke-linecap": "round" }));
    }
    if (pts.length <= 31) {
      for (const p of pts) svg.append(el("circle", { cx: p.x, cy: p[key], r: 4, fill: color, stroke: SURFACE, "stroke-width": 2 }));
    }
  }

  // Noms des courbes au bout (le seuil est déjà à droite : on les met au-dessus du dernier point)
  const last = pts[pts.length - 1];
  if (last) {
    const lx = Math.min(last.x, m.left + pw - 4);
    svg.append(text(lx, last.ys - 10, `SYS ${last.g.sys}`, { anchor: "end", fill: INK, size: 12, weight: 700 }));
    svg.append(text(lx, last.yd + 20, `DIA ${last.g.dia}`, { anchor: "end", fill: INK, size: 12, weight: 700 }));
  }

  // Couche de survol : réticule qui se cale sur la mesure la plus proche
  const cross = el("line", { y1: m.top, y2: m.top + ph, stroke: MUTED, "stroke-width": 1, visibility: "hidden" });
  const dotS = el("circle", { r: 6, fill: color, stroke: SURFACE, "stroke-width": 2, visibility: "hidden" });
  const dotD = el("circle", { r: 6, fill: color, stroke: SURFACE, "stroke-width": 2, visibility: "hidden" });
  svg.append(cross, dotS, dotD);
  const hit = el("rect", { x: m.left - 10, y: 0, width: pw + 20, height: H, fill: "transparent" });
  svg.append(hit);
  host.append(svg);

  const tip = document.createElement("div");
  tip.className = "chart-tip";
  tip.hidden = true;
  host.append(tip);

  const show = evt => {
    if (!pts.length) return;
    const box = svg.getBoundingClientRect();
    const px = evt.clientX - box.left;
    let best = pts[0];
    for (const p of pts) if (Math.abs(p.x - px) < Math.abs(best.x - px)) best = p;
    for (const [node, attrs] of [[cross, { x1: best.x, x2: best.x }], [dotS, { cx: best.x, cy: best.ys }], [dotD, { cx: best.x, cy: best.yd }]]) {
      for (const k in attrs) node.setAttribute(k, attrs[k]);
      node.setAttribute("visibility", "visible");
    }
    const g = best.g, d = new Date(g.start);
    tip.innerHTML = "";
    const line = (txt, cls) => { const p = document.createElement("div"); p.textContent = txt; if (cls) p.className = cls; tip.append(p); };
    line(`${d.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" })} à ${d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`, "tip-date");
    line(`${g.sys}/${g.dia} mmHg`, "tip-bp");
    if (g.pulse != null) line(`pouls ${g.pulse} /min`);
    if (g.items.length > 1) line(`moyenne de ${g.items.length} prises`);
    tip.hidden = false;
    // À côté du réticule, entre les deux courbes : la bulle ne cache aucun point.
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    const left = best.x + 12 + tw <= W ? best.x + 12 : best.x - 12 - tw;
    tip.style.left = `${Math.max(left, 0)}px`;
    tip.style.top = `${Math.min(Math.max((best.ys + best.yd) / 2 - th / 2, 0), H - th)}px`;
  };
  const hide = () => {
    tip.hidden = true;
    for (const n of [cross, dotS, dotD]) n.setAttribute("visibility", "hidden");
  };
  hit.addEventListener("pointerdown", show);
  hit.addEventListener("pointermove", show);
  hit.addEventListener("pointerleave", hide);
  hit.addEventListener("pointercancel", hide);
}

function el(name, attrs) {
  const n = document.createElementNS(NS, name);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  return n;
}
function text(x, y, str, { anchor = "start", fill, size, weight = 400 }) {
  const t = el("text", { x, y, "text-anchor": anchor, fill, "font-size": size, "font-weight": weight });
  t.textContent = str;
  return t;
}
function shortDate(t, span) {
  const d = new Date(t);
  return span > 300 * DAY
    ? d.toLocaleDateString("fr-FR", { month: "short", year: "2-digit" })
    : d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
}
