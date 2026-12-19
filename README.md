# Ma tension

**Notez votre tension artérielle en une photo.**
Vous prenez votre tension à la maison ? Au lieu de recopier les chiffres à la main, photographiez l'écran de votre tensiomètre : l'application lit les valeurs et les enregistre avec la date et l'heure.

👉 **Ouvrir l'application : https://theklem.github.io/tension-app/**

---

## Sommaire

1. [Ce que fait l'application](#ce-que-fait-lapplication)
2. [Ce qu'il vous faut](#ce-quil-vous-faut)
3. [Obtenir une clé API Anthropic](#1-obtenir-une-clé-api-anthropic)
4. [Installer l'application sur le téléphone](#2-installer-lapplication-sur-le-téléphone)
5. [Configurer l'application](#3-configurer-lapplication)
6. [Prendre une mesure](#prendre-une-mesure)
7. [Historique et moyennes](#historique-et-moyennes)
8. [Exporter vos mesures pour le médecin](#exporter-vos-mesures-pour-le-médecin)
9. [Vos données](#vos-données)
10. [Questions fréquentes](#questions-fréquentes)

---

## Ce que fait l'application

- **Deux gros boutons** : *Bras gauche* et *Bras droit*. Touchez celui du bras mesuré, photographiez l'écran du tensiomètre, c'est tout.
- **Lecture automatique** de la systolique (SYS), de la diastolique (DIA) et du pouls, par l'intelligence artificielle Claude.
- **Vérification avant enregistrement** : les chiffres lus s'affichent en grand, vous pouvez les corriger.
- **Moyenne automatique** : plusieurs prises sur le même bras dans le même quart d'heure sont regroupées en une seule mesure, leur moyenne.
- **Historique** jour par jour, avec le détail de chaque prise.
- **Export PDF par bras** (7 jours, 15 jours, 1 mois ou depuis le début) à envoyer ou imprimer pour votre médecin.

## Ce qu'il vous faut

- Un **smartphone** (iPhone ou Android) avec un navigateur récent : Safari sur iPhone, Chrome sur Android.
- Une **connexion internet** au moment de la lecture des chiffres.
- Une **clé API Anthropic** (voir ci-dessous). Comptez **environ un demi-centime de dollar par photo** : 5 $ de crédit suffisent pour plusieurs centaines de mesures.

---

## 1. Obtenir une clé API Anthropic

La clé permet à l'application de demander à l'intelligence artificielle Claude de lire la photo. Elle s'obtient sur la console Anthropic, qui est **séparée** des abonnements claude.ai : un abonnement Claude Pro n'inclut pas de crédit API, et vous n'avez pas besoin d'abonnement.

1. Allez sur **https://console.anthropic.com** et créez un compte (de préférence avec votre adresse e-mail personnelle).
2. Dans la partie facturation (*Billing*), ajoutez un peu de crédit prépayé, par exemple 5 $.
3. **Conseillé** : dans les limites de dépense, fixez un plafond mensuel bas (par exemple 5 $). Si votre téléphone est perdu, la clé ne pourra pas coûter plus.
4. Dans la section des clés API (*API Keys*), créez une nouvelle clé et nommez-la par exemple « Ma tension ».
5. **Copiez la clé** (elle commence par `sk-ant-`). Elle ne s'affiche qu'une fois : gardez-la le temps de la coller dans l'application.

> 🔒 Ne partagez jamais votre clé. Si vous pensez qu'elle a été vue par quelqu'un d'autre, supprimez-la dans la console et créez-en une nouvelle.

## 2. Installer l'application sur le téléphone

L'application ne se trouve pas sur l'App Store ni sur Google Play : elle s'installe directement depuis son adresse web.

### Sur iPhone

1. Ouvrez **Safari** (pas Chrome) et allez sur https://theklem.github.io/tension-app/
2. Touchez le bouton **Partager** (carré avec une flèche vers le haut).
3. Choisissez **« Sur l'écran d'accueil »**, puis **Ajouter**.
4. L'icône **Ma tension** (cœur bleu) apparaît sur votre écran d'accueil.

### Sur Android

1. Ouvrez **Chrome** et allez sur https://theklem.github.io/tension-app/
2. Touchez le menu **⋮** en haut à droite.
3. Choisissez **« Installer l'application »** (ou « Ajouter à l'écran d'accueil »).
4. L'icône **Ma tension** apparaît avec vos autres applications.

Ouvrez ensuite toujours l'application **depuis cette icône**.

## 3. Configurer l'application

1. Ouvrez **Ma tension** et touchez **Réglages** en bas à droite.
2. Collez votre clé dans le champ **Clé API Anthropic**, puis touchez ailleurs sur l'écran : le message « Clé enregistrée sur ce téléphone » confirme l'enregistrement.
3. Revenez à l'accueil avec la flèche **‹**.

C'est prêt. À la première photo, le téléphone vous demandera l'autorisation d'utiliser l'appareil photo : acceptez.

---

## Prendre une mesure

1. Prenez votre tension comme d'habitude.
2. Dans l'application, touchez **Bras gauche** ou **Bras droit** selon le bras mesuré.
3. Placez **l'écran du tensiomètre dans le cadre blanc** et touchez le **bouton rond**.
4. Après quelques secondes, les chiffres lus s'affichent : **SYS**, **DIA** et **Pouls**.
5. **Comparez avec l'écran du tensiomètre**, corrigez si besoin en touchant un chiffre, puis touchez **Enregistrer**.

Si un chiffre semble inhabituel (par exemple une systolique plus basse que la diastolique), l'application vous demande de vérifier : touchez **Enregistrer** une seconde fois pour confirmer.

**Conseils pour une bonne lecture**
- Photographiez l'écran **bien en face**, pas de biais.
- Évitez les **reflets** de lampe ou de fenêtre sur l'écran.
- Remplissez le cadre avec l'écran du tensiomètre, sans trop d'espace autour.
- Pas de connexion ou photo illisible ? Vous pouvez toujours **saisir les chiffres à la main** sur l'écran de vérification.

Le bouton **Galerie** permet aussi de choisir une photo déjà prise. **Reprendre** relance l'appareil photo.

## Historique et moyennes

Touchez **Historique** sur l'accueil.

- Les mesures sont classées par jour, la plus récente en haut. La pastille **G** (bleue) indique le bras gauche, **D** (verte) le bras droit.
- **Moyenne au quart d'heure** : si vous faites plusieurs prises sur le même bras en moins de 15 minutes, elles sont regroupées en une seule ligne qui affiche leur moyenne, avec la mention « moy. 3 prises » par exemple. Le quart d'heure part de la première prise du groupe.
- Touchez une ligne pour voir **chaque prise** en détail. Vous pouvez **supprimer** une prise erronée : la moyenne est recalculée automatiquement.
- L'accueil rappelle aussi la dernière mesure de chaque bras.

## Exporter vos mesures pour le médecin

1. Dans **Historique**, touchez **Exporter** en haut à droite.
2. Choisissez la **période** : 7 derniers jours, 15 derniers jours, 1 mois ou depuis le début.
3. Touchez **Bras gauche** ou **Bras droit** : un PDF est créé pour ce bras.
4. Le téléphone propose de l'envoyer (e-mail, WhatsApp, Messages…) ou de l'enregistrer dans vos fichiers.

Le PDF contient :
- la moyenne de la période, la mesure la plus haute et la plus basse ;
- le tableau de toutes les mesures, jour par jour, avec l'heure, la systolique, la diastolique, le pouls et le nombre de prises moyennées.

Le lien **« Tout exporter pour un tableur (CSV) »** crée un fichier avec toutes les mesures des deux bras, qui s'ouvre dans Excel ou Numbers.

> Le premier export demande une connexion internet (téléchargement de l'outil de création de PDF). Les suivants fonctionnent aussi hors ligne.

---

## Vos données

- **Vos mesures restent sur votre téléphone**, dans l'application. Elles ne sont envoyées sur aucun serveur, ni sauvegardées ailleurs.
- **La photo** est envoyée à Anthropic uniquement pour lire les chiffres, selon les conditions d'utilisation de l'API Anthropic. L'application ne conserve pas les photos.
- **Votre clé API** est gardée uniquement sur votre téléphone.
- Pour tout effacer : **Réglages → Effacer toutes les mesures** (définitif).

> ⚠️ **Exportez régulièrement vos mesures.** Si vous supprimez l'application, changez de téléphone ou effacez les données de votre navigateur, les mesures sont perdues. Elles ne se transfèrent pas automatiquement d'un téléphone à un autre.

## Questions fréquentes

**« Clé API refusée »**
La clé a été mal copiée, supprimée ou désactivée. Vérifiez-la dans Réglages, ou créez-en une nouvelle sur la console Anthropic. Vérifiez aussi qu'il vous reste du crédit.

**« Trop de demandes » ou « Erreur du service de lecture »**
Patientez une minute et réessayez. En attendant, vous pouvez saisir les chiffres à la main.

**L'appareil photo ne s'ouvre pas**
Vous avez probablement refusé l'autorisation. Sur iPhone : *Réglages → Safari → Appareil photo* → Autoriser. Sur Android : *Paramètres → Applications → Chrome → Autorisations → Appareil photo*. Le bouton **Galerie** reste utilisable en attendant.

**Les chiffres lus sont faux**
Corrigez-les avant d'enregistrer. Pour les prochaines fois, photographiez bien en face et sans reflet. Si une mesure erronée a déjà été enregistrée, supprimez-la dans l'Historique.

**Puis-je utiliser l'application sans internet ?**
Oui pour consulter l'historique, exporter (après un premier export) et saisir les chiffres à la main. Non pour la lecture automatique des photos.

**Combien ça coûte ?**
L'application est gratuite. Seule la lecture par l'IA est facturée par Anthropic sur votre crédit : environ 0,005 $ par photo.

**Comment mettre à jour l'application ?**
Il n'y a rien à faire : elle se met à jour toute seule lorsque vous l'ouvrez avec une connexion internet, sans perdre vos mesures.

**Plusieurs personnes peuvent-elles l'utiliser ?**
Chaque personne doit l'installer sur **son propre téléphone**. Sur un même téléphone, toutes les mesures sont mélangées.

---

> ⚕️ **Important** : cette application sert uniquement à noter vos mesures. Ce n'est pas un dispositif médical : elle ne pose pas de diagnostic et ne remplace pas l'avis de votre médecin. Vérifiez toujours les chiffres lus avant de les enregistrer.

---

## Pour les développeurs

Application web statique (HTML, CSS, JavaScript sans compilation), installable comme une application (PWA).

| Fichier | Rôle |
|---|---|
| `index.html`, `style.css` | écrans : accueil, viseur, vérification, historique, export, réglages |
| `app.js` | navigation, caméra, stockage (`localStorage`), regroupement au quart d'heure, export CSV |
| `ocr-claude.js` | lecture de la photo par Claude (`claude-opus-5-5`, SDK officiel `@anthropic-ai/sdk` chargé depuis esm.sh, sortie structurée JSON) |
| `export-pdf.js` | relevé PDF par bras (jsPDF, licence MIT, chargé au premier export) |
| `sw.js`, `manifest.webmanifest`, `icons/` | installation et cache hors ligne |

**Tester en local**

```powershell
python -m http.server 8765 --bind 127.0.0.1
```

puis ouvrir http://localhost:8765. La caméra en direct et l'installation demandent une adresse HTTPS (ou `localhost`).

**Publier** : l'application est servie par GitHub Pages depuis la branche `main`. Chaque `git push` met en ligne la nouvelle version en une à deux minutes.
