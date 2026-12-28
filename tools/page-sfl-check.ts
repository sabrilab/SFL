// La page publique getbola.app/sfl (components/sfl/page-sfl, 12/11/2026) : ce
// que le lien de la bio Instagram ouvre doit rester ouvert, juste, et ne
// montrer que des joueurs qui ont dit oui (depuis le 13/11, la page montre de
// vrais joueurs : l'instantané, lib/sfl/page-sfl-instantane.ts, écrit par
// tools/page-sfl-instantane.ts). Ce que ce banc tient (durci le 12/11 après
// un contrôle par mutants : il en laissait passer 23 sur 35) :
//   1 · la porte : estPublique (lib/sfl/routes-publiques.ts) ouvre /sfl et les
//       adresses prévues, rien d'autre (chaque dossier de src/app est essayé) ;
//       /sfl est comparée en entier partout (la porte, la barre d'onglets,
//       l'accueil, ce qui s'ouvre seul, le guide d'installation, l'intro
//       courte) ; une page ouverte passe avant l'attente du client (son HTML
//       est servi entier) ; /SFL en capitales renvoie à /sfl ; l'intro pose
//       toujours son signal de fin, que la Map et l'accueil attendent ;
//   2 · aucune autre adresse de l'app ne commence par /sfl ;
//   3 · la route est un composant serveur qui exporte METADONNEES_SFL telles
//       quelles ; ces métadonnées sont comparées en entier (titre absolu,
//       description, adresse canonique, Open Graph, Twitter) ;
//   4 · chaque bouton mène où il le dit (BOUTONS_SFL : le texte et l'adresse
//       vont ensemble, un seul composant les pose) ; la page ne mène qu'à
//       /inscription, /connexion, /confidentialite et / ; aucun lien vers
//       l'extérieur ; la visite n'est notée qu'à l'étape « site », et jamais
//       pour un joueur connecté ;
//   5 · la page n'importe que ce qui est sur une liste (l'instantané compris) :
//       ni Supabase, ni la saison, ni un hook de joueurs, ni un composant de
//       carte ; ses cartes sont des images de l'instantané, rien d'autre ;
//   6 · aucun nom de l'effectif embarqué n'apparaît, en mot entier, dans ses
//       textes ni dans ses sources ; dans l'instantané, tout nom (des blocs,
//       des textes de remplacement, des fichiers) est dans ACCORDS, et ACCORDS
//       ne tient que les joueurs montrés : un joueur absent d'ACCORDS fait
//       échouer le banc (preuve par mutants) ; les règles de l'outil
//       (empechement, podiumSansTrou) sont essayées sur des cas ;
//   7 · ses textes : ni point d'exclamation, ni émoji, ni mot rejeté ; aucun
//       nombre hors de ceux de la page ; aucun nom propre hors d'une liste
//       (donc aucun lieu que Lille, aucun prénom) ; aucun texte écrit dans le
//       composant, ni entre deux balises, ni en chaîne ; les nombres des
//       joueurs (notes, points, places, score, journée) ne viennent que de
//       l'instantané, et sont plausibles ;
//   8 · ses faits suivent le code : le barème (entryPP), la révélation
//       (REGLES_REVELATION), le vendredi 19 h (equipesVisibles), la réponse
//       jusqu'à vendredi (reponsesOuvertes), le lundi de la convocation
//       (vercel.json), le 75 (carte neutre), ce qui fait monter chaque stat,
//       la série de trois dimanches et « ne descend jamais » (evoluer), les
//       titres votés (CATEGORIES_VOTE), les classements de fin de saison
//       (CLASSEMENTS), les divisions (DIVISIONS). Les phrases de règle que le
//       code ne sait pas dire sont figées ici (FIGEES) : en changer une, c'est
//       la relire contre la règle, puis la recopier ;
//   9 · le sigle : public/bola/sfl.svg est celui du générateur, les exports le
//       reprennent sans y toucher ; l'aperçu du lien fait 1200 × 630, moins de
//       300 ko, à l'empreinte de l'image écrite par l'outil, avec son texte de
//       remplacement ;
//  10 · le guide d'installation rouvre, hors de l'app hôte, la page affichée
//       avec la source d'arrivée du visiteur (adresseSortie) ;
//  11 · l'instantané : chaque image existe dans public/sfl/cartes, a
//       l'empreinte, les dimensions et le poids écrits par l'outil ; aucun
//       fichier orphelin ; aucun « @ », identifiant de compte ou adresse ; la
//       date de lecture est écrite et pas dans le futur ; les blocs suivent
//       les règles (pas de trou dans un podium, dix joueurs dans la compo,
//       un titre par édition au plus, une carte qui monte).
//       Depuis le contrôle du 13/11 : les quatre coins de chaque image à
//       alpha 0 (aucun reste d'ombre autour d'une carte) et une même boîte
//       par format ; --verifier (fautesInstantane) essayé sur des cas
//       (homonyme, nom affiché égal au nom de saison d'un autre, lecture trop
//       vieille ou datée dans le futur, accord retiré, joueur hors accords.md).
//  12 · la couverture du haut (14/11) : la variante de la page est a « La
//       cage » ; la production ne lit jamais l'adresse (?couverture= n'existe
//       qu'en dev et sur un aperçu, et seul lireAdresse la lit) ; la boîte est
//       décorative (aria-hidden), traversée par les gestes, sous le contenu ;
//       l'image a sa bande d'ordinateur, sizes 100vw, alt vide, ses
//       dimensions, et se charge tout de suite ; les quatre voiles et celui
//       du mur sont posés et remplis ; le haut est isolé et sa hauteur ne
//       vient que de la fenêtre. Ces règles sont ancrées sur l'élément
//       qu'elles visent, commentaires retirés, et prouvées par 12 mutants
//       (contrôle du 14/11 : des regex libres en laissaient passer huit).
//       Chaque image existe dans public/sfl/couverture, à l'empreinte, aux
//       dimensions et au poids écrits par tools/page-sfl-couverture.ts
//       (250 ko au plus pour le téléphone) ; une photo vient du moodboard des
//       Actus (lib/sfl/couvertures.ts) ; le mur est RECOMPOSÉ ici à partir
//       des cartes d'ACCORDS (imagesMur, déterministe) et comparé au pixel
//       près (empreinte) aux fichiers servis, et sa liste de joueurs est
//       exactement celle du mur (nomsDuMur) ; aucun fichier orphelin.
//       Les variantes d, d2, d3 (14/11, à comparer) sont des FIGURANTS
//       GÉNÉRÉS (Higgsfield, projet Bola) : chacune nomme son PNG et son
//       empreinte, exactement ceux que l'outil accepte (FIGURANTS), sans
//       source ni joueur ; leurs fichiers existent, sous le même plafond de
//       poids ; d a son voile derrière le contenu sur ordinateur ; la page
//       reste sur a.
// Ce qu'il ne tient pas : le rendu (les captures), ce qu'une chaîne
// construite à l'exécution pourrait écrire dans la page, et SURTOUT L'ACCORD
// LUI-MÊME. Ce banc ne contrôle que l'instantané avec lui-même : un joueur
// sans accord mis à la fois dans ACCORDS, dans un bloc et dans un nom
// d'image le passe (contrôle du 13/11, M7). Sa « preuve par mutants » ne
// couvre pas l'accord. Seul « tools/page-sfl-instantane.ts --verifier »,
// sur une lecture fraîche de la base (la requête joueurs.txt de --requetes,
// jouée telle quelle), le prouve : obligatoire juste avant le push qui
// publie, puis le jour de la fusion.
//   npx tsx tools/page-sfl-check.ts
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { adresseSortie, lienSortie } from "../src/lib/pwa/environnement";
import { carteNeutre } from "../src/lib/sfl/carte-neutre";
import { equipesVisibles, reponsesOuvertes, reponsesOuvertesPour } from "../src/lib/sfl/convocation-temps";
import { convocationAAnnoncer } from "../src/lib/sfl/annonces-ligue";
import { DIVISIONS, nomDivision } from "../src/lib/sfl/divisions";
import { STAT_KEYS, type Stats } from "../src/lib/sfl/engine";
import { CLASSEMENTS } from "../src/lib/sfl/fin-de-saison";
import {
  BOUTONS_SFL,
  CARTE_SFL,
  CLASSEMENT_SFL,
  DIMANCHE_SFL,
  FIN_SFL,
  LIENS_SFL,
  META_SFL,
  METADONNEES_SFL,
  SEMAINE_SFL,
  TITRES_SFL,
  pointsLisibles,
  textesPageSfl,
  type TuileBareme,
} from "../src/lib/sfl/page-sfl";
import { REGLES_REVELATION } from "../src/lib/sfl/revelation";
import { ACCORDS, CARTE_MONTEE, COMPO, LU_LE, PODIUMS, TITRES, type ImageCarte } from "../src/lib/sfl/page-sfl-instantane";
import { CHEMIN_SFL, PUBLIC_ROUTES, estPageSfl, estPageSflMalEcrite, estPublique } from "../src/lib/sfl/routes-publiques";
import { entryPP } from "../src/lib/sfl/saisie/engine";
import { SERIE, evoluer } from "../src/lib/sfl/saisie/evolution";
import { seedSaison } from "../src/lib/sfl/saisie/store";
import type { MatchEntry, Saison } from "../src/lib/sfl/saisie/types";
import { CATEGORIES_VOTE } from "../src/lib/sfl/votes";
import { sigleSfl } from "./sigle-sfl";
import { APERCU_LIEN, composer, empreinte, sigleSerre } from "./sigle-sfl-exports";
import { COUVERTURES } from "../src/lib/sfl/couvertures";
import { VARIANTES_COUVERTURE, type ImageCouverture } from "../src/lib/sfl/page-sfl-couverture";
import { FIGURANTS, POIDS_ORDINATEUR, POIDS_TELEPHONE, cartesPermises, imagesMur, nomsDuMur } from "./page-sfl-couverture";
import { empechement, fautesInstantane, nomsDeSaison, podiumSansTrou, slug, type Lecture, type LigneJoueur } from "./page-sfl-instantane";

const RACINE = join(__dirname, "..");
const lire = (f: string) => readFileSync(join(RACINE, f), "utf8");
const fautes: string[] = [];
const verifier = (ok: boolean, message: string) => {
  if (!ok) fautes.push(message);
};
const pareil = (a: unknown, b: unknown) => {
  try {
    assert.deepStrictEqual(a, b);
    return true;
  } catch {
    return false;
  }
};

const ROUTE = "src/app/sfl/page.tsx";
const PAGE = "src/components/sfl/page-sfl/page-sfl.tsx";
const TEXTES = "src/lib/sfl/page-sfl.ts";
const ROUTES = "src/lib/sfl/routes-publiques.ts";
const ALT = "src/app/sfl/opengraph-image.alt.txt";
const INSTANTANE = "src/lib/sfl/page-sfl-instantane.ts";
const CARTES = "public/sfl/cartes";
const COUVERTURE = "src/components/sfl/page-sfl/couverture.tsx";
const IMAGES_COUVERTURE = "src/lib/sfl/page-sfl-couverture.ts";
const SOURCES = [ROUTE, PAGE, TEXTES, ROUTES, ALT, COUVERTURE];

// 1 · La porte.
// Ce qui est ouvert sans compte, et rien d'autre : chaque dossier de src/app est essayé.
const OUVERTES = new Set(["bienvenue", "inscription", "confidentialite", "sfl", "club"]);
const dossiers = readdirSync(join(RACINE, "src/app")).filter((n) => statSync(join(RACINE, "src/app", n)).isDirectory());
assert.ok(dossiers.length > 20 && dossiers.includes("sfl") && dossiers.includes("saisons"), "1 · src/app n'a plus la forme attendue : le contrôle de la porte ne prouve plus rien");
for (const d of dossiers)
  verifier(estPublique(`/${d}`) === OUVERTES.has(d), `1 · /${d} ${OUVERTES.has(d) ? "n'est plus ouverte à tous" : "est ouverte à tous"} (estPublique)`);
for (const ouverte of ["/sfl", "/equipe/abc", "/p/ABC123", "/v/12", "/inscription", "/bienvenue", "/confidentialite"])
  verifier(estPublique(ouverte), `1 · ${ouverte} n'est plus ouverte à tous`);
for (const fermee of ["/", "/map", "/s", "/sf", "/sflx", "/sfl-test", "/sfl/abc", "/SFL", "/saisons", "/stats", "/equipe", "/p", "/v", "/admin", "/profil", "", null, undefined])
  verifier(!estPublique(fermee), `1 · « ${fermee} » est ouverte à tous`);
assert.deepEqual([...PUBLIC_ROUTES], ["/bienvenue", "/inscription", "/equipe/", "/p/", "/v/", "/photo/", "/confidentialite"], "1 · les débuts d'adresse ouverts à tous ont changé");
// /sfl, l'adresse entière, à la lettre ; en capitales, on y renvoie.
assert.equal(CHEMIN_SFL, "/sfl");
for (const [chemin, page, malEcrite] of [
  ["/sfl", true, false],
  ["/SFL", false, true],
  ["/Sfl", false, true],
  ["/SFL/", false, true],
  ["/sfl/", false, true],
  ["/sflx", false, false],
  ["/sfl/abc", false, false],
  ["/SFL/abc", false, false],
  ["/sfl-test", false, false],
  ["/", false, false],
  [null, false, false],
] as const) {
  verifier(estPageSfl(chemin) === page, `1 · estPageSfl(${chemin}) ne vaut plus ${page}`);
  verifier(estPageSflMalEcrite(chemin) === malEcrite, `1 · estPageSflMalEcrite(${chemin}) ne vaut plus ${malEcrite}`);
}
const porte = lire("src/components/sfl/auth/auth-gate.tsx");
verifier(!/const PUBLIC_ROUTES\b/.test(porte), "1 · la porte a de nouveau sa propre liste d'adresses ouvertes");
const laisse = porte.indexOf("if (estPublique(pathname)) return <>{children}</>;");
verifier(laisse > 0 && laisse < porte.indexOf("if (!isClient) return null;"), "1 · la porte attend le client avant de laisser passer une page ouverte : son HTML servi serait vide");
verifier(/if \(ok \|\| cancelled \|\| estPublique\(window\.location\.pathname\)\) return;/.test(porte), "1 · la reprise de session ne lit plus estPublique");
verifier(
  /const malEcrite = estPageSflMalEcrite\(pathname\);/.test(porte) &&
    /if \(malEcrite\) window\.location\.replace\(CHEMIN_SFL \+ window\.location\.search\);/.test(porte) &&
    porte.indexOf("if (malEcrite) return null;") > 0 &&
    porte.indexOf("if (malEcrite) return null;") < laisse,
  "1 · /SFL, en capitales, ne renvoie plus à /sfl"
);
// /sfl comparée en entier dans chaque composant, plus jamais par un début d'adresse.
for (const [fichier, attendu, quoi] of [
  ["src/components/layout/bottom-nav.tsx", "if (estPageSfl(pathname) || SANS_BARRE.some((r) => pathname.startsWith(r))) return null;", "la barre d'onglets se montre sur /sfl"],
  ["src/components/sfl/accueil/accueil.tsx", "const libre = estPageSfl(pathname) || SANS_ACCUEIL.some((r) => pathname?.startsWith(r)) || estPageClub(pathname);", "l'accueil de l'app s'ouvre sur /sfl"],
  ["src/components/sfl/accueil/accueil.tsx", "if (estPageSfl(pathname)) return null;\n  if (etat !== \"fini\") return null;", "ce qui s'ouvre de soi-même joue sous /sfl (ApresAccueil)"],
  [
    "src/components/pwa/guide-installation.tsx",
    "if (!isClient || ferme || estPageSfl(pathname) || estPageSflMalEcrite(pathname) || SANS_GUIDE.some((r) => pathname?.startsWith(r))) return null;",
    "le guide d'installation couvre /sfl",
  ],
  ["src/components/sfl/app-splash.tsx", "const courte = estPageSfl(window.location.pathname) || estPageClub(window.location.pathname);", "l'intro courte ne reconnaît plus /sfl"],
] as const)
  verifier(lire(fichier).includes(attendu), `1 · ${quoi} (${fichier})`);
for (const fichier of ["src/components/layout/bottom-nav.tsx", "src/components/sfl/accueil/accueil.tsx", "src/components/pwa/guide-installation.tsx", "src/components/sfl/app-splash.tsx", "src/components/sfl/auth/auth-gate.tsx", ROUTES])
  verifier(!/"\/sfl[^"]*"/.test(lire(fichier).replace('export const CHEMIN_SFL = "/sfl";', "")), `1 · ${fichier} compare de nouveau /sfl par un début d'adresse`);
const intro = lire("src/components/sfl/app-splash.tsx");
verifier(/document\.documentElement\.dataset\.splash = "fini"/.test(intro), "1 · l'intro ne pose plus data-splash=\"fini\"");
verifier(/window\.dispatchEvent\(new Event\(SPLASH_FINI\)\)/.test(intro), "1 · l'intro n'émet plus SPLASH_FINI");
// L'intro courte ne passe pas par le préchauffage de la 3D : son retour est avant l'import du moteur.
const courte = intro.indexOf("if (courte) {");
verifier(courte > 0 && courte < intro.indexOf('await import("@/components/sfl/card-3d-canvas")'), "1 · l'intro courte charge le moteur des cartes 3D");

// 2 · Aucune autre adresse ne commence par /sfl.
const voisines = dossiers.filter((n) => n.toLowerCase().startsWith("sfl"));
assert.deepEqual(voisines, ["sfl"], `2 · des adresses commencent par /sfl : ${voisines.join(", ")}`);

// 3 · La route : un composant serveur, qui exporte les métadonnées telles quelles.
const route = lire(ROUTE);
verifier(!/^\s*["']use client["']/m.test(route), "3 · la route /sfl est devenue un composant client (plus de métadonnées)");
verifier(/^export const metadata: Metadata = METADONNEES_SFL;$/m.test(route), "3 · la route /sfl n'exporte plus METADONNEES_SFL telles quelles");
verifier(!/generateMetadata/.test(route) && (route.match(/\bmetadata\b/g) ?? []).length === 1, "3 · la route /sfl écrit d'autres métadonnées");
verifier(/export default function \w+\(\) \{\s*return <PageSfl \/>;\s*\}/.test(route), "3 · la route /sfl ne rend plus la page");
const TITRE = "SFL · Sunday Five League, Lille";
const DESCRIPTION = "Foot à cinq, chaque dimanche à Lille. Noirs contre Blancs, trois divisions, le classement Pépite d’Or. Ta carte bouge avec toi.";
verifier(
  pareil(METADONNEES_SFL, {
    title: { absolute: TITRE },
    description: DESCRIPTION,
    alternates: { canonical: "/sfl" },
    openGraph: { title: TITRE, description: DESCRIPTION, url: "/sfl", siteName: "Bola", locale: "fr_FR", type: "website" },
    twitter: { card: "summary_large_image", title: TITRE, description: DESCRIPTION },
  }),
  "3 · les métadonnées de /sfl ont changé (titre, description, adresse, Open Graph ou Twitter)"
);
verifier(META_SFL.titre === TITRE && META_SFL.description === DESCRIPTION, "3 · META_SFL ne dit plus ce que disent les métadonnées");
// Un moteur, un aperçu de lien lisent la description : c'est elle qui dit « foot ».
verifier(/^Foot à cinq\b/.test(META_SFL.description) && META_SFL.description.length <= 160, "3 · la description du lien ne commence plus par « Foot à cinq », ou dépasse 160 signes");

// 4 · Les boutons et les liens.
assert.deepEqual(LIENS_SFL, { inscription: "/inscription", connexion: "/connexion", confidentialite: "/confidentialite", app: "/" }, "4 · les liens de la page ont changé");
assert.deepEqual(
  BOUTONS_SFL,
  {
    creer: { texte: "Créer mon compte", vers: "/inscription" },
    connecter: { texte: "Se connecter", vers: "/connexion" },
    ouvrir: { texte: "Ouvrir Bola", vers: "/" },
  },
  "4 · un bouton de la page ne mène plus où il le dit"
);
const page = lire(PAGE);
/** Le composant sans ses commentaires : ce qui s'exécute. */
const sansCommentaires = page.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");
const compte = (motif: RegExp) => (sansCommentaires.match(motif) ?? []).length;
// Un seul composant pose un bouton : son adresse et son texte viennent du même objet.
verifier(
  /function Bouton\(\{ bouton, className \}: \{ bouton: BoutonSfl; className\?: string \}\) \{\s*return \(\s*<Link href=\{bouton\.vers\} className=\{className\}>\s*\{bouton\.texte\}\s*<\/Link>\s*\);\s*\}/.test(page),
  "4 · le composant Bouton ne pose plus le texte et l'adresse d'un même bouton"
);
verifier(compte(/\.vers\b/g) === 1 && compte(/\.texte\b/g) === 1, "4 · le texte ou l'adresse d'un bouton est lu hors du composant Bouton");
verifier(
  compte(/BOUTONS_SFL\.creer\b/g) === 2 && compte(/BOUTONS_SFL\.connecter\b/g) === 1 && compte(/BOUTONS_SFL\.ouvrir\b/g) === 2 && compte(/BOUTONS_SFL\b/g) === 6,
  "4 · les boutons de la page ont changé : « Créer mon compte » (en haut et en bas, et dans la barre), « Se connecter », « Ouvrir Bola »"
);
verifier(/bouton=\{connecte \? BOUTONS_SFL\.ouvrir : BOUTONS_SFL\.creer\}/.test(page), "4 · la barre du haut ne porte plus « Créer mon compte » (ou « Ouvrir Bola »)");
verifier(
  /\{connecte \? \(\s*<Bouton bouton=\{BOUTONS_SFL\.ouvrir\}[^>]*\/>\s*\) : \(\s*<>\s*<Bouton bouton=\{BOUTONS_SFL\.creer\}[^>]*\/>\s*<Bouton bouton=\{BOUTONS_SFL\.connecter\}[^>]*\/>\s*<\/>\s*\)\}/.test(page),
  "4 · les boutons du haut et du bas ne sont plus « Créer mon compte » puis « Se connecter »"
);
const liens = [...page.matchAll(/href=(\{[^}]*\}|"[^"]*")/g)].map((m) => m[1]).sort();
assert.deepEqual(liens, ["{LIENS_SFL.app}", "{LIENS_SFL.confidentialite}", "{bouton.vers}"], `4 · les liens de la page ont changé : ${liens.join(" ")}`);
for (const f of [...SOURCES, INSTANTANE]) {
  verifier(!/https?:\/\//.test(lire(f)), `4 · ${f} écrit une adresse entière`);
  verifier(!/target=|window\.open|<a\s/.test(lire(f)), `4 · ${f} ouvre un lien hors de l'app`);
}
// L'entonnoir : la seule étape notée est « site », et pas pour un joueur connecté.
verifier(compte(/noterSite\(/g) === 1 && /if \(!getSession\(\)\) noterSite\("site"\);/.test(page), "4 · la page ne note plus sa visite à l'étape « site », pour un visiteur sans compte seulement");

// 5 · Les imports, par liste : ni Supabase, ni la saison, ni les joueurs.
const imports = (source: string) => [...source.matchAll(/^import\s[^;]*?from\s+"([^"]+)";/gm)].map((m) => m[1]).sort();
assert.deepEqual(
  imports(page),
  [
    "./couverture",
    "@/components/sfl/finitions-carte",
    "@/components/sfl/marques-carte",
    "@/hooks/use-session",
    "@/lib/sfl/auth/session",
    "@/lib/sfl/maillots",
    "@/lib/sfl/page-sfl",
    "@/lib/sfl/page-sfl-instantane",
    "@/lib/sfl/site-visites",
    "@/lib/utils",
    "lucide-react",
    "next/link",
    "react",
  ],
  "5 · la page importe autre chose que sa liste (une lecture de la saison, des joueurs, de la base ?)"
);
verifier(compte(/\bimport\b/g) === imports(page).length && !/\brequire\(|\bfetch\(|import\(/.test(page), "5 · la page charge quelque chose hors de ses imports");
assert.deepEqual(imports(lire(TEXTES)), ["./routes-publiques", "next"], "5 · les textes de la page importent autre chose que le type des métadonnées et l'adresse de la page");
assert.deepEqual(imports(lire(ROUTES)), [], "5 · les adresses ouvertes importent quelque chose");
assert.deepEqual(imports(lire(INSTANTANE)), [], "5 · l'instantané importe quelque chose : il ne tient que des données");
assert.deepEqual(imports(route), ["@/components/sfl/page-sfl/page-sfl", "@/lib/sfl/page-sfl", "next"], "5 · la route importe autre chose que la page et ses métadonnées");
for (const f of [ROUTE, PAGE, TEXTES, INSTANTANE])
  for (const interdit of ["useSeason", "useMyPlayer", "usePlayers", "supabase", "PlayerCard", "MiniCarte", "CarteDe", "photoParNom", "seedSaison", "BolaCard", "CartePhoto", "DosCarte", "carteNeutre", "Card3D"])
    verifier(!new RegExp(`\\b${interdit}\\b`).test(lire(f)), `5 · ${f} lit ${interdit}`);
// Les cartes : des images de l'instantané, posées par un seul composant ; aucune autre photo ni image.
verifier(!/\bphoto=|<Image\b|\.webp|\.jpe?g|\.png/.test(page), "5 · la page porte une photo ou une image hors de l'instantané");
verifier(compte(/<img\b/g) === 1 && /<img\s+src=\{image\.src\}\s+alt=\{image\.lue\}/.test(page), "5 · une image de la page ne vient pas de l'instantané (Carte)");

// 6 · Aucun nom de l'effectif, en mot entier (les lettres accentuées comptent).
const motEntier = (mot: string) => new RegExp(`(?<![\\p{L}\\p{N}])${mot.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "iu");
const effectif = [...new Set(seedSaison().roster.flatMap((r) => [r.name, ...r.name.split(/\s+/)]))].filter((n) => n.length > 1);
assert.ok(effectif.length > 50, "6 · l'effectif embarqué est vide : le contrôle ne prouve plus rien");
const textes = textesPageSfl();
for (const nom of effectif) {
  for (const t of textes) verifier(!motEntier(nom).test(t), `6 · un nom de l'effectif dans un texte : « ${nom} » dans « ${t} »`);
  for (const f of SOURCES) verifier(!motEntier(nom).test(lire(f)), `6 · un nom de l'effectif dans ${f} : « ${nom} »`);
}
// La preuve que le contrôle voit : un nom glissé dans une phrase est trouvé.
assert.ok(motEntier(effectif[0]).test(`Avec ${effectif[0]}.`), "6 · le contrôle des noms ne trouve plus rien");

// L'instantané : chaque joueur montré est dans ACCORDS, et ACCORDS ne tient que les joueurs montrés.
interface Instantane {
  accords: readonly string[];
  compo: { camps: readonly { joueurs: readonly { nom: string; image: ImageCarte }[] }[] };
  carte: { nom: string; depart: ImageCarte; officielle: ImageCarte };
  podiums: readonly { places: readonly { nom: string; image: ImageCarte }[] }[];
  titres: { cartes: readonly { nom: string; petite: ImageCarte; complete: ImageCarte }[] };
}
const INST: Instantane = { accords: ACCORDS, compo: COMPO, carte: CARTE_MONTEE, podiums: PODIUMS, titres: TITRES };
/** Chaque carte de l'instantané : le nom du joueur et son image. */
const cartesDe = (i: Instantane) => [
  ...i.compo.camps.flatMap((c) => c.joueurs.map((j) => ({ nom: j.nom, image: j.image }))),
  { nom: i.carte.nom, image: i.carte.depart },
  { nom: i.carte.nom, image: i.carte.officielle },
  ...i.podiums.flatMap((p) => p.places.map((x) => ({ nom: x.nom, image: x.image }))),
  ...i.titres.cartes.flatMap((t) => [
    { nom: t.nom, image: t.petite },
    { nom: t.nom, image: t.complete },
  ]),
];
/** Ce qui cloche dans les noms d'un instantané (vide : rien). */
function fautesDeNoms(i: Instantane): string[] {
  const f: string[] = [];
  const accords = new Set(i.accords);
  const montres = new Set(cartesDe(i).map((c) => c.nom));
  for (const c of cartesDe(i)) {
    if (!accords.has(c.nom)) f.push(`6 · « ${c.nom} » est montré sans être dans ACCORDS`);
    if (!c.image.lue.startsWith(c.nom)) f.push(`6 · le texte de remplacement « ${c.image.lue} » ne nomme pas « ${c.nom} »`);
    if (!c.image.src.startsWith(`/sfl/cartes/${slug(c.nom)}-`)) f.push(`6 · l'image ${c.image.src} ne porte pas le nom de « ${c.nom} »`);
  }
  for (const a of accords) if (!montres.has(a)) f.push(`6 · « ${a} » est dans ACCORDS sans être montré`);
  if (accords.size !== i.accords.length) f.push("6 · un nom est deux fois dans ACCORDS");
  return f;
}
fautes.push(...fautesDeNoms(INST));
// La preuve par mutants : un joueur ajouté à un bloc, un nom de remplacement changé, une image d'un autre, un nom de trop.
const intrus = "Intrus";
const mutants: [string, Instantane][] = [
  ["un joueur de plus dans un podium", { ...INST, podiums: [{ places: [...INST.podiums[0].places, { nom: intrus, image: { ...INST.podiums[0].places[0].image, lue: intrus, src: `/sfl/cartes/${slug(intrus)}-d1.webp` } }] }, ...INST.podiums.slice(1)] }],
  ["un autre nom sur la carte qui monte", { ...INST, carte: { ...INST.carte, nom: intrus } }],
  ["le texte de remplacement d'un autre", { ...INST, titres: { cartes: INST.titres.cartes.map((t, k) => (k === 0 ? { ...t, complete: { ...t.complete, lue: `${intrus}, carte MVP` } } : t)) } }],
  ["l'image d'un autre", { ...INST, compo: { camps: INST.compo.camps.map((c, k) => (k === 0 ? { joueurs: c.joueurs.map((j, n) => (n === 0 ? { ...j, image: { ...j.image, src: `/sfl/cartes/${slug(intrus)}-compo.webp` } } : j)) } : c)) } }],
  ["un nom de trop dans ACCORDS", { ...INST, accords: [...INST.accords, intrus] }],
];
for (const [quoi, m] of mutants) assert.ok(fautesDeNoms(m).length > 0, `6 · le contrôle de l'instantané laisse passer : ${quoi}`);
// Hors des noms d'ACCORDS (et de leurs fichiers), aucun nom de l'effectif dans l'instantané.
let resteInstantane = lire(INSTANTANE);
for (const a of ACCORDS) resteInstantane = resteInstantane.split(a).join(" ").split(slug(a)).join(" ");
for (const nom of effectif) verifier(!motEntier(nom).test(resteInstantane), `6 · un nom de l'effectif hors d'ACCORDS dans ${INSTANTANE} : « ${nom} »`);
// Les règles de l'outil, sur des cas : qui passe, et le podium sans trou.
const oui: LigneJoueur = { nom: "a", affiche: "A", valide: true, joue: true, arbitre: false, horsApp: true, version: "2026-10-24", majeur: true };
verifier(empechement(oui, true) === null, "6 · un joueur avec l'accord, majeur, photo : refusé");
for (const [quoi, j, photo] of [
  ["sans accord", { ...oui, horsApp: false }, true],
  ["sans ligne d'accord", { ...oui, horsApp: null }, true],
  ["accord périmé", { ...oui, version: "2026-10-01" }, true],
  ["mineur", { ...oui, majeur: false }, true],
  ["sans date de naissance", { ...oui, majeur: null }, true],
  ["compte en attente", { ...oui, valide: false }, true],
  ["arbitre", { ...oui, arbitre: true }, true],
  ["membre qui ne joue pas", { ...oui, joue: false }, true],
  ["masqué", { ...oui, nom: "Sabri" }, true],
  ["place X1", { ...oui, nom: "X1" }, true],
  ["sans photo du studio", oui, false],
] as const)
  verifier(empechement(j as LigneJoueur, photo) !== null, `6 · empechement laisse passer un joueur ${quoi}`);
verifier(empechement(undefined, true) !== null, "6 · empechement laisse passer un compte parti");
const P = (nom: string, place: number) => ({ nom, place, points: 10 - place });
const avec = (...noms: string[]) => (n: string) => noms.includes(n);
verifier(pareil(podiumSansTrou([P("a", 1), P("b", 2), P("c", 3), P("d", 3)], avec("a", "b", "c")).map((x) => x.nom), ["a", "b"]), "6 · un 3e ex æquo sans accord ne coupe plus le podium");
verifier(pareil(podiumSansTrou([P("a", 1), P("b", 2), P("c", 3)], avec("a", "c")).map((x) => x.nom), ["a"]), "6 · le podium saute un 2e sans accord");
verifier(pareil(podiumSansTrou([P("a", 1), P("b", 1), P("c", 3), P("d", 4)], avec("a", "b", "c", "d")).map((x) => x.nom), ["a", "b", "c"]), "6 · le podium va au-delà de la 3e place");
// --verifier (fautesInstantane), sur des cas : l'homonyme (contrôle du 13/11, M2b), la lecture trop vieille (M3).
{
  const maintenant = Date.parse("2026-11-13T12:00:00Z");
  const lect = (joueurs: LigneJoueur[], lu = "2026-11-13T10:00:00Z") =>
    ({ luLe: new Date(lu), joueurs: new Map(joueurs.map((j) => [j.nom, j])) }) as unknown as Lecture;
  const youss: LigneJoueur = { ...oui, nom: "Youss", affiche: "Youss’" };
  const zak: LigneJoueur = { ...oui, nom: "Zakaria", affiche: "Zakaria" };
  const toujours = () => true;
  const md = "| Nom dans l'app | Nom de saison |\n|---|---|\n| Youss’ | Youss |\n";
  verifier(fautesInstantane(lect([youss, zak]), ["Youss’"], toujours, null, maintenant).length === 0, "6 · --verifier refuse un joueur qui passe");
  verifier(fautesInstantane(lect([youss, zak]), ["Youss’"], toujours, nomsDeSaison(md), maintenant).length === 0, "6 · --verifier (par le nom de saison) refuse un joueur qui passe");
  const homonyme = [{ ...youss, horsApp: false }, { ...zak, affiche: "Youss’" }];
  verifier(fautesInstantane(lect(homonyme), ["Youss’"], toujours, null, maintenant).length > 0, "6 · --verifier laisse passer un nom affiché porté par deux profils (M2b)");
  verifier(fautesInstantane(lect(homonyme), ["Youss’"], toujours, nomsDeSaison(md), maintenant).length > 0, "6 · --verifier (par le nom de saison) laisse passer un homonyme sans accord (M2b)");
  const croise = [{ ...youss, nom: "Youss’", affiche: "Youss2" }, { ...zak, affiche: "Youss’", horsApp: false }];
  verifier(fautesInstantane(lect(croise), ["Youss’"], toujours, null, maintenant).length > 0, "6 · --verifier laisse passer un nom affiché égal au nom de saison d'un autre");
  verifier(fautesInstantane(lect([youss], "2026-01-01T00:00:00Z"), ["Youss’"], toujours, null, maintenant).length > 0, "6 · --verifier accepte une lecture de plus de 24 h (M3)");
  verifier(fautesInstantane(lect([youss], "2026-11-14T00:00:00Z"), ["Youss’"], toujours, null, maintenant).length > 0, "6 · --verifier accepte une lecture datée dans le futur");
  verifier(fautesInstantane(lect([{ ...youss, horsApp: false }]), ["Youss’"], toujours, nomsDeSaison(md), maintenant).length > 0, "6 · --verifier laisse passer un accord retiré");
  verifier(fautesInstantane(lect([youss]), ["Youss’", "Abdel"], toujours, nomsDeSaison(md), maintenant).length > 0, "6 · --verifier laisse passer un joueur absent d'accords.md");
}

// 7 · Les textes.
const INTERDITS = [
  "gratuit", "€", "euro", "prix", "abonnement", "cotisation", "App Store", "télécharge", "Ballon d", "prono", "pari", "Hippodrome", "Marcq",
  "12h30", "12 h 30", "arbitre", "mixte", "bêta", "SFL Time", "champion", "Il manque", "Flair", "carton", "coup d'envoi",
];
/** Un mot interdit, au début d'un mot (« champion » trouve aussi « championnat »). */
const debutDeMot = (mot: string) => new RegExp(`(?<![\\p{L}\\p{N}])${mot.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "iu");
const plat = (t: string) => t.replace(/ /g, " ").replace(/’/g, "'");
/** Les nombres de la page, chacun dans sa forme : tout autre chiffre est une faute. */
const NOMBRES = [/Match [12](?!\d)/g, /(?<![\p{L}\p{N}])D[123](?!\d)/gu, /(?<!\d)19 h(?!\p{L})/gu, /[+−][123](?!\d)/g, /© 2026(?!\d)/g, /(?<!\d)75(?!\d)/g];
/**
 * Les noms propres de la page, quand ils ne commencent pas une phrase : la
 * ville, la marque, les camps, les titres, les mots de l'app. Un lieu, un
 * prénom, un nom de plus sont des fautes.
 */
const NOMS_PROPRES = new Set([
  "Lille", "Sunday", "Five", "League", "SFL", "Bola", "Noirs", "Blancs", "Match", "Pépite", "Or", "MVP", "Impact", "Défensive", "Wall", "Fame", "Map",
  "D1", "D2", "D3",
]);
/** Un mot à capitale qui ne commence ni le texte ni une phrase (après un point, deux-points, un point médian, un guillemet ouvrant, une ligne). */
function nomsPropresDe(t: string): string[] {
  return [...t.matchAll(/\p{Lu}[\p{L}\p{N}]*/gu)]
    .filter((m) => {
      const avant = t.slice(0, m.index);
      return !(avant.trim() === "" || /[.:·«\n]\s*$/.test(avant) || /[\p{L}\p{N}]$/u.test(avant));
    })
    .map((m) => m[0]);
}
for (const t of textes) {
  verifier(!t.includes("!"), `7 · un point d'exclamation : « ${t} »`);
  verifier(!/\p{Extended_Pictographic}/u.test(t.replace(/©/g, "")), `7 · un émoji : « ${t} »`);
  verifier(!/'/.test(t), `7 · une apostrophe droite (le site écrit ’) : « ${t} »`);
  for (const mot of INTERDITS) verifier(!debutDeMot(mot).test(plat(t)), `7 · le mot « ${mot} » : « ${t} »`);
  const sansNombres = NOMBRES.reduce((reste, n) => reste.replace(n, ""), t);
  verifier(!/\d/.test(sansNombres), `7 · un nombre qui n'est pas de la page (75, 19 h, Match 1 et 2, D1 à D3, le barème, 2026) : « ${t} »`);
  for (const nom of nomsPropresDe(t)) verifier(NOMS_PROPRES.has(nom), `7 · un nom propre hors de la liste (un lieu, un prénom ?) : « ${nom} » dans « ${t} »`);
}
// La preuve que ces deux contrôles voient.
assert.deepEqual(nomsPropresDe("À Croix."), ["Croix"], "7 · le contrôle des noms propres ne trouve plus rien");
assert.deepEqual(nomsPropresDe("À toi de jouer.\nSur la Map : « Je veux jouer »."), ["Map"]);
assert.ok(/\d/.test(NOMBRES.reduce((reste, n) => reste.replace(n, ""), "Coup d’envoi à 13 h.")), "7 · le contrôle des nombres ne trouve plus rien");
// Tout ce que la page montre vient de son fichier de textes : rien entre deux balises, rien en chaîne.
for (const m of page.matchAll(/>\s*([A-ZÀ-Ýa-zà-ÿ][^<>{}\n]{3,})\s*</g))
  verifier(false, `7 · un texte écrit dans le composant, hors de ${TEXTES} : « ${m[1].trim()} »`);
for (const m of page.matchAll(/(?<![=\w])\{\s*(["'`])((?:(?!\1).)*)\1\s*\}/g))
  verifier(false, `7 · un texte écrit en chaîne dans le composant, hors de ${TEXTES} : « ${m[2]} »`);
verifier(!/(aria-label|alt|title|placeholder)="/.test(page), `7 · un libellé écrit dans le composant, hors de ${TEXTES}`);
// Hors des classes, des commentaires et des imports, le composant n'écrit aucune phrase.
for (const m of sansCommentaires.matchAll(/"([^"\n]*[\p{Ll}]{3,}[  ][\p{L}][^"\n]*[.!?…])"/gu))
  verifier(false, `7 · une phrase écrite dans le composant, hors de ${TEXTES} : « ${m[1]} »`);

// 8 · Les faits suivent le code.
const ligne = (e: Partial<MatchEntry> = {}): MatchEntry => ({
  j: 1,
  player: "x",
  team: null,
  statut: "Présent",
  result: null,
  sflTime: false,
  buts: 0,
  passes: 0,
  cleanSheet: false,
  mvp: false,
  impact: false,
  def: false,
  retard: false,
  ...e,
});
const presence = entryPP(ligne());
/** Ce que le code donne pour le geste d'une tuile : seul, ou en plus de la présence. */
const DU_CODE: Record<TuileBareme["cle"], number> = {
  presence,
  victoire: entryPP(ligne({ result: "Victoire" })) - presence,
  but: entryPP(ligne({ buts: 1 })) - presence,
  passe: entryPP(ligne({ passes: 1 })) - presence,
  cleanSheet: entryPP(ligne({ cleanSheet: true })) - presence,
  mvp: entryPP(ligne({ mvp: true })) - presence,
  retard: entryPP(ligne({ retard: true })) - presence,
  absence: entryPP(ligne({ statut: "Absence injustifiée" })),
};
assert.deepEqual(
  CLASSEMENT_SFL.bareme.map((t) => t.cle),
  ["presence", "victoire", "but", "passe", "cleanSheet", "mvp", "retard", "absence"],
  "8 · les tuiles du barème ont changé"
);
for (const t of CLASSEMENT_SFL.bareme)
  verifier(t.points === DU_CODE[t.cle], `8 · le barème affiché (${t.libelle} ${pointsLisibles(t.points)}) ne suit plus entryPP (${DU_CODE[t.cle]})`);
assert.equal(pointsLisibles(-1), "−1");
assert.equal(pointsLisibles(2), "+2");

const heure = (h: number) => `${h} h`;
const [lundi, jusqua, vendredi, , dimanche] = SEMAINE_SFL.lignes;
// La révélation : le dimanche, à l'heure du code.
verifier(REGLES_REVELATION.REVELATION.min === 0, "8 · la révélation n'est plus à l'heure pile : la page écrit « 19 h »");
verifier(dimanche.jour === "Dimanche" && dimanche.heure === heure(REGLES_REVELATION.REVELATION.h), `8 · « ${dimanche.jour} · ${dimanche.heure} » ne suit plus REGLES_REVELATION (${REGLES_REVELATION.REVELATION.h} h)`);
// Les équipes : visibles le vendredi à l'heure écrite, pas une minute avant (heure de Paris, hiver comme été).
verifier(vendredi.jour === "Vendredi" && vendredi.heure === heure(19), "8 · la ligne des équipes n'est plus « Vendredi · 19 h »");
for (const [avant, apres] of [
  ["2026-11-13T17:59:00Z", "2026-11-13T18:00:00Z"],
  ["2026-07-03T16:59:00Z", "2026-07-03T17:00:00Z"],
]) {
  verifier(!equipesVisibles(new Date(avant)), `8 · les équipes sont visibles avant le vendredi 19 h (${avant})`);
  verifier(equipesVisibles(new Date(apres)), `8 · les équipes ne sont pas visibles le vendredi à 19 h (${apres})`);
}
// La convocation : son annonce part le lundi à 9 h (annonces-ligue.ts ; un admin a ouvert le dimanche), le ménage
// passe le lundi aussi (la tâche planifiée), on y répond jusqu'au vendredi soir.
const crons = (JSON.parse(lire("vercel.json")) as { crons: { path: string; schedule: string }[] }).crons;
const convocation = crons.find((c) => c.path === "/api/convocation/cron");
verifier(lundi.jour === "Lundi" && convocation?.schedule.split(" ")[4] === "1", `8 · « ${lundi.jour} » : le ménage des convocations ne passe plus le lundi (vercel.json : ${convocation?.schedule})`);
const annoncee = (iso: string) => convocationAAnnoncer(seedSaison(), { id: 1, date_label: "15 novembre", created_at: "2026-11-08T17:00:00Z" }, new Date(iso)) !== null;
verifier(!annoncee("2026-11-08T18:00:00Z") && !annoncee("2026-11-09T07:59:00Z") && annoncee("2026-11-09T08:00:00Z"), `8 · « ${lundi.jour} » : la convocation ne s'annonce plus le lundi à 9 h`);
for (const ouvertes of [reponsesOuvertes, (d: Date) => reponsesOuvertesPour("15 novembre", d)]) {
  verifier(
    jusqua.jour === "Jusqu’à vendredi" && ouvertes(new Date("2026-11-13T21:30:00Z")) && !ouvertes(new Date("2026-11-13T23:30:00Z")),
    `8 · « ${jusqua.jour} » ne suit plus les réponses (ouvertes le vendredi soir, closes le samedi)`
  );
}
// La carte : 75 partout, comme celle d'un compte neuf.
const neutre = carteNeutre("x");
verifier(Object.values(neutre.stats).every((s) => s === CARTE_SFL.note), `8 · la carte neutre n'est plus à ${CARTE_SFL.note} partout`);
verifier(CARTE_SFL.phrases[0].includes(String(CARTE_SFL.note)), "8 · la phrase de la carte ne dit plus sa note de départ");

// Ce qui fait monter chaque stat : la saison rejouée par evoluer, un joueur seul, parti de la carte neutre.
const base = seedSaison();
/** Une saison d'un joueur : une ligne par dimanche. */
function saisonDe(dimanches: Partial<MatchEntry>[]): Saison {
  return {
    ...base,
    numero: 1,
    archives: [],
    convocations: [],
    events: [],
    journees: dimanches.map((_, i) => ({ j: i + 1, date: `${String(4 + 7 * i).padStart(2, "0")}/10/2026`, sflTime: false })),
    entries: dimanches.map((e, i) => ligne({ j: i + 1, result: "Nul", ...e })),
  };
}
const depart = (): Stats => ({ ...neutre.stats });
const joueur = (dimanches: Partial<MatchEntry>[]) => {
  const j = evoluer(saisonDe(dimanches), depart).joueurs.get("x");
  assert.ok(j, "8 · evoluer ne rend plus le joueur");
  return j;
};
/** Les stats qu'un dimanche fait monter, dans l'ordre. */
const statsDe = (dimanches: Partial<MatchEntry>[]) => joueur(dimanches).journal[0].faits.map((f) => f.stat);
assert.deepEqual(
  CARTE_SFL.lignes.map((l) => l.cle),
  ["but", "passe", "defensive", "impact", "mvp", "serie"],
  "8 · les gestes de la carte ont changé"
);
const GESTES: Record<(typeof CARTE_SFL.lignes)[number]["cle"], { geste: string; stats: string[] }> = {
  but: { geste: "Un but", stats: statsDe([{ buts: 1 }]) },
  passe: { geste: "Une passe décisive", stats: statsDe([{ passes: 1 }]) },
  defensive: { geste: "Défensive", stats: statsDe([{ def: true }]) },
  impact: { geste: "Impact", stats: statsDe([{ impact: true }]) },
  mvp: { geste: "MVP", stats: statsDe([{ mvp: true }]) },
  serie: { geste: "Trois dimanches de suite, à l’heure", stats: statsDe([{}, {}, {}]) },
};
for (const l of CARTE_SFL.lignes) {
  const code = GESTES[l.cle];
  verifier(l.geste === code.geste, `8 · le geste « ${l.geste} » a changé (attendu : « ${code.geste} »)`);
  if (l.cle === "mvp") verifier(code.stats.length === 2 && l.stat === "Tes deux meilleures", `8 · « ${l.geste} → ${l.stat} » ne suit plus evoluer (${code.stats.join(", ")})`);
  else verifier(code.stats.length === 1 && code.stats[0] === l.stat, `8 · « ${l.geste} → ${l.stat} » ne suit plus evoluer (${code.stats.join(", ") || "rien"})`);
}
// « Trois dimanches de suite, à l'heure » : la série du code, ni deux dimanches, ni un retard.
verifier(SERIE === 3, `8 · la série de présence n'est plus de trois dimanches (${SERIE}) : la page écrit « Trois »`);
verifier(statsDe([{}, {}]).length === 0, "8 · deux dimanches de suite font déjà monter une stat");
verifier(!joueur([{}, { retard: true }, {}]).journal.some((d) => d.faits.length > 0), "8 · un retard ne casse plus la série : la page écrit « à l’heure »");
// « Elle ne descend jamais. » : absences, retards, défaites, rien ne fait baisser une stat.
const mauvais = joueur([{ buts: 2, def: true }, { statut: "Absence injustifiée", result: null }, { retard: true, result: "Défaite" }, { statut: "Blessure", result: null }, { result: "Défaite" }, { retard: true }, { statut: "Absence injustifiée", result: null }, { result: "Défaite" }]);
verifier(
  STAT_KEYS.every((k) => mauvais.officielles[k] >= neutre.stats[k]) && mauvais.majs.every((m) => STAT_KEYS.every((k) => m.stats[k] >= neutre.stats[k])),
  "8 · une stat est descendue sous son départ : la page écrit « Elle ne descend jamais. »"
);
// Les titres : le MVP se lit sur la feuille, les deux autres se votent.
assert.deepEqual(TITRES_SFL.cartes.map((c) => c.edition), ["mvp", ...CATEGORIES_VOTE], "8 · les titres de la page ne sont plus le MVP et les deux titres votés (CATEGORIES_VOTE)");
assert.deepEqual(TITRES_SFL.cartes.map((c) => c.nom), ["MVP", "Impact", "Défensive"]);
// La fin de saison : les classements du code, dans leur ordre.
const NOMS_CLASSEMENTS: Record<string, string> = { pepite: "Pépite d’Or", buteur: "Buteurs", passeur: "Passeurs", defenseur: "Défenseurs", mvp: "MVP", impact: "Impact" };
verifier(
  TITRES_SFL.saison.phrases[0] === `${CLASSEMENTS.map((c) => NOMS_CLASSEMENTS[c.id] ?? `?${c.id}`).join(". ")}.`,
  `8 · « ${TITRES_SFL.saison.phrases[0]} » ne suit plus les classements de fin de saison (${CLASSEMENTS.map((c) => c.id).join(", ")})`
);
// Les divisions du code.
assert.deepEqual([...CLASSEMENT_SFL.divisions], DIVISIONS.map(nomDivision), "8 · les divisions de la page ne sont plus celles du code");
assert.deepEqual([...DIMANCHE_SFL.camps], ["Noirs", "Blancs"]);

// Les phrases de règle que le code ne sait pas dire : figées. En changer une,
// c'est la relire contre la règle (la mémoire du projet), puis la recopier ici.
const FIGEES: [string, readonly string[], string[]][] = [
  ["la semaine", SEMAINE_SFL.lignes.map((l) => `${l.jour}${l.heure ? ` ${l.heure}` : ""} : ${l.phrase}${l.pastille ? ` [${l.pastille}]` : ""}`), [
    "Lundi : La convocation arrive.",
    "Jusqu’à vendredi : Une réponse, une seule. [Je viens]",
    "Vendredi 19 h : Tu découvres ton équipe.",
    "Dimanche : Tu joues.",
    "Dimanche 19 h : Points, classement, divisions, titres.",
  ]],
  ["le dimanche", DIMANCHE_SFL.phrases, ["Match 1, Match 2.", "Chacun son heure, son lieu, son terrain.", "Les équipes se font seules.\nÉquilibrées.", "La feuille de match se tient en direct."]],
  ["la carte", CARTE_SFL.phrases, ["Une carte neuve part à 75.", "Elle ne descend jamais."]],
  ["le classement", CLASSEMENT_SFL.phrases, ["Refaites chaque dimanche par le classement.", "Chaque division a son premier.", "La D1 joue le Match 1."]],
  ["les titres", TITRES_SFL.phrases, ["Le MVP ne se vote pas.\nIl se lit sur la feuille de match.", "Un Impact et une Défensive par équipe.\nL’équipe d’en face vote."]],
  ["la fin de saison", TITRES_SFL.saison.phrases, ["Pépite d’Or. Buteurs. Passeurs. Défenseurs. MVP. Impact.", "Les trois premiers gardent leur écusson.\nPour toujours.", "Chaque saison reste au Wall of Fame."]],
  ["le chemin", FIN_SFL.etapes, ["Crée ta carte.", "Sur la Map : « Je veux jouer ».", "Ta première journée est offerte."]],
  ["le barème", CLASSEMENT_SFL.bareme.map((t) => t.libelle), ["Tu viens.", "Tu gagnes.", "Un but.", "Une passe décisive.", "Clean sheet.", "MVP.", "En retard.", "Absent sans prévenir."]],
];
for (const [quoi, ecrites, figees] of FIGEES)
  verifier(pareil([...ecrites], figees), `8 · une phrase de règle a changé (${quoi}) : la relire contre la règle, puis la recopier dans FIGEES\n      écrit : ${JSON.stringify(ecrites)}`);

// 9 · Le sigle et l'aperçu du lien.
const svg = lire("public/bola/sfl.svg");
verifier(svg === sigleSfl(), "9 · public/bola/sfl.svg n'est plus celui de tools/sigle-sfl.ts (retouché à la main ?)");
const trace = / d="([^"]+)"/.exec(svg)?.[1];
verifier(!!trace && sigleSerre().d === trace, "9 · le tracé des exports n'est plus celui de public/bola/sfl.svg");
verifier(
  !!trace && composer({ nom: "x", l: 1080, h: 1080, fond: "#08090B", sigle: "#F4F5F2", largeur: 702 }).includes(` d="${trace}"`),
  "9 · une image exportée ne reprend plus le tracé tel quel"
);
verifier(/url\(\/bola\/sfl\.svg\)/.test(page), "9 · le sigle du haut de la page n'est plus le fichier du générateur");
/**
 * L'empreinte de src/app/sfl/opengraph-image.png, telle que l'écrit
 * « tools/sigle-sfl-exports.ts --apercu-lien » (qui l'affiche) : le sigle seul,
 * papier sur encre, à 480 px. Une autre image à cette place est une faute.
 */
const EMPREINTE_APERCU = "32aa2eddea0fcc88043b91f046df1725de02f3bb80a481d036eba07c83354ab1";
verifier(existsSync(APERCU_LIEN), "9 · l'aperçu du lien (opengraph-image.png) manque");
if (existsSync(APERCU_LIEN)) {
  const png = readFileSync(APERCU_LIEN);
  verifier(png.subarray(1, 4).toString("latin1") === "PNG", "9 · l'aperçu du lien n'est pas un PNG");
  verifier(png.readUInt32BE(16) === 1200 && png.readUInt32BE(20) === 630, `9 · l'aperçu du lien fait ${png.readUInt32BE(16)} × ${png.readUInt32BE(20)}, pas 1200 × 630`);
  verifier(png.length < 300_000, `9 · l'aperçu du lien pèse ${png.length} octets (300 ko au plus)`);
  verifier(empreinte(png) === EMPREINTE_APERCU, "9 · l'aperçu du lien n'est plus l'image écrite par tools/sigle-sfl-exports.ts --apercu-lien (la refaire, puis recopier son empreinte)");
}
const autour = readdirSync(join(RACINE, "src/app/sfl")).sort();
assert.deepEqual(autour, ["opengraph-image.alt.txt", "opengraph-image.png", "page.tsx"], `9 · le dossier de la route a changé : ${autour.join(", ")}`);
verifier(existsSync(join(RACINE, ALT)) && lire(ALT).trim() === META_SFL.image, "9 · le texte de remplacement de l'aperçu manque ou ne suit plus META_SFL.image");

// 10 · Hors de l'app hôte (le navigateur d'Instagram), le guide rouvre la page affichée, avec la source d'arrivée.
for (const [href, chemin, source, attendu] of [
  // Venu de /sfl par « Créer mon compte » : la page a changé avant l'adresse.
  ["https://getbola.app/sfl", "/inscription", "l.instagram.com", "https://getbola.app/inscription?utm_source=l.instagram.com"],
  ["https://getbola.app/sfl?utm_source=instagram", "/inscription", "instagram", "https://getbola.app/inscription?utm_source=instagram"],
  ["https://getbola.app/", "/connexion", null, "https://getbola.app/connexion"],
  // La page de l'adresse : sa suite est gardée ; une source déjà écrite reste.
  ["https://getbola.app/p/ABC123?x=1", "/p/ABC123", "snapchat.com", "https://getbola.app/p/ABC123?x=1&utm_source=snapchat.com"],
  ["https://getbola.app/inscription?parrain=ABC123&utm_source=snap", "/inscription", "instagram", "https://getbola.app/inscription?parrain=ABC123&utm_source=snap"],
  ["https://getbola.app/inscription?parrain=ABC123", null, null, "https://getbola.app/inscription?parrain=ABC123"],
] as const)
  verifier(adresseSortie(href, chemin, source).href === attendu, `10 · adresseSortie(${href}, ${chemin}, ${source}) rend ${adresseSortie(href, chemin, source).href}, pas ${attendu}`);
verifier(
  lienSortie(adresseSortie("https://getbola.app/sfl", "/inscription", "instagram"), "ios") === "x-safari-https://getbola.app/inscription?utm_source=instagram",
  "10 · le lien « Ouvrir dans Safari » ne porte plus la page affichée et la source"
);
const guide = lire("src/components/pwa/guide-installation.tsx");
verifier(
  /const sortie = adresseSortie\(window\.location\.href, pathname, sourceArrivee\(\)\);/.test(guide) &&
    /const lien = lienSortie\(sortie, env\.systeme\);/.test(guide) &&
    /const lien = sortie\.href;/.test(guide) &&
    (guide.match(/window\.location\.href/g) ?? []).length === 1,
  "10 · le guide d'installation ne rouvre plus la page affichée avec la source d'arrivée (bouton et lien copié)"
);

// 11 · L'instantané : les images, la lecture, les règles des blocs.
const images = cartesDe(INST).map((c) => c.image);
/** La largeur et la hauteur d'un WebP (VP8X, VP8L ou VP8), lues dans son en-tête. */
function tailleWebp(b: Buffer): [number, number] | null {
  if (b.toString("latin1", 0, 4) !== "RIFF" || b.toString("latin1", 8, 12) !== "WEBP") return null;
  const bloc = b.toString("latin1", 12, 16);
  if (bloc === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (bloc === "VP8L") {
    const v = b.readUInt32LE(21);
    return [1 + (v & 0x3fff), 1 + ((v >> 14) & 0x3fff)];
  }
  if (bloc === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  return null;
}
const servis = new Set(images.map((i) => i.src));
verifier(servis.size === images.length, "11 · deux cartes de l'instantané partagent une image");
let poids = 0;
for (const i of images) {
  const f = join(RACINE, "public", i.src);
  if (!existsSync(f)) {
    verifier(false, `11 · l'image ${i.src} manque`);
    continue;
  }
  const b = readFileSync(f);
  poids += b.length;
  verifier(empreinte(b) === i.sha256, `11 · ${i.src} n'est plus l'image écrite par l'outil (empreinte)`);
  verifier(b.length === i.octets && b.length <= 160_000, `11 · ${i.src} pèse ${b.length} octets (écrit : ${i.octets}, 160 ko au plus)`);
  verifier(pareil(tailleWebp(b), [i.largeur, i.hauteur]), `11 · ${i.src} ne fait pas ${i.largeur} × ${i.hauteur} (WebP)`);
}
verifier(poids <= 1_500_000, `11 · les cartes pèsent ${poids} octets (1,5 Mo au plus)`);
// Les quatre coins de chaque carte à alpha 0 : rien autour de la carte (contrôle du 13/11 : un reste
// d'ombre aux bords faisait un carré gris en clair) ; une même boîte pour tout un format.
const coinsOpaques = (async () => {
  const sharp = (await import("sharp")).default;
  const opaques: string[] = [];
  for (const i of images) {
    const f = join(RACINE, "public", i.src);
    if (!existsSync(f)) continue;
    const { data, info } = await sharp(f).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const a = (x: number, y: number) => data[(y * info.width + x) * info.channels + 3];
    const coins = [a(0, 0), a(info.width - 1, 0), a(0, info.height - 1), a(info.width - 1, info.height - 1)];
    if (coins.some((v) => v !== 0)) opaques.push(`11 · ${i.src} : un coin n'est pas transparent (alpha ${coins.join(", ")})`);
  }
  return opaques;
})();
const boites = new Map<string, Set<string>>();
for (const i of images) {
  const format = /-(compo|depart|officielle|d[123]|mvp|impact|def)(-petite)?\.webp$/.exec(i.src);
  const cle = !format ? i.src : format[1] === "compo" ? "pastille" : format[1] === "officielle" ? "grande" : format[2] || /^(d[123]|depart)$/.test(format[1]) ? "compacte" : "titre";
  boites.set(cle, (boites.get(cle) ?? new Set()).add(`${i.largeur}×${i.hauteur}`));
}
for (const [cle, tailles] of boites) verifier(tailles.size === 1, `11 · les cartes « ${cle} » n'ont pas toutes la même boîte : ${[...tailles].join(", ")}`);
const fichiers = existsSync(join(RACINE, CARTES)) ? readdirSync(join(RACINE, CARTES)) : [];
for (const f of fichiers) verifier(servis.has(`/sfl/cartes/${f}`), `11 · ${CARTES}/${f} n'est cité par aucune carte (orphelin)`);
const texteInstantane = lire(INSTANTANE);
verifier(!/@/.test(texteInstantane), "11 · l'instantané écrit un « @ » (une adresse ?)");
verifier(!/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(texteInstantane), "11 · l'instantané écrit un identifiant de compte");
verifier(!/pseudo|username|naissance|user_id/i.test(texteInstantane.replace(/^\/\/.*$/gm, "")), "11 · l'instantané écrit un pseudo, une date de naissance ou un compte");
const lu = Date.parse(LU_LE);
verifier(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(LU_LE) && lu <= Date.now(), `11 · la date de lecture (${LU_LE}) manque ou est dans le futur`);
// Les règles des blocs.
const noteOk = (n: number) => Number.isInteger(n) && n >= 40 && n <= 99;
verifier(pareil(COMPO.camps.map((c) => c.camp), ["Noirs", "Blancs"]) && COMPO.camps.every((c) => c.joueurs.length === 5), "11 · la compo n'est plus Noirs contre Blancs, cinq contre cinq");
verifier(new Set(COMPO.camps.flatMap((c) => c.joueurs.map((j) => j.nom))).size === 10, "11 · un joueur est deux fois dans la compo");
verifier(COMPO.camps.every((c) => Number.isInteger(c.score) && c.score >= 0 && c.joueurs.every((j) => noteOk(j.note))), "11 · un score ou une note de la compo n'est pas plausible");
for (const m of [COMPO, TITRES])
  verifier(Number.isInteger(m.journee) && m.journee >= 1 && Number.isInteger(m.match) && m.match >= 1 && /^\d{1,2} [a-zéû]+\.?$/.test(m.date), `11 · la journée « J${m.journee} · ${m.date} · Match ${m.match} » n'est pas lisible`);
verifier(CARTE_MONTEE.a > CARTE_MONTEE.de && noteOk(CARTE_MONTEE.a) && noteOk(CARTE_MONTEE.de), "11 · la carte montrée ne monte pas");
verifier(pareil(PODIUMS.map((p) => p.division), ["D1", "D2", "D3"]), "11 · les podiums ne sont plus D1, D2, D3");
for (const p of PODIUMS) {
  // Pas de trou : la première place est 1, puis chaque place suit le nombre de joueurs devant.
  const ok = p.places.every((x, k) => x.place <= 3 && x.place === (k === 0 ? 1 : p.places[k - 1].place === x.place ? x.place : k + 1));
  verifier(ok && p.places.every((x, k) => Number.isInteger(x.points) && x.points >= 0 && (k === 0 || x.points <= p.places[k - 1].points)), `11 · le podium ${p.division} a un trou, ou ses points ne descendent pas`);
}
const editions = TITRES.cartes.map((c) => c.edition);
verifier(new Set(editions).size === editions.length && editions.every((e) => ["mvp", "impact", "def"].includes(e)), "11 · un titre est deux fois, ou n'est pas MVP, Impact, Défensive");
verifier(new Set(TITRES.cartes.map((c) => c.nom)).size === TITRES.cartes.length && TITRES.cartes.every((c) => noteOk(c.note)), "11 · deux titres au même joueur, ou une note pas plausible");

// 12 · La couverture du haut (14/11) : des images déjà validées, rien d'autre ; aucun joueur hors d'ACCORDS ; un poids tenu.
assert.deepEqual(imports(lire(COUVERTURE)), ["@/lib/sfl/page-sfl-couverture", "react"], "12 · la couverture importe autre chose que ses images");
assert.deepEqual(imports(lire(IMAGES_COUVERTURE)), [], "12 · les images de la couverture importent quelque chose : elles ne tiennent que des données");
// Le code de la couverture et du haut : chaque règle est ancrée sur l'élément qu'elle vise (contrôle du 14/11 :
// des regex libres laissaient passer huit mutants), et les commentaires sont retirés avant de chercher.
const nettoyer = (t: string) => t.replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\/\*\*[\s\S]*?\*\//g, "");
function fautesCouverture(source: string, haut: string): string[] {
  const f: string[] = [];
  const v = (ok: boolean, m: string) => {
    if (!ok) f.push(m);
  };
  const cv = nettoyer(source);
  const pg = nettoyer(haut);
  v(/^export const COUVERTURE_SFL: CleCouverture = "d";$/m.test(cv), "12 · la variante de la page n'est plus d « L'équipe » (choisie le 15/11)");
  // L'adresse n'est lue que par lireAdresse, dont la première ligne rend la variante de la page hors essai ;
  // l'essai, c'est le dev ou un aperçu Vercel, jamais la production.
  v(/^const ESSAI = process\.env\.NODE_ENV !== "production" \|\| process\.env\.NEXT_PUBLIC_BOLA_ENV === "preview";$/m.test(cv), "12 · l'essai par l'adresse n'est plus limité au dev et aux aperçus");
  const lecteur = /^function lireAdresse\(\): CleCouverture \{\n {2}if \(!ESSAI\) return COUVERTURE_SFL;\n[\s\S]*?\n\}$/m.exec(cv);
  v(lecteur !== null, "12 · lireAdresse ne commence plus par rendre la variante de la page hors essai");
  // Une valeur inconnue retombe sur la variante de la page : clé propre seulement (?couverture=toString ou constructor passent `in`, héritées du prototype).
  v(lecteur !== null && /Object\.hasOwn\(VARIANTES_COUVERTURE, v\) \? \(v as CleCouverture\) : COUVERTURE_SFL;/.test(lecteur[0]) && !/ in VARIANTES_COUVERTURE/.test(lecteur[0]), "12 · lireAdresse accepte une clé héritée (?couverture=toString) au lieu de retomber sur la variante de la page");
  const horsLecteur = lecteur ? cv.replace(lecteur[0], "") : cv;
  v(!/location|URLSearchParams|searchParams|useSearchParams|document\.|history\./.test(horsLecteur), "12 · la couverture lit l'adresse ailleurs que dans lireAdresse (la production la lirait)");
  v((cv.match(/\bESSAI\b/g) ?? []).length === 2, "12 · ESSAI sert ailleurs que dans lireAdresse");
  v(/useSyncExternalStore\(rien, lireAdresse, \(\) => COUVERTURE_SFL\)/.test(cv), "12 · le HTML servi ne porte plus la variante de la page");
  // La boîte : décorative, sous le contenu, sans toucher aux gestes.
  v(
    /<div\n\s+aria-hidden\n\s+data-couverture=\{cle\}\n\s+className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 overflow-hidden"\n/.test(cv),
    "12 · la boîte de la couverture n'est plus décorative (aria-hidden), traversée par les gestes (pointer-events-none) ou sous le contenu (-z-10)"
  );
  v((cv.match(/aria-hidden/g) ?? []).length === 1, "12 · aria-hidden prend une valeur, ou il y en a plusieurs");
  // L'image : une seule, et la bande de l'ordinateur dès 960 px.
  v(/<picture>\n\s+<source media="\(min-width: 960px\)" srcSet=\{v\.ordinateur\.src\} width=\{v\.ordinateur\.largeur\} height=\{v\.ordinateur\.hauteur\} \/>\n\s+<img\n/.test(cv), "12 · la bande de l'ordinateur (<source media>) manque");
  const img = /<img\n([\s\S]*?)\/>/.exec(cv)?.[1] ?? "";
  v((cv.match(/<img\b/g) ?? []).length === 1 && (cv.match(/<source\b/g) ?? []).length === 1, "12 · plus d'une image, ou plus d'une source, dans la couverture");
  const attributs = new Map([...img.matchAll(/^\s+([\w-]+)=(\{[^\n]*\}|"[^"\n]*")$/gm)].map((m) => [m[1], m[2]]));
  v(attributs.get("alt") === '""' && attributs.get("sizes") === '"100vw"', "12 · l'image de couverture n'est plus décorative (alt vide), ou sizes n'est plus 100vw");
  v(attributs.get("srcSet") === "{`${petite.src} ${petite.largeur}w, ${grande.src} ${grande.largeur}w`}" && attributs.get("src") === "{petite.src}", "12 · le srcset du téléphone a changé");
  v(attributs.get("loading") === '"eager"' && attributs.get("fetchPriority") === '"high"', "12 · l'image de couverture ne se charge plus tout de suite, en priorité");
  v(attributs.get("width") === "{petite.largeur}" && attributs.get("height") === "{petite.hauteur}", "12 · l'image de couverture n'a plus ses dimensions");
  v(attributs.get("className") === '"absolute inset-0 size-full object-cover object-top select-none"', "12 · l'image ne remplit plus la boîte de la couverture");
  // Les quatre voiles (téléphone et ordinateur, clair et sombre) et celui du mur : chacun à sa place, chacun rempli.
  const voiles: [string, string][] = [
    ["absolute inset-0 min-[960px]:hidden dark:hidden", "VOILE.clair"],
    ["absolute inset-0 hidden dark:block min-[960px]:dark:hidden", "VOILE.sombre"],
    ["absolute inset-0 hidden min-[960px]:block dark:min-[960px]:hidden", "VOILE_ORDINATEUR.clair"],
    ["absolute inset-0 hidden dark:min-[960px]:block", "VOILE_ORDINATEUR.sombre"],
  ];
  for (const [classe, voile] of voiles)
    v(cv.includes(`<div className="${classe}" style={{ background: ${voile} }} />`), `12 · le voile ${voile} n'est plus posé (${classe})`);
  for (const [objet, cles] of [["VOILE", ["sombre", "clair"]], ["VOILE_ORDINATEUR", ["sombre", "clair"]], ["VOILE_MUR", ["telephone", "ordinateur"]]] as const) {
    const corps = new RegExp(`^const ${objet} = \\{\\n([\\s\\S]*?)\\n\\};$`, "m").exec(cv)?.[1] ?? "";
    for (const c of cles) {
      const ligne = new RegExp(`^ {2}${c}: \`([^\`]*)\`,$`, "m").exec(corps)?.[1] ?? "";
      v(/gradient\(/.test(ligne) && (ligne.match(/\$\{fond\((\d+)\)\}/g) ?? []).length >= 2, `12 · le voile ${objet}.${c} est vide`);
    }
  }
  v(/var\(--background\) calc\(100% - 440px\)\)`,$/m.test(cv) && /var\(--background\) max\(80%, calc\(100% - 120px\)\)\)`,$/m.test(cv), "12 · le voile du téléphone n'est plus plein en bas (le haut ne se fond plus dans la page)");
  v(
    /^\{cle === "d" && <div className="absolute inset-0 hidden min-\[960px\]:block" style=\{\{ background: VOILE_EQUIPE \}\} \/>\}$/m.test(cv.split("\n").map((l) => l.trim()).join("\n")) &&
      /^const VOILE_EQUIPE = `radial-gradient\([^`]*\$\{fond\((9\d)\)\} 0%[^`]*`;$/m.test(cv),
    "12 · l'équipe (d) n'a plus son voile plein derrière le contenu sur ordinateur"
  );
  v(/\{cle === "b" && <div className="absolute inset-0 min-\[960px\]:hidden" style=\{\{ background: VOILE_MUR\.telephone \}\} \/>\}/.test(cv) && /\{cle === "b" && <div className="absolute inset-0 hidden min-\[960px\]:block" style=\{\{ background: VOILE_MUR\.ordinateur \}\} \/>\}/.test(cv), "12 · le mur des cartes n'a plus son voile derrière le contenu");
  // Le haut : la boîte qui porte la couverture, sa hauteur venue de la fenêtre, isolée (sinon l'image en -z-10 passe sous le fond du cadre).
  v(
    /<div className="relative isolate flex min-h-\[calc\(100svh-env\(safe-area-inset-top\)\)\] flex-col justify-end">\n\s+<Couverture \/>\n\s+<header className=\{cn\(COLONNE, /.test(pg),
    "12 · le haut n'est plus posé sur sa couverture (isolate), ou sa hauteur ne vient plus de la fenêtre"
  );
  v((pg.match(/<Couverture \/>/g) ?? []).length === 1, "12 · la couverture est posée plusieurs fois");
  return f;
}
const couverture = lire(COUVERTURE);
const fautesDuHaut = fautesCouverture(couverture, page);
fautes.push(...fautesDuHaut);
// Preuve par mutants (contrôle du 14/11, M1 à M10 sauf M7 et M8, prouvés plus bas sur les images) : chacun doit être refusé.
// Elle part du code tel qu'il est : s'il est déjà refusé, ses fautes sont dites, et la preuve attend qu'il soit juste.
const muter = (t: string, a: string, b: string) => {
  assert.ok(t.includes(a), `12 · mutant périmé : « ${a.slice(0, 60)} » n'est plus dans le code`);
  return t.replace(a, b);
};
const mutantsCouverture: [string, () => [string, string]][] = [
  ["M1 l'adresse lue hors de lireAdresse", () => [muter(couverture, "  const v = VARIANTES_COUVERTURE[cle];", '  const force = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("couverture") : null;\n  const v = VARIANTES_COUVERTURE[(force as CleCouverture) ?? cle];'), page]],
  ["M1c une clé héritée acceptée (?couverture=toString)", () => [muter(couverture, "Object.hasOwn(VARIANTES_COUVERTURE, v)", "v in VARIANTES_COUVERTURE"), page]],
  ["M1b l'essai ouvert en production", () => [muter(couverture, '|| process.env.NEXT_PUBLIC_BOLA_ENV === "preview"', '|| process.env.NEXT_PUBLIC_BOLA_ENV !== "development"'), page]],
  ["M2 <source> de l'ordinateur retirée", () => [muter(couverture, '<source media="(min-width: 960px)"', '<template data-x="(min-width: 960px)"'), page]],
  ["M3 sizes=300vw", () => [muter(couverture, 'sizes="100vw"', 'sizes="300vw"'), page]],
  ["M4 voiles vidés", () => [muter(muter(couverture, "style={{ background: VOILE.clair }}", "style={{}}"), "style={{ background: VOILE.sombre }}", "style={{}}"), page]],
  ["M4b voile vidé à la source", () => [muter(couverture, "  clair: `linear-gradient(to bottom, ", "  clair: `none, (to bottom, "), page]],
  ["M5 isolate retiré", () => [couverture, muter(page, "relative isolate flex", "relative flex")]],
  ["M6 aria-hidden={false}", () => [muter(couverture, "      aria-hidden\n", "      aria-hidden={false}\n"), page]],
  ["M9 pointer-events-none retiré", () => [muter(couverture, "pointer-events-none ", ""), page]],
  [
    "M10 hauteur réservée gardée en commentaire seulement",
    () => [couverture, muter(page, '<div className="relative isolate flex min-h-[calc(100svh-env(safe-area-inset-top))] flex-col justify-end">', '{/* min-h-[calc(100svh-env(safe-area-inset-top))] */}<div className="relative isolate flex flex-col justify-end">')],
  ],
  ["mur sans son voile", () => [muter(couverture, "style={{ background: VOILE_MUR.telephone }}", "style={{}}"), page]],
  ["variante par défaut changée", () => [muter(couverture, 'export const COUVERTURE_SFL: CleCouverture = "d";', 'export const COUVERTURE_SFL: CleCouverture = "b";'), page]],
  ["variante par défaut revenue à a", () => [muter(couverture, 'export const COUVERTURE_SFL: CleCouverture = "d";', 'export const COUVERTURE_SFL: CleCouverture = "a";'), page]],
  ["l'équipe sans son voile", () => [muter(couverture, "style={{ background: VOILE_EQUIPE }}", "style={{}}"), page]],
  ["voile de l'équipe éclairci", () => [muter(couverture, "${fond(92)} 0%, ${fond(84)} 55%", "${fond(40)} 0%, ${fond(30)} 55%"), page]],
];
if (fautesDuHaut.length === 0) for (const [quoi, m] of mutantsCouverture) assert.ok(fautesCouverture(...m()).length > 0, `12 · le contrôle de la couverture laisse passer : ${quoi}`);

const sourcesValidees = new Set(COUVERTURES.map((c) => `/actus/couvertures/${c.id}-1200.webp`));
const permises = new Set(cartesPermises().map((c) => c.nom));
const servisCouverture = new Set<string>();
for (const [cle, v] of Object.entries(VARIANTES_COUVERTURE)) {
  const figurant = (FIGURANTS as Record<string, { fichier: string; sha256: string }>)[cle];
  verifier(
    v.source === null ? cle === "b" || figurant !== undefined : sourcesValidees.has(v.source) && figurant === undefined,
    `12 · la variante ${cle} vient d'une image hors du moodboard des Actus, du mur ou des figurants (${v.source})`
  );
  verifier(
    figurant === undefined ? v.figurants === null : v.figurants !== null && v.figurants.fichier === figurant.fichier && v.figurants.sha256 === figurant.sha256 && v.source === null,
    `12 · la variante ${cle} : ses figurants ne sont pas ceux que l'outil accepte (FIGURANTS)`
  );
  verifier(v.cartes.every((n) => (ACCORDS as readonly string[]).includes(n) && permises.has(n)), `12 · le mur de la variante ${cle} montre un joueur hors d'ACCORDS`);
  verifier(cle === "b" ? pareil([...v.cartes], nomsDuMur()) : v.cartes.length === 0, `12 · la variante ${cle} : la liste des joueurs n'est pas celle du mur (${v.cartes.join(", ")}), ou une photo en a`);
  verifier(v.telephone.length === 2 && v.telephone[0].largeur < v.telephone[1].largeur, `12 · la variante ${cle} n'a plus ses deux largeurs de téléphone`);
  const toutes: [ImageCouverture, number][] = [...v.telephone.map((i): [ImageCouverture, number] => [i, POIDS_TELEPHONE]), [v.ordinateur, POIDS_ORDINATEUR]];
  for (const [i, max] of toutes) {
    servisCouverture.add(i.src);
    const f = join(RACINE, "public", i.src);
    if (!existsSync(f)) {
      verifier(false, `12 · l'image ${i.src} manque`);
      continue;
    }
    const b = readFileSync(f);
    verifier(empreinte(b) === i.sha256, `12 · ${i.src} n'est plus l'image écrite par l'outil (empreinte)`);
    verifier(b.length === i.octets && b.length <= max, `12 · ${i.src} pèse ${b.length} octets (écrit : ${i.octets}, ${max} au plus)`);
    verifier(pareil(tailleWebp(b), [i.largeur, i.hauteur]), `12 · ${i.src} ne fait pas ${i.largeur} × ${i.hauteur} (WebP)`);
  }
}
// Les trois figurants à comparer sont là (d recommandée, d2, d3), et seulement eux.
verifier(pareil(Object.keys(FIGURANTS).sort(), ["d", "d2", "d3"]) && Object.keys(FIGURANTS).every((c) => c in VARIANTES_COUVERTURE), "12 · les variantes de figurants d, d2, d3 manquent");
for (const f of readdirSync(join(RACINE, "public/sfl/couverture"))) verifier(servisCouverture.has(`/sfl/couverture/${f}`), `12 · public/sfl/couverture/${f} n'est cité par aucune variante (orphelin)`);
// Les pixels du mur : l'outil est déterministe ; le banc recompose le mur à partir des cartes d'ACCORDS
// (imagesMur) et compare chaque empreinte à celle du fichier servi. Une autre image mise à la place, même
// avec son empreinte recopiée dans le module, est refusée (contrôle du 14/11, M7) ; un nom retiré de la
// liste sans toucher aux pixels aussi (M8, plus haut : la liste doit être celle de nomsDuMur).
const murRecompose = (async () => {
  const f: string[] = [];
  const mur = VARIANTES_COUVERTURE.b;
  const m = await imagesMur();
  const attendues = [...m.telephone, m.ordinateur];
  const servies = [...mur.telephone, mur.ordinateur];
  if (attendues.length !== servies.length) return ["12 · le mur n'a plus ses trois images"];
  attendues.forEach((a, k) => {
    const s = servies[k];
    const fichier = join(RACINE, "public", s.src);
    const ok = existsSync(fichier) && empreinte(readFileSync(fichier)) === empreinte(a.b) && s.largeur === a.l && s.hauteur === a.h;
    if (!ok) f.push(`12 · ${s.src} n'est pas le mur recomposé à partir des cartes d'ACCORDS (relancer tools/page-sfl-couverture.ts)`);
  });
  // Le mutant M7 : une autre image du dossier à la place de b-720 ne passe pas.
  const autre = readFileSync(join(RACINE, "public", VARIANTES_COUVERTURE.c.telephone[0].src));
  assert.notEqual(empreinte(autre), empreinte(m.telephone[0].b), "12 · le contrôle du mur laisse passer une autre image (M7)");
  // Le mutant M8 : un nom retiré de la liste est refusé.
  assert.ok(!pareil(mur.cartes.slice(1), nomsDuMur()), "12 · le contrôle du mur laisse passer un nom retiré (M8)");
  return f;
})();

void Promise.all([coinsOpaques, murRecompose]).then(([opaques, mur]) => {
  fautes.push(...opaques, ...mur);
  assert.equal(fautes.length, 0, `\n${fautes.join("\n")}`);
  console.log(`page-sfl : ok (${textes.length} textes, ${effectif.length} noms cherchés, ${dossiers.length} adresses essayées à la porte, ${CLASSEMENT_SFL.bareme.length} points du barème, ${CARTE_SFL.lignes.length} gestes rejoués, ${ACCORDS.length} joueurs et ${images.length} images dans l'instantané, ${mutants.length + mutantsCouverture.length + 2} mutants refusés)`);
});
