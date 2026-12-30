// Seuils d'alerte et recommandations.
// Sources (voir README, section « Seuils et alertes ») :
// - HAS / SFHTA : en automesure, HTA si moyenne ≥ 135/85 mmHg, « règle des 3 »
//   (3 mesures le matin, 3 le soir, 3 jours de suite).
// - ESC 2024 : seuil d'hypertension à domicile 135/85 mmHg.
// - HTA sévère (grade 3) : ≥ 180 et/ou ≥ 110 mmHg ; urgence si symptômes (appeler le 15).
//   AHA : au-delà de 180/120, reprendre la mesure après un temps de repos ; symptômes → secours.
// - Hypotension : systolique < 90 mmHg ; à signaler surtout en cas de symptômes.
// - Écart entre les bras : > 10 mmHg de systolique de façon répétée → à signaler au médecin,
//   mesurer ensuite sur le bras le plus élevé (≥ 15 mmHg : risque cardiovasculaire accru).
//
// Ces règles donnent une information indicative, jamais un diagnostic.

export const THRESHOLDS = {
  home: { sys: 135, dia: 85 },   // moyenne d'automesure
  severe: { sys: 180, dia: 110 }, // mesure isolée
  lowSys: 90,
  armDiff: 10,
  armDiffHigh: 15,
};

const DAY = 86400000;
const ARM = { L: "bras gauche", R: "bras droit" };

export const isSevere = g => g.sys >= THRESHOLDS.severe.sys || g.dia >= THRESHOLDS.severe.dia;
export const isLow = g => g.sys < THRESHOLDS.lowSys;

export const EMERGENCY_SIGNS = [
  "douleur ou serrement dans la poitrine",
  "essoufflement",
  "mal de tête violent et inhabituel",
  "trouble de la vue",
  "difficulté à parler",
  "faiblesse ou engourdissement d'un côté du corps",
];

const dayKey = ts => new Date(ts).toDateString();
/** Début de la fenêtre « N derniers jours » : minuit, il y a N-1 jours (aujourd'hui compris). */
const since = (days, now) => { const d = new Date(now); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (days - 1)); return d.getTime(); };
const mean = arr => Math.round(arr.reduce((a, b) => a + b, 0) / arr.length);

/** Moyenne d'un bras sur une fenêtre de jours (mesures = moyennes au quart d'heure). */
export function armAverage(groups, arm, days, now = Date.now()) {
  const from = since(days, now);
  const g = groups.filter(x => x.arm === arm && x.start >= from);
  if (!g.length) return null;
  return {
    arm, n: g.length,
    days: new Set(g.map(x => dayKey(x.start))).size,
    sys: mean(g.map(x => x.sys)),
    dia: mean(g.map(x => x.dia)),
  };
}

/**
 * Analyse de l'ensemble des mesures.
 * @param groups mesures regroupées au quart d'heure (voir groupReadings)
 * @returns liste d'alertes, de la plus importante à la moins importante :
 *          { level: "urgent" | "warning" | "info" | "ok", title, text, action? }
 */
export function evaluate(groups, now = Date.now()) {
  const out = [];
  if (!groups.length) return out;

  // 1. Prise très élevée dans les dernières 24 h (la plus récente de chaque bras).
  // On regarde chaque prise, pas la moyenne du quart d'heure, qui pourrait la masquer (150 puis 185).
  for (const arm of ["L", "R"]) {
    const last = groups.filter(g => g.arm === arm).flatMap(g => g.items)
      .filter(r => now - r.ts < DAY && isSevere(r)).sort((a, b) => b.ts - a.ts)[0];
    if (last) {
      out.push({
        level: "urgent",
        title: `Tension très élevée : ${last.sys}/${last.dia}`,
        text: `Prise du ${ARM[arm]} à ${new Date(last.ts).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}, dans les dernières 24 heures. En cas de ${EMERGENCY_SIGNS.slice(0, 4).join(", ")} ou d'autre signe inquiétant, appelez le 15 (ou le 112). Sans aucun signe, contactez votre médecin aujourd'hui.`,
        action: "call",
      });
    }
  }

  // 2. Moyenne des 7 derniers jours (seuil d'automesure 135/85, au moins 3 jours de mesures)
  const avgs = ["L", "R"].map(a => armAverage(groups, a, 7, now)).filter(Boolean);
  const reliable = avgs.filter(a => a.days >= 3 && a.n >= 6);
  const high = reliable.filter(a => a.sys >= THRESHOLDS.home.sys || a.dia >= THRESHOLDS.home.dia);
  if (high.length) {
    const desc = high.map(a => `${a.sys}/${a.dia} (${ARM[a.arm]}, ${a.days} jours)`).join(" et ");
    out.push({
      level: "warning",
      title: "Moyenne au-dessus du seuil",
      text: `Sur les 7 derniers jours, votre tension moyenne est de ${desc}, au-dessus du seuil de 135/85 retenu pour les mesures à domicile. Prenez rendez-vous avec votre médecin, sans urgence, et apportez-lui votre relevé (Historique → Exporter).`,
    });
  } else if (reliable.length) {
    const desc = reliable.map(a => `${a.sys}/${a.dia} (${ARM[a.arm]})`).join(", ");
    out.push({
      level: "ok",
      title: "Moyenne sous le seuil",
      text: `Sur les 7 derniers jours : ${desc}, sous le seuil de 135/85 retenu pour les mesures à domicile.`,
    });
  } else if (avgs.length) {
    out.push({
      level: "info",
      title: "Pas encore assez de mesures",
      text: "Pour une moyenne fiable, mesurez votre tension pendant au moins 3 jours de suite, le matin et le soir, 3 fois à chaque fois (la « règle des 3 »).",
    });
  }

  // 3. Tension basse répétée (systolique < 90 sur au moins 3 jours des 7 derniers)
  const lowDays = new Set(groups.filter(g => g.start >= since(7, now) && isLow(g)).map(g => dayKey(g.start)));
  if (lowDays.size >= 3) {
    out.push({
      level: "warning",
      title: "Tension basse à plusieurs reprises",
      text: `Votre systolique est passée sous 90 mmHg sur ${lowDays.size} jours cette semaine. Si vous avez des vertiges, des malaises ou une fatigue inhabituelle, parlez-en à votre médecin. En cas de perte de connaissance, appelez le 15.`,
    });
  }

  // 4. Écart entre les deux bras (mesures faites à 30 min d'intervalle, au moins 3 jours sur 30).
  // Seulement si la personne mesure actuellement les deux bras : certaines ne mesurent qu'un bras
  // (artère bouchée d'un côté, par exemple). Si un bras n'a aucune mesure sur les 7 derniers jours,
  // on ignore l'écart, même s'il y a eu des mesures des deux bras auparavant.
  const bothArmsNow = ["L", "R"].every(a => groups.some(g => g.arm === a && g.start >= since(7, now)));
  const pairs = [];
  const L = bothArmsNow ? groups.filter(g => g.arm === "L" && g.start >= since(30, now)) : [];
  const R = groups.filter(g => g.arm === "R" && g.start >= since(30, now));
  for (const l of L) {
    const r = R.find(x => Math.abs(x.start - l.start) <= 30 * 60000);
    if (r) pairs.push({ d: l.sys - r.sys, day: dayKey(l.start) });
  }
  const pairDays = new Set(pairs.map(p => p.day)).size;
  if (pairDays >= 3) {
    const diff = Math.round(pairs.reduce((a, p) => a + p.d, 0) / pairs.length);
    if (Math.abs(diff) >= THRESHOLDS.armDiff) {
      const higher = diff > 0 ? ARM.L : ARM.R;
      out.push({
        level: "warning",
        title: "Écart entre les deux bras",
        text: `Votre systolique est en moyenne plus haute de ${Math.abs(diff)} mmHg sur le ${higher} (${pairDays} jours de mesures sur les deux bras). Un écart de plus de 10 mmHg qui se répète est à signaler à votre médecin${Math.abs(diff) >= THRESHOLDS.armDiffHigh ? ", d'autant plus qu'il dépasse 15 mmHg" : ""}. En attendant, fiez-vous au ${higher}.`,
      });
    }
  }

  const order = { urgent: 0, warning: 1, info: 2, ok: 3 };
  // Pas de message « dans la norme » quand un autre point est à signaler.
  const flagged = out.some(a => a.level === "urgent" || a.level === "warning");
  return out.filter(a => !(flagged && a.level === "ok")).sort((a, b) => order[a.level] - order[b.level]);
}

/**
 * Message immédiat après l'enregistrement d'une prise.
 * @param g  le groupe (quart d'heure) qui contient la nouvelle prise
 * @param r  la nouvelle prise : très élevée, elle alerte même si la moyenne du groupe ne l'est pas
 */
export function afterSave(g, r) {
  if (isSevere(r) || isSevere(g)) {
    const severeCount = g.items.filter(isSevere).length;
    const confirmed = severeCount >= 2 || (g.items.length >= 2 && isSevere(g));
    const shown = isSevere(r) ? r : g;
    return {
      level: "urgent",
      title: confirmed ? `Tension très élevée confirmée : ${shown.sys}/${shown.dia}` : `Tension très élevée : ${shown.sys}/${shown.dia}`,
      intro: confirmed
        ? (severeCount >= 2
          ? `${severeCount} prises de ce quart d'heure atteignent 180 de systolique ou 110 de diastolique.`
          : `La moyenne de vos ${g.items.length} prises atteint 180 de systolique ou 110 de diastolique.`)
        : "Restez assis, au calme, quelques minutes, puis reprenez votre tension sur le même bras.",
      signs: EMERGENCY_SIGNS,
      after: confirmed
        ? "Sans aucun de ces signes, contactez votre médecin aujourd'hui. Ne prenez pas de médicament supplémentaire sans avis médical."
        : "Sans aucun de ces signes et si la nouvelle mesure reste au-dessus de 180/110, contactez votre médecin aujourd'hui.",
    };
  }
  if (isLow(g)) {
    return {
      level: "warning",
      title: `Tension basse : ${g.sys}/${g.dia}`,
      intro: "Si vous ne ressentez rien, ce n'est généralement pas inquiétant. Si vous avez des vertiges, un malaise ou une fatigue inhabituelle, asseyez-vous ou allongez-vous et parlez-en à votre médecin.",
      after: "En cas de perte de connaissance, appelez le 15 (ou le 112).",
    };
  }
  return null;
}
