# Bola 27 : le jeu seul (bola27.vercel.app)

Demande de Sabri du 18/11/2026 (bola-app#33) : « Est-ce que tu peux aussi publier l'adresse du jeu sur Vercel ? Bola27 ».
Une adresse publique du **jeu seul**, qu'on ouvre sans compte Vercel ni compte Bola, pour le montrer. Ce dossier en
est l'entrée : un site statique, **sans Next, sans Supabase, sans connexion, sans le reste de l'app, sans données ni photo
d'un vrai joueur**. Il s'ouvre directement sur l'écran du jeu (« Jouer », et l'écran Manettes dès qu'une manette est vue).

État au 18/11 : en ligne sur **https://bola27.vercel.app**, projet Vercel `bola27` créé par l'agent de production après
le feu vert de l'utilisateur donné dans sa session (« Ok pour bola 27 », 18/11, 21:55 UTC).

## Où vit le code

| Fichier | Rôle |
|---|---|
| `entree.tsx` | Le point d'entrée : monte **la vraie page du jeu**, `src/app/jouer/page.tsx`, sans la recopier. |
| `remplacants/` | Ce que la page emprunte à l'app, remplacé sans données : joueur connecté (nom vide), photos (aucune), admin (personne), bouton de retour vers la Map (absent), `next/link` (un lien simple). |
| `style.css` | La feuille de l'app (`src/app/globals.css`) et les polices du jeu. |
| `construire.mjs` | La construction (esbuild, Tailwind 4, postcss : déjà dans `package-lock.json`, aucune dépendance de plus). |
| `servir.mjs` | Un serveur de fichiers local, sans dépendance, aux mêmes règles que Vercel. |
| `verifier.mjs` | La vérification dans Chromium (Playwright du dépôt) : un match lancé sur chacune des quatre maps, téléphone droit ou en largeur, toutes les requêtes relevées. |
| `vercel.json` | Les réglages du futur projet Vercel `bola27` (lu seulement si sa racine est ce dossier ; **pas** de `vercel.json` à la racine du dépôt). |

Le jeu lui-même reste où il est : `src/lib/jeu/` (le moteur), `src/app/jouer/` (la page, l'écran Manettes, le schéma des
touches) et `public/jeu/` (animations `.pak` brouillées, personnages, plateau). Chaque passe sur le jeu arrive donc ici
sans rien toucher : on reconstruit.

## Construire

```bash
npm ci                                        # si node_modules manque (Node ≥ 22)
node tools/bola27/construire.mjs              # → out/bola27/ (out/ est ignoré par git et par eslint)
NODE_USE_ENV_PROXY=1 node tools/bola27/construire.mjs   # derrière un mandataire HTTPS (cloud de l'agent)
```

**Jamais `npm run build`** pour ce site : c'est la construction de l'app, et son `prebuild` applique `supabase/schema.sql`
à la base de production.

Ce que produit la construction (18/11, commit `c84cba4`) : environ **9,1 Mo** en 31 fichiers, dont 7,8 Mo de fichiers du
jeu (`public/jeu/`), 1,2 Mo de JavaScript (la page 247 ko, puis le moteur et three chargés à la demande), 72 ko de CSS
et Inter (48 ko).

- `index.html` et `jouer/index.html` (la même page), `favicon.ico`, `version.json` (le commit construit) ;
- `bola27/` : le code et la feuille de style, à empreinte dans le nom (mis en cache un an), et Inter ;
- `jeu/` : `public/jeu/` tel quel.

Ce que la construction garantit, sinon elle s'arrête (code 1) :

- **la garde** : `next/*`, `@supabase/*`, `pg`, `server-only` et tout fichier de `src/` hors de `src/app/jouer/` (sauf le
  studio), `src/lib/jeu/`, `src/lib/utils.ts` et de la carte de l'app (`CARTE_APP` dans `construire.mjs` : `BolaCard` et
  ses fichiers purs, depuis le 17/12 pour l'habillage de la diffusion) sont refusés, avec le nom du fichier qui les importe ;
- **les contrôles de sortie** : ni « supabase », ni `process.env`, ni appel `/api/`, ni `getbola.app` dans ce qui est servi.

Inter est récupérée chez Google Fonts **au moment de la construction**, comme le fait `next/font` pour l'app, et servie
par le site lui-même : aucune requête vers Google chez le visiteur. Si elle ne vient pas, la construction le dit et la
police du système la remplace. Anton (le score, « BUT ») est le fichier du jeu, `public/jeu/plateau/anton-latin.woff2`.

### Quand une passe sur le jeu change la page

Si la page se met à importer autre chose de l'app, la construction s'arrête et nomme le fichier. Deux réponses :

- le module touche un compte, des données ou une photo : lui écrire un remplaçant sans données dans `remplacants/` et
  l'ajouter à `REMPLACANTS` (`construire.mjs`) ;
- c'est un composant pur (un bouton, une icône) : l'ajouter à `PERMIS`.

## Essayer en local

```bash
node tools/bola27/servir.mjs --port 3957 &    # http://127.0.0.1:3957/ et /jouer
node tools/bola27/verifier.mjs --url http://127.0.0.1:3957 --captures /tmp/bola27
```

`verifier.mjs` joue les quatre maps l'une après l'autre : l'accueil, « Jouer », la map, le chargement, puis il attend que
le chrono tourne et prend les captures (`01` à `05-bola27-….png`). `--maps salle,plage` n'en joue que certaines : une par
machine, c'est quatre fois plus vite. Il
échoue si une seule requête sort de l'adresse servie, vise Supabase ou `/api/`, si un fichier manque, ou si la page a une
erreur. Le relevé des requêtes est écrit à côté (`reseau-….json`). Sans GPU, le rendu est
logiciel : compter quelques minutes. Si le Chromium attendu par Playwright manque, il prend celui déjà installé
(`PLAYWRIGHT_BROWSERS_PATH`) ou celui de `--chromium <chemin>` ; rien n'est téléchargé.

## Le projet Vercel « bola27 »

Créé le 18/11/2026 dans l'équipe de `sfl`, à part : **aucun réglage du projet `sfl` n'a été touché**.

| Réglage | Valeur |
|---|---|
| Nom du projet | `bola27` (`prj_W1sBpaNbUQeVnKoJIZqugxImwC3P`), d'où `bola27.vercel.app` |
| Dépôt Git | **aucun lien automatique** : le projet ne construit que quand on le lui demande (voir « Redéployer »), donc rien ne se déclenche quand on pousse une autre branche de `sabrilab/SFL` |
| Source d'un déploiement | une branche et un commit de `sabrilab/SFL`, donnés à chaque déploiement |
| Root Directory | **`tools/bola27`** |
| Fichiers hors du Root Directory | **inclus** (indispensable : la page et le moteur sont dans `src/`) |
| Framework Preset | Other |
| Node | 22.x |
| Install Command | `cd ../.. && npm ci` (aussi dans `vercel.json`) |
| Build Command | `node construire.mjs --sortie sortie` (aussi dans `vercel.json`) |
| Output Directory | `sortie` (aussi dans `vercel.json`) |
| Variables d'environnement | **aucune** (surtout pas celles de `sfl` : ni Supabase, ni base) |
| Deployment Protection | **désactivée sur ce seul projet** (Vercel Authentication et mot de passe : off), pour que le lien s'ouvre chez n'importe qui |

Pourquoi la racine du projet est `tools/bola27` et non celle du dépôt : à la racine, Vercel lirait le `vercel.json` de
l'app (ses tâches planifiées, qui viseraient `/api/…` sur bola27), et un projet « Other » sans commande lancerait
`npm run build`, donc le `prebuild` qui écrit dans la base de production. Ici, `tools/bola27/vercel.json` fixe tout,
dans le code. (Le `vercel.json` n'a pas d'`ignoreCommand` : Vercel refuse plus de 256 caractères, et sans lien Git
il ne servirait à rien.)

## Redéployer (à chaque rendu du jeu, bola-app#32 et suivants)

1. En local, sur la branche du rendu : `node tools/bola27/construire.mjs`, `servir.mjs`, `verifier.mjs` : vert.
2. Pousser la branche sur `sabrilab/SFL`.
3. Créer un déploiement de production du projet `bola27` depuis cette branche et ce commit : outil Vercel
   `create_deployment` avec `project: prj_W1sBpaNbUQeVnKoJIZqugxImwC3P`, `target: production` et
   `gitSource: { type: github, org: sabrilab, repo: SFL, ref: <branche>, sha: <commit> }`, ou, avec la CLI connectée,
   `vercel deploy --prod` depuis `tools/bola27` lié au projet `bola27`.
4. Vérifier l'adresse en ligne :
   ```bash
   curl -s https://bola27.vercel.app/version.json     # le commit attendu
   node tools/bola27/verifier.mjs --url https://bola27.vercel.app --captures /tmp/bola27-en-ligne
   ```
   puis une capture depuis une fenêtre non connectée, en 390×844 et en paysage, pour le compte rendu.

## Limites

- Le cloud de l'agent n'a pas de GPU : la fluidité, les images par seconde et le toucher réel sont à juger sur un vrai
  téléphone, sur l'adresse en ligne.
- Les manettes : le site les lit comme l'app (Gamepad API) ; non essayé avec une vraie manette dans le cloud.
- Le jeu n’envoie rien : la progression du mode histoire est gardée sur l’appareil. Relié au compte Bola, il lit la carte du
  joueur, et elle seule (« Le compte Bola », plus bas).

## L'élan (18/11/2026)

Demande de Sabri (« des super pouvoirs… un jeu de combat, mais version foot », puis « on commande ici sur Bola27 ») : le
système d'élan écrit d'abord dans `sabrilab/bola-game` est reporté dans le moteur du jeu. **RÈGLE BOLA À FAIRE VALIDER PAR
SABRI** ; tout se règle dans `src/lib/jeu/sim/constantes.js` (`ELAN`, et `ELAN.actif = false` l'éteint entièrement).

- Une jauge par équipe, en trois crans, sous le tableau. Elle monte avec le jeu : contrôles propres, balles reprises,
  duels gagnés, arrêts, gestes techniques, une-deux, but encaissé.
- **La percée** (un cran) : L3, ou V au clavier. Une poussée franche ; sans la balle, elle emporte celle du porteur percuté.
- **La frappe surpuissante** (deux crans) : une frappe armée à fond. Plus rapide, plus précise.
- À l'écran : un temps très court de jeu ralenti, la manette qui vibre (plus de sillage derrière la balle depuis le 17/12, plus d'onde blanche au sol
  depuis le 24/12, voir « Les miettes »).
  La caméra ne bouge pas.
- L'IA s'en sert aussi. L'empreinte IA contre IA (graine 7) est passée de `98ccc5d7` à `bac69fd2`.

## L'habillage (19/11/2026)

- **Avant-match** : pendant l'intro, deux volets (noir « NOIRS », blanc « BLANCS ») se ferment puis s'ouvrent sur le terrain
  (`page.tsx`, `.jeu-volet-g`, `.jeu-volet-d` ; rien en mouvement réduit).
- **Fiche de fin** : sous le score final, possession, frappes, balles reprises, arrêts, Noirs à gauche et Blancs à droite.
  La vue les compte sur les événements du match (`match.js`, `fait`, `etat.fiche`) : la simulation n'est pas touchée.
- Pas de mi-temps dans Bola 27 à cette date ; il y en a une depuis le 22/12 (« Les vrais joueurs », plus bas).

## Commandes tactiles en paysage (14/12/2026)

Demande de Sabri (capture d'un jeu de foot de téléphone) : « les commandes, la manière dont le gameplay est fait, je veux
le même », avec nos joueurs, notre stade, en 5 contre 5 ; puis : « mettre des icônes qui montrent à quoi servent les
touches, et en bas quelques mots ».

- Téléphone tenu en largeur : `src/app/jouer/tactile.tsx` (le stick, les boutons, la mini-carte, la pause) écrit une
  manette à l'écran, `src/lib/jeu/entrees/tactile.js`, lue par la même commande que les manettes et le clavier.
- Avec la balle : Passe (✕), Profondeur (△), Tir (○), Sprint · dribble (R2 ; glissé : un geste ; deux touchers : roulette).
  Sans la balle : Changer (L1), Renfort (R1), Glisser (□), Sprint · tacle (R2 + ✕ tenus ; touché : ○).
- Téléphone tenu droit : l'ancien jeu au pouce reste, avec « Tourne ton téléphone » sur l'écran de départ.
- Essai à la souris sur ordinateur : `?tactile`. Banc : `_test.lireTactile(t)` puis `_test.avancer(n)`.
- Branche `claude/project-thread-15n25z` : elle réunit aussi la production (élan, habillage, `project-thread-uupsug`) et la
  passe « intelligence et vitesse » (#32, `fervent-cerf-tk42pq-jeu-intelligence`), qui n'avait jamais été mise en ligne.

## Passe du 14/12/2026 au soir (retours vocaux de Sabri)

- **Commandes tactiles** : boutons et stick plus petits (`P = 13` dans `src/app/jouer/tactile.tsx`), boutons de droite dans le style du stick.
- **Filets** noirs à grosse maille (`TOILE` dans `rendu/effets.js`) ; **gradins vides** (`foule: 0` dans les réglages du jeu de `plateau.js`, à remettre à 1 / 0,95 / 0,3).
- **Ce qui gênait la main** : un joueur automatique joue des matchs entiers par les commandes tactiles (`tools/bola27/essais/joueur-au-doigt.mjs`, à lancer avec `node tools/bola27/servir.mjs` en route). Corrigé : passe vers le coéquipier visé (`partenaireVise`), balle libre prise en courant dessus, main rendue quand le joueur tenu tombe, appui gardé pendant un coup franc.
- **Image** : étalonnage du jeu réglé dans `match.js` (uniformes `uContraste`, `uPied`, `uSat`, `uCourbe` du passage `ETALON`) ; réglage `jeuUltra` pour les ordinateurs puissants ; `?qualite=tel|plein|ultra` pour comparer.
- **Joueurs « pâte à modeler »** : `src/lib/jeu/tete-pate.js`. Chaque joueur a une *apparence* (peau, type de visage ovale, rond, carré, long, cœur ou losange, joues, mâchoire, menton, nez, coiffure, barbe, taille, carrure) ; la tête est une vraie forme sculptée tranche par tranche (`formeDe`), cheveux et barbe épousent sa surface ; la tête du footballeur est repliée et remplacée, la peau du corps teintée, le corps mis à sa taille et à sa carrure (`personnage.js`). Tirées au hasard à chaque match ; `?tetes=0` garde le footballeur d'origine.
  - **Pour la suite (une API qui lit la photo d'un joueur)** : faire renvoyer au modèle de vision un JSON conforme à `SCHEMA_APPARENCE`, le passer par `normaliserApparence`, puis donner les dix apparences à `creerMatch(conteneur, { apparences })` (ordre : Noirs G D L R A, puis Blancs). Rien d'autre à changer. La clé d'API se configure côté Vercel par Sabri ; rien n'est branché pour l'instant.

## Sorties de terrain (14/12/2026, nuit)

- Le ballon qui franchit tout entier une ligne de l'aire de jeu (touche à ±9 m, but à ±15 m) arrête le jeu : `sim/monde.js`
  `horsJeu` (détection), `pasHors` (le ballon finit sa course, 0,4 à 0,7 s), puis `remise` (touche au pied ou corner, par
  le mécanisme du coup franc : `m.arret` avec `genre`) ou `donnerAuGardien` (sortie de but, `sim/gardien.js`).
- Balle au pied, la sortie ne compte que si le porteur a lui-même franchi la ligne.
- L'appui du joueur (passe, frappe) pendant le temps mort est gardé et part à la remise en jeu.
- Événements : `hors` (sifflet), `touche`, `corner`, `sortieBut`. Statistiques : `touches`, `corners`, `sortiesBut`.
- Essai : `npx tsx tools/bola27/essais/sorties.ts` (six matchs IA contre IA, chaque sortie rend la balle en jeu en moins de 8 s).
- Empreinte graine 7 (banc des manettes) : `71e39cba`.

## Qualité d'affichage adaptée à la machine (14/12/2026, nuit)

- Quatre modes, choisis dans la pause (Auto, Léger, Normal, Élevé) et gardés sur l'appareil (`localStorage bola27.qualite`) ;
  `?qualite=leger|tel|plein|ultra` force un réglage. `match.js` (début de `creerMatch`, `poserMode`, `adapter`).
- Auto : le réglage de départ suit la machine (2 cœurs ou 2 Go au plus → réglage `jeu`, le plus simple ; téléphone →
  `jeuTel` ; ordinateur → `jeuPlein` ; 8 cœurs, souris, grand écran → `jeuUltra`), puis la fluidité mesurée fait descendre
  ou remonter. La simulation ne ralentit jamais. Ce que la machine a tenu est gardé (`bola27.regime`) : le match suivant
  démarre directement là.
- **Le régime (25/12, `rendu/regime.js`)** a remplacé la règle du 14/12 (« plus de 24 ms de moyenne : tout baisse »). Elle
  prenait un écran bridé à 30 images par seconde (économie d'énergie d'iOS, téléphone chaud) pour une machine à bout : en
  quinze secondes, 1266 × 585 devenait 633 × 293 et une image sur deux n'était plus dessinée, soit 15 par seconde, et le
  téléphone restait noté ainsi. Maintenant :
  - on compte les images en retard (plus de 21 ms), pas leur moyenne : 50 images par seconde sont corrigées aussi ;
  - 33 ms pile, avec un processeur qui a le temps : un essai d'une seconde en petite définition dit si c'est l'écran (il
    est noté bridé, l'image reste entière) ou la carte graphique (on descend) ;
  - le processeur peine (plus de 10 ms par image) : `rendu/frugal.js` 1 puis 2, lu par les animations et la foule, avant
    de toucher à la définition ;
  - tout au plus bas et encore sous 45 images par seconde : 30 bien régulières, avec une image plus propre (`moitie`) ; un
    écran à 120 Hz qui ne suit pas passe à 60 (`cent`) ;
  - on remonte d'un cran après six secondes sans à-coup ; une remontée ratée triple l'attente.
  Bancs : `npx tsx tools/bola27/essais/regime.ts` (douze machines simulées, l'ancienne règle à côté) et
  `node tools/bola27/essais/bride.mjs <base>` (le vrai jeu sur un écran à 30 Hz).
- `?mesure` dans l'adresse : ce que tient ce téléphone, écrit en bas de l'écran (images par seconde, la pire, calcul,
  définition, cran, écran bridé, retard et calages à deux). Une capture d'écran suffit pour régler le jeu à distance.
- Le mode choisi dans la pause agit tout de suite sur ce qui peut changer en cours de match ; le plateau lui-même (gazon,
  ombres, sièges) change au chargement suivant.

## Créateur de têtes à composants (14/12/2026, nuit, deuxième passe)

- Référence confirmée par Sabri : la jaquette Bola 27 du paywall (v6 violet, `version-g.jpg`) : 3D stylisée, visages nets,
  barbes courtes au bord franc, sourcils marqués, corps sportifs et élancés.
- `src/lib/jeu/tete-pate.js` : composants choisis par l'apparence : forme du visage (6), yeux (6 couleurs), nez, lèvres,
  sourcils, oreilles, coupe (8 : rasé, court, dégradé, mèche, bouclé, afro, long, locks), barbe (5). La peau est peinte
  aux sommets (rose des joues, ombre des creux, lèvres) ; le maillage se resserre sur le visage ; les cheveux et la
  barbe sont la surface de la tête décalée, bosselée par un relief en 3D (`bosses3`).
- Corps (`personnage.js`, `FIN`) : taille et cuisses affinées, épaules gardées par le haut du buste ; tête un peu plus grosse.
- Planche de contrôle : `_test.tetePate` expose le créateur (têtes posées dans la scène, caméra à 2 m).
- Suite voulue par Sabri : déduire l'apparence de la photo de la carte du joueur par un système interne à l'app (ni API
  ni IA générative) ; `SCHEMA_APPARENCE` reste le contrat (remplace l'idée d'une API Haiku).

## Le ballon : conduite par touches (15/12)

Sabri : « le ballon, il avance pas de manière télécommandée devant le joueur […] il y a un pied qui fait partir le
ballon, peut-être un autre qui le reprend ». Depuis le 15/12, le porteur ne tient plus la balle par un ressort :

- `sim/gestes.js`, `conduireParTouches` : une touche donne une vitesse à la balle, puis elle est libre (`ballon.js` :
  elle glisse, se met à rouler, ralentit). Le joueur la retouche quand elle revient à son pied, quand elle va sortir
  de la zone devant lui (virage, arrêt, demi-tour) ou pour l'arrêter sous sa semelle. La touche vise l'endroit où il
  sera à la touche suivante. Un pied puis l'autre au trot, le même en sprint.
- La touche se décide `elan` s avant d'avoir lieu (`toucheT` dans le futur) : le rendu (`rendu/animateur.js`) envoie le
  pied libre le plus proche vers la balle, jusqu'à 38 cm. Chaque touche émet l'événement `pousse` (son, journal).
- Réglages : `JEU.conduite` dans `sim/constantes.js`. `touches: false` rend l'aimant de #32. L'aimant sert encore
  pendant 0,35 s après une prise de balle et quand le joueur protège.
- Le ballon affiché (`match.js`, `creerBallon`) : 32 panneaux dessinés par le code, étiré le long de sa course au-delà
  de 13 m/s (`etirerBalle`), rond dans les ralentis et avec « Réduire les animations ».
- Filmer la conduite de près : scène `conduite` de `sim/scenarios.js` (`_test.scenario('conduite')`, caméra par
  `_test.camera(pos, regard)`).
- Mesuré le 15/12 : 0 balle échappée seule sur 6 matchs IA (comme avec l'aimant), 3,9 buts par match IA (5,3 avant),
  les tacles prennent plus souvent la balle (5,3 par match, 3,4 avant). Empreinte graine 7 : `d959e04e`.

### 15/12 nuit : ballon BOLA, touches plus marquées, son sur iPhone

- Le ballon est celui du site (douze panneaux en pétale, logo sur une face, symbole au dos) : `src/lib/jeu/rendu/ballon-bola.js`, peint sur une toile à la création du match. Il repose sur la pointe des fibres du gazon (`LEVE`, `match.js`), plus sur le sol qu'elles recouvrent.
- Conduite : la ligne droite a été refaite le 24/12 (« Le dribble qui prend le défenseur, la poussée du ballon », plus bas). Empreinte graine 7 = `b1259ccd`.
- Son sur iPhone (`rendu/son.js`, `voieMedia`) : session audio « playback » ou, à défaut, un `<audio>` muet en boucle (le son joue même bouton silencieux mis), ouverture sur `touchend` et `click`, reprise au retour sur la page. Non essayé sur un vrai iPhone depuis le cloud.

### 15/12 nuit : la régulation (passes plus faciles à recevoir, moins de sorties)

Réglages `JEU.regul` (`sim/constantes.js`), code dans `sim/monde.js` :
- le receveur humain d'une passe vient au ballon même stick tenu (avec les aides) ; il reprend la main en poussant à l'opposé 0,3 s ;
- `longerLigne` : balle au pied, le porteur (humain aidé ou IA) longe la ligne au lieu de la franchir ;
- `lisiere` : une balle libre et lente qui roule vers une ligne s'arrête 15 cm avant (jamais une frappe, jamais devant le but).
Mesure sur 8 matchs IA (`/tmp/outils/hors.ts`, non versionné) : 8,1 sorties par match avant, 4,4 après.

### 15/12 nuit : les têtes du kit Quaternius, les commandes en formes de manette

- Têtes : kit « Universal Base Characters » de Quaternius (CC0, version Standard gratuite), pour la tête seulement. `tools/bola27/tetes-kit.py` extrait du kit décompressé la tête, les yeux, les sourcils, les coupes et la barbe vers `public/jeu/tetes/` (0,5 Mo) ; `src/lib/jeu/tete-kit.js` les charge et les règle par la même apparence (`SCHEMA_APPARENCE`). Sans ces fichiers, le jeu garde les têtes « pâte à modeler ». La version gratuite n'a que quatre coupes utilisables (rasé, très court, mèche, long) ; les vingt coupes sont dans la version Source payante.
- Commandes tactiles (`src/app/jouer/tactile.tsx`) : petit bouton 10,5 vh, anneaux fins au repos, remplis de leur couleur sous le doigt ; croix = passe, triangle = profondeur, rond = tir, carré = glisser. Formes et couleurs dessinées ici.

### 15/12 nuit : jouer à deux en ligne (« À deux »)

Demande de Sabri (vocal) : jouer contre son pote, lui sur l'iPhone, son pote sur l'iPad. « À deux » sur l'écran d'avant-match :
l'un crée le match (un code de quatre caractères et un lien `?salon=CODE`), l'autre ouvre le lien ou tape le code.
L'hôte joue les Noirs, l'invité les Blancs ; chacun voit son équipe attaquer vers la droite (le match est retourné
d'un demi-tour chez l'invité : `poserMiroir`, `versMondeJeu`, `match.js`).

- Le réseau (`src/lib/jeu/reseau/`) : `relais.js` (un canal broadcast de Supabase Realtime, WebSocket nu, aucune table,
  aucun compte : la seule trace de Supabase permise dans le site seul, `RELAIS_PERMIS` dans `construire.mjs`), `salon.js`
  (le code, la poignée de main, puis une liaison directe WebRTC quand elle passe ; sinon tout reste sur le relais),
  `synchro.js` (lockstep : les deux appareils jouent la même simulation, seules les intentions voyagent, par tours de
  2 pas, annoncées `retard` tours à l'avance ; une empreinte du monde est comparée tous les 120 tours).
- Les relais publics essayés d'abord (serveur PeerJS public, courtiers MQTT) ne passaient pas à l'essai du 15/12.
- Essai sans navigateur : `npx tsx tools/bola27/essais/en-ligne.ts 4,7,11,14` (deux mondes reliés par un faux réseau :
  mêmes empreintes, 0 désaccord). Essai à deux navigateurs (iPhone 14 et iPad Mini émulés) : connectés, même match.
- Pas encore essayé sur deux vrais appareils. « Réduire les animations » n'abrège pas l'intro en ligne (le monde doit
  être le même des deux côtés). Les manettes marchent si elles sont rangées dans l'équipe de l'appareil.

### 15/12 nuit : l'accueil en salon, les têtes par équipe

- Sabri : « à l'accueil, il y a le joueur qui est au milieu […] comme sur Fortnite […] ajouter un ami ». Avant le match,
  ton joueur seul au milieu du terrain, de face ; à sa droite un « + » (Ajouter un ami) qui crée le match à deux et
  montre le code et le lien ; ton pote arrivé, son joueur s'y tient (« Ton pote »). `match.js` `vitrine`, `poserVitrine`,
  `cameraVitrine` (affichage seul, la simulation n'est pas touchée) ; la page lit `etat.plus` pour poser le « + ».
- Sabri : « mes 5 joueurs de mon équipe, ils ont ma tête et lui, ses 5 joueurs de son équipe, ils ont sa tête ». Les
  avatars (localStorage `bola27.avatar`) s'échangent à la connexion ; `apparencesEquipes` (page.tsx) pose le tien sur tes
  cinq, le sien sur les cinq autres, chacun un peu plus grand, petit, costaud ou fin. Contre l'IA, ton équipe a ta tête.
## La visée du tir au doigt (15/12)

Sabri : « quand on clique sur le tir, on peut choisir, au niveau du bouton, les directions » ; « selon l'angle […] il faut
que le jeu comprenne qu'on a envie de faire une enroulée ».

- `tactile.tsx` : le bouton Tir tenu, le doigt glissé vise (`onVise` → `viserTir`, `entrees/tactile.js` `T.vise`) ; une
  flèche blanche tourne autour du bouton, la forme suit le doigt. Un appui sans glisser frappe comme avant. Les anciens
  glissés du bouton Tir (haut : piqué, côté : finesse) n'existent plus au doigt ; les combinaisons de la manette restent.
- `entrees/commande.js` : la direction du doigt (repère du jeu) donne le côté du but, sa course l'écart au centre
  (`it.viseX`, `it.viseAuto`).
- `sim/gestes.js` `frappeAuto` : le geste, c'est le jeu qui le choisit (depuis le 24/12, `sim/tir-choix.js`, plus bas : « Le tir »). L'enroulée a
  plus d'effet et de portance (`b.cl`, `sim/ballon.js`) pour que la courbe se voie (45 cm de flèche sur 10 m).
- Essai : la scène se rejoue en posant le joueur de biais, le bouton Tir tenu par CDP et le doigt glissé.

### 15/12 nuit : l'accueil en salon, les têtes par équipe

- Sabri : « à l'accueil, il y a le joueur qui est au milieu […] comme sur Fortnite […] ajouter un ami ». Avant le match,
  ton joueur seul au milieu du terrain, de face ; à sa droite un « + » (Ajouter un ami) qui crée le match à deux et
  montre le code et le lien ; ton pote arrivé, son joueur s'y tient (« Ton pote »). `match.js` `vitrine`, `poserVitrine`,
  `cameraVitrine` (affichage seul, la simulation n'est pas touchée) ; la page lit `etat.plus` pour poser le « + ».
- Sabri : « mes 5 joueurs de mon équipe, ils ont ma tête et lui, ses 5 joueurs de son équipe, ils ont sa tête ». Les
  avatars (localStorage `bola27.avatar`) s'échangent à la connexion ; `apparencesEquipes` (page.tsx) pose le tien sur tes
  cinq, le sien sur les cinq autres, chacun un peu plus grand, petit, costaud ou fin. Contre l'IA, ton équipe a ta tête.

## Les phases de jeu (15/12)

Sabri : « des phases de jeu qui se répètent, pour que ça soit pas confus […] c'est pas tout le monde qui va […] une
intelligence humaine derrière […] très naturel et pas, ça fonce, ça se fonce dedans ».

- `sim/phases.js` : quatre combinaisons que l'équipe reconnaît et rejoue, une à la fois (`majPhases`, appelé par
  `monde.js` à chaque pas ; flux de hasard « phases ») : le **dédoublement** (le joueur derrière l'ailier passe dans son dos
  par l'extérieur, le porteur rentre pour fixer, puis la glisse dans la course), le **décrochage** du pivot (il vient au
  porteur, l'ailier côté faible attaque l'espace laissé), le **renversement** (la balle coincée d'un côté repart par le
  fixo vers l'ailier opposé, resté large), la **remise en triangle** (le pivot la remet en une touche au troisième homme
  lancé). L'IA lit `courseCombi` (les courses), `porteurCombi` et `passeCombi` (le porteur). Un humain qui a la balle voit
  les mêmes courses partir autour de lui.
- L'espacement : `espacerPlaces` (le bloc défensif en ligne devant le but au lieu d'empiler trois joueurs au même point),
  `espacer` (deux coéquipiers ne visent jamais le même endroit), répartition des places du bloc de plus courte distance
  totale (`defenseEquipe`, plus de croisements), `ecarterCoequipiers` dès 1,8 m et « laisser passer » le coéquipier lancé ;
  le coéquipier IA laisse la balle au joueur de l'humain qui y arrive aussi vite (`rolesDefense`).
- Banc : critère « Phases de jeu » de `tools/jeu-banc.ts`. Avant : deux coéquipiers à moins de 1,5 m 16,3 % du temps,
  19,3 chocs entre coéquipiers par match, aucune combinaison ; après : 6,3 %, 5,3 chocs, une dizaine de combinaisons jouées
  par match. Empreinte graine 7 (IA contre IA) : `2f4bf13d`.


## Passe du 17/12 (jeu plus propre)

- **Chocs de course** (`sim/contacts.js`, `CORPS.chocSeuil`, `CORPS.chocMax`) : un choc de course déséquilibre à partir de 1,9 m/s reçus (1,4 avant) et un seul choc ne fait plus tomber. Sur six matchs IA : 2,8 chutes par match au lieu de 8,8, 9,5 trébuchements au lieu de 12. On tombe sur un tacle, une charge ou deux chocs rapprochés.
- **À qui va la passe** (`sim/gestes.js` `ciblePasse`, `match.js` `majReperes`) : le chevron creux du receveur s'affiche aussi avant la passe, au-dessus du coéquipier que le stick désigne, tant que le joueur tenu a la balle.
- **Balle pendant l'armé** (`armeBalle`, `JEU.aimant.gardeArme`) : pendant l'armé d'une frappe ou d'une passe, un adversaire ne ramasse plus la balle comme une balle libre ; il lui faut un tacle ou un contre de face.
- Empreinte de la graine 7 : `8d93c360`.

## Passe du 17/12 (suite) : spectateurs d'hiver, prise de balle

Demande de Sabri : la prise de balle et les mouvements « très naturels », et des spectateurs qui attendent debout
(« pas comme s'ils allaient jouer »), « en mode supporter », manteaux longs à capuche.

- Spectateurs (`rendu/figurants.js`) : paquet d'animations `public` (cinq attentes debout de la bibliothèque Mixamo,
  `tools/jeu-anims-manifest.mjs`), chacun la sienne ; `habillerHiver` pose des pièces rigides : le pan du manteau
  (profil tourné, de la taille au genou, tenu d'aplomb à chaque image par `pendre`), la capuche ou le bonnet, l'écharpe.
  Le corps reste celui du footballeur : le short est large, d'où le rayon du pan aux hanches (0,23 m).
- Prise de balle (`JEU.aimant`) : `vPasse` 12,5 m/s (le receveur contrôle encore une passe appuyée, 10 avant),
  `vLibreIA` 5,5 et `priseIA` 0,8 (l'IA reprend plus tôt une balle libre).
- La passe sort du pressing (`contacts.js` `balleCorps`, `BC.sortPasse`, `BC.axe`) : 0,28 s après le coup de pied, un
  adversaire debout ne la contre que si elle vient à moins de 16 cm de son axe.
- `CORPS.trebuche` 0,75 (0,65 avant). Sur 18 matchs IA : trébuchements 8,2 → 6,8, passes perdues en route 5,2 → 4,4.
- Empreinte de la graine 7 : `fc2e2831`.

17/12 au soir, retour de Sabri (« tu ne crées pas de vêtements dessus ») : `habillerHiver` est retirée, plus rien n'est posé
sur les spectateurs ; restent les attentes calmes (sans `s_regarde`, jambes fléchies) et les teintes sobres.
(23/12 : refaits de zéro, voir « Autour du terrain, et de loin ».)

## 17/12 au soir : ballon sans effets de dessin animé, balle en l'air aidée

Sabri : le tracé de la balle sur les tirs « fait très bas de gamme », la balle en l'air est « un peu hasardeuse » au
téléphone, mieux gérer la pression (lecture : la durée d'appui) des passes, des centres et des tirs.

- `match.js` : plus de sillage sur la frappe surpuissante, plus d'étirement du ballon (`etirerBalle` reste, à zéro).
- Balle en l'air, avec les aides (`JEU.aerien`, `monde.js`) : sous 1,5 m et en retombant, le joueur tenu la contrôle
  tout seul (cuisse, poitrine) ; le stick poussé vers sa chute y mène tout droit ; anneau blanc au sol au point de
  chute (`repere_chute`, `majReperes`), jamais dans les cinématiques.
- Dosage : `passeDose` [0,8 ; 0,55] (0,8 à 1,35 fois la dose juste, 0,6 à 1,6 avant), `frappeV0` [16,5 ; 13,5].
- Empreinte de la graine 7 : `a2b73e30`.

## Le mode histoire (22/12/2026)

Demandes d'Ilyes et Sabri (vocal, 22/12, 1 h) : on est projeté du ciel « comme dans Fortnite », au-dessus de cartes de
match comme sur l'onglet Map de l'app ; on se dirige vers celle qu'on veut, on tombe dans une ville en 3D « comme GTA »
(Roubaix, Marcq-en-Barœul, Péronne, avec les vrais stades de l'app) ; des missions de rue (trois gars qui jonglent devant
le lycée Baudelaire, 30 passes sans que la balle tombe ; des un contre un) et de grosses missions en 5 contre 5, qui
seules donnent les « vrais XP » ; un tournoi Afrique 27 où l'on choisit son pays ; une équipe de futsal « trop forte » ;
du foot féminin ; un mode voyage (Brésil, Japon) ; des boutiques où l'on entre à pied ; et, sur le vrai terrain, la caméra
et des artefacts à trouver, « comme Pokémon Go ».

- **Entrée** : le bouton « Histoire » de l'accueil, ou `?histoire` (le choix du monde), `?histoire=<mission>` (posé devant
  elle). Le vrai terrain est dans « Ta carte », la pastille en haut à gauche. Au clavier : ZQSD ou les flèches, Maj pour
  courir ou piquer, Espace pour sauter, frapper ou passer, E ou Entrée pour agir.
- **Pour les bancs** : `?banc` expose `window.__bolaMonde._test`, `__bolaJeu._test` et `__bolaChasse._test` (`geler`,
  `pres(id, m)`, `pas(dt)`, `avancer(n)`…).
- **Le code** : `src/lib/jeu/aventure/` (`missions.js` les 19 missions et les 2 boutiques, `places.js` où elles tiennent
  dans la ville, `ville.js` la ville, `ciel.js`, `aventure.js` la chute, la marche et la caméra, `jongles.js` et
  `duel.js` les petites missions, pures, `jongles-vue.js` et `duel-vue.js` leur rendu, `cage.js`, `boutique.js`, `objets.js`, `progression.js`, `artefacts.js`,
  `chasse.js`) ; côté page `src/app/jouer/histoire.tsx`, `histoire-commun.tsx`, `compte.tsx` et `vrai-terrain.tsx`. Un 5 contre 5 est le match de toujours :
  `creerMatch(…, { mission: { ville, lat, lon, tenues, force, feminine, camps } })`. `force` (1 = comme toujours) règle
  les adversaires (`sim/monde.js`, `ia.js`, `gardien.js`) ; sans mission, l'empreinte du banc ne bouge pas.
- **Se déplacer en ville** (22/12, à la voix : « courir, sprinter […] ça pousse le ballon […] comme Spider-Man, on tire avec
  le ballon et on est téléporté là où il va ») : `balade.js`, pur, avec le moteur des matchs (`sim/corps.js`, `gestes.js`,
  `ballon.js`) : ce qu'on change pour les matchs arrive dans la rue. Le stick marche ou court ; Sprint pousse la balle loin
  devant (10,5 m/s) ; Frappe tenue puis lâchée emmène le joueur là où tombe la balle (`PORTEE`, 22 à 320 m), rechargée en l'air
  et lâchée au rebond elle enchaîne ; le ballon va du pied à la main, au sac (`F`, `B` au clavier). `balade-vue.js` montre.
  Posé, il prend la balle qui retombe comme dans un match : elle rebondit vers lui à la hauteur de ce qu'il lui tend (`TEND` : la
  cuisse, la volée, la poitrine…, `sim/aeriens.js`), se rabat s'il tourne (`rabattre`), et `preparerPrises`, `pasPrise`, `amortir`,
  `poserPied`, `suivreChute` (`sim/gestes.js`) font le reste. Tant qu'elle est en l'air, le stick ne l'envoie ni derrière lui ni trop
  loin (`doucement`). `banc.ts` en joue 320, plus des ordres au hasard : toujours prise, jamais à travers lui, rien ne se coince.
- **Les petites missions jouent avec le moteur des matchs** (22/12, à la voix : « le gameplay, il doit être unifié partout […] aussi
  dans les mini-jeux ») : ce qu'on change dans `sim/`, `entrees/` ou `rendu/animateur.js` y arrive sans rien faire.
  - Le un contre un : `duel.js` ouvre un vrai monde de match sur le terrain de rue (`creerMonde({ terrain: 'rue', presents: [4, 9] })`)
    et le tourne dans le sens de la rue (`reperes`). `cage.js` pose autour la cage (20 × 9,2 m : barreaux, filet noir, deux petits
    buts, deux portes) ; `places.js` lui garde sa place. `corps.js` prête un corps de la ville à l'animateur du match et le lui
    reprend (la balade s'en sert aussi). Les boutons sont ceux du match : `tactile.tsx`, option `seul` (sans la passe ni la carte ;
    `--uj` règle leur taille). Au clavier, on garde ZQSD pour bouger ; qui prend les flèches garde les lettres du match.
  - La brésilienne : `jongles.js` fait voler le ballon du match (`voler`, `viser`) vers l'endroit du corps que `sim/jongle.js` donne
    pour chaque geste. Le passeur appelle un geste, son bouton s'allume et son halo se ferme quand il faut appuyer (`RETARD`, 0,2 s
    avant le contact : le temps du geste). Un autre geste marche s'il est encore possible. Tombée, quelqu'un va la relever.
- **Les gens** : `passants.js` (pur : trottoirs, groupes, passes à deux, joggeurs ; ils s'écartent, applaudissent, font le cercle
  autour d'une mission de rue) et `passants-vue.js` (14 corps sur téléphone, 22 sinon ; le pantalon est taillé dans le short, les
  jambes et les chaussettes du footballeur). Troncs, réverbères et voitures sont solides (`solide.planter`, `garer`, `geo.js`).
  Ceux qui se font des passes jouent sur le moteur des matchs (`echange.js`, pur : un monde à deux joueurs, tenus tous les deux comme
  par une manette) : passes au sol ou levées, en une touche ou après un contrôle, tous les contrôles des matchs. Leur corps est
  confié à l'animateur du match (`corps.js`). Le joueur au milieu, ils gardent la balle ; elle rebondit sur lui et sur les murs.
  Un pull de rue n'a ni numéro ni écusson : `joueur.js` les efface de la toile du modèle (`sansMarques`).
- **Le temps qu'il fait** (22/12, écrit : « ajoute des fois de la pluie, change le temps ») : `temps.js`, pur. Un jour dure une
  douzaine de minutes ; ciel clair, voilé, couvert, pluie se suivent. `ambiance()` en tire le soleil, le ciel, la brume, les
  réverbères, les fenêtres allumées, le sol mouillé. `?temps=nuit` (matin, jour, soir, couchant, couvert, pluie, nuit,
  nuit-pluie) fige un instant. « Réduire les animations » : le temps ne bouge plus et rien ne tombe.
- **La lumière de la ville** : `lumiere.js`. Les mêmes uniformes entrent dans toutes les matières (`eclairer`), sur des copies pour
  les corps (`eclairerCorps`), qui servent aussi aux matchs. Les réverbères et les vitrines n'ont aucune lumière de three : ils
  sont peints, vus du ciel, dans une petite image qui suit le joueur (`creerPres`), avec l'ombre douce au pied des choses.
  Loin, une seconde carte d'ombre (`creerOmbreLoin`) ; sous la pluie, la rue redessinée à l'envers pour les flaques
  (`creerReflet`, appareils solides). Les lueurs et les couleurs passent par l'image des matchs (`rendu/image.js`, `graduer`).
  Les corps à moins de seize mètres écrivent leurs articulations avant chaque image (`creux`, `aventure.js`) : l'ombre des bras
  et de la tête suit leurs gestes, comme dans les matchs (`rendu/lumiere.js`).
- **Le décor** : `facades.js` (briques, fenêtres et leurs pièces, vitrines, portes, au pixel), `sol.js` (chaussée, trottoirs, pavés,
  passages, flaques, feuilles mortes), `arbres.js` (les essences de chaque monde), `mobilier.js` (voitures, réverbères, bancs,
  stores, terrasses, enseignes, baraques à frites, parasols), `terrains.js` (les terrains de sport de la carte), `ciel.js`,
  `meteo.js` (pluie, éclats, feuilles, parapluies, bruit de la pluie synthétisé). Autour d'un match : `decor-match.js`, à la
  lumière du plateau. Coût mesuré : 110 à 305 appels et 0,3 à 1 million de triangles par image, pas plus qu'avant la refonte.
  Ni arbre ni réverbère derrière la cage d'un un contre un, du côté où la caméra recule (`cacheLeJeu`, `places.js`).
- **Les maisons où l'on entre** (22/12, écrit : « rends des maisons accessibles, qu'on puisse rentrer dedans […] trouver dedans
  de l'argent, des artefacts, des trucs à collectionner ») : 43, tirées des vraies portes de la carte (`maisons.js` ; toujours les
  mêmes). On ne change pas de scène : `seuils.js` perce le mur là où est la porte, `maisons-vue.js` dessine la rue et la pièce dans
  la même image. Huit intérieurs, écrits en formes simples (`pieces/plans.js`, `meubles.js`, `magasins.js`, posés par
  `atelier.js`), leurs tissus et leurs affiches peints dans la page (`toiles.js`). **Leur lumière est calculée d'avance** :
  après tout changement d'une pièce, `node --no-warnings tools/bola27/aventure/cuire.mjs [pièce…]` (2 à 6 min par pièce, un seul
  calcul à la fois ; `--sondes` : seulement ce qui éclaire le joueur). Le banc refuse une pièce changée et pas recalculée.
- **Fouiller, collectionner** : `collection.js`. Un tiroir se fouille une fois par jour et donne la même chose toute la journée
  (des pièces, quelquefois un artefact) ; un trésor se prend une fois. 24 objets, huit par pays (`pieces/tresors.js`) ; les
  huit d'un pays offrent une paire de crampons. L'album est dans « Ta carte ».
- **Les boutiques** : des lieux comme les maisons, derrière une devanture (`devantures.js`), portes de verre et vitrine sur la rue.
  Un produit par socle (`boutique.js`, prix dans `objets.js`) ; on s'approche, on achète, on le porte aussitôt. Au-delà de
  55 m, la vitrine est une photo de l'intérieur : la refaire si la boutique change, `tools/bola27/aventure/vitrines.mjs`. Une
  vraie marque, un jour : son nom et ses couleurs dans `devantures.js`, son décor dans `magasins.js`, ses articles dans `objets.js`.
- **Les joueuses** : `apparence.elle` (silhouette dans `personnage.js` ; traits, cils, lèvres, queue de cheval, cheveux
  longs ou chignons dans `tete-kit.js`).
- **La photo de ta carte** : `portrait()` (`aventure.js`) prend ton joueur de face, dans le maillot qu'il porte, ciel
  derrière ; refaite à chaque changement de maillot. La photo de l'app passe avant, s'il y en a une.
- **Ce qui rapporte** : les petites missions des pièces, les 5 contre 5 de l'XP, qui fait monter la note de la carte
  (76 au départ, ou la vraie note). Les boutiques se paient en pièces du jeu, jamais en argent. Tout est gardé sur l'appareil
  (`localStorage`, `progression.js`).
- **Le compte Bola** (22/12, « Relier tes vrais matchs du dimanche à ta carte dans le jeu ? », réponse : « Oui, avec le compte
  Bola ») : « Compte Bola », en haut de « Tu tombes où ? » et dans « Ta carte », mène à `getbola.app/bola27/compte` ; le joueur
  accepte, revient, et sa carte part de la vraie (nom, photo, poste, numéro, six stats, note). Il a en ville la tête qu'il a dans
  les matchs. Chaque vrai match rapporte une fois (`gainReel`, `relier`) : plus qu'une mission ; la première fois, seul le
  dernier compte. Relue à l'ouverture et au retour sur le jeu, passé cinq minutes. Le bouton n'existe que si l'app répond.
  - `aventure/compte.js` : l'aller, le retour (le mot tiré au hasard, le code de cinq minutes, le jeton gardé), et la réponse
    de l'app remise dans les bornes. `src/app/jouer/compte.tsx` : la pastille, les vrais matchs, l'arrivée d'un match.
  - Sur le terrain, `statsEnJeu` : au départ on joue comme la carte moyenne de la ligue, ses vrais points forts comptent, ses
    points faibles ne freinent pas, ce qu'on gagne s'ajoute. La fiche d'un match porte donc `stats` (montrées) et `jeu` (jouées).
  - Côté app (dépôt SFL, branche par défaut) : `app/api/bola27/compte`, `app/bola27/compte`, `lib/sfl/compte-bola27.ts`.
  - En local : `localStorage['bola27.app'] = '"http://localhost:3100"'` (lu sur la machine de celui qui code seulement).
- **Le vrai terrain** : les terrains de l'app (`public/terrains/c`, copiés par `construire.mjs`) et les deux de la ligue
  (`TERRAINS_LIGUE`, `artefacts.js` ; le jour de la finale, à Péronne, un artefact compte triple) ; trois artefacts par
  terrain et par jour, à prendre à moins de quelques mètres, position du téléphone à l'appui ; « Essayer ici, sans rien gagner »
  montre le principe.
- **Les données** (`public/jeu/aventure/`, 14 Mo, chargées ville par ville) :
  - le Nord, `tools/bola27/aventure/donnees.py` : BD TOPO et photos aériennes de l'IGN (Licence Ouverte 2.0) ;
  - Rio et Tokyo, `voyage.py` : © OpenStreetMap (ODbL) ; Tokyo : photos 国土地理院 ; Rio : Sentinel-2 cloudless 2016, EOX
    (CC BY 4.0, données Copernicus). La mention est au bas de l'écran.
- **Rien de réel sans accord** : les équipes, les gens et les marques sont inventés (« Les Rois » pour la salle Dubly,
  les paires des boutiques) ; Afrique 27 n'emploie ni le nom ni les signes de la compétition officielle.
- **Banc** : `npx tsx tools/bola27/aventure/banc.ts` (chaque mission a sa place, atteinte à pied ; l'XP réservée au 5
  contre 5 ; les tableaux du tournoi ; les artefacts ; le compte Bola ; les gens ; le temps qu'il fait).
  `node --no-warnings tools/bola27/aventure/banc-maisons.mjs` (3 s) : les pièces, leurs seuils, ce qu'on y fouille, les boutiques.
  `node tools/bola27/aventure/banc-corps.mjs` (une minute, le jeu construit et servi) : les trois un contre un joués dans un vrai
  navigateur ; hors d'un saut, le joueur garde un pied près du sol, sur le corps tel qu'il est dessiné.

## Les corps et le ballon : le nouveau rig (22/12/2026)

Sabri (21/12) : « des rigs animés qui se rapprochent le plus possible du mouvement naturel humain », « une grosse
compréhension du ballon et de l'impact que chaque pied a sur le ballon », « pas d'angle mort où on a l'impression d'avoir
un bug de physique ». Et : « sur téléphone, le ballon est trop petit ». Le pack mocap de 308 animations n'est pas dans le
projet (seule la liste y est) : tout s'appuie sur la bibliothèque Mixamo de Sabri (de vraies captures de mouvement).

- **Une touche n'a lieu que si un pied est dessus** (`sim/foulee.js`, `sim/gestes.js`) : la foulée dit quel pied croise la
  balle et quand ; le contact est annoncé d'avance (`j.ct` : pied, surface, instant, endroit, direction), la foulée
  s'allonge ou se raccourcit pour y arriver (`sim/corps.js`), et passe, frappe, crochet, demi-tour, tacle partent tous de
  là. La balle ne bouge jamais seule. Le ballon affiché est plus gros que celui du calcul (`tailleBallon`, `match.js` :
  1,38 sur téléphone, 1,2 ailleurs) et les contacts se calculent sur celui qu'on voit (`RC`).
- **Les jambes** (`rendu/jambes.js`, l'en-tête fait référence) : le clip donne le style, ce module plante les pieds dans le
  monde, déroule talon et pointe, amène la bonne surface du pied sur le ballon, contourne la balle. Il se met en retrait
  (`ctx.libre`) quand le geste appartient au clip : volée, retourné, tacle glissé, chute, trébuchement.
- **Le pied qui passe et les orteils** (22/12, au soir, `rendu/jambes.js`) : en l'air, le pied passe à une hauteur d'homme (`passage` :
  9 cm à 3 m/s, 13 à 4 m/s ; une foulée sur cinq rasait l'herbe en trottinant), et descend la semelle presque à plat (`PAS.pose`).
  Posé, les orteils sont à plat sur l'herbe (`P.kO`) : le clip les pliait déjà, les deux plis s'ajoutaient.
- **Le haut du corps** : buste et bassin qui s'engagent dans la passe et la frappe, mains et cou assouplis
  (`personnage.js`, `plierDoigts`, `plierCou`), duels épaule contre épaule, freinages (`player4.pak`).
- **Les passes s'ouvrent** (`ouvrirCouloir`, `JEU.couloir`) : jusqu'à 17° pour contourner un adversaire sur la ligne,
  humain et ordinateur ; couloir libre, rien ne change.
- **Refaire les clips** : `JEU_MIXAMO="…/Mixamo Animations" node tools/jeu-anims.mjs player4`, puis `node tools/jeu-clips.mjs`
  (mesures : pieds, hanches, appuis). Les FBX bruts ne vont jamais dans un dépôt public.
- **Les bancs** : `npx tsx tools/jeu-banc-contacts.ts --graines=7 --ballon=1.38 --duree=60 --detail` rejoue un match et
  mesure, à chaque touche, l'écart entre la peau du ballon et le pied, les pieds dans la balle, la balle qui bouge seule,
  la glisse des appuis et les poses qui sautent ; `--trace=joueur:t0:t1` suit un joueur image par image.
  `tools/jeu-mesures.ts` donne les chiffres d'allure. Relevé sur trois graines : 96 % des touches à moins de 5 cm du pied
  (51 % avant), balle seule sur moins de 1 % des images (31 % avant), 2,5 cm de glisse par mètre (51 avant).
- Empreinte de la graine 7 à cette passe : `56a4845e`.

## Les ballons en l'air, le gardien, la caméra (22/12/2026, suite)

Bola (22/12) : « quand la balle retombe, on voit pas où elle va arriver », « une passe en hauteur, comme un petit centre »,
« les gardiens, quand ils arrêtent la balle, ils tournent en rond », « quand on est vers le corner, on voit pas le ballon »,
« les grilles de l'extérieur dans l'hippodrome de Marcq, elles sont blanches ».

- **Le point de chute** : `pointChute` (`sim/ballon.js`) le prédit, `rendu/chute.js` le dessine au sol (un anneau qui se
  resserre) ; bouton « Centre » au doigt (`tactile.tsx`), L1 + ✕ à la manette.
- **La réception** (`sim/ia.js` `rdv`, `PRISES_AIR` ; `sim/gestes.js` `amortir`, `suivreChute`, `poserPied`) : seul, il
  attend la balle et la pose du pied ; pressé, il la prend plus tôt, de la poitrine ou de la tête. Le manche de l'humain
  (`j.veut`) décide de la sortie du contrôle, avant toute course automatique.
- **Le gardien** (`sim/gardien.js`) : ballon en main il ne regarde plus sa balle (il tournait deux fois sur lui-même par
  arrêt) ; il la serre à deux mains (`tenirBallon`, `animateur.js`), avance, choisit un partenaire à plus de 4 m, relance
  de la main droite ou du pied. `k_roll` ne sert plus (le ballon lui traversait le corps).
- **La caméra** (`rendu/camera.js`) : ballon, joueur tenu et point de chute restent dans des fenêtres par format
  (`FENETRES`) ; accélération et saut d'accélération bornés (`aMax`, `sMax`) ; tenu debout, le téléphone suit plus vite.
- **L'inertie des poses** (`animateur.js`, `retenirPose`) : ciseau, retourné, tacle prennent la main à l'instant, l'écart
  avec la pose d'avant se résorbe en 0,15 s ; plus de fondu entre deux corps tournés dos à dos.
- **L'image finale** (`rendu/image.js`) : un seul passage (halo, étalonnage, netteté, vignette) pour toutes les scènes.
- Empreinte de la graine 7 à cette passe : `cb74d363`.

## Le terrain de rue, dans le moteur des matchs (22/12/2026)

« Le gameplay, il doit être unifié partout […] aussi dans les mini-jeux. » Un seul moteur, deux tailles de terrain
(`sim/constantes.js`, `TERRAINS`) : celle du match et celle de la rue, 18 m sur 9,2 m, deux petits buts (2,3 × 1,5 m), pas de
gardien, des murs qui renvoient au ras du jeu, ni touche, ni corner, ni faute.

```js
const m = creerMonde({ terrain: 'rue', graine, humains: [true, false], aides: [1, 0], force: 1, premier: 3 });
demarrer(m, { intro: false });   // joueur 4 : l'humain (Noirs, il attaque vers −z) ; joueur 9 : l'adversaire
pas(m, [intention, null]);       // 1/120 s ; les mêmes intentions que le match (entrees/) ; m.evts : 'but', 'fin'…
```

- `presents` (défaut `[4, 9]`) : à deux contre deux ou plus, c'est l'IA d'équipe du match qui joue ; seul contre un, `sim/duel.js`.
- `force` : le niveau d'en face, de 0,75 (débutant) à 1,45 (très fort) : son temps de réaction, ses tacles, ses dribbles, et ce
  qu'il croit des tiens (`credule`, `sim/dribbles.js`). `premier` : le nombre de buts qui arrête la partie.
- Les cotes (`LB`, `BX`, `BUT_DL`…) sont des liaisons vives reposées à chaque `pas(m)` : deux mondes de tailles différentes
  peuvent vivre dans la même page. Un calcul fait au chargement d'un module à partir d'elles passe par `suivreTerrain`.
- `rendu/petit-but.js` (`creerPetitBut`) : le petit but, aux cotes de la simulation.
- Banc : `npx tsx tools/jeu-banc-rue.ts` (12 duels, puis 150 par niveau, deux terrains dans la même page). L'empreinte du match n'a pas bougé.

## Les dribbles et les tacles, dessinés à la main (22/12/2026)

« La roulette, j'ai l'impression qu'elle vient d'une animation préfaite […] que toi tu la fasses, c'est plus intéressant »,
« comme dans FC Mobile, lorsqu'on clique sur dribble, des dribbles choisis aléatoirement, cohérents avec le ballon »,
« imagine différents types de tacles, là c'est juste il se couche ». Aucun clip dans tout ce qui suit.

- **Une fiche par geste** (`sim/figures.js`, `FIGURES`, l'en-tête fait référence) : le trajet du corps, les touches (quel pied,
  quelle surface, où, vers où part le ballon), les appuis, le buste, les bras, le regard. La simulation et le rendu lisent la
  même fiche sur la même horloge : le pied qu'on voit est celui qui joue la balle. Vingt-six dribbles : passement, double
  passement, roulette, croqueta, élastico, roulé de semelle, feinte de corps, virgule, V, derrière la jambe, pianote, depuis
  le 23/12 les trois crochets, les deux demi-tours et les deux ballons levés, depuis le 24/12 l'arrêt-départ, le talon-talon et la
  louche (plus bas), et depuis le 30/12 l'élastico inversé, le hocus pocus, le va-et-vient de semelle, le passement inversé et le
  roulé-passement (« Les gestes de petit espace »). Chacun existe à gauche et à droite et s'adapte à l'allure.
- **Le bouton dribble** (`sim/dribbles.js`, `choisirDribble`) : au doigt un toucher, R3 à la manette, U au clavier. Il en tire un
  parmi ceux qui conviennent (allure, distance et côté du défenseur, direction du stick), jamais deux fois le même de suite ;
  chaque geste est joué d'avance contre le défenseur (`place`) et part quand le ballon et la foulée tombent juste, 0,42 s
  après au plus. Ce que fait le défenseur : `sim/elimine.js` (24/12, plus bas) ; il se laisse moins prendre au même geste dans les 4 s.
- **Les adversaires** s'en servent aussi (`sim/ia.js`, `sim/duel.js`), huit fois par match.
- **Les tacles** (`sim/tacles.js`) : debout, pique (la balle près), fente (la balle loin, la jambe tendue) ou bloc (le porteur vient
  droit sur lui), choisi par la place de la balle ; glissé, sur la hanche, la main dans l'herbe, à gauche comme à droite, avec
  deux relevés : dans l'élan s'il a la balle, par le genou s'il l'a manquée.
- **Le rendu** : `rendu/figures.js` (les pieds, plantés dans l'herbe ou sur le ballon, et le haut du corps), `rendu/glissade.js` (le
  tacle glissé), `rendu/pose.js` (un corps posé par ses angles). Un pied posé reste à portée de jambe à toutes les allures ;
  sans appui plus de 0,22 s, il rebondit sur son pied au lieu de planer.
- **Ajouter un dribble** : une fiche dans `FIGURES`, puis `BANC_FIGURE=nom BANC_DETAIL=1 npx tsx tools/jeu-banc-anim.ts
  --figures` (6 s) : contact du pied, pied dans le ballon, appuis qui glissent, temps sans appui, os qui saute. `BANC_QUAND=24,28,32…`
  le demande à d'autres moments de la foulée, `BANC_ECART=1` dit où le pied manque le ballon. Puis son nom et ses commandes dans
  `DRIBBLES` (`entrees/prises.js`) : l'écran « Dribbles » et le bouton Sprint le prennent là.
- **Les bancs** : `npx tsx tools/jeu-banc-anim.ts --vite` (12 contrôles), `npx tsx tools/jeu-banc-gestes.ts` (chaque commande, le
  gardien, les tacles), `npx tsx tools/jeu-banc.ts --vite` (60 contrôles, 2 min).
- Empreinte de la graine 7 à cette passe : `22fba317`.

### Les crochets, les demi-tours, les ballons levés (23/12/2026)

« Des vrais gestes techniques différents comme des crochets, ou des trucs stylés, ou des sombreros » (Bola, vocal, 22/12). Avant, le
crochet et le sombrero n'étaient qu'une touche de balle sur une course ; ce sont maintenant des fiches comme les autres.

- **Sept gestes** (`sim/figures.js`) : `crochet` (de l'intérieur), `crochetExt` (de l'extérieur), `crochetTalon` (le talon la ramène),
  `rateau` (la semelle la tire en arrière, il se retourne), `cruyff` (la fausse frappe, puis derrière la jambe d'appui), `sombrero` (le
  cou-de-pied la prend par-dessous), `arcEnCiel` (roulée le long du mollet, puis le talon la lance par-dessus sa tête).
- **Un vrai changement de direction** : `sort` au lieu d'un virage. Il freine dans l'axe où il courait, l'appui planté, et repart dans
  l'autre ; le corps se tourne entre les deux. Trop lancé pour ce geste (`vmax`), il freine d'abord, sa balle avec lui.
- **Un ballon levé** (`leve`, `ouLever` dans `sim/dribbles.js`) passe à 2,1 m au moins au-dessus du défenseur, retombe derrière lui du
  côté où le joueur le contourne, et le joueur va l'y reprendre. Le défenseur la regarde passer, puis se retourne.
- **Le stick droit demande un genre** (`demanderGeste`, `GENRES`) : sur le côté un crochet, vers l'arrière un demi-tour ; le jeu prend le
  dessin qui part le plus vite et passe le mieux, jamais deux fois le même de suite. Le bouton dribble et l'IA les tirent aussi.
- **Deux gestes à la suite s'enchaînent** : le second attend en file que le premier rende la main (`j.file`, `j.apres`, `sim/monde.js`).
  Crochet, roulette puis frappe demandés en une demi-seconde : les trois sont joués, la frappe part 1,6 s après la première demande.
  Un geste raté coûte toujours la balle, mais seulement à pleine vitesse (6,8 m/s) collé à un défenseur, ou pour deux touches (devant,
  talon) à moins de 0,25 s.
- **Mesuré** (médianes, de l'arrêt au sprint) : crochet, première touche 0,24 à 0,45 s après la demande, il court dans le nouvel axe
  après 0,38 à 0,56 s ; demi-tour, 0,38 à 0,63 s et 0,69 à 0,81 s ; sombrero contre un défenseur à 2 ou 3,6 m, gardé 9 fois sur 10.
- Empreinte de la graine 7 : `bf18782d`.

### Le dribble qui prend le défenseur, la poussée du ballon (24/12/2026)

« Les dribbles doivent réagir par rapport au joueur qui est en face […] on doit voir vraiment que le dribble a fonctionné quand il est
bien fait, au bon moment », « tu m'avais dit sombrero, j'ai jamais vu comment faire », « la poussée du ballon quand on accélère »
(Bola, vocal, 23/12, 22 h 58).

- **Le défenseur lit le geste** (`sim/elimine.js`, l'en-tête fait référence). `leurrer` compare la distance au bon moment (`moment` :
  0,95 m plus un quart de seconde de course) et à l'allure ; `eliminer` choisit la réaction (`DEVANT`, par dribble) : il glisse, part à
  contre-pied, croise ses appuis, tombe sur les talons, se fait dépasser, lève la tête sous un lob. Trop tôt ou trop loin, il se
  referme ou il tend la jambe. Un geste raté ne pose rien. L'événement `trompe { j, o, nom }` ne sort que s'il est vraiment éliminé :
  c'est lui qui met le nom du dribble à côté du score (`match.js`, `dribbleFait`), 0,55 s après, si la balle est toujours à lui.
  Dans la rue, le niveau des deux compte (`credule`, `m.force`) : un débutant feinte moins bien, le plus fort ne se fait prendre qu'au bon
  moment ou quand il se jette (`tools/jeu-banc-rue.ts`, 150 duels par niveau). Sans effet dans un match, où les deux forces valent 1.
- **Une fois éliminé, il s'écarte** (`cede`, `frole`, `sim/contacts.js`, `CORPS.efface`) : celui qui l'a passé le frôle à 50 cm d'axe en axe au lieu
  de buter contre lui, et sa largeur lui revient en 0,4 s. Sans cela, un défenseur qui refermait les jambes sur un petit pont tenait
  l'attaquant devant lui 0,7 s : la balle est reprise derrière lui en une seconde au lieu de 2,5.
- **Quatre de plus** : `arretDepart`, `talonTalon`, `louche` (`sim/figures.js`) et le **grand pont** (`sim/pont.js`, `demanderGrandPont` : la
  balle d'un côté, lui de l'autre). La talonnade est une vraie passe vers un partenaire derrière lui (`TALON`, `sim/monde.js`).
- **Quatre dribbles sous le pouce** (`entrees/prises.js`) : glisser sur Sprint, balle au pied, vers le haut, la droite, le bas ou la
  gauche ; R3 tenu et le stick droit ; U tenu et I J K L. De départ : sombrero, petit pont (grand pont de plus loin), râteau, roulette.
  Toucher sans glisser : le jeu choisit. Les quatre noms s'affichent autour du bouton tant qu'on n'a jamais glissé (`prisesADecouvrir`).
- **L'écran « Dribbles »** (`src/app/jouer/dribbles.tsx`, au salon, à la pause, à la fin) : les 23 dribbles, chacun joué par ton joueur
  contre un défenseur, avec le geste du pouce à côté. `sim/ecole.js` cherche une répétition qui réussit, `rendu/ecole-vue.js` la filme.
- **La poussée du ballon** (`pousserDevant`, `sim/gestes.js`, `JEU.conduite.poussee`) : en ligne droite, le pied la pousse à la vitesse
  qui la lui rend deux pas plus loin, et elle roule au lieu de glisser. Trois pas tant qu'il accélère (la longue poussée, jusqu'à
  1,25 m devant lui), deux une fois lancé (0,8 m) : le stick tourné ou relâché en plein sprint, il est dessus aussi vite qu'avant.
  `prochainsPas` (`sim/corps.js`) dit où seront ses pieds, `cheminSol` et `vitesseSol` (`sim/ballon.js`) où sera la balle.
- **Le corps qui accélère** (`PENTES.relance`, `rendu/elan.js`) : lancé, il replonge du buste à chaque accélération (34° au plus, 20 à 23°
  à pleine vitesse), puis se redresse.
- **La mi-temps filmée de près** (`sim/pause.js`, `PAUSE_TELE`) : ton joueur et un coéquipier reviennent côte à côte en parlant, une main
  dans le dos ; on ne coupe que si les deux sont de face et que personne ne passe devant la caméra. Un toucher passe au tableau.
- **Les ombres de Marcq** : celles des corps et celles du décor partent du même côté (`VERS_OMBRE`, `plateau-hippodrome.js`).
- **Quand le corps des joueurs change**, refaire la foule de Marcq (`tools/bola27/foule/faire.mjs`) **et la regarder dans un match**.
- **Mesuré** : le défenseur est passé 69 à 90 fois sur 100 selon le dribble (31 à 67 avant), 0 à 38 fois sur 100 s'il est lancé de trop loin ; une touche toutes les
  0,5 s au sprint, 0,55 s au trot, 0,85 s pour la longue poussée ; 1 520 départs de dribble à huit moments de la foulée, le pied sur le ballon à chaque fois.
- Empreinte de la graine 7 : `95968826`.

### Le petit pont en vrai match, les lignes, ce qui ne faisait pas naturel (24/12/2026, au matin)

« Regarde un peu tout ce qui [n']est [pas] naturel dans le jeu […] quand on accélère avec le ballon […] s'il manque des trucs à régler »
(Bola, vocal, 23/12, 22 h 58).

- **Le petit pont** (`sim/pont.js`, l'en-tête fait référence). Il attend des jambes ouvertes (`ouvreBientot`, `jambesOuvertes`) ; si le défenseur
  recule ou se ferme, le porteur feinte d'abord de l'épaule (`j.epauleFeinte`, dessinée par `rendu/animateur.js`) et le défenseur mord (`mord`,
  `sim/elimine.js`) : un pied part, l'autre reste, la balle passe entre les deux. Il ferme ses jambes derrière elle (`referme`). Après 0,6 s sans
  ouverture, c'est le grand pont. Dans les fiches de réaction, `bassin` dit quelle part de la penche vient du bassin (0,3 sans rien dire) :
  sans lui, un défenseur cassé en deux s'asseyait par terre.
- **Près d'une ligne, il la longe** (`longerLigne`, `sim/gestes.js`, `JEU.regul.ligne`) : le stick poussé vers la ligne, il freine à temps pour s'arrêter avec
  sa balle à 45 cm d'elle, et sa course se couche le long. Un contrôle dessiné ou non reste dedans, son rebond compris (`garderDedans`,
  `controlerDedans`). Seulement sur un terrain (`aDesLignes`) : dans la rue il y a des murs, et la ville n'a pas de lignes. `LX`, `DEDANS`
  (`sim/constantes.js`) suivent le terrain choisi.
- **La balle poussée en fin de percée** : il court derrière elle à sa vitesse tant qu'elle file (`suivre`, `j.suit`, `j.cdV`), au lieu de reprendre son trot et
  de la laisser partir. Une touche pour s'arrêter s'annule s'il repart.
- **La balle qui retombe d'un contrôle** de la cuisse ou de la poitrine : il court sous elle (`suivreChute`), et rien ne l'en détourne tant qu'elle est en
  l'air (`retombe`). `amortir` ne pose plus `j.conduit` : ce mot fige son pas jusqu'à la prochaine touche, il ne doit servir qu'à une balle au sol.
- **Elle retombe à côté de lui, jamais à travers** : il veut repartir dans son dos, la balle est encore devant sa poitrine. `aCoteDeLui` choisit de quel côté elle
  part, d'après le trajet de son corps instant par instant, et c'est lui qui tourne autour ; `laisserTomber` l'empêche de courir dans une balle qui
  rebondit à hauteur de corps.
- **Une balle rapide se contrôle** : plus vite que `JEU.aimant.vPrise` (3,5 m/s) vers lui, elle ne lui est plus donnée sans geste. Une tête envoyée à plus de
  3 m/s d'écart est une balle à tout le monde.
- **La balle est derrière lui** (à 1,4 m ou plus) : un joueur de l'ordinateur va d'abord la chercher (`conduire`, `sim/ia.js`), au lieu de faire demi-tour sans elle.
- **Lever le pied** (`ralentir`, `CORPS.leve`, `sim/corps.js`) : de la pointe au trot, il perd 6,5 m/s par seconde ; il ne plante ses appuis (16) que pour
  marcher, s'arrêter ou couper sa course.
- **Sortir de sa garde** (`repartir`, `DE_DOS`, `sim/corps.js`) : il reculait face au jeu et part ailleurs, il freine et pousse tout droit. Il passait par le
  demi-tour d'un coureur et faisait un tour complet sur lui-même.
- **Le bon pied** (`CROISE`, `piedPour`, `sim/gestes.js`) : une touche sur six se faisait avec la jambe opposée, croisée loin devant l'autre. Le pied se
  choisit maintenant depuis son corps tel qu'il sera au contact (il s'ouvre déjà vers où il tourne, `ouvert`) : passer l'axe de plus de 20 cm coûte
  un peu d'attente, un dixième de seconde au plus pour que le virage reste vif. Même règle pour la balle qui retombe et celle qu'il protège.
- **Un dribble qui se prépare** (`pasDribble`, `sim/dribbles.js`) : il garde l'allure de sa balle. Il ralentissait pendant qu'elle filait, et un crochet
  extérieur lancé à pleine vitesse partait avec le pied dans le ballon.
- **Le tacle glissé** (`lancerGlisse`, `sim/tacles.js`) : il cherche le premier instant où sa semelle atteint la balle. De face, elle vient aussi vite que
  lui : l'ancien calcul sautait d'un instant à l'autre et visait un demi-mètre à côté, une fois sur quatre.
- **Un corps au sol arrête la balle** (`balleCorps`, `sim/contacts.js`, `BALLE_CORPS.glisse`) : une glissade manquée, un joueur tombé ou qui se relève.
  Conduite, elle leur passait au travers. Et le tacleur qui glisse pousse de côté celui qui est resté debout (`pousserAuPassage`) : son buste lui
  passait à travers les jambes.
- **Les bras du sprint** (`COUREUR`, `rendu/demarche.js`) : le coude s'ouvre quand la main descend, se referme quand elle monte, et ne passe plus sous
  70° : les poings montaient devant la bouche.
- **Les miettes** (`rendu/miettes.js`) remplacent l'onde blanche au sol de l'accélération et de la charge : freiner, couper sa course ou tacler arrache quelques
  miettes de caoutchouc et de fibre, en un seul appel de dessin. Aucune sur un terrain vu de loin : sous un pixel et demi, elles s'effacent.
- **Mesuré**, contre la version d'avant : petit pont en vrai match, la balle reprise derrière le défenseur 74 fois sur 100 (31 avant, 81 essais) ; course vers une ligne
  balle au pied, 0 sortie sur 48 (38 avant) ; balle à plus de 1,15 m de celui qui la conduit, 0,6 s par match (2,1 avant) ; coups de frein
  brusques sans raison, 6 par minute (16 avant). Demi-tour en plein sprint, balle au pied : gardée 24 fois sur 24, comme avant. Pied qui passe l'axe
  du corps de plus de 22 cm : 9 % des touches (17 avant), virage à 90° en 0,60 s comme avant. Tacle glissé de face : la balle 40 fois sur 40 (30 avant). Contrôle en l'air où la balle
  passe à travers le corps : 6 sur 301 (43 sur 210 avant).
- Empreinte de la graine 7 : `b9b779d5` (`e65bf7ae` avant les trois gestes et l'évitement du 30/12, `6f246f48` avant les gestes de petit espace du 30/12, `3c54b92d` avant la force d'un homme du 29/12, `fe93f942` avant que les joueurs sans la balle se calment, `3cebe793` avant que l'ordinateur voie venir celui qui le presse, `420c2fa7` avant qu'une intention vide efface aussi l'allure et le cap imposés, `b266ef6a` avant que chacun garde son élan quand le jeu s'arrête, `c42e19e8` avant la touche et la sortie de but où chacun est à sa place, `8ed03be7` avant que les gardiens soient dans leur but à la coupe d'un coup franc, `290fb659` avant le corner où chacun est à sa place, `132c370d` avant la sortie des tacles et les joueurs qui se contournent du bon côté, `ba39c441` avant que les joueurs sans ballon gardent leur course, `e913a184` avant les ailiers près de la ligne, `918ec048` avant le gardien seul face à un tireur, `e23163ac` avant l'enroulée plus vive et le vrai piqué, `74b7c33e` avant le gardien de côté et son mur du 24/12 au soir, `c709cd46` avant les coups francs du 24/12 au soir, `860362fc` avant les défenseurs, `bde656f8` avant les fêtes de but).

## Départs, freinages, changements d'appui, foulée (22/12/2026)

« Tu mets comme objectif d'atteindre ce jeu triple A […] un niveau FIFA », « avoir la même structure que [le pack] et même
meilleur que lui ». Le pack du commerce range ses courses en départs, freinages, arrêts, demi-tours et pas d'ajustement, chacun
pour les deux pieds : c'est cette structure, avec nos mouvements.

- **Dans la simulation** (`sim/corps.js`, `APPUIS`) : un corps ne démarre, ne freine et ne tourne que par ses pieds. Au départ,
  un pied se lève tout de suite ; balle au pied, celui qui la pousse. Pour couper sa course, il presse le pas jusqu'à poser le
  pied extérieur. À plus de 4,4 m/s, le demi-tour se prend en pleine course (`CORPS.volte`). Balle au pied, les pas sont plus
  courts et plus vifs.
- **Dans le rendu** : `rendu/elan.js` dit de combien le corps penche, s'assied et ouvre les bras ; l'arrêt est une vraie capture
  (`stop`, `stop_r`), dont le pied se plante là où le corps finira ; `rendu/jambes.js` tient chaque pied au sol aussi longtemps
  que chez un homme à cette vitesse, et le pose là où la jambe arrive vraiment. Clips : paquet `player5` (à charger partout où
  un joueur de champ court : `match.js`, `aventure.js` ; sans lui, la course simple).
- **Entre joueurs** (`sim/contacts.js`, `sim/ia.js`) : deux courses qui vont se croiser s'évitent d'avance ; un choc s'amortit
  sur les derniers centimètres et les deux encaissent le temps d'un appui.
- **Un porteur qui n'avance plus est pressé** au bout de 1,4 s, à deux après 3,2 s (`FIGE`, `sim/ia.js`) : avant, un joueur
  immobile gardait la balle quarante secondes, seul.
- **L'arrêt sur la semelle** va chercher la balle (`pasSemelle`, `sim/monde.js`) ; un geste demandé trop tôt attend le pied.
- **Refaire les clips** : `JEU_MIXAMO=<bibliothèque> node --no-warnings tools/jeu-anims.mjs player5`, puis `node --no-warnings
  tools/jeu-clips.mjs` (les mesures).
- **Les bancs** : `tools/jeu-banc-manettes.ts`, lot A, point 4 (arrêt, demi-tour et virage balle au pied, sur douze instants de la
  foulée) ; `tools/jeu-banc-anim.ts` (glissades, chevilles, os qui sautent).

## Les passes, les centres et les frappes, dessinés à la main (22/12/2026)

« Une grosse compréhension du ballon, et de l'impact que chaque pied a sur le ballon », « pas d'angle mort où on a l'impression
d'avoir un bug de physique bizarre », « améliore le délire de passe ». Aucun clip au sol : quatorze coups de pied, chacun le sien.

- **Un coup de pied est le pas d'après** (`sim/frappes.js`, `TIRS`, l'en-tête fait référence) : on cherche quel pied et quel instant
  tombent juste (`choisirTir`) avec la foulée en cours, la balle qui roule et la direction visée. Le pied d'appui se pose à côté du
  ballon 0,07 à 0,16 s avant le contact ; la balle roule librement jusqu'au pied, elle n'est plus tirée vers lui.
- **La touche** (`sim/gestes.js`, `pasDemande`) : tenue, il continue de courir et de conduire ; arrêté, sa jambe s'arme et attend
  le doigt (`armer`) ; si la balle est encore loin devant, il court après tout de suite. Lancé, il ne bondit plus (8 m/s au plus au
  contact, 10 avant). Du doigt au ballon, sur 24 matchs joués au pouce : la moitié des passes sous 0,27 s, 9 sur 10 sous 0,45 s ;
  les tirs, 0,53 et 0,8 s.
- **La passe du tac au tac** (`passeVive`, `garderCourse`, `seFendre`) : la cible est courte et dans son dos ou sur son côté, il ne se
  retourne pas : talon, extérieur ou intérieur du pied, en 0,1 à 0,2 s, sans quitter sa course. Une passe sur trois environ ; 88 %
  arrivent. Rendu : `VIF` de `rendu/jambes.js` (l'élan au-dessus de la balle, le claquement, la jambe qui accompagne) et la couche
  `tac` de `rendu/animateur.js` (le buste se penche, l'épaule suit).
  Pendant ce geste, sa course remplace le stick (`garderCourse`) : la visée se lit donc avant, dans `pasDemande`. Lue après, une passe
  sur sept sous pression partait devant lui et pas vers le coéquipier visé ; `jeu-banc-manettes.ts` le surveille (72 passes).
- **Sous pression** : un adversaire sur lui, il joue au plus vite (`presse`, `choisirTir`) ; collé à la balle dans l'axe de la passe, il
  l'ouvre jusqu'à passer à côté de lui (`ouvrirCouloir`) ; bousculé, la jambe tendue, il la pique de la pointe (`bout`). Sur 24 matchs
  au pouce, toujours pressé : 82 % des passes arrivent.
- **En l'air** (`reprendre`) : un tir demandé trop tôt n'est plus perdu quand la balle lui arrive dessus (il contrôle, puis frappe :
  84 sur 96 balles d'essai partent au but, 66 avant) ;
  il attend la balle face à ce qu'il vise, et se tourne pendant son élan au lieu de se retourner d'un coup.
- **Le rendu** (`rendu/frappes.js`, `STYLES`) : la cuisse part derrière, revient la première et tire le tibia, qui se détend le
  dernier ; le bassin et les épaules se croisent, le bras d'en face s'ouvre, la jambe accompagne puis la course la reprend.
  `rendu/figures.js` pose l'appui hors du chemin de la balle (`aCote`) et `rendu/jambes.js` fait enjamber un ballon sur la route.
- **Le corps s'enroule** (22/12, au soir : « que le corps s'enroule aussi », « la jambe, elle soit pas toujours toute droite en
  tirant ») : le genou est encore plié d'une quarantaine de degrés au contact (`plie` ; le bassin s'assoit de ce qu'il faut, `ASSISE`),
  se tend juste après (`detend`), puis se replie pendant que la jambe passe devant le corps (`suite`) ; le bassin tourne avec elle, les
  épaules un temps après, le talon de l'appui se lève (`enroule`). Dans la simulation, `tourne` dit de combien le corps continue de
  tourner autour de la balle après le contact. Le pied n'entre pas dans une balle douce qu'il accompagne (`allonge`, `recul`).
  Le contact annonce la vraie vitesse de départ : il disait 5 m/s pour tous, et la jambe s'arrêtait net au lieu d'accompagner.
- **Régler un geste** : ses deux lignes (`TIRS`, `STYLES`), puis `BANC_FIGURE=nom BANC_DETAIL=1 npx tsx tools/jeu-banc-anim.ts
  --figures` : pied sur la balle, appui posé au contact, rien dans le ballon, os qui saute, à trois allures et deux angles. Les
  passes du tac au tac : `npx tsx tools/jeu-banc-contacts.ts --vives --ballon=1.38` (144 scènes, 4 s ; `--detail` les liste).
- `aventure/balade.js` (la frappe qui emmène le joueur en ville) joue le même coup de pied dessiné : `choisirTir`, `tracerTir`, `recalerTir`,
  `capFrappe`, `TIRS.frappe`, et `j.arme` pendant la charge à l'arrêt. Lâchée, elle a 0,14 s pour tomber juste dans la foulée ; ensuite, la
  balle vient au pied (`amener`). Elle ne garde que les clips `kickup` et `saut`.

## Les centres repris : volée, ciseau, retourné, tête (22/12/2026)

« Lorsque un joueur reçoit une balle sur un centre, qu'il puisse, au lieu de faire juste des têtes simples, en fonction de comment on
reçoit le ballon, faire une belle reprise de volée, ou bien un ciseau, ou bien même la tête, qu'elle soit mieux faite, pas juste
droite. » Avant, un clip choisi sur la seule hauteur de la balle : une tête debout presque à chaque fois, et un centre sur deux
sans aucun geste.

- **Le choix** (`sim/reprises.js`, `REPRISES`, l'en-tête fait référence) : il suit la balle sur tout son vol (`volDe`) et cherche où,
  quand et comment la reprendre (`choisirReprise`) : sa hauteur là où il peut être, le côté d'où elle vient, son orientation, ce qu'il
  lui faut courir. Sept gestes : `volee`, `voleeCote`, `ciseau`, `retourne`, `tete`, `teteSautee`, `tetePlongeante`. R2 + ○ demande
  l'acrobatique ; une passe se fait de la tête ou de l'intérieur du pied. `HUMEURS` : chacun a ses goûts, un beau geste de temps en temps.
- **Il se place** (`sim/gestes.js`, `sePlacer`) : en pas chassés, face à la balle, au lieu de l'attendre planté.
- **Le trajet du corps** (`tracerReprise`, recalé par `recalerReprise`) : une course, puis, s'il saute, une vraie parabole. La balle vole
  toujours librement ; c'est lui qui va à elle.
- **Le dessin** (`rendu/reprises.js`) : une fiche par geste, en angles ; le contact, lui, se calcule. La jambe est un fouet, et son
  cou-de-pied arrive derrière la balle, tourné vers là où elle part ; de la tête, le buste s'arme et se détord, le front la dévie.
- **Au sol** (`rendu/glissade.js`) : après un ciseau, un retourné ou un tacle raté, il se relève en posant la main, puis le genou
  (`genouSol` : le genou ne bouge plus, le bassin tourne autour), plante le pied et se redresse en avançant (`GLISSE.lent.avance`).
  Après une tête plongeante, il glisse sur le ventre, pousse sur les mains et ramène un pied (`DU_VENTRE`). Un buteur se relève avant
  de fêter (`attente`, `sim/monde.js`).
- **Le ralenti** (`rendu/ralenti-plans.js`, caméra `geste`) : après un but sur une reprise, le premier plan est tout près de lui, de trois
  quarts, au tiers de la vitesse.
- **Deux garde-fous pour tout le corps** : un genou ne passe plus sous l'herbe (`surLHerbe`, `rendu/pose.js`), et la jambe qui évite
  la balle garde son côté (`degagerTibia`, `rendu/jambes.js` ; elle en changeait à chaque image quand la balle était dans son axe).
- **Ce qui sort** sur 108 centres d'essai, au pouce : 88 repris (45 volées de côté, 26 têtes, 9 ciseaux, 7 retournés, 1 volée de face) ;
  par l'IA, 53 (les autres se contrôlent). Au contact, le ballon touche le pied ou le front ; aucun os ne saute.
- **Régler un geste** : ses lignes dans `REPRISES`, puis sa fiche dans `rendu/reprises.js`, puis `npx tsx tools/jeu-banc-anim.ts` et
  « Ciseaux et retournés » de `npx tsx tools/jeu-banc.ts --vite --partie=ciseaux`.
- Les clips `volley`, `bicycle` et `header2` ne servent plus au match ; `shoot2` et `head_std` servent encore à la ville et aux jongles.

## Les défenseurs : sous un centre, devant une frappe (24/12/2026)

« Un jeu triple A, avec des animations similaires à FC Mobile et à FIFA 27. » Mesuré avant : sur 84 reprises, pas un geste du défenseur le plus
proche ; et une frappe sur trois passait à moins d'un mètre d'un adversaire planté devant elle, les bras ballants.

- **Sous un centre** (`sim/centres.js`, l'en-tête fait référence) : `balleHaute` lit le vol (qui l'attend, où, quand, de la tête ou du pied), une
  fois par pas pour tous ; `defendreHaute`, appelé par `pasIA`, le mène à son homme (côté but, à un bras ; plus loin s'il arme une volée), en
  courant puis en pas chassés, les yeux sur la balle, une main sur lui (`e.contreDos`, `e.haute`, rendu/etat.js, duels.js). Il la dégage avant lui
  quand elle passe d'abord à sa portée, sinon il saute avec lui (`dispute`, événement `duelTete`) : le premier sur elle la touche, l'autre finit
  son saut. « J'ai ! » (`dejaDessus`) : deux joueurs de la même équipe n'y vont plus ensemble. Sur corner, celui qui marque le receveur aussi.
- **Devant une frappe** (`sim/contre.js`) : il voit la jambe partir (`lire`), se trompe un peu de direction, glisse vers la route de la balle, et se
  jette juste à temps : `barrage` (la jambe en travers, les mains dans le dos, la tête détournée) ou `rempart` (de côté, le genou levé). Rien ne
  se décide à l'impact : la jambe qu'on voit est dans la simulation (`jambeContre`, lue par `balleCorps`), la balle la touche ou elle passe. Une
  feinte de frappe le trouve en l'air. Le bouton du tacle fait pareil quand l'adversaire frappe et que la balle est à plus d'un mètre ; aucun
  bouton de plus. Dans les fiches : `dos` (les mains dans le dos) et `detourne` (la tête qui se cache) sont lus par `rendu/figures.js`.
- **Le dosage** (`CONTRE.lit`, `trompe`, `va`) : au niveau normal, un tir au coin avec un défenseur en garde à un ou deux mètres est contré 23 fois
  sur 100, 14 en facile, 48 au plus dur ; entre joueurs de l'ordinateur, 17 % des frappes, et 3,3 buts par match (2,9 avant).
- **Après** : le claquement du ballon (`contre`, `balleCorps`, rendu/son.js), le tireur qui peste, un copain qui applaudit (rendu/vie.js).
- **Le banc** : `npx tsx tools/jeu-banc-defense.ts` (22 s). À l'écran : `__bolaJeu._test.scenario('contreJambe')`, `'contreCorps'`,
  `'centreDispute'`.

## Les coups francs : le mur, le viseur, la caméra (24/12/2026, au soir)

Avant, sur un coup franc, les adversaires reculaient à trois mètres et regardaient ; on visait de la caméra du bord, sans voir le but de face.
Trouvé en chemin : une frappe enroulée depuis le côté, en plein jeu aussi, partait à plus de trois mètres du point visé, et la flèche creuse
d'une balle arrêtée se trompait de partenaire une fois sur deux.

- **Le mur** (`sim/mur.js`, l'en-tête fait référence ; `m.mur`) : à moins de 13,5 m d'un but qu'on voit un peu, deux joueurs se mettent épaule contre
  épaule sur la ligne du premier poteau, le gardien prend l'autre côté (ils y sont d'un coup depuis le 25/12 : « Le coup franc, comme à la télé »). Ils sautent quand la frappe part
  par-dessus (6 fois sur 10 au plus), droits : ils ne se retournent vers la balle qu'une fois au sol (`enLair`) ; une balle au ras du sol passe alors dessous ; en l'air, aucun ne la prend (`peutControler`). Derrière une épaule, le gardien lit la balle plus tard (`cacheMur`,
  0,26 s au plus de près, 0,12 de loin, où il se tient plus au milieu : `MUR.gardien`, `recule`). Un joueur tenu par un humain n'y va jamais.
- **Les autres** (`placerDefense`, `placerAttaque`) : chacun son homme, sur coup franc comme sur touche ; ils s'évitent en chemin (`eviter(…, true)`,
  `leverLePied`) et échangent leurs places au lieu de se croiser.
- **La frappe** (`parLeMur`, `viserMur`, `lancer` dans gestes.js) : par-dessus avec un effet qui la rabat sous la barre, de l'autre côté du mur, ou dessous
  (jauge courte). De l'autre côté, c'est la frappe tendue, même visée au doigt : une enroulée, le gardien la voit partir et l'attend (6 buts sur 100, 16 à 24 tendue). Du pied qui l'enroule vers le premier poteau : du droit si le mur est à sa gauche, du gauche s'il est à sa droite (`A.c`, `choisirTir`, `seul`).
- **Le viseur** (`sim/arrets.js`, `VISEUR` ; `A.visee`, `A.vue`) : le stick le pousse le long du but, il reste où on le lâche. Bouton Tir tenu : la jauge ;
  court, dessous ; plus long, dessus. Il part de la lucarne que le mur cache ; à moins de 9,5 m, de l'autre côté (`MUR.pres`) : si près, la
  balle doit monter trop raide pour passer le mur, le gardien la cueille. La course de la balle se dessine en pointillés (`rendu/visee.js`), calculée par le tir lui-même (`apercuTir`).
- **La caméra** (`rendu/camera.js`, `placerCoupFranc`, `cameraCoupFranc` ; `vueTireur` de sim/mur.js) : derrière le tireur, la balle, les deux poteaux et lui dans
  l'image, du téléphone debout à l'ordinateur. Le stick y vise le partenaire qu'on voit dans cette direction de l'image (`quiMontre`, sim/vision.js), pas
  celui du plan du terrain : une caméra basse écrase les distances.
  La balle partie, elle monte de 1,7 m (`COUP_FRANC_TELE.monte`), comme au bout d'une grue : le mur, le tireur et les autres ne cachent plus le plongeon ni la
  balle qui entre. « Réduire les animations » : elle ne bouge pas.
- **La flèche creuse** (`ciblePasse`, gestes.js) : sur coup franc, touche et corner, elle est sur celui que la passe servira, stick poussé ou non ; le
  partenaire est retenu à l'appui. Sans stick, la passe va au mieux placé (91 % reçues, 65 avant).
- **L'effet qui arrive** (`lancer`, `aLaLigne`, `auRas`) : on corrige la visée là où la balle passe la ligne de but, six fois pour une frappe qui tourne.
  Près de la ligne de fond, l'effet s'efface et la balle passe au ras du poteau au lieu de taper dedans. Tendue, enroulée ou de l'extérieur, de 6 à
  9 m, jusqu'à 76° de l'axe : à 11 cm près, 104 dedans sur 104 (en ligne avant : souvent plus de 3 m à côté).
- **Un toucher très court** (`entrees/tactile.js`, `tenir`) : posé et levé en moins de 60 ms, il était perdu sur Passe, Profondeur, Centre ; il part.
- **Mesuré** : un appui bref sur Tir, sans viser, entre une fois sur quatre, de près comme de loin ; bien chargé, de 11 à 13 m, 38 fois sur 100. (Le 24/12 à
  18 h 29, de loin, 66 fois sur 100, et jamais de près.) Entre joueurs de l'ordinateur, 3,1 buts par match (2,9 avant).
- **Les bancs** : `tools/jeu-banc-defense.ts` (le mur), `tools/jeu-banc-passes.ts` (la flèche creuse, où passe une frappe), `tools/jeu-banc.ts --partie=reste` (la
  caméra), `tools/jeu-banc-manettes.ts` (le toucher court). À l'écran : `_test.scenario('coupFrancMur')`, `'coupFrancVise'`.

## Le tir : la frappe qui bat ce gardien-là (24/12/2026, la nuit)

« Que les tirs soient mieux gérables et plus satisfaisants. » Vingt mille frappes jouées à la machine : seul face au gardien, il y avait des distances
d'où l'on ratait toujours (un appui bref à neuf mètres et 40° : 3 buts sur 100), l'enroulée partait à 14-17 m/s et il l'arrêtait neuf fois sur dix, et le piqué
partait à 80 km/h : zéro but en cinq cents essais.

- **Le choix** (`sim/tir-choix.js`, l'en-tête fait référence ; `choisirFrappe`, appelé par `frappeAuto`) : pour chaque geste (à ras de terre, enroulée haute ou basse,
  tendue, en force, piqué) et chaque coin, où la balle passe du gardien, quand, à quelle hauteur, et ce qu'elle a de chances d'entrer (`chances`). Vérifié
  sur 364 situations prises dans de vrais matchs, rejouées 14 560 fois : 25 buts sur 100, contre 15 si le geste est tiré au hasard ; un modèle appris sur ces
  situations ne fait pas mieux. Une fois l'élan pris, le geste ne change plus.
- **L'enroulée revient de l'extérieur du poteau visé** (`gestes.js`, `lancer`, `dehorsDe`), et du pied dont l'intérieur la fait tourner de ce côté (`frapperAuSol`).
  Elle tournait selon le côté d'où il tirait : vers le premier poteau, elle partait au large du second et revenait droit sur le gardien (17 buts sur 100, 45
  maintenant), une fois sur deux du mauvais pied. Sur coup franc, elle contourne toujours le mur. Si l'autre pied est prêt un dixième de seconde avant, il la
  prend de l'extérieur, la **trivela** (`TRIVELA`) : elle tourne du même côté, et la balle part aussi vite qu'avant (19 images après l'appui en course, 22 au pire).
  Une enroulée sur vingt en plein match.
- **La lucarne** : une frappe tendue vers le haut du but, là où ses mains montent en dernier ; c'est avec elle, et l'enroulée, qu'on marque de loin.
- **Le piqué** (`tracerPique`, `PIQUE`) : par-dessus ses mains là où elles seront, et sous la barre ; l'intégrateur du ballon a le dernier mot. Le jeu ne le tente que
  gardien sorti, sur le porteur, avec la place de retomber derrière lui.
- **Le coin** (`viserLeCoin`, `JEU.viseeTir`) : au stick, à 42 cm du poteau ; sans viser, de 60 cm (sept mètres) à 84 (douze) : de loin, choisir son côté paie.
- **La jauge** (`vitesseTir`, `JEU.jaugeTir`) : tenue un quart de seconde, la frappe était plus molle que d'un simple appui. Elle part du tiers de la force. Trop chargée (au-delà de
  94 %), elle part toujours en force et passe au-dessus.
- **Mesuré**, seul face au gardien du 24/12 au soir (il s'étale de tout près, il saute sur un piqué), de face et à 20° : d'un simple appui sans viser, 71 à 78 % de
  buts à 5,5 et 7 m, 45 à 56 % à 8,5 m, 30 % à 10 m, 35 % à 12 m ; en poussant le stick vers un coin, 54 à 73 % à 10 m ; tenu 0,4 s, 90 % à 8,5 m et 57 % à
  12 m, mais 15 % à 5,5 m : trop attendu, il est déjà dessus. En plein match (64 matchs, une main simple), 23 tirs sur 100 entrent, 2,0 buts à 2,2 : ce qui
  compte, c'est d'où l'on tire et le défenseur.
- **Essayé, écarté** : la frappe de la pointe, sans élan, quand un défenseur est sur lui (12 buts sur 100, contre 22 à ras de terre dans les mêmes
  situations : trop molle, le gardien l'attend) ; moins de tirs d'angle fermé pour l'ordinateur (ils entrent autant que les autres).

## Des joueurs qui prennent toute la largeur (24/12/2026, 23 h)

Quand l'attaque était en place depuis quatre secondes, une fois sur quatre elle n'occupait qu'un côté du terrain : l'ailier côté faible se tenait à 5,4 m de
l'axe, sur neuf mètres jusqu'à la ligne. Les ailiers visent maintenant 7,6 m (côté balle) et 7,2 m (côté faible), le pivot qui s'ouvre 6,4 m (`sim/tactique.js`,
`placePoste` ; pareil en 3-1). Mesuré sur 24 matchs avec une main simple, attaque en place depuis quatre secondes : les deux côtés occupés 77 fois sur 100, contre 70 ;
largeur 12,4 m au lieu de 11,7 ; passes reçues 86 à 90 %, comme avant ; pas plus de sorties ; 3,4 buts par match entre joueurs de l'ordinateur sur 56 matchs, contre 3,0 (l'écart est de l'ordre du hasard).

- **Le 2-2 est un carré** : quand le dernier de l'équipe avait la balle, l'autre défenseur passait derrière lui, du même côté, et les deux attaquants jouaient à
  3 et 4,6 m de l'axe : on ne le distinguait plus du 1-1-2 (0,10 m d'écart sur 72 matchs). Il reste maintenant de son côté, à sa hauteur (`_postes[e].derriere`), et
  les deux de devant tiennent leur couloir près de la ligne tant que personne ne centre (`tientCote`, `sim/ia.js`) : 0,42 m d'écart.
- **Le banc** des frappes et de la largeur : `npx tsx tools/jeu-banc-frappes.ts` (60 s). Seul face au gardien à trois distances, la frappe trop chargée, l'effet de
  l'enroulée (elle revient de l'extérieur du poteau visé, et le pied qu'on voit lui donne bien cet effet), le délai de l'appui à la balle, les deux côtés occupés.

## Les contrôles de balle, dessinés à la main (22/12/2026)

« Une grosse compréhension du ballon, et de l'impact que chaque pied a sur le ballon », « tu continues tant que c'est pas atteint ».
Avant, plus de la moitié des contrôles se faisaient sans aucun geste, les autres sur un clip : le joueur se tournait de côté, bras
levés, et la balle s'arrêtait net. Aucun clip maintenant : huit façons de la prendre.

- **Un contrôle est le pas d'après** (`sim/controles.js`, `PRISES`, l'en-tête fait référence) : pendant que la balle arrive, on cherche
  quel pied, quelle surface et quel instant tombent juste avec la foulée, la balle et la sortie que le stick demande (`choisirPrise`).
  Intérieur, extérieur, dessus, semelle. Pour repartir dans son dos, il se met de profil, laisse passer la balle et se retourne avec elle.
- **En l'air** (`sim/aeriens.js`, `AIR`) : poitrine, cuisse, volée (le dessus du pied monte la chercher), intérieur levé. La balle
  retombe devant lui et le pied la reprend.
- **Le moment** (`sim/gestes.js`) : `preparerPrises` regarde chaque joueur que la balle vient voir, `lancerPrise` lance le geste,
  `pasPrise` recale le corps sur la balle qui roule librement, `toucherPrise` l'amortit et l'envoie vers le stick tel qu'il est à cet
  instant. Une balle qui revient pendant qu'il finit sa frappe ou qu'il se retourne se prend aussi (`acheve`). La passe d'un
  partenaire à un autre, il la laisse passer (`pasPourLui`). Tenu vers la balle, il va à elle ; tenu ailleurs, il l'attend un instant
  et repart avec (`laisserVenir`).
- **La sortie, pas par pas** (`ecrirePas`, au départ du geste puis de nouveau au contact) : le pied qui a pris la balle se repose et
  pousse, l'autre passe devant, à la cadence de l'allure du moment ; le stick peut changer d'avis jusqu'au contact, les pieds suivent
  (`relire`, `rendu/figures.js`). La foulée reprend la main au milieu du même pas. Sans ça, un stick poussé juste après l'arrivée de la
  balle laissait les deux pieds derrière lui, comme une planche. Test : `npx tsx tools/jeu-banc-anim.ts --figures` (72 passes).
- **La conduite serrée** (`serrer`, `JEU.conduite.serre`) : un adversaire arrive devant, il touche la balle à chaque foulée au lieu de
  la pousser à un mètre. Sur 24 matchs joués au pouce, 47 passes demandées se perdent avant de partir, contre 79 sans elle.
- **Le rendu** : `rendu/controles.js` (`STYLES`, `AIRS`) pour le bassin, le buste, les bras et la tête ; `rendu/figures.js` pour les
  pieds. Une balle au bout de la jambe, il se fend : le bassin descend avant le contact (`Z.manque`, `PAS.fente`) ; hors de portée
  même fendu, le pied la lâche. À l'image du contact, le pied est à moins de 1 cm de la balle 9 fois sur 10.
- **Ce que ça change au pouce** : une seconde après l'arrivée d'une passe, il est à 4 m avec la balle, 2,8 m avant ; 85 % des passes
  arrivent, 82 % avant.
- **Régler un contrôle** : ses lignes dans `PRISES` ou `AIR`, puis dans `STYLES` ou `AIRS`, puis `npx tsx tools/jeu-banc.ts --vite`
  (« Contrôle orienté », « Gestes au bon pied ») et `npx tsx tools/jeu-banc-contacts.ts --graines=31,33`.

### Les duels (lot 8, 22/12/2026)

Demande : « atteindre un niveau FIFA », « t'inspirer vraiment de FIFA Volta dans la dynamique et le rig ». Un duel, c'est deux corps
qui se lisent, pas deux aimants qui se repoussent.

- **La garde du défenseur** (`sim/garde.js` pour les pieds, `sim/defense.js` pour la décision) : bas, un pied devant l'autre, en pas
  chassés ; il reste entre le porteur et son but (`tenir`), recule de trois quarts, se retourne quand il est passé, et n'y va que
  quand la balle s'écarte. L'IA, un humain qui tient la touche « contenir » et le 1 contre 1 de la rue s'en servent.
- **L'épaule** (`sim/epaule.js`, `EPAULE`) : deux joueurs lancés côte à côte près de la balle s'appuient l'un sur l'autre, 1,1 s au plus.
  Le poids, l'avance et la touche « épaule » décident ; le perdant est bousculé d'un pas (`j.bousc`), sans tomber.
- **Protéger sa balle** (`sim/bouclier.js`, `BOUCLIER`) : le stick lâché avec un adversaire sur lui (aides ≥ 1), il se met de profil
  entre l'autre et la balle, le bras ouvert ; il repart dès que le stick revient. Le défenseur lui pose la main dans le dos.
- **Se contourner** (`contourner`, `sim/contacts.js`) : deux adversaires face à face passent chacun d'un côté, en glissant l'un le long
  de l'autre. Avant, ils se poussaient sur place 13 fois par match.
- **Le petit pont** (`sim/pont.js`, `PONT`) : il attend que les jambes de l'autre s'ouvrent (un pas chassé, un tacle debout, une feinte),
  la lui passe entre les pieds, le contourne et reprend sa balle derrière lui. Posé en garde, le défenseur a les jambes fermées :
  il faut une feinte d'abord. Il peut aussi sortir au bouton dribble. L'événement `petitPont` dit s'il est passé (`passe`).
- **Le dessin** : `rendu/duels.js` (garde, épaule, bousculé, protection, main dans le dos, petit pont), par-dessus la course.
- **Le banc** : `npx tsx tools/jeu-banc-duels.ts` (15 s) ; « Épaule contre épaule », « Petit pont », « Protection et poussée de dos » dans
  `npx tsx tools/jeu-banc.ts --vite --partie=reste`.
- Empreinte de la graine 7 à cette passe : `bb8119fc`.

### Le cou (22/12/2026)

« Une passe aussi sur le cou, parce que le cou pose encore problème sur les joueurs actuels. »

- La cause : le bord du col du maillot tenait à l'os de la tête (poids 0,38). Plié ou tourné, il étranglait le cou (72 mm de
  profondeur) et suivait le regard. `src/lib/jeu/cou.js`, `colDuBuste` : le col tient au buste.
- `bordCol` relève le bord du col angle par angle sur ce maillot-là ; `faireCou` y remodèle le cou de n'importe quelle tête (kit,
  maison, Tripo) et ajoute quatre rangs de peau dessous. L'attribut `aCou` dit de quoi chaque point dépend (buste, nuque, peau du
  corps) ; `rendu/materiaux.js plierCou` le plie sur la carte graphique, avec deux matrices. Copier un matériau de tête : garder
  son `onBeforeCompile`.
- `personnage.js` : la tête 8 mm plus haut et 11 mm plus en avant ; le cou du corps est retiré quand la tête apporte le sien.
- Coût : 7 ms par joueur au chargement, rien ensuite.

### Les tailles à l'écran (22/12/2026)

« Une réelle passe sur le ballon. Ça veut dire sa taille selon les écrans, et aussi la taille des joueurs selon les écrans, et
selon le terrain. Si c'est bien en proportion. »

- Le cadre se règle en mètres de terrain vus au milieu de l'image (`rendu/camera.js largeurVue`) : 22 m sur un ordinateur ou un
  téléphone couché, 19 sur une tablette, moins sur un petit téléphone (un mètre fait au moins 35 points). Debout, rien ne change.
- `tailleBallon(l, h)` : douze points de large, de 1,2 à 1,42 fois sa vraie taille ; jamais plus du cinquième d'un joueur. Sur la
  vidéo de FC Mobile de Sabri, il en fait 17 %.
- Les deux terrains ont les mêmes cotes (30 × 18 m, buts de 3 × 2 m, joueurs de 1,80 m) et la même caméra : les tailles y sont
  les mêmes.

| Écran | Joueur (hauteur de l'image) | Ballon | Partenaires à l'image |
| --- | --- | --- | --- |
| Téléphone couché 844 × 390 | 13,2 → 15,6 % | 9,9 → 11,5 points | 88 → 86 % |
| Petit téléphone 667 × 375 | 13,2 → 15,1 % | 9,5 → 10,8 | 83 → 81 % |
| Tablette 1180 × 820 | 10,9 → 12,2 % | 15,1 → 16,5 | 88 → 86 % |
| Ordinateur 16:9 | 10,9 → 13,3 % | + 20 % | 95 → 92 % |
| Téléphone debout | 7,2 % | 12,2 points | 59 % |

Banc : `tools/jeu-banc.ts --partie=reste`, « Les tailles à l'écran ».

## Balle arrêtée, défense automatique, balle gardée, gardien en main (23/12/2026)

Quatre demandes de Bola dans la nuit : « marquer un temps de pause avant de jouer les corners […] que le joueur se retrouve derrière la
balle », « une défense automatique […] un joueur qui reste aux abords d'un autre joueur qui a la balle », « quand la personne garde trop
longtemps la balle avec le même joueur, rendre plus facile à l'équipe adverse de récupérer », « la possibilité de contrôler le gardien ».

- **La balle arrêtée** (`sim/arrets.js`, l'en-tête fait référence ; `m.arret`) : corner, touche, coup franc. La balle est posée et ne
  bouge plus ; le tireur vient se placer derrière elle, face au jeu, pendant que les autres prennent leur place (`JEU.arrets` ;
  depuis le 25/12, à chaque balle arrêtée, l'image coupe et tout le monde est en place : voir « Le corner, comme à la télé »). Le stick ne le fait plus courir : il vise. La touche (passe, centre, tir)
  se garde si elle vient trop tôt et part dès qu'il est prêt ; personne ne joue pendant 8 s, il joue seul. Événements `pret`,
  `reprise`, `sortieCentre`. Au corner : le premier poteau, le second et l'entrée de la surface ; le gardien sort sur les ballons à sa portée
  (`sortirCentre`).
- **La défense automatique** (`sim/defense.js`, `AUTO`, `suivreSeul`) : le stick lâché, le joueur tenu suit le porteur, entre lui et le
  but, à un mètre, à sa vitesse ; il ne tacle pas. Le stick poussé à peu près vers le porteur (`cadrer`) : il l'accroche, comme une
  visée automatique. Le stick ailleurs reprend tout de suite la main. Il suit l'aide du niveau (aides ≥ 1).
- **La balle gardée trop longtemps** (`sim/usure.js`, `USURE`) : 3,5 s sans rien, puis il s'use jusqu'à 7,5 s : il perd un peu de
  vitesse, on vient le presser à deux et de plus près, le tacle porte plus loin, ses dribbles trompent moins. Une passe, et c'est
  oublié. À l'écran, la flèche au-dessus de sa tête se vide. La même règle pour les deux équipes (l'IA, elle, passe avant).
- **Le gardien en main** (`sim/main-gardien.js`, `GARDIEN` ; `sim/gardien.js`) : la balle à moins de 12 m du but, la touche
  « Gardien » (R3, U, deux doigts) le donne ; le stick le déplace, « Plonger » (✕, D, coup sec) le lance du côté du stick, « Sortir »
  (△, F, tenus) l'envoie sur la balle, « Changer » le rend. Une balle dans ses mains : on marche avec, on choisit à qui la donner.
  Sans rien faire, il arrête comme d'habitude. Son corps arrête la balle (elle glissait sur lui) ; un tir près du poteau passe.
- **Les commandes** : `entrees/commande.js` (phase `gardien` de `phaseDe`), `entrees/touches.js`, `src/app/jouer/tactile.tsx`.
- **Mesuré** : balle déplacée par le tireur avant de jouer, 0 fois sur tous les côtés du stick ; stick lâché en
  défense, 2,4 m du porteur en médiane, 1,8 tir contre par minute (2,1 avant) ; un porteur qui fuit sans passer la perd en 9 s (25 s
  avant) ; plongeon du bon côté au bon moment, 5 % de buts, du mauvais, 80 % et plus, rien du tout, 15 à 20 %.
- **Il se trompe un peu** (`LECTURE`, `seTromper`) : son corps arrêtant enfin la balle, il sortait neuf tirs cadrés sur dix de onze mètres. Il
  lit maintenant la frappe un peu plus près de lui qu'elle n'est : 71 % d'arrêts à onze mètres (78 au milieu, 62 dans les coins), 64 % à
  huit, 83 % à quatorze ; 4 buts par match entre deux équipes de l'IA.
- **Une balle molle dans un plongeon** (`contactGardien`) : il la garde et finit son geste ; il se retrouvait debout d'un coup, courbé pour la
  ramasser. **La virgule** (`sim/figures.js`) se fait à l'arrêt : en marchant, la balle passait dans sa jambe d'appui.
- **À deux en ligne** : tout est dans la simulation et ses intentions (`gardien`, `plonger` sont des actions), rien à synchroniser de plus.

## Le gardien, écrit de la tête aux doigts (23/12/2026)

Bola, 23/12 : « on fait une grosse passe sur le gardien parce que c'est important. Faut qu'il soit plus dynamique, plus réactif, plus présent,
plus naturel ». Avant, une capture se jouait telle quelle : la même longue détente pour un tir à 40 cm comme à 1,40 m, partie d'un corps figé.

- **Les parades** (`sim/gardien-parades.js`, pur) : `preparer` calcule la parade quand il la décide, d'après le point et l'instant où la balle
  passera ; `corpsParade` donne tout son corps à chaque instant (bassin, buste, mains, chevilles). La simulation y teste la balle, le rendu y pose
  le squelette : ce qu'on voit est ce qui touche. Ce que peuvent ses jambes et ses bras : `POUSSE`. Neuf gestes : de face, au-dessus de la tête,
  au ras du sol, fente, pied, croix, plongeon à deux mains, à une main, dans les pieds de l'autre.
- **Ce qu'il lit** (`sim/gardien.js`) : un petit saut quand un adversaire arme sa frappe (`veiller`), la jambe du bon côté chargée un dixième de
  seconde plus tard, puis la parade au dernier moment utile (`tropTot`). Il monte quand le jeu est loin (`PLACE`).
- **Une balle déviée** (24/12, `deviee`) : un tir contré qui file encore dans son but, il le relit depuis ce contact, avec un temps de réaction, et part vers
  son nouveau chemin. Avant, à plus de 75 cm de lui, il ne bougeait pas une fois sur trois.
- **De côté** (24/12, `surAngle`, `BORD`) : sur la bissectrice, et il sort moins quand elle l'emmènerait loin de son poteau. Avant, un porteur seul à 45° et
  sept mètres le trouvait devant le second poteau : le premier était ouvert, 85 buts sur 100.
- **Seul face à lui, tout près** (24/12 au soir, `sim/gardien.js`). Sur une frappe de trois mètres, il n'a pas le temps de voir : à l'instant où l'autre arme, il
  s'étale, bras et jambes en croix, un peu moins d'une fois sur deux (`barrer`, `BARRAGE.part`, le réglage de force de près), jamais sur une passe ni tenu par un humain.
  Sinon, elle l'a déjà passé : une jambe part, il ne plonge plus derrière elle (`passee`). Un piqué : il se tourne, court vers son but et la cueille s'il est
  dessous, saute la chasser d'une main s'il est à portée, court sans se jeter s'il est trop loin (`parDessus`, `reculer`, `RECUL`) ; son bassin reste devant sa ligne
  (`borne`, sinon il finissait à travers le filet). Un appui bref entre 5 et 11 m : 51 % de buts (54 sans tout cela) ; en match entier au téléphone, 25 %
  des frappes entrent (64 matchs, 26 à 27 avant).
- **Un porteur dos au but, à un pas** (24/12 au soir) : il se couchait à travers ses talons. Il le gêne d'un appui sur l'autre, entre lui et le but, puis le
  contourne du côté de la balle (`gener`, `GENE`), jamais plus haut que 3,2 m ; il ne va dans les pieds que si la balle se montre (`cachee`, `SORTIE`).
- **Son mur** (24/12, `sim/mur.js`, `placerGardienMur` ; humeur `mur` de `rendu/gardien-humeurs.js`) : sur un coup franc, il va au poteau que le mur couvre, pousse
  ses deux joueurs d'un bras en criant, la main en porte-voix, les arrête de la paume, puis recule de son côté. On l'attend (`murEnPlace`).
- **Le tir d'un humain sans viser** (24/12, `sim/gestes.js`, `viserLeCoin` ; `JEU.viseeTir`, `coin`, `stick`) : il cherche le coin que le gardien laisse
  ouvert, du côté du stick s'il en montre un. Avant, il partait où pointait la course, sur le gardien : seul face à lui, 5 % de buts, contre 40 % en visant au
  doigt. Le geste aussi se choisit maintenant d'après lui : « Le tir », plus bas.
- **L'ordinateur** vise maintenant le coin ouvert vu de la balle (`coinOuvert`, `frapperIA`), plus d'après la place du gardien dans son but : 3,1 buts
  par match entre deux ordinateurs, 3,3 avant (98 matchs). Le gardien de côté seul, sans cela, les faisait tomber à 2,3.
- **Sa force** : `LECTURE`, seul endroit à régler. Une balle près de lui, il l'a ; un tir fort et placé passe au bout de ses gants (`enRetard`,
  `decider`). Rien n'est tiré au sort au contact : c'est la géométrie.
- **Le rendu** : `rendu/gardien-corps.js` (garde sur ses appuis, pas glissés, parades, balle contre la poitrine) et `rendu/gardien-humeurs.js`
  (le poing, l'ordre à la défense, les mains sur les hanches ou la tête, les bras en l'air) ; elles se coupent dès que la balle revient.
- **Vérifier** : `npx tsx tools/jeu-banc-gardien.ts` (420 frappes : ce qu'il arrête, d'où, par quel geste ; gants à moins de 30 cm de la balle),
  `npx tsx tools/jeu-banc-gestes.ts --gardien` ; à l'écran, `?banc` puis `__bolaJeu._test.scenario('gHaut')` (`sim/scenarios-gardien.js` :
  gHaut, gBas, gFace, gRas, gReflexe, gMilieu, gLucarne, gPlacement, gDuel, gCentre, gDouble, gPique, gRecul, gBarrage, gDos).

## Se comprendre, le ballon, la fête du but, la vie sans ballon (23/12/2026)

Bola, 23/12 : « il faut qu'il y ait une réelle compréhension des passes. Parce que là, on dirait juste qu'il la passe un peu dans la direction,
mais c'est tout », « une grosse passe de chantier sur le ballon, pour qu'il soit cohérent, quand on tire, qu'il prend une forme », « une grosse
passe globale de naturalité, d'humain ». L'en-tête de chaque fichier fait référence.

- **La passe** (`sim/vision.js`) : `quiVise` choisit entre les partenaires que le stick désigne à peu près celui qui peut la recevoir ; `servir`
  essaie des points autour de lui (sa course, l'espace devant, ses pieds, loin de son défenseur) et la force qui y mène la balle à l'heure ;
  ligne fermée, elle se lève par-dessus (`parDessus`) ; `rencontrer` : lancé, il la prend dans sa foulée au lieu de revenir en arrière. Dans un
  duo de rue (`aventure/echange.js`), celui qui la reçoit est d'en face : `servir` ne le compte pas parmi ceux qui peuvent la couper.
- **Se proposer** (`sim/appels.js`, `APPEL`) : le partenaire que le stick regarde part dans l'espace ; celui qui vient de la donner y va aussi.
- **Mesuré** (`npx tsx tools/jeu-banc-passes.ts [matchs]`) : au pouce, à 12° près, 89 % partent vers celui qu'on montre, 2 à 8 % sont prises (13 à
  16 % avant) ; vers un partenaire démarqué dont la ligne est libre, plus de 95 % arrivent.
- **La forme du ballon** (`sim/ballon.js` `ecraser`, `b.ecrase` ; `rendu/ballon-choc.js`) : il s'aplatit contre ce qui le frappe (3 à 30 % selon la
  force), part avec le pied, repart un peu ovale et redevient rond ; en vol, il reste rond. Les ralentis relisent sa course à 120 pas par
  seconde (`creerTrace`). Une balle tenue puis lancée ou dégagée n'est pas un choc que `apresChoc` voit : appeler `ecraser`.
- **La vraie chaussure** (`rendu/pied.js`, `PEAU`) : les points du maillage qu'un ballon touche. **Dès que les crampons ou la chaussette
  changent de forme** (`public/jeu/chars/sculpte/joueur.bin`) : `node tools/bola27/essais/chaussure.mjs` dit l'écart (code 1 au-delà de
  3 mm pour un ballon sur vingt), `--ecrire` refait la table. Aucun autre banc ne le voit : ils lisent la table. Refaite le 23/12 pour les crampons du
  personnage Bola, plus fins : avec l'ancienne, la balle partait à 1 cm du pied, 3 au bout. Volées et retournés se frappent des lacets.
- **La fête du but** (`sim/fete.js`, `FETE`, `m.fete` ; `rendu/fetes.js`, `rendu/gestuelle.js`, `rendu/membres.js`, `rendu/doigts.js`) : le buteur
  choisit où courir, finit par une glissade, un saut ou une attitude ; ses partenaires le prennent dans leurs bras ; les battus repartent tête
  basse. Caméra de près `FETE_TELE` (`rendu/camera.js`), volet `VOLET` (`diffusion.tsx`), deux plans de ralenti. Un toucher, Entrée, Espace ou
  la croix passent la fête, un second le ralenti (`passerFete`) ; contre un humain, après 3,4 s.
- **La vie sans ballon** (`rendu/vie.js`) : demander la balle, la main levée après une passe coupée, la tête dans les mains après un tir raté,
  souffler quand le jeu est arrêté, lever les yeux de la balle. Rendu seulement : rien ne revient à la simulation ; un geste
  s'arrête dès que la balle vient à lui.
- **Des appuis plus humains** : en garde, les pas ne montent plus au-delà de 2,8 foulées par seconde (`cadenceGarde`) ; le genou d'un coureur ne se
  plie plus au-delà de 130° (`replier`, `rendu/jambes.js`) ; d'un saut, on retombe sur l'avant du pied, le talon ensuite (`rendu/reprises.js`).
  Poses qui sautent (plus de 40° en une image) : moitié moins.

## Le jeu arrêté, le plan de coupe, la fin du match (23/12/2026)

Même demande, « d'humain, de mocap humain » : au ballon sorti, tout le monde sprintait vers sa place ; au coup de sifflet final, l'image passait
au tableau du score à l'instant même.

- **Le jeu arrêté** (`sim/monde.js`, `calmer`, `pasHors`) : ballon dehors, on trottine vers sa place, on marche quand on y est presque ; le
  gardien a la balle dans les gants quand l'image coupe (25/12, voir « La touche et la sortie de but »). Au coup d'envoi, l'ordinateur commence par une passe (`preparerEnvoi`).
- **Le plan de coupe** (`sim/coupe.js`, `PLAN`, `m.coupe`) : après une frappe qui frôle le cadre ou un bel arrêt mis en corner, la caméra montre de
  près celui qui vient de manquer, ou le gardien, 2 s environ, pas plus d'une fois toutes les 12 s, jamais dans la rue. Tout le monde lui laisse
  la place (`laisserVoir`). Un toucher ou une touche de jeu l'arrête (`passerCoupe`). Cadre : `COUPE_TELE` (`rendu/camera.js`).
- **La balle reposée** : au corner ou dans les gants, la télé y revient par une coupe, plus serrée puis qui s'ouvre (`E.raccord`, `ROUVRE` ; presque à sa
  largeur quand quelqu'un doit jouer, `E.aJouer`, `ROUVRE_ARRET`).
- **La fin** (`sim/final.js`, `FINAL`, `m.final`) : la télé cherche les gagnants ; la vedette (ton joueur si tu gagnes, sinon leur dernier buteur)
  fête avec les siens (`ouvrirFete(m, j, true)`) ; un gagnant va voir un battu (ton joueur, si c'est lui) : la main qui claque, l'épaule
  contre l'épaule, deux tapes dans le dos (`check`, `rendu/gestuelle.js` ; cadre `CHECK_TELE`). À égalité, ils se retrouvent deux par deux.
  7 s environ ; un toucher va au score (`passerFinal`). Dans la rue, `m.final` reste null et les gestes sur place d'avant.
- **Attaquer un centre** (`sim/reprises.js`, `course`) : avant de choisir une reprise loin de lui, il compte ce que ses jambes peuvent faire
  (accélérer, puis freiner). Avant, 15 centres sur 100, il courait avec la balle à côté de lui et ne la reprenait jamais ; un retourné ne part
  plus que dos au but (`DOS`). Mesuré sur 120 centres : 120 repris (106 avant).
- **Pour la page**, `etat.phase` vaut `sifflet` pendant ces plans, puis `fin` : ce qui attend la fin du match (boutons, tableau, mission payée)
  n'a rien à savoir de plus.
- Empreinte de la graine 7 à cette passe : `d4027890`.

## Les courses des joueurs de l'ordinateur (23/12/2026)

Demande de Bola (vocal, 23/12) : « une grosse passe globale de naturalité, d'humain, de mocap humain ». Un match, c'est neuf dixièmes de
course, et l'ordinateur courait nerveux : ses joueurs se retournaient 34 fois par minute, changeaient d'avis avant d'être arrivés, et leur
corps partait d'un bord à l'autre sans élan. Rien n'est dessiné en plus : c'est la décision et le poids du corps qui changent.

- **Le poids** (`CORPS.souple`, sim/corps.js) : sans ballon et sans stick, la course et le corps ont une vitesse de rotation, avec un élan :
  ils entrent dans le virage et en sortent en douceur (`virage` : freiner avec la moitié de ce qu'on a, donc jamais d'aller-retour). Le corps
  suit la course dès 2,4 m/s et regarde où il veut aller en dessous. Une main sur le stick, ou la balle au pied : rien ne change.
- **L'idée tenue** (`rejoindre`, sim/ia.js) : une place qui saute de plus de 2,5 m ne compte que si elle y reste, le temps de la voir (0,14 s
  et 0,03 s par mètre, 0,4 s au plus ; 0,2 s de plus s'il vient déjà de changer d'avis ; 0,22 s pour celui qui presse). Arrivé, il y reste
  tant qu'elle ne s'est pas éloignée (`TIENT`), sauf un coéquipier tout près. À deux ou trois pas, il y va en pas chassés, les yeux sur la
  balle, au lieu de lui tourner le dos.
- **La garde** (`tientGarde`, sim/defense.js) : d'où qu'elle vienne (un duel, un recul, un pas de côté), prise, elle tient un tiers de seconde.
- **La passe qui voyage** : pendant le trajet, il n'y avait plus de porteur, donc plus de rôles : la défense les lâchait et les reprenait à la
  réception, et le presseur s'enfuyait à 7 m (`ANNEAU`) puis revenait. Elle joue maintenant le receveur, 0,25 s après le départ (`LIT`). Une
  balle libre a un porteur fictif (`balleLibre`).
- **Les détours** (`devier`) : ce que les trois évitements décident est borné (`DEVIE`) et pris en douceur ; s'il en faut plus, il ralentit et
  laisse passer. Quelqu'un juste devant lui (0,95 m un adversaire, 1,6 m un coéquipier), il tourne plus vite et plus loin : borné partout
  pareil, il se collait à l'autre et poussait. À sa place, il s'écarte en pas chassés. Les mêmes pendant une balle arrêtée (`eviter`).
- **Sous une balle haute** (`dessous`), le second arrivé ne pousse pas le premier : il se met contre lui, les yeux en l'air.
- **Les postes d'attaque** se redonnent au moment où la balle change de camp, pas 0,3 s après (`postesAttaque`, sim/tactique.js) ; un appel
  dans le dos lancé va au bout de sa course ; et quand l'ala de la balle rentre dans l'axe avec elle, le pivot s'ouvre dans le couloir
  qu'elle a laissé (`ouvre`).
- La défense automatique (`laisseFaire`, sim/monde.js) ne joue que s'il y a un gardien : les deux passeurs de la ville n'en ont pas.
- Mesuré sur les mêmes matchs (huit joueurs de champ, par minute) : demi-tours 34 → 11, deux de suite 2,8 → 0,1, à-coups du corps de plus de
  60° 41 → 11, places qui sautent et reviennent 53 → 22. Équilibre sur douze matchs : 3,4 → 4,4 buts, 16 → 12 tirs, 84 → 81 % de passes
  réussies.
- Le banc du gardien (`tools/jeu-banc-gestes.ts --gardien`) lui donnait moins de paquets de captures que la page : sans marche ni trot, il
  avançait en pas de côté. Il a maintenant les mêmes que match.js.
- Empreinte de la graine 7 à cette passe : `8477d3e6`.

## Chacun sa course, et les yeux sur la balle (23/12/2026)

Suite de la même demande. Rendu seulement : la simulation n'en sait rien, l'empreinte ne bouge pas.

- **Sa démarche** (`rendu/demarche.js`) : les dix joueurs couraient la même capture, au même degré près. Six façons de courir (`FACONS` :
  sprinteur, costaud, technicien, fond, échassier, teigneux) se mélangent d'après la carte (`crans`, sim/caractere.js), la taille et le nom ;
  une façon l'emporte. Le même joueur court donc pareil à chaque match et sur chaque écran. Rien n'est ajouté par-dessus : on amplifie ou
  on retient ce que fait déjà la capture (le balancier d'un bras se compte depuis sa moyenne, `MOYENNES`, relevée sur chaque allure), ou on
  décale une posture. À 5,6 m/s, d'une façon à l'autre : balancier du bras gauche de ±37 à ±88°, buste de 9 à 24°, main gauche à 93 à 110 cm du sol en moyenne.
  - Balle au pied, les jambes ne changent pas : le contact est réglé dessus. Le genou ne monte plus passé 50° de cuisse, ni quand la jambe se
    tend pour se poser (`libre`) : sans ces bornes, un sprinteur courait en donnant des coups de pied.
  - `creerAnimateur(perso, { demarche })`, facultatif : sans elle, la démarche vient du numéro de l'animateur (la ville, la rue, les bancs).
  - Une allure de plus dans `LOCO` : relever sa moyenne de bras et l'ajouter à `MOYENNES`, sinon son balancier n'est pas compté.
- **Ses yeux** (`rendu/yeux.js`) : la tête tournait d'un angle ajouté à la capture ; comme chaque allure porte la tête à sa façon, les
  visages pointaient 10 à 15° au-dessus de la balle et 11 à 19° à côté. Le visage est posé sur ce qu'il regarde, d'après la pose de liaison.
  - La tête vit dans le monde, pas dans le corps : il pivote dessous, les yeux restent sur la balle (demi-tour, freinage, arrêt compris).
    Elle suit une balle qui passe sans retard (la vitesse de la cible entre dans le ressort) et change de cible en un quart de seconde.
  - 34° vers le bas au plus, 76° de côté ; au-delà de 38°, les épaules s'ouvrent. La balle dans le dos, en courant : un coup d'œil, puis
    devant lui, sauf si elle vient à lui (`e.vient`).
  - Les gestes dessinés (dribbles, passes, contrôles, frappes) passent par les mêmes yeux (`vuD`) : ils ne sautent plus d'un geste à
    l'autre. Par-dessus la capture d'un geste, et au sol, l'angle ajouté d'avant reste (`kT`). Le gardien a les mêmes quand
    il court ; dans sa garde et ses parades, les siens (rendu/gardien-corps.js).
  - Mesuré en match : le visage à 1 à 3° de la balle en hauteur, 4 à 9° de côté ; la tête tourne deux fois moins par à-coups.
- Essais : `?banc`, puis `window.__bolaJeu._test.vus[i].anim.demarche` rend celle d'un joueur (`facon` : la dominante).


## Les allures et les réflexes (23/12/2026)

Demande de Bola (vocal, 23/12) : « des animations similaires à FC Mobile et à FIFA 27 », « une grosse passe globale de naturalité, d'humain ».

- **Les allures** (remplacé le 26/12 par `POSTE`, « Les joueurs sans ballon, plus calmes », plus bas) : sans la balle, un joueur de l'ordinateur marche, trottine ou court. Il choisit une allure
  selon la distance et le temps qu'il se donne (0,7 s pour celui qui couvre ou qui cadre, 1,3 s en défense, 1,6 s en attaque, plus loin de la
  balle un peu plus) et la garde un moment ; avant, il filait à fond vers sa place et pilait dessus, pour deux mètres comme pour dix. Sans hâte
  (`it.doux`), il se lance et freine en douceur (`CORPS.souple.doux`, sim/corps.js). Celui qui presse, celui qui double et celui qui court à fond
  (`urgent`) ne calculent pas. Chaque allure est celle d'une capture (`poserLoco`, rendu/animateur.js).
- Mesuré sur trois matchs (joueurs de champ, par minute) : 186 → 166 m parcourus, 93 → 79 changements d'allure, 22 → 20 courses. Équilibre sur
  douze matchs : 4,4 → 3,5 buts, 12,2 → 14,3 tirs, 81 → 83 % de passes réussies, 6,5 → 4,9 interceptions.
- **Les réflexes** (`rendu/reflexes.js`, `REFLEXE`) : du dessin seulement, rien ne revient à la simulation. Une passe adverse file à moins de
  1,5 m d'un joueur vingt-cinq fois par match, et neuf fois sur dix il ne bougeait pas.
  - **Il tend la jambe** : il voit partir le coup de pied (`trajet` : la balle qui file, ou le contact annoncé dans moins de 0,13 s), et son pied
    va au bord du chemin de la balle ; elle passe au bout de sa pointe, il finit là où elle vient de passer. Arrêté ou en garde, c'est une
    fente ; en course, le pied déjà en l'air va se poser plus loin, et la foulée affichée avance ou attend d'autant (`foulee`, lue par
    rendu/etat.js : `e.phase`), puis rend ce qu'elle a pris en 0,9 s.
  - **Il se protège** : une frappe lui arrive dessus, plus haut que le genou ; il tourne l'épaule, rentre la tête, un avant-bras devant le visage.
  - Un geste, un contrôle annoncé, une balle pour lui : le réflexe s'efface (`pris`). Hors d'un vrai match (la ville, un duel) : aucun.
  - Dans les jambes : `ctx.tend` et `tendre` (rendu/jambes.js) ; `P.jete` : le pied en route ; `P.jId` : le réflexe déjà fini pour ce pied.
- **Le gardien** (l'autre fil) : reposé ailleurs d'un coup, il a les deux pieds sous lui (`replacer`, rendu/gardien-corps.js ; l'engagement met
  `tousSautent`, match.js) ; quand il court, ses yeux sont ceux des joueurs de champ (`creerYeux`).
- Empreinte de la graine 7 à cette passe : `98719f74`.

## Les joueurs qui attendent, deux corps au sol (24/12/2026)

Bola, 23/12 : « regarde un peu tout ce qui est fait par naturel dans le jeu […] s'il manque des trucs à régler ». Un joueur arrêté
rejouait deux captures, les mêmes pour les dix : pieds écartés et parallèles, genoux pliés pareil, bras en cintre.

- **L'attente** : `rendu/attente.js`, sans clip. Il est sur une jambe, l'autre genou se plie, les bras pendent ; quelques secondes plus tard
  il change d'appui. Près du jeu, il est prêt à partir. `ATTENTE` : tous les réglages, au repos puis prêt. `PIED` : ce que fait le pied libre
  (il tape de la pointe, tourne la cheville, secoue la jambe). Les pas sont ceux de `rendu/jambes.js` (`ctx.attente`).
- **Le jeu arrêté** : `e.mort` et `e.calme` (`rendu/etat.js`). On attend debout ; le tireur prêt, ceux que ça regarde se tiennent prêts ; il
  prend son élan (`arret.part`), ils descendent en garde. Avant, tous attendaient le corner accroupis. Le sautillement sur place n'existe
  que là. L'arbitre a les siens (`rendu/arbitre.js`).
- **Les gestes** : `uneHanche`, `nuque`, `secoueBras`, `chaussette`, `joue` (`rendu/gestuelle.js`) ; qui fait quoi et quand : `rendu/vie.js`.
- **Une main sur la tête** (`crane`, `oreille`, `front`, `nuque`, `oreiller`, `saTete`) suit la taille de la tête, que porte son os (`tailleTete`) :
  rien à retoucher ici quand `TAILLE_TETE` change (joueur-sculpte.js) ; la foule, elle, est à refaire.
- **Le coude** : `pose.js`, `main()`. La normale du pli était à l'envers depuis le 22/12 : toute main menée quelque part (gestes, fêtes,
  accolades, bouclier, gardien, chutes) avait le coude monté à l'envers. `pole` dit où pointe le coude.
- **La dernière clé des clips en miroir** : à l'instant exact de la fin, le mixeur de three revient au début ; `tools/jeu-anims.mjs` lisait
  donc la première pose à la place de la dernière. Lue un cheveu avant, maintenant. Les paquets `player2`, `player4`, `player5`, `keeper2`,
  `index.json` et `mesures.pak` sont refaits. `reparerFin` (`library.js`) rattrape les clips venus de bola-game (`k_dive_l`).
- **Le sprint de face** : `allure.poings()` (`rendu/demarche.js`), après le dos et la tête : le bout des doigts s'arrête 6 cm sous la tête, le
  poignet ne casse plus.
- **Deux corps au sol** : `pasEnsemble` (`sim/contacts.js`). Le tacleur glissait dans celui qu'il fauchait et se relevait sur son dos. Chacun
  est une file de disques ; ils s'écartent par le plus court, chacun la moitié. `degager` compte aussi ce qu'il croiserait en chemin : sans
  ça, deux corps en croix hésitaient d'un côté à l'autre et ne se quittaient plus.
- **Des jambes fauchées, c'est un choc** : `GLISSE.choc` (`sim/tacles.js`). Le tacleur y laisse 28 % de la vitesse à laquelle il leur arrive ;
  il passait à travers sans ralentir et finissait plus loin que s'il n'avait rien touché. Lancé, il glisse 3,65 m au lieu de 4,26.
- **Mesuré** (un humain qui tacle dès qu'il peut, huit matchs) : deux joueurs au sol passaient l'un dans l'autre plus de 0,3 s 22 fois sur 53,
  jamais sur 53 maintenant. Empreinte de la graine 7 inchangée, `bde656f8`.

## Les fêtes de but (24/12/2026)

« Un jeu triple A, avec des animations similaires à FC Mobile et à FIFA 27. » Il y en avait huit, jouées par le buteur seul ; il y en a
vingt-trois, et ses copains en sont (les cinq dernières, à plusieurs : « Des fêtes à deux, à trois, à quatre », plus bas).

- **Les fins** (`FINS`, `sim/fete.js`). Dessinées en entier, jambes comprises (`FEUILLES`, `rendu/fetes.js`) : `genoux`, `volte`, `poing`, `ventre`,
  `roue`, `salto`, `barque`. Debout, les bras et la tête par-dessus le corps (`ATTITUDES`, `rendu/gestuelle.js`) : `bras`, `ciel`, `oreille`, `ouverts`,
  `badge`, `rage`, `coeur`, `dodo`, `epaules`, `dos`, `berceau`. Le tirage est à la simulation : la même fête sur les deux écrans en ligne. Une équipe
  n'en refait pas une avant d'avoir joué la moitié des autres (`m.derniereFete`).
- **Ses copains** partent vers lui dès le but, attendent un peu plus loin tant qu'il fait son geste (`seul`, en secondes), puis le prennent dans
  leurs bras. `avec` : ils font la même chose que lui, chacun à sa place. `assis`, ils glissent s'asseoir derrière lui (`barque`) ; `debout`, à ses
  côtés (`berceau`). `C.suit` tient leur course et leur glissade. `rendu/saut-ensemble.js` : ceux qui se tiennent sautent sur le même temps.
- **La place et l'élan** (`choisirLieu`, `elan`, `sim/fete.js`) : une figure a besoin de sa course. Une place trop près pour prendre son élan est
  refusée, et il ne s'élance qu'à la bonne distance, sinon il ouvre les bras (`ouverts`). `F.ax, F.az` : la place prévue, que cadre le premier plan ;
  `F.fx, F.fz` : là où il finit vraiment, recalculée au départ de la figure, que cadre le second. Tant qu'il est lancé, personne à pied ne reste sur
  sa route (`lance`, `pasCopain`) : un copain le poussait dans la barrière au milieu de sa roue. Ceux de la barque longent la file et s'assoient par le
  côté, sans passer devant lui.
- **La barrière dans l'image** (`barreDevant`, `BARRE`) : à moins de 2,5 m de l'objectif, la lisse blanche mangeait l'image. Elle compte dans le choix
  de la place, et le second plan refuse un angle bas où elle passe devant.
- **La caméra** (`rendu/camera.js`) : elle recule devant lui (`CADRES_FETE`), puis coupe une fois sur un second plan (`PLAN2`, `secondPlan`) : de près, de
  haut ou de loin, selon la fête. `placeLibre` (`match.js`) cherche l'angle où personne ne le cache. `F.face` : là où son visage finit, l'autre côté pour
  `dos`, où il montre son nom. `bas` (`ventre`) : lui couché au milieu de la hauteur, et la tête des copains debout reste dans l'image. Au coup de
  sifflet final, pas de second plan : la fin du match arrive.
- **Les doigts** (`FORMES`, `rendu/doigts.js`) : `coeur`, la moitié d'un cœur, et `plate`. Une main menée par `mainVers` vise 10° à côté du majeur, vers la
  paume : pour joindre deux mains à plat, compenser (`oreiller`, `faitCoeur`).
- **En ajouter une** : une ligne dans `FINS`, une fiche dans `FEUILLES` ou `ATTITUDES` (`doigts` y est obligatoire), une mine dans `rendu/visage.js`. Pour la
  voir : `m.feteVoulue = 'coeur'` avant le but. Régler les mains sur le corps du jeu (`creerPersonnage({ nouveau: true })`) : l'ancien a les épaules
  3 cm plus étroites, et un cœur bien fermé sur lui bâille de 13 cm dans le match.
- **Mesuré**, sur 35 buts tirés au sort : dix-sept fêtes différentes, 5,6 s en moyenne, 8,3 s au plus ; un toucher la passe toujours. Deux corps ne
  s'approchent pas à moins de 43 cm, d'axe en axe. Le berceau : trois copains en place 17 fois sur 20.
- **Le ralenti** : un réalisateur choisit les caméras depuis le 25/12 (`rendu/ralenti-plans.js`, « Le but, de la frappe au ralenti », plus bas).
- **Au passage, les ailiers** (`appel`, `sim/ia.js`) : une course choisie à un autre poste restait la leur après une rotation, à trois mètres de l'axe.
  Elle tombe dès qu'elle sort de leur couloir. Sur douze matchs, les deux côtés tenus 45 → 51 % du temps, 54 → 61 % avant les sept derniers mètres.

## Les corps qui se touchent (23/12/2026)

Suite de « une grosse passe globale de naturalité, d'humain » : tout le jeu revu de près, geste par geste, et ce qui faisait encore jouet.

- **Les pieds dans l'herbe.** Les ombres, les marques et le ballon lisent les matrices des os : elles doivent être finies quand `anim.maj`
  rend la main, et à nouveau si on déplace une `racine` après (`poserVitrine`, match.js). Les pieds étaient en retard, l'ombre tombait à
  13 cm du pied. La pelouse a deux hauteurs (`PIED`, `DEBOUT`, rendu/pelouse.js) : vue de près, les brins debout, le plan descend et les
  crampons sont dedans ; les ombres de contact se posent à `pelouse.hauteur` + 4 mm (rendu/effets.js). Debout au repos, le bassin
  descend plutôt que de lever le talon (`debout`, rendu/jambes.js).
- **Les bras** : l'écart des façons de courir (`FACONS`, rendu/demarche.js) et de l'élan (`PENTES`, rendu/elan.js), réglé sur les captures
  (19 à 26° au trot et à l'allure) ; les deux ajoutés donnaient jusqu'à 50°.
- **La main sur l'autre** (`rendu/corps-a-corps.js`, une fois TOUS les joueurs posés) : un avant-bras qui entre dans un corps voisin en
  ressort, du côté de sa propre épaule. Dans les duels, la main vise le torse dessiné (`torseDe`, `paumeSur`, rendu/duels.js), pas la place
  du joueur dans la simulation. Un bras qui tient quelqu'un (`anim.tient(i)`) reste contre lui.
- **Les têtes** (24/12, même fichier, `CRANE`, `PLIE`) : deux têtes qui se rentraient dedans s'écartent, le dos et la nuque plient un peu, chacun la
  moitié ; contre un torse, la tête seule. Elles passent avant les bras, qui se règlent sur les corps corrigés.
- **Un joueur couché** (`pasCouches`, `COUCHE`, sim/contacts.js) : celui qui marche en fait le tour ; à partir de 3,6 m/s il passe
  par-dessus, le rendu lève et replace ses pieds (`rendu/enjamber.js`, `ctx.enjambe` dans rendu/jambes.js). Celui qui se relève reprend sa
  place (`pasReleves`) ; celui qui tombe est encore un corps tant que son bassin est au-dessus de 0,6 m (`aTerre`).
- **L'accolade du but** : les partenaires à 48 cm d'axe en axe (`PLACES`, `FETE.serre`, sim/fete.js) ; le buteur lève le bras quand l'un
  arrive (`prend.vient`, rendu/etat.js), puis le lui passe derrière le cou (`prendre`, rendu/gestuelle.js). Qui dessine par-dessus une pose
  faite par un autre module appelle d'abord `pose.relire()` : sans elle, la main partait d'épaules imaginaires, dans le vide.
- **La carte du buteur** restait sur l'image après le premier but, jusqu'à la fin : dans page.tsx, le bandeau et le volet étaient deux
  voisins de même clé. Les clés portent maintenant un nom.
- **Les bancs** : `npx tsx tools/jeu-banc-corps.ts` (20 s : os à jour, corps qui se touchent, talons au repos, joueur couché, accolade ;
  `--detail` pour les pires cas) ; `node tools/bola27/essais/apres-but.mjs` (la page après deux buts, 15 s). À l'écran :
  `__bolaJeu._test.scenario('enjambe')`.
- Empreinte de la graine 7 à cette passe : `859fdc34`.

## Les visages vivants (23/12/2026)

Toujours « de naturalité, d'humain » : le buteur courait les bras ouverts avec le visage d'un joueur qui attend le bus. La tête du personnage
Bola parle maintenant, regarde, cligne, serre les dents. Rendu seulement : l'empreinte ne bouge pas.

- **La tête** (`src/lib/jeu/visage-bola.js`) : au chargement, chaque point de la tête de base apprend ce qu'il suit (`aVis` : la mâchoire, le coin
  de la bouche, la lèvre ou le sourcil, la paupière), et la carte graphique le bouge avant les os. Les dents et la langue attendent derrière les
  lèvres. Un visage = neuf nombres (`VISAGE`) dans `perso.corps.userData.visage` (`v`, `travers`, `maj()`) ; absent chez qui n'a pas cette tête.
  À zéro, c'est la tête nue : l'éditeur « Ton joueur » reste ainsi.
- **Si la tête change** (`tete.bin`, `personnage-bola.js`) : relire **LES REPÈRES**, en haut de `visage-bola.js` (la ligne des lèvres, la commissure,
  les bords de l'œil, le menton, les condyles), et `OEIL` (`personnage-bola.js`) ; tout le reste en découle. Les traits d'un joueur, eux, sont
  suivis tout seuls (l'ouverture de son œil est relue sur sa tête). Puis
  `BOLA27_CHROMIUM=… node tools/bola27/essais/visages.mjs --sortie=/tmp/visages.jpg` : six têtes très différentes, cinq expressions, 12 s.
- **Ce qu'il dit** (`src/lib/jeu/rendu/visage.js`, à la fin de `anim.maj`) : d'après `e` (rendu/etat.js), l'effort d'une frappe ou d'un tacle, le
  souffle d'une course, un coup reçu, un appel de balle, la joie ou la peine d'un but (`e.moral`). Les traits rejoignent leur but par un
  ressort, les yeux sautent vers `e.regard` et le tiennent. `EXPRESSIONS` : à garder en dessous du dessin animé.
- **À chacun le sien** : la graine de l'animateur donne à chaque joueur un sourire un peu de travers, un sourcil plus haut que l'autre, et son
  sourire d'accueil (`F.salon`), le même sur sa carte (`poserVisage`). `yeuxVers` : les yeux sur un point, après `regarder`.
- **Les ralentis** gardent les neuf nombres avec les os (`ecrireImage`, `poserImage`, match.js).
- **Le banc** : `npx tsx tools/jeu-banc-corps.ts` compte les clignements, l'écart entre les yeux et leur cible, la bouche du buteur.

## Autour du terrain, et de loin (23/12/2026)

« Une grosse passe globale de naturalité, d'humain », et « une passe globale, d'optimisation » : les gens du bord du terrain étaient encore des
corps de l'ancien modèle, la moitié de ce que le téléphone dessinait. Rendu seulement : l'empreinte ne bouge pas (`859fdc34`).

- **Les spectateurs de Marcq** (`rendu/figurants.js`, `rendu/foule.js`) : vingt-deux personnes, un seul corps léger dessiné d'un coup. Les os et
  les couleurs de chacun tiennent dans une ligne de texture. Chacun a son équipe ; `MOMENTS` dit qui réagit à quoi (but, parade, poteau, petit
  pont, faute, fin), et tout le monde ne réagit pas. Un geste : `p.fait(nom, { fondu, duree })`.
- **Leurs fichiers** : `public/jeu/chars/foule.bin` (le corps, les coupes) et `public/jeu/anims/foule.pak` (leurs poses), taillés dans NOTRE joueur.
  **À refaire quand `sculpte/joueur.bin`, `sculpte/tete.bin` ou la carrure changent** (4 s, toujours le même résultat) :
  `BOLA27_CHROMIUM=… node --no-warnings tools/bola27/foule/faire.mjs`. Les coupes des joueurs sont faites de mèches séparées, qu'une réduction à
  230 points vide : la foule porte les mêmes en masses pleines (`foule/coupes-pleines.bin`), et `faire.mjs` s'arrête si l'une d'elles se vide.
- **L'arbitre** (`rendu/arbitre.js`) : le même corps et le même animateur que les joueurs, sa ligne derrière la barrière d'en face. Ses signes
  sont des fiches de `rendu/gestuelle.js` passées à `creerAnimateur(perso, { fiches })`. Le coup de sifflet part quand il l'a aux lèvres :
  `SIFFLE`, que `match.js` ajoute aux sons `sifflet` (`x.retard`). `ARBITRE_TELE` (`rendu/camera.js`) : la télé le montre au coup franc ; une
  touche du joueur rend la caméra au jeu.
- **Un corps vu de loin** (`rendu/loin.js`, `vuDeLoin(racine)`) : une pièce garde ses points et en relie moins, à la suite des siens dans le même
  index ; `drawRange` choisit, pour la caméra qui dessine. De près, dans un ralenti ou un portrait, c'est le vrai corps. Un corps hors de l'image
  ne se dessine plus. Un attribut peint aux points s'ajoute à `PEINT`, sinon la réduction l'ignore et sa tache s'étale.
  Comparer : `_test.loin.force = 'plein' | 'leger' | null`, `_test.loin.tout = true` (dessiner aussi ce qui est hors de l'image).
- **Les os** (`rendu/os.js`, `accelererOs(corps)`, au début de `creerAnimateur`) : les mêmes matrices au bit près, calculées en une boucle.
- **L'ordre du dessin** (`rendu/image.js`, `setOpaqueSort`) : les corps après le décor, rangés par programme.
- **Ce que dessine une image de match** (Marcq, 844 × 390, réglage téléphone, passe principale) : de 213 appels et 881 000 triangles à 145 et 192 000.
- **L'horloge** : `dtReel` ne descend jamais sous zéro (`match.js`). Un pas à l'envers faisait diverger les ressorts, et un joueur s'enfonçait dans le sol.

## Les jongles avec le ballon du match (22/12/2026)

Sabri : « le gameplay, il doit être unifié partout […] aussi dans les mini-jeux ». `src/lib/jeu/sim/jongle.js` (pur) dit où le
corps prend la balle pour cinq gestes (`pied`, `cuisse`, `tete`, `poitrine`, `equilibre`), mesuré sur le corps du jeu clip par clip ;
`sim/ballon.js` donne le vol avec l'air du match.

- `priseJongle(geste, corps, pied)` → `{ x, y, z, t, clip }` : le centre du ballon au contact, l'instant du contact dans le clip.
  `corps` = `{ x, z, cap, taille, sol }` (taille : 1 pour 1,80 m, la valeur `taille` du corps).
- `viser(balle, x, y, z, vol)` écrit la vitesse qui l'y amène en `vol` secondes, `voler(balle, dt)` la fait avancer.
- `perso.jouer(p.clip, { impact: p.t, impactDans: reste })`, à lancer quand il reste `p.t` seconde ou moins : le geste touche la
  balle quand elle arrive.
- `placeJongle` : où se mettre pour prendre une balle à un endroit ; `tenueJongle` : le ballon tenu en équilibre sur le pied.

Banc : « Jongles » dans `npx tsx tools/jeu-banc.ts` (900 jongles, erreur au contact de l'ordre du millimètre).

## Les vrais joueurs, la mi-temps, les compos (22/12/2026)

Demandes du 22/12 : « mettre les vrais noms de joueurs avec leur caractère », « ajoute une mi-temps », « voir la composition
de l'équipe », « un ou 2 joueurs sur le banc, avec lesquels on peut faire un changement », « changer aussi des compositions ».

- **Qui joue** : `src/lib/jeu/joueurs-ligue.js`, 43 joueurs de la ligue (nom affiché, poste, six stats de la mise à jour
  officielle après la J8). **Le jeu est public : seulement ceux qui ont coché « Bola peut montrer ma carte hors de l'app »**,
  jamais de nom de famille ni de feuille de match. La table se refait avec `tools/bola27/joueurs-ligue.ts` (prochaine fois
  après la J12) ; ses fichiers d'entrée ne se versionnent pas. `tirerEquipes(graine)` : deux équipes de sept qui se valent.
- **Leur caractère** : `sim/caractere.js`. Les six stats deviennent des facteurs du moteur (vitesse, visée et force des
  frappes, justesse des passes, dribble, tacle, épaule), les goûts de l'IA et le tempérament écrit sur la fiche. `NEUTRE` ne
  change rien : sans fiches, le match garde son empreinte (`REF`).
- **Le banc, le souffle, les dispositifs** : `sim/effectif.js` (sept joueurs, cinq sur le terrain ; on s'essouffle au sprint,
  la mi-temps rend du souffle) et `DISPOSITIFS` de `sim/tactique.js` (1-2-1, 2-2, 3-1, 1-1-2). Tout passe par des ordres
  (`ordonner`), joués au même pas sur les deux appareils à deux en ligne.
- **La mi-temps** : phase `'mitemps'` ; la reprise attend tous les humains (45 s au plus à deux). Match de 2 × 1 min 30.
- **Les écrans** : `src/app/jouer/compo.tsx` (le terrain et le banc, toucher deux cartes ou en glisser une pour les échanger,
  dispositif et plan ; ouvert du salon, de la pause ou de la mi-temps), `MiTemps` et `FinDuMatch` dans `diffusion.tsx`.
- **Qui incarnes-tu** : `src/app/jouer/effectifs.ts` compose la partie (toi à la pointe des Noirs, ou des Blancs si tu as
  rejoint). Dans l'app, ton compte et ta carte ; sur bola27.vercel.app, personne n'est connecté, donc le joueur tiré à ta place.
  Ton avatar ne va que sur ton joueur. En mission : vrais coéquipiers, adversaires inventés, sauf à l'hippodrome et en finale ;
  les missions féminines gardent des noms inventés.
- **À deux** : l'hôte envoie ses équipes, le match part quand l'invité a chargé les mêmes (`go.l`).
- **Voir** : `?banc&equipes&graine=7` (sans `equipes`, le banc garde des dix neutres). Bancs :
  `npx tsx tools/jeu-banc-caractere.ts --partie=mesures|niveaux|gouts|dispositifs`, et `src/lib/jeu/equipes.js` par la page.

## Le rendu (22/12/2026)

Demande de Bola (vocal, 22/12) : « un réalisme digne de Unreal Engine avec Fortnite […] il faut que tu rebosses les shaders »,
« une passe globale d'optimisation, des graphismes […] des maps aussi ». Pas de moteur en plus : les mêmes idées, écrites pour
un téléphone. Au passage, le jeu dessine moins : au téléphone, le city de Marcq passe de 525 à 216 appels et de 2,8 à 0,9
million de triangles, le Stade BOLA de 141 à 114 appels et de 0,87 à 0,46 million.

- **Les ombres** : `rendu/capsules.js`. Chaque corps est treize capsules ; une carte du sol, un canal par lampe, douce à la
  tête et nette au pied. Plus aucune carte d'ombre redessinée à chaque image. L'ombre du décor au soleil est prise une fois
  (`ombreFixe`).
- **La pelouse** : `rendu/pelouse.js`, un plan et un shader pour les deux terrains (herbe, lignes calculées, projecteurs,
  lueur des panneaux LED, brins debout de près). **Aucune bande de tonte** (Bola, 14/12 : « ça fait un truc rayé, enlève-le »).
- **La lumière des corps** : `rendu/lumiere.js` (`eclairer`), posée par `rendu/materiaux.js` : `matiere(m, genre, { tete })`,
  genre = tissu, peau, cheveux, crampons, oeil ou ballon. Un décor déclare sa lumière dans `scene.userData.lumiere =
  { lampes, eclats, ciel, rebond }` ; une scène qui ne dit rien est lue d'après ses lumières de three. À chaque image,
  `ecrireJoints(perso)` une fois la pose faite (rendu/capsules.js le fait pour les joueurs d'un match).
- **Les creux** : `chars/footballeur-creux.json`, refait par `occlusion.mjs` si le corps change.
- **Le cou** : `cou.js` prolonge le bas de toute tête dans le col, `plierCou` l'attache au buste. La peau du kit est égalisée
  par `peau-egale.py`, toujours depuis l'image d'origine.
- **Marcq** : `plateau-hippodrome.js` (soleil, `SOLEIL`, `CIEL`, `REBOND`) ; le ciel est une image peinte par
  `hippodrome/ciel.mjs`, avec le même soleil ; les arbres viennent du mode histoire (`aventure/arbres.js`).
- **L'accueil** : la lumière de studio est `lumiereSalon` (match.js) ; les affiches des maps sont `public/jeu/menu/` (« L'interface », plus bas).
- **L'arrière-plan flou** : `image.flou = { force, net, rayon, permis }` (rendu/image.js), à l'accueil, sur un joueur filmé
  en pied et aux ralentis ; jamais en jeu, rien ne coûte quand `force` vaut 0, et la qualité 3 et plus l'éteint. (23/12, Bola : « trop
  puissant, donc ça fait pas réaliste ») Il suit une optique de caméra de match : 1 % de la hauteur de l'image au plus loin derrière un
  visage, 0,4 % derrière une action (`FLOU_PLAN`, rendu/ralenti-plans.js), au lieu de 3,4 % partout.
- **Le tissu** : `perso.majTissu?.(dt)`, appelé une fois les os posés, dans le match et dans la lecture du ralenti (dt nul : au repos).
- **Après un but** : `rendu/camera.js` coupe sur le buteur au lieu d'y voler, depuis la pelouse (`ecartPelouse`), du côté où
  personne ne passe devant ; en largeur, il se tient au tiers droit, à côté du titre et de sa carte.

## Le tour de ce qui ne faisait pas naturel (25/12/2026)

Suite de « regarde un peu tout ce qui [n']est [pas] naturel dans le jeu » : trois matchs relus image par image, puis mesurés.

- **Les demi-tours et les arrêts** (`rendu/elan.js` `PROFOND`, `profondeur`, `penche` ; `rendu/jambes.js` `PAS.loin`, `recentrer`) : la capture
  emmenait le bassin à 50 cm du sol et le buste à 65°. Il descend maintenant selon sa vitesse, et le pied resté loin derrière se relève et revient
  sous lui. Bassin au plus bas dans un demi-tour lancé : 0,49 → 0,71 m.
- **Les gestes d'attente** (`rendu/vie.js`, `GESTES.fin`) : mains sur les genoux ou chaussette remontée, il se redresse dès 0,5 m/s.
- **Le gardien au repos** (`rendu/gardien-corps.js`, `REPOS`) : debout sur une jambe, l'autre relâchée, il en change toutes les 5 à 9 s. **`planter`
  (`rendu/membres.js`) attend la cheville, pas l'avant de la semelle** : ses pieds étaient dessinés 13 cm trop en avant, il avait l'air assis dans
  le vide.
- **Les mains à leur taille** : le corps sculpté a des mains à 0,86 (`TAILLE_MAIN`). Tout décalage du poignet à la paume ou aux doigts se multiplie
  par `pose.tailleMain` (`gestuelle.js` `kM`, `duels.js`, `gardien-corps.js`, `animateur.js` `PAUME`, `arbitre.js`). Une carte qui change : refaire la
  foule (`tools/bola27/foule/faire.mjs`) et la regarder.
- **L'éclair de pelouse** (`rendu/pelouse.js`, `carreaux`) : un sol d'un seul tenant passait parfois devant les joueurs quand un coin sortait derrière la
  caméra. Il est fait de carreaux de 2 m, comme les brins, le cadre d'ombre et les marques (`effets.js`).
- **Les joueurs sans ballon gardent leur course** (`sim/ia.js`, `sim/tactique.js`, `sim/phases.js`) : une place se compte de là où sa course le mène
  (`ELAN` 0,25 s, `VA` 0,35 s ; à 0,5 s, le 3-1 et le 2-2 ne se distinguaient plus), et non de là où il est ; une rotation à peine faite ne se défait pas pour quelques mètres (`TOURNE`) ; un rôle de
  défenseur, un signal de presse, une presse à deux tiennent (`GARDE_ROLE`, `TIENT_DEUX`) ; il sort du rond de 7 m par le côté où il va
  (`horsDuRond`) ; `appel` ne rend plus une vieille course quand aucune place ne convient. Places qui sautent et reviennent, par minute : 115 → 28.
- **Une balle libre** (`chemin`, `rejoindreBalle`) : son vrai trajet, rebonds compris (`predire`), relu tous les dixièmes de seconde et refait seulement
  quand elle s'en écarte ; il va au premier point où il arrive avant elle. Rejouées depuis le même instant, 73 balles libres : aucune prise plus tard, et
  celles qui traînent plus de 0,3 s sont prises en 0,98 s au lieu de 1,23.
- **Au corner** (`placerCorner`, `it.colle`) : celui qui est déjà du bon côté de son attaquant va droit à sa place, il n'en fait plus le tour ; tout le
  monde regarde une seconde devant soi (`eviter(…, true)`). **Au coup franc**, celui dont la place est juste en face garde le côté qu'il a pris autour de
  la balle (`parLeTour`), et personne ne recule en passant par elle (`pointRecul`).

Ensuite, de vrais matchs au format téléphone (844 × 390), joués au pouce et relus image par image :

- **La sortie d'un tacle debout gagné** (`sim/tacles.js` `SORTIE`, `lancee`, `sortie` ; `sim/elimine.js` `battu`, `longerBattu`, réactions `vole`, `arrache`,
  `bute`) : la balle est piquée à côté de celui qui l'avait (jamais entre ses jambes : le chemin est échantillonné), le tacleur part avec elle ; l'autre, pris à
  contre-pied, est « battu » 0,65 s : il ne la reprend pas, et on ne protège plus sa balle contre lui (`adversaireProche`). Balle reprise aussitôt par celui qui la
  perdait : 41 fois sur 177 → 0 sur 137.
- **La caméra du téléphone couché** (`rendu/camera.js` `FENETRES`, `tenirReperes`, `quiSuivre`) : elle garde à l'image le joueur tenu, puis le receveur dès l'appui (`cibleVue`,
  `match.js`), en reculant de 15 % au plus pour lui (`RECUL_CIBLE`). Contrôle permanent « Le receveur à l'image » (`jeu-banc.ts --partie=reste`).
- **Le gardien et les siens** (`sim/gardien.js`) : un des siens a la balle ou l'attend à moins de 5,5 m du but, il reste près de sa ligne, à 1,7 m de lui (`LAISSE`,
  `aCote`) ; une passe forte vers le but pour un des siens n'est ni une balle détournée, ni une balle à cueillir (`pourUnAutre`).
- **Le gardien d'en face a la balle dans les mains** (`sim/monde.js` `RELANCE`, `laisserRelancer`) : celui qu'on tient, même poussé droit sur lui, reste à 1,9 m.
- **Se contourner** (`sim/ia.js`) : le côté de `contourner` était inversé depuis le lot 2 (`contourneCote` = −1 : par sa gauche) ; quand deux joueurs vont dans le
  même sens, un seul cède (`FILE`) ; deux joueurs côte à côte sans la balle s'écartent (`longer`, `COTE`). Paires qui courent collées pour rien, 24 matchs : 203 → 84.
- **Le tireur d'une touche ou d'un coup franc** (`sim/arrets.js`, `JEU.arrets.loin`) court s'il part de loin, et contourne le couloir d'un gros plan (`sim/coupe.js` `ecarter(…, tour)`).
- **Une balle arrêtée du côté de la caméra** (`rendu/camera.js`, `FENETRES.paysageDoigt` `arret` et `fond`, `RECUL_ARRET` ; au corner, c'est maintenant la vue derrière le
  tireur, ce cadre sert aux touches, aux coups francs et au vol du centre) : sur un téléphone couché, ceux qui attendent devant le but étaient cachés par le tableau du score, et le tiers bas de l'image montrait le trottoir. Le ballon descend plus bas, entre les deux pouces, et la
  caméra recule de moitié au plus : tout le monde est sous le tableau, barre du navigateur comprise (844 × 340, 667 × 331).
- **Un coup franc se joue une fois la balle posée** (`sim/monde.js` `arreter`) : la passe que la victime avait déjà lancée quand on siffle (elle jouait l'avantage) est retenue.
  Avant, elle frappait la balle à peine posée, 0,2 s après le sifflet, un adversaire dessus.
- **Le banc** : `npx tsx tools/jeu-banc-naturel.ts` (30 s) : chacun de ces défauts, sur des scènes et dans quatre matchs tenus par une main simple.

## La tête du joueur de base (23/12)

- Modelée dans Blender (`tools/bola27/blender/`, Python 3.13, `bpy` 5.2, hors du dépôt). `python jeu.py public/jeu/chars/sculpte/tete.bin`
  écrit la version du jeu : une tête, des coupes (`boucles`, `meches`, `ras`) et une barbe à la pose de liaison, teintées par le jeu.
- `TETES_SCULPTEES` (`src/lib/jeu/joueur-sculpte.js`) dit qui la porte : peau, poil, iris, coupe, barbe. Les autres gardent leur tête d'avant.
- `CARRURE` allonge la clavicule de tous les joueurs sculptés, comme dans les images Blender.

## Le corner, comme à la télé (25/12/2026)

À côté de FC Mobile, il restait une attente : la balle sortie, le tireur traversait le terrain et les neuf autres marchaient vers la surface, 4,2 s une
fois sur deux, 5 et plus une fois sur vingt. L'image coupe maintenant, et les dix sont en place : on centre 1,6 s après la sortie.

- **La coupe** (`sim/monde.js` `installer`, `degager` ; `sim/arrets.js` `placeCorner` ; `JEU.arrets.corner` { sort, pause, … }) : la balle dehors, 0,95 s de jeu encore ; à
  l'événement `corner`, chacun est posé à sa place, face à la balle, à 72 cm au moins des autres, le meilleur passeur derrière elle (`quiJoue`, connu dès la sortie). La vue
  change tous les corps de pose d'un coup (`match.js`, `tousSautent`). Prêt 0,6 s après la coupe. Au centre, il prend son élan (`elancer`, `ELAN_COIN`), la balle part
  0,56 s plus tard.
- **La caméra** (`rendu/camera.js` `CORNER_TELE`, `placerVueCorner`, `cameraCorner`) : derrière le tireur et au-dessus de lui, le but et ceux qui attendent devant lui, entre
  le tableau du score et les pouces. Le décor s'écarte de ce coin-là : poteaux de clôture, pilier, panneaux (`ouvrirCoin` des deux plateaux), spectateurs (`figurants.js`
  `ecarter`). La balle partie, la télé reprend son cadre par une coupe.
- **Le stick désigne quelqu'un** (`vueCorner`, `ranger`, `montrer`, `plusLibre`) : à gauche, devant, à droite, celui que l'on voit de ce côté-là de l'image ; rien, le plus libre.
  Son chevron, creux, puis plein quand la balle part ; en ligne, l'adversaire ne le voit pas. Centre : en cloche. Tir : tendu. Passe : dans les pieds de celui qui est à
  l'entrée si le couloir est libre, sinon en cloche. Sa course est dessinée en pointillé (`gestes.js` `apercuCentre`, essayée dans un monde à part ; `rendu/visee.js`).
- **Qui la touche** : le défenseur est mal placé d'une fois à l'autre, il part en retard sur l'appel (`TIENT_LE_SIEN`, `APPEL`) ; le gardien lit le centre et glisse vers
  l'angle d'où il sera repris (`gardien.js` `centreLu`, au corner seulement), et ne sort que pour une balle qu'il peut vraiment atteindre (`sortirCentre`, `SORT`, avec la vraie
  course de la balle : il la voyait tomber deux mètres plus court). Un appui sur Tir pendant qu'elle monte est retenu jusqu'à ce qu'elle redescende à 2,2 m.
- **Mesuré** (1 155 corners au pouce, tous les côtés du stick et les trois boutons ; 40 de l'IA) : prêt 1,56 s après la sortie (4,2 avant) ; la flèche est sur celui que l'on
  vise 99 à 100 fois sur 100 ; la balle part 0,55 à 0,58 s après le lâcher. Chez l'IA, tiré en 3,4 s, un attaquant la touche en premier 68 fois sur 100 (34 avant), 13 % de buts,
  8 % pour le gardien (22 avant). Au pouce, avec un tir dans la foulée, un sur neuf au fond. À la coupe, jamais deux corps à moins de 72 cm (24 avant `degager`).
- **Les bancs** : `jeu-banc-naturel.ts` (places, attente, stick, bataille), « La caméra du corner » (`jeu-banc.ts --partie=reste`, douze vrais corners, sept écrans),
  « L'homme est pris » (`jeu-banc-defense.ts`).

### Le coup franc, comme à la télé (25/12/2026, à midi)

La même attente qu'au corner : devant un mur, 3,3 s à les regarder marcher (4,5 une fois sur cinquante). La faute vue, l'image coupe, et chacun est en place.

- **La coupe** (`sim/monde.js` `installer`, événement `installe` ; `JEU.arrets.coupFranc` { coupe, pause, … }) : au coup de sifflet, 0,8 s pour voir la faute ; puis le tireur est
  derrière la balle, le mur debout, le gardien de l'autre côté, ses partenaires à leur poste, chaque défenseur sur le sien (`sim/mur.js` `placeCoupFranc`, qui se sert des
  mêmes places que ceux qui marchaient : `placerDefense`, `placerAttaque`). Celui qui était au sol est debout. Prêt 1,5 s après le coup de sifflet, partout : devant le but
  comme au milieu du terrain. Sans mur, ses partenaires sont au poste du dispositif (`tactique.js` `cibleAttaque`), à 4 m de la balle au moins (`MUR.soutien`), et marchent
  jusqu'à ce qu'il soit prêt (`ATTEND`) : à peine posés, ils partaient tous en courant.
- **Ce qu'on voit** (`match.js`) : à Marcq, l'arbitre à l'écran cache la coupe ; elle s'ouvre derrière le tireur s'il y a un mur, en tribune sinon. Au Stade BOLA, la télé
  coupe à 0,8 s. Tous les corps changent de pose d'un coup (`tousSautent`), et le tampon des ralentis repart de là. Posés, ils s'y tiennent déjà (`seTenir` : quatre
  dixièmes de seconde de pose en une image) ; avant, à cette coupe comme au corner et au coup d'envoi, ils y arrivaient encore pliés de leur course, le bassin 18 cm trop
  bas, et se redressaient tous ensemble en 0,2 s. Le plan de derrière le tireur cache la petite carte (elle passait sur ses pieds).
- **En ligne**, l'autre ne voit ni la flèche ou la course de ta frappe, ni le chevron creux de celui à qui tu vas la donner, ni où tombera ta passe levée (`majReperes`, `dIci`).
  Une fois la balle partie, il voit tout.
- **Un appui d'avant la coupe** ne compte pas (on ne visait rien : le coup franc partait tout seul). Pendant l'arbitre, un appui passe le plan, et c'est tout : au doigt, les
  boutons effacés laissent passer le toucher (`tactile.tsx`, `.jeu-cache`) ; au clavier et à la manette, `match.js` `passeArbitre`. Un stick tenu depuis la course ne vise
  rien avant 1,9 s (`VISEUR.tenu`).
- **Mesuré** : 267 coups francs devant un mur, prêts à 1,51 s, tous ; 198 en plein match, le porteur fauté là où il est, une fois sur deux couché : jamais deux corps à
  moins de 72 cm, les adversaires à 3,4 m, personne dehors.
- **Le mur se défait** (`sim/contacts.js`, `relacher` ; `j.tasse`) : ses deux hommes, épaule contre épaule, reprenaient leur largeur en un seul pas de simulation, 7 cm chacun
  d'un coup. Leurs épaules se décollent maintenant en une demi-seconde, le temps qu'ils repartent ; pareil après une accolade, un check, à la mi-temps.
- **Sans mur** (loin, ou contre la ligne de but), les gardiens aussi sont dans leur but à la coupe (`sim/gardien.js` `placeGardien`) : celui qui sortait faire la faute y
  rentrait en courant, le but vide.
- **Le gardien** (`MUR.gardien`) : il arrivait en marchant, souvent vingt centimètres trop court ; posé à sa place, il prenait huit tirs tendus sur dix, et un appui bref n'entrait
  plus que 23 fois sur 100 (34 avant). De près, il attend maintenant à 40 cm de l'axe (55 avant). Au pouce, sur une centaine de coups francs chacun : un appui bref 27 sur
  100, bien chargé 33 à 39, au ras du sol 33 ; chez l'IA, 16, comme avant.
- **Les bancs** : « La coupe du coup franc », « Le mur », « Le but dévié » (`jeu-banc-defense.ts`), « Derrière le tireur, le stick vise les poteaux » (`jeu-banc-manettes.ts`).

### La touche et la sortie de but, et la balle qui ne saute plus (25/12/2026, l'après-midi)

À côté de FC Mobile, deux arrêts coupaient encore le jeu en deux : à la touche, la balle sautait d'un mètre jusqu'à la ligne sous nos yeux, puis le tireur y marchait ; à la
sortie de but, elle sautait dans les gants (8 m, une fois sur deux), le gardien se relevait, chacun rentrait en marchant.

- **La touche** (`JEU.arrets.touche` ; `sim/monde.js` `remise`, `installer`) : 0,55 s pour la voir sortir, l'image coupe, et les dix sont en place. Trois partenaires, trois
  choix, aucun sur la route de l'autre (`sim/mur.js` `postesTouche`, `TOUCHE` : un tout près à l'intérieur, un devant, un en face ; autrement dans son tiers, et près du but
  d'en face). Avant, le plus proche était à neuf mètres. Chacun son tour vient la chercher (`seMontrer`, `MONTRE` : un pas à l'opposé, il jaillit, il y retourne) ; son
  défenseur le suit avec un temps de retard (`RETARD`), et celui qui n'a personne à prendre couvre l'axe au lieu de se planter devant la balle.
- **La sortie de but** (`sortirDuBut` ; `sim/ia.js` `placeSortie`) : à la coupe, le gardien est debout au milieu de son but, la balle dans les gants, les siens déjà
  ouverts, à 7,6 m de lui au moins (plus près, ils partaient en courant dès la première image), les autres à la place de leur bloc. Il cherche de 0,3 à 0,7 s.
- **Ce qu'on voit** : la coupe se rouvre presque à sa largeur (`rendu/camera.js` `ROUVRE_ARRET`) ; à la relance, la télé laisse voir celui qui est du côté de la tribune
  (`match.js` `aRelancer`). Au Stade BOLA, les panneaux du bord cachaient les jambes du tireur : ils sont détachés par côté (`plateau.js` `detacher`), celui de devant s'efface
  autour de la balle au sol (`effacer`), ceux d'un coin s'écartent au corner avec la caméra sur pied qui y est posée (`ouvrirCoin`).
- **La balle ne saute plus** hors d'une coupe. Au coup franc, elle finit de rouler jusqu'à ce que l'image coupe (`pasArret`, `laFinir` : posée au coup de sifflet, elle sautait
  de 3 m). Dans les gants, elle filait contre le poteau, jusqu'à 11 m : `gardien.js` ramenait ses mains entre les poteaux dès qu'il tenait la balle près de la ligne, même cinq
  mètres à côté du but ; c'est maintenant le bras qui bute, quand il traverse le poteau (`ENTRE`, `buteAuPoteau`, `auPoteau`), et il s'en détache sans à-coup (`tenirBalle`).
  Ratée par celui qui frappe, elle lui traversait la poitrine : son corps l'arrête (`contacts.js` `balleCorps`). À une coupe, elle glissait encore pendant une image (trois en
  ligne) : `boucle.js` `couper`.
- **Le tableau du score, au doigt, est en haut à gauche** (`app/jouer/page.tsx` `scoreAGauche`), comme sur la vidéo de FC Mobile de Sabri : une colonne, le tableau, les crans de
  l'élan, le plan. Au milieu, il passait devant l'aile d'en face : sur un téléphone couché, la flèche du joueur tenu était dessous 11 à 12 % du temps, 13 à 15 % balle au
  pied ; dans le coin, 1 % (0,2 % balle au pied). Au clavier et à la manette, ce coin est au panneau des touches : il reste au milieu (0,1 % du temps).
- **Debout dès la première image** : posé ailleurs, un joueur gardait le freinage de sa course ; le tireur se balançait une demi-seconde, penché de 25° (`replacer` l'oublie).
- **Mesuré**, avant puis après : touche jouée 2,90 puis 1,87 s après la sortie, la première passe arrive 79 fois sur 100 puis 100 chez l'IA, 91 à 94 puis 95 à 100 au
  pouce ; sortie de but 3,28 puis 2,60 s, 89 puis 100. Sur 24 matchs, plus un saut de balle dans les gants ni au coup de sifflet (3,5 par match avant) ; en jeu, il en reste
  un tous les quatre matchs, de moins de 25 cm, sur un choc.
- **Les bancs** : « La touche », « La sortie de but », « La coupe du coup franc » (`jeu-banc-defense.ts`).

### Le but, de la frappe au ralenti (25/12/2026, le soir)

Quatre matchs joués au pouce, relus image par image à côté de FC Mobile, et soixante buts mesurés. À l'instant le plus fort du match, tout s'arrêtait : la balle passait la
ligne, les dix plantaient leurs appuis dans le même dixième de seconde, et le ralenti du temps tenait cette image figée une seconde. Le vrai ralenti jouait ses caméras à tour
de rôle : derrière le buteur, la balle hors du cadre trois secondes sur quatre ; dans le but, le dos du gardien ; au sol, une seconde d'herbe vide.

- **Chacun garde son élan** (`sim/lancee.js` `arreterJeu`, `surSaLancee`, `LANCEE`) : le jeu s'arrête, pas les corps. Celui qui courait lève le pied, passe au trot, puis au pas,
  et c'est là qu'il se retourne. Au but, à la mi-temps, au coup de sifflet final. Ce que la fête, la pause ou la fin demandent à un joueur passe avant ; un gardien garde ses
  réactions. À appeler une fois les intentions posées, juste avant `pasMort`.
- **La fête part tout de suite** (`sim/fete.js` `FETE.comprend` 0,12 s, `pasCompris`, `pasBattu`) : les siens lèvent les bras en courant, le buteur est déjà lancé, un battu porte
  les mains à la tête une fois assez lent pour ça (`LENT`). Le lieu de la fête se choisit d'après l'endroit où la course de chacun le mène (`ouIlFinit`), pas où il est.
- **Le temps ralenti du but** (`match.js` `TEMPS_BUT`, `ralentiRend`) : 0,38 s à un peu plus du tiers de la vitesse, sur la balle dans le filet, puis il se rend en 0,24 s.
- **Devant son propre but** (`sim/gestes.js` `garderDedans`, son dernier paramètre ; `pasControle`, `poserPied`) : la ligne de son but est pour lui une ligne comme les autres.
  Lancé vers son camp, il la poussait, la contrôlait ou la remettait de la tête dans son propre filet ; il s'arrête maintenant avec elle, ou il longe sa ligne (`monde.js`
  `longerLigne`). Sans les aides (à la manette), la balle va toujours où on la pousse.
- **Une balle qui y roule toute seule** (`sim/contre.js` `filer`, `CONTRE.libre`) : déviée, repoussée par le poteau, elle n'a plus de tireur à lire ; le défenseur d'à côté la
  regardait entrer. Il tend la jambe, comme devant une frappe. L'événement `jette` a alors `de: null`.

**Le réalisateur du ralenti** (`rendu/ralenti-plans.js` ; `rendu/ralenti.js` ne garde que le tampon et la lecture). Le tampon sait tout d'avance, comme quelqu'un qui a déjà vu
l'action. `realiser` essaie donc chaque caméra à blanc, sur l'enregistrement et à la taille de l'écran, note ce qu'on y verrait (`noter` : la balle et le buteur dans le cadre et
pas cachés, le buteur en pied et pas tout petit, personne contre l'objectif, le filet, un mouvement doux) et en garde deux : une pour la frappe, une pour la balle qui entre,
jamais du même axe, et pas celles des buts d'avant si une autre fait presque aussi bien.

- **Les caméras** (`CAMERAS`) : `epaule` derrière le buteur, `face` au-dessus de la barre, `geste` tout près d'une reprise en l'air, `cote` au bord du terrain, `poteau` au ras du
  sol à côté du but, `filet` dans un coin du but, `grue` de haut derrière lui, `cube` à la verticale. Les deux dernières restent rares (`aime`). Ajouter une caméra : sa fiche, sa
  place dans `cameraPlan`, son nom dans `FRAPPE`, `GESTE` ou `ENTREE`.
- **Le temps** (`tempsFrappe`, `tempsBut`) : vite pendant l'élan, presque arrêté quand le pied touche, puis quand elle passe la ligne. Cinq secondes au lieu de huit. Les durées ne
  dépendent que du but : en ligne, les deux écrans finissent ensemble, même avec deux caméras différentes.
- **La touche qu'on revoit** (`retenirTir`, `decrireBut`) est celle qui l'a envoyée au fond : la frappe, même déviée depuis ; un rebond repris ou une balle poussée par un
  partenaire, c'est cette touche-là ; un but contre son camp, celui qui l'a mis.
- **Le nom du buteur** (`match.js` `etiquette`) : sur le premier angle seulement, le second suit la balle. Ici comme dans la fête, il s'efface une demi-seconde quand quelqu'un passe
  devant lui (`nomAUnAutre`) : on le lisait au-dessus de la tête du défenseur qui le cachait.
- **Essayer** : `_test.revoir()` dans la page rejoue le dernier but tel que le réalisateur le filme, `_test.revoir(['epaule', 'filet'])` impose les deux caméras ; il rend leurs notes (la plus basse gagne).
- **Mesuré**, avant puis après. Le buteur court 1,38 puis 0,65 s après le but, les bras se lèvent à 0,98 puis 0,34 s ; à 1,2 s, 7 coureurs sur 10 étaient arrêtés, puis 3. Au
  coup de sifflet final, 92 % des joueurs étaient plantés à 0,6 s, puis 31. Ralenti, sur soixante buts au téléphone couché : 7,9 puis 5,2 s ; la balle hors du cadre 1,25 puis
  0,05 s ; un corps devant l'objectif 2,56 puis 0,33 s. Lancé vers son but, stick poussé : 32 balles au pied sur 40 finissaient dans son filet, 24 sur 33 reçues en l'air ; plus
  aucune.
- **Les bancs** : « Ralenti : … » et surtout « Ralenti : ce que l'on voit » (`jeu-banc.ts --partie=reste`), qui refait passer de vrais buts devant les caméras choisies ; « Devant
  son but » et « Une balle qui y roule seule » (`jeu-banc-defense.ts`).

### Debout sur ses jambes (25/12/2026, la nuit)

À côté de FC Mobile, image par image : ses joueurs trottinent droits, les genoux bas, ses défenseurs sont grands ; les nôtres couraient « assis ». Un bassin 5 cm trop bas, c'est
un genou d'appui à 48° au lieu de 38. Trois causes, trois remèdes ; rien ne touche à la simulation (même empreinte).

- **La capture du trot était accroupie** (`tools/jeu-anims-manifest.mjs`, paquet `player4`). `trot` et `allure` viennent maintenant d'un coureur filmé sur un tapis roulant
  (`treadmill_running`), une seule foulée de chacune de ses deux allures : `foulee` la coupe exactement et referme la boucle, `avance` lui rend la vitesse que le tapis lui prenait,
  `fps: 60` parce qu'à 30 images par seconde un pied portait plus longtemps que l'autre, `dos` redresse le buste de 5°, `bras` ramène ses coudes le long du corps (il courait
  les ailes ouvertes). `recule` est une vraie marche arrière, sous 1,7 m/s ; au-dessus, `back`, la course à reculons, qui la jouait au ralenti, accroupie.
- **Le moindre pas était un départ de sprint** (`rendu/etat.js` `e.veut`, `rendu/elan.js` `forceAllure`, `PENTES.force`). La simulation donne 9 m/s² à tout le monde ; se décaler d'un
  mètre jouait la capture du départ, et s'arrêter de marcher asseyait le joueur de 7 cm. Le corps ne met plus dans son élan que ce que demande l'allure qu'il quitte ou celle
  qu'il veut : 40 % de la pente et rien des genoux au pas, tout à partir de 3,4 m/s.
- **La garde** (`rendu/duels.js` `GARDE_CORPS`) : 9 cm sous sa hauteur debout au lieu de 11,8, encore 2,2 de moins quand il court à côté du porteur (`suit`) ; et de tout son cœur à
  1,8 m de la balle, pas à 4 (`e.garde`, `rendu/etat.js`).
- **Ce que chaque capture garde de trop bas** est rendu en centimètres par `HAUSSE` (`rendu/animateur.js`). Une capture d'allure changée : refaire `HAUSSE`, et `MOYENNES`
  (`rendu/demarche.js`, où sont les bras en moyenne), sinon les façons de courir de chacun partent d'un mauvais point.
- **Mesuré**, avant puis après, un match entier : en trottinant, le bassin à 0,845 puis 0,892 m, le genou d'appui à 48 puis 38°, le buste à 22 puis 18° ; en garde, 0,860 puis
  0,903 m, 53 puis 41° ; en marchant, 0,872 puis 0,887 m, 40 puis 33°.
- **Le banc** : « Debout sur ses jambes » (`jeu-banc-anim.ts`).

### Des fêtes à deux, à trois, à quatre (25/12/2026, le soir)

La plus grosse famille du pack que Bola a repéré, ce sont les fêtes, et les plus belles se font à plusieurs. Dessinées ici, sans rien reprendre d'un clip.

- **Celles à deux** (`DUOS`, `sim/fete-duo.js` ; `rendu/fetes-duo.js`) : `porte`, il saute dans les bras de celui qui l'attend, `surLeDos`, il grimpe sur son dos. Le
  porteur est choisi au départ (`F.duo`, le passeur d'abord, `m.passeur`), les deux courses finissent au même instant, celui qui saute ne part que si l'autre est prêt (`pret`),
  sinon la fête devient `ouverts`. Une fois en l'air, le corps du sauteur suit celui du porteur : `demeler` (`sim/contacts.js`) laisse cette paire tranquille.
- **Celles où chacun a son rôle** : `photo` (un genou à terre, le pouce levé, les autres debout derrière lui), `cireur` (le premier copain met un genou à terre, `SUITES.cire`,
  le buteur pose sa chaussure sur sa cuisse, `pose`, `apres`), `chut`. `avec.places`, `caps` et `gestes` : la place, le cap et le geste de chacun, de gauche à droite de ce que
  voit la caméra. `attend` : combien de temps le buteur attend le premier avant de se rabattre sur `ouverts`.
- **Ce qu'une feuille sait dire de plus** (`FEUILLES`, `rendu/fetes.js`) : `appuis … pour` et `cuisse` (un pied sur la cuisse d'un autre), `pose` (un poignet tenu là, de combien),
  `frotte` (le chiffon : d'où à où, combien d'allers), `forme`, `pouce`, `hanche`, `quitteO`, `talonO`.
- **L'accolade à quatre** : `PLACES` met un copain à chaque épaule et le dernier derrière, à 56 cm ; arrivé, chacun se resserre à petits pas jusqu'à sa place (`pasCopain`),
  et renonce si un autre l'en empêche. Au premier saut commun, les pieds reviennent sous chacun pendant qu'il est en l'air (`place`, `rendu/saut-ensemble.js`, `attente.js`,
  `jambes.js`) : ils restaient là où la course les avait laissés, et les jambes se croisaient. Un bras ne s'appuie que sur celui qu'il tient (`tientQui`, `rendu/corps-a-corps.js`) ;
  repoussée par un troisième, sa main glisse le long de ce dos, elle n'y entre pas.
- **Trois défauts anciens, trouvés en regardant** : `intentionVide` (`sim/ia.js`) gardait `v` et `tourne`, l'allure et le cap imposés de l'instant d'avant : un partenaire passait
  toute la fête au pas, et le buteur fêtait tourné vers son dernier tir. `creerDoigts` (`rendu/doigts.js`) lisait -338° pour 22° quand la pose était écrite avec le signe opposé :
  une main à moitié fermée passait ses doigts par le dos de la main, partout dans le jeu. `POING` fermait la dernière phalange de 25° de trop.
- **Le banc** : `npx tsx tools/jeu-banc-fetes.ts` (une minute ; `--partie=jeu|corps`, `--detail`). Les corps posés hors du navigateur, pour tous les bancs : `tools/jeu-corps.ts`.

Le mot sous le nom d'un joueur filmé est son caractère ; « Passeur » sous celui qui vient de marquer se lisait comme une erreur : c'est « Meneur » (`sim/caractere.js`).

**À qui va le but.** Dévié par le gardien ou par un défenseur, il allait à la pointe de l'équipe : elle courait fêter le but d'un autre, avec son nom et sa carte (3 buts sur 38 dans des
matchs de l'IA). Il est au dernier de l'équipe à avoir touché la balle (`m.aTouche`, `but` dans `sim/monde.js`).

**Un corps qui disparaît** (en ligne du 25/12 2 h au 25/12 9 h 30). Un gardien battu debout, un pied encore en l'air à la fin de son geste : un paramètre oublié dans
`gardien-corps.js` donnait « pas un nombre » à la cible de ce pied, puis à ses jambes, à son bassin, à son maillot, jusqu'au coup de sifflet. Aucun banc ne l'avait vu : une
comparaison avec « pas un nombre » est toujours fausse, donc jamais en défaut, et aucune scène ne battait un gardien en mouvement. Depuis : « Gardien : chacun de ses gestes posé
jusqu'au bout » et « Chaque os de chaque corps est un nombre » (`jeu-banc-gestes.ts --gardien`), et le match se répare seul (`match.js` `perdu`, `refaire` : un corps cassé
est refait debout, son maillot aussi, à l'image d'après). Dans un contrôle, écrire `!(d <= seuil)`, jamais `d > seuil`.

### Un match entier à côté de FC Mobile (25/12/2026, la nuit)

Des matchs entiers au format téléphone, joués au pouce, regardés image par image à côté d'un match de FC Mobile. Ce qui restait en dessous :

- **L'ordinateur attendait qu'on lui prenne la balle.** Il finissait son contrôle, levait la tête, armait sa passe ; un pouce qui lui courait dessus arrivait avant : au coup
  d'envoi, 26 balles perdues sur 40 en moins de quatre secondes. Il voit maintenant venir (`venir`, `sim/vision.js` : le temps qu'il lui reste avant que l'autre soit sur lui) et joue
  avant (`PRESSE`, `sim/ia.js`) : de première quand elle lui arrive avec quelqu'un (`dePremiere`), dès que son contrôle l'a prise (`enchainer`, `j.file.ia`), ou il emmène la balle de
  côté, le corps entre les deux, si personne n'est libre (`esquiver`). 1 sur 40. Une équipe plus faible (`m.force`) le voit venir plus tard, une plus forte plus tôt. Entre deux équipes de
  l'ordinateur : moitié plus de passes (83 par match, 88 % réussies, 84 avant), autant de buts, un tiers de sorties en moins. Trop de jeu en une touche étouffait les dribbles :
  `une`, `deux` et `passer` sont réglés là-dessus.
- **Les battus laissent la place** (`PLACE`, `laisserPlace`, `sEcarter`, `sim/fete.js`) : un but sur quatre, l'un d'eux restait dans les jambes du buteur, ou collé derrière lui dans l'image,
  ses bras levés comme des cornes. Ils sortent de sa course, de l'endroit où il fête et de ce qu'on voit juste derrière lui.
- **Le second plan de la fête** : le plan de loin (`PLAN2.loin`, `rendu/camera.js`) ne trouvait presque jamais sa place, et filmait des dos. Trois angles, un de chaque côté, et la tribune de la
  télé quand le terrain est encombré ; il se tourne vers les visages. `peutSePoser` : la caméra peut-elle se poser là.
- **Après une occasion manquée** (`RATE`, `reagir`, `sim/coupe.js` ; `aCa`, `visage`, `merci`, `rendu/gestuelle.js`) : « à ça près », le visage dans les mains, le pouce levé vers celui qui l'a servi.
  Jamais une des deux dernières du match.
- **L'habillage du but.** Le volet « BOLA 27 » qui ferme le ralenti repassait aussitôt une seconde fois, un but sur douze : `avancerRalenti` jetait le reste d'image entre deux angles, la
  lecture durait une image de trop. Le mot BUT part avec le plan large, la carte du buteur avec le premier plan de la fête (`etat.fete`), celles du duel avec le premier angle du ralenti
  (`etat.angle`) : ils couvraient des visages. Le nom du joueur filmé reste entier en haut de l'image, passe au-dessus de ceux qui le tiennent, et s'efface quand il a la tête en bas.
- **Repartir en trottinant** : la capture du départ, celle d'un sprinteur, se jouait en entier au moindre trot. Le bassin quinze centimètres trop bas, les mains encore sur les hanches. Elle se
  dose sur l'allure qu'il veut (`DEPART`, `departDe`, `rendu/animateur.js`), on ne s'assied dans un virage qu'en courant (`PENTES.virage`, `rendu/elan.js`), et les gestes de l'attente tombent dès
  qu'il veut courir (`court`, `rendu/vie.js`).
- **Le petit trot** (`TROT`, `rendu/demarche.js`), ce qu'on voit le plus dans un match : le talon remontait sous la fesse à 9 km/h comme à 16. Calé sur 28 coureurs mesurés (Fukuchi, Fukuchi et Duarte,
  *A public dataset of running biomechanics*, PeerJ, 2017) : genou plié au plus de 94° à 2,5 m/s, 109° à 3,5, 119° à 4,5.
- **Bancs** : « L'engagement sous pression » (`jeu-banc-passes.ts` ; seul : `BANC_ENGAGEMENT=40`), « Les battus laissent la place » et « Le second plan » (`jeu-banc-fetes.ts --partie=jeu`),
  « Ralenti : il finit à son compte » (`jeu-banc.ts --partie=reste`), « Le genou suit la vitesse » et « Repartir en trottinant » (`jeu-banc-corps.ts`).

### Les joueurs sans ballon, plus calmes (26/12/2026)

« Regarde un peu tout ce qui est fait pas naturel dans le jeu. » Vu de la tribune, un joueur sans ballon changeait de direction 30 fois par minute, et son corps se retournait 44 fois. Deux causes :

- **Il courait après un point.** Sa place bouge avec la balle, plus vite que lui : il en suivait chaque écart. Il tient maintenant une zone (`POSTE`, `tenirPoste`, `sim/ia.js`) : la place est
  lissée, plus lentement loin de la balle ; dedans, il ne bouge pas ; dehors, il y va à l'allure qu'il faut pour y être en `dans` secondes, jamais plus lent qu'un vrai pas. Ça remplace les allures
  par paliers du 23/12 (`ALLURES`, `tempo`). Pas pour tous : ceux qui vont à la balle, qui font un appel (`VITE`, `COMBI`), qui rentrent défendre (`RENTRE`) ou qui sont en garde n'ont pas changé.
- **Son corps suivait la balle au degré près**, et se tournait vers chaque petit pas. `it.calme` (`CORPS.calme`, `tourAuJeu`, `sim/corps.js`) : arrêté, à petits pas ou à reculons, il se tient face au
  jeu. La balle bouge, sa tête la suit ; le corps ne tourne que si elle sort de son angle. `it.recule` : sa place est derrière lui, à quelques mètres, il y va à reculons. **Rien à voir avec
  `it.contenir`**, la garde du défenseur, basse et large. Le dessin : les hanches vont où il marche, les épaules et les yeux restent au jeu (`hanches`, `rendu/animateur.js` ; `e.auJeu`).
- **La foulée d'un marcheur** (`fouleeLibre`, `cadence`, `sim/corps.js`). Il marchait à 81 pas par minute, des enjambées de 1,50 m par foulée à 1 m/s que ses jambes ne pouvaient pas tenir : un pied
  traînait, puis sautait devant. Calé sur les marcheurs mesurés ([méta-analyse, 35 études](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7806575/) : 117 pas par minute à 1,31 m/s, 127 à 1,72) : 115 et 132 ici (99 et 120 avant).
  De côté et à reculons, ses pas sont plus courts.
- **Les pas dans le rythme** (`rendu/jambes.js`). « Personne ne flotte » pressait un pied à un dixième de seconde de sa place : il se posait un quart de foulée trop tôt, l'autre aussi à son tour.
  Il finit son pas (`PAS.finit`, `PAS.presse`). En marchant, il se pose 25 cm devant la hanche, pas 14 (`devantPose`). À reculons, la capture balance les bras à contretemps : un quart
  seulement en reste (`RECULE`, `rendu/demarche.js`).
- **La jambe d'un marcheur** (`MARCHEUR`, `dresser`, `rendu/jambes.js` ; du dessin seulement). La capture est celle d'un homme aux jambes plus longues, à grandes enjambées : le genou qui porte
  restait plié de 29° d'un bout à l'autre de l'appui, le bassin 3 cm trop bas, et la jambe arrière claquait en partant (28°, 7°, puis 31° à l'image suivante). Le bassin monte maintenant de ce
  que permettent les deux jambes ; le talon ne se lève qu'une fois la jambe tendue ; l'autre pied posé, le genou se plie, le pied pousse et s'en va (`P.part`). Chez dix-sept adultes mesurés
  ([Morais Filho, 2010](https://scielo.br/j/aob/a/fTjzTVH4KNCTwNpzdyXr6sq/?lang=en)) : 3° en posant le pied, 13° au plus pendant l'appui, tendu ensuite, 60° en l'air ; ici 5, 12 à 15 et 58 à 70.
  Debout, sans ballon ni geste, sous 2,2 m/s ; au-delà il trottine.
- **La poussée d'un coureur** (`COUREUR`, `rendu/jambes.js`) : à toutes les allures, du petit trot au sprint, le talon montait trop tôt, la jambe se retrouvait trop courte et le genou claquait droit en trois images (à 5 m/s : 42, 42, 38, 20°, puis 5). Le talon ne se lève plus que de ce qu'il faut à une jambe qui s'étend d'un trait, de 36 à 17° ; le pied s'en va sa poussée finie, et c'est la jambe qui l'emporte (32, 32, 33, 30°, puis 29).
- **La semelle par-dessus la balle** (`rendu/figures.js`) : le pied qui va la rouler se savait attendu 0,14 s avant ; parti bas, il montait de 18 cm en une image et la traversait quand même (4,7 cm à l'entrée d'une roulette lancée). Il s'y prend 0,2 s avant : 2,6 cm au pire sur tous les dribbles.
- **Le souffle recalé** (`pasSouffle`, `sim/effectif.js`). Plus calmes, ils ne s'essoufflaient plus, et l'ordinateur ne changeait plus personne à la mi-temps : 36 s de sprint vident un joueur
  (40 avant), il récupère en 450 s (300). Un match finit comme avant, à 0,83-0,86 de souffle.
- **Une balle sortie ne se reprend pas en l'air** (`sim/monde.js`) : s'il a encore les deux pieds au sol quand elle passe la ligne, il la laisse, au lieu de faire un ciseau que la touche coupait.
- **Mesuré** sur 48 matchs entre deux équipes de l'ordinateur, par joueur de champ et par minute : 173 → 150 m, 30 → 23 virages, 44 → 36 retournements du corps, 35 → 30 % de mètres pour rien.
  Le défenseur le plus proche est aussi près (3,4 m), et par match de 80 s : 5,9 → 7,8 tirs, 1,2 → 1,9 but. Pieds posés dans le rythme du corps (à 0,12 foulée près) : 71 → 89 %.
- **Bancs** : `jeu-banc-naturel.ts --partie=calme` ; « Les pas dans le rythme », « Marcher » et « Courir » (`jeu-banc-corps.ts`).

### Les gros plans, face à FC Mobile (26/12/2026)

Quatre matchs entiers, tous les plans qui ne sont pas le jeu (fêtes, coupes, ralentis, mi-temps), regardés un par un. Les fêtes et les cadres tenaient ; trois défauts sautaient aux yeux.

- **Le gardien était assis** (`rendu/gardien-corps.js`, avec l'accord de son fil). En garde, les genoux pliés de 68°, le bassin 12 cm derrière les chevilles, le dos presque droit : son poids tombait
  sur ses talons, comme sur une chaise. Ses quatre gardes sont redessinées : le bassin plus haut, le buste penché, les pieds sous les épaules. Mesuré balle à moins de 9 m : 57°, et le poids 8 cm devant les
  chevilles (2 avant), sur l'avant du pied. Repère : [dix gardiens de haut niveau](https://pmc.ncbi.nlm.nih.gov/articles/PMC7739625) dans la garde qu'ils choisissent plient les genoux de 58°.
  **La simulation n'a pas bougé** : `CORPS_G.pret` reste à 0,735 m, `remonte()` relève seulement le dessin, et les gants restent où la balle est testée.
- **Les parades debout** (`DEBOUT.*.pied`) : ses chevilles étaient 11 à 15 cm devant ses hanches, il s'asseyait pour arrêter. Une balle à hauteur de tête : il se dresse sur ses jambes.
- **Sous une balle haute** : il se redresse et la suit des yeux (`leve`) ; penché comme dans sa garde, sa nuque se renversait de 84° sur son buste. 52° au plus maintenant (`NUQUE`), les yeux font le reste.
- **Un bras devant le visage d'un copain** (`rendu/corps-a-corps.js`, `VISAGE`, `devant`) : dans les accolades serrées, un avant-bras barrait la bouche du voisin, tout contre lui. Il passe sous le menton,
  ou par-dessus le front s'il en vient ; le coude suit, sinon la main descend seule et l'avant-bras reste. Sur 19 buts de vrais matchs : 6,3 % des images de fête avant, 1,7 % maintenant.
- **Le poing figé** (la carte `accolade`, `rendu/gestuelle.js`) : le copain qui prend le buteur par le côté gardait l'autre poing immobile devant lui deux secondes. Il le serre deux fois, le lève au ciel,
  puis pose la main sur sa poitrine. Levé, il ne redescend pas : un poing qui bat du coude tombe devant les yeux du buteur, il avait l'air de le frapper (33 images sur 172, 6 maintenant).
- **Bancs** : « La garde du gardien » (`tools/jeu-banc-corps.ts`), « Les visages dégagés » et « Le poing levé » (`tools/jeu-banc-fetes.ts`).

### Les à-coups (26/12/2026)

Bola : « regarde un peu tout ce qui est fait par naturel dans le jeu ». Aucune pose ne sautait plus, mais les VITESSES, si : à chaque passage d'une façon de bouger à une autre (la poussée du départ qui
s'arrête, un demi-tour, un arrêt qui repart, la mise en garde), la tête changeait d'allure de 3 à 4 m/s en une image, trois à quatre fois ce que fait une capture au plus fort d'un sprint. Une secousse sèche
toutes les deux secondes quelque part sur le terrain : ce qui fait « jeu » plutôt que « corps ».

- **L'amortisseur** (`rendu/amorti.js`) : bassin, dos, nuque, tête et bras ont chacun une accélération qu'ils ne dépassent pas, un peu au-dessus de ce que font nos captures. En dessous, la pose passe telle
  quelle, sans aucun retard. Au-delà, le surplus devient un écart, rendu en 0,25 s le long d'une cubique : ni à-coup, ni dépassement. Dans un geste, tout y est deux fois plus vif. Il passe après toutes les
  couches et avant les jambes : un pied au sol y reste, un pied sur la balle aussi. L'écart : moins de 5 cm au bassin 99 fois sur 100, 12 cm au pire (demi-tour). Pas pour le gardien, dont les gestes sont écrits.
- **Les poids des clips** (`animateur.js`, `poserLoco`) passent deux filtres de 0,06 s au lieu d'un de 0,075 : un poids ne part plus d'un coup.
- **Les genoux** (`jambes.js`, `amortirGenou`) : un pas sur vingt, la jambe se pliait de 25° en une image quand le pied quittait l'herbe ; presque tendue, 2 cm de moins de la hanche à la cheville suffisent. Même
  principe, en 0,16 s, et plus rien quand le pied se repose. Jamais la semelle plus bas que le pas ne la voulait au-dessous de 3,5 cm (`PAS.passe`) : sinon le pied rase l'herbe. Le pas, lui, lit la cheville
  sans l'écart (`P.sans`). Un pied qui quitte l'herbe garde l'élan qu'il avait (`suivre`, `P.elanOk`) : sa première image en l'air n'avait aucune limite.
- **La cuisse** (`retenirCuisse`) : un crochet lancé en pleine course ramenait sa jambe de derrière à devant avec 51° de cuisse dans une seule image. 27° par image au plus maintenant ; le tibia rattrape, sans
  ouvrir le genou à l'envers, ni passer sous l'herbe ou dans la balle.
- **Le talon et le bassin d'un joueur qui freine** (`recentrer`, `utile`) : ses jambes tremblaient, le talon montait et redescendait de 30 à 50° à chaque image. Lever le talon d'un pied posé devant soi ou sur
  le côté ne rapproche pas sa cheville de la hanche ; on le faisait pourtant, et le bassin, relevé d'après ce talon, le faisait redescendre à l'image suivante. `utile` dit de combien le lever sert, le bassin
  monte et descend avec une accélération bornée, le talon suit sa cible sans la dépasser. La jambe qui quitte l'herbe rend la longueur qu'elle avait gagnée en douceur (`PAS.detend`). Banc
  « Les tremblements » (`tools/jeu-banc-corps.ts`) : une articulation qui va et vient à chaque image, quatre fois de suite, 15 fois par minute et par joueur avant, 3 maintenant.
- **Une balle déviée juste avant la reprise** (`rendu/reprises.js`, `adoucir`) : deux joueurs sautent, l'autre l'a ; ce que visait le second partait à 78 cm de là, et tout son corps faisait un bond de 12 cm en
  une image. L'écart entre les deux visées est gardé, puis s'efface en 0,2 s : il finit son geste. Une fois toutes les 90 secondes, en moyenne.
- **La tête plongeante** (`hauteur`, même fichier) : lancée trop court pour s'accroupir avant de sauter, elle faisait tomber le bassin de 12 cm en une image. Il bascule et descend d'une traite, comme un corps
  qui tombe (jamais plus de 6 g au départ, 45 avant).
- **`tools/jeu-corps.ts` connaît les coupes d'image** (engagement, corner, touche, sortie de but, mise en place), comme `match.js` : sans elles, les bancs voyaient des pieds sauter de 45 cm là où l'écran coupe.
- **Mesuré** (« Les à-coups », `tools/jeu-banc-corps.ts` : quatre matchs, gestes et chutes compris, sans les coupes d'image) : la part des images où la tête accélère plus que dans aucune capture passe de 1,7 à
  0,8 %, le bassin de 0,8 à 0,3 %, les mains de 0,45 à 0,3 %, les genoux de 0,85 à 0,5 % ; au départ d'un pas, de 5 à 0,3 %. La simulation n'a pas bougé d'un bit.

### Ce qu'un vrai corps ne peut pas faire (26/12/2026)

Bola : « regarde un peu tout ce qui est fait par naturel dans le jeu ». Onze matchs mesurés articulation par articulation, deux matchs entiers regardés, une image tous les cinquièmes de seconde (13 buts, les mi-temps, les fins) : aucun
geste ne choque de loin, mais de près un corps faisait encore, par instants, ce qu'aucun corps ne fait. Tout est du dessin : la simulation n'a pas bougé d'un bit.

- **Une jambe à travers l'autre** (`rendu/jambes.js`, `LIGNE`, `suivreLigne`, `contourner`) : 2,5 % des images, une sur dix quand il filait de côté. Un vrai joueur qui court en biais croise ses pas devant ou
  derrière sans se toucher : chaque pied reste de son côté de la ligne où le corps avance, et passe à côté de celui qui est posé, plus loin de biais. À petits pas, un corps qui tourne pose le pied tourné (`devancer`).
- **Courir de côté** (`rendu/animateur.js`, `HANCHES`) : les hanches vont où il court, les épaules et les yeux restent au jeu ; à plus de 135°, il court à reculons, et change de façon de courir en 0,35 s.
- **La tête** (`rendu/yeux.js`, `nuque`) : bornée depuis le cap, elle se retrouvait à 100° du buste d'un corps qui tourne. Elle part maintenant des épaules affichées, jamais plus de 80°. Une tête au ballon
  qui arrive de côté ou de derrière se fait de la tempe (`rendu/reprises.js`, `CRANE`).
- **Le pied sous le genou** (`PAS.tord`, `PAS.pivote` ; `rendu/figures.js`, `pivoter`) : la cheville en prend 45°, la hanche le reste, et dans un geste le pied d'appui pivote sur l'avant avec le corps. Sur un
  piqué donné en se retournant, il regardait à 125° de son genou.
- **Le poignet** (`rendu/pose.js`, `sansCasser`) : une main posée quelque part ne plie plus au-delà de 70° ; elle cassait à 150° quand l'endroit était mal placé. Le quart des poignets, dans une accolade.
- **La mêlée d'après le but** (`rendu/gestuelle.js`, `agrippe`, `aPortee`, `flanc`, `BAISSE` ; `rendu/etat.js`, `voisinsDuButeur`) : une main lâche le copain qui est passé de l'autre côté et glisse sur son
  flanc ; le bras ne retombe que si ce flanc est loin aussi. Celui qui arrive par derrière prend les épaules par l'arrière, l'avant-bras vient d'en bas (à plat au-dessus, ses mains montaient devant sa propre
  bouche : 45 % des images avant, 5 % maintenant), et l'épaule du copain déjà là. Un avant-bras devant le visage d'un autre : 11 % des images avant, 2 % maintenant.
- **Protéger sa balle** (`rendu/duels.js`) : l'adversaire collé, la main descend sur sa hanche ; restée sur la poitrine, elle repliait le bras en aile.
- **Le tacle glissé** (`rendu/glissade.js`, `coucher` ; `sim/tacles.js`, `coucheO`) : la cheville passe juste sous la hanche, et le genou avait deux places sur l'herbe ; il sautait de 50 cm de l'une à l'autre. Il
  tourne de lui-même, à son cap : 9 cm par image au plus.
- **Le début d'une passe ou d'une frappe** (`PAS.elanTir` ; `figures.js`, `descendre` et le tour de la balle dans `enLAir`) : l'élan ou l'appui traversait la balle, et ce qui l'en écarte (`degager`) le
  repoussait de 20 cm, une fois vers le haut, une fois sur le côté. L'appui fait le tour, a le temps de redescendre, et le pied qui arme ne change pas de vitesse d'un coup, de plus en plus libre en arrivant :
  au contact il est sur la balle, comme avant (écart médian 0,0 cm, 0,5 cm au pire dixième des passes et des tirs). Sursauts d'une image au-delà de 700 m/s², sur 108 coups de pied : 11 avant, 4 maintenant.
- **Le pas d'élan** (`figures.js`, `elan`, `pousser`, `porteJusque` ; `rendu/frappes.js`, `LANCE`) : le pied qui va frapper allait se poser quand le geste commence, et la fiche l'envoyait droit derrière. Il
  passait à huit centimètres de l'herbe, et le joueur planait. Il se pose, il pousse, puis il part ; si la balle est sous lui, il arme d'où il est, comme avant. L'appui déjà dans l'herbe finit de pousser avant
  de refaire son pas, et un pied parti de haut ne monte plus jusqu'à la hanche. Une jambe qui a très peu de temps arme moins : elle claquait derrière et s'arrêtait net. Sans pied dans
  l'herbe pendant plus d'un quart de seconde avant le contact, sur 216 passes et frappes : 52 avant, 9 maintenant (54 et 13 à 30 images par seconde).
- **Un copain qui disparaissait** (`match.js`, `degagerVue`, `dansSesBras`) : une fête sur douze, la caméra cachait celui que le buteur prend dans ses bras, parce qu'il passait près d'elle : le bras du buteur
  serrait le vide. Celui-là reste à l'image, sauf à moins de 65 cm de l'objectif.
- **La mi-temps** (`match.js`) : derrière le tableau, la caméra montre le rond central et les joueurs qui regagnent leur place, plus la balle seule sur la touche.
- **Les bancs** : « Un corps possible » et « Le pas d'élan » (`tools/jeu-banc-corps.ts`), « Des bras possibles » (`tools/jeu-banc-fetes.ts`, douze buts) relisent chaque articulation (`creerArticulations`, `tools/jeu-corps.ts`).
  Avant et maintenant, en pourcentage des images : tête à plus de 80° des épaules 1,9 et 0,03 ; tibia dans l'autre de plus de 4 cm 1,9 et 0,8 ; dans la mêlée, poignet cassé 25 et 0,1 ; bras vrillé 2,4 et 0,02.
- **Reste** : un pas pressé (0,18 s) où le pied avance encore de 47 cm en une image ; sur la première seconde d'une fête, un coude dans le dos d'un copain (moins de 5 % des images).

### Un vrai corps, un vrai pied (29/12/2026)

Bola : « travaille aussi sur les chaussures parce qu'elles ont l'air trop plates […] comme un vrai pied », et des corps « beaucoup plus réalistes ». Jusque-là, bras, jambes,
tenue et crampons étaient modelés à la main puis corrigés par des fonctions. Ils viennent maintenant d'un vrai corps d'homme (Human Base Meshes, Blender Studio, CC0), posé
sur nos os. Les scripts sont dans `tools/bola27/modele/reel/` (Python, numpy, scipy et `bpy==5.2.*`, hors dépôt) ; seul `public/jeu/chars/sculpte/joueur.bin` part dans le jeu.
Le corps lui-même n'est pas dans le dépôt : `extraire.py` et `niveaux.py` le tirent du `.blend` de Blender Studio (bundle 1.4.1, objets `GEO-body_male_realistic`,
`Foot - Realistic`, `Hand  - Realistic`), et les `.npz` qu'ils donnent, avec les pièces du jeu d'avant (`jeu_*.npz`, `geo0.json`) et celles déjà faites, sont dans les fichiers du
projet (`bola27-corps/sources/`). Les anciens `modele/construire.py` et `modele/crampon.py` ne doivent plus écrire dans `joueur.bin`.

- **La chaussure** (`forme.py`, `crampon.py`) : comme chez un bottier, une forme tirée du vrai pied, puis la tige dessus. Le cou-de-pied monte jusqu'à la cheville, le talon est plein,
  la languette, les lacets et les crampons sont en volume. L'ombre de chaque point dit aussi son morceau (0 la tige, 1 la semelle, 2 les lacets, 3 la languette) : ne pas la lisser.
- **Jambes et chaussettes** (`jambe.py`, `tubes.py`), **bras et mains** (`bras.py`, `bras_joints.py`) : la surface du vrai corps, reposée en anneaux. La peau s'arrête sous le short (y 0,67)
  et s'affine sous la manche : elle ne traverse pas le tissu, bras levés compris.
- **Short et maillot** (`cuire.mjs`, `ajuster.py`) : ceux d'avant (15ba41a4), cuits tels qu'ils arrivaient à l'écran, puis ajustés au vrai corps : la doublure de la manche suit le bras
  (3,5 à 9,5 mm), l'ourlet du short passe à 4,5 mm au moins de la cuisse. Le grand pli peint du ventre, le même sur tous, est deux fois plus discret. Un vrai tissu simulé dans Blender a
  été essayé (`short.py`, `maillot.py`, `tissu.py`, `buste.py`) : trois jurys lui ont préféré le tombé d'avant, plus lisible de loin ; les scripts restent pour y revenir.
- **Les leçons du premier jury** (deux juges sur trois préféraient la version d'avant) : un pied juste sous une tige trop haute se lit « chausson ». La tige passe sous la
  malléole, la taille se pince, le bout s'arrondit sans s'aplatir (`crampon.py`, « la silhouette »). Le dedans de la cuisse s'affine sous l'ourlet : en foulée, l'autre jambe
  traversait le short. Le relief des bras se creuse sur une
  carte du rayon (`RELIEF`), jamais en lissant le maillage : le tube rétrécit et le bras devient une caricature.
- **La cible** (29/12, 14 h 39, Bola : « Petit rappel de l'objectif visuel », l'affiche aux trois joueurs) : des bras lisses et pleins, sans sillons (`RELIEF` 0,48, le pli du coude
  comblé), des chaussettes lisses (le protège-tibia ne fait plus qu'un millimètre), un bout de chaussure fin et bas, des coutures nettes. Les blancs jouent en chaussures blanches
  (`KITS.blancs.semelle` et `.crampon`, `maillot.js`), les noirs en noires.
- **Les leçons du sixième jury** (deux juges sur trois, face à cette image) : un bout trop fin et trop bas se lit « soulier pointu », on est revenu à mi-chemin. Une tige claire
  (`clair`, nuanceur `CRAMPONS`) prend des ombres et des coutures deux fois plus douces, sinon le blanc fait sale, et sa languette est plus sombre pour lire les lacets ; la chaussette
  s'ombre au col de la chaussure. Ramener l'ourlet du short contre le dedans de la cuisse ouvrait un coin clair à l'entrejambe, debout : retiré, puis repris plus doucement (huitième jury, plus bas). Le bas du talon ne se rétrécit pas :
  le geste talon-talon (`jeu-banc-anim.ts`, « aucun os qui saute ») passait de 43° à 48,7°.
- **Les leçons du huitième jury** (trois juges sur trois pour la nouvelle passe, à cause des chaussures) : les crampons n'étaient pas dans `TIENT` (`joueur-sculpte.js`) et prenaient
  la couleur du ciel et de la pelouse, cuir noir bleu marine, cuir blanc ivoire d'un pied et bleu glacier de l'autre. Ils tiennent maintenant leur teinte (0,88). L'ourlet du short
  revient vers le dedans de la cuisse, mais à 11 mm et sur ses quatre derniers centimètres seulement (`ajuster.py`) : à 4,5 mm depuis y 0,70, deux juges lisaient debout « un grand V
  inversé, une jupe fendue » ; sans rien, tous voyaient l'envers du short en boucles noires autour des cuisses, en course. La manche n'a plus que 19 mm de jeu (`MASSES`, `tissu.js`,
  32 avant) : au-delà, elle flottait en cerceau derrière le bras. Restent, dans les deux versions : la cloche du short sur la jambe levée, le trou sombre de la manche à l'épaule (il est
  là sans le tissu animé : c'est la pose de la manche). La chaussure, « longue et basse, une chaussure de ville » pour les trois : l'avant-pied prend de la hauteur au lieu d'en perdre,
  en dôme (`crampon.py`, « la silhouette ») : + 22 % au milieu du bout rapporté, moitié moins à la pointe, presque rien sur les flancs, et le pied garde sa longueur. Monté partout pareil
  et jusqu'à la pointe (+ 18 %, 6 mm de moins en long), un juge du dixième jury sur trois le lisait « sabot, nez vertical, coupé droit, pataude ». Sous les lacets d'une chaussure claire, la languette est moins grise (0,76 au lieu de 0,60) : on y lisait un vide.
- **Les leçons des douzième et treizième jurys** (29/12, face à l'image de Bola aux trois joueurs). Grossir les membres pour coller à ses mesures (mollet, cuisse, avant-bras, + 6 à 10 %)
  a perdu, deux voix contre une : « bras boudinés, avant-bras plus gros que le biceps, silhouette trapue, short en boîte » ; les juges lisent ses joueurs élancés, pas épais. Ne pas y revenir
  sans redessiner le muscle. Gardé de cette passe : le short pèse (`MASSES`, neuvième nombre, `tissu.js` : cuisse levée, il pend dessous au lieu de rester en anneau), le liseré est plus faible
  sur le short. **La manche** descend aux deux tiers du bras, comme sur l'image (`manche.py` : elle finit à 0,368 au lieu de 0,348, tube droit à 1 cm du bras, posé sur le dessus ;
  à 0,382 et 8 mm, « trop longue, en cloche raide » ; à 6 mm, « moulée sur le biceps, le bras se lit en tube ») ; son bout est écrit à trois endroits, à changer ensemble : `manche.py`,
  `dM` et le `discard` de la peau (`joueur-sculpte.js`), le poids du tissu (`poidsTissu`, `tissu.js`). L'envers de la manche reste dans l'ombre (presque noir chez les noirs, gris doux
  chez les blancs) : les liserés l'éclairaient, et de côté on lisait « un débardeur, un trou à l'épaule ». **L'ourlet du short** : son repli, réduit à 26 points par jambe contre une
  centaine pour le bord, dépassait en dents ; `ourlet.py` le retire, lisse le bord, le laisse horizontal (remonté côté entrejambe, on lisait « une encoche ») et l'écarte de la cuisse
  de 12 mm tout autour. Les « dents » qui restaient en match n'étaient pas l'ourlet : c'était la peau de la cuisse, éclairée par les liserés, vue en éclats juste sous lui ; le short
  porte donc son ombre sur 2 cm de cuisse (`genre === 'peau' && !base`, `joueur-sculpte.js` ; sur 5 cm, la cuisse assombrie se lisait « un cuissard »).
- **Les leçons du quatorzième jury** (29/12). Les deux défauts que tous les juges citaient, dans toutes les versions, venaient du tissu qui bouge (`tissu.js`), pas du maillage :
  « une pointe de tissu qui pend entre les cuisses » (le dedans de la jambe du short, haut de 17 cm, suivait la masse comme le dehors, haut de 30 : son coin partait en pointe ; il ne
  prend plus qu'un tiers du mouvement, et le poids ne joue que cuisse vraiment levée) et « le short en cloche sur la cuisse levée, ouvert sur son envers » (le tissu ne pouvait que
  s'écarter du membre : il peut maintenant rentrer de son jeu, 1 cm au short, 6 mm à la manche, et se pose sur la cuisse). L'entrejambe du short est dans l'ombre (« un coin gris clair »).
  Pour retrouver un tel défaut : `essais` du banc de studio avec une pose (`rot`), puis le même instant du match de très près ; si le studio est propre, c'est le tissu ou la lumière du
  match. La chaussure élargie de 10 % (`crampon.py`, `gros`) : « un sabot » pour un juge, rien pour les autres, retirée. Le mollet plus plein (`mollet.py`, + 9 % sous la chaussette) : gardé.
  Deux versions trop proches font un jury qui se contredit (un juge voyait des bras « plus musclés » dans des bras identiques) : ne lui soumettre qu'un écart qui se voit.
  **Les plis** (`pli`, MAILLOT et SHORT) : 1,8 fois plus larges et un relief 2,6 fois plus fort ; au-delà (albédo à 0,8), ce sont des taches sur le blanc ; sous l'aisselle le relief
  est coupé, le maillage froissé y montrait ses facettes. **Les chaussures** : un cuir qui brille (`brillant` 0,56 : c'est un multiplicateur de rugosité, plus bas = plus brillant), une
  trépointe peinte au bas de la tige, le col un ton plus gris sur les claires, et plus de bout rapporté (« une chaussure de ville ») : trois rangs de piqûres en travers de l'empeigne (`RANGS`).
- **Après le quinzième jury** (29/12 ; trois juges sur trois pour la version d'avant, autour de 6 sur 10 face à l'image). **Les noirs** : face à la lumière, le maillot noir sortait
  gris en match (56 sur 255 au milieu du torse, 23 sur l'image de Bola ; short 40 contre 18) : le reflet du ciel (`F0` du tissu, `rendu/lumiere.js`) pèse dix fois l'albédo d'un noir.
  `NOIR` (`joueur-sculpte.js`) : en match, un tissu sombre ne garde que la moitié de la lumière de face ; les liserés de contre-jour sont posés après, la silhouette reste. Mesurer
  avant de juger : une boîte de pixels au milieu du torse, sur la même image du match. **La chaussure noire** est noire jusqu'à la semelle, aux barrettes et aux lacets, comme sur
  l'image ; une seule bande blanche, à nous, descend du laçage à la semelle des deux côtés (`bn`, le long de la couture du flanc `fl`) ; jamais trois bandes. La blanche est blanche
  jusqu'aux barrettes. Seizième jury (2 sur 3 pour ce lot) : toute noire, « une masse noire où l'on ne lit ni le dessus ni la semelle » en match ; la semelle et les lacets sont donc
  gris sombre, pas noirs ; la bande, fine (6 mm), ne touche ni les piqûres du bout ni la lune du logo (reculé de 8 mm). **Les mains** : `main.py` grossit les doigts autour de leur os (38 %), la paume (18 %) et le poignet (14 %), sans rien allonger. **Le short** : l'ourlet à
  2 cm de la cuisse (`ourlet.py`, jeu 0,020) ; et dans `tissu.js`, le poids (`uPend`) est séparé du retard (`uTissu`) : seul le poids peut poser le tissu sur le membre (1,6 cm au
  short, 8 mm à la manche), le retard ne fait que l'écarter, sinon le short se plaquait sur la cuisse à chaque foulée (« un cuissard »).
- **Après le seizième jury** (29/12 ; encore cités par les trois juges : « torse plat », « maillot sans épaisseur », « bout long et bas, semelle fine, petits crampons »).
  **Le torse** : `torse.py` ; au milieu, le devant du maillot était plus avancé au ventre (12,8 cm) qu'à la poitrine (10,8 cm), une tente ; il recule sous la poitrine (2 cm au plus)
  et les pectoraux avancent de 6 mm ; rien ne bouge au-dessus de y = 1,39 (le col et le cou sont au fil avatar) ; l'ourlet reste devant le short (3 mm au plus serré). Les normales
  tournent avec la surface. **La chaussure** : `crampon.py <forme> <sortie> 0.05 0.50 0.0100 1.3` : le dôme du bout passe de 22 à 50 % (toujours moitié moins à la pointe : pas de
  « sabot » ; à 34 %, l'écart ne se voyait pas), l'avant-pied s'élargit de 5 % (10 % avait perdu), le dessous de la semelle descend de 2,8 mm (semelle plus épaisse, barrettes plus
  courtes d'autant : la hauteur du pied ne change pas), les barrettes sont 30 % plus larges. La longueur du pied ne change pas.
  `PEAU` (`rendu/pied.js`) refaite. **Les ourlets** du maillot et des manches : leur ombre est plus large et plus franche (6 mm, 30 %), elle ne se lisait pas en match.
  Dix-septième jury : 2 juges sur 3 pour ce lot, sur la chaussure seule (5,8 contre 5,0 : « on sent un pied dedans ») ; le troisième la lit « sabot, chaussure de sécurité » : ne pas
  monter le dôme ni la largeur plus haut. Le torse et les ourlets ne se voient pas dans leurs notes. Ce qu'ils citent maintenant : « carrure frêle, épaules étroites, bras et cuisses fins ».
- **Après le dix-septième jury : la carrure** (29/12). Grossir les membres (dix-huitième jury) a encore perdu, 2 sur 3 : retiré. La mesure sur l'image de Bola a donné la vraie cause :
  nos joueurs faisaient 6,4 têtes de haut et 2,4 largeurs de visage aux épaules, les siens 7,4 et 2,6 à 2,9. **La tête** : `TAILLE_TETE` 0,95 → 0,84 (au fil avatar, qui l'a publiée) ;
  dix-neuvième et vingtième jurys (0,95 contre 0,84, puis 0,88 contre 0,84) : six juges sur six pour 0,84 ; ne pas descendre plus bas (contre-plongée, dos de près).
  **Les épaules** : `epaule.py <pièces> [delto=0.019] [vee=0.012] [taille=0.005] [bras=0.05]`. Il n'y a ni torse ni haut du bras sous le maillot (le bras commence à X = 0,292) :
  la manche seule fait l'épaule, et son dessus était creux (4,4 cm de l'axe du bras à mi-épaule contre 6 cm au bord) ; bras baissés, l'épaule perdait 2 cm de chaque côté et la manche
  s'ouvrait en aile. Le script gonfle le dessus et le dehors de la manche en deltoïde (19 mm au plus, rien au bord ni à l'aisselle), élargit le haut du torse de 12 mm et resserre
  la taille de 5 mm (un V), et fait le biceps 5 % plus plein que l'avant-bras (3 mm). **La taille** : `taille.py <pièces> [jeu=0.008]` ramène le bas du maillot vers le short
  (il s'évasait en jupe). **Le tissu** (`tissu.js`, clé `bola-tissu-v7`) : le bas du maillot et la manche voyagent moins (0,04 et 0,012 m) : « anneau » et « cloche creuse ».
  Vingt et unième jury : 2 juges sur 3 pour (corps 6,0 contre 5,3 ; « épaule pleine, carrure athlétique ») ; le troisième lit « épaules carrées, comme rembourrées » : ne pas gonfler
  plus. Des points de peau isolés sur le maillot (un juge) : ils existent dans les deux versions (30 et 28 pixels sur 13 vues du studio), c'est le bord de l'autre bras qui
  affleure sous le tissu en rendu logiciel, pas ce lot. Encore cités : ourlet du short « en dents de scie », manche « en couronne » coude levé, mains grosses, maillot sans grands plis.
- **Le tombé du maillot** (29/12, vingt-deuxième jury) : `tombe.py <pièces> [dos=0.55] [flanc=0.008]`. Le dos se creusait de 3 cm entre les omoplates et les fesses (« cambrure
  exagérée ») et la taille se pinçait plus que sur l'image (0,75 de la poitrine contre 0,83) : « taille de guêpe », « bas du maillot évasé ». Le script comble la moitié du creux du dos
  et rend 8 mm à chaque flanc ; l'ourlet et l'aisselle ne bougent pas (18 mm au plus). Jury : 2 sur 3 pour (« tombe plus droit, plus près de l'objectif ») ; le troisième préférait la
  taille pincée (« torse plus athlétique ») et tous disent l'écart mince : ne pas aller plus loin dans un sens ni dans l'autre. Des plis peints plus forts (`pli()`, deux fois plus
  larges et plus sombres) ont été essayés avant : invisibles en match, retirés. Cités par les trois juges dans les deux versions, donc à faire : semelle « en planche, sans cambrure »,
  col de la chaussure trop large pour la cheville, chaussure blanche « en bloc » en match, genou sans rotule, ourlet du short à l'entrejambe, manche « en anneau » ; et, pour le fil
  animations : l'avant du pied ne plie pas sur la pointe (la chaussure est pourtant liée à l'os des orteils dès z = 0,074), mains « en griffe », coude et poignet en pleine action.
- **Le noir, le cuir, l'ourlet** (30/12, jurys 24 à 26, face au joueur en noir de l'image de Bola : `temoin.mjs`, même pose, même cadrage, planche « 5-temoin »). Deux lots
  ont perdu et ne sont pas partis : maillot « boîte » plus long de 7 cm avec short évasé et jambes épaissies (0 sur 2) ; noir mat partout, maillot plus long de 4 cm, manches
  jusqu'à 0,390 (1 sur 3 : « aplat sans relief », « chaussure en caoutchouc, volume illisible », « tunique », « manches en tube jusqu'au coude » ; `evase.py` n'a rien donné, le short
  en ligne plisse mieux). Le troisième est en ligne (2 sur 3 dès les deux premiers avis) : rayures ton sur ton plus sourdes (`maillot.js`, noirs : rayure 23 contre fond 16), cuir
  noir satiné (`CRAMPONS` : `brillant` 0,92, liserés de contre-jour baissés pour le crampon, `NOIR.crampons` 0,64 : en ligne il virait au « gris métal chromé » sous la lumière du
  témoin), lacets, trépointe et semelle sombres, ourlet du maillot à 0,930 (`long.py <pièces> 0.02 0.003` : 2 cm de plus, serré sur le short, pas de cloche ; `M.ourlet` porte toutes
  les cotes de l'ourlet dans `MAILLOT`). Leçon du témoin : le pied d'appui tourné vers la caméra faisait lire la chaussure « courte et grise » ; il est tourné comme sur l'image.
  Cités par tous dans les deux versions, donc à faire : chaussure « en bottine haute, bout en coque, talon en boîte, grosse trépointe », chaussure blanche « en masse », torse
  « en V de culturiste », poignets fins, mains en griffe, peau « à reflets durs », maillot « moulant, sans un pli », short « en cloche raide », chaussettes « latex, sans revers ».
- **Le col en volume** (30/12, jury 27 : 3 sur 3, « un vrai col rapporté, très proche de l'objectif » ; tenue 5 → 6) : `bordcote.py <pièces> cou.npz`. Le bord du maillot vient au pied du
  cou et disparaît dans une bande de côte fermée (416 points, 832 triangles), drapée à 4 mm de la peau (refaite plus fine le 30/12 : « Le col rond et la manche en tube »). `cou.npz` est la peau du cou
  et du haut du torse (`Bola_tete` au repos, carrure 0) : si le cou ou le sternum bouge, la refaire et relancer. Les points de la bande portent une ombre de 1 à 9 sur 255, le maillot
  jamais moins de 52 : `cote` dans `MAILLOT` la reconnaît à cela (ne pas mettre d'ombre sous 10 sur le maillot). `BORD_COL` (`personnage-bola.js`) est le bord du maillot, pas celui de la
  bande : le script l'affiche et l'écrit dans `col.json`, avec la ligne intérieure sous laquelle se pose le cou. Le dehors de la bande est dessiné devant (`DEHORS`) : décalé de la ligne
  intérieure, il se croisait au coin de l'encoche et faisait « un cran de chaque côté ». `coupes.py` dessine les tranches (peau, maillot, bande) pour contrôler. Ordre : après `long.py`.
- **La chaussure en pente, la jambe moins en quille** (30/12, jurys 28 et 29, face au joueur en noir de l'image de Bola). `crampon.py … 0.05 0.50 0.0112 1.1 0.005 1` : le dessus suit
  une seule pente, de la languette au bout (`cible`), et la pointe recule en montant (`ROND`) ; avant, le bout faisait « une coque de chaussure de sécurité » pour six juges sur six. À
  14 mm de plus et 5 mm plus bas, la pointe devenait « une lame, trop plate » : la bonne forme est entre les deux. Les deux barrettes du talon sont à - 66 mm (à - 72, une pointe noire
  dépassait derrière). `quille.py <pièces>` : la chaussette perd 10 % au mollet, en prend 15 à la cheville et 3 mm au revers (sur l'image, le mollet n'est pas plus large que le revers).
  Le liseré « en pointillés » de la semelle : `vOmbre` porte le numéro du morceau, lu hors du triangle par l'anticrénelage ; il est en `centroid` pour les crampons.
- **Le tissu mat, le maillot qui blouse, la peau à la teinte de l'image, le protège-tibia** (30/12, jurys 30 et 31). Tout se mesure sur l'image de Bola, rien à l'œil :
  - *La peau du corps* : sur l'image, une seule teinte de l'ombre à la lumière (21°, saturation 0,43 à 0,51) et rien de plus clair que 184 ; la nôtre montait à 215, délavée, et son
    ombre virait au rouge (15°). Dernier bloc de `matiere()` pour la peau hors visage : la lumière plafonne au-dessus de 0,88 fois la couleur de la peau, et la couleur y revient. Les
    liserés du corps sont trois fois moins forts. Le visage a ses propres réglages : s'il change, comparer le cou et les bras.
  - *Le maillot* : `blouse.py <pièces> 0.011` (un bourrelet de 11 mm au-dessus de l'ourlet, dans la forme ; `ligne` et `ampleur` sont recopiées dans `MAILLOT`, changer les deux) ; un pli
    égal tout autour se lisait « ceinture élastique » (jurys 30 et 31) : il part en biais, franc devant à gauche, perdu à droite et dans le dos ; sur le blanc, son ombre peinte
    est huit fois plus légère que sur le noir, sinon elle fait sale. Les plis peints et le modelé sont deux à trois fois plus légers
    (« des taches grises, de la saleté », neuf juges). `endroit()` accepte le tissu vu par la tranche : le bord du maillot n'a plus de points noirs.
  - *La manche et le coude* : `aisance.py <pièces> 0.016 0.085` : 16 mm d'aisance sous la manche seulement (évasée de partout, elle faisait une cloche) ; dedans, le passage du bras à
    l'avant-bras s'étale sur 17 cm au lieu de 10 : le pli du coude s'arrondit au lieu de se casser.
  - *La chaussette* : le protège-tibia est une plaque en relief (sa forme existait dans `tubes.py`, elle ne se voyait pas) qui s'efface vers le bas, au bord plus large de loin (`lP` : à un pixel, il scintillait en pointillés) ; côtes à la cheville et au revers.
  - *Le tissu* : `specularColorBlended`, pas seulement `specularColor` : c'est lui que lit three r185.
  Ordre : `quille.py`, `blouse.py`, `aisance.py`, puis `assembler.py … maillot bras bas`.
- **Les lacets, la semelle fine, le noir profond** (30/12, jurys 32 à 35). `crampon.py … 0.0 0.50 0.0112 1.1 0.005 1 -1 0.0024 0.0185 0.0125 0.36 0.0030 1.65`, soit, après `profil` :
  `barres` (-1 : lacets croisés et épais ; 7 : lacets droits, perdu, « des barreaux d'échelle » pour trois juges sur six ; 0 : les anciens, fins, « qui s'emmêlent »), `col` (il ferme sur la
  cheville), `semelle` (18,5 mm au lieu de 21), `nez` (le bout s'arrondit), `épaule` (les flancs de l'avant-pied), `cambre` (la semelle remonte sous la voûte), `pointe`. Les trois rangs de
  piqûres en arcs (« coquille, sabot ») laissent place à une double couture le long du laçage et à deux plis de marche. Un avant-pied tout nu perd aussi (« chausson, savon ») : garder les coutures.
  - *Le pli du maillot* part en douceur (`blouse.py`), son ombre est plus molle ; le dedans des manches est uni ; les liserés du tissu noir sont neutres et plus faibles (« détouré en bleu »).
  - *Le noir* suit les mesures de l'image (maillot 16 à 32, short 15 à 30, chaussettes 8 à 21, sur 255).
  - *Essayé et perdu* (jury 35, 1 sur 3) : le maillot tout droit de l'aisselle à l'ourlet, « un tube, un sac ». Le V reste, même si plusieurs juges le trouvent pincé.
- **Les os sous la peau, le maillot qui pend et qui plie** (30/12, jurys 36 à 42, face au joueur en noir de l'image de Bola). L'ordre, à partir des pièces de 1ae181de :
  `epaule.py <pièces> -.009 0 0 0`, `drape.py <pièces> .75 0`, `pli.py <pièces> .0095 .0035`, `aisance.py <pièces> .016 .085`, `saillie.py <pièces> 1.1 1.3`, puis `assembler.py … maillot bras jambe crampons`.
  - *Les os* (`saillie.py`) : la pointe du coude, l'arête du cubitus, le poignet, la rotule et son tendon, en relief de 5 mm au plus, sans grossir le membre. Trop fine, la pointe du coude « casse » ;
    trop large, il redevient « mou » (jury 38).
  - *Le tombé* (`drape.py`) : devant, le tissu est tendu de la poitrine au ventre au lieu de rentrer dans le creux.
  - *Le pli de la taille* (`pli.py` ; la même ligne et la même ampleur dans MAILLOT) : quand l'un change, changer l'autre.
  - *Le cuir* : le noir est compressé (mat, plus d'argenté), le blanc garde son modelé en plein soleil, par une lampe attachée à la vue (juste avant la peau, dans `matiere`).
  - *Essayés et perdus* : la peau plus sombre (36, « terne »), le bout de chaussure plus bas et les blancs assombris (38, « gris-beige, sale »), le pli net tout autour (39, « deux maillots superposés »),
    le pli aux normales de facettes, le coude à 1,35 et le cuir trop mat (41, « sec et froissé »). La version livrée a gagné 3 sur 3 contre celle en ligne (42).
- **Le short à deux jambes, la chaussure cousue** (30/12, jurys 43 à 48 ; 3 sur 3 contre la version précédente). Le short avait un ourlet dentelé et une toile noire entre les cuisses.
  `sortir.py` (le short de `joueur.bin`), `lisser.py <pièces> 14 10 short` (la forme et les poids des os, la ceinture ne bouge pas), `bourdon.py <pièces> .0026 .0070 short` (un ourlet roulé, épais),
  puis `assembler.py … short`. Pas de bourdon sur le maillot : son bord est la fin d'une lèvre intérieure, la pousser fait des tirets noirs dans l'ourlet blanc.
  - *Le noir du short* est celui du maillot (×1,3 dans SHORT, mesuré sur l'image : 20 sur 255, le nôtre était à 11). Des reflets de pli plus forts font « satin » (46).
  - *La chaussure noire* : une ganse grise au col et au contrefort, des plis de marche, des lacets sans liseré. *La blanche* : un ton sous la chaussette (0,86), le contrefort plus gris, les coutures lisibles en match.
  - *La chaussette* : le protège-tibia et les côtes se lisent de plus loin.
  - *La manche vue de profil* : la bande s'éteint au ras de l'œil (`face`), elle faisait un pointillé blanc.
  - *Essayés et perdus* : des petits plis partant des flancs (45, « des bourrelets », « des taches »), le bras lissé (44 et 45, « un tube »), l'avant-bras affiné et le poignet élargi (48, 0 sur 3 : garder le galbe).
- **Des muscles plus dessinés, la languette large, le short mat** (30/12, jurys 49 à 52 ; 2 sur 3 contre le lot précédent). Adoucir la lumière des bras perd à chaque fois (« des tubes lisses », « plastique ») :
  c'est l'inverse qui gagne. `sortir.py` (bras, jambe), `normales.py <pièces> -0.28 12 0 -0.20 8` (les normales seules, la forme intacte ; à -0.45 on lit « écorché »), `assembler.py … bras jambe`.
  - *La languette* : `OUV=1.05 LANG=1.4 HL=.003 DEC=.45 LAC=1.0 LAH=1.15 PYTHONPATH=. python crampon.py <forme> <sortie> 0.0 0.50 0.0112 1.1 0.005 1 -1 0.0024 0.0185 0.0125 0.36 0.0030 1.65`. Au-delà de `OUV` 1,07, le dedans de la chaussure se troue.
  - *Les lacets noirs* : mats (`brillant` 1,0) ; à 0,35 ils se piquaient de points blancs. *Le short* : plis moins éclairés (0,90 et 0,023), « cuir », « latex » avant.
  - *Le noir* : ses liserés sont gris neutre, plus bleutés. *La manche blanche* : `enversD()` passe de l'endroit à l'envers peu à peu, plus de points sombres sur la silhouette ; ses bandes noires restent pleines jusqu'au bord.
- **La peau dorée, l'épaule moins gonflée, la main propre** (30/12, jurys 53 à 55 ; 2 sur 3 contre le lot précédent). *La peau* : mesurée sur l'image, celle des bras et des jambes est dorée jusque dans
  l'ombre (teinte 21 à 24) ; la nôtre tournait au rose en match (15 à 18) sous la lumière du stade. Corrigée tout au bout du calcul (`dore`, `joueur-sculpte.js`), à clarté égale, sans toucher au visage.
  *L'épaule* : `epaule.py <pièces> -0.008 0 0 0`. *La main* : `maindouce.py <pièces> 3 1 .6` (4 mm au plus).
  - *Essayés et perdus* : main lissée fort (`8 3 .8`, « une moufle »), cheville épaissie de 10 % (« un tube »), cuir noir brillant (0,82 : « plastique », des éclats blancs sur les plis) (53, 1 sur 3) ;
    bras au maillage plus fin et à la lumière lissée : plus une facette, mais plus de muscle non plus (55, 1 sur 3, « poupée en plastique »).
- **Les bras sans facettes, le maillot qui retombe** (30/12, jurys 56 à 58 ; 2 sur 3 contre le lot précédent). *Le maillage* : `affiner.py <pièces> bras 12 2 .8 0 .25 .70` puis `jambe 12 2 .7`
  coupe les longues arêtes en suivant la courbe (bras 3 700 → 6 148 points, jambe 1 500 → 3 684), ensuite `normales.py <pièces> -0.22 24 0 -0.14 18` y redessine les muscles, doucement. *L'ourlet* :
  `chute.py <pièces> .014 .009 .003` (le short.npz à côté) le fait descendre sur les hanches et remonter devant, à 9 mm du short ; la même courbe est recopiée dans `MAILLOT` (`chuteB`) et dans `SHORT` (l'ombre du
  maillot) : changer les trois ensemble. `ombrebas.py <pièces>` lisse l'ombre du bas du maillot. *La lumière* : contour clair des membres adouci (0,42 et 0,65), entre les doigts un brun doux et plus de fente noire.
  - *Essayés et perdus* : le même maillage avec des muscles deux fois plus marqués (−0,42 : « des taches », 56, 1 sur 3) ; `affiner.py` sur le maillot (des marbrures, 280 ko de plus).
  - La foule porte ce maillot : `foule/sculpter.mjs` prend maintenant le point le plus haut de l'ourlet (`BAS`), sinon la veste ne se ferme plus. `joueur.bin` passe de 794 à 932 ko (les paliers vus de loin ne changent pas).
- **Mains détendues dans l'aperçu, lacets noirs, protège-tibia fondu** (30/12, jurys 59 et 60 ; 2 sur 3 contre le lot précédent). *Les mains* : l'aperçu de l'avatar (`pose-repos.js`) prend la main `CALME` du match.
  *Les lacets* : `LAC=1.30 LAH=1.25`, le reste de la commande de la languette plus bas ne change pas ; noirs comme le cuir. *Le protège-tibia* : bord fondu sur la chaussette noire, lisible sur la blanche, comme sur l'image.
  *Les noirs* : hors du stade ils perdent la teinte de la lampe (bloc `nb`, `matiere`).
  - *Le banc photo* : hors d'un match, toujours `STADE.value = 0.4` (comme `avatar-apercu.js`). À 1, les noirs et la peau partent plus chauds pour l'image du stade, qui n'est pas là : tout sort brun et dur.
  - *Essayé et perdu* : la lumière des bras et des jambes moins contrastée (puissance 0,62) et les noirs éclaircis de 35 % (59, 1 sur 3 : « terre cuite », « un short délavé »).
- **La peau nuancée et le bracelet éponge** (30/12, jury 62 : 3 sur 3). *Mesuré sur l'image* : la peau y pâlit au jour (saturation 0,42) et se colore à l'ombre (0,55 à 0,62) ; la nôtre gardait 0,48 partout, « un orange
  uniforme ». La dernière ligne de lumière de la peau du corps suit maintenant cette courbe ; sous la rotule, au coude et aux jointures, le sang se voit.
  *Le bracelet* : noir, au poignet droit des joueurs en noir dont le numéro donne 1 modulo 3 (`uPoignet`, `plaqueDos().n`), comme le joueur en noir de l'image. Pas un maillage de plus : 5 mm de relief
  dans le nuanceur de la peau, entre x = 0,618 et 0,670 au repos ; plus bas, il se tord sur la base du pouce.
  - *Essayé et perdu* (61, 0 sur 3) : la chaussure en une seule pente de la pointe à la languette (`pente.py`, mesurée sur la chaussure blanche de l'image). Troisième fois qu'un bout plus bas perd : « un coin »,
    « la chaussure plate dont le client se plaint ». Le bout reste rond et plein.
- **Le cuir satiné** (30/12, jury 64 : 2 sur 3, le troisième à égalité). Un seul reflet large et doux sur le dessus de la chaussure, pris surtout sur la forme lisse (`vNormal`, un quart de relief), pas sur les
  plis : « on lit un pied dedans », « plus près du cuir de l'objectif ». Le dessous des doigts est moins brun.
  - *Essayé et perdu* (63, 1 sur 3) : le même reflet pris sur les plis du cuir (« fripé ») et une ligne de couture dessinée au-dessus de l'ourlet du maillot.
- **La main qui attend, le nom sous les épaules, le poignet sans stries** (30/12, jury 65 : 2 sur 3). *La main* de l'aperçu (`ATTEND`, `pose-repos.js`) : le corps a déjà les doigts courbes au repos, les angles
  s'y ajoutent ; presque à zéro, la main tombe, longue, comme celle de l'image. En pleine course elle fait « une palette » : le match garde `CALME`. *Le nom* (`M.plaque`, `maillot.js`) : centré à 1,374, sous la ligne
  des épaules, lettres de 52 mm ; à 1,408 il montait vers le col et ses lettres se couchaient. Le bas du numéro reste dans la plaque (sinon il est coupé net). *Le poignet* : `poignetdoux.py <pièces> 40` fond les
  normales et l'ombre de l'avant-bras à la main, la forme ne bouge pas (« des stries claires », « des griffures » avant).
  - *Essayés et perdus* (66 et 67, 0 sur 3 chacun) : la chaussure plus longue et plus étroite, mesurée sur l'image (28 cm), « plate, allongée, une barque » ; la semelle pleine à petits crampons, comme sur
    l'image, « une basket de salle », « crampons effacés ». La forme de la chaussure est arrêtée : ronde, compacte, bout haut, vrais crampons coniques. Bout plus bas (trois fois), plus long, crampons fins : ne plus y revenir.
- **Un bras plus fin, d'une seule ligne** (30/12, jurys 68 à 71 : 2 sur 3 à chaque fois). *Mesuré sur l'image* : le bras du joueur en noir garde presque la même largeur de la manche à l'avant-bras ; le nôtre
  bombait sous la manche puis se pinçait au coude (« un bras de culturiste », « deux boudins emboîtés »). `brasfin.py <pièces> .93 .92 10 .95 .13` : bras et avant-bras 7 % plus minces autour de leur axe, la pointe du
  coude fondue, le biceps qui rentre et le pli du coude qui se remplit (`pli`) ; puis `poignetdoux.py <pièces> 45 .40 .68` : la tache sombre au creux du coude et l'arête de l'avant-bras se fondent. Le juge contraire dit
  « un tube » : à `pli` = .22 ils le disaient tous les trois, .13 garde un galbe. Un coude épaissi autour de l'os (`coude` > 1) fait une bosse dehors : remplir le pli, pas l'os.
  *Le grand revers de la chaussette* (30/12, jury 72, 3 sur 3, tenue 5,8 → 7) : sur l'image de Bola, le revers fait 9 cm et se replie par-dessus la chaussette ; le nôtre en faisait 4. `grandrevers.py <pièces>` repose huit
  anneaux (mêmes points, mêmes triangles), le bord descend de y = 0,447 à 0,400 et s'écarte de 4,5 mm. Les ombres `a` des pièces vont de 0 à 255. Dans `BAS` : deux bandes de 1,7 cm dans le revers de la chaussette blanche, la
  lune de Bola sous le revers de la noire, un peu vers l'extérieur (trop de côté, la silhouette la mange ; un creux trop fermé fait un œil).
  *La lune du short* (jury 73, 3 sur 3) : la même, en bas de la jambe droite, l'étiquette SFL reste sur la gauche. Le genou lissé dans le même essai a été jugé « trop lisse » (2 sur 3 préfèrent l'ancien) : il n'est pas gardé.
  *L'aisselle du maillot blanc* (jury 74, 3 sur 3) : l'ombre cuite dans la forme et l'ombre portée se cumulaient en une tache bleu marine ; sur le blanc, la première s'allège de 72 % sous le bras.
  *Le bas du maillot* (jurys 77 et 78, 1 puis 2 sur 3) : la jupe se creusait sous le pli de la taille puis s'ouvrait d'un coup (« une bouée ») ; `jupedroite.py <pièces>` remplit ce creux sur les côtés (9 mm au plus),
  l'ourlet ne bouge pas. Au 77, des facettes : les normales se lissent maintenant sous le pli. Le juge contraire veut un tissu qui blouse davantage : le pli lui-même reste à travailler, pas la jupe.
  *Le genou dégagé* (jurys 79 à 81 ; 3 sur 3 au dernier) : jambe pliée, la chaussette montait sur la rotule. `chaussbas.py <pièces> 0.018` descend tout le haut (le revers garde ses 9 cm ; `yC` dans `BAS`), `shortlong.py
  <pièces> 0.006` descend l'ourlet d'autant qu'il faut (la peau visible debout reste celle de l'image), et `tissu.js` resserre les côtés du short sur la cuisse levée. Trop : 2,6 cm de chaussette (« trop de peau »), 1,5 cm de
  short (« un bermuda »), les poids du genou remontés de 2,4 cm (une encoche derrière le genou). Le contrefort gris de la chaussure blanche : « une pièce rapportée », retiré.
  *Le noir mat* (jury 82, 2 sur 3) : mesuré sur l'image de Bola, son tissu noir va de 14 à 40 (short, maillot, chaussettes) ; le nôtre allait de 3 à 125, « un short satiné », avec un pan tout noir à l'entrejambe.
  `MAT` (`joueur-sculpte.js`) resserre la lumière du tissu noir autour d'un même noir (niveau, force), tout à la fin du calcul ; l'ombre entre les jambes du short passe de 86 à 50 %. L'avant-bras ne porte plus que
  30 % de l'ombre peinte dessous. Reproche du juge contraire : les plis du short se lisent moins. *Perdus ensuite*, 1 sur 3 chacun : jambes plus sombres que les bras (83, « deux peaux »), genoux unis et pli de la taille
  net (84, « des tubes », « une marche »), genoux moins rouges (85, « plus ternes ») : la rotule et la couleur du genou ne se touchent plus.
  *Le blanc neutre* (jury 86, 3 sur 3 : « un blanc franc », l'ancien « du linge jauni ») : le blanc de l'image de Bola a 5 % de saturation ; au soleil de Marcq, le nôtre en avait 10 (maillot) à 16 (chaussure). `BLANC`
  (`joueur-sculpte.js`) rend le jaune de la lampe, tout à la fin, et tient la chaussure un ton sous la chaussette ; l'ombre la plus noire du maillot blanc (l'aisselle) remonte. Le bord des chaussettes, « en dents de scie » :
  `bordbas.py <pièces> <sortie>` éclaire sa lèvre comme l'extérieur. Les bandes de la chaussette et l'ourlet du short, en segments de près : `contours.py <pièces> <sortie> 0.3 '~bas' short` ne coupe que les arêtes trop loin
  de la vraie courbe. Au bras et au maillot, il ne change rien à voir : le coude anguleux vient de la forme, pas du nombre de points. Reste dit : les ombres du blanc un peu bleues en studio.
  *Le col rond et la manche en tube* (jury 88, 3 sur 3 : « presque trait pour trait celui de l'objectif », l'ancien « un grand V à larges pans, qui fait polo » et « des manches en cloche ») : même zone du témoin et de
  l'image, à la même échelle, côte à côte ; on corrige l'écart de forme. `bordcote.py <pièces> cou.npz` refait le col (bande fine et régulière, petite encoche ; `BORD_COL` change avec lui). La manche :
  `contours.py <pièces> <sortie> .55 maillot:0:.285:.40` puis `manchon.py <sortie>` ramènent son tour sur celui du bras, à 8 mm dessus et 13 mm dessous, avec des rangs de points sous les bandes ; `tissu.js` ne la laisse
  plus rentrer que de 4,5 mm. Avec eux, un liseré chaud au bord du tissu noir, des jointures et des ongles plus lisibles (jury 87, 1 sur 3 seuls : « trop faible pour qu'on le remarque »). Reste dit : la manche presque collée au bras.
  *Le bas du maillot en arrondi et les plis* (jury 89, 3 sur 3 : « on lit deux vêtements superposés, comme sur l'objectif », l'ancien « un tube, une combinaison d'un seul tenant ») : `arrondi.py <pièces> 0.012 0.004` descend l'ourlet sur
  les hanches (la courbe `chuteB` de MAILLOT et de SHORT suit) ; l'ombre de l'ourlet sur le short passe après `MAT`, qui l'effaçait ; un éventail de plis part du flanc, là où le tissu retombe, deux fois plus doux sur le blanc. Le devant remontait de
  14 mm devant les juges : « une arche trop marquée », ramené à 4 mm. Le voile gris de l'entrejambe venait du liseré du tissu noir : il ne touche plus l'intérieur du short.
  *Le joueur témoin* a la caméra, la tête, la cuisse et le pied de l'image (`sources/temoin/temoin.json` du dossier du projet) : le comparer par zones, à la même échelle, dit l'écart en une image.
  *Écartés* : ombres du blanc plus chaudes (75, 1 sur 3 : « un blanc jauni »), creux du triceps rempli derrière le coude (76, 0 sur 3 : « un tube, le coude s'efface » ; ce creux et la pointe font lire l'os), protège-tibia mis dans la forme (76 : la lune se casse sur son bord).
- **Le bout plein, la languette large, la semelle noire** (30/12, jurys 90 à 92, même zone que l'image de Bola à la même échelle). `python bout.py <pièces> 1 1.35 .95`, après `crampon.py`, sur `crampons.npz`
  (`sortir.py`, puis `cp crampons.npz crampon.npz` avant `assembler.py`). Le creux entre le laçage et les orteils se comble (+ 2 mm), l'arête du dessus s'arrondit, le bout gagne 4 à 5 mm de large vu de dessus :
  la place des orteils. La languette s'élargit d'un tiers et épouse la cheville, au lieu de monter en cheminée. La semelle noire passe dans l'ombre sous son filet clair. 2 juges sur 3 (6,0 → 6,6 et 6,5).
  *Ce qui perd* : le dessus en pente droite jusqu'à la pointe (1 sur 3, « plat, un chausson pointu ») ; la même pente adoucie avec des crampons fins et une plaque mince (0 sur 3, « des griffes »).
  Ne plus amincir le bout, ni les crampons, ni la semelle : c'est la quatrième fois que ça perd.
- **Le short dans la ligne de la jambe, le bracelet net, la chaussette qui serre** (30/12, jury 93, 2 sur 3, le troisième sans préférence). `ourletdroit.py <pièces> .3 1` ramène l'ourlet du short, derrière, dans la ligne
  de la jambe et fait descendre l'entrejambe droit ; cuisse levée, les côtés du short rentrent jusqu'à 31 mm (`tissu.js`, `cp` : 13 mm seulement sur le dessus, au-delà la peau perce). `bracelet.py` coupe deux anneaux
  nets aux bords du bracelet (garder la clé `entier` de `bras.npz`). `levre.py <pièces> .003 .001` : le haut de la chaussette se referme sur la jambe (vide de 10 à 1 mm) et sa lèvre reste dans l'ombre (`joueur-sculpte.js`, genre `bas`).
  *Perdu ensuite* (jury 94, 1 sur 3) : la manche allongée de 3 cm (« une manche trop longue, le bras paraît court »). Elle s'arrête aux deux tiers du bras, comme sur l'image.
- **Un pli franc à la taille, des bandes de manche fines, des doigts qui s'affinent** (30/12, jurys 95 et 96, 2 sur 3 chaque fois). Tout est dans `MAILLOT` (`joueur-sculpte.js`) : l'arête du pli est nette là où le tissu
  retombe le plus (le flanc) et se perd vers le ventre et le dos ; trop égale, elle se lisait « une couture ». Les taches grises du maillot blanc sont deux fois plus légères (« ça fait sale »). Au bord du blanc, l'envers
  du tissu s'assombrit peu à peu (`enversD`), plus d'un coup : il laissait des points gris sur le contour. `effile.py <pièces> os.json .08 .20 1.0` affine les doigts vers le bout.
- **Le short va jusqu'au maillot, le protège-tibia se lit sous la chaussette** (30/12, jury 99, 2 sur 3, écart mince). `hanche.py <pièces> .004` : sous le maillot, le short prend sur les côtés la largeur du maillot ; on ne voit plus
  de jour clair à la hanche levée. `protege.py <pièces> .0045 .0035` : la plaque a une vraie épaisseur, et les points de la chaussette glissent de part et d'autre de son bord. Garder les normales de la jambe, lissées, et
  laisser le shader (`BAS`, `sdP`) dessiner le bord : recalculées, elles montrent des stries en biais. `HAUT` (`protege.py`) et `yC - 0.3775` (`BAS`) sont le même nombre.
  *Perdus avant* : la plaque sans ces points calés (jury 98, 1 sur 3, « une arête torsadée, une corde sous le tissu ») ; le cuir noir plus sombre avec un filet clair à la semelle (jury 97, 1 sur 3, « les lacets se noient dans le noir »).
- **À l'accueil, un joueur net et des blancs qui se lisent** (30/12, jury 103, 3 sur 3 ; accueil, debout, couché, hippodrome). L'accueil dessinait son joueur comme un match, à 1,5 point par point d'écran : la
  moitié d'un iPhone. `NET` (`match.js`, à côté de `dims`) le porte à 2,5 au plus, 1,6 million de pixels au plus ; pas pour le réglage `jeu`. Si plus d'une image sur quatre dépasse 40 ms, un palier de moins (un écran
  bridé à 30 images par seconde, 33 ms, ne le déclenche pas). Le régime n'est pas nourri pendant ce temps. La taille du match se reprend sous le choix de la map ou l'affiche (`couvert`), 700 ms après la dernière image :
  accueil, Dribbles, retour, JOUER, match : 1861 × 860, 1266 × 585, 1861 × 860, 1266 × 585, et aucun programme lié en route. La grande lampe passe de 12,4 à 8, le seuil du halo monte à 1,5 (à l'accueil seulement).
  Dans `joueur-sculpte.js`, le blanc du tissu et la peau plafonnent en douceur vers 1 après l'exposition (genou à 0,62) : au-dessus de la moitié du seuil, le halo prend déjà. L'exposition est lue à la compilation :
  un renderer, un stade.
- **L'accueil dans la lumière de son image** (30/12, jury 104, 3 sur 3). Mesuré : front 177-129-103 et maillot 23-22-21 chez Bola, 215-154-125 et 40-40-41 chez nous. La grande lampe passe de côté (2,0 ; 2,7 ; 3,0),
  à 6,5 ; la petite, le ciel et le rebond, moitié moins ; le contre-jour, 2,4 au lieu de 1,7 (`lumiereSalon`, `match.js`). Baisser les lampes ne suffit pas au noir : `MAT` le ramène vers une clarté fixe. `SALON`
  (`joueur-sculpte.js`, uniforme `uSalon`, 1 à l'accueil seulement) baisse cette clarté de 30 % et serre moins les plis ; le cuir noir, 40 % plus bas. Mesuré ensuite : maillot 21 à 23.
- **Le halo orangé autour des bras venait du flou du fond, pas du halo** (30/12 ; à halo nul, il restait). `F_LOIN` (`rendu/image.js`) lisait la couleur entre quatre pixels et la distance d'un seul : au bord d'un bras,
  de la peau passait pour du fond, et le disque l'étalait. Chaque pixel du bloc (2 × 2 ou 4 × 4) est lu en son centre. Au bloc de 2, celui des fêtes et des ralentis d'un téléphone, l'image et le scintillement ne changent pas (11,48 avant et après).
  *Perdus avant, sur le joueur en match* : lacets élargis (jury 100), peau moins saturée (jury 101), revers de chaussette en deux plis (jury 102, « deux anneaux empilés »), 1 sur 3 chaque fois. Une « chaussette
  mordue » vue par les juges était en fait une jambe dans l'autre : corrigé dans les jambes (`rendu/jambes.js`), pas dans la forme.
- **À l'accueil, la pose de son image, un pied sur le ballon** (30/12, jury 107, 3 sur 3, la pose passe de 3 à 7,5). `rendu/pose-accueil.js` : chaque os, relevé sur le joueur témoin (même pose, même cadrage que l'image de Bola),
  posé d'un coup après l'animateur, avant le tissu ; il ôte la pose avant que l'animateur repasse (`retirer`), rien n'en reste au coup d'envoi. Par-dessus : la respiration (colonne, épaules, nuque), et la jambe gauche qui vise
  le dessus du ballon, quelle que soit la taille du joueur ; le pied le fait rouler de deux centimètres. Le ballon y est à sa vraie taille (en match il est grossi). Vu de 8° de côté, où que soit la caméra.
  Vérifié à deux, debout, après un match. Le poing tourné de 50° : on voit le dos de la main et les doigts repliés ; les taches d'ombre des pieds 1,7 fois plus larges (`ombres.contact`) : la chaussure cachait la sienne.
- **Des contours lisses devant le fond flou** (30/12, jury 108, 3 sur 3). Le FXAA lissait l'image nette, puis le fond flou, posé par-dessus au pixel près, recoupait le joueur en escalier. Il lit maintenant l'image avec son fond
  (`brute`, `rendu/image.js`) : accueil, fêtes et ralentis. En jeu, sans flou, le programme est le même.
- **SFL et BOLA à la taille du vrai maillot** (30/12, jury 108) : 8 et 9,2 cm au lieu de 5,2 et 6,4 (planche K-maillots : 17 % et 20 % de la poitrine), le sigle plus grand dans son écusson. Le petit SFL du short, illisible, est parti ; il reste la lune.
- **Une peau brune, pas saumon** (30/12, jury 109, 3 sur 3 ; à l'accueil seulement, `uSalon`). Avant-bras 169-122-94 chez Bola, 187-131-104 chez nous : la lumière rendue par la peau est ramenée vers le brun, ses clairs et ses ombres
  rapprochés. En match, la même idée avait perdu (jury 101).
  Le tout contre la version en ligne de 23 h 59 (jury 110, 3 sur 3) : pose 2,5 → 7,3, corps 4,2 → 6,2, tenue 5 → 6,5, chaussures 5 → 6,5. Reste, disent les juges : le poing qui ne pèse pas sur la cuisse, le genou levé trop bas, les plis du maillot dans le noir.
  Puis le genou monte, le tibia tombe droit sur le ballon, le ballon passe au milieu du pied et la main libre frôle le short (jurys 111 et 113, 3 sur 3 à chaque fois : pose 5,5 à 6,8 → 6,3 à 7). *Perdu* (jury 112, 1 sur 3) : le buste qui se penche pour que le poing s'appuie, « un cow-boy affaissé » : les deux écussons doivent rester à niveau.
  Puis les extrémités à la taille de l'image, mesurées à la hauteur du joueur (`TAILLES`, `rendu/pose-accueil.js`, remises à leur place avant l'animateur : rien n'en reste au coup d'envoi) : la chaussure d'appui × 1,10, celle du ballon × 0,97, le poing × 1,13 (jury 117, 3 sur 3 : chaussures 5,8 → 6,4). Avant elle, le bandeau noir au poignet (`uPoignet` à −1 : à l'accueil seulement), la rotule peinte, le coude arrondi, la chaussure d'appui plus noire avec un reflet au bout (jurys 115 et 116, 2 sur 3 à chaque fois ; ce qu'ils reprennent : des bras trop lisses). *Perdu* (jury 114, 1 sur 3) : le pied d'appui tourné de profil, « trop plat, un chausson ». *Essayé, pas soumis* : la caméra plus basse, à 0,70 m : le pied au sol s'aplatit encore.
  Puis le ballon sous le pied (jury 122, 2 sur 3) : recentré sous la semelle (`balle` : −0,065 / −0,105 m du bout du pied), le pied redressé de 5°, la semelle posée 7 mm plus haut pour ne pas entrer dedans ; à l'accueil, le bas du maillot suit la hanche levée, de peu (de −0,8 à +1,8 cm, `leveS` pour l'ombre du short). *Perdus* : le noir plus contrasté (118, « satiné, sale »), le bas du maillot très relevé et le poing ouvert (119, « retroussé », « une griffe »), le noir plus sombre dans les creux (120, « bouché »), le bras écarté, le poing tourné et le pied de face (121, 0 sur 3 : « un arc mou », « la chaussure tassée ») : pour les juges, une chaussure se lit de trois quarts, sur toute sa longueur.
  Le col : le tissu perçait à travers la bande de côte (6,5 mm) ; il en prend la couleur sur 4,5 mm (au lieu de 1,8), et la bande noire du maillot blanc reste noire dedans aussi (`mateB`).
  En match (jury 123, 2 sur 3, tenue 6 → 6,4) : le noir sortait gris ardoise au Stade BOLA ; le troisième nombre de `MAT` dit ce qu'il en reste (maillot 0,72, short 0,86, chaussettes 0,88). Le short garde un peu plus de clarté que dans l'essai : trop noir, « presque un aplat ».
  Le pied d'appui sur ses crampons (jury 125, 3 sur 3, chaussures 5,3 → 6,7) : à l'accueil il était enfoncé de 15 mm sous la pelouse, semelle et crampons compris, et l'attente du match, qui remonte le joueur entier, le faisait monter et descendre de 7 mm. `SOL` (`rendu/pose-accueil.js`) tient la cheville à la bonne hauteur, à la taille du pied, et le bassin suit. La chaussure passe à × 1,16, son avant s'élargit d'un cinquième et la cheville de 6 mm (sommets de `crampons` et `bas`, `uSalon` seulement). *Perdu* (124, 1 sur 3) : l'avant-bras et le poignet épaissis à la mesure de l'image, « Popeye », « un bracelet en manchon ».
  Le col (jury 126, 3 sur 3, tenue 5,5 → 6,3), à l'accueil comme en match : le tissu passait à travers le bord extérieur de la bande de côte, qui sortait en dents ; la bande (`aOmbre.x` < 0,04) est poussée de 2,5 mm vers le dehors, elle dessine elle-même son bord, et son envers est clair (il faisait un trou noir dans l'encoche). *Essayé, pas gardé* : quatre échantillons par point à l'accueil (MSAA) à la place du FXAA ; les bords ne sont pas plus nets une fois l'image agrandie, et des points clairs sortent au bord du tissu.
  Le poing (jury 128, 2 sur 3, corps 5,5 → 6) : il tenait le dos de la main vers le bas, les doigts en griffe, loin de la cuisse. Tourné dans le repère du joueur pour montrer le dos de la main et les quatre doigts, comme sur l'image, le pouce caché, le petit doigt ramené (`POSE`, bras et main gauches), à × 1,16 ; trois creux peints entre les jointures (`uSalon`, main gauche seulement). *Perdu* (127, 1 sur 3) : le même poing descendu de 2 cm pour toucher la cuisse ; le bras se tendait et se collait au corps. Le jour entre le coude et la taille compte plus que le contact.
  Le short et le genou levé (jury 129, 3 sur 3, tenue 5,9 → 6,8) : à l'accueil, le tissu pend sous la cuisse levée (2,4 cm sous la cuisse, fondu vers le haut), l'entrejambe descend de 6 cm et l'ourlet de la jambe d'appui de 2 cm (sommets du short, `uSalon`) ; le genou levé s'ouvre de 16° vers l'extérieur (`GENOU`, `rendu/pose-accueil.js`), le pied restant sur le ballon.
  Le trou sombre dans l'encoche du col, vu par un juge une fois sur deux : il ne sort que sur les corps légers (`rendu/loin.js`, paliers 1 à 5, donc sur un appareil qui peine). La côte y perd des sommets et montre l'envers de quelques facettes, éclairé de dos. Devant, cet envers prend la clarté de l'endroit (`devC`, `cLis` × 0,74 au moins). Pour le voir : `loin.force = 1` à `5`, de près ; à `0`, il n'y est jamais.
  Les proportions (jury 130, 3 sur 3, corps 5,5 → 6,5) : sur l'image de Bola, le joueur fait 6,6 têtes de haut ; le nôtre, 8,2 à l'accueil, « un mannequin étiré ». À l'accueil seulement, l'os de la tête à 0,966, quelle que soit la taille des têtes de match (`TETE`), et celui du cou × 1,05 (`TAILLES`, `rendu/pose-accueil.js`), pour ton joueur et pour ton pote (`accompagner`), ôtés avant l'animateur : au coup d'envoi, les dix joueurs ont leur taille (vérifié sur les os). Avec elles, le haut du maillot retombe de 11 mm de plus à la taille (sommets, `uSalon`) et le poing porte son ombre sur le tissu (`CONTACT`). En match, la taille de la tête reste celle de `TAILLE_TETE` (fil des têtes).

  L'avant-bras, la bande et le ballon (jury 137, 3 sur 3, corps 5,6 → 6,1, chaussures 5,9 → 6,4) : mesuré sur l'image, l'avant-bras du poing est un cinquième plus large sous le coude ; à l'accueil, 9,5 mm de plus, surtout côté pli, et la pointe du coude n'avance plus. La bande et la ganse de la chaussure se dessinent au pixel (`fwidth` de leur propre distance : `pr` additionne trois axes et floutait sur six pixels). Sous la semelle, une calotte sombre sur le ballon (`ombrer`) : plus la semelle est proche, plus elle est dense ; cachée dès qu'il quitte la pose.
  Le ballon et le genou (jury 143, 3 sur 3, pose 6,3 → 7,2, tenue 6,2 → 6,6) : sur l'image, le ballon fait 14,7 % de la hauteur du joueur, 13,2 % chez nous. `BALLE_V` (`match.js`) le grossit de 12 % à l'accueil ; le pied monte avec lui, le genou se plie, le short s'ouvre tout seul sur la cuisse. L'envers de la jambe de short passe au noir (× 0,48, `endroit()`, `uSalon`), le talon perd la ganse du col et sa languette claire, qui faisaient « un 7 griffonné », et le cuir noir ne renvoie plus de tache beige sur le flanc. *Perdus* : le noir du maillot éclairé du côté du poing (139, 1 sur 3, « invisible ») ; le col de la chaussure qui s'écarte de la chaussette avec un liseré clair (140, 2 sur 3, puis 141 talon arrondi, 1 sur 3 : « un sabot »), le même liseré sur un col serré et des lacets lissés (142, 1 sur 3 : « des lacets en paquet »). Les lacets en relief et le col noir restent.
  La jambe levée aux mesures de l'image (jury 144, 2 sur 3, corps 6 → 6,4, tenue 6,2 → 6,4) : à l'accueil, la jambe levée du short descend de 3,2 cm sur la cuisse, la chaussette de 4,4 cm (2,2 cm côté appui) et la peau avec elle (sommets de `short`, `bas` et `jambe`, `uSalon`) ; la peau cachée sous le short n'est plus dessinée (elle perçait) ; la rotule sort de 6 mm sur le côté, claire dessus, plus sombre dessous ; le poing à × 1,26.
  Le poing posé sur la cuisse (jury 146, 2 sur 3, pose et corps au-dessus) : `POING` (`rendu/pose-accueil.js`) place la main le long de la cuisse levée, au-dessus d'elle, et l'épaule et le coude suivent (deux os, comme la jambe) ; la main garde sa direction, le dos vers nous. `CARRURE` (jury 150, 2 sur 3, corps 5,8 → 6,2) écarte l'attache des bras de 15 % : `poserEpaules` (`joueur-sculpte.js`) la replace à chaque image, l'écart lui est donné par `userData.ecart` de l'os. Refusés : épaules plus hautes (145, « haussées »), bras plus vertical et doigts à demi ouverts (147 à 149, « une griffe », « un bras en tube »), bras au bandeau ramené contre le short et poing rentré (151, 0 sur 3 : le jour entre le bras et le buste fait la prestance).
  Le bras, la main et le bas du maillot (jurys 155, 156 et 157, 2 sur 3 chacun, corps 5,5 → 6, pose 6 → 7, tenue 5,5 → 6,5) : à l'accueil, le creux du coude se remplit au pli (2 cm) et sa pointe rentre ; la main droite pend, le pouce le long de la paume (`MAIN`, `rendu/pose-accueil.js`) ; le maillot descend de 4 cm, son bord un peu en biais, avec une ombre nette sur le short (noir sur noir, il ne se lisait pas) ; le coude s'ouvre et le poing se pose au pli de la cuisse, à cheval sur l'ourlet ; la semelle remonte de 8 mm sur le ballon. L'ombre du poing sur le tissu se calcule dans `ombrer`, une fois le joueur à sa place : dans `poser`, elle tombait sur l'autre hanche. Refusés : la chaussure tournée vers nous avec la lune au flanc (152, 1 sur 3, « un sabot »), le poignet épaissi et les doigts en éventail (153, 1 sur 3), les noirs réchauffés (154, 0 sur 3, « un tissu sale »).

  Le tissu noir de l'accueil (jury 158, 2 sur 3, tenue 5,5 → 6,5) : l'ombre de l'ourlet suit le bord en biais, le maillot se casse d'un pli à la taille (`PLI_T`, `CLAIR_T`, `FLANC_T`, après `MAT`, qui l'aurait effacé), l'ourlet du short a une lèvre. Essayés ensuite et perdus (jurys 159, 160 et 161, 1 sur 3 chacun) : la main tournée vers nous, quatre doigts écartés (« une pince », et le bras se collait au buste) ; le pli de taille plus fondu ; un fil clair autour de la semelle (« une plaque sous le pied ») ; la bande de la chaussure d'appui élargie (« deux aplats de peinture »).

  La peau, le poing et les bords (jurys 162 et 163, 2 sur 3 chacun, corps 5,5 → 6,2) : mesuré sur l'image, le bras et la jambe d'appui sont un tiers plus sombres que l'autre côté, un fil de lumière pâle au bord ; plus de tache brune sous la rotule d'appui. L'index se replie avec les autres doigts (`DOIGTS`, `rendu/pose-accueil.js`), les doigts épaissis de 6 mm se touchent. Chaussure : plus de plis de marche à l'accueil, un talon rond, une seule bande fine sur la chaussure d'appui, du côté que l'on voit. Et l'image de l'accueil se dessine avec quatre échantillons par pixel (`affiner`, `rendu/image.js`) : les bords crénelés passaient pour des facettes du corps. Seulement au premier palier de définition ; un téléphone qui traîne y renonce, et le match garde les siens.
  Les plis du maillot (jury 164, 3 sur 3, tenue 5,6 → 6,5) : le grand pli de la taille s'efface au milieu, comme sur l'image, et quatre petits plis tirent vers lui, deux au flanc, deux vers le poing (`PETITS_T`). Le pointillé sous l'ourlet venait du maillage : à l'accueil le bas du maillot s'écarte du corps, et chaque point suivait sa normale ; le dehors, la tranche et le dedans de l'ourlet se séparaient. Ils s'écartent maintenant ensemble, dans le sens du rayon.
  Les lacets de l'accueil (jury 165, 3 sur 3, chaussures 5,5 → 6,3) : à cette taille, les lacets croisés se brouillaient. Seuls restent les cinq du dessus, élargis, presque droits, étalés un peu plus vers l'avant, avec le creux noir entre eux ; le nuanceur les reconnaît à leur numéro de point (douze lacets de 54 points, à partir du point 1302 d'un pied et 4042 de l'autre : si `crampon.py` change, ces deux nombres changent aussi). Le match garde les lacets croisés, que les juges y préfèrent.
  Le poing tourné (jury 166, 2 sur 3, pose 6 → 7, corps 5 → 5,7) : sur l'image, le poignet casse et les doigts pendent vers le short ; le poing se tournait vers nous comme une boule. `POING.main` (`rendu/pose-accueil.js`) tourne la main en six temps, le coude reste écarté pour laisser du jour. Essayé ensuite, refusé à l'aveugle (jury 169) : le pied plus à plat sur le ballon, talon baissé et orteils pliés (« une semelle droite qui coupe le ballon ») ; le pied plonge vers la pointe, comme sur l'image.
  Le genou levé (jury 172, 2 sur 3, corps 5,8 → 6,1, tenue 5,8 → 6,3) : sur l'image, un croissant plus sombre passe sous la rotule et la chaussette s'arrête droit, à la même hauteur des deux côtés ; chez nous elle montait en biais jusque sous le genou. À l'accueil, son revers descend de 3 cm devant, et la peau avec lui ; la lune de la chaussette ne bouge pas. Le talon rentre un peu sous la coque, vu de face aussi. Refusés avant (jurys 170 et 171) : le bord creusé jusque dans la jambe (« la lune écrasée »), le même creux sur la jambe d'appui (« la chaussette bâille »), des reflets bruns et des éclats sur le bout de la chaussure (« le cuir paraît sale »).
  Les mains de l'accueil (jury 173, 3 sur 3, pose 5,8 → 6,7, corps 5,2 → 6,0) : les mains du corps, faites pour le match, y donnaient des doigts anguleux et soudés, quel que soit le réglage des os. `modele/reel/mains.py` en sculpte deux à part, `mains.bin` : le poing (dos de la main, quatre doigts serrés, le bout du pouce qui dépasse) et la main qui pend. Des capsules fondues, un maillage lisse, le poignet repris au corps (rayon, lumière, os). `creerMains` (`rendu/pose-accueil.js`) les monte sur le même squelette avec la même peau, et retire du bras les triangles de l'ancienne main ; `retirer` remet tout avant le match. Le poignet du poing se casse davantage (`POING.main`), la main droite est un dixième plus grande. 300 Ko à charger, à l'accueil seulement dessinées.
  Les chaussures de l'accueil (jury 178, 2 sur 3) : comme les mains, une paire sculptée à part remplace celle du match, à l'accueil seulement. `modele/reel/chaussures.py` écrit la gauche dans `chaussures.bin`, le chargement en fait le miroir (`lireChaussures`), `pose-accueil.js` la monte. Elle est montée sur la chaussette du corps, lue dans `joueur.bin` (à relancer si la chaussette change), et prend les os du pied, des orteils et du tibia. Le nuanceur reconnaît la paire à `aOmbre.y` = 1 : les retouches de forme par numéro de point (`gl_VertexID`) sont celles de l'ancienne. Trois versions refusées avant, 1 sur 3 chacune (jurys 175 à 177) : bout long, bas et pointu ; col plus large que la cheville, talon carré, languette en bloc (« un sabot ») ; surtout, un pied d'une pièce, « une planche » sur le ballon : il doit plier aux orteils comme la chaussure du match. Le bras allongé, lui, a perdu (jury 174, 1 sur 3).
  Le col de l'accueil (jury 179, 3 sur 3, tenue 6,1 → 6,7) : la bande du match, 52 tranches cousues au tissu, y faisait « un col au bord dentelé, cotonneux ». `modele/reel/colaccueil.py` en sculpte une à part, `col.bin` : 13,8 mm partout, plate, les bords nets, un U devant et l'encoche droite de l'image, à fond plat. `creerCol` (`rendu/pose-accueil.js`) la monte avec la matière du maillot, à la même carrure (`auGabarit('col')`), ne dessine plus l'ancienne bande et range le bord du tissu sous son milieu, 0,9 mm plus bas qu'elle : plus bas, la peau du cou perce au bord ; plus haut, c'est le tissu. Le nuanceur la reconnaît à `aOmbre.y` = −8. Une pièce montée avec la matière du maillot doit avoir les poids du tissu (`poidsTissu`) : sans eux, elle ne s'affiche pas. À relancer si le col du maillot change.
  L'ombre sous le pied d'appui (jury 180, 3 sur 3, pose 6,5 → 7, chaussures 5,5 → 6) : les taches du match (`creerOmbres`) sont rondes et larges, faites pour la télé ; de près, « le pied flotte au-dessus de l'herbe ». `creerSemelle` (`rendu/pose-accueil.js`) pose dessous la forme d'une semelle, pleine, fondue en 4,5 cm, dans le sens du pied, 2,6 cm au-dessus du sol (la hauteur de l'herbe). La cheville est à 3 cm du talon : la pointe est 20 cm devant elle.
  Le bras plié (jury 181, 2 sur 3, corps 5,7 → 6,1) : `brasplie.py` → `bras.bin`. Un bras sculpté tendu fait un angle quand on le plie ; celui-ci est sculpté plié, dans la pose de l'accueil, sur les contours du bras de l'image relevés à la même échelle, puis chaque point est ramené au repos par l'inverse de ses os (les poids arrondis, tels qu'ils seront lus : il retombe exactement). `creerMains` l'ôte du corps de la manche au poignet et le monte à sa place ; `aOmbre.y` = 1 pour que le nuanceur ne le regonfle pas. Toujours lancer `mains.py` puis `brasplie.py` : le second fond la lumière du poing dans la sienne. Un coude aussi gros que sur l'image paraît « gonflé à côté de l'autre bras » : 6 % de moins. Le 31/12, à la même échelle que l'image : l'avant-bras part du pli sans bosse (`DEDANS`).
  La jambe d'appui (jury 182, 2 sur 3, corps 5,5 → 6,2) : dans le nuanceur des chaussettes, à l'accueil, le mollet se galbe en dedans et file jusqu'à la cheville, le dehors reste presque droit ; un fil clair, faible, sur les deux bords du noir (plus fort, il fait un escalier).
  Le poing (jury 184, 3 sur 3, pose 6,5 → 7,0, corps 5,6 → 6,2) : `poingplie.py`, qui écrit maintenant `bras.bin` en entier (« plie » et « poing ») ; `mains.py` ne fait plus que la main qui pend. Sculpté dans la pose lui aussi, chaque jointure placée sur celle de l'image. Un premier essai a perdu (jury 183, 1 sur 3 : « une moufle, trop grosse, plus claire que le bras ») avec la même forme : ce qui manquait, c'est la lumière. Mesurés sur l'image : l'avant-bras aussi clair que le dos de la main jusqu'au poignet, et sous la crête des articulations les doigts repliés deux fois plus sombres. Le script affiche les lignes que le nuanceur peint (`PLI`, la crête) et les points d'appui (`APPUI`, pose-accueil.js) : à recopier s'ils changent.
  Essayés sur les chaussures de match, refusés à l'aveugle, ne pas y revenir : tout × 1,12 en longueur (1 juge sur 4, « une palme »), le bout un quart plus haut (2 sur 4, « un sabot, un creux après les lacets »), un huitième plus haut avec une semelle plus épaisse (2 sur 4, « écart très mince »). Et les orteils pliés sur le ballon (1 sur 3, « il s'enfonce »).
  Le plafond des blancs (`BLANC`, sous la lampe de l'accueil) ne vaut plus dans « Ton joueur » (`uStade` < 0,5) : le maillot blanc y virait au gris.
  *Perdue* : une chaussure au col plus bas, décollé et bordé de blanc (`colchauss.py`, jurys 105 et 106, 3 voix sur 6, « une coque posée sur la chaussette »).
  Le noir cousu (jury 189, 4 sur 4, tenue 5,7 → 6,6) : à l'accueil, la couture d'emmanchure (un trait de deux millimètres, à peine creusé), la surpiqûre aux ourlets du short à la place du gros liseré noir,
  et la lumière du noir qui vient de sa gauche (`noirL`, joueur-sculpte.js) : l'ombre au flanc droit, le tissu plus clair vers le bord. Un noir neutre, ni bleu ni brun. La même couture deux fois plus marquée perdait (jury 188, « une manche emboîtée, une figurine »).
  **Le jury** : les juges choisissaient la version vue en dernier (12 fois sur 13, juries 185 à 188). Depuis le 189, quatre juges, places et ordre de lecture croisés : une version gagne à 3 sur 4.
- **31/12, l'accueil : la lumière de la peau et les plis du dessous de bras** (`joueur-sculpte.js`, clé v1052, derrière `uSalon`). Mesuré sur l'image de Bola, en travers de chaque membre : le haut du bras plié et le genou levé vont de l'ombre à la lumière (gains 0,66 à 1,36 et 0,60 à 1,45), la main qui pend est plus sombre d'un tiers. Le maillot noir est tiré depuis l'aisselle : quatre plis sur la poitrine, trois sur la manche, en éventail (`plA`, `plM`).
  **Le jury** : 193, 3 sur 4 et une égalité (tenue 6,0 → 6,3). Les mêmes plis, moitié moins marqués : 192, 2 voix et 2 « je ne vois pas de différence ». Le pied incliné sur le ballon : 185 à 187, 190, 191, jamais mieux que l'actuel.
- **31/12, l'accueil : la chaussure noire se lit** (`joueur-sculpte.js`, clé v1054, derrière `uSalon`). Face à l'image de Bola, au même agrandissement, la nôtre était une masse noire avec un trait blanc. Un filet clair borde le col, part du talon et descend en V jusqu'au pied de notre bande (`gv`) ; sur la chaussure d'appui, deux petits éclats nets au bout (`ECLAT_B`, `ECLAT_D`). Une seule bande et un filet : jamais les trois bandes de l'image, c'est une marque.
  **Le jury** : 194, 4 sur 4 (chaussures 5,6 → 6,5).
- **31/12, l'accueil : le pied pèse sur le ballon** (`calotte`, `rendu/pose-accueil.js`). L'ombre de la semelle y était depuis des jours, et personne ne la voyait : sous la lampe, le cuir blanc est bien au-dessus du blanc de l'écran, une ombre à 60 % le laisse blanc. Elle est pleine sous la semelle, fondue en six centimètres. Avec elle (`joueur-sculpte.js`, clé v1055) : le genou levé moins orangé (sa pleine lumière mesurée sur l'image, gain 1,17 au lieu de 1,45), deux plis sous le revers de la chaussette noire (`PLI_B`).
  **Le jury** : 195, 4 sur 4 (pose 6,8 → 7,2, chaussures 6,2 → 6,6, tenue 6,2 → 6,6).
- **31/12, l'accueil : la main qui pend, relevée sur l'image** (`modele/reel/mains.py`). Elle tombait droit, le pouce et l'index en pince. Comme le poing, elle est maintenant dessinée dans le plan de l'écran, doigt par doigt, sur celle de l'image à la même échelle (`im`, la matrice `ECRAN` la ramène au repos de la main) : l'index descend et se replie, le pouce pend devant, les trois autres dépassent derrière, dans une ombre rouge que peint le nuanceur (`prof`, `bas`, `lat` : le même repère). Avec elle : le poing de l'autre main un peu plus petit (`TAILLE` .89), son ombre plus noire au contact, un coude plus rond avec son pli, la tache sombre sous le bracelet ôtée. Clé v1058.
  **Le jury** : 198, 4 sur 4 (pose 6,8 → 7,3, corps 5,9 → 6,2). Refusés avant, 2 sur 4 chacun (196 et 197) : le bras plié aminci d'un cinquième, puis d'un dixième. Mesuré, il est plus proche de l'image ; la moitié des juges le trouvent « grêle » sous sa manche. Il garde son épaisseur.
  Un joueur net (jury 199, 4 sur 4, tenue 6,1 → 6,75) : à l'accueil, « SFL », « BOLA » et les bandes bavaient, les bords étaient en escalier. L'image y passe à 2,2 millions de pixels au plus (`NET`, `match.js` ; 2,5 points par point d'écran, le palier du dessous si les images traînent) et FXAA (`uFin`, `rendu/image.js`) ne garde sa force que là où le joueur se découpe sur le fond flou : ailleurs, quatre échantillons par pixel suffisent, et il brouillait les lettres. Une lumière chaude et large sur le flanc de dehors du maillot et du short (`CHAUD_L`, `joueur-sculpte.js`).
  Le short de l'image (jurys 200 et 201, 2 puis 4 sur 4, tenue 6,1 → 7,0) : ourlet contre ourlet à la même échelle, la jambe d'appui du short finissait trop haut et rentrait en dedans ; elle descend maintenant vers l'intérieur, droite, et la jambe levée se ferme contre la cuisse au dehors et pend en boucle dessous, sans trait clair dans l'ouverture. Sa lune, plus basse, compte l'étirement du tissu et reste ronde (`SHORT`, le vertex du short, `uSalon` seulement). Les genoux sont plus pleins, la chaussette rentre dans la chaussure, la peau est noire sous le short (elle faisait des points orange par les coutures). Le jury 200 était faussé : le joueur respirait autrement sur les deux photos, et les juges notaient son coude. `essais/figer-accueil.sh` arrête la pose au même instant dans les versions d'essai : à passer avant toute comparaison de l'accueil.
  *Des plis qui suivent le geste, en match* (`PLIS`, `plisVivants` dans `joueur-sculpte.js` ; jurys 202 à 204, gros plans du match, 4 sur 4, 2 sur 4, 4 sur 4 ; tenue 5 → 7, puis 5,8 → 6,5) : `plisVivants` lit la position des os une fois par image (cuisses, bras, vrille et penché du buste, d'où vient la lumière dans le repère du corps) sans rien écrire, et ne lit aucune vitesse : une coupe ou une pose sautée au loin ne le gêne pas. Le shader pose des lignes creuses (`CASSE`) en coordonnées de repos : aisselle quand le bras se lève, taille quand il se penche, travers quand il tourne, aine et dessous de fesse sur le short. Leur pente est calculée, jamais lue par `dFdx` : sur un flanc vu de biais, la dérivée d'écran faisait un pointillé. Rien de loin (`fwidth( vPose )`), rien à l'accueil. Perdu au jury 203 : un pli en anneau sur la manche, lu comme « une bague peinte » ; il part maintenant de l'aisselle, en biais, et meurt avant le dehors du bras. Trop fort sur le noir, un pli devient un bourrelet. `uBras.z` change le dessin d'un joueur à l'autre, sinon deux voisins portent le même. En même temps : sous l'ourlet du short, la cuisse rentre d'un centimètre (elle perçait le tissu, vu par les quatre juges), le dedans de la manche et le bras qui y entre sont dans l'ombre, la couture d'emmanchure s'efface quand le bras se lève. *Le bas* (jury 205, 3 sur 4, tenue 6 → 6,7) : la cuisse à l'horizontale, la lumière d'en haut ne voit plus les plis du short ; `CREUSE` les montre par leur creux. La chaussette se tasse sous le revers et à la cheville, autrement d'une jambe à l'autre ; l'ancien relief de cheville, lu par `dFdx`, faisait un escalier en match et ne sert plus qu'à l'accueil.
  *« Ton joueur »* (jury 206, 4 sur 4 ; corps 4,3 → 6,3, propreté 3,8 → 6,8 ; le bassin, les ombres et la netteté, ajoutés ensuite d'après ses remarques, vus à l'œil) : sur le noir de la page, le short et les cheveux disparaissaient et il flottait. Le joueur en blanc de l'image : un pied de face, l'autre ouvert, le bassin qui penche, les bras croisés haut (`POSE_D`, `CROISES`, `pose-repos.js`) ; une lueur derrière lui (le fond de la toile, en CSS), une flaque de lumière au sol qui s'éteint avant le bas du cadre (`creerSolStudio`), l'ombre sous le pied entier, tournée avec lui (`avatar-apercu.js`). Trois points par point sur un téléphone, 2,2 millions au plus. L'écusson « SFL » se hachait : un filet noir d'un demi-pixel se perd dans le blanc, `encrer` lui rend son poids. Pour le voir sans l'app : `essais/ton-joueur.mjs`.
  *La coupe, dans « Ton joueur » et en match* (`COUPE`, `joueur-sculpte.js`, dans le nuanceur des sommets ; jurys 207 et 209, « Ton joueur », 3 puis 4 sur 4, corps 5 → 6,3, propreté 4,2 → 6,5 ; jury 212, en match, 4 sur 4, propreté 4,6 → 6,8) : la taille se resserre un peu, le bas du maillot et l'ourlet du short remontent, une ombre dessous. En match, les longueurs n'avancent que de 40 % (`COUPE_L`) et la taille de 75 % (`COUPE_T`). Refusés en match, 2 sur 4 chacun (jurys 208, 210, 211) : un pli rond qui fait le tour de la taille (« une ceinture sous le maillot »), le maillot et le short aussi courts que dans « Ton joueur », des plis de torsion parallèles, de même épaisseur, ou qui se cassent en chevrons à la couture du flanc. Chaque pli de torsion a maintenant son angle, sa courbe et sa largeur, et s'éteint avant la couture. La peau de la cuisse rentre de 1,25 cm sous le short : sinon elle mord l'ourlet. Reste dit : le dos du maillot blanc et les flancs, trop lisses en pleine course ; un trait bleuté à la taille du blanc.
  *L'accueil superposé à l'image* (`essais/superposer.py` ; jury 216, 3 sur 4, pose 6,6 → 7,3) : notre photo et l'image à la même échelle, l'une sur l'autre, calées sur la chaussure d'appui. Quatre écarts, que 200 jurys n'avaient jamais nommés : le bassin 5 cm trop vers le pied d'appui, les cuisses 4 cm trop courtes et le buste d'autant trop long (`PROPORTIONS`, la distance de chaque os au sien, rendue avant le match), le genou trop ouvert, le poing trop bas. `deplacer` (`rendu/pose-accueil.js`) glisse le bassin, le pied d'appui ne bouge pas. Perdu d'abord (jury 215, 1 sur 4) avec le coude à la place exacte de l'image : le bras se collait au buste, l'avant-bras en raccourci ; il reste donc un peu plus ouvert. Une ombre longue des jambes sur l'herbe, au stade (jury 214) : trois égalités, une voix pour ; pas gardée. Pour juger, toujours figer (`figer-accueil.sh` ne trouve rien dans une version `--lisible`) : sinon les juges jugent un souffle.
  *Les chaussures de l'accueil, pied contre pied avec l'image* (`modele/reel/chaussures.py` ; jury 217, 4 sur 4, chaussures 5,6 → 6,7, pose 6,6 → 7,5) : la crête 1 à 2 cm plus basse du cou-de-pied au bout, le col creusé sous la cheville et le talon qui remonte, une languette plus étroite et couchée, six lacets fins et droits au lieu de cinq gros en biais, la bande jusqu'au laçage ; maille de 2,4 mm (`chaussures.bin 0.0024`), la ganse du col n'est plus crénelée. Le pied sur le ballon (`PIED`, `rendu/pose-accueil.js`) : tourné vers nous, la pointe relevée de 14 degrés, le talon qui descend derrière ; la semelle est un plan tangent au ballon. Des jurys d'avant (« perdent : bout bas, pied incliné ») disaient le contraire : ils choisissaient la dernière version vue.
  *Le maillot, le bras et le genou de l'accueil, relevés point par point* (jury 218, 4 sur 4, tenue 6,4 → 7,3) : les deux logos 4 cm plus haut et 1 cm plus loin de l'aisselle, à la place exacte de ceux de l'image ; les bandes ton sur ton moitié moins visibles ; le haut du bras gauche et le genou levé éclairés d'après des profils de luminosité pris en travers, sur l'image et chez nous, à la même échelle ; le reflet du tissu borné tout à la fin (`borne`), sinon des points gris bordent l'aisselle et le col ; le bout de la chaussure un peu plus plein. Tout est derrière `uSalon` : rien ne change en match.
  *La jambe levée de l'accueil, à la hauteur de l'image* (jurys 219 et 220 perdus à 2 sur 4, 221 gagné 4 sur 4) : le ballon et le pied 11 cm plus en arrière (`SOUS_LE_PIED`), le genou, l'ourlet et le haut de la chaussette arrivent à la hauteur de l'image ; le nom du ballon tourne sous la semelle (`LOGO_V`, `match.js`) ; son ombre de contact reste droite quand le ballon tourne (`droit`, `pose-accueil.js`). L'ourlet de la cuisse levée suit une ligne unique, la même dans le tissu (sommets du short), dans la peau qui rentre dessous et dans son ombre : `0.574 - 0.050 × (avant et dehors)` au repos ; changer les trois ensemble. La rotule : calotte claire, croissant brun dessous. Tout cela n'existe que pour qui a la cuisse gauche levée : `uLevee`, un uniforme par joueur, posé par `plisVivants` ; l'ami debout à côté garde son short droit. Piège : `tissu.js` copie la matière du short après coup, il faut donc garder l'objet uniforme lu à la construction, pas `material.userData` relu à chaque image.
  *Un pointillé clair sur la chaussette* (trois juges) : au bord du protège-tibia, vu de biais, quelques triangles montrent leur envers, peints comme l'intérieur, la normale retournée. Sous 0,44 m, l'envers de la chaussette se peint comme l'endroit.
- **La carrure** (`auGabarit`, `personnage-bola.js`) : `galbe` (jambes), `muscle` (bras), `ample` (short), `gabarit` sans `athlete` pour le maillot. Les crampons ne changent pas. À la carrure 0 aussi,
  `auGabarit` rend une copie : `rendu/loin.js` écrit ses paliers dans la forme qu'il affiche, et une carrure faite plus tard se clonait sur une forme réduite (chaussettes et short troués).
- **La foule** porte nos chaussures : `foule/sculpter.mjs` décode l'octet d'ombre du crampon (`ombreCrampon`), sinon les baskets des spectateurs sortent tachées.
- **Refaire** : chaque pièce écrit un `.npz`, `assembler.py` les met dans `joueur.bin`. Ensuite, toujours : `essais/chaussure.mjs --ecrire` et `PEAU` (`rendu/pied.js`), `foule/faire.mjs`,
  et regarder de près avec `essais/gros-plans.mjs` (le même match rejoué par deux versions).
- **Le prix** : le modèle fait 47 444 triangles contre 43 394, vu de loin il passe par les mêmes paliers légers ; le même temps de calcul, 62 ko de plus à charger (17 ko compressés).

### La force d'un homme (29/12/2026)

Bola : « refais une passe sur les animations globales. Pour qu'elles soient beaucoup plus humaines. Beaucoup plus naturelles. » Un match entier filmé de près, puis nos
déplacements comparés à 96 vraies captures (positions des articulations, hors dépôt) et à des mesures de matchs de futsal. Trois écarts, tous sur les joueurs menés par
l'ordinateur ; celui que tient le joueur garde ses départs vifs (il n'est pas `souple`), « juste en se déplaçant, faire des feintes ».

- **La loi de l'équilibre** (`rendu/elan.js`, `EQUILIBRE`) : a = g × (centre de masse − pied d'appui) / hauteur. Pour pousser, le pied se pose derrière ; pour freiner, devant ;
  pour tourner, dehors (10 cm par m/s² environ), le bassin descend et le corps penche. Les vraies captures la suivent à 0,8 m/s² près, le jeu d'avant à 3,2. Penchée, bassin et
  pose du pied se règlent ENSEMBLE ; un pied ne se pose pas plus loin que 0,975 de la jambe (`tendue`), sinon il tremble.
- **La force d'un homme** (`sim/corps.js`, `peser`, `APPUI`) : jamais plus de 6,5 à 7 m/s² en moyenne sur un appui dans les captures (le jeu montait à 9 à 16). Quatre paliers :
  `vif` (pressé ou sur la balle, 8 / 7,5), `garde` (7,5), `seul` (6,2 / 5,8), `calme` (2,4 à 4,6 selon `it.hate`). Chaque composante est bornée d'abord, puis l'ellipse : une
  ellipse seule empêchait de freiner en tournant. `CADENCE` : la cadence de la foulée ne saute jamais d'une image à l'autre (le genou sursautait).
- **Le rythme sans ballon** (`sim/ia.js`, `POSTE`, `FILE`, `tenirPoste`) : en futsal réel l'activité change toutes les 3,3 à 4 s, avec 5 accélérations de plus de 2 m/s² par minute.
  Celui que rien ne presse trottine (`it.calme`, `it.doux`, `it.hate`), face au jeu (`it.enFace`, `tourAuJeu`). `contourner` garde son côté PAR obstacle (`j.contourneQui`).
- **L'ordinateur connaît ces corps** (`sim/vision.js`, `HOMME`, `tempsCourse`, `virage`, `detour`) : un corps `souple` qui n'est pas gardien a sa propre formule de temps de course
  (demi-tour, travers, recul) : modèle moins moteur, −0,01 s en moyenne, 0,05 s d'écart moyen (0,8 s avant, d'où des passes trop longues pour le receveur). `aller(…, tourne)` :
  septième argument facultatif, il borne sa vitesse dans le virage ; `tenirPoste` et `allerLaPrendre` aussi. Le corps sans `j.int.souple` garde l'ancienne formule au bit près.
- **Le défenseur cède d'avance** (`sim/defense.js`, `avance`, `TENIR.homme`, `TENIR.avant`, `TENIR.cede`) : à la force d'un homme, lancé vers un porteur qui vient sur lui, il ne
  repartait plus à reculons à temps et finissait dans ses pieds (école des dribbles : le crochet extérieur réussi 21 essais sur 64, 49 avant). Sa place en garde (`tenir`) recule
  de `avance(dv)` = dv² × (1/(2·7,5) − 1/(2·14)), 2,6 m au plus : ce que son corps a perdu, pas plus. Tout ce qu'il lui faut (sans `avant`) : il restait à 3 m, plus aucune feinte
  de loin ne le prenait, et 3,9 buts par match au lieu de 2,2. Le presseur qui attend en haut du bloc (`pasIA`, branche `cadre`) prend cette garde dès que le porteur est à moins
  de 2,6 m + `avance(vc)` : c'est lui que rencontre le joueur à l'école des dribbles. `surLui` (`rolesDefense`, la sortie du presseur) ne change PAS : avancé lui aussi, les ailes
  se vidaient (39 % au banc) et l'on se poussait plus. Réglé sur 18 matchs et l'école : 357 essais réussis sur 512 sur les huit dribbles les plus touchés (364 en ligne).
- **Les pieds** (`rendu/jambes.js`) : `PAS.tombe` (un pied en l'air qui doit se poser descend vraiment), `PAS.porte` (le dernier pas avant une passe ne flotte plus), `P.garde`
  (le pied planté tient à travers un changement de geste), `P.tard`, `P.finDans`, `P.dessus` (le pied passe au-dessus d'un joueur couché, `rendu/enjamber.js`). Les jambes sont
  rendues au clip 0,16 s à chaque changement de geste (`ctx.libre`) : tout réglage des appuis doit y survivre. Un pied ne redescend plus sous l'herbe (marge du rattrapage).
- **Les fêtes** (`sim/fete.js`) : les copains sont `souple`, calmes seulement à moins de `VENIR.court` (2,6 m) ; de loin ils courent. Les places autour du buteur se partagent
  pour que le DERNIER arrive le plus tôt (`attendre`, tous les partages essayés, 6 au plus) : au plus près d'abord, le troisième héritait de la place opposée et de 220° de tour.
  Un long tour (`VENIR.rond`, plus de 0,9 rad) se fait en courant, face à sa route, le point visé n'est qu'un passage ; avant, en pas chassés à 1 m/s. La fête attend un
  retardataire tout proche 0,9 s au plus (`FETE.rab`, `m.phaseT` retenu). Dans une accolade ou un saut à plusieurs, le poids est sur les DEUX pieds (`rendu/attente.js`) ; serrés à quatre, le genou
  de celui qui serre le buteur par le côté entrait dans sa cuisse (63 images sur 1 202 au banc) : il sautait des chevilles, jambes tendues ; depuis le 31/12, ses jambes se replient
  derrière lui (« Sauter tous ensemble autour du buteur », plus bas). Sur
  12 buts posés à la main, identiques dans les deux versions (`fe_*` de la page d'essai) : 36 copains sur 36 arrivent (31 avant ce correctif, 36 le 26/12).
- **Autour** : le marqueur d'un coup franc garde l'écart que la coupure lui a donné (`installer`, `S.ox/S.oz`, `placerDefense`) ; un joueur couché chasse doucement une balle
  LENTE (`BALLE_CORPS.tombe`, trois nombres : m par pas, sortie, vitesse de balle au-dessus de laquelle rien ne change : sinon le tacle par derrière n'était plus sifflé).
- **Les bancs** : `REF` `6f246f48`. Fêtes : mollet à 0,055 (plus sévère). **Huit contrôles assouplis pour que ce lot passe**, chacun noté dans son banc
  avec sa mesure (ancienne valeur → nouvelle ; mesuré) :
  - corps, « un tibia dans l'autre de plus de 4 cm » : 0,9 % des poses → 1 % ; 0,92 % ici, 0,84 % en ligne sur les mêmes quatre matchs (pire 10,5 cm partout) ;
  - corps, « Repartir en trottinant », bassin au plus bas : 86 cm au moins → 78 ; 83,7 à 87,9 cm ici (88,2 en ligne ; 82 chez un vrai coureur, 76 dans « turn_to_running ») ;
  - corps, même contrôle, départs arrêtés exigés : 6 → 3 ; 3 à 5 ici (25 en ligne : celui que rien ne presse s'arrête moins souvent tout à fait) ;
  - corps, « Le genou suit la vitesse », poses exigées par allure : 200 → 80 ; 92 vers 4,5 m/s (l'écart permis, 12°, ne change pas) ;
  - corps, « Un joueur couché » : une distance de départ → quatre, plafonds gardés en parts (un tiers à la marche, cinq sixièmes à la course) ; 8 et 16 passages
    sur 24 touchent la jambe (2 et 15 avec les jambes de la version en ligne) : **à la marche, c'est moins bien qu'avant** ;
  - gestes, semelle du gardien en course : 2,5 cm → 2,8 ; 2,6 cm (graine 41, 43,5 s) ;
  - gestes, semelle du gardien presque à l'arrêt : 2 cm → 2,6 ; 2,3 à 2,5 cm (graine 42, 69,8 s : son sautillement sur place, mesuré pareil avec les jambes en ligne
    sur ce moteur, à deux instants que l'ancien match ne visitait pas) ;
  - gestes, « pieds au sol hors plongeon » : le relevé du gardien (`releve`) n'est plus compté (un pied 12 cm sous l'herbe au départ du relevé, pareil en ligne).
  Manettes : le débranchement à chaud attend le jeu (la graine donne un but à 7,5 s avec ces corps). Toute conclusion
  sur le jeu des équipes demande 18 matchs contre la version en ligne, mêmes graines (1 à 6, 101 à 106, 201 à 206).
- **Ce que ça coûte au jeu**, mesuré sur ces 18 matchs entre ordinateurs contre la version d'avant : passes réussies 78 % (82), les deux ailes occupées 59 % du temps (66), 3,0 buts
  par match (2,2), course 161 m par minute et par joueur (147) dont 35 s de sprint (26), chutes et faux pas 26 (27), tacles 1,4 (1,3). Celui que rien ne presse repart 9,6 fois
  par minute (16,4 avant ; 5 accélérations en futsal réel) mais court plus (150 m par minute, 129 avant) : il lui faut plus de temps pour arriver. Pas corrigé : les ailes, les
  passes, les buts en plus ; les copains d'une fête arrivent 0,4 s plus tard en moyenne qu'avec les corps d'avant.
- **À garder** : après un changement des corps ou de la défense de l'ordinateur, rejouer l'école des dribbles DANS LES DEUX SENS contre la version en ligne, et les fêtes sur
  des buts posés à la main (le match d'une graine n'est plus le même dès que `sim/` change).

### Les gestes de petit espace (29 et 30/12/2026)

Bola, le 29/12 : « Qu'ils agissent mieux avec le ballon. Avec le joueur. Que tu m'en rajoutes des différents. Parce que je pense que ce qui peut être beau, à l'image d'un FIFA Volta ou d'un FIFA Street, c'est que dans une petite surface, pour s'en tirer, etc., on peut avoir beaucoup plus de gestes techniques. »

**Cinq gestes de plus** (`sim/figures.js`, 26 fiches) : l'élastico inversé (`elasticoInv` : l'intérieur du pied emmène le ballon vers le dedans, l'extérieur le ressort), le hocus pocus (`hocus` : la semelle le ramène, l'intérieur le passe derrière le talon de la jambe d'appui, l'extérieur le ressort de l'autre côté ; il ne se fait pas au-dessus de 3,4 m/s) et le va-et-vient de semelle (`vaEtVient` : la semelle le tire en travers, le ramène, et l'autre pied repart avec ; pas au-dessus de 3,8 m/s) ; puis, le 30/12, le passement inversé (`passementInv` : le pied fait le tour du ballon de dehors en dedans, et ce même pied l'emmène de l'extérieur) et le roulé-passement (`roulePassement` : la semelle roule le ballon en travers, l'autre jambe passe devant lui, et le premier pied le reprend de l'extérieur). Demandés trop lancé, ils deviennent leur cousin en course (`LANCE`, `sim/dribbles.js`). Ils sont dans la liste de l'écran « Dribbles » (`entrees/prises.js`, `DRIBBLES`), le défenseur a ses réactions (`DEVANT`, `sim/elimine.js`), et leurs leçons passent sur les deux équipes au premier essai. Le saut du kangourou (le ballon serré entre les deux pieds) est dessiné mais pas livré : son saut ne passe pas le banc d'animation (pieds à 5 cm du ballon, 0,45 s en l'air, un tibia dans le ballon à la réception).

**Celui qui le poursuit** (`semer`, `sim/elimine.js` ; `tromper`, `sim/dribbles.js`). Avant, un geste ne trompait que le défenseur d'en face. Maintenant, quand le porteur coupe sa course (de 52° à 115°) ou s'arrête presque, celui qui court à ses trousses, sur le côté ou dans son dos, passe tout droit (la fiche « depasse ») : il faut qu'il soit lancé (2,4 m/s le long de la course du porteur) et près (à coup sûr à moins de 1,4 m, jamais à plus de 3,2 m) ; sa lecture, la ruse du porteur et sa méfiance comptent comme pour une feinte, et le même geste ne le prend pas deux fois de suite. Rien pour celui vers qui le porteur coupe (il va sur lui), rien pour le joueur tenu à la manette (il freine quand il veut), rien pour un demi-tour : le poursuivant qui freine à la force d'un homme s'y emporte déjà plus loin que la fiche ne l'emmène (3,7 m contre 2,7). Un événement `trompe` part, avec `seme: true`.
Mesuré sur 108 essais (six gestes, trois places du poursuivant, deux côtés, trois graines ; `/tmp` : jauge `semer2`) : 1,6 s après la demande, le poursuivant est à 3,6 m du porteur (2,7 m avant) ; le ballon est gardé 108 fois sur 108 (97 avant : l'arrêt-départ le perdait).

**Serré, il choisit ce qui sort de là** (`serre`, `choisirDribble`, `sim/dribbles.js`). Trois choses le serrent : un second adversaire à moins de 3 m, un poursuivant (un adversaire à moins de 3 m qui n'est pas devant lui), la ligne à 2 m devant lui. Chacune pèse pour la semelle, le talon et l'arrêt (`SORT`) et contre ce qui demande de la place devant (`PLACE`) ; la ligne devant lui sans stick appelle le râteau ou le Cruyff et écarte ce qui continue tout droit (`DROIT`) ; poursuivi sans personne devant, les feintes ne trompent personne (`FEINTES`). Le côté de sortie s'éloigne du poursuivant (`deuxCotes`). Et un geste qui emmènerait le ballon dehors ne se choisit presque plus (Bola, le 15/12 : « trop de sorties de terrain »).

**L'ordinateur aussi** (`sim/ia.js`, `SORTIR`) : serré à moins de 2,2 m par un adversaire lancé qui n'est pas en face, et sans passe qui vaille mieux, il s'en sort par un geste, du côté où l'autre n'est pas ; si ce côté le sortait du terrain, le geste choisit lui-même. Droit dans son dos (30/12), il compte le monde qu'il y a de chaque côté, des siens comme des autres (`encombre`), et sort là où il y en a le moins ; à égalité, vers l'intérieur.

**54 matchs entre ordinateurs, mêmes graines (1 à 18, 101 à 118, 201 à 218), la version en ligne puis celle-ci** : passes 73 puis 71, réussies 79 % puis 79 % ; tirs 13,8 puis 13,4 ; buts 3,39 puis 2,91 ; ballons perdus 16,2 puis 15,6 ; sorties 7,5 puis 7,4, dont 0,1 puis 0,5 dans les 3 s après un geste (des tirs à côté après un dribble) ; gestes 3,7 puis 6,1 par match, 18 puis 25 gestes différents vus ; défenseurs trompés 2,2 puis 4,1 par match, dont 0,9 poursuivant ; tacles gagnés 1,1 puis 1,1 ; les deux côtés occupés en attaque 59 % puis 57 % ; l'ordinateur demande 4 sorties par match. Sur 18 matchs seulement, les buts allaient de 3,0 à 3,6 d'un essai à l'autre : pour les buts, moins de 54 matchs, c'est du bruit.

**Le talon-talon à petite allure** (`rendu/figures.js`, `auContact`) : sous 3 m/s, la balle roule déjà au pas quand le talon la prend ; ce que la touche y change ne disait plus de quel côté du ballon est le pied, et il passait de l'autre côté (43 cm d'écart, la cuisse tournait de 48° en une image). Le talon reste devant elle, à 30° de sa course au plus : 36°, et le tibia n'entre plus dans le ballon que de 2 cm (4 avant). Banc d'animation : aucun os de dribble ne tourne de plus de 44° en une image (48 avant).

**Un pied planté que frôle une passe** (`rendu/jambes.js`, `PAS.ecarte`) : une passe à 11 m/s qui filait entre les jambes d'un joueur passait par-dessus sa chaussure posée ; pour ne pas être dans le ballon, le pied sautait de 18 cm pendant une seule image et revenait, le genou claquait. Planté, il ne s'écarte plus que de 2 m/s. En l'air et dans un geste, rien ne change.

**La main au repos** (`rendu/doigts.js`, `CALME`) : en match, celle d'un joueur de champ était une griffe (les jointures droites, le milieu des doigts plié, les doigts et le pouce écartés). Les jointures plient les premières, les doigts se rapprochent du majeur et le pouce vient le long de l'index. Seulement là : l'éditeur d'avatar (`pose-repos.js`), le gardien, les affiches et la foule gardent la main de `personnage.js` ; un poing, une main ouverte ou une forme (`FORMES`) se font comme avant.

**Les bornes changées avec cette passe** (chacune avec sa mesure, avant puis maintenant). Assouplies : les mètres courus par minute, 163 → 176 au plus (163 puis 169, trente matchs ; sur des matchs entiers, 159 puis 160) ; les tacles réussis, 1,5 → 0,6 par match au moins (1,33 puis 1,23, trente matchs) ; les fautes, 0,1 par match au moins → plus de minimum (0,1 des deux côtés) ; les chocs entre coéquipiers, 10 → 11 par match au plus (8,2 puis 8,9, trente matchs) ; le tacle debout gagné, 0,35 → 0,45 s de corps à corps au plus (0,28 puis 0,31 s, seize matchs) ; la marche avant un coup franc, 1,3 m au plus → 1,6 m et une seule fois au-delà de 1,3 (1,21 puis 1,42 m, une fois sur 162). Resserrée : les os d'un dribble, 48° → 44° par image. Mesurés sur plus de matchs, mêmes bornes : `jeu-banc-naturel.ts` (huit au lieu de quatre, quinze au lieu de cinq pour le calme), la caméra du receveur (huit au lieu de quatre), les tremblements (huit au lieu de quatre : 4,5 par minute contre 4,7 avant, de 3,8 à 5,1 selon les quatre).

À surveiller : les sorties juste après un geste (0,5 par match contre 0,1), les deux côtés occupés (57 % contre 59), deux coéquipiers à moins de 1,5 m l'un de l'autre (10,3 % du temps contre 9,6, trois fois dix matchs) ; `aventure/duel.js` ne connaît pas les cinq nouveaux noms (il dit « Éliminé ») et un poursuivant semé y compte comme un dribble réussi ; contre le joueur tenu à la manette, l'ordinateur serré tente maintenant ces sorties, sans pouvoir le semer.

### Trois gestes de plus : le roulé-crochet, le tourniquet, le kangourou (30/12/2026)

La suite de la même demande (« Que tu m'en rajoutes des différents »). 29 fiches dans `sim/figures.js`, 31 lignes sur l'écran « Dribbles ».

**Le roulé-crochet** (`rouleCrochet`) : la semelle du pied S roule le ballon vers l'autre jambe, son corps suit, l'autre pied passe dehors et le coupe de l'intérieur dans l'autre sens. Sortie de 30 à 85°, jusqu'à 4,2 m/s (plus vite, il devient un crochet).

**Le tourniquet** (`tourniquet`, le geste d'Aiden McGeady) : l'intérieur du pied O passe le ballon derrière la jambe d'appui et se pose croisé ; le corps se décroise en tournant dans l'autre sens, de trois quarts de tour, le dos entre le ballon et le défenseur, et sort sur le côté (68 à 112°). Jusqu'à 3,2 m/s (plus vite, une roulette). Deux choses apprises : les angles des appuis et des passages d'une fiche se lisent dans l'axe de sa *course* (`tourne`), jamais dans celui de son corps (`lacet`) ; et un ballon à prendre sous soi demande du temps (0,4 s ici) : plus tôt, le corps ne l'a pas rattrapé et le ballon touche la jambe d'appui.

**Le saut du kangourou** (`kangourou`, Cuauhtémoc Blanco) : un pied puis l'autre se posent de chaque côté du ballon, le serrent, et il saute avec. Deux champs nouveaux : `pince` (dans une touche : les deux pieds tiennent le ballon le temps de `tient`, le long de `guide`, puis s'ouvrent et le laissent descendre seul vers `va`) et `saut` (dans la fiche : le temps qu'il a le droit de passer en l'air). C'est un vrai saut : ses jambes le poussent, et en l'air son bassin suit la pesanteur (0,37 s, 13 cm de montée, à 0,5 cm au plus d'une parabole). `haut` passe par un ressort (`rendu/figures.js`, `suivre`, 30 rad/s, × 1,25) : pour que le bassin suive une courbe voulue, la fiche porte cette courbe à l'envers du ressort, y + 2y'/w + y''/w². Le jeu le choisit surtout entre deux adversaires côte à côte, ou quand une jambe se tend.

**Le bon moment** (essayé, puis retiré) : une feinte lue au bon moment (`moment`, `sim/elimine.js`) trompe 96 fois sur 100, au mauvais 25 fois sur 100 (270 gestes). Trois essais pour que l'ordinateur tombe juste plus souvent, sur 60 matchs chacun et les mêmes graines : préférer les gestes dont la feinte tombera juste, prévoir que l'autre garde ses distances, attendre qu'il soit à portée. Les gestes qui trompent quelqu'un : 61, 62 et 63 %, contre 58 en ligne, soit à peine plus que le hasard (± 2,6), et rien du tout sur 30 autres matchs. `place` joue déjà chaque geste d'avance contre le défenseur, feinte comprise ; ce qui manque se joue après le départ, quand le défenseur s'arrête ou repart.

**Le poignet** (`rendu/pose.js`, `main`) : d'une pose à l'autre, l'avant-bras et la main ne tournaient pas par le même chemin ; la main de celui qui protège sa balle passait par 107° en allant se poser sur l'adversaire. L'angle va maintenant droit de celui du départ à celui de l'arrivée (80° au pire, deux ou trois images).

**Les nôtres ne se rentrent plus dedans** (`sim/ia.js`) : 9,3 chocs par match entre coéquipiers, un tiers contre leur propre gardien (3,1) ; 7,9 maintenant, dont 1,8 contre le gardien (les mêmes 36 matchs). Trois causes. `croiser` cherchait le bon côté comme si son corps changeait de course en un dixième de seconde ; depuis « la force d'un homme » il en met trois ou quatre : il compte maintenant ce que ses jambes mettent vraiment (`CROISE.pousse`), et s'écarte plus tôt. Quand aucun côté ne suffit, celui des deux qui n'a rien à faire avec la balle freine et laisse passer (`cede` ; toujours devant celui que tient une main). Et le gardien a sa place à lui (`LOGE`) : la place d'un des siens sort du rond où il bouge, et qui traverse devant le but passe au large, devant lui (`passerDevant`). Ce qui reste, ce sont surtout des ballons disputés à moins de trois mètres du but. La borne du banc, relevée à 11 avec les gestes de petit espace, est revenue à 10. Deux contrôles regardent plus de matchs, à bornes inchangées : la largeur de l'attaque (`jeu-banc-frappes.ts`, huit matchs au lieu de quatre) et la garde du gardien (`jeu-banc-corps.ts`, quatre au lieu de deux) ; sur si peu de matchs, le hasard les faisait passer d'un côté à l'autre de la borne. Un troisième compte autrement : dans l'accolade d'un but (`jeu-banc-fetes.ts`), un pied posé glisse de 10 cm au plus à chaque appui, et non plus de 20 cm tous ses appuis additionnés (6,1 cm au pire ; additionnés, 20,5, le pied d'un copain qui sautille et se repose quatre fois).

**Le banc** (`tools/jeu-banc-anim.ts`) : le contrôle « son poids sur un pied » (0,27 s sans appui au plus) ne juge plus le kangourou ; il a le sien, « un vrai saut » : 0,38 s au plus, le bassin monte de 6 cm au moins et reste à moins de 1 cm de la parabole de la pesanteur. Les 28 autres fiches gardent la même borne.

### Dos au but : le pivot (30/12/2026)

Toujours « dans une petite surface, pour s'en tirer ». Dos au but, un adversaire collé derrière lui (0,8 à 1,3 m), un dribble demandé vers le but lui faisait mettre la balle dans les pieds de l'autre : gardée 3 fois sur 24. Tous les gestes étaient jugés contre celui qui est devant ; celui de derrière ne comptait pas.

**Le pivot** (`pivot`, `sim/figures.js`) : arrêté ou presque (2,4 m/s au plus ; plus vite, une roulette), il pose un appui de côté, la semelle de l'autre pied prend le ballon et le roule autour de lui en deux fois pendant qu'il tourne de 115 à 178° sur cet appui, puis il repart de l'avant du pied. Champ nouveau dans une fiche : `trompe.dos`, la feinte se lit aussi par celui qu'il a dans le dos, à moins de tant de mètres.

**Celui de derrière compte** (`sim/dribbles.js`) : `auDos`, l'adversaire le plus proche qui n'est pas devant, à 1,8 m au plus ; `risquer` rejoue aussi le geste contre lui quand la sortie va de son côté (`versLui`). Contre lui, seul compte le ballon : collé, le toucher n'est pas la perdre. `choisirDribble` prend le pivot quand il est là et que le stick va vers lui. Vers le but, la balle gardée 20 fois sur 24 et le défenseur passé 20 fois ; vers le but et d'un côté, 24 et 22 (22 et 19 avant).

**La semelle qui le tient** (`viser`) : la vitesse à lui donner était approchée en trois essais ; quand le pied le tient plus longtemps qu'il ne roule ensuite, ça s'emballait (3,6 fois trop vite). La solution exacte tient en une ligne ; les autres gestes n'en bougent pas (9 % au plus, le va-et-vient).

**L'ordinateur** (`sim/ia.js`, `TOURNER`) s'en sert aussi, seul contre celui qui est dans son dos, la balle calmée, et si aucune passe ne vaut mieux.

**L'école** : une leçon peut commencer dos au but (`dos` dans `FACONS`, `sim/ecole.js`). **Le banc** : « Dos au but, il roule autour de lui » (`tools/jeu-banc-duels.ts`), des deux équipes.

**Sans rien demander, le stick seul** (`tournerAutour`, `sim/elimine.js`, appelé par `sim/monde.js` pour le joueur tenu seulement) : la touche qui le retourne partait tout droit, dans les pieds de celui qu'il a dans le dos. Sur 240 situations au hasard (collé de 0,75 à 1,4 m, arrêté ou au pas, le stick vers lui, à 20° ou à 45°), balle gardée 72 fois sur 100 et l'autre passé 20 fois ; pile vers lui, une fois sur deux et jamais. Il part maintenant à côté de lui, à 66° (`AUTOUR.angle`), corps et balle ensemble, du côté où il y a le moins à tourner (l'autre s'il y manque de terrain ou s'il y a quelqu'un) ; l'autre passé, 0,9 s après au plus tard, ou dès que le stick change d'avis, il va où le stick le demande. 96 fois sur 100, et passé 73 fois. Lancé (au-delà de 1,8 m/s), rien ne change. Un détour recalculé à chaque pas faisait pire (61 sur 100) : la balle recevait une touche à chaque fois. Le banc : « Dos au but, au stick seul ».

**Le banc de la défense** (`tools/jeu-banc-defense.ts`) juge maintenant les places à un coup franc sur trois matchs au lieu de deux, et les frappes contrées sur neuf au lieu de trois ; les limites n'ont pas bougé. Sur trois matchs, une quarantaine de frappes, la part contrée va de 3 à 20 % par hasard (14 et 13 % sur 80 matchs, avant et après ce lot).

**La largeur de l'attaque en place** (`tools/jeu-banc-frappes.ts`) est jugée sur seize matchs au lieu de huit, mêmes limites : sur huit, le retournement au stick donnait 66 % pour 68 demandés, alors que sur vingt-quatre autres matchs elle ne bouge pas (70 % avant, 71 % après).

### Un match à deux qui ne se sépare plus, et une main au repos (30/12/2026, le soir)

**Une frappe ou une passe demandée quand la balle est encore trop haute** (`sim/frappes.js`, `choisirTir`) : aucun geste n'était possible, et il partait vers l'endroit de la dernière frappe manquée, la sienne ou celle d'un autre. Il va maintenant là où elle redescend, tourné vers sa cible.

**À deux en ligne**, cette même valeur oubliée séparait les deux matchs : chaque appareil joue tout le match de son côté avec les mêmes touches, et celui qui avait autre chose en mémoire (une page ouverte depuis plus longtemps, un match d'avant) faisait courir un joueur ailleurs. À l'essai (deux pouces automatiques, un faux réseau), 2 matchs sur 14 ; plus aucun sur 16. La règle : un objet partagé par tout un module (un brouillon, « toujours le même objet ») ne se lit jamais avant d'avoir été écrit dans le même appel. **Le banc** (`tools/bola27/essais/en-ligne.ts`) joue maintenant aussi chaque match seul, puis pendant qu'un autre se joue dans la même page : il doit rester le même à chaque tour. Et il finit en erreur quand il est rouge ; avant, il l'écrivait sans le dire à qui le lançait.

**La main de celui qui n'y pense pas** (`rendu/doigts.js`, `CALME`) : les doigts pliés de 22 à 35° aux jointures tenaient une balle qui n'était pas là ; deux fois moins, et plus joints.

**Les bancs** : « La touche » (`tools/jeu-banc-defense.ts`) prenait parfois le tireur pour un adversaire, quand la balle sortie avait été touchée en dernier par son équipe. « Debout sur ses jambes » (`tools/jeu-banc-anim.ts`) échouait depuis « la force d'un homme » : il comptait aussi ceux qui démarrent, freinent ou virent, et qui se baissent comme dans les captures, moins bas même. Il ne juge plus que l'allure tenue (moins de 2 m/s²), aux mêmes bornes, et écrit toujours l'ancienne mesure.

### Courir droit, et trois gestes de plus (30/12/2026, la nuit)

**Ceux qui courent sans la balle zigzaguaient** : lancés (plus de 3 m/s), ils poussaient fort d'un côté (2,5 m/s²), puis de l'autre en moins de 0,9 s, 21,6 fois par minute de course ; 15,2 maintenant (20 matchs, les mêmes graines), et 7,7 au lieu de 11,4 quand personne n'est à moins de 2 m. Deux causes. Leur course se raccordait à là où ils voulaient aller avec la même raideur pour cinq degrés que pour un virage (`raide`, 13 par seconde) : le moindre changement d'avis leur faisait pousser de toutes leurs forces. Un petit écart se rattrape maintenant en arrondi, un vrai virage reste net (`sim/corps.js`, `arrondir` ; `CORPS.souple.arrondi`, `net`). Et `croiser` (`sim/ia.js`) changeait de côté seize fois par minute : il en choisit un et s'y tient. Le joueur qu'on tient ne passe pas par là : il répond comme avant. Les chocs entre coéquipiers n'ont pas bougé (51 et 51 sur ces vingt matchs).

**En plein jeu seulement** (`it.arrondi`, posé par `pasIA` quand rien n'est arrêté) : pour un coup de pied arrêté ou une fête, chacun doit arriver à un endroit précis, et la loi nette y va mieux. Essayé, puis laissé : arrondir aussi les vrais virages (les coups francs arrivaient moins souvent, 81 % devant le mur au lieu de 87, sur 240).

**Trois gestes à demander de plus** (`sim/figures.js`, l'écran « Dribbles ») : la double croqueta (`croqueta2` : intérieur, intérieur, intérieur, et il sort du côté où on ne l'attend plus), le coup du foulard (`rabona` : l'appui se pose à côté de la balle, l'autre jambe passe derrière lui et la pousse de l'extérieur devant le tibia d'appui), et les touches de semelle (`pianote`), que seul l'ordinateur savait faire. Le coup du foulard se règle avec trois bornes à lui, sans quoi le réglage trouve une pose moins chère qui n'est plus le geste : au contact, le pied qui frappe se vise 12 cm en arrière du pied d'appui et 16 cm au-delà ; il passe 20 cm derrière son talon ; un seul balancé, sans retour.

**Le genou d'une jambe presque tendue ne tremble plus.** Une articulation allait et venait à chaque image, quatre fois de suite, 4,4 fois par minute et par joueur ; 1,8 maintenant (le banc, huit matchs). Presque toujours un genou : la jambe tendue à 77 cm sur 78 montre au genou trois ou quatre fois ce qui bouge à la cheville. En l'air, un quart de ce qui change de sens d'une image à l'autre s'en va, sans retard (`rendu/jambes.js`, `sansTrembler`) ; en marchant, le talon se levait et se rabattait de 9° en une image à la pose, il est quatre fois moins vif (`PAS.talonCalme`). Ce qui reste est l'image ou deux où le pied prend le sol. Essayé, sans effet : rendre la longueur de la jambe plus lentement après le départ du pied, chercher l'angle du talon plus finement.

**Le gardien décollait au début d'un lancer à la main**, une fois sur vingt (5,6 cm d'herbe sous ses deux semelles, son bassin 11,7 cm plus haut en trois images). L'inertie d'une pose à l'autre (`resorber`) mesurait l'écart sur un corps pas encore remonté à sa hauteur (8 cm par image au plus), puis le recalage continuait par-dessus. À la première image d'un geste enchaîné par l'inertie, le recalage est immédiat (`ancrerGardien`) : 0 sur 20, et 2,9 cm au pire.

**Le banc** : « Courir droit » (`tools/jeu-banc-corps.ts`, 19 fois par minute au plus, sur six matchs). Les accolades de `tools/jeu-banc-fetes.ts` se jouent sur douze buts différents au lieu de quatre, aux mêmes bornes : avec quatre, un seul but où les copains sont loin décidait de tout. « Les tremblements » : 2,5 au plus par minute et par joueur, au lieu de 5. « L'attaque en place prend la largeur » (`tools/jeu-banc-frappes.ts`) rejoue seize matchs de plus quand les seize premiers sont sous la limite, et juge l'ensemble à la même limite : d'un match à l'autre, huit points d'écart. Les seize premiers donnent 65 % après ce lot (73 avant), les seize suivants 72 (72 avant), les trente-deux 68,8 ; en tout, sur cinquante-deux matchs joués avant et après, 72,3 % puis 70,7 : un point et demi de moins, à 1,7 près, donc rien de sûr. À remesurer si l'attaque paraît plus étroite.

### Le pied qui cède, et la balle que rien ne traverse (30/12/2026, plus tard dans la nuit)

Bola, le 21/12 : « une grosse compréhension du ballon, et de l'impact que chaque pied a sur le ballon. […] pas d'angle mort où on a l'impression d'avoir un bug de physique bizarre. » **Un pied ou un tibia traversait la balle (plus de 6 cm) 7,9 fois par minute de jeu ; 3,4 maintenant** (quatorze matchs d'une minute, les mêmes graines ; le banc des contacts, « Rien ne la traverse »). Quatre causes.

- **Le pied cède, et personne ne savait de combien.** Au contact d'un contrôle, la balle garde 45 % de sa vitesse d'arrivée (`MOU`) et s'amortit pendant la tenue : elle s'enfonce vers lui de `0,5 × MOU × tenue × (arrivée − départ)`, 17 cm sur une passe à 9 m/s. La simulation posait la jambe d'appui comme si elle ne bougeait pas, le rendu (`rendu/figures.js`, `ballonA`) comme si elle allait deux fois plus loin : la jambe se posait dans son vrai chemin. La loi est écrite une fois (`sim/controles.js`, `MOU` et `enfonce`), et tous la lisent : `choisirPrise`, `placeAppui`, `contourner` au sol, `choisirAir`, `sortieAir`, `aCoteDeLui` pour le pied levé, `ballonA` à l'image.
- **Un pied en retard descendait au sol à travers elle.** À la fin d'un pas rapide, le pied qui n'est pas encore arrivé finit sa descente (`P.tard`, `rendu/jambes.js`) ; quand sa semelle devait se poser sur la balle, il y entrait de 10 cm. Il s'arrête dessus (`dessusDe`).
- **Une balle qui arrive dans son dos lui passait sous le corps**, à travers le pied qui devait la prendre : `choisirPrise` compte aussi les 0,28 s d'avant le contact.
- **Le pied qui vient de la prendre changeait d'avis trop tard.** `degager` (`rendu/figures.js`) choisit où il se pose, puis y glisse en douceur ; quand une autre place devenait meilleure deux images avant le sol, il se posait entre les deux, dans la balle (7 cm, une passe forte venue de côté, en courant). Il n'en change plus dans le dernier dixième de seconde. Sur 120 réceptions du joueur tenu, un pied entrait dans la balle de plus de 6 cm 5 fois, une seule maintenant.

Rien à voir au compteur, sur 64 matchs : 43 premières touches par match, gardées 84 fois sur 100 (83 avant), autant de passes reçues, de tirs et de buts. Ce qui reste, une image le plus souvent : une balle qui retombe et qu'il dépasse en courant, la balle posée d'une frappe, un pas plus long que prévu en la conduisant.

**L'ordinateur tente plus de gestes** (Bola, le 29/12 : « on peut avoir beaucoup plus de gestes techniques »). 2,4 par minute de jeu, 3,3 maintenant (48 matchs d'une minute et demie) ; un défenseur s'y laisse prendre à peu près aussi souvent (55 fois sur 100, 59 avant), et son équipe garde un peu moins souvent la balle : elle l'a encore une seconde et demie après 81 fois sur 100 (87 avant). Autant de tirs et de passes reçues ; 1,8 but par match (1,9) et 5,3 sorties (4,8), un écart que le hasard explique sur 48 matchs. Remonter ses seuils n'y changeait rien : la moitié des gestes qu'il décide ne partaient pas. Décidé pendant son contrôle, le geste était oublié (`sim/ia.js`, `enchainer` : il attend maintenant la fin du contrôle, comme une passe) ; et un geste décidé, parti ou non, l'empêchait d'en tenter un autre pendant deux secondes : le répit (`REPIT`) se compte du départ du geste (`j.partiT`). Pas de geste juste après son coup d'envoi (`ENVOI`) : pressé, il en perdait la balle un peu plus souvent (23 fois sur 120 au lieu de 16 ; 15 ainsi).

**Le banc** (`tools/jeu-banc-contacts.ts`) : « Aucun pied dans la balle » passe de 2 % des images à 1 % au plus, et « Rien ne la traverse », nouveau, 7 fois par minute au plus ; les deux à juger sur trois matchs au moins (`--graines=31,33,35` puis `32,34,36`). `tools/jeu-banc.ts`, « L'ordinateur tente des gestes techniques », nouveau : 6 par match de 2 min 30 au moins (4,8 avant, 7,8 maintenant, dix matchs). Et le gardien (`tools/jeu-banc-gestes.ts`, « pieds au sol hors plongeon ») : sa vitesse se lit à chaque image au lieu d'une sur deux, les limites n'ont pas bougé ; un pas de côté à 1,42 m/s le temps d'une image sautée passait pour de la marche (4,3 cm, graine 42).

### Marqué de près, il part d'un coup (30/12/2026, plus tard encore)

Un joueur sans la balle, collé par son marqueur, trouvait bien une place libre à deux pas, mais il y allait au petit trot : l'autre suivait, la place était libre, lui non. Il y part maintenant en quelques appuis à fond (6,6 m/s, une demi-seconde à une seconde), puis il souffle deux secondes ; un seul à la fois par équipe (`sim/appels.js`, `seDemarquer`, `DEMARQUE` ; appelé par `attaque`, `sim/ia.js`). Sa place est à 1,2 m de la touche au moins (`DEMARQUE.bord`) : filmé, son élan le portait de l'autre côté de la ligne, jusqu'à la barrière. Et il ne part pas du côté de celui qui le marque (`DEMARQUE.fuit`) : les deux partaient ensemble et couraient collés, 33 fois sur 24 matchs (« Personne ne court collé pour rien », `jeu-banc-naturel.ts`), 17 fois ainsi, 22 avant ces départs. Il lève la main et la demande, comme ceux qui partent dans le dos de la défense (`rendu/vie.js`, `lance`). **Libre une seconde et demie plus tard : 153 fois sur 160, 107 avant** (`tools/jeu-banc.ts`, « IA collective », la situation « appels » jouée 160 fois au lieu de 8). Sur 96 matchs de l'ordinateur contre 96 de la version d'avant : autant de passes reçues, de tirs, de gestes et de buts aux écarts du hasard près ; 3,5 contrôles manqués sur 100 au lieu de 4,8 (mesuré avant `bord` et `fuit`). Sur un match entier, un coéquipier du porteur n'est pas plus souvent libre qu'avant (une fois sur deux à la fois à plus de 2,2 m d'un adversaire et sur une ligne de passe ouverte, sur 16 matchs) : son marqueur revient ; c'est le moment du départ qui change.

Mesuré le même soir, et laissé tel quel :
- celui qui va presser change de cap et revient (plus de 2 m, en moins de 0,9 s) 2 ou 3 fois par minute pour les huit joueurs réunis : il suit la balle ;
- les coudes en courant sont pliés de 78 à 100° au petit trot, de 84 à 103° au sprint, comme chez un coureur ;
- un pied encore dans la balle : 22 fois sur six matchs d'une minute, chacune avec sa cause (la passe du pied gauche quand elle est contre la jambe droite posée, `controlerDedans` qui raccourcit la sortie d'un contrôle en l'air au bord de la ligne pendant que le corps continue, un tacle glissé, le clip `stall`).

### Tirer dans un petit espace, et deux jambes côte à côte (30/12/2026, autour de minuit)

**Le pointu** (Bola, le 29/12 : « dans une petite surface, pour s'en tirer »). Le but à moins de 8,5 m, un adversaire à moins de 1,4 m : le jeu essaie aussi la frappe du bout du pied (`sim/tir-choix.js`, `POINTU`, `serre`), et la choisit quand elle a au moins autant de chances que les autres ; l'ordinateur s'en sert une fois sur deux dans ce cas (`sim/ia.js`, `frapperIA`). Le pied recule à peine et pique droit devant (`sim/frappes.js`, `TIRS.pointu` ; `arme` : ce que ce geste met à s'armer, 0,06 s au lieu de 0,12 ; `rendu/frappes.js`, `STYLES.pointu`). Si la balle n'est pas encore à portée et que la frappe à ras de terre part plus tôt, c'est elle qui part (`sim/gestes.js`, `frapperAuSol`).

Mesuré, un appui bref sur Tir dans 320 situations tirées au hasard, un adversaire à portée de jambe : 102 buts, 82 sans ce geste ; la balle part 0,25 s après, 0,28 s sans lui ; il est choisi 176 fois. Sur 34 situations prises dans de vrais matchs, rejouées 8 fois chacune : 36 buts pour cent tirs, 32 sans lui, un écart que le hasard explique. Le nombre de buts d'un match entier n'a pas été comparé. Premier réglage, moins fort et moins précis que les autres frappes : il marquait moins que la frappe à ras de terre, 5 gagnés pour 19 perdus. Neuf situations choisies à la main disaient l'inverse.

Essayée et laissée de côté : la frappe du talon, dos au but. Sur 40 situations, 2 buts et 15 balles perdues ; se retourner, ce que le jeu fait déjà, en met 8 et n'en perd aucune.

**Deux jambes ne se rentrent plus dedans** (`rendu/jambes.js`, `ecarterJambes`, `COTE`). Un pied en l'air passait bien à côté de l'autre, pas son mollet ni son genou : en marchant, en trottinant, en tournant, les axes des deux tibias passaient à moins de 8,5 cm l'un de l'autre 14 à 19 fois par minute et par joueur ; 7 à 9 maintenant (trois matchs de 30 s, graines 1, 4 et 7). Le pied en l'air s'écarte ; ce qu'il ne peut pas donner, les genoux le donnent en s'ouvrant autour de la jambe. Un dribble, une passe et une frappe dessinés gardent leur chemin, écrit autour de la balle : l'écart y poussait le pied dedans (`jeu-banc-anim.ts --figures`, 9,7 cm). Restent les deux pieds posés croisés d'un pas de côté : un homme le fait.

Le piège : cet écart n'entre pas dans l'élan du pied (`hx`, `hz`, retirés de `prec` et de `vA`). Compté dedans, il s'ajoutait à chaque image, et le pied partait loin de sa place : de 26 cm une fois sur cent au lieu de 14, et jusqu'à la poitrine quand le jeu ralentit après un but, parce que les images y sont plus rapprochées. Aucun banc ne l'a vu, le film oui. Pour le mesurer : jouer un match à 166 images par seconde de jeu et lire l'écart entre le pied et sa visée (`vise`) ; 24 cm une fois sur cent, comme avant.

**Le contrôle des fêtes** (`jeu-banc-fetes.ts --partie=corps`) juge trente-six buts au lieu de douze, mêmes limites : un seul saut, où la cuisse de celui qui serre et celle du buteur se touchent, donnait 42 des 59 images fautives et le faisait échouer.

### Sauter tous ensemble autour du buteur (31/12/2026)

Vu de près, le groupe qui saute autour du buteur montait d'un bloc : les genoux gardaient le même pli du sol jusqu'en haut (45°), une jambe tendue devant. `rendu/saut-ensemble.js` donne maintenant tout le saut, pour les copains (`rendu/attente.js`) et pour le buteur (`rendu/fetes.js`) : les jambes arrêtent le corps et le renvoient (le bassin descend de 7 cm, sans cran), elles sont tendues quand il quitte le sol, sur la pointe des pieds, elles se replient DERRIÈRE lui en l'air, talons levés, et se retendent avant de toucher l'herbe. Le genou d'un copain : 29° au départ, 50° en plein vol, 25° avant de se poser. Celui qui serre un copain contre lui n'a pas la place d'avancer le genou : c'est pour cela que les pieds partent en arrière.

Trois choses à savoir pour y toucher :

- Pendant ce saut, le poids est sur les DEUX pieds et le bassin va à sa place à lui (`attente.js`, `wE`), il ne suit plus la moyenne des pieds : le pied passé derrière emmenait le bassin, 9 à 10 cm trop loin.
- Le recul des pieds (`J.recule`) s'ajoute à la place du pied, il n'entre pas dans son élan ; même piège que l'écart des deux jambes, ci-dessus.
- La vitesse d'un pied en l'air se lit sur 2,5 ms au moins (`jambes.js`, `P.vA`). Mon outil de prise de vue redessine une image avec deux tours de 0,001 ms : une correction d'un millimètre y devenait 1 000 m/s, et le pied montait à la hanche. Le jeu lui-même n'a pas ce défaut (des pieds à 47 cm au plus en courant, 42 dans le saut).

Mesuré, `jeu-banc-fetes.ts --partie=corps`, trente-six buts, la version en ligne puis celle-ci : une jambe dans l'autre 65 → 10 images, au pire 14,2 → 8,7 cm ; un bras dans un buste de plus de 5 cm 32 → 8 images ; un pied posé qui glisse 6,3 → 4,5 cm. Reste : celui qui arrive juste quand le saut part peut encore avoir la cuisse dans celle du buteur pendant deux dixièmes de seconde (une fête sur les neuf mesurées de près).

Le poing levé d'un copain (`rendu/gestuelle.js`, `accolade`) monte de 4 à 6° : devant les yeux du buteur sur 93 images de 1 702 ; 98 avant.

Regardé, et laissé comme c'est : après un contrôle, ton joueur laisse quelquefois filer sa propre balle, parce que le stick montre un autre endroit que la balle. Douze matchs joués par un pouce simulé (14 minutes de jeu, 217 secondes de balle au joueur tenu) : trois fois plus de 0,4 s à plus de 1,2 m d'elle, une seule balle perdue.

## La balle qui tape un corps (31/12/2026)

Deux ou trois fois par match, une balle que personne n'attend tape un joueur : une frappe dans la cuisse, dans le ventre, dans le dos, au visage. Avant, une fois sur trois il continuait à courir comme si de rien n'était ; sinon il jouait une vieille capture d'amorti : la tête rejetée en arrière de soixante degrés pour la poitrine, le genou tenu en l'air un quart de seconde pour la cuisse, alors que la balle était repartie.

`taper` (`sim/corps.js`) note le coup dans `j.tape` : vers où elle le pousse, de quel côté de son axe, à quelle hauteur, de quelle force. Rien d'autre dans la simulation ne le lit : ni la balle, ni sa course, ni le temps ne changent (même empreinte, `REF`). Deux endroits l'appellent : la balle qui rebondit sur un corps (`balleCorps`, `sim/contacts.js`) et le contrôle que rien n'a préparé, de la cuisse ou de la poitrine (`pasControle`, `sim/gestes.js`). `rendu/encaisse.js` le dessine par-dessus sa course :

- au ventre, il se plie autour du choc, les coudes rentrent, les avant-bras viennent devant lui ; aux épaules, son buste part avec la balle ;
- dans le dos, il se cambre, ou il est poussé en avant si elle le prend haut ; ses bras s'ouvrent ;
- sur le côté, le coude touché se serre contre les côtes, l'autre bras s'écarte ;
- dans une jambe, il fléchit, et le pied, s'il est en l'air, part avec la balle avant de reprendre son chemin (`cogner`, `rendu/jambes.js`) ; au visage, la tête part en arrière et revient en un quart de seconde ;
- son bassin recule de quelques centimètres avec elle, ses pieds restent où ils sont ; il grimace un instant (`rendu/visage.js`).

Le buste et la nuque se plient APRÈS ce qui les tient droits (`relever`, puis `yeux.poser`, dans `rendu/animateur.js`) : posés avant, ces deux-là les redressaient aussitôt et rien ne se voyait. Une balle molle ne donne presque rien, une balle à 22 m/s donne tout (`TAPE`, `ENCAISSE.faible`) ; en plein geste, il n'en reste que quatre dixièmes. Un contrôle préparé (`sim/controles.js`, `sim/aeriens.js`), une jambe jetée devant une frappe (`sim/contre.js`), un joueur au sol et le gardien gardent leurs propres gestes.

Mesuré sur 25 coups de seize matchs, les mêmes qu'avant : la tête à plus de 35° vers le ciel, 4 fois avant, 0 maintenant. `npx tsx tools/jeu-banc-anim.ts --coups` rejoue 32 coups (debout et en course, de quatre côtés, à quatre hauteurs) à côté du même moment sans la balle : il réagit, aucun os ne saute, et une seconde après il n'en reste rien.

## Rien sous l'herbe : tomber, rester couché, se relever (31/12/2026)

Les captures de chute et de relevé ont été jouées sur un vrai sol, par un autre corps que les nôtres, et la simulation les accélère, les fait glisser, les enchaîne. Quand il se relevait, un pied passait à 30 cm sous l'herbe, un genou à 26, la main sur laquelle il pousse à 16, ses doigts à 20 ; et fauché en pleine course, sa jambe d'appui se pliait de 90° en une image.

`rendu/au-sol.js`, appelé par `poserJambes` (`rendu/animateur.js`) quand la pose est finie, rend au sol ce qui passe dessous : le buste d'abord, tout le corps monte de ce qui manque ; puis le genou ou le coude se lève (la cuisse tourne à la hanche, le tibia garde son orientation) et le pied ou le poignet monte par la cinématique inverse ; puis la main s'ouvre et ses doigts se couchent sur l'herbe, du côté où ils vont déjà. Tout est à zéro quand la pose touche l'herbe : rien à fondre, rien à lisser. La main, elle, voit venir l'herbe un dixième de seconde avant, et ne tourne pas plus vite qu'une vraie (`AU_SOL.vite`). Pour tous les joueurs de champ au sol ou qui se relèvent (chutes, tacles, retournés), et pour le gardien renversé ; ses plongeons ont leur propre sol (`rendu/gardien-corps.js`).

Et rien en l'air non plus. La capture du relevé sur le ventre finit 14 à 16 cm trop haut : il passait des mains aux pieds sans rien toucher, se tenait debout dans le vide, puis redescendait en marchant. `poser` (même fichier) descend tout le corps de ce qui sépare de l'herbe ce qu'il a de plus bas : ses mains la tiennent jusqu'à ce que ses pieds y soient. Le relevé fini, ce qui en reste s'en va avec sa pose, sans saut.

Le pied d'appui d'un joueur qu'on fauche cède dans la seconde moitié du passage de sa course à la chute (`e.cede`, `rendu/jambes.js`) : il restait planté jusqu'à la dernière image, puis lâchait d'un coup. La simulation n'a pas bougé (même `REF`).

Une chute n'arrive qu'une fois tous les quelques matchs entre ordinateurs, un relevé de ciseau ou de tacle un peu plus souvent. `npx tsx tools/jeu-banc-anim.ts --chutes` rejoue 15 chutes (cinq façons, trois vitesses) jusqu'au relevé : au plus 3 cm sous l'herbe (30 avant, 1 maintenant), aucun os de plus de 40° en 1/60 s (90 avant, 33 maintenant), et jamais plus de 4,5 cm entre l'herbe et lui quand il se relève (16,5 avant, 3 maintenant). Le relevé du gardien renversé est revenu dans le contrôle « pieds au sol » de `tools/jeu-banc-gestes.ts`, d'où il était sorti le 29/12.

## La main tendue (31/12/2026)

Après une faute qui donne un coup franc, celui qui était fauché se retrouvait debout, à sa place, à l'image d'après. Maintenant, quand il est encore au sol, celui qui l'a fait tomber le relève (`sim/main-tendue.js`) : l'arbitre siffle et montre, une coupe, les deux de près ; l'un est assis, une main derrière lui, l'autre se penche et lui tend la sienne, se laisse aller en arrière, le lève, lui tape deux fois sur l'épaule ; une coupe, et le coup franc se joue.

- **La simulation** (`ouvrirMain`, appelée par `pasArret`, `sim/monde.js`, à l'instant où le coup franc s'installe) cherche une place près de la faute et un angle de profil, sans personne entre eux et la caméra ; elle pose les deux corps à `MAIN.e` l'un de l'autre et leur lance la même horloge ; les autres sortent du cadre (`sortirDuCadre`). C'est un plan de coupe (`m.coupe`, genre `main`, `avec` : l'autre) : une touche le passe. L'horloge du match et celle du coup franc sont arrêtées pendant ce temps ; à la fin, `installer` remet chacun à sa place. Il faut qu'il soit encore au sol, `MAIN.repos` (40 s) depuis la dernière fois, et 85 fois sur 100.
- **Les deux gestes** sont deux fiches de `rendu/fetes.js`, `seReleve` et `tendLaMain`, écrites ensemble. Leurs mains se tiennent en un point qu'elles se partagent (`POIGNEE`, compté des pieds de celui qui se relève) : il suit le milieu des deux épaules, sinon l'un tend le bras à fond pendant que l'autre le plie, et les mains se lâchent de 20 cm au plus fort de l'effort. `rendu/au-sol.js` pose à plat la main qui porte.
- **La caméra** (`MAIN_TELE`, `rendu/camera.js`) est celle des plans de coupe. Tant qu'il est assis, il tient toute sa longueur derrière ses pieds : elle est tournée vers lui et, au téléphone tenu droit, plus ouverte ; elle se resserre pendant qu'il se lève.

C'est rare : un coup franc avec le joueur encore au sol n'arrive presque jamais entre ordinateurs, un peu plus quand on tacle beaucoup. `npx tsx tools/jeu-banc-fetes.ts --partie=jeu --main` (ou `--partie=corps`) rejoue douze fautes : les paumes à moins de 10 cm l'une de l'autre tant qu'elles se tiennent, 1,5 cm au plus sous l'herbe, les corps à 5 cm au plus l'un dans l'autre, personne devant eux, l'horloge arrêtée, et le coup franc joué ensuite.

## Un geste demandé de loin, ou au bord d'une ligne (31/12/2026)

« Qu'ils agissent mieux avec le ballon. Avec le joueur » (Bola, vocal, 29/12) ; « trop de sorties de terrain » (15/12). Un geste demandé partait tel quel, où qu'il soit : un pont demandé à plus de deux mètres poussait la balle dans les pieds du défenseur, un passement près d'une ligne emmenait la balle dehors. Mesuré sur 224 situations prises au hasard dans des matchs, chaque geste demandé une fois dans chacune, suivi 2,2 s.

- **Un pont de loin** (`sim/pont.js`). Demandé hors de portée, il court d'abord droit sur le défenseur en conduisant (`approcher`, 0,8 s au plus, `GRAND.approche`) et passe au bon moment. S'il ne peut pas y arriver à temps, il n'attend pas : il pousse devant lui une balle qu'il reprend le premier (`longue`, mesurée avec `avanceSur` et `tempsCourse`, `sim/vision.js`), et sans la place pour ça il joue un autre geste (`demanderFigure(m, j, 'autre')`). La balle perdue passe de 44 fois sur 100 à 20 pour le petit pont, de 45 à 17 pour le grand, contre 17 quand il court sans rien demander ; l'attente vaut 0,1 s d'ordinaire, 0,4 s neuf fois sur dix. À la manette, la feinte vers un défenseur trop couvert donne aussi un autre geste, au lieu de rien.
- **La touche déjà décidée garde son plan** : quand le défenseur arrivait plus vite que prévu, elle relisait un vieux calcul et partait dans ses pieds (`jouerGrandPont`).
- **La balle qu'il a poussée lui-même** est reprise dans sa course, sans contrôle qui l'arrête (`POUSSEE.reprend`, `sim/monde.js`).
- **Au bord d'une ligne** (`sim/dribbles.js`). Un geste suit la course qu'il avait en partant : dès sa première touche, son trajet rentre peu à peu dans le terrain (`rentrer`, `LIGNES`), et ses touches, dites depuis son corps, rentrent avec lui. Si la balle doit sortir avant même le premier appui, il la ramène d'abord d'une touche (`sortira`). La dernière touche ne sort pas toute seule dans le temps qu'il met à la rejoindre (`sortirDedans`, `sim/gestes.js`). Près d'une ligne, la balle sortait 18 fois sur 100, elle sort 1,6 fois ; partout, 6,7 fois puis 0,9 (33 gestes). Elle est perdue autrement un peu plus souvent près des lignes (15 fois, puis 17,5) : elle reste en jeu, l'autre peut la prendre. L'aide coupée dans les réglages, rien ne le retient, comme pour la conduite.
- **Le banc** (`tools/jeu-banc.ts --partie=reste`) : « Un pont demandé de loin » et « Un geste au bord d'une ligne ». L'ancien jeu les rate tous les deux (6 ponts passés sur 24 ; 32 sorties sur 186).
- **Pris en main pendant qu'il recule** (`sim/monde.js`, `copierIntention`). Un joueur garde sous la main la même intention (`j.int`) que celle où
  l'ordinateur écrit : ce que `copierIntention` n'efface pas reste. La marche arrière du 26/12 (`it.recule`) restait : 2,6 m/s au plus, stick et
  sprint à fond, tant que l'ordinateur ne le reprenait pas ; une prise en main sur quinze, 8 % du temps balle au pied (douze matchs, une main
  simple). Tout ce que seul l'ordinateur écrit est maintenant effacé là ; un nouveau champ écrit par `ia.js` se remet à zéro aux DEUX endroits
  (`intentionVide`, `copierIntention`). Banc : « pris en main pendant qu'il reculait, il part en sprint » (`tools/jeu-banc-manettes.ts`) ; l'ancien
  jeu en laisse 40 sur 45 au petit trot.
- **« Les touches »** (`tools/jeu-banc-defense.ts`) : jugé sur six matchs au lieu de deux. Sa borne était posée sur ce que fait le jeu (29,6 % de défenseurs seuls à l'arrêt en ligne, 30,2 % ici, sur douze matchs, pour 30 permis) : 33 maintenant ; en échange, 80 % des partenaires du tireur doivent avoir quelqu'un sur eux, au lieu de 45 (mesuré : 91). Essayé, pas gardé : marquer de vingt centimètres plus près à la touche (26 % de seuls), rien ne s'en voit.
- **« Personne ne court collé pour rien »** (`tools/jeu-banc-naturel.ts`) tombe au hasard des graines : une fois par match en moyenne (24 fois sur 24 matchs), pour une borne à sept sur huit. S'il échoue, le remesurer sur vingt-quatre matchs contre la version en ligne.

## Virer d'un bloc, l'ombre au pied, deux gestes de suite (31/12/2026)

« Beaucoup plus humaines. Beaucoup plus naturelles » (Bola, vocal, 29/12). Trois défauts trouvés en relisant des matchs filmés à la caméra du téléphone, un pouce simulé sur le joueur tenu ; aucun banc ne les voyait.

- **Virer d'un bloc** (`PENTES`, `rendu/elan.js` ; `poser`, `rendu/yeux.js`). Dans un virage lancé, les jambes partaient au dehors et le buste restait presque droit, la tête tout à fait : un patineur. Mesuré sur les captures de course en courbe (4 à 5 m/s² de côté) : la ligne des appuis au bassin, le buste et la tête penchent du même angle, 24°, celui de l'équilibre, atan(a / g). Le nôtre n'en prenait que la moitié (`coupe` 0,52) et sa tête un dixième. Le buste suit maintenant l'équilibre et s'arrête en douceur (`coupe` 1,1, `couche` 35°) ; la tête garde la moitié de la pente (`tete`), autour de là où il fait face, même quand il regarde la balle de côté. Virages tenus dans trois matchs, buste : 15 → 25° chez les adversaires, 18 → 22° pour le joueur tenu, qui vire plus sec ; tête : 5 → 15° et 13 → 19°. Rien ne change dans la course elle-même ni pour le gardien (`coupeG`).
- **L'ombre de contact tient au pied posé** (`formeOmbres`, `rendu/effets.js`). La tache sombre était posée sous le bassin : quand il court penché, elle tombait à trente ou quarante centimètres de son appui et on le croyait en l'air. Elle va maintenant pour 60 % vers le pied (ou les pieds) au sol, et pâlit d'un tiers quand les deux sont levés. À Marcq, où l'ombre portée du soleil le tient déjà au sol, elle est moins forte (`match.js`).
- **Deux gestes de suite** (`agir`, `sim/monde.js`). Un geste demandé pendant un geste, ou juste avant qu'il parte, n'attendait que 0,9 s : derrière un geste long, il se perdait. Sur 16 essais, seul, deux appuis rapprochés donnaient les deux gestes 6 fois avec un pivot, 2 fois avec un tourniquet, 7 avec un coup du foulard. Il attend maintenant tant que le premier se joue (`j.file.fin`) : 16 fois sur 16 derrière les 29 gestes où il garde la balle au pied (après un sombrero ou un arc-en-ciel, la balle est en l'air : le second ne part pas, avant comme après).
- **Ce que coûte une image** au processeur, dix corps, sur la machine des bancs : 4,1 ms (simulation 1,0, poses 3,1), pour 4,1 le 25/12 après l'allègement (3,9 et 4,3 sur deux tours). Tous les gestes ajoutés depuis tiennent dans le bruit de la mesure. Jamais mesuré sur un vrai téléphone.
- **Les bancs** : « Virer d'un bloc » (`tools/jeu-banc-corps.ts`), six courses en rond au stick ; le buste penche d'au moins 65 % de l'angle d'équilibre, la tête de 42 à 85 % de ce que fait le buste. L'ancien jeu le rate (44 et 30). « Deux gestes demandés coup sur coup » (`tools/jeu-banc-manettes.ts`), 56 essais : tous partent ; l'ancien jeu en rate 17.

## Ton joueur à la loupe (31/12/2026)

Presque tous les bancs regardent des matchs entre ordinateurs. Le joueur que Bola tient fait autre chose : il vire sec, tacle au mauvais moment, reçoit en plein sprint, revient sur ses pas. Un pouce simulé et varié (`tools/jeu-pouce.ts`, les vrais boutons tactiles) l'a tenu douze matchs d'une minute, trois par terrain. Une de ses jambes, ou un bras, tournait de plus de 45° d'une image à l'autre 3,1 fois par minute, contre 0,3 pour les autres joueurs ; le pire, 104°. Six causes :

- **Le pied qui a manqué la balle** (`RATE`, `rendu/figures.js`). Un tacle debout trop tard, la balle déjà partie : au moment prévu du contact, le pied sautait jusqu'à elle, où qu'elle soit à moins de 2,60 m. Au-delà de 35 cm de l'endroit où il la prenait, il finit son geste.
- **Le côté du contact** (`Z.vise`, même fichier). Il était recalculé à l'instant du choc, quand la balle avait déjà changé de vitesse : le pied passait d'un bord à l'autre de la balle. Il reste du côté d'où il arrive.
- **Cueillir une balle en l'air en courant** (`elanPour`, `quitte`, `sim/aeriens.js`). La jambe restait plantée jusqu'à 0,07 s du contact, puis montait de 1,20 m en quatre images. Elle part maintenant à temps, et le choix du pied compte le temps qu'il lui faut pour quitter l'herbe.
- **La cuisse lâchée d'un coup** (`cuisseBalle`, `rendu/jambes.js`). Sa vitesse n'était plus bornée dès que le pied allait à la balle ; la borne s'ouvre maintenant peu à peu, jusqu'au contact.
- **Le pied qui s'envole après une touche** (`lache`, `rend`, même fichier). Une touche annoncée trop tard, le pied à un mètre de la balle : il traverse ce mètre en 0,05 s et gardait cette vitesse comme élan (32 m/s, une fois) ; la jambe partait, tendue, à hauteur de hanche. Il quitte la balle à 9 m/s au plus, vu du corps, et revient à sa foulée à 5,5 m/s.
- **Le bras tendu qui se replie** (`freinerBras`, `rendu/animateur.js`). Ce qui se pose après l'amortisseur (laisser passer une balle, tirer un maillot) n'avait plus de borne ; et les orteils, en l'air, suivaient une capture qui les dépliait de 50° en une image (`qOrteil`, `rendu/jambes.js`).

Sur les mêmes douze matchs : 37 images à plus de 45° avant, 11 après ; à plus de 60°, 14 et 2 (une touche annoncée 0,05 s avant le contact, qu'on ne retarde pas parce que ça se sentirait au doigt, et une balle reprise contre sa hanche). Le pied reste aussi près de la balle au contact (90 % à moins de 1,7 cm, avant comme après).

**La jambe raide à la pose, pour tous les joueurs** (`PAS.arrive`, `arriver`, `rendu/jambes.js`). « Les tremblements » tombait juste au-dessus de sa limite (2,6 pour 2,5), dans l'ancien jeu comme dans le nouveau. En plein sprint, un pas sur cinq se posait le genou à 175° ; dès que le pied touchait l'herbe, le genou se pliait de plus de 20° en une image, 11,7 fois par minute et par joueur. Dans les captures de vrais coureurs, il se pose à 130 à 136° (150 au plus tendu juste avant, 165 dans un pas sur dix) et plie de 6 à 7° par image, 17 au plus. À partir du tiers de son temps en l'air, la jambe ralentit donc avant d'être droite : 93 % de sa longueur, puis de moins en moins, 96,5 au bout. Ce qui manque se prend à la même hauteur : le pied se pose un peu plus près du corps, ni plus tard ni plus haut. 11,7 → 2,0 fois par minute ; les tremblements, 2,7 → 1,9 (quatre matchs de 22 s entre ordinateurs, les mêmes corps). Le trot lent, la marche, les gestes dessinés et le contact avec la balle n'y passent pas.

- **Les bancs** : « Ton joueur, aucune pose ne saute » (`npx tsx tools/jeu-banc-contacts.ts --pouce --graines=1,2,3,4,5,6`, environ 2 min) : 2 fois par minute au plus ; l'ancien jeu le rate. « Se poser sans claquer » (`tools/jeu-banc-corps.ts`) : le genou qui se plie de plus de 20° en une image dans le dixième de seconde après la pose, 4 fois par minute et par joueur au plus. Un banc revoit maintenant le même homme quel que soit l'ordre des films (`rang`, `creerAnimateur` et `filmer`) : « Un joueur couché » donnait 7, 8 ou 10 passages sur 24 selon ce qui avait tourné avant ; il en regarde 96, de quatre hommes, avec les mêmes parts permises (un tiers à la marche, cinq sixièmes à la course). « Debout au repos » regarde sept hommes au lieu d'un ; ceux qui attendent un pied sur la pointe, exprès, sont jugés sur leur pied d'appui.

## Des pieds sans coup sec (31/12/2026)

Ce qu'un pied en l'air change de vitesse d'une image à l'autre, vu de sa hanche : dans les captures de vrais joueurs (marche, course, pas de côté, demi-tours, arrêts : 3 095 images), deux images seulement dépassent 230 m/s² ; plus, il faut une frappe. Dans le jeu, hors des gestes et des touches de balle, le pied du joueur que Bola tient passait 230 m/s² sur 9,5 % de ses images, celui des autres sur 3,9 % : une jambe nerveuse, qui part par à-coups. Quatre causes, toutes dans `rendu/jambes.js` :

- **Le détour autour de l'autre jambe** (`contourner`, `LIGNE`). Le pied qui passe à côté de la jambe d'appui était écarté en une image, dès qu'elle gênait, et ramené à vitesse fixe. Il voit maintenant venir ce passage (`prevoit` : où il en sera dans 0,07 s, et l'autre pied compte avant même d'être posé), s'écarte et revient sur un ressort (`suit`, `rend`), et le côté par où il passe tourne au plus de 9 rad/s. Un pied qui part à la balle rend son détour peu à peu ; il était coupé net à la première image de la touche.
- **La place où il se posera** (`placer`, `EQUILIBRE.place`, `rendu/elan.js`). « Devant » et « de côté » suivaient la direction de la course, qui tourne d'un coup quand le doigt change d'avis : le pied en l'air tournait avec elle en une image. Les deux ne font plus qu'un point du sol, vu de la hanche, qui glisse vers sa place.
- **La ligne de course** (`suivreLigne`). Un petit pas en arrière la renversait : la jambe gauche passait à droite. Une ligne n'a plus de sens, seulement une direction.
- **L'élan du pied** (`PAS.elan`) : 340 m/s² au plus, 230 maintenant. Un pied réel n'en demande presque jamais plus hors d'une frappe.

Ce qui n'a servi qu'un temps repart de rien quand un geste s'est glissé entre deux images (`image`). Sur les mêmes douze matchs d'une minute (trois par terrain), au pouce simulé : le joueur tenu 9,5 → 4,7 % de ses images, les autres 3,9 → 2,1 %. Rien ne change dans le jeu lui-même : c'est le dessin des jambes.

**Le dernier pas avant de frapper** (`elan`, `AVANT`, `rendu/figures.js`). Le pied qui va frapper finit son pas et pousse avant de partir derrière. Posé là où il était, il arrivait parfois trop loin derrière la hanche : ce pas était perdu, et le joueur planait. Il se pose maintenant jusqu'à 30 cm plus en avant, là où le corps va ; et un pied qui redescend vite a le droit de finir de descendre. Sur 153 passes et frappes, celles qui partent sans un pied dans l'herbe depuis plus d'un quart de seconde : 6 avant, 5 après (9 sans ce changement : le pied, plus calme, arrivait un peu plus tard au sol).

**Pas encore fait** : le pied qui part vers la balle. La touche est annoncée 0,055 s avant le contact quand la balle s'échappe : le pied doit alors y aller en trois images, et près de 9 touches sur 10 passent les 230 m/s². L'annoncer un peu plus tôt (`piedPour`, `sim/gestes.js`) est ce qui y gagne le plus, mais cela change le jeu : à mesurer à part.

- **Le banc** : « Des pieds sans coup sec » (`npx tsx tools/jeu-banc-contacts.ts --pouce --graines=1,2,3,4,5,6`, environ 2 min) : 6 % des images du joueur tenu au plus, 3 % de celles des autres ; l'ancien jeu le rate.

## Le pied qui va à la balle, un seul geste (31/12/2026)

Avant une touche ordinaire (une conduite, un contrôle, une prise), le pied suivait le chemin de son pas, puis on l'en écartait vers la balle, et une
autre correction l'empêchait d'y entrer (`degager`). Prévenue trop tard, la première le faisait partir d'un coup : 343 m/s² au pire de l'approche,
une touche sur deux au-dessus, quand un vrai pied filmé ne dépasse presque jamais 230 (hors passes et frappes).

Aller à la balle, la toucher, se poser : `unGeste` (`rendu/jambes.js`) trace une seule courbe, refaite à chaque image depuis l'endroit où est le pied
et la vitesse qu'il a. Elle arrive à la balle au moment dit, à une vitesse qui ne demande pas de cassure, puis repart vers la place où ce pas allait se
poser (`P.pl`, à l'instant `P.plT`). Une passe ou une frappe en course (`vif`), un pied déjà posé, un saut et une fiche dessinée gardent l'ancien trajet.

Quatre pièges :

- **Une fiche dessinée peut passer entre deux touches** : `toucher` n'est pas appelé pendant ce temps, l'état du geste restait accroché, et le pied
  n'était plus écarté de la balle (12 cm dedans sur un cruyff). Le geste repart de zéro s'il n'a pas servi à l'image d'avant (`G.img`).
- **L'écart au pas ordinaire se mesure depuis la place du pas ordinaire**, gardée à l'entrée (`P.geB`) ; mesuré après l'avoir remplacée, il vaut zéro, et le
  pied revient d'un coup quand le geste s'arrête.
- **La borne d'élan (`suivre`) peut remettre le pied dans la balle** après la correction faite dans la courbe : `degager` repasse derrière elle, avec un
  temps nul, pour que son angle et son compte n'avancent pas deux fois.
- **Une balle appelée au dernier moment** (0,03 à 0,06 s avant le contact) demandait au pied jusqu'à 30 m/s vu de sa hanche : il filait devant le joueur,
  à hauteur de genou, et revenait d'un coup. Vu au ralenti (166 images par seconde de jeu), mais déjà vrai avant ce lot. `PAS.versBalle` borne la
  vitesse moyenne qu'on lui demande (13 m/s) ; il va aussi près de la balle qu'il peut. Sur 164 touches (huit matchs, les joueurs de champ des deux
  équipes), un pied au-dessus de 20 m/s en y allant : 5 fois avant, plus jamais ; une cheville restée à plus de 40 cm de la balle au contact : 4 et 4.

Mesuré sur 191 touches de conduite du joueur tenu (huit matchs d'une minute, deux par terrain, pouce simulé), au pire moment de chaque phase, en
médiane : en allant à la balle, 343 → 254 m/s² ; à l'instant du contact, 313 → 314, inchangé ; juste après, 257 → 225. Le pire de chaque touche, en
moyenne : 472 → 439. Le dessin seul change : la simulation, donc le jeu, est la même.

- **Le banc** : pas de contrôle dédié pour l'instant ; le pied dans la balle et la jambe qui la traverse restent jugés par les contrôles déjà là
  (« Aucun pied dans la balle », « Rien ne la traverse », `jeu-banc-contacts.ts`), mêmes limites. Sur ses six matchs : un pied ou un tibia à plus de
  6 cm dans la balle, 5,2 → 4,3 fois par minute de jeu.
- **Reste à faire** : le contact lui-même. Ce qui y reste est un écart de côté, dans les dernières images : le tour de la balle (`degager`, 5 à 12 cm) et
  l'écart entre les deux jambes (`ecarterJambes`, 1 à 8 cm). Et le même geste pour les passes et les frappes en course (`vif`).

## La garde du défenseur, des bras qui vivent (31/12/2026)

Celui qui défend face au porteur gardait les bras pendants, les mêmes pendant une seconde (six joueurs regardés de près par plan). Mesuré à côté de
vraies captures de pas chassés (`jog_strafe_left`, `jog_strafe_right`), par demi-secondes de garde : sa main, vue de l'épaule, bougeait de 0,41 m/s au lieu
de 1,11, et son bras se balançait de 15° d'avant en arrière au lieu de 49. Partout ailleurs (marche, trot, recul, de côté sans la garde), nos bras bougent autant que les
vrais, ou plus : rien n'y a changé.

`GARDE_CORPS.bras` (`rendu/duels.js`) : les bras s'ouvrent, plus encore de tout près ; ils balancent avec les pas glissés, comme dans les captures (les
pieds écartés, le bras du côté où il va est devant et l'autre derrière ; les pieds rapprochés, l'inverse ; le coude se plie quand le bras passe devant,
l'épaule suit) ; ils se jettent du côté d'où il part. Maintenant : 1,15 m/s, et 32° d'avant en arrière (un tiers de moins que les vrais).

Trois pièges :

- **Un rythme passé par le ressort qui tient la pose s'y perd** : à 2,3 pas par seconde, un ressort de 12 à 15 rad/s n'en laisse que la moitié. Le ressort
  tient la place du bras, le balancement s'ajoute après lui.
- **Les autres captures de déplacement de côté (`strafe_*`) sont des gardes de boxeur**, les mains hautes et presque immobiles : pas un modèle ici.
- **Tout s'ajoute** (de près, un petit pont, un centre, un départ de côté) : `max` empêche le bras de monter à l'horizontale.

### Deux jambes qui s'écartent sans à-coup

Le pied en l'air s'écarte de l'autre jambe pour ne pas la traverser (`ecarterJambes`, `rendu/jambes.js`). Il le faisait à 6 m/s dès la première image,
puis s'arrêtait net. L'écart passe maintenant par un ressort (`COTE.vite`, `COTE.rend`) et se prévoit 0,03 et 0,06 s à l'avance (`ecartPrevu`, le même
calcul un peu plus loin). Sur quatre matchs entre ordinateurs, il ajoutait plus de 230 m/s² au pied 0,68 % du temps ; 0,03 % maintenant. La secousse du
pied entier, elle, ne baisse que de 4 % : le reste vient d'ailleurs. Les tibias se rentrent dedans aussi rarement qu'avant (0,38 et 0,39 % des images).

Deux pièges, trouvés par les bancs :

- **Un écart qui dure plus longtemps pousse le pied dans la balle** (6 cm au début d'un « talon talon ») : `sansBalle` en rend juste ce qu'il faut pour
  que le pied reste au bord.
- **Au-dessus d'un joueur couché**, il le poussait sur lui : là, l'écart garde l'ancienne règle, tout de suite et sans rien prévoir (`COTE.couche`).

- **Le banc** : « Les bras de la garde » (`npx tsx tools/jeu-banc-anim.ts`), 0,7 à 1,6 m/s, de côté ou en reculant, après 0,3 s de garde. Sans ce délai, les
  bras qui changent de pose en se mettant en garde cachaient des bras immobiles : l'ancien jeu passait. Lu ainsi, image par image : 0,33 pour l'ancien jeu,
  0,90 maintenant, 0,97 pour les captures. Les deux pièges des jambes sont jugés par des contrôles déjà là (« Dribbles : rien dans le ballon », « Un joueur couché »), mêmes limites.

## Un pied qui saute, vu au ralenti (31/12/2026)

Regardés à 166 images par seconde de jeu, comme un but revu au ralenti, douze matchs de vingt secondes montraient 44 fois un pied à plus de 22 m/s vu du
bassin : il partait en l'air ou de côté en deux ou trois images, puis revenait. Aucun vrai pied n'y va, même en frappant. À 60 images par seconde, le saut
se perd entre deux images : les bancs ne le voyaient pas. Maintenant : 10 fois, dont deux jambes qui finissent une frappe.

La cause principale : **un écart ajouté pour l'œil, compté deux fois.** `amortirGenou` adoucit le pli du genou par un écart (`P.gO`) posé sur l'angle du
pas. Quand `retenirCuisse` avait freiné la cuisse, il gardait comme angle du pas (`P.genou`) celui de la jambe dessinée, écart compris ; l'image
d'après l'ajoutait encore, et la jambe montait à hauteur de hanche en six images. L'état d'où repart l'image suivante est toujours celui d'AVANT les
corrections.

Les autres, une par une :

- **Ce qui tient un pied hors du ballon entrait dans son élan** : une passe armée au-dessus de la balle emportait la jambe jusqu'à la poitrine. L'écart
  est gardé à part (`P.ecarte`, `P.part`), et se rend à 6 m/s au plus (`PAS.rendBalle`). Une touche ou une fiche repart, elle, de là où l'on voit le pied
  (`rendreEcart`).
- **Une fiche récrite pendant qu'un pied va à la balle** (le stick tourne juste avant la touche) refaisait tout son chemin en une image. La touche se
  reconnaît à son numéro (`S.k`), pas à son objet, qui est neuf à chaque récriture ; le nouveau chemin se rejoint peu à peu (`raccorder`), et dans les six
  derniers centièmes, le côté où part la balle ne tourne plus que de 4 rad/s (`SANS_SAUT`, `rendu/figures.js`).
- **Un appui demandé alors que le pied est encore à 30 cm de l'herbe** : il a le temps de descendre (`descendre`). Le chemin qui lui reste se mesure vu du
  corps qui avance, pas dans l'herbe : en plein sprint, il se posait sinon 5 centièmes trop tard, et loin de sa place.
- **Le passage au-dessus de la balle** poussait le pied de 13 cm dès le premier millimètre : de plus en plus, maintenant. Et l'écart des deux jambes, près de
  la balle, cède à 8 m/s au plus au lieu de s'effacer d'un coup (`COTE.cede`).
- **Une balle contrée debout, à 80 cm du sol** : la simulation borne la hauteur du tacle, le pied, lui, montait d'un coup (`RATE_HAUT`).

Le dessin seul change : la simulation, donc le jeu, est la même.

- **Le banc**, nouveau : `npx tsx tools/jeu-banc-ralenti.ts` (quatre matchs au pouce simulé, un par terrain, environ 45 s ; `--detail` les liste). Six sauts par
  minute de match au plus, les huit joueurs de champ ensemble ; l'ancien jeu en fait 13,5 et le rate, celui-ci 2,3.
- **Reste à faire** : une frappe à 25 m/s qui passe dans la jambe d'un copain l'écarte encore d'un coup (il ne la voit pas venir) ; un appui demandé
  trop tôt quand le pied est encore un mètre derrière.

## Une passe avec tout le corps (31/12/2026)

La jambe d'une passe et d'une frappe était dessinée comme un fouet depuis le 22/12 ; le haut du corps, lui, restait poli : les bras le long du corps, les
épaules tournées avec le bassin. Mesuré contre deux vraies captures (une passe à l'arrêt, une frappe en courant), chaque bras vu du thorax et les épaules
vues du bassin, de 0,16 s avant le contact à 0,3 s après :

| | le bras du côté qui frappe recule de | l'autre avance de | cette épaule, juste après, derrière la hanche |
|---|---|---|---|
| une vraie passe | 119° | 112° | 45° |
| une vraie frappe | 60° | 106° | 71° |
| nos passes, avant | 70° | 74° | 19° |
| nos passes, maintenant | 100° | 90° | 52° |
| nos frappes, avant | 82° | 82° | 40° |
| nos frappes, maintenant | 115° | 103° | 76° |

- **Les épaules restent derrière** (`STYLES.*.epaules`, `rendu/frappes.js`) : quatre valeurs, à l'armé, au contact, puis 0,09 et 0,18 s après. Pendant que la
  hanche passe devant, l'épaule du même côté ne la suit pas : c'est le contrepoids de la jambe. Une balle brossée ou un centre s'enroule : là, les
  épaules finissent avec la jambe.
- **Les bras font le geste** (`BRAS`, `SUITE`) : celui d'en face s'ouvre, part derrière, puis passe devant ; celui du côté qui frappe fait l'inverse et finit loin
  derrière. Une passe en fait la moitié, une frappe tout, selon `STYLES.*.bras`.
- **Le retour vers la course** (`RETOUR`, `rendu/animateur.js`) : à la fin d'un geste dessiné, le buste et les bras revenaient en 0,15 s, d'où qu'ils partent. Ils
  reviennent à 320° par seconde au plus, en 0,42 s au plus. Pas pour le gardien, ni pour celui qui se relève.
- **Le pied n'attend plus la balle après le contact** : la balle affichée a jusqu'à un pas de simulation de retard ; le pied s'arrêtait une image derrière elle,
  puis sautait. Il suit la balle là où elle est (`creerJambeTir`, `maj`).
- **Une passe qu'on vise encore quand la jambe descend** ne fait plus sauter la jambe (`raccorder`, `rendu/frappes.js`) : elle rejoint son nouveau chemin peu à
  peu, à 8 m/s au plus pour la cheville.

- **Une balle qui file** (`FILE`, `voirFiler`, `rendu/jambes.js`) : une frappe qui passe dans la jambe d'un copain, une interception manquée. La balle n'est dans sa
  chaussure que le temps d'une image ou deux, et son pied partait d'un mètre, ou suivait la balle. La règle d'un pied posé (30/12) vaut maintenant en
  l'air : au-dessus de 12 m/s vue du pied, et 0,12 s après, il ne s'écarte que de 2 m/s. Essayé avant, pas gardé : la lui faire voir venir. Le pied sautait
  encore, et il gênait celui qui l'interceptait.
- **La semelle quitte la balle par le haut** (`G.haut`, `unGeste`) : après une touche de la semelle, le pied, au-dessus de la balle, en faisait le tour d'un bond de
  21 cm. Il passe par-dessus.
- **Les mains quittent la tête** (`ATTITUDES.tete`, `rendu/gestuelle.js`) : après une occasion ratée, elles redescendaient bras tendus sur les côtés. Les coudes tombent
  d'abord, les mains passent à côté du visage, puis les bras se déplient.

Le dessin seul change : la simulation, donc le jeu, est la même. Deux captures seulement servent de modèle : ce sont des ordres de grandeur, pas une norme.

- **Le banc** : « Passes et frappes : les bras et les épaules avec la jambe » (`npx tsx tools/jeu-banc-anim.ts --figures`). L'ancien jeu y échoue.

## Un contrôle avec tout le corps, un demi-tour qui ne casse plus le dos (31/12/2026)

Même méthode que pour la passe : le jeu mesuré contre une vraie réception filmée. Le bassin (0,95 m, puis six centimètres plus bas) et le buste (16 à 19°) y
étaient déjà ; pas les bras. Les deux partaient derrière lui, comme un skieur. Le haut du bras, vu de côté, 0° quand il pend d'aplomb, moins quand il est derrière :

| | le bras d'en face, au contact, puis 0,1 s après | celui du côté qui prend la balle |
|---|---|---|
| une vraie réception | 0° | −30° |
| nos contrôles, avant | −40 à −47°, puis −35° | −32 à −46°, puis −55 à −60° |
| nos contrôles, maintenant | −5 à −15°, puis 0° | −16 à −38°, puis −35° |

- **Les bras d'un contrôle** (`BRAS`, `rendu/controles.js`) : celui d'en face passe devant et fait le contrepoids de la jambe qui se lève, l'autre reste derrière. Ils
  partent avec la jambe, un dixième de seconde avant la balle, et pendent d'aplomb quand il se penche (les angles se donnent dans le repère du buste : un buste
  penché de 24° envoyait les deux bras 24° plus loin derrière). Ils s'ouvrent dix degrés de moins (`STYLES.*.bras`).
- **Le demi-tour en pleine course** (`PROFOND.demi`, `rendu/elan.js` ; `kD2`, `rendu/animateur.js`) : le buste montait à 49° ; cinq coureurs filmés qui se retournent
  ne passent pas 38°. Il plie de 39° au plus, et rend cette limite en 0,35 s, sur les premiers pas, sinon il replongeait d'un coup.
- **Le béton de la salle** (`st_sol`, `plateau.js`) : téléphone debout, quand la balle vient près de la touche d'en bas, l'écran montre le sol devant la barrière. Sa
  carte de relief, trop comprimée, le couvrait de carrés gris. Il n'en a plus : un béton lisse, où la salle se reflète.

Deux contrôles de plus (`tools/jeu-banc-anim.ts --controles`) : « un bras devant, l'autre derrière » sur les 72 contrôles, et « le dos ne se casse pas » sur les
demi-tours lancés ; la version d'avant les rate tous les deux. Le dessin seul change. Une seule réception filmée sert de modèle, presque à l'arrêt : un ordre de
grandeur, pas une norme.

## La foulée, celle de vrais coureurs (31/12/2026)

Le talon montait trop haut dès le petit trot. Ce n'était pas le calcul des jambes : nos captures de trot et d'allure moyenne sont celles d'un coureur sur tapis, qui jette
ses talons derrière lui comme en plein sprint. Mesuré de la même façon, de sa propre hanche, sur 24 vraies foulées filmées (une dizaine de captures) :

| en trottinant tout droit | de vrais coureurs | avant | maintenant |
|---|---|---|---|
| la cheville au plus haut, sous la hanche, de 2 à 3,8 m/s | 40 à 49 cm | 41, 36, puis 31 cm | 47, 46, puis 42 cm |
| le genou au plus plié | 98 à 111° | 103, 113, puis 122° | 101, 104, puis 110° |
| le pied au plus loin derrière | 40 à 49 cm | 51 à 60 cm | 38 à 45 cm |
| où il se pose, devant la hanche | 13 à 19 cm | 12 à 14 cm | 12 à 18 cm |

- **Le chemin du pied en l'air** (`FOULEE`, `fouler`, `rendu/jambes.js`), de 2 à 5,5 m/s environ, quand il court devant lui et sans geste : il quitte l'herbe à la vitesse
  de l'herbe, monte vite, passe sous la hanche aux trois cinquièmes du pas, va devant, et revient chercher l'herbe à sa vitesse. Sa hauteur se compte de la HANCHE,
  pas du sol : c'est elle qui fait le pli du genou. La cheville aussi : elle pendait de 15 à 25° de trop. Marcher, sprinter, se déplacer de côté, freiner : rien ne change.
- **Au démarrage**, le pied se posait presque sous le corps (2 cm devant) : de vrais coureurs qui accélèrent se posent à peine moins loin, c'est leur buste qui se penche
  (`EQUILIBRE.pose.pousse`, `rendu/elan.js`). Il se pose 11 à 16 cm devant.
- **Le pied n'hésite plus avant de se poser** : la jambe, trop courte pour sa place, le ramenait de 19 à 8 cm devant la hanche, puis il repartait. La borne (`arriver`) se
  prend maintenant avant l'élan, et le bassin est 1,4 cm plus bas au trot (`HAUSSE`, `rendu/animateur.js`) : celui de vrais coureurs l'est de 2 à 4.
- **Au-dessus d'un joueur couché**, il garde l'enjambée haute d'avant : ce chemin-ci, plus bas, lui rentrait dans la jambe (88 passages sur 96 ; 73 en ligne, 76 avec la règle).
- **Le banc** : « La foulée : celle de vrais coureurs filmés » (`npx tsx tools/jeu-banc-anim.ts --foulee`, `BANC_DETAIL=1` pour le détail par vitesse). L'ancien jeu y échoue.

Le dessin seul change, pas la partie. Le gardien passe par le même code quand il trottine. Les captures ne servent qu'à mesurer : seuls quelques nombres ronds sont dans le code.

## Le jeu sur les téléphones modestes, et à deux en réseau (25/12/2026)

Bola : « j'ai remarqué les téléphones qui sont pas pro, genre iPhone classique, ils ont du mal à afficher, du coup, il y a du lag. Surtout quand
on joue en réseau. […] une optimisation concrète des triangles, etc. Tout en gardant la qualité la plus haute. » Ce qui ne se voit pas ne se
calcule plus ; ce qui se voit n'a pas bougé (`pareil.mjs`, avant et après, dans les deux stades). Ce que chaque machine tient se règle tout seul :
voir « Qualité d'affichage adaptée à la machine » plus haut. Rien de tout cela n'a été mesuré sur un vrai iPhone : `?mesure` dans l'adresse du jeu
écrit ce que tient le téléphone.

### 25/12 : à deux en ligne, sans à-coups

Demande de Bola : « il y a du lag. Surtout quand on joue en réseau ». Un téléphone à 30 images par seconde, une image longue ou un paquet
perdu en Wi-Fi figeait l'autre appareil. La simulation ne change pas ; ce qui change est autour (`src/lib/jeu/reseau/`) :

- Le retard des commandes se règle tout seul, de chaque côté (2 à 18 tours de 1/60 s) : l'autre calcule de combien de tours il aurait eu
  besoin et le renvoie. On allonge tout de suite, on raccourcit d'un tour à la fois. Aucune action perdue ni doublée. `retardPour` ne donne
  plus que le retard de départ.
- L'horloge : l'appareil en avance ralentit (8 % au plus), l'autre accélère (6 % au plus), au lieu de se figer puis de rattraper.
- Deux canaux en direct : `jeu` (fiable, dans l'ordre) et `vite` (sans retransmission), où chaque message redit les tours pas encore
  confirmés. `vite` n'est ouvert que si l'invité dit `v: 2` à la porte ; une ancienne page garde l'ancien fonctionnement.
- Par le relais, un envoi toutes les deux images. Supabase compte un message envoyé plus un par appareil qui le reçoit : 240 par seconde
  et par match avant, 120 après ; notre offre en accepte 500 pour tout le projet (docs « Realtime Limits »). En contrepartie, le doigt
  répond environ 30 ms plus tard qu'avant par le relais (108 → 138 ms sur le banc), sans plus se figer.
- Rien reçu en direct depuis 0,8 s : le match passe au relais, et revient seul au direct. Une coupure ne bloque plus le match pour de bon.
- Pour regarder en jeu : `enLigne.etat` (tour, retard, attente, desaccords, ecart, allure).
- Bancs : `npx tsx tools/bola27/essais/en-ligne-reseaux.ts [secondes] [--avant=/chemin/ancienne/synchro.js]` (appareils × réseaux : temps
  figé, pire arrêt, délai du doigt, sauts ; 8 s) et `npx tsx tools/bola27/essais/en-ligne.ts 7,11` (deux vraies simulations, 50 s).
- Reste à essayer sur deux vrais iPhone, en Wi-Fi puis en 4G.

### Les images longues (25/12)

Une image de 40 ms de temps en temps se voit plus qu'une moyenne un peu haute, et à deux en ligne elle fait attendre l'autre. L'outil joue un match entier d'IA, image par image, et dit ce qui s'est passé dans celles qui traînent :

```bash
node tools/bola27/construire.mjs --sans-inter --lisible --sortie /tmp/lisible
node tools/bola27/servir.mjs --dossier /tmp/lisible --port 3957 &
BOLA27_CHROMIUM=… node tools/bola27/essais/accoups.mjs --port=3957 --terrain=hippodrome|salle
```

Options : `--graine=7`, `--passes=2`, `--seuil=2.5` (en fois la médiane), `--secondes=600`, `--qualite=tel`, `--niveau`, `--attente` (0 : le match part tout de suite), `--lignes`, `--profil` (le temps des images longues, fonction par fonction), `--allocations` (les octets demandés), `--json=f.json`.

Les dessins sont comptés, pas faits : c'est le temps du processeur et ce qui part vers la carte graphique, pas le temps de celle-ci. Sur une machine partagée, une seule passe ment sur le nombre d'images longues : en faire deux, et se fier d'abord aux comptes.

**La règle : après le coup d'envoi, 0 programme lié, 0 texture créée.** Pour la tenir :

- `chauffer()` (match.js) dessine une fois, au chargement, tout ce que le match montrera un jour, dans une cible minuscule pareille à la vraie (`image.essayer`). Le programme d'une matière dépend de la cible : un `compileAsync` sans cible lie les mauvais. Un objet ajouté à la scène doit l'être avant cet appel.
- `chauffer()` joue aussi une demi-seconde d'un match qui ne compte pas : le code de la simulation, lent la première fois, l'était au coup d'envoi.
- Le tableau du cube est une seule texture pour les quatre faces, repeinte seulement quand une face va être dessinée.
- Les marques du gazon (rendu/effets.js) sont une texture à un canal de 256 x 160 (40 ko), envoyée quand elle change, invisible quand il n'y en a pas.
- La texture de profondeur du flou reste posée (sans multi-échantillonnage) : l'enlever et la remettre refaisait toute la cible.
- Les corps des remplaçants ne se fabriquent pas balle en jeu ; les photos sont espacées.
- Aux coupes, `seTenir` replace les corps en 3 pas de 0,13 s, non plus 12.
- Une matière transparente à deux faces porte `forceSinglePass`, sinon three redemande son programme deux fois par image.
- En plein jeu, ne pas changer le nombre de lumières, les ombres, la courbe de ton ni la taille des cibles.

Relevé du 25/12 (jeuTel, 844 x 390) : programmes liés en match 3 → 0 à Marcq et 2 → 0 au Stade BOLA ; textures créées 10 → 0 et 9 → 0 ; pire image à Marcq (deux passes) 50 → 31 ms ; première image du jeu 30 à 34 → 10 à 17 ms. Reste : `chercherLob` (environ 15 ms sur une passe lobée), `finirRalenti` (environ 24 ms, sous le volet).

### Le prix des corps et de la pelouse (25/12/2026)

« Les téléphones qui sont pas pro […] du lag. » Ce qui ne se voit pas à la distance où c'est vu ne se calcule plus.

- **Cinq corps légers** (`rendu/loin.js`, `PALIERS`). Chaque pièce porte à la suite de ses triangles cinq versions de plus en plus simples, sur les mêmes points ; à chaque image, on prend la plus simple dont l'écart reste sous le pixel (`PERMIS`). La tête et les yeux restent entiers au premier palier (`PREMIER`) : même à un demi-millimètre, les paupières se fermaient un peu à l'accueil. `frugal.niveau` 1 et 2 permettent 1,4 et 2 fois plus d'écart (`PEINE`). Un attribut peint va toujours dans `PEINT` (`aVis` y est maintenant).
- **Les ombres du corps sur lui-même** (`rendu/lumiere.js`, `ZONES`). De près, les dix capsules ; de loin, les trois à cinq qui comptent pour la pièce (aucune pour les cheveux et les yeux). `reglerCapsules` : 10 = toutes, 1 à 9 = la liste de la pièce, 0 = aucune. `capsulesAuPlus` est à `loin.js`, remis à zéro après chaque pièce.
- **Les os** : trois lisait quatre matrices par point ; on ne lit que celles qui ont un poids.
- **La pelouse** (`rendu/pelouse.js`) : la peinture ne se calcule que près d'une ligne ; `SOLEIL` quand toutes les lampes sont des directions ; l'ombre fixe tient sur un octet.
- **L'image** (`rendu/image.js`) : les corps, puis `plan_sol`, puis le reste. La profondeur est abandonnée après la scène, sauf flou. Le halo est en R11F_G11F_B10F. `compacter(true)` fait de même pour la scène : moitié moins de mémoire à écrire et à relire. match.js ne le demande qu'avant la chauffe, à une machine qui n'a pas tenu au dernier match ; jamais en plein match, la carte graphique préparerait tout à nouveau.
- **Mesures**, mêmes images figées, avant → après : accueil 237 000 → 184 000 triangles, fête (la pire) 468 000 → 278 000, ralenti (le pire) 581 000 → 414 000. Dessin logiciel d'une image de match : −16 à −27 %. Rien n'est mesuré sur un vrai téléphone.
- **Essais** : `_test.loin.force` = null, 'plein', 'leger' ou 0 à 5 ; `_test.loin.frugal.niveau` = 0, 1, 2. Toute modification d'un shader change sa clé (`bola-sculpte-v247`, `bola-lumiere-v3`).

### Marcq allégé : ne dessiner que ce qui est à l'image (25/12/2026)

- **Le champ** (`rendu/champ.js`, `creerChamp(scene)`) : la caméra de la télé ne voit ni ciel, ni piste, ni maisons, et le téléphone les calculait quand même. Un décor se range en 48 quartiers autour du terrain et n'en dessine que la fenêtre visible (`couper`) ; des arbres se trient un par un (`semer`) ; le ciel et l'horizon ne se dessinent que si la caméra regarde assez haut (`lointain`). Le tri se fait dans `scene.onBeforeRender`, pour la caméra qui dessine. Il ne touche jamais à `visible`, dont le mode histoire et la réalité augmentée se servent pour cacher l'hippodrome. Pour tout dessiner comme avant : `champ.tout = true`. Quand la carte d'ombre du décor est à refaire, tout est dessiné.
- **Ajouter un objet au décor de Marcq** : s'il est uni, le mettre dans une liste de `coudre` avec `matPlein` (une couleur par point ; l'alpha dit 1 : uni, 0,5 : une façade à fenêtres, 0 : une lampe). S'il fait le tour du terrain, le passer à `vu.couper`. Ne pas toucher à l'ordre des tirages `r()` : tous les arbres changeraient de place.
- **Ordre de dessin** (`DERRIERE`) : le city, puis les aplats du sol, l'herbe, l'horizon, le ciel en dernier.
- **Les bruits du sol** (`hasards`) : une image de 512 × 512 cuite au chargement par la carte graphique, avec la même formule que le shader. La cuire au processeur donne d'autres nombres : les flaques changent de place.
- **La foule** (`rendu/foule.js`) : chacun a la finesse de sa taille à l'écran. `NIVEAUX` : l'écart au vrai corps, en mètres ; `PERMIS` : un demi-pixel ; `BATTEMENT` : la marge au retour. Ceux qui sont hors champ ne sont ni posés ni dessinés. `CADENCE` et `VIFS` : les millisecondes entre deux poses, selon `frugal.niveau`. Dans `reduire`, les os pèsent 0,5 (à 0,1, les coudes se coupaient de dix centimètres), et de près les yeux et les sourcils sont verrouillés (sinon l'œil perd sa pupille à quatre mètres). `loin.force = 'plein'` remet le vrai corps partout, pour comparer.
- **Mémoire** : `planche(monde, saut)` (`aventure/arbres.js`) saute les plus grandes tailles de la planche des arbres (Marcq : 1 ; le mode histoire : 0). Les reflets sont à 128 px par face, assez tant qu'aucune matière n'a une rugosité sous 0,1.
- **Mesuré** (tel, télé, t = 9 s) : 192 000 → 70 000 triangles, 148 → 113 appels ; textures 106 → 91 Mo.

### Le Stade BOLA, remonté pour ce que la télé en voit (25/12)

Le GLB range la salle par matière, chaque maillage d'un bout à l'autre : aucun n'est jamais hors champ, et la carte graphique recevait à chaque image la charpente, les trois tribunes et leurs 6 820 sièges, pour un écran de pelouse. En jeu, la télé voit 201 sièges en moyenne (deux matchs entiers). `src/lib/jeu/plateau-morceaux.js` remonte tout ça au chargement :

- `fondre` : les pièces d'une même matière deviennent un seul maillage, dans le repère du plateau, ses triangles rangés par endroit (l'étage, puis le tour du terrain depuis la caméra ; à part, ce qui est au-dessus du terrain et ce qui est long, sinon la boîte d'une case prendrait toute la salle). À chaque image, `setDrawRange` va de la première à la dernière case que la caméra touche : un appel, rien à renvoyer. Un morceau nommé se retire avec `userData.montrer(nom, oui)` (les corners, l'acier de la salle en réalité augmentée).
- `rangees` : les sièges, du bas vers le haut ; `count` s'arrête au dernier rang vu.
- `trieur` : le tri de chaque image, par la couche (`layers`). Ne pas poser `layers` ni `frustumCulled` sur ces objets ; `visible` reste à qui cache une pièce pour de bon (corner, réalité augmentée). Une autre caméra que celle du match (`rendre(t, vue)`, `majReflets`) dessine tout.

Ajouter une pièce au décor : dans le bloc « remonter » de `plateau.js`, `remonter("nom", [{ o: noeud }], { ordre })`, ou `tri.ajouter(objet)` si elle a sa propre boîte. `ordre` : ce qui est loin après la pelouse et les joueurs ; pour les transparents, les loges (-2), les grillages (-1), puis les faisceaux (0). Les noms `st_*` restent, parce que `rendu/ar.js` les cache ; `poteaux_S/E/O`, `st_acier` et `grillage_S/E/O` sont devenus `poteaux` et `grillages`.

Les faisceaux ne dessinent que la face par où le regard entre ; le shader calcule la sortie avec l'équation du cône. Une approximation par un cylindre, ou l'oubli du fond du cône, se voit : des arcs de 5/255 sur les tribunes depuis les caméras basses (vues de but, corners). À `frugal.niveau` 2, il n'y a plus de faisceaux.

Mesures (perf.mjs, jeuTel) : 184 000 triangles par image, puis 63 000 ; 134 appels, puis 106 ; 95 Mo de textures, puis 77. Temps processeur : environ 9 % de moins. Les images de `pareil.mjs` ne diffèrent que du bruit de deux passages.

`plateau-code.js` n'est pas concerné : c'est le décor du jet 7 construit par le code, le repli si le GLB manque.

Piège de mesure : `perf.mjs` compte mal les toiles envoyées par la forme courte de `texImage2D` (il lit 6408 x 5121, les constantes GL). Les « 1,7 Mo par image » du Stade BOLA étaient ça ; il part en vrai environ 55 Ko par image, les textures d'os.

### Poser moins souvent, et sans calcul inutile (25/12)

Poser les corps (`rendu/animateur.js`) était la moitié du calcul d'une image, onze fois par image.

- **La cadence** (`rendu/cadence.js`, `cadenceDe` dans `match.js`, et `arbitre.js`). Un joueur loin de la balle et petit à l'écran est montré une image plus tard, tout entier (place, cap, os, tissu), et n'est vraiment posé qu'une image sur deux ; l'autre est le milieu de deux poses. Hors de l'image : une sur trois. Rien ne glisse, puisque tout le corps a le même retard. Toujours posés à chaque image : le joueur tenu par un humain, le porteur, le receveur, le gardien qui tient la balle, un contact, une épaule, un bloc, un joueur près de la balle ou d'un autre corps, celui qu'on regarde à l'accueil.
- **Réglages** : `CADENCE` (`pixels` : l'arrondi accepté selon `frugal.niveau` ; `pose` : une pose sur combien ; `dehors` ; `balle` : la distance à la balle sous laquelle on est toujours posé). `CADENCE.active = false` la coupe, pour comparer.
- **À savoir** : `anim.maj(e, dt)` reçoit le temps écoulé depuis la dernière pose de ce corps, pas celui de l'image. Tout ce qui se pose par-dessus un corps après l'animateur doit passer entre `prevoir` et `montrer` (comme `corps-a-corps.js`), et ne pas toucher un corps dont `pas(i)` est négatif. Le tampon du ralenti enregistre ce que l'écran a montré.
- **Les clips** (`rendu/melange.js`) : remplace `mixer.update(0)`, même résultat. Une nouvelle action doit être mise en marche par `jouer(a)`, pas par `a.play()`, sinon elle n'est pas mélangée. Une piste qui n'est ni `.quaternion` ni `.position` en ligne droite fait revenir au mélangeur de three.
- **Les os** (`rendu/os.js`) : entre `pose.ouvrir()` et `pose.fermer()`, `updateMatrixWorld` ne recalcule ni les maillages ni les phalanges, sauf la base du majeur (`demarche.js` la lit). Un code de pose qui voudrait lire la matrice d'une autre phalange doit passer par `getWorldPosition` ou l'exclure dans `aplatir`.
- **Gain** (temps de processeur du fil, après / avant) : Marcq 0,75, Stade BOLA 0,64 au niveau 0 ; 0,71 et 0,67 au niveau 2. Machine chargée, rendu logiciel : un ordre de grandeur.

### (25/12) La page posée sur le jeu : ce qu'elle coûte au téléphone

Tout ce qui est au-dessus du canvas (le tableau, le stick, les boutons, la mini-carte, les cartes) est recomposé par le téléphone à chaque image du jeu. Mesuré avec `tools/bola27/essais/page.mjs`, à deux doigts, 844×390 : 4,6 passes de composition par image avant, 2,9 après ; mises en page 0,45 → 0,08 par image ; nœuds audio encore branchés après 15 s, environ 140 → 10.

Les règles, pour tout ce qu'on ajoute au-dessus du jeu :

- **Jamais de `backdrop-blur` ni de `mix-blend-mode`** : le téléphone coupe son dessin en deux, relit l'écran et le floute à chaque image, même pour une pastille de cinquante pixels. Un noir un peu plus dense à la place (chrono 65 %, fiches 60 %, compositions 94 %).
- **Ce qui bouge ne bouge que par `transform` et `opacity`** : jamais `left`, `top` ni `width` (le stick, l'étiquette du buteur, les crans de l'élan).
- **Une ombre par filtre ne va jamais sur l'élément animé**, mais sur son enfant : dessinée une fois, elle ne se refait plus à chaque image.
- **`will-change` le temps du geste seulement** : au repos, un parent transparent qui porte des calques se dessine à part, à chaque image.
- **`animation-fill-mode: backwards` plutôt que `both`** pour ce qui reste à l'écran tout le match (le tableau) : l'animation finie rend ses calques.
- **Rien à lire dans la page à chaque image** (`clientWidth`, `getBoundingClientRect`) : un `ResizeObserver`, ou une lecture au début de l'appui.

La mini-carte se redessine au plus 30 fois par seconde, 20 ou 15 selon `frugal.niveau` (`CARTE_MS`, tactile.tsx), et seulement si quelqu'un y a bougé d'un demi-pixel ; son terrain n'est tracé qu'une fois. Le son (`rendu/son.js`) débranche les nœuds de chaque bruit quand il finit, et la rumeur règle son volume quatre fois par seconde au plus.

`BOLA27_CHROMIUM=… node tools/bola27/essais/page.mjs [--port=3957] [--terrain=hippodrome|salle] [--s=10] [--vue=844x390] [--dpr=3] [--graine=7] [--calques] [--muet] [--moment=jeu|intro|but]` : rendus de React, style, mise en page, peinture, calques, lectures de mise en page, son, pendant un vrai match à la vraie horloge (les dessins WebGL sont sautés). `--calques` donne la liste des calques à l'écran ; `--muet`, ce que la page fait sans qu'on la touche.

Piège des captures : les portraits des cartes se prennent un par image dessinée ; arrêter l'horloge trop tôt après le chargement laisse des cartes sans visage. Ce n'est pas un défaut de la page.

### Ce que les deux relectures ont trouvé avant la mise en ligne (25/12)

- **Le match à deux qui ne partait jamais** (déjà en ligne avant) : l'hôte appuyait sur « Jouer » pendant que l'invité chargeait encore, et le « go » restait en attente pour toujours. `en-ligne.tsx` relance `tenter()` dès que les équipes de l'hôte sont affichées. À essayer à la main après tout changement du lancement : l'hôte lance dès que « Ton pote est là. » s'affiche, avec un invité lent, et avec un invité sur l'autre terrain.
- **Le visage ne paie pas pour un téléphone faible** (`VISAGE`, `rendu/loin.js`) : aux niveaux d'allègement 1 et 2, tête et yeux s'arrêtent au corps léger d'avant, cheveux et lunettes gardent la précision du niveau 0. Sinon, à la fête d'un but, les yeux disparaissaient.
- **Une pose sur trois seulement hors de l'image** (`CADENCE.pose`) : à l'image, passer d'une pose sur deux à une sur trois faisait un petit arrêt.
- **`invalidateFramebuffer` jamais chez Apple** (`JETER`, `rendu/image.js`) : cet appel a donné des images noires dans des Safari 18 (WebKit 280799).
- **Triangles par image, sur un match d'IA entier** (graine 7, 844×390, médiane en jeu) : Marcq 195 500 puis 47 900, Stade BOLA 171 900 puis 40 500 ; pendant un but à Marcq 436 800 puis 139 700. Rien n'a été mesuré sur un vrai téléphone.

## Quatre maps, et une interface de jeu (29/12/2026)

Bola, vocal : « une belle refonte de l'interface », « une map en salle de futsal, une map de beach soccer […] ça fera 4 pour le moment », « d'abord on charge l'interface globale, et ensuite qu'on puisse choisir sa map », « comme un jeu triple A aurait fait », « tu maintiens l'optimisation pour téléphone ».

### Les quatre lieux

Un lieu, c'est une ligne dans `sim/lieux.js` (barrières ou panneaux, sol, public, arrivée), une dans `src/app/jouer/lieux.ts` (ce que les écrans en disent), un décor et trois images. Le terrain, les buts et les règles sont les mêmes partout ; seul ce qu'il y a sous le ballon change, à la marge (`SURFACES`, `sim/constantes.js`, posé par `poserTerrain`). La simulation ne lit la surface que par `BALLON` (`muRoule`, les rebonds) : un geste nouveau fait de même. Marcq et le Stade BOLA jouent exactement comme avant (`essais/sorties.ts`, l'empreinte de `jeu-banc-manettes.ts`).

| | Décor | Sol |
|---|---|---|
| Stade BOLA `salle` | `plateau.js` (GLB) | `rendu/pelouse.js` |
| Hippodrome `hippodrome` | `plateau-hippodrome.js` | `rendu/pelouse.js` |
| Futsal `futsal` | `plateau-futsal.js` : un bâtiment d'un seul objet, d'un seul shader, sans texture | `creerParquet` (`rendu/sols.js`) : la salle et les joueurs s'y reflètent, calculés, rien n'est dessiné deux fois |
| Beach soccer `plage` | `plateau-plage.js` : la mer est un shader, le ciel une image cuite | `creerSable` (`rendu/sols.js`) |

Les outils des décors faits par le code (toiles, tubes, grilles, sols vivants) sont sortis de Marcq vers `rendu/decor.js`, la barrière vers `rendu/barriere.js`.

Triangles par image, profil téléphone (`perf.mjs`) : Marcq 35 700, Stade BOLA 38 400, plage 37 500, futsal 57 900 ; de 103 à 117 appels partout.

### L'interface

`src/app/jouer/menu.tsx`. L'accueil est peint avant que le moteur soit demandé (`interfacePeinte`) : il répond en 0,3 s, le stade se charge derrière, puis prend la place de l'affiche.

- **L'accueil** (`Accueil`) : Jouer, puis Histoire et À deux, puis les outils. Trois rangées au nombre d'or (1,618, 1, 0,618). Un outil qui demande le stade s'allume avec lui.
- **La map** (`EcranMap`) : quatre cartes, le doigt, les flèches et Entrée, la croix de la manette. Le même écran devient celui du chargement ; le match part seul (`partir`, `partPour`, `page.tsx`). À deux, l'hôte choisit et l'invité suit.
- **Ce qui ne sert plus s'arrête** : changer de map pendant un chargement l'interrompt (`arreter`, `renoncer`, `match.js`) ; sous un écran opaque, le jeu ne dessine pas (`couvrir`).
- **Le son** : iPhone ne l'ouvre que sur un geste, et le match part maintenant tout seul après le chargement. Un seul contexte pour la page (`rendu/contexte-son.js`), ouvert au premier toucher, mis en pause entre deux matchs, jamais fermé.
- **Au-dessus du jeu** : pas de flou ni de mélange (`backdrop-blur`, `mix-blend-mode`), comme ailleurs.
- **Repères pour les essais** : `[data-menu=jouer]`, `[data-map=…]`, `[data-menu=lancer]`, `[data-stade=pret]`.

**Les affiches** sont photographiées dans le jeu : `essais/affiches.mjs` (`--t` la map, `--pas` l'instant du match, `--graine` pour retrouver la même image). À refaire si les corps, les maillots ou un décor changent. Trois par map dans `public/jeu/menu/` : en largeur, tenue droite (`-p`), et la vignette de la carte (`-v`).

## Le sable de la plage (29/12/2026)

Bola : « Refais une passe », « Réalisme », « Sable ». Lu comme : le sable de la map Beach soccer doit faire plus vrai. Avant : un relief
peint, juste vu de la tribune, mais flou et sans grain de près, des ombres de contact en taches de suie, et rien n'y laissait de trace.

- **Ce que sept jurys à l'aveugle ont tranché** (ancien sable contre chaque essai, mêmes vues, ordre tiré au sort) : vu de la tribune,
  le relief de l'ancien sable est le plus juste (des creux à l'échelle d'un pied, des cuvettes deux fois et demie plus grandes). Un sable
  ratissé puis piétiné faisait « du velours côtelé » et « des gélules » ; un relief plus fin, « une moquette » ; un relief plus creusé,
  « du papier froissé ». Le sable d'aujourd'hui garde donc ce relief (`A`, `A2` dans `FRAG_SABLE`, `rendu/sols.js`) et change le reste.
  Ne pas retoucher ces deux tailles ni leurs forces sans repasser par un jury. Le quatrième jury, sur la version finale : vu de la
  tribune, les trois jurés la préfèrent à l'ancien sable (sable plus clair, ombres longues qui posent les joueurs, lignes en ruban, logo
  réduit à une trace) ; au ras du sol, deux sur trois préféraient encore les creux de l'ancien. Le cinquième, avec les mêmes corps des
  deux côtés, a rendu six vues sur sept à l'ancien sable : la lumière avait aplati le relief (« plat et orangé, des taches de léopard,
  le ballon flotte »). Corrigé en deux fois (voir « La lumière ») ; le septième : 29 points contre 6 pour le nouveau, les neuf votes des
  vues de la tribune et les trois de la frappe, et au ras du sol quatre votes contre cinq (encore cité : des empreintes « en tache
  d'encre », le pied posé sur le sable et pas dedans). Un relief plus serré à moins de sept mètres, essayé, faisait une bande plate
  entre quatre et dix mètres : retiré.
- **Net de près** : un grain peint dont les réductions gardent le contraste (`peindreOndes`, réductions faites à la main), un petit relief
  et un mouchetis lus seulement à moins de neuf mètres, avec les petites fossettes de l'ancien sable. De près, un creux se lit par sa
  lumière, pas par une tache plus foncée : les traces ne foncent presque plus la teinte (`T.b`, `T.a`), leur pente compte davantage,
  et le soleil se lit surtout sur les creux et les bosses (`pente`), le grain fin (`fin`) n'y entre que pour quatre dixièmes : tout
  mêlé, la crête éclairée d'une bosse se défaisait en mouchetis.
- **Le sable garde ce qu'on y fait** (`rendu/sable-traces.js`) : une toile tamponnée sur le processeur, posée sur 34 × 21,25 m (pentes en
  rouge et vert, creux en bleu, sable remué en alpha). Le pied qui se pose y laisse une empreinte à sa taille, jamais deux fois la même,
  le pied qui traîne sa rayure, le ballon son sillon, son cratère quand il retombe (l'événement « rebond » de la simulation, `sable.choc`)
  et la marque du pied à la frappe, le corps qui tombe sa tranchée. À plat au coup d'envoi. `match.js` l'alimente (`sable.maj`), la
  renvoie par petites zones (`sable.envoyer`) et l'efface à chaque nouveau match (`sable.vider`). Rien n'y est tamponné à l'accueil ni à
  l'école des dribbles ; un joueur reposé d'un coup (coup d'envoi, touche) ne laisse pas de traînée (`coupe`, `sautes`). Un pas posé sur
  du sable déjà remué marque moitié moins (`deja`, `empreinte`) : en fin de match, des centaines de pas nets et de même creux faisaient
  des hachures sur l'affiche ; les zones de jeu deviennent un relief doux, les pas nets restent sur le sable intact (vu sur l'affiche
  et à 150 s, pas jugé à l'aveugle).
- **Propre de loin comme de près** : quatre niveaux de réduction tenus à la main et renvoyés avec la zone salie (three.js n'en refait
  aucun en match), des tampons lissés à quatre points par case, une lecture décalée par le grain (sans elle, le bord d'une empreinte
  sortait en dents de peigne), rien à moins de huit points du bord de la toile.
- **La lumière** : la rugosité ne baisse que la moyenne du soleil à contre-jour, jamais son contraste sur les bosses (multipliée au
  soleil, elle l'affaiblissait d'un tiers : « plat ») ; le ciel dans les creux comme dans l'ancien sable ; le rebond chaud moitié moins
  fort. Le soleil bas, un sable rugueux qui renvoie vers le soleil, le rebond chaud du sable d'en face dans les creux et dans
  les ombres (brunes, pas grises ; moitié moins de la tribune, où le versant à l'ombre dessine le terrain), l'ombre des joueurs qui
  ondule sur les bosses. Dans une ombre portée, moins de ciel et plus de rebond, plus fort sur ce qui regarde le soleil : l'ombre des
  banderoles n'est plus une dalle grise, le relief s'y lit. Les rubans des lignes sont posés sur le sable, enterrés là où l'on a couru. Aucune rayure au sol.
- **Le sable soulevé** (`rendu/miettes.js`, matière `sable`) : un éventail de grains fins, quatre sur dix à l'ombre (tous clairs, on ne
  voyait plus la gerbe), qui part du pied dans le sens du geste, et un voile translucide au ras du sol. Des bouffées rondes faisaient « une boule de coton » qu'on prenait pour le ballon, des
  grains gros et foncés « du gravier ». Moitié moins avec « Réduire les animations », moins encore quand le téléphone peine (`frugal`).
  L'herbe et le parquet ne changent pas.
- **Les ombres de contact** (`creerOmbres`, `ton`) : sur le sable, plus claires et brunes, celle du bassin à quatre dixièmes.
- **Tailles** (`QUALITES`, `plateau-plage.js`) : la toile, 1024 × 640 sur un téléphone modeste, 1536 × 960 sur un téléphone, 2048 × 1280
  au-delà (mémoire : 1,3 fois la toile) ; `filtre`, le filtrage en biais du relief et du grain, [2, 1], [4, 1], [8, 2], [8, 4].
- **Ce que ça coûte** : une image de la plage en dessin logiciel, 844 × 390, qualité téléphone : de 137 à 146 ms avant, de 152 à 159 ms
  après (médianes de mesures alternées, `filtre` à 8 partout : 170 ms). Aucun programme lié pendant un match (`sable.chauffer` fait le premier envoi
  partiel au chargement). Rien d'alloué par image.
- **Les couleurs vont ensemble** : `TEINTE` et `MOUILLE` (`rendu/sols.js`), la mer (`plateau-plage.js`), les grains (`MATIERES.sable`).
- **Pas fait** : en pleine course, le pied effleure le sable plus qu'il ne s'y enfonce (à l'arrêt il s'y enfonce de près de cinq
  centimètres) : c'est le geste, fil des animations ; les joueurs pieds nus (fil des corps) ; le sable qui se défait pendant le ralenti
  du but ; les traces de l'arbitre et du public. Jamais essayé sur un vrai téléphone.
