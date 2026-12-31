"use client";

// Une équipe du 11 contre 11 sur son terrain, comme l'écran des équipes d'un
// jeu de foot (Bola, 31/12/2026 : « un peu comme un FIFA ») : le terrain en
// perspective, la vraie carte de chacun à sa place dans la formation
// (lib/sfl/formations.ts), son poste au-dessus. Dessous, le coach et le banc.
//
// La pastille du poste dit si le joueur y est chez lui : pleine et verte à
// son poste, à moitié et orange au poste voisin, vide et rouge ailleurs. Un
// joueur choisi ou tenu (`pour`), toutes les places répondent pour lui.
//
// Sur la carte : la pastille verte cochée de ceux qui ont dit « Je viens », la
// même que sur les feuilles de match (Bola, 31/12), le brassard, et le signe
// des consignes (consignes-onze.tsx). L'adversaire que presse le joueur choisi
// est dans le viseur, sur son terrain. Sous les cartes, les liens entre voisins
// (lib/sfl/liens.ts) ; un joueur choisi, ses voisins portent la leur.
//
// Pendant une période des rotations (rotations-onze.tsx), le même terrain :
// une flèche verte sur ceux qui viennent d'entrer, rouge au banc sur ceux qui
// viennent de sortir, et les minutes de chacun à côté de son nom.
//
// Tout se touche (composer-onze.tsx) : data-place reçoit, data-nom se prend
// (use-carte-tenue.ts).

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { PlayerCard } from "@/components/sfl/player-card";
import { CarteALaPlace } from "@/components/sfl/carte-role";
import { PastilleVient } from "@/components/sfl/matchs/terrain-places";
import { useSeason } from "@/components/sfl/season-provider";
import { direConsignes, DIRE_PLACEMENT, DIRE_PRESSING, placementDe, pressingDe } from "@/lib/sfl/consignes";
import { accord, placesDe, type Ligne, type Role } from "@/lib/sfl/formations";
import { ARBITRE, auBoutDuBanc, capitaineDe, cleDe, direPlace, forceDe, formationDe, joueursDe, ONGLET, placeDe, tailleDuBanc, type Places } from "@/lib/sfl/onze";
import type { Camp } from "@/lib/sfl/maillots";
import { noteDeLien, tonDe, type Trait } from "@/lib/sfl/liens";
import { SIGNE_PLACEMENT, SIGNE_PRESSING } from "./consignes-onze";
import { FlecheEntre, FlecheSort } from "./fleches-onze";
import "./terrain-equipe.css";

/** Le terrain dessiné : 100 de large, ses touches qui se rapprochent vers le fond. */
const H = 134;
const BAS = { y: H - 5, demi: 46 };
const FOND = { y: 5, demi: 38.5 };
/** Un point du sol : la largeur de -1 à 1, la profondeur de 0 (notre but) à 1, plus serrée au loin. */
function sol(u: number, p: number): [number, number] {
  const t = (p * 1.16) / (1 + 0.16 * p);
  const demi = BAS.demi + (FOND.demi - BAS.demi) * t;
  return [50 + u * demi, BAS.y + (FOND.y - BAS.y) * t];
}
const ligne = (points: [number, number][]) => "M" + points.map(([u, p]) => sol(u, p).map((n) => n.toFixed(2)).join(" ")).join("L");
const arc = (cx: number, cp: number, de: number, a: number): [number, number][] =>
  Array.from({ length: 33 }, (_, i) => {
    const angle = de + ((a - de) * i) / 32;
    return [cx + 0.27 * Math.cos(angle), cp + 0.087 * Math.sin(angle)];
  });
const TRACE = [
  ligne([[-1, 0], [1, 0], [1, 1], [-1, 1], [-1, 0], [1, 0]]),
  ligne([[-1, 0.5], [1, 0.5]]),
  ligne([[-0.59, 0], [-0.59, 0.157], [0.59, 0.157], [0.59, 0]]),
  ligne([[-0.27, 0], [-0.27, 0.052], [0.27, 0.052], [0.27, 0]]),
  ligne([[-0.59, 1], [-0.59, 0.843], [0.59, 0.843], [0.59, 1]]),
  ligne([[-0.27, 1], [-0.27, 0.948], [0.27, 0.948], [0.27, 1]]),
  ligne(arc(0, 0.5, 0, 2 * Math.PI)),
  ligne(arc(0, 0.105, 0.64, Math.PI - 0.64)),
  ligne(arc(0, 0.895, Math.PI + 0.64, 2 * Math.PI - 0.64)),
].join("");
const BANDES = [0, 2, 4, 6, 8].map((i) => {
  const [y1, y2] = [sol(0, i / 9)[1], sol(0, (i + 1) / 9)[1]];
  return { y: i === 8 ? 0 : y2, haut: (i === 0 ? H : y1) - (i === 8 ? 0 : y2) };
});

/** Où se pose une carte : les places des formations sont déjà à l'écran, seule la largeur se resserre. */
const point = (u: number, v: number) => ({ x: 50 + (u * 2 - 1) * (BAS.demi + (FOND.demi - BAS.demi) * v), y: (1 - v) * 100 });
function ou(u: number, v: number) {
  const { x, y } = point(u, v);
  return { left: `${x}%`, top: `${y}%`, "--loin": (1.03 - 0.1 * v).toFixed(3) } as CSSProperties;
}

const DIRE_ACCORD = { 2: "à son poste", 1: "poste voisin", 0: "hors poste" } as const;

/** Une période des rotations : qui vient d'entrer, de sortir, et combien chacun joue en tout. */
export interface PendantLeTour {
  entrent: Set<string>;
  sortent: Set<string>;
  minutes: Map<string, number>;
}

/** La largeur du terrain à l'écran : les cartes en font toujours la même part. */
function useLargeur(depart: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [largeur, setLargeur] = useState(depart);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const o = new ResizeObserver(([e]) => e.contentRect.width && setLargeur(e.contentRect.width));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return [ref, largeur] as const;
}

/** Un joueur debout, en vraie carte ; un nom hors de la ligue garde son initiale. */
function CarteDebout({ nom, camp, largeur }: { nom: string; camp: Camp; largeur: number }) {
  const { allPlayers } = useSeason();
  const player = allPlayers.find((p) => p.name === nom);
  if (player) return <PlayerCard player={player} size={largeur / 254} vertical onglet={ONGLET[camp]} maillot={camp} />;
  return (
    <span className="te__invite" style={{ width: largeur, height: largeur * 1.617, fontSize: largeur * 0.5 }}>
      {nom[0].toUpperCase()}
    </span>
  );
}

export function TerrainEquipe({
  places,
  camp,
  choisie,
  survol,
  pour,
  tenu,
  cible,
  traits,
  vient,
  note,
  rotation,
  onToucher,
  onLiens,
}: {
  places: Places;
  camp: Camp;
  /** La place choisie, ou celle du joueur choisi. */
  choisie: string | null;
  /** La place sous la carte tenue. */
  survol: string | null;
  /** Le joueur choisi ou tenu : chaque place dit si elle lui va. */
  pour: string | null;
  /** Celui qu'on tient : sa place s'efface sous lui. */
  tenu: string | null;
  /** La place que presse le joueur choisi. */
  cible: string | null;
  /** Les liens de l'équipe, entre places voisines. */
  traits: Trait[];
  /** A-t-il lui-même dit « Je viens » ? */
  vient: (nom: string) => boolean;
  note: (nom: string) => number | undefined;
  /** Pendant une période : ni coach, ni arbitre, ni « + », on ne fait que tourner. */
  rotation?: PendantLeTour;
  onToucher: (cle: string) => void;
  /** Toucher la note de lien : le détail. */
  onLiens: () => void;
}) {
  const { allPlayers } = useSeason();
  const [ref, largeur] = useLargeur(340);
  const postes = useMemo(() => new Map(allPlayers.map((p) => [p.name, p.poste])), [allPlayers]);
  const force = forceDe(places, camp, note);
  const capitaine = capitaineDe(places, camp);

  const bouton = (cle: string, role?: Role) => {
    const nom = places[cle];
    const juge = pour ?? nom;
    const a = role && juge ? accord(postes.get(juge), role) : null;
    return {
      nom,
      accord: a,
      props: {
        type: "button" as const,
        "data-place": cle,
        "data-nom": nom,
        "data-choisie": choisie === cle || undefined,
        "data-survol": survol === cle || undefined,
        "data-tenu": (!!nom && tenu === nom) || undefined,
        "data-cible": cible === cle || undefined,
        "aria-pressed": choisie === cle,
        "aria-label": [direPlace(places, cle), nom ?? (auBoutDuBanc(places, cle) ? "Ajouter" : "libre"), ...(nom ? direConsignes(places, cle) : []), cible === cle && "pressé", nom && vient(nom) && "a dit Je viens", nom && rotation?.entrent.has(nom) && "entre", nom && rotation?.sortent.has(nom) && "sort", nom && rotation && `${rotation.minutes.get(nom) ?? 0} minutes`, nom && a !== null && DIRE_ACCORD[a]].filter(Boolean).join(", "),
        onClick: () => onToucher(cle),
      },
    };
  };

  /** Son prénom, et ses minutes pendant les rotations. */
  const etiquette = (nom: string) => (
    <span className="te__nom">
      {rotation ? (
        <>
          <span className="truncate">{nom.split(" ")[0]}</span> <i>{rotation.minutes.get(nom) ?? 0}′</i>
        </>
      ) : (
        nom.split(" ")[0]
      )}
    </span>
  );

  /** Le signe de ses consignes, au bord de sa carte. */
  const signes = (cle: string) => {
    const pressing = pressingDe(places, cle);
    const placement = placementDe(places, cle);
    const Pressing = pressing && SIGNE_PRESSING[pressing];
    const Placement = placement && SIGNE_PLACEMENT[placement];
    return (
      (Pressing || Placement) && (
        <span className="te__consignes">
          {Pressing && <Pressing role="img" aria-label={`Pressing : ${pressing === "individuel" ? "individuel" : DIRE_PRESSING[pressing]}`} strokeWidth={2.5} />}
          {Placement && <Placement role="img" aria-label={DIRE_PLACEMENT[placement]} strokeWidth={2.75} />}
        </span>
      )
    );
  };

  /** Une place du banc : le coach, un remplaçant, l'arbitre ; la dernière, libre, ajoute quelqu'un. */
  const assise = (cle: string, signe: string, role: string, classe?: string) => {
    const { nom, props } = bouton(cle);
    return (
      <button key={cle} {...props} className={classe ? `te__assise ${classe}` : "te__assise"}>
        {nom ? (
          <span className="relative flex">
            <CarteALaPlace cle={cle} nom={nom} size={44 / 254} />
            {vient(nom) && <PastilleVient echelle={1} />}
            {rotation?.sortent.has(nom) && <FlecheSort className="absolute -top-1.5 -right-1.5" />}
          </span>
        ) : (
          <span className="te__libre">{signe}</span>
        )}
        {nom && nom === capitaine && <b className="te__brassard">C</b>}
        {nom ? etiquette(nom) : <span className="te__nom">{role}</span>}
      </button>
    );
  };

  const banc = rotation ? joueursDe(places, camp).filter((nom) => Number(placeDe(places, nom)!.slice(1)) > 11).length : tailleDuBanc(places, camp, true);
  const champ = placesDe(formationDe(places, camp));
  const points = new Map(champ.map(({ numero, u, v }) => [cleDe(camp, numero), point(u, v)]));
  const lien = noteDeLien(traits);
  const siens = traits.filter((t) => t.a === choisie || t.b === choisie);
  /** La note du lien avec le joueur choisi, sur la carte de chacun de ses voisins. */
  const lies = new Map(siens.map((t) => [t.a === choisie ? t.b : t.a, t.lien.note]));
  return (
    <>
      <div ref={ref} className="te" data-camp={camp}>
        <svg aria-hidden viewBox={`0 0 100 ${H}`} className="te__sol">
          {BANDES.map((b) => (
            <rect key={b.y} y={b.y} width={100} height={b.haut} className="te__bande" />
          ))}
          <path d={TRACE} />
        </svg>
        <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="te__liens" data-choix={siens.length > 0 || undefined}>
          {traits.map((t) => {
            const [p, q] = [points.get(t.a)!, points.get(t.b)!];
            const d = `M${p.x} ${p.y}L${q.x} ${q.y}`;
            return (
              <g key={t.a + t.b} data-ton={tonDe(t.lien.note)} data-sien={siens.includes(t) || undefined}>
                <path d={d} />
                <path d={d} />
              </g>
            );
          })}
        </svg>
        <span className="te__force" aria-label={`Note des ${camp} : ${force.note ?? "aucune"}`}>
          {force.note ?? "–"}
        </span>
        <span className="te__lignes">
          {(["ATT", "MIL", "DÉF"] as Ligne[]).map((l) => (
            <span key={l}>
              {l} <b>{force[l] ?? "–"}</b>
            </span>
          ))}
        </span>
        {lien !== null && (
          <button type="button" className="te__lien" data-ton={tonDe(lien)} aria-label={`Liens des ${camp} : ${lien} sur 99`} onClick={onLiens}>
            Liens <b>{lien}</b>
          </button>
        )}
        {champ.map(({ numero, role, u, v }) => {
          const { nom, accord: a, props } = bouton(cleDe(camp, numero), role);
          const lie = lies.get(cleDe(camp, numero));
          return (
            <button key={numero} {...props} aria-label={lie === undefined ? props["aria-label"] : `${props["aria-label"]}, lien ${lie}`} className="te__place" style={ou(u, v)}>
              {nom ? <CarteDebout nom={nom} camp={camp} largeur={largeur * 0.148} /> : <span className="te__vide" style={{ width: largeur * 0.148, height: largeur * 0.148 * 1.617 }} />}
              <span className="te__role" data-accord={a ?? undefined}>
                {role}
              </span>
              {nom && vient(nom) && (
                <span className="te__vient">
                  <PastilleVient echelle={1} />
                </span>
              )}
              {nom && rotation?.entrent.has(nom) && (
                <span className="te__vient">
                  <FlecheEntre className="absolute top-5 -left-2.5" />
                </span>
              )}
              {nom && nom === capitaine && <b className="te__brassard">C</b>}
              {nom && signes(cleDe(camp, numero))}
              {lie !== undefined && (
                <span className="lien-note te__lien-note" data-ton={tonDe(lie)}>
                  {lie}
                </span>
              )}
              {nom && etiquette(nom)}
            </button>
          );
        })}
      </div>
      <div className="te__banc" data-camp={camp}>
        {!rotation && assise(cleDe(camp, "C"), "C", "Coach")}
        {Array.from({ length: banc }, (_, i) => (i === banc - 1 && !rotation ? assise(cleDe(camp, 12 + i), "+", "Ajouter", "te__assise--ajouter") : assise(cleDe(camp, 12 + i), String(12 + i), "Banc")))}
        {!rotation && assise(ARBITRE, "A", "Arbitre", "te__assise--arbitre")}
      </div>
    </>
  );
}
