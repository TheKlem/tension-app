# Ma tension

Web app installable (PWA) pour noter sa tension artérielle en photographiant le tensiomètre.

- **Deux boutons** : Bras gauche / Bras droit → viseur photo → lecture des chiffres → vérification → enregistrement avec date et heure.
- **Moyenne au quart d'heure** : pour un même bras, toute prise faite moins de 15 minutes après la première prise du groupe est moyennée avec elle. Les prises individuelles sont gardées (visibles et supprimables dans l'Historique), la moyenne se recalcule.
- **Lecture des chiffres par l'IA Claude** (`claude-opus-5-5`) : demande internet et une clé API Anthropic (à saisir dans Réglages) ; la photo recadrée est envoyée à Anthropic. Environ un demi-centime par photo.
- **Export PDF par bras** (Historique → Exporter) : 7 derniers jours, 15 derniers jours, 1 mois ou depuis le début. Le relevé donne la moyenne de la période, la mesure la plus haute et la plus basse, puis le tableau jour par jour. Sur le téléphone, il s'envoie directement (Mail, WhatsApp…) ou s'enregistre.
- **Export CSV** de toutes les mesures (séparateur `;`, s'ouvre dans Excel), sur le même écran.
- Données stockées uniquement sur le téléphone (localStorage). Désinstaller l'app ou vider les données du navigateur les efface : exportez régulièrement.

## Fichiers

| Fichier | Rôle |
|---|---|
| `index.html`, `style.css` | écrans (accueil, viseur, vérification, historique, réglages) |
| `app.js` | navigation, caméra, stockage, regroupement au quart d'heure, export |
| `ocr-claude.js` | lecture par l'IA Claude (SDK officiel chargé depuis esm.sh) |
| `export-pdf.js` | relevé PDF par bras (jsPDF, licence MIT, chargé au premier export puis gardé en cache) |
| `sw.js`, `manifest.webmanifest`, `icons/` | installation et fonctionnement hors ligne |

## Tester sur l'ordinateur

```powershell
python -m http.server 8765 --bind 127.0.0.1
```
puis ouvrir http://localhost:8765 (le bouton « Galerie » permet de choisir une photo).

## Mettre en ligne (nécessaire pour l'utiliser sur un téléphone)

La caméra et l'installation exigent une adresse **HTTPS**. N'importe quel hébergement de fichiers statiques convient, par exemple :
- **Netlify Drop** (app.netlify.com/drop) : glisser-déposer ce dossier ;
- **GitHub Pages** : pousser le dossier dans un dépôt, activer Pages.

Sur le téléphone : ouvrir l'adresse, puis « Ajouter à l'écran d'accueil » (Safari : bouton Partager ; Chrome Android : menu ⋮ → Installer l'application).
