"use client";

// Le Staff, dans l'onglet Joueurs de l'admin (Bola, 21/12/2026 : « le compte staff, tu peux le
// faire aussi »). Coach, média ou organisation : un compte de la ligue (joueur, supporter, venu par
// un parrain) que l'admin nomme ici, et qu'il retire d'un geste. Jamais choisi par le joueur
// (poser_staff en base, lib/sfl/compte.ts).
//
// La liste : ceux qui le sont, avec leur rôle. Dessous, « Ajouter » : une recherche parmi tous les
// comptes (nom, prénom affiché, pseudo), puis le rôle.

import { useCallback, useEffect, useState } from "react";
import { Search } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { LIBELLES_STAFF, poserStaff, rafraichirCompte, type RoleStaff } from "@/lib/sfl/compte";
import { useSession } from "@/hooks/use-session";
import { haptique } from "@/lib/sfl/haptique";
import { Liste, Ligne, SegmenteClair, Tete } from "../ui-admin";

interface Profil {
  id: string;
  name: string;
  nom_affiche: string | null;
  username: string | null;
  staff_role?: string | null;
}

const ROLES: { id: RoleStaff; libelle: string }[] = [
  { id: "coach", libelle: "Coach" },
  { id: "media", libelle: "Média" },
  { id: "orga", libelle: "Orga" },
];

const roleDe = (r: unknown): RoleStaff => (r === "coach" || r === "media" ? r : "orga");

export function StaffAdmin() {
  const session = useSession();
  const [staff, setStaff] = useState<Profil[] | null>(null);
  const [q, setQ] = useState("");
  const [trouves, setTrouves] = useState<Profil[]>([]);
  const [choisi, setChoisi] = useState<Profil | null>(null);
  const [role, setRole] = useState<RoleStaff>("media");

  const relire = useCallback(async () => {
    const { data, error } = await supabase().from("profiles").select("id, name, nom_affiche, username, staff_role").eq("compte", "staff").order("name");
    // Base pas encore migrée : la rubrique ne se montre pas.
    setStaff(error ? null : ((data ?? []) as Profil[]));
  }, []);

  useEffect(() => {
    // Relu à l'ouverture de l'onglet.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void relire();
  }, [relire]);

  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTrouves([]);
      return;
    }
    const motif = `%${t.replace(/[%_,()]/g, "")}%`;
    let fini = false;
    const id = window.setTimeout(async () => {
      const { data } = await supabase()
        .from("profiles")
        .select("id, name, nom_affiche, username")
        .or(`name.ilike.${motif},nom_affiche.ilike.${motif},username.ilike.${motif}`)
        .limit(6);
      if (!fini) setTrouves((data ?? []) as Profil[]);
    }, 250);
    return () => {
      fini = true;
      window.clearTimeout(id);
    };
  }, [q]);

  async function poser(p: Profil, r: RoleStaff | null) {
    const fait = await poserStaff(p.id, r);
    if (!fait.ok) {
      haptique.refus();
      toast(fait.raison ?? "Refusé");
      return;
    }
    haptique.sceau();
    toast(r ? `${p.nom_affiche ?? p.name} : staff · ${LIBELLES_STAFF[r]}` : `${p.nom_affiche ?? p.name} n'est plus staff`);
    setChoisi(null);
    setQ("");
    await relire();
    if (session?.user) void rafraichirCompte(session.user);
  }

  if (staff === null) return null;

  return (
    <div className="flex flex-col gap-3">
      <Liste titre="Staff" droite={staff.length || undefined}>
        {staff.map((p) => (
          <div key={p.id} className="flex flex-col gap-2 px-4 py-3">
            <div className="flex items-center gap-3">
              <Tete nom={p.name} />
              <span className="min-w-0 flex-1 truncate text-lecture font-medium">{p.nom_affiche ?? p.name}</span>
              <button type="button" onClick={() => void poser(p, null)} className="text-corps font-semibold text-encre-3">
                Retirer
              </button>
            </div>
            <SegmenteClair label={`Rôle de ${p.name}`} options={ROLES} valeur={roleDe(p.staff_role)} onChange={(r) => void poser(p, r)} />
          </div>
        ))}
        {staff.length === 0 && <p className="px-4 py-3 text-corps text-encre-3">Personne pour l&apos;instant</p>}
      </Liste>

      {choisi ? (
        <div className="glass-soft flex flex-col gap-3 rounded-champ p-4">
          <div className="flex items-center gap-3">
            <Tete nom={choisi.name} />
            <span className="min-w-0 flex-1 truncate text-lecture font-medium">{choisi.nom_affiche ?? choisi.name}</span>
            <button type="button" onClick={() => setChoisi(null)} className="text-corps font-semibold text-encre-3">
              Annuler
            </button>
          </div>
          <SegmenteClair label="Rôle" options={ROLES} valeur={role} onChange={setRole} />
          <button type="button" onClick={() => void poser(choisi, role)} className="bouton-principal flex h-12 items-center justify-center text-lecture font-semibold">
            Nommer staff
          </button>
        </div>
      ) : (
        <>
          <label className="flex h-11 items-center gap-2 rounded-champ bg-secondary px-3.5">
            <Search className="size-4 shrink-0 text-encre-3" strokeWidth={1.75} aria-hidden />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Ajouter au staff"
              aria-label="Chercher un compte à ajouter au staff"
              className="h-11 min-w-0 flex-1 bg-transparent text-lecture outline-none placeholder:text-encre-4"
            />
          </label>
          {trouves.length > 0 && (
            <Liste>
              {trouves
                .filter((p) => !staff.some((s) => s.id === p.id))
                .map((p) => (
                  <Ligne
                    key={p.id}
                    titre={p.nom_affiche ?? p.name}
                    sous={p.username ?? undefined}
                    avant={<Tete nom={p.name} />}
                    onClick={() => {
                      haptique.choix();
                      setChoisi(p);
                    }}
                  />
                ))}
            </Liste>
          )}
        </>
      )}
    </div>
  );
}
