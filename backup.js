// Sauvegarde et restauration des prises dans un fichier, sans serveur.
// Le contenu est du JSON, mais le fichier est un .txt : Android refuse de partager un .json.
// La clé API n'y figure jamais : le fichier est fait pour être envoyé par e-mail ou rangé dans un cloud personnel.

const APP = "ma-tension";
const VERSION = 1;
const DAY = 86400000;

export class BackupError extends Error {}

export function makeBackup(readings, now = new Date()) {
  return JSON.stringify({
    app: APP,
    version: VERSION,
    info: "Sauvegarde de l'application Ma tension. Pour la restaurer : Réglages, puis Restaurer une sauvegarde.",
    createdAt: now.toISOString(),
    readings,
  }, null, 1);
}

/**
 * Lit un fichier de sauvegarde. Chaque prise est contrôlée : le fichier a pu être abîmé ou modifié,
 * et ses valeurs seront affichées dans l'application.
 * @returns {{readings:Array, invalid:number}} prises valides, et nombre de lignes ignorées
 */
export function parseBackup(text, now = Date.now()) {
  let data;
  try { data = JSON.parse(text.replace(/^\ufeff/, "")); } catch { data = null; }
  if (data?.app !== APP || !Array.isArray(data.readings)) {
    throw new BackupError("Ce fichier n'est pas une sauvegarde de Ma tension, ou il est abîmé.");
  }
  if (data.version !== VERSION) {
    throw new BackupError("Cette sauvegarde vient d'une version plus récente. Mettez l'application à jour, puis réessayez.");
  }
  const readings = data.readings.map(r => cleanReading(r, now)).filter(Boolean);
  return { readings, invalid: data.readings.length - readings.length };
}

const between = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

// Mêmes bornes que le formulaire de saisie.
function cleanReading(r, now) {
  if (!r || typeof r !== "object") return null;
  if (typeof r.id !== "string" || !/^[\w-]{1,64}$/.test(r.id)) return null;
  if (r.arm !== "L" && r.arm !== "R") return null;
  if (!between(r.ts, 1, now + DAY)) return null;
  if (!between(r.sys, 40, 300) || !between(r.dia, 20, 200)) return null;
  const pulse = r.pulse ?? null;
  if (pulse !== null && !between(pulse, 20, 250)) return null;
  return { id: r.id, arm: r.arm, ts: r.ts, sys: r.sys, dia: r.dia, pulse, method: r.method === "manual" ? "manual" : "claude" };
}

/** Ajoute les prises absentes. Celles du téléphone ne sont ni supprimées ni modifiées. */
export function mergeReadings(current, incoming) {
  const known = new Set(current.map(r => r.id));
  const added = [];
  for (const r of incoming) {
    if (known.has(r.id)) continue;
    known.add(r.id);
    added.push(r);
  }
  return { merged: [...current, ...added], added: added.length, already: incoming.length - added.length };
}
