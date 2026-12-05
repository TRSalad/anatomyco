# 🍄 Anatomyco

**🇫🇷 [Français](#-français) · 🇬🇧 [English](#-english)**

---

## 🇫🇷 Français

### Présentation

**Anatomyco** est une application développée de manière indépendante, en collaboration avec le modèle d'IA Claude. La plupart des illustrations ont été dessinées à la main avec Inkscape et Photoshop, en s'inspirant d'images issues de documentations en ligne.

L'objectif d'Anatomyco est de proposer une description complète des champignons macroscopiques que l'on peut rencontrer dans la nature. L'application permet à chaque amateur de champignons de prendre le temps de les observer, d'apprendre à les reconnaître, de les collectionner comme dans un jeu de cartes à collectionner (TCG) et, à terme, de contribuer au suivi des espèces fongiques au fil du temps.

Anatomyco veut aussi nous ramener à la nature, pour l'observer telle qu'elle est. Il s'agit de nous y reconnecter, d'en contempler la splendeur et la beauté, en renonçant à l'instantanéité des applications et des modèles d'IA qui, d'un simple scan ou de quelques photos, nous livrent une identité sans nous laisser le temps de grandir. Nous les aimons bien, nos modèles d'IA (celui-ci a d'ailleurs mis la main à la pâte), mais ici, on aimerait rendre le temps au temps.

### Public visé

- Toute personne souhaitant prendre le temps de comprendre l'identification des champignons ;
- Les amateurs de champignons qui aiment répertorier leurs trouvailles ;
- Les mycologues à la recherche d'un outil de travail dynamique et esthétique.

> [!NOTE]
> Ce dépôt contient le code nécessaire au fonctionnement de l'application. Celle-ci a été optimisée pour l'**iPad d'Apple** et doit donc être utilisée sur cet appareil.

### Installation sur iPad

Pour installer l'application et pouvoir l'utiliser hors ligne :

1. Sur votre iPad, ouvrez **Safari** (le navigateur natif d'Apple) et rendez-vous à l'adresse suivante : <https://trsalad.github.io/anatomyco>
2. Appuyez sur l'icône **Partager** (le carré arrondi surmonté d'une flèche vers le haut).
3. Sélectionnez **« Sur l'écran d'accueil »**, puis validez.
4. C'est prêt ! Vous pouvez désormais ouvrir l'application hors ligne depuis votre écran d'accueil.

### Importer la base de données de départ

Pour pouvoir identifier quelques espèces dès le début, sans avoir encore enregistré d'observations vous-même, l'application a besoin d'une base de référence à laquelle comparer vos premières observations. Une base de données synthétique a été créée à cet effet et est disponible dans le dossier `database` de ce dépôt : [`database/ref-synthetique-100.amy`](database/ref-synthetique-100.amy).

1. Téléchargez ce fichier sur votre iPad.
2. Ouvrez l'application et rendez-vous dans l'onglet **Database** (barre supérieure).
3. Appuyez sur **Importer**, en bas à gauche.
4. Parcourez vos fichiers et sélectionnez la base de données que vous venez de télécharger.
5. Importez-la et nommez-la comme vous le souhaitez. Nous recommandons de conserver le nom d'origine, afin de bien signaler qu'il s'agit d'une base synthétique et non d'observations réelles.
6. Calibrez ensuite le modèle d'identification : appuyez sur la tuile située en haut à droite, puis sur **Calibrate now**.
7. Vous pouvez maintenant réaliser votre première observation dans l'onglet **Identifier** !

### Aller plus loin : la base européenne étendue

Une seconde base de données synthétique, beaucoup plus complète, est également disponible. Elle regroupe les **373 champignons les plus fréquemment rencontrés en Europe**. Elle se trouve elle aussi dans le dossier `database` de ce dépôt : [`database/ref-synthetique-europe-373.amy`](database/ref-synthetique-europe-373.amy).

Elle s'importe exactement de la même manière que la base de départ (étapes 1 à 6 ci-dessus). N'oubliez pas de relancer la calibration du modèle après l'import.

### Guide d'utilisation

L'application s'articule autour de six onglets : **Identifier**, **Enregistrer**, **Base de données**, **Collection**, **Carte** et **Fiches**.

#### 1. Identifier

Cet onglet permet d'identifier le champignon que vous avez sous les yeux.

- **À gauche**, un menu latéral permet de naviguer entre 9 sections pour décrire le champignon et ses caractéristiques.
- **À droite**, vous renseignez ces caractéristiques.
- Dans la **barre supérieure** :
  - **Identifier** propose une identification à partir de la description saisie (une base de référence doit être disponible) ;
  - **Effacer** efface tous les champs remplis ;
  - à droite, vous pouvez indiquer l'espèce que vous pensez avoir observée, puis appuyer sur **Conserver l'observation** pour enregistrer l'observation. Elle rejoint alors la base de données et, une fois son identité vérifiée et validée, devient une nouvelle entrée de référence susceptible d'améliorer les performances de l'application (voir l'onglet [Database](#3-database)).

En cas de fermeture inattendue de l'application, un brouillon est sauvegardé afin que vous puissiez reprendre votre observation sans perdre votre progression.

#### 2. Enregistrer

Cet onglet sert exclusivement à ajouter une nouvelle entrée de référence dans la base de données, qui servira à entraîner le modèle d'identification.

> [!IMPORTANT]
> N'utilisez cet onglet que pour des champignons dont l'identité est connue avec certitude et dont les caractéristiques sont décrites avec précision : plus la description est fidèle, meilleures sont les performances.

Sa disposition est identique à celle de l'onglet **Identifier**, avec en plus des champs non observables sur le terrain (toxicité, etc.), qui ne sont pertinents que lorsque l'espèce est déjà connue.

#### 3. Base de données

Cet onglet permet de consulter et de mettre à jour les bases de données de l'application.

- **À gauche**, toutes les entrées (observations) sont affichées, quelle que soit leur base d'origine. Chaque entrée peut être ouverte pour être consultée et, si besoin, modifiée.
- **Deux filtres** distinguent les observations enregistrées mais non vérifiées des observations vérifiées. Seules les observations vérifiées sont prises en compte lors de la calibration du modèle d'identification.
- En ouvrant une observation non vérifiée, vous pouvez la juger fiable et la faire passer parmi les observations vérifiées en appuyant sur **Confirmer l'identité**. Cela enrichit la base du modèle d'identification.
- À l'inverse, le bouton **To confirm** transforme une observation de référence en simple observation.
- Les deux boutons en bas à gauche permettent d'importer, d'exporter et de gérer l'ensemble des bases de données présentes.

> [!WARNING]
> Confirmez une identité avec la plus grande prudence : une erreur risquerait de polluer la base de référence du modèle.

#### 4. Collection

Cet onglet a une vocation purement éducative et ludique. Vous pouvez y suivre le nombre d'observations réalisées, collectionner les champignons comme dans un TCG, débloquer des succès et parcourir votre collection. Des filtres sont disponibles pour une meilleure expérience.

#### 5. Carte

Cet onglet affiche sur une carte toutes les entrées de toutes les bases de données. La carte, volontairement simple, représente le monde uniquement à partir des frontières des pays : elle ne vise pas la précision, mais donne une idée de la répartition géographique des espèces.

Les entrées de référence et les simples observations sont affichées dans des couleurs distinctes. Des filtres sont disponibles à gauche pour affiner l'affichage.

#### 6. Fiches

Ce dernier onglet propose une synthèse des données recueillies pour chaque espèce. Toute espèce comptant au moins une entrée, dans n'importe quelle base, dispose de sa propre fiche.

Une fiche résume l'ensemble des données collectées sur l'espèce, avec des statistiques et des plages de valeurs : c'est, en somme, son portrait. Elle permet de comparer une observation au profil de l'espèce, ou d'affiner ce profil au fil des observations.

### Indicateurs en haut à droite

- **Première tuile** : nombre d'espèces dans la base, nombre d'entrées de référence et nombre d'entrées à confirmer, dans cet ordre.
- **Seconde tuile** : concerne le modèle d'identification. Un appui l'ouvre et affiche les performances du modèle actuel (après calibration). La calibration doit être lancée au moins une fois, la toute première fois, via le bouton **Calibrer maintenant**.

---

## 🇬🇧 English

### About

**Anatomyco** is an independently developed app, built in collaboration with the AI model Claude. Most illustrations were hand-drawn in Inkscape and Photoshop, inspired by images found in online documentation.

Anatomyco aims to provide a comprehensive description of the macroscopic mushrooms that can be found in nature. It lets any mushroom enthusiast take the time to observe them, learn to recognize them, collect them as in a trading card game (TCG), and ultimately contribute to monitoring fungal species over time.

Anatomyco is also an invitation to get back to nature and see it for what it is. It aims to reconnect us with the natural world, to observe its splendor and beauty, by setting aside the instant answers of apps and AI models that, from a single scan or a few photos, hand us a name without giving us the chance to grow. We do love our AI models (one of them even helped build this app), but here, we would like to take our time.

### Who is it for?

- Anyone who wants to take the time to understand mushroom identification;
- Mushroom enthusiasts who love recording their finds;
- Mycologists looking for a dynamic and visually appealing working tool.

> [!NOTE]
> This repository contains the code needed to run the app. The app has been optimized for the **Apple iPad** and should therefore be used on that device.

### Installing on iPad

To install the app for offline use:

1. On your iPad, open **Safari** (Apple's built-in browser) and go to: <https://trsalad.github.io/anatomyco>
2. Tap the **Share** icon (the rounded square with an upward arrow).
3. Select **"Add to Home Screen"** and confirm.
4. That's it! You can now open the app offline from your home screen.

### Importing the starter database

To identify a few species right away, before you have logged any observations yourself, the app needs a reference database to compare your first observations against. A synthetic database has been created for this purpose and is available in the `database` folder of this repository: [`database/ref-synthetique-100.amy`](database/ref-synthetique-100.amy).

1. Download this file to your iPad.
2. Open the app and go to the **Database** tab (top bar).
3. Tap **Import** in the bottom-left corner.
4. Browse your files and select the database you just downloaded.
5. Import it and name it as you wish. We recommend keeping the original name, to make it clear that this database is synthetic and not made of real observations.
6. Then calibrate the identification model: tap the tile in the top-right corner, then **Calibrate now**.
7. You can now make your first observation in the **Identify** tab!

### Going further: the extended European database

A second, much larger synthetic database is also available. It covers the **373 mushrooms most frequently encountered in Europe**. It is also located in the `database` folder of this repository: [`database/ref-synthetique-europe-373.amy`](database/ref-synthetique-europe-373.amy).

It is imported exactly like the starter database (steps 1 to 6 above). Remember to recalibrate the model after importing it.

### User guide

The app is organized into six tabs: **Identify**, **Register**, **Database**, **Collection**, **Map** and **Sheets**.

#### 1. Identify

This tab helps you identify the mushroom in front of you.

- **On the left**, a side menu lets you navigate between 9 sections to describe the mushroom and its features.
- **On the right**, you fill in those features.
- In the **top bar**:
  - **Identify** suggests an identification based on your description (a reference database must be available);
  - **Clear** resets all completed fields;
  - on the right, you can enter the species you believe you observed, then tap **Keep observation** to log it. The observation is added to the database and, once its identity has been checked and validated, becomes a new reference entry that can improve the app's performance (see the [Database](#3-database-1) tab).

If the app closes unexpectedly, a draft is saved so you can resume your observation without losing your progress.

#### 2. Register

This tab is used exclusively to add a new reference entry to the database, which will then be used to train the identification model.

> [!IMPORTANT]
> Only use this tab for mushrooms whose identity is known with certainty and whose features are accurately described: the better the description, the better the performance.

Its layout is identical to the **Identify** tab, with additional fields that cannot be observed in the field (toxicity, etc.) and are only relevant once the species is known.

#### 3. Database

This tab lets you browse and update the app's databases.

- **On the left**, all entries (observations) are listed, regardless of their source database. Each entry can be opened for inspection and edited if needed.
- **Two filters** separate observations that have been kept but not yet verified from verified ones. Only verified observations are used when calibrating the identification model.
- When you open an unverified observation, you can mark it as trustworthy and move it to the verified observations by tapping **Confirm identity**. This enriches the identification model's database.
- Conversely, the **To confirm** button turns a reference observation back into a simple observation.
- The two buttons in the bottom-left corner let you import, export and manage all databases in the app.

> [!WARNING]
> Confirm identities with great care: a mistake could pollute the model's reference database.

#### 4. Collection

This tab is purely educational and recreational. Track how many observations you have made, collect mushrooms as in any TCG, unlock achievements and browse your collection. Filters are available for a better experience.

#### 5. Map

This tab displays every entry from every database on a map. The map is deliberately simple, drawn only from country borders: it is not meant to be precise, but to give an overview of the geographical distribution of species.

Reference entries and simple observations are shown in different colors. Filters on the left let you refine what is displayed.

#### 6. Sheets

This last tab provides a summary of the data gathered for each species. Every species with at least one entry in any database gets its own sheet.

A sheet summarizes all the data collected on a species, with statistics and value ranges — essentially a portrait of the species. It lets you compare an observation with the species profile, or progressively refine that profile over time.

### Top-right indicators

- **First tile**: the number of species in the database, the number of reference entries and the number of entries awaiting confirmation, in that order.
- **Second tile**: relates to the identification model. Tapping it opens a panel showing the current model's performance (after calibration). Calibration must be run at least once, the very first time, using the **Calibrate now** button.
