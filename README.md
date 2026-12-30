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
8. [Seuils et alertes](#seuils-et-alertes)
9. [Exporter vos mesures pour le médecin](#exporter-vos-mesures-pour-le-médecin)
10. [Vos données](#vos-données)
11. [Questions fréquentes](#questions-fréquentes)

---

## Ce que fait l'application

- **Deux gros boutons** : *Bras gauche* et *Bras droit*. Touchez celui du bras mesuré, photographiez l'écran du tensiomètre, c'est tout.
- **Lecture automatique** de la systolique (SYS), de la diastolique (DIA) et du pouls, par l'intelligence artificielle Claude.
- **Saisie à la main** : ajoutez une mesure sans photo, sans clé API et sans internet, même prise plus tôt.
- **Vérification avant enregistrement** : les chiffres lus s'affichent en grand, vous pouvez les corriger.
- **Moyenne automatique** : plusieurs prises sur le même bras dans le même quart d'heure sont regroupées en une seule mesure, leur moyenne.
- **Historique** jour par jour, avec le détail de chaque prise, et un **graphique d'évolution** par bras.
- **Alertes et recommandations** quand vos mesures dépassent les seuils reconnus (tension très élevée, moyenne trop haute sur plusieurs jours, tension basse répétée, écart entre les bras).
- **Relevé PDF pour le médecin**, avec les deux bras, les moyennes du matin et du soir et un graphique (7 jours, 15 jours, 1 mois ou depuis le début) à envoyer ou imprimer pour votre médecin.

## Ce qu'il vous faut

- Un **smartphone** (iPhone ou Android) avec un navigateur récent : Safari sur iPhone, Chrome sur Android.
- Une **connexion internet** au moment de la lecture des chiffres.
- Une **clé API Anthropic** (voir ci-dessous), seulement pour la lecture des photos : la saisie à la main fonctionne sans clé. Comptez **environ un demi-centime de dollar par photo** : 5 $ de crédit suffisent pour plusieurs centaines de mesures.

---

## 1. Obtenir une clé API Anthropic

La clé permet à l'application de demander à l'intelligence artificielle Claude de lire la photo. Elle se crée dans la **Claude Console** (le site d'Anthropic pour les développeurs), qui est **séparée** des abonnements claude.ai : un abonnement Claude Pro ou un compte Claude d'entreprise ne donne pas de clé API, et vous n'avez pas besoin d'abonnement. Comptez **10 minutes**, une **carte bancaire** et **5 $** de crédit.

> La Console est en anglais : les noms des boutons sont donnés ci-dessous tels qu'ils apparaissent à l'écran. Faites ces étapes **sur un ordinateur** si possible, c'est plus confortable, puis envoyez-vous la clé ou recopiez-la sur le téléphone.

### Étape 1 — Créer votre compte Console

1. Allez sur **https://platform.claude.com** (l'ancienne adresse console.anthropic.com y mène aussi).
2. Créez un compte, de préférence avec **votre adresse e-mail personnelle** : ce sont vos données de santé, gardez-les à l'écart d'un compte professionnel.
3. Confirmez votre adresse en cliquant sur le lien reçu par e-mail, puis complétez les quelques informations demandées.

### Étape 2 — Ajouter du crédit

L'utilisation de l'API est prépayée : sans crédit, la clé est refusée.

1. Dans le menu de la Console, ouvrez la page **Billing** (facturation).
2. Ajoutez une carte bancaire et achetez du crédit (*Buy credits*) : **5 $** suffisent pour plusieurs centaines de photos (environ 0,005 $ par photo).
3. Laissez la recharge automatique (*auto-reload*) **désactivée** : vous rachèterez du crédit vous-même quand il sera épuisé.

### Étape 3 — Fixer une limite de dépense (conseillé)

1. Ouvrez la page **Spend limits** (limites de dépense).
2. Fixez une limite mensuelle basse, par exemple **5 $** par mois.

Ainsi, même si votre téléphone est perdu ou votre clé copiée, elle ne pourra jamais coûter plus que ce montant.

### Étape 4 — Créer la clé

1. Ouvrez la page des clés : **https://platform.claude.com/keys/api-keys** (menu **API keys**).
2. Cliquez sur **Create key** (ou **Get API key**). Si une fenêtre propose d'abord plusieurs façons de se connecter, choisissez **Somewhere else**.
3. Remplissez le formulaire :
   - **Name** : un nom pour vous y retrouver, par exemple `Ma tension`.
   - **Expires** (expiration) : choisissez **Never** (jamais). ⚠️ Avec la durée proposée par défaut, la clé cesserait de fonctionner au bout de quelques jours ou semaines et il faudrait en recréer une. Ce réglage ne peut plus être modifié ensuite. La limite de dépense de l'étape 3 vous protège.
   - **Linked account** : laissez votre nom, marqué **(you)**.
   - **Scope** (portée) : laissez l'espace de travail proposé par défaut (*Default*). Ne choisissez pas *Organization*.
4. Validez : la clé s'affiche. Elle commence par `sk-ant-`.
5. **Copiez-la immédiatement** : elle n'est affichée **qu'une seule fois**. Si vous la perdez, il suffit d'en créer une nouvelle.

### Étape 5 — La mettre dans l'application

Collez la clé dans l'application comme expliqué plus bas, au paragraphe [3. Configurer l'application](#3-configurer-lapplication). Ensuite, ne la gardez nulle part ailleurs (ni e-mail, ni note).

> 🔒 Ne partagez jamais votre clé. Si vous pensez qu'elle a été vue par quelqu'un d'autre, retournez sur la page **API keys** de la Console, supprimez-la (**Delete**) et créez-en une nouvelle.

### Pour aller plus loin

- **Guide officiel d'Anthropic** (en anglais, sans captures d'écran, toujours à jour) : [Get your Claude API key](https://platform.claude.com/docs/en/get-api-key)
- **Tutoriel avec captures d'écran de la Console** (en anglais, mis à jour en décembre 2026) : [How to Get an Anthropic (Claude) API Key](https://developer.puter.com/tutorials/how-to-get-anthropic-api-key/). Il montre chaque écran de la création de clé. Attention : il est publié par Puter, qui y présente aussi son propre service ; vous n'en avez pas besoin, suivez seulement la partie sur la clé API.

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
- Photo illisible ? Vous pouvez toujours **corriger ou compléter les chiffres** sur l'écran de vérification.

Le bouton **Galerie** permet aussi de choisir une photo déjà prise. L'application propose alors la **date et l'heure de la photo** ; si la photo ne les contient pas (capture d'écran, image reçue par messagerie…), elle vous demande de les vérifier. La date et l'heure sont toujours modifiables avant d'enregistrer. **Reprendre** relance l'appareil photo.

### Saisir une mesure à la main

Sans photo, sans clé API et sans internet :

1. Sur l'accueil, touchez **Saisir à la main**.
2. Choisissez le **bras** mesuré. Si vous ne mesurez toujours que le même, il est déjà sélectionné.
3. Vérifiez la **date et l'heure** : l'heure actuelle est proposée. Changez-la pour une mesure prise plus tôt ; elle sera rangée à sa place dans l'Historique.
4. Tapez **SYS**, **DIA** et, si vous le souhaitez, le **pouls**, puis touchez **Enregistrer**.

## Historique et moyennes

Touchez **Historique** sur l'accueil.

- Les mesures sont classées par jour, la plus récente en haut. La pastille **G** (bleue) indique le bras gauche, **D** (verte) le bras droit.
- **Moyenne au quart d'heure** : si vous faites plusieurs prises sur le même bras en moins de 15 minutes, elles sont regroupées en une seule ligne qui affiche leur moyenne, avec la mention « moy. 3 prises » par exemple. Le quart d'heure part de la première prise du groupe.
- Touchez une ligne pour voir **chaque prise** en détail. Vous pouvez **modifier** une prise (bras, date et heure, chiffres) ou la **supprimer** : la moyenne est recalculée automatiquement.
- L'accueil rappelle aussi la dernière mesure de chaque bras.

**Le graphique d'évolution**, en haut de l'Historique, montre la systolique (courbe du haut) et la diastolique (courbe du bas) d'un bras :
- choisissez le bras (**Gauche** / **Droit**) et la période (**7 j**, **30 j**, **3 mois**, **Tout**) ;
- les deux lignes en pointillés marquent les seuils de **135** et **85** mmHg ;
- posez le doigt sur le graphique et glissez : une bulle donne la date, l'heure, la tension et le pouls de chaque mesure.

## Seuils et alertes

L'application compare vos mesures aux seuils des recommandations médicales françaises et européennes. **Une seule mesure élevée ne suffit pas à parler d'hypertension** : sauf en cas de valeur très élevée, les alertes portent sur la **moyenne de plusieurs jours**, comme le demandent les recommandations.

| Situation | Règle utilisée | Ce que fait l'application |
|---|---|---|
| **Tension très élevée** | une seule prise ≥ **180** de systolique ou ≥ **110** de diastolique, même si la moyenne du quart d'heure est plus basse | Juste après l'enregistrement (sauf si la mesure date de plus de 24 h) : fenêtre rouge. Elle demande de se reposer quelques minutes et de reprendre la mesure, liste les signes qui imposent d'**appeler le 15 (ou le 112)** (douleur dans la poitrine, essoufflement, mal de tête violent, trouble de la vue, difficulté à parler, faiblesse d'un côté du corps) et, sans ces signes, conseille de contacter son médecin le jour même. Bandeau rouge sur l'accueil pendant 24 h, même si les prises suivantes sont plus basses. |
| **Moyenne au-dessus du seuil** | moyenne des 7 derniers jours ≥ **135/85**, avec au moins **3 jours** et 6 mesures | Bandeau jaune : prendre rendez-vous avec son médecin, sans urgence, avec le relevé PDF. Calculé séparément pour chaque bras. |
| **Pas assez de mesures** | moins de 3 jours de mesures sur les 7 derniers jours | Rappel de la « règle des 3 » : 3 mesures le matin et 3 le soir, 3 jours de suite. |
| **Moyenne sous le seuil** | moyenne des 7 derniers jours < 135/85 (au moins 3 jours) | Message vert, à titre d'information. |
| **Tension basse répétée** | systolique < **90** sur au moins **3 jours** des 7 derniers | Bandeau jaune : en parler à son médecin en cas de vertiges, malaises ou fatigue. Une mesure basse isolée donne seulement un conseil juste après l'enregistrement. |
| **Écart entre les deux bras** | systolique plus haute de **10 mmHg ou plus** en moyenne sur un bras, mesures des deux bras faites à moins de 30 min d'intervalle, sur au moins **3 jours** des 30 derniers. **Seulement si les deux bras ont été mesurés dans les 7 derniers jours** : si vous ne mesurez qu'un bras (par exemple sur conseil médical, en cas d'artère bouchée d'un côté), l'écart est ignoré. | Bandeau jaune : le signaler à son médecin et se fier au bras le plus élevé. |

Les alertes s'affichent en haut de l'**Historique** ; la plus importante apparaît aussi en bandeau sur l'accueil (touchez-le pour voir le détail).

> ⚕️ Ces alertes sont **indicatives**. Elles ne posent pas de diagnostic et ne remplacent pas l'avis de votre médecin, qui peut vous fixer d'autres objectifs selon votre situation et votre traitement.

**Sources**
- HAS / Société française d'hypertension artérielle : [Prise en charge de l'hypertension artérielle de l'adulte](https://www.has-sante.fr/jcms/c_2059286/fr/prise-en-charge-de-l-hypertension-arterielle-de-l-adulte) (seuil de 135/85 en automesure, règle des 3)
- Société européenne de cardiologie : [Recommandations 2024 sur l'hypertension](https://www.escardio.org/Guidelines/Clinical-Practice-Guidelines/Elevated-Blood-Pressure-and-Hypertension) (seuil de 135/85 à domicile)
- Vidal : [Urgence hypertensive et HTA sévère](https://www.vidal.fr/maladies/recommandations/urgence-hypertensive-et-hta-severe-3715.html) (HTA sévère à 180/110, urgence en cas de symptômes)
- American Heart Association : [When to call 911 about high blood pressure](https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings/hypertensive-crisis-when-you-should-call-911-for-high-blood-pressure) (reprendre la mesure, signes d'alerte)
- MSD Manuals : [Hypotension artérielle](https://www.msdmanuals.com/fr/accueil/troubles-cardiaques-et-vasculaires/hypotension-art%C3%A9rielle-et-choc/hypotension-art%C3%A9rielle)
- Harvard Health : [Arm-to-arm variations in blood pressure may warrant attention](https://www.health.harvard.edu/heart-health/arm-to-arm-variations-in-blood-pressure-may-warrant-attention) (écart de plus de 10 à 15 mmHg entre les bras)

## Exporter vos mesures pour le médecin

1. Dans **Historique**, touchez **Exporter** en haut à droite.
2. Choisissez la **période** : 7 derniers jours, 15 derniers jours, 1 mois ou depuis le début.
3. Choisissez les **bras** : tous les bras mesurés (sur un seul relevé), ou un seul.
4. Touchez **Créer le relevé PDF**.
5. Le téléphone propose de l'envoyer (e-mail, WhatsApp, Messages…) ou de l'enregistrer dans vos fichiers.

Le PDF contient :
- pour chaque bras : la moyenne de la période, celle du **matin** (de 4 h à 12 h) et celle du **soir** (de 17 h à 4 h), la mesure la plus haute et la plus basse. Les mesures de l'après-midi comptent seulement dans la moyenne de la période ;
- pour chaque bras : le **graphique** de la systolique et de la diastolique, avec les seuils de 135/85 (au-delà de 3 mois, un point par semaine) ;
- le tableau de toutes les mesures, jour par jour, avec l'heure, le bras, la systolique, la diastolique, le pouls et le nombre de prises moyennées.

Le lien **« Tout exporter pour un tableur (CSV) »** crée un fichier avec toutes les mesures des deux bras, qui s'ouvre dans Excel ou Numbers.

> Le premier export demande une connexion internet (téléchargement de l'outil de création de PDF). Les suivants fonctionnent aussi hors ligne.

---

## Vos données

- **Vos mesures restent sur votre téléphone**, dans l'application. Elles ne sont envoyées sur aucun serveur, ni sauvegardées ailleurs.
- **La photo** est envoyée à Anthropic uniquement pour lire les chiffres, selon les conditions d'utilisation de l'API Anthropic. L'application ne conserve pas les photos.
- **Votre clé API** est gardée uniquement sur votre téléphone.
- **Pour les sauvegarder** : voir [Sauvegarder et restaurer](#sauvegarder-et-restaurer) ci-dessous.
- Pour tout effacer : **Réglages → Effacer toutes les mesures** (définitif).

> ⚠️ **Sauvegardez régulièrement vos mesures.** Si vous supprimez l'application, perdez votre téléphone ou effacez les données de votre navigateur, seules les mesures sauvegardées dans un fichier peuvent être récupérées.

### Sauvegarder et restaurer

**Sauvegarder** : dans **Réglages**, touchez **Sauvegarder mes mesures**. L'application crée un fichier `tension_sauvegarde_(date).txt` avec toutes les prises. Envoyez-le-vous par e-mail ou rangez-le sur un ordinateur : s'il reste seulement sur le téléphone, il sera perdu avec lui. La date de la dernière sauvegarde est rappelée dans les Réglages.

**Restaurer** (nouveau téléphone, application réinstallée) : dans **Réglages**, touchez **Restaurer une sauvegarde** et choisissez le fichier. Les prises manquantes sont ajoutées ; celles du téléphone sont conservées et rien n'est compté en double. Une prise supprimée après la sauvegarde réapparaît si vous restaurez ce fichier.

Le fichier contient vos données de santé en clair : ne l'envoyez qu'à vous-même. Il ne contient **pas** votre clé API, à ressaisir sur un nouveau téléphone.

Le CSV et le PDF ne peuvent pas être restaurés : ils servent à lire les mesures, pas à les sauvegarder.

## Questions fréquentes

**« Clé API refusée »**
La clé a été mal copiée, supprimée, désactivée ou elle a expiré (si vous n'aviez pas choisi **Never** à sa création). Vérifiez-la dans Réglages, ou créez-en une nouvelle sur la page **API keys** de la Console. Vérifiez aussi sur la page **Billing** qu'il vous reste du crédit.

**« Trop de demandes » ou « Erreur du service de lecture »**
Patientez une minute et réessayez. En attendant, vous pouvez saisir les chiffres à la main.

**L'appareil photo ne s'ouvre pas**
Vous avez probablement refusé l'autorisation. Sur iPhone : *Réglages → Safari → Appareil photo* → Autoriser. Sur Android : *Paramètres → Applications → Chrome → Autorisations → Appareil photo*. Le bouton **Galerie** reste utilisable en attendant.

**Les chiffres lus sont faux**
Corrigez-les avant d'enregistrer. Pour les prochaines fois, photographiez bien en face et sans reflet. Si une mesure erronée a déjà été enregistrée, corrigez-la dans l'Historique (touchez la ligne, puis **Modifier**).

**Puis-je utiliser l'application sans internet ?**
Oui pour consulter l'historique, exporter (après un premier export) et saisir les chiffres à la main. Non pour la lecture automatique des photos.

**Combien ça coûte ?**
L'application est gratuite. Seule la lecture par l'IA est facturée par Anthropic sur votre crédit : environ 0,005 $ par photo.

**Comment mettre à jour l'application ?**
Il n'y a rien à faire : elle se met à jour toute seule lorsque vous l'ouvrez avec une connexion internet, sans perdre vos mesures.

**Je ne mesure ma tension que sur un bras : est-ce un problème ?**
Non. Utilisez toujours le même bouton (celui du bras mesuré). Les moyennes, le graphique, les alertes et l'export fonctionnent pour un seul bras, et l'application ne cherche pas d'écart entre les bras tant que l'un des deux n'est pas mesuré.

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
| `alerts.js` | seuils d'alerte et recommandations (règles et sources en tête du fichier) |
| `chart.js` | graphique d'évolution (SVG) |
| `exif.js` | lecture de la date de prise de vue dans les photos JPEG |
| `backup.js` | sauvegarde et restauration des prises dans un fichier (contrôle du contenu, fusion sans doublon) |
| `ocr-claude.js` | lecture de la photo par Claude (`claude-opus-5-5`, SDK officiel `@anthropic-ai/sdk` chargé depuis esm.sh, sortie structurée JSON) |
| `export-pdf.js` | relevé PDF : moyennes, graphique et tableau (jsPDF, licence MIT, chargé au premier export) |
| `sw.js`, `manifest.webmanifest`, `icons/` | installation et cache hors ligne |

**Tester en local**

```powershell
python -m http.server 8765 --bind 127.0.0.1
```

puis ouvrir http://localhost:8765. La caméra en direct et l'installation demandent une adresse HTTPS (ou `localhost`).

**Publier** : l'application est servie par GitHub Pages depuis la branche `main`. Chaque `git push` met en ligne la nouvelle version en une à deux minutes.
