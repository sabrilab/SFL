"use client";

// La Map du club, vivante, dans la landing /club (29/11/2026).
//
// Bola, 29/11 : « il faut qu'il y ait une carte visible ». La capture de la
// maquette avait été prise dans le cloud, où le fond de plan (OpenFreeMap)
// ne charge pas : un aplat crème sans rues. Ici l'écran est refait en vrai,
// d'après la maquette par rôle (/maquette-club, branche claude/project-
// thread-1knglc, EcranMap) : le même plan (styleSnap, données OSM), la
// maison du club et ses matchs à domicile, les stickers des matchs à
// l'extérieur, la tuile du match, la barre d'onglets. Le visiteur voit donc
// les vraies rues de Marcq-en-Barœul.
//
// L'écran est composé à la taille d'un téléphone (LARGEUR × HAUTEUR en px
// CSS) puis réduit à la largeur de son cadre : la carte, les stickers et le
// texte gardent leurs proportions à toutes les tailles (téléphone, tablette,
// écran du club-house). MapLibre n'est chargé que quand l'écran approche de
// la vue, et la carte ne bouge pas (pas d'interaction : c'est une image
// vivante, pas un outil).

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Map as CarteMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { MapPin } from "lucide-react";
import { Ecusson } from "@/components/sfl/equipe/ecusson";
import { ActusIcon, CarteIcon, MapIcon } from "@/components/layout/nav-icons";
import { styleSnap } from "@/components/sfl/map/style-snap";
import { stickerHtml, type StickerPlan } from "@/components/sfl/map/stade";
import type { Blason } from "@/lib/sfl/blason";
import { cn } from "@/lib/utils";

const LARGEUR = 390;
const HAUTEUR = 844;

const BLASON: Blason = { forme: "ecu", motif: "parti", couleurs: ["#0E4D32", "#F4F3EF", "#A7ADB4"], embleme: "initiales" };
const CLUB = { nom: "FC Démo", initiales: "FCD", lat: 50.6712, lng: 3.0968 };

const ADVERSES: Record<string, Blason> = {
  "AS Exemple": { forme: "rond", motif: "rayures", couleurs: ["#1B2A4A", "#E9E6DE", "#B9A46A"], embleme: "initiales" },
  "US Modèle": { forme: "blason", motif: "coupe", couleurs: ["#7A1F24", "#F2EFE8", "#C9CCD1"], embleme: "initiales" },
  "Olympique Témoin": { forme: "pointe", motif: "bande", couleurs: ["#F2F0EA", "#1A1B1E", "#8F949A"], embleme: "initiales" },
  "Étoile Factice": { forme: "ecu", motif: "chevron", couleurs: ["#0F3B5C", "#F4F3EF", "#D4B25C"], embleme: "initiales" },
  "Racing Essai": { forme: "ovale", motif: "uni", couleurs: ["#16161A", "#F4F3EF", "#B0B4BA"], embleme: "initiales" },
};
const sigle = (nom: string) =>
  nom
    .split(/\s+/)
    .map((m) => m[0])
    .join("")
    .toUpperCase()
    .slice(0, 3);

interface MatchClub {
  id: string;
  cat: string;
  adv: string;
  jour: string;
  jourCourt: string;
  heure: string;
  maison: boolean;
  ville: string;
  lat: number;
  lng: number;
  convoques: number;
  texte: string;
}

/** Le week-end du club, vu par un joueur des U13 (Timéo), comme la maquette. */
const MATCHS: MatchClub[] = [
  { id: "u13", cat: "U13", adv: "AS Exemple", jour: "Samedi 28", jourCourt: "sam", heure: "14h00", maison: true, ville: "terrain 2", lat: CLUB.lat - 0.0016, lng: CLUB.lng - 0.0045, convoques: 14, texte: "Tu es convoqué · rdv 13 h 15" },
  { id: "u17", cat: "U17", adv: "US Modèle", jour: "Samedi 28", jourCourt: "sam", heure: "16h30", maison: false, ville: "Tourcoing", lat: 50.7385, lng: 3.1795, convoques: 14, texte: "14 convoqués" },
  { id: "fem", cat: "Féminines", adv: "Étoile Factice", jour: "Dimanche 29", jourCourt: "dim", heure: "11h00", maison: false, ville: "Lambersart", lat: 50.6488, lng: 3.0218, convoques: 12, texte: "12 convoquées" },
  { id: "sen", cat: "Seniors", adv: "Olympique Témoin", jour: "Dimanche 29", jourCourt: "dim", heure: "15h00", maison: true, ville: "terrain d'honneur", lat: CLUB.lat + 0.0012, lng: CLUB.lng + 0.0052, convoques: 16, texte: "16 convoqués" },
  { id: "u13b", cat: "U13", adv: "Racing Essai", jour: "Mercredi 2", jourCourt: "mer", heure: "15h00", maison: false, ville: "Villeneuve-d'Ascq", lat: 50.6195, lng: 3.1405, convoques: 14, texte: "14 convoqués" },
];
const MIEN = "u13";

/** Le plan et ses repères. Monté seulement quand l'écran est proche de la vue. */
function Plan() {
  const boite = useRef<HTMLDivElement>(null);
  const [maison, setMaison] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const el = boite.current;
    if (!el) return;
    let carte: CarteMap | null = null;
    const reperes: Marker[] = [];
    let fini = false;
    import("maplibre-gl").then(({ default: maplibregl }) => {
      if (fini || !boite.current) return;
      carte = new maplibregl.Map({
        container: el,
        style: styleSnap(),
        bounds: [
          [3.0218, 50.6195],
          [3.1795, 50.7385],
        ],
        fitBoundsOptions: { padding: { top: 200, bottom: 290, left: 90, right: 90 } },
        pitch: 0,
        attributionControl: false,
        interactive: false,
        fadeDuration: 0,
      });
      const c = carte;
      c.on("load", () => {
        c.addSource("trajets", {
          type: "geojson",
          data: {
            type: "FeatureCollection",
            features: MATCHS.filter((m) => !m.maison).map((m) => ({
              type: "Feature" as const,
              properties: {},
              geometry: { type: "LineString" as const, coordinates: [[CLUB.lng, CLUB.lat], [m.lng, m.lat]] },
            })),
          },
        });
        c.addLayer({ id: "trajets", type: "line", source: "trajets", paint: { "line-color": "#0a0b0d", "line-opacity": 0.45, "line-width": 2.5, "line-dasharray": [1.5, 1.8] }, layout: { "line-cap": "round" } });
      });
      MATCHS.filter((m) => !m.maison).forEach((m, k) => {
        const s: StickerPlan = { id: m.id, lat: m.lat, lng: m.lng, moment: m.jourCourt === "mer" ? "semaine" : "weekend", jourCourt: m.jourCourt, heure: m.heure, etat: { genre: "equipe", texte: m.cat }, nom: `${m.cat} · ${m.adv}` };
        const a = document.createElement("div");
        a.className = "stk-ancre";
        a.style.width = "0px";
        a.style.height = "0px";
        a.style.zIndex = String(3 + k);
        a.innerHTML = stickerHtml(s, false);
        reperes.push(new maplibregl.Marker({ element: a, anchor: "top-left" }).setLngLat([m.lng, m.lat]).addTo(c));
      });
      const ici = document.createElement("div");
      ici.style.zIndex = "10";
      reperes.push(new maplibregl.Marker({ element: ici, anchor: "bottom" }).setLngLat([CLUB.lng, CLUB.lat]).addTo(c));
      setMaison(ici);
    });
    return () => {
      fini = true;
      reperes.forEach((r) => r.remove());
      carte?.remove();
    };
  }, []);

  return (
    <>
      {/* MapLibre met son conteneur en position relative : la boîte absolue l'entoure. */}
      <div className="absolute inset-0">
        <div ref={boite} className="h-full w-full" />
      </div>
      {maison &&
        createPortal(
          <div className="flex flex-col items-center" style={{ filter: "drop-shadow(0 6px 14px rgba(20,12,4,0.28))" }}>
            <div className="flex flex-col gap-1.5 rounded-[22px] bg-white p-1.5 pr-2">
              <div className="flex items-center gap-2 pr-2">
                <Ecusson initiales={CLUB.initiales} fond="noir" blason={BLASON} taille={44} />
                <span className="flex flex-col leading-tight">
                  <span className="text-[19px] leading-none font-bold tracking-tight text-[#0a0b0d]">{CLUB.nom}</span>
                  <span className="text-[11.5px] font-medium text-[#0a0b0d]/55">la maison</span>
                </span>
              </div>
              {MATCHS.filter((m) => m.maison).map((m) => {
                const mien = m.id === MIEN;
                return (
                  <span key={m.id} className={cn("flex items-center gap-2 rounded-full py-1 pr-2.5 pl-1 text-[12px] font-semibold", mien ? "bg-[#0a0b0d] text-white" : "bg-black/[0.05] text-[#0a0b0d]")}>
                    <span className={cn("rounded-full px-1.5 py-0.5 text-[10.5px] font-bold uppercase", mien ? "bg-white text-[#0a0b0d]" : "bg-[#0a0b0d] text-white")}>
                      {m.jourCourt} {m.heure.replace("h00", "h")}
                    </span>
                    <span className="whitespace-nowrap">{m.cat}</span>
                    {mien && <span className="whitespace-nowrap text-white/60">· tu y es</span>}
                  </span>
                );
              })}
            </div>
            <span className="h-3 w-[3px] rounded-b bg-white" />
            <span className="size-3 rounded-full border-2 border-white bg-[#0E4D32]" />
          </div>,
          maison
        )}
    </>
  );
}

function Tuile({ m }: { m: MatchClub }) {
  const mien = m.id === MIEN;
  return (
    <div className={cn("flex w-[262px] shrink-0 flex-col gap-2.5 rounded-[22px] bg-white/95 p-3.5 text-[#0a0b0d] shadow-[0_8px_24px_rgba(20,12,4,0.14)]", mien && "ring-2 ring-[#0a0b0d]")}>
      <div className="flex items-center justify-between text-[12px] font-semibold text-[#0a0b0d]/55">
        <span>
          {m.jour} · {m.heure.replace("h", " h ")}
        </span>
        <span>{m.cat}</span>
      </div>
      <div className="flex items-center gap-2.5">
        <Ecusson initiales={CLUB.initiales} fond="noir" blason={BLASON} taille={34} />
        <span className="text-[13px] font-semibold text-[#0a0b0d]/40">{m.maison ? "reçoit" : "chez"}</span>
        <Ecusson initiales={sigle(m.adv)} fond="blanc" blason={ADVERSES[m.adv]} taille={34} />
        <span className="min-w-0 truncate text-[15px] font-bold tracking-tight">{m.adv}</span>
      </div>
      <div className="flex items-center gap-1.5 text-[12.5px] text-[#0a0b0d]/60">
        <MapPin className="size-3.5 shrink-0" />
        <span className="truncate">{m.maison ? `À la maison · ${m.ville}` : m.ville}</span>
      </div>
      <div className={cn("text-[13px] font-semibold", mien ? "text-[#0a0b0d]" : "text-[#0a0b0d]/55")}>{m.texte}</div>
    </div>
  );
}

function Barre() {
  const onglets = [
    { libelle: "Map", icone: <MapIcon plein />, marque: 1 },
    { libelle: "Ma carte", icone: <CarteIcon plein={false} /> },
    { libelle: "Actu", icone: <ActusIcon plein={false} /> },
  ];
  return (
    <div dir="ltr" className="absolute left-1/2 z-40 flex -translate-x-1/2" style={{ bottom: 14, width: "calc(100% - 32px)" }}>
      <nav
        className="liquid-tabbar relative flex min-w-0 flex-1"
        data-clair=""
        style={{ ["--onglet" as string]: 0, ["--tabbar-verre" as string]: "rgba(250, 250, 252, 0.72)", ["--foreground" as string]: "#0a0b0d", ["--tabbar-trou" as string]: "#eeeef0" }}
      >
        <span aria-hidden className="pointer-events-none absolute top-1 bottom-1 left-1 rounded-full" style={{ background: "rgba(10,11,13,0.07)", width: "calc((100% - 8px) / 3)" }} />
        {onglets.map((o, i) => (
          <span key={o.libelle} className="liquid-tabbar__onglet" style={{ color: "#0a0b0d" }}>
            <span className="relative flex">
              {o.icone}
              {o.marque && (
                <span className="absolute -top-2 -right-3 flex h-5 min-w-5 items-center justify-center rounded-full px-[5px] text-[11px] leading-none font-bold text-white tabular-nums" style={{ background: "#FF3B30", boxShadow: "0 0 0 2px #ffffff" }}>
                  {o.marque}
                </span>
              )}
            </span>
            <span className="liquid-tabbar__libelle" style={{ fontWeight: i === 0 ? 600 : 500 }}>
              {o.libelle}
            </span>
          </span>
        ))}
      </nav>
    </div>
  );
}

/**
 * L'écran Map du club, à la largeur de son cadre. `lue` est le texte lu par
 * un lecteur d'écran à la place de l'image.
 */
export function MapVivante({ lue, className }: { lue: string; className?: string }) {
  const cadre = useRef<HTMLDivElement>(null);
  const [echelle, setEchelle] = useState(0);
  const [proche, setProche] = useState(false);

  useEffect(() => {
    const el = cadre.current;
    if (!el) return;
    const mesure = () => setEchelle(el.clientWidth / LARGEUR);
    mesure();
    const ro = new ResizeObserver(mesure);
    ro.observe(el);
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setProche(true);
          io.disconnect();
        }
      },
      { rootMargin: "600px 0px" }
    );
    io.observe(el);
    return () => {
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  const ordre = [...MATCHS].sort((a, b) => (a.id === MIEN ? -1 : b.id === MIEN ? 1 : 0));

  return (
    <div ref={cadre} role="img" aria-label={lue} className={cn("relative overflow-hidden bg-[#f3f0e8] select-none", className)} style={{ aspectRatio: `${LARGEUR} / ${HAUTEUR}` }}>
      {echelle > 0 && (
        <div aria-hidden className="light absolute top-0 left-0 origin-top-left overflow-hidden bg-[#f3f0e8]" style={{ width: LARGEUR, height: HAUTEUR, transform: `scale(${echelle})` }}>
          {proche && <Plan />}
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-28 bg-gradient-to-b from-white/70 to-transparent" />
          <div className="absolute inset-x-4 top-[14px] z-20 flex items-center justify-between">
            <div className="flex items-center gap-2.5 rounded-full bg-white/90 py-1.5 pr-4 pl-1.5 shadow-[0_4px_16px_rgba(20,12,4,0.1)]">
              <Ecusson initiales={CLUB.initiales} fond="noir" blason={BLASON} taille={32} />
              <span className="flex flex-col leading-tight text-[#0a0b0d]">
                <span className="text-[17px] leading-tight font-bold tracking-tight">Cette semaine</span>
                <span className="text-[11.5px] font-medium text-[#0a0b0d]/55">5 matchs · 2 à la maison</span>
              </span>
            </div>
          </div>
          <div className="absolute inset-x-0 bottom-[96px] z-20 flex gap-3 overflow-hidden px-4 pb-2">
            {ordre.map((m) => (
              <Tuile key={m.id} m={m} />
            ))}
          </div>
          <Barre />
        </div>
      )}
    </div>
  );
}
