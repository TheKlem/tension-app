// Lecture des chiffres par l'IA Claude (vision).
// Le SDK n'est chargé qu'au premier usage, puis gardé en cache par le service worker.

const SDK_URL = "https://esm.sh/@anthropic-ai/sdk@1.23.0";
const MODEL = "claude-opus-5-5";

const PROMPT = `Cette photo montre l'écran d'un tensiomètre électronique de bras ou de poignet.
Lis les trois valeurs affichées :
- systolic : pression systolique en mmHg (souvent notée SYS, le plus grand nombre, en haut)
- diastolic : pression diastolique en mmHg (souvent notée DIA, au milieu)
- pulse : fréquence cardiaque par minute (souvent notée PUL ou ♥, la plus petite, en bas)
Les chiffres sont généralement des afficheurs LCD à 7 segments : attention aux confusions 1/7, 5/6, 8/9/0.
Ne lis que l'écran : ignore les étiquettes, l'heure, la date ou les numéros de mémoire.
Si une valeur n'est pas lisible ou absente, mets 0.`;

const SCHEMA = {
  type: "object",
  properties: {
    systolic: { type: "integer" },
    diastolic: { type: "integer" },
    pulse: { type: "integer" },
  },
  required: ["systolic", "diastolic", "pulse"],
  additionalProperties: false,
};

let sdkPromise = null;
function loadSdk() {
  sdkPromise ??= import(SDK_URL);
  return sdkPromise;
}

/**
 * @param {string} jpegDataUrl  image "data:image/jpeg;base64,…"
 * @param {string} apiKey
 * @returns {Promise<{sys:number|null, dia:number|null, pulse:number|null}>}
 */
export async function readWithClaude(jpegDataUrl, apiKey) {
  if (!apiKey) throw new UserError("Ajoutez votre clé API Anthropic dans les Réglages.");
  if (!navigator.onLine) throw new UserError("Pas de connexion internet. Saisissez les valeurs à la main.");

  let mod;
  try {
    mod = await loadSdk();
  } catch {
    sdkPromise = null;
    throw new UserError("Impossible de charger le module de lecture IA (connexion ?).");
  }
  const Anthropic = mod.default;
  // Usage personnel : la clé reste sur le téléphone de l'utilisateur.
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, maxRetries: 1, timeout: 60_000 });

  const base64 = jpegDataUrl.split(",")[1];

  let response;
  try {
    response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 2000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: {
        effort: "low",
        format: { type: "json_schema", schema: SCHEMA },
      },
      messages: [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data: base64 } },
          { type: "text", text: PROMPT },
        ],
      }],
    });
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) throw new UserError("Clé API refusée. Vérifiez-la dans les Réglages.");
    if (err instanceof Anthropic.PermissionDeniedError) throw new UserError("Cette clé API n'a pas accès au modèle.");
    if (err instanceof Anthropic.RateLimitError) throw new UserError("Trop de demandes, réessayez dans une minute.");
    if (err instanceof Anthropic.APIConnectionError) throw new UserError("Connexion impossible avec le service de lecture.");
    if (err instanceof Anthropic.APIError) throw new UserError(`Erreur du service de lecture (${err.status ?? "?"}).`);
    throw err;
  }

  if (response.stop_reason === "refusal") throw new UserError("La photo n'a pas pu être lue. Saisissez les valeurs.");

  const text = response.content.filter(b => b.type === "text").map(b => b.text).join("");
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new UserError("Réponse illisible. Saisissez les valeurs.");
  }
  const clean = v => (Number.isInteger(v) && v > 0 ? v : null);
  return { sys: clean(data.systolic), dia: clean(data.diastolic), pulse: clean(data.pulse) };
}

export class UserError extends Error {}
