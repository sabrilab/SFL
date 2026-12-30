"use client";

// La carte d'un concept dans le carrousel de la Map (Bola, 27/12/2026 :
// « design-moi une nouvelle carte pour me mettre 1 contre 1, toujours dans le
// même style des cartes où on voit les matchs »). Le cadre, le titre et la
// ligne sont ceux d'une carte de match ; le jaune des concepts (celui du
// planning) la distingue d'un dimanche de la ligue.
//
// Le 1 contre 1 : deux « 1 » géants de part et d'autre de la coupe du logo
// (21,8°). Dire « Je viens » pose le joueur devant le sien, à gauche, face au
// dernier arrivé (concepts.ts, faceAFace) ; un côté libre garde son chiffre.
// La finale est la même carte, la nuit : tout noir, les chiffres en jaune.
//
// Le 11 contre 11 (Bola, 30/12/2026 : « un vrai match amical, mais sur un grand
// terrain ») : « 11 » contre « 11 », la coupe au travers, et les deux équipes
// devant, en diagonale vers leur point de fuite (lib/sfl/perspective.ts) ;
// chaque « Je viens » y ajoute un visage. Les équipes : lib/sfl/onze.ts.
//
// Un concept sans dessin à lui écrit son nom en lettres. Pas encore publié, sa
// carte est voilée et dit « Caché » : seul un admin la voit.

import "./concepts.css";
import { EyeOff } from "lucide-react";
import { SigleLigue } from "@/components/sfl/choix-ligue";
import { Buste } from "@/components/sfl/matchs/affiches";
import { buste } from "@/lib/sfl/bustes";
import { equipesDe, estFinale, faceAFace, quandDuConcept, titreDuConcept, venusDe, type ConceptLu } from "@/lib/sfl/concepts";
import type { Camp } from "@/lib/sfl/maillots";
import { completer, photoDuOnze } from "@/lib/sfl/onze";
import { rangee } from "@/lib/sfl/perspective";
import { cn } from "@/lib/utils";

const detoure = (nom: string) => !!buste(nom, "Noirs");
/** Les deux visages, à la même taille : assez bas pour laisser lire les chiffres. */
const GAUCHE = { x: 26, y: 51, f: 25 };
const DROITE = { x: 73, y: 51, f: 25 };

function UnContreUn({ c, moi, grand }: { c: ConceptLu; moi: string; grand?: boolean }) {
  const [gauche, droite] = faceAFace(venusDe(c), moi, detoure);
  return (
    <span className="am cc" data-nuit={estFinale(c) || undefined}>
      <span className="cc__cote" data-cote="gauche">
        <span className="cc__un">1</span>
        {gauche && <Buste key={gauche} nom={gauche} camp="Noirs" place={GAUCHE} grand={grand} sansSilhouette />}
      </span>
      <span className="cc__cote" data-cote="droite">
        <span className="cc__un">1</span>
        {droite && <Buste key={droite} nom={droite} camp="Blancs" place={DROITE} grand={grand} sansSilhouette />}
      </span>
    </span>
  );
}

/** Le premier de chaque équipe, contre la coupe ; les suivants s'enfoncent vers le bord. */
const DEVANT = { x: 62, y: 53, f: 21 };

function OnzeContreOnze({ c, moi, grand }: { c: ConceptLu; moi: string; grand?: boolean }) {
  // Les équipes publiées ; avant, un camp après l'autre, dans l'ordre d'arrivée.
  const places = equipesDe(c) ?? completer({}, venusDe(c).map((nom) => ({ nom })));
  return (
    <span className="am cc cc--onze" data-nuit={estFinale(c) || undefined}>
      {(["Noirs", "Blancs"] as const).map((camp: Camp) => {
        const noms = photoDuOnze(places, camp, moi, detoure);
        const rang = rangee(noms.length, DEVANT, { sens: 1, pas: 0.62, raison: 0.82 });
        return (
          <span key={camp} className="cc__cote" data-cote={camp === "Noirs" ? "gauche" : "droite"}>
            {/* Les quatre chiffres des deux côtés : la coupe les traverse et en change la couleur. */}
            <span className="cc__onze">11</span>
            <span className="cc__onze" data-droite>
              11
            </span>
            {noms.map((nom, i) => (
              <Buste key={nom} nom={nom} camp={camp} place={camp === "Noirs" ? { ...rang[i], x: 100 - rang[i].x } : rang[i]} rang={i} grand={grand && i < 3} sansSilhouette />
            ))}
          </span>
        );
      })}
    </span>
  );
}

/** La taille qui fait tenir le mot le plus long dans la largeur, et tous les mots, un par ligne au pire, dans la hauteur ; en cqw. */
function tailleDesMots(nom: string): number {
  const mots = nom.split(/\s+/);
  return Math.min(27, 90 / Math.max(...mots.map((m) => m.length)), 86 / mots.length);
}

export function CarteConcept({
  c,
  moi,
  reste,
  grand = false,
  choisi = false,
  onToucher,
}: {
  c: ConceptLu;
  /** Mon nom de saison. */
  moi: string;
  /** « dans 7 j », ou la distance. */
  reste?: string | null;
  /** Dans la page du concept. */
  grand?: boolean;
  choisi?: boolean;
  onToucher?: (e: React.MouseEvent<HTMLButtonElement>) => void;
}) {
  const titre = titreDuConcept(c);
  const venus = venusDe(c);
  // Dans les réglages (rien à toucher), la carte se montre telle que les joueurs la verront.
  const cache = !c.ouvert && !!onToucher;
  const quand = quandDuConcept(c);
  // Dans le carrousel, la ligne tient sur 27 signes : au-delà, « Dim. » s'en va.
  const serre = !grand && quand.length + (reste?.length ?? 0) > 27;
  const dedans = (
    // Les cartes de ceux qui viennent se posent sur le bas du cadre (CartesSous) : la ligne leur laisse la place.
    <span className={cn("am-vignette", cache && "cc-cachee")} style={{ width: grand ? 300 : LARGEUR_CONCEPT, paddingBottom: venus.length ? 15 : undefined }}>
      {c.face === "1c1" ? (
        <UnContreUn c={c} moi={moi} grand={grand} />
      ) : c.face === "11c11" ? (
        <OnzeContreOnze c={c} moi={moi} grand={grand} />
      ) : (
        <span className="am cc" data-nuit={estFinale(c) || undefined}>
          <span className="cc__mots" style={{ fontSize: `${tailleDesMots(c.nom)}cqw` }}>
            {c.nom}
          </span>
        </span>
      )}
      {cache && (
        <span className="cc-cachee__mot" style={{ top: ((grand ? 300 : LARGEUR_CONCEPT) * 172) / 392 }}>
          <EyeOff className="size-3.5" strokeWidth={2.4} /> Caché
        </span>
      )}
      <span className="am-vignette__jour" style={{ fontSize: Math.min(19, 215 / titre.length) }}>
        {titre}
      </span>
      <span className="am-vignette__ligne">
        <SigleLigue ligue="sfl" hauteur={9.5} />
        <span>{serre ? quandDuConcept(c, true) : quand}</span>
        {reste && <span className="ml-auto">{reste}</span>}
      </span>
    </span>
  );
  const cadre = "block rounded-[24px] bg-[#F4F5F2] p-[5px] text-left shadow-[0_8px_12px_rgba(0,0,0,0.22)]";
  if (!onToucher) return <div className={cn(cadre, "mx-auto w-fit")}>{dedans}</div>;
  return (
    <button
      type="button"
      onClick={onToucher}
      className={cadre}
      aria-pressed={choisi}
      aria-label={[titre, titre !== c.nom && c.nom, cache && "caché", quand, c.lieu, venus.includes(moi) ? "tu y es" : venus.length > 0 && `${venus.length} participants`].filter(Boolean).join(", ")}
    >
      {dedans}
    </button>
  );
}

/** La largeur de son image, celle d'une carte de match à venir. */
export const LARGEUR_CONCEPT = 196;
