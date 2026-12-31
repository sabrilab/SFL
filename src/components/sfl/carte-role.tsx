"use client";

// La carte Coach ou Arbitre d'un joueur (lib/sfl/cartes-role.ts) : une seconde
// carte à côté de la sienne, qui ne change pas. Le tableau vert de la causerie
// pour le coach (skins-entraineur.ts), le jaune fluo de la chasuble pour
// l'arbitre (carte-arbitre.tsx), avec sa photo. Une carte de coach par
// personne : qui entraîne une équipe de Bola Team montre celle-là.

import { useCardViewer } from "@/components/sfl/card-viewer";
import { CarteArbitre } from "@/components/sfl/carte-arbitre";
import { CarteEntraineur } from "@/components/sfl/carte-entraineur";
import { useFaceEntraineur } from "@/components/sfl/carte-entraineur-de";
import { CarteDe } from "@/components/sfl/mini-carte";
import { useCartesRole } from "@/hooks/use-cartes-role";
import { useIdentites } from "@/hooks/use-identites";
import { NOM_DU_ROLE, roleDeLaPlace, type RoleDeCarte } from "@/lib/sfl/cartes-role";

function CarteCoach({ nom, size }: { nom: string; size: number }) {
  const { props, equipe } = useFaceEntraineur(nom);
  return <CarteEntraineur {...props} finition={equipe ? "tableau" : "coach"} size={size} />;
}

export function CarteRole({ nom, role, size }: { nom: string; role: RoleDeCarte; size: number }) {
  const { matchs } = useCartesRole();
  return role === "coach" ? <CarteCoach nom={nom} size={size} /> : <CarteArbitre nom={nom} size={size} amicaux={matchs(nom, "arbitre")} />;
}

/** Ouvre cette carte en grand, en 3D (card-viewer.tsx). */
export function useOuvrirCarteRole() {
  const { open } = useCardViewer();
  const { matchs } = useCartesRole();
  const identite = useIdentites();
  return (nom: string, role: RoleDeCarte) =>
    open({
      cacheKey: `role-${role}-${nom}-${matchs(nom, role)}`,
      mode: "simple",
      title: identite.nom(nom),
      subtitle: NOM_DU_ROLE[role],
      render: (s) => <CarteRole nom={nom} role={role} size={s} />,
    });
}

/** Quelqu'un à sa place d'un 11 contre 11 : coach ou arbitre, dans la carte de ce rôle s'il l'a ; sinon dans la sienne. */
export function CarteALaPlace({ cle, nom, size }: { cle: string; nom: string; size: number }) {
  const cartes = useCartesRole();
  const role = roleDeLaPlace(cle);
  if (!role || !cartes.a(nom, role)) return <CarteDe name={nom} size={size} inerte />;
  return (
    <span className="shrink-0">
      <CarteRole nom={nom} role={role} size={size} />
    </span>
  );
}
