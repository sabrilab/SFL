"use client";

// « Créer un compte » (onglet Joueurs de l'admin, 24/11/2026, maquette v3) :
// le prénom, le nom, le poste, et la feuille devient « Karim est prêt » avec
// son identifiant et son mot de passe provisoire, prêts à copier.
//
// Le nom dans la ligue suit l'usage de l'inscription (nomDeLigue) : le
// prénom seul, puis « Prénom N » s'il est pris, puis le nom complet. Il
// s'affiche dans la feuille avant de créer.
//
// Dès qu'un joueur Bola ressemble à ce qui est tapé, il se propose dessous,
// sous « Déjà sur Bola » (25/12/2026, lib/sfl/joueurs-bola.ts : le son, la
// faute de frappe, le nom ou son initiale, le pseudo). Le toucher : c'est lui,
// son compte entre dans la SFL. Le même prénom demande de trancher, « Quelqu'un
// d'autre » compris, avant de pouvoir créer. Avant, seul le nom exact le
// faisait sortir, et une lecture ratée ou en retard ne disait rien : Ilhiane a
// eu deux comptes. Rien ne se crée donc tant que les joueurs Bola ne sont pas lus.
//
// L'ordre est celui de toujours (admin-dashboard.tsx) : l'effectif d'abord,
// en ligne aussitôt, puis le compte (/api/comptes/creer). Si le serveur
// refuse, le joueur reste dans l'effectif « pas de compte », et sa fiche
// propose de le créer.
// Le poste n'est choisi qu'en famille (GB, DEF, MIL, ATT) ; l'effectif
// garde un code (G, DC, MC, AT), affinable dans le tableau complet.

import { useMemo, useState } from "react";
import { Check, Copy, Loader2, UserPlus } from "lucide-react";
import { Feuille } from "@/components/sfl/admin/journee/ui";
import { useSaisieAdmin } from "@/hooks/use-saisie-admin";
import { nomDeLigue, nettoyerNom } from "@/lib/sfl/inscription";
import { addRoster, newRosterPlayer, rosterHasName } from "@/lib/sfl/saisie/mutations";
import { CODE_DE_FAMILLE, FAMILLES_POSTE, famillePoste, texteDAcces, type FamillePoste } from "@/lib/sfl/admin-joueurs";
import { ligneJoueurBola, nomComplet, rapprocher, type JoueurBola } from "@/lib/sfl/joueurs-bola";
import { haptique } from "@/lib/sfl/haptique";
import { cn } from "@/lib/utils";
import { Ligne, Liste, Rubrique, SegmenteClair, SURFACE, Tete } from "../ui-admin";
import { appelAdmin, faireEntrer, type Compte, type JoueursBola } from "./donnees";

interface Pret {
  name: string;
  user: string;
  password?: string;
  deja?: boolean;
  poste: FamillePoste;
  /** Un joueur Bola entré avec son compte : rien à lui envoyer, il a déjà ses accès. */
  bola?: string;
}

/** La marque du choix, à la place du chevron. */
const Marque = ({ oui }: { oui: boolean }) => (
  <span className={cn("grid size-6 shrink-0 place-items-center rounded-full", oui ? "bg-foreground text-background" : "border border-foreground/25")}>
    {oui && <Check className="size-3.5" strokeWidth={2.5} aria-hidden />}
  </span>
);

function Champ({ libelle, children }: { libelle: string; children: React.ReactNode }) {
  return (
    <label className="flex min-h-12 items-center gap-3 px-4">
      <span className="w-20 shrink-0 text-lecture text-encre-3">{libelle}</span>
      {children}
    </label>
  );
}

const SAISIE = "h-12 min-w-0 flex-1 bg-transparent text-lecture outline-none placeholder:text-encre-4";

export function NouveauCompte({
  open,
  onOpenChange,
  comptes,
  bola,
  onCree,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  comptes: Map<string, Compte> | null;
  /** Les joueurs Bola hors de la SFL (useJoueursBola). */
  bola: JoueursBola;
  /** Un compte est né (ou un existant rattaché) : relire la liste. */
  onCree: () => void;
}) {
  const { saison, faire } = useSaisieAdmin();
  const [prenom, setPrenom] = useState("");
  const [nom, setNom] = useState("");
  const [poste, setPoste] = useState<FamillePoste | null>(null);
  // Celui de « Déjà sur Bola » que l'admin a touché.
  const [choix, setChoix] = useState<JoueurBola["id"] | null>(null);
  // Les homonymes écartés par « Quelqu'un d'autre » : un autre homonyme redemande de trancher.
  const [ecartes, setEcartes] = useState<string[]>([]);
  // Celui qu'on fait entrer : son nom est dans l'effectif avant la réponse du serveur, il quitte donc la liste.
  // Gardé tant que ce n'est pas fait, pour qu'un nouvel essai reprenne le même, et jamais un second compte.
  const [entrant, setEntrant] = useState<JoueurBola | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [pret, setPret] = useState<Pret | null>(null);
  const [copie, setCopie] = useState(false);

  // Hors de l'effectif du moment : un joueur qu'on vient de faire entrer n'est plus à proposer.
  const horsSfl = useMemo(() => {
    const l = (bola.joueurs ?? []).filter((x) => !rosterHasName(saison, x.name) && x.id !== entrant?.id);
    return entrant ? [entrant, ...l] : l;
  }, [bola.joueurs, saison, entrant]);
  const proches = useMemo(() => rapprocher(horsSfl, prenom, nom), [horsSfl, prenom, nom]);
  // La frappe a changé : un choix qui n'est plus proposé ne vaut plus.
  const lui = proches.find((x) => x.joueur.id === choix)?.joueur ?? null;
  const homonyme = proches.some((x) => x.sur);
  const aTrancher = !lui && proches.some((x) => x.sur && !ecartes.includes(x.joueur.id));
  const autre = homonyme && !lui && !aTrancher;

  // Les noms déjà portés : l'effectif, tous les comptes (un ancien membre
  // garde le sien) et les joueurs Bola.
  const pris = useMemo(() => {
    const s = new Set(saison.roster.map((r) => r.name.toLowerCase()));
    for (const k of comptes?.keys() ?? []) s.add(k);
    for (const x of bola.joueurs ?? []) for (const n of [x.name, x.affiche]) if (n) s.add(n.toLowerCase());
    return s;
  }, [saison.roster, comptes, bola.joueurs]);
  const nouveau = nettoyerNom(prenom) ? nomDeLigue(prenom, nom, pris) : "";
  const nomFinal = lui ? lui.name : nouveau;
  // « Quelqu'un d'autre », sans son nom : il porterait celui du joueur Bola, et prendrait son compte.
  const sansNom = !lui && horsSfl.some((x) => x.name.trim().toLowerCase() === nouveau.trim().toLowerCase());
  // Pas à jour : on ne sait pas s'il a déjà un compte, et l'effectif qui prendrait le nom d'un joueur Bola lui
  // ouvrirait la SFL. Rien ne se crée avant ; une lecture ratée se dit, et se relance.
  const pretACreer = !!nomFinal && !!poste && !occupe && !aTrancher && !sansNom && (!!entrant || bola.aJour);

  function choisir(j: JoueurBola) {
    haptique.choix();
    setChoix(j.id);
    setErreur(null);
    // Son poste est dans sa fiche : une question de moins.
    const f = famillePoste(j.poste);
    if (f) setPoste(f);
  }

  function fermer(o: boolean) {
    onOpenChange(o);
    if (!o) {
      // La feuille se referme : on repart de zéro au prochain compte.
      setTimeout(() => {
        setPrenom("");
        setNom("");
        setPoste(null);
        setChoix(null);
        setEcartes([]);
        setEntrant(null);
        setErreur(null);
        setPret(null);
        setCopie(false);
      }, 300);
    }
  }

  async function creer() {
    if (!pretACreer || !poste) return;
    const name = nomFinal;
    setOccupe(true);
    setErreur(null);
    if (lui) {
      // Le poste exact de sa fiche (AD, MDC…) tant que l'admin n'a pas changé de famille.
      const code = lui.poste && famillePoste(lui.poste) === poste ? lui.poste : CODE_DE_FAMILLE[poste];
      setEntrant(lui);
      const raison = await faireEntrer(lui, code, faire);
      if (raison) {
        haptique.refus();
        setErreur(raison);
      } else {
        haptique.sceau();
        setPret({ name, user: lui.username.replace(/^@/, ""), deja: true, poste, bola: nomComplet(lui) });
      }
      setOccupe(false);
      onCree();
      return;
    }
    const code = CODE_DE_FAMILLE[poste];
    // L'effectif d'abord : la carte du joueur existe tout de suite.
    const fait = faire((s) => (rosterHasName(s, name) ? s : addRoster(s, { ...newRosterPlayer(name), poste: code })), `Nouveau joueur — ${name}`);
    if (!fait) {
      haptique.refus();
      setErreur("L'effectif n'a pas pu être écrit.");
      setOccupe(false);
      return;
    }
    try {
      const { json } = await appelAdmin("/api/comptes/creer", { name });
      if (typeof json.error === "string") {
        haptique.refus();
        setErreur(json.error);
      } else {
        haptique.sceau();
        setPret({ name, user: String(json.user ?? ""), password: typeof json.password === "string" ? json.password : undefined, deja: !!json.deja, poste });
      }
    } catch {
      haptique.refus();
      setErreur("Serveur injoignable.");
    }
    setOccupe(false);
    onCree();
  }

  async function provisoire() {
    if (!pret) return;
    setOccupe(true);
    setErreur(null);
    const { json } = await appelAdmin("/api/comptes/reinitialiser", { name: pret.name });
    if (typeof json.error === "string") setErreur(json.error);
    else setPret({ ...pret, user: String(json.user ?? pret.user), password: String(json.password ?? ""), deja: false });
    setOccupe(false);
  }

  function copier() {
    if (!pret?.password) return;
    void navigator.clipboard?.writeText(texteDAcces(pret.name, pret.user, pret.password)).then(
      () => {
        haptique.sceau();
        setCopie(true);
      },
      () => {}
    );
  }

  const erreurVue = erreur && <p className="px-1 text-corps font-medium text-foreground">{erreur}</p>;

  if (pret)
    return (
      <Feuille
        open={open}
        onOpenChange={fermer}
        titre={pret.bola ? `${pret.bola} est dans la SFL` : `${pret.name} est prêt`}
        bas={pret.bola ? (
          <button type="button" onClick={() => fermer(false)} className="bouton-principal grid h-12 place-items-center text-lecture font-semibold">
            Fermer
          </button>
        ) : (
          <div className="flex gap-2">
            <button type="button" onClick={() => fermer(false)} className="bouton-secondaire grid h-12 flex-1 place-items-center text-lecture font-semibold">
              Fermer
            </button>
            {pret.password ? (
              <button type="button" onClick={copier} className="bouton-principal flex h-12 flex-[2] items-center justify-center gap-2 text-lecture font-semibold">
                {copie ? <Check className="size-4" strokeWidth={2} /> : <Copy className="size-4" strokeWidth={2} />}
                {copie ? "Copié" : "Copier pour l'envoyer"}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void provisoire()}
                disabled={occupe}
                className="bouton-principal flex h-12 flex-[2] items-center justify-center gap-2 text-lecture font-semibold disabled:opacity-60"
              >
                {occupe && <Loader2 className="size-4 animate-spin" />}
                Mot de passe provisoire
              </button>
            )}
          </div>
        )}
      >
        <div className="flex justify-center pt-1">
          <Tete nom={pret.name} cote={78} />
        </div>
        <div className={cn(SURFACE, "divide-y divide-border/60 overflow-hidden")}>
          <div className="flex min-h-12 items-center justify-between gap-3 px-4">
            <span className="text-lecture text-encre-3">Identifiant</span>
            <span className="font-mono text-lecture">{pret.user}</span>
          </div>
          {pret.password && (
            <div className="flex min-h-12 items-center justify-between gap-3 px-4">
              <span className="text-lecture text-encre-3">Mot de passe provisoire</span>
              <span className="font-mono text-lecture">{pret.password}</span>
            </div>
          )}
        </div>
        <p className="flex items-center gap-1.5 px-1 text-corps text-encre-3">
          <Check className="size-3.5" strokeWidth={2} /> {pret.poste} · dans l&apos;effectif{pret.bola ? " · avec son compte Bola" : pret.deja ? " · compte existant" : ""}
        </p>
        {erreurVue}
      </Feuille>
    );

  return (
    <Feuille
      open={open}
      onOpenChange={fermer}
      titre="Nouveau compte"
      bas={
        <button
          type="button"
          onClick={() => void creer()}
          disabled={!pretACreer}
          className="bouton-principal flex h-12 items-center justify-center gap-2 text-lecture font-semibold disabled:opacity-40"
        >
          {occupe && <Loader2 className="size-4 animate-spin" />}
          {lui ? "Faire entrer dans la SFL" : "Créer le compte"}
        </button>
      }
    >
      <div className={cn(SURFACE, "divide-y divide-border/60 overflow-hidden")}>
        <Champ libelle="Prénom">
          <input value={prenom} onChange={(e) => (setPrenom(e.target.value), setEntrant(null))} autoComplete="off" autoCapitalize="words" enterKeyHint="next" className={SAISIE} />
        </Champ>
        <Champ libelle="Nom">
          <input value={nom} onChange={(e) => (setNom(e.target.value), setEntrant(null))} autoComplete="off" autoCapitalize="words" enterKeyHint="done" className={SAISIE} />
        </Champ>
        {nomFinal && (
          <div className="flex min-h-12 items-center gap-3 px-4">
            <span className="w-20 shrink-0 text-lecture text-encre-3">Ligue</span>
            <span className="min-w-0 flex-1 truncate text-lecture font-medium">{nomFinal}</span>
          </div>
        )}
      </div>
      {proches.length > 0 && (
        <Liste titre="Déjà sur Bola">
          {proches.map(({ joueur }) => (
            <Ligne
              key={joueur.id}
              avant={<Tete nom={joueur.name} />}
              titre={nomComplet(joueur)}
              sous={ligneJoueurBola(joueur, new Date())}
              choisie={lui?.id === joueur.id}
              chevron={<Marque oui={lui?.id === joueur.id} />}
              onClick={() => choisir(joueur)}
            />
          ))}
          {homonyme && (
            <Ligne
              avant={
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-secondary text-encre-2">
                  <UserPlus className="size-4" strokeWidth={1.75} aria-hidden />
                </span>
              }
              titre="Quelqu'un d'autre"
              sous={sansNom ? "Ajoute son nom" : `Nouveau compte · ${nouveau}`}
              choisie={autre}
              chevron={<Marque oui={autre} />}
              onClick={() => {
                haptique.choix();
                setChoix(null);
                setEcartes(proches.filter((x) => x.sur).map((x) => x.joueur.id));
              }}
            />
          )}
        </Liste>
      )}
      {bola.echec && (
        <div className="flex items-center justify-between gap-3 px-1">
          <p className="text-corps font-medium text-foreground">Les comptes Bola n&apos;ont pas pu être lus.</p>
          <button type="button" onClick={() => void bola.relire()} className="bouton-secondaire h-9 shrink-0 px-3.5 text-corps font-semibold">
            Réessayer
          </button>
        </div>
      )}
      <div className="flex flex-col gap-2">
        <Rubrique>Poste</Rubrique>
        <SegmenteClair label="Poste" options={FAMILLES_POSTE.map((f) => ({ id: f, libelle: f }))} valeur={poste} onChange={(v) => setPoste(v)} />
      </div>
      {erreurVue}
    </Feuille>
  );
}
