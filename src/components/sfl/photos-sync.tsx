"use client";

// Les photos de la ligue, tenues à jour : la liste est relue au lancement et
// à chaque retour sur l'app, et la photo du joueur connecté restée sur cet
// appareil (posée hors ligne, ou avant le partage) part à la ligue. Même
// chose pour le badge choisi pour la carte (lib/sfl/badges-choisis), pour ce
// qu'il porte sur sa carte depuis la passe (lib/sfl/habillages-choisis), et pour
// les noms et pseudos confirmés (lib/sfl/identites), et pour la ville de
// chacun sur la Map (lib/sfl/villes), posée d'office d'après la connexion
// tant que le joueur n'en a pas donné. Et qui suit qui, et les félicitations
// des Actus (lib/sfl/suivis, lib/sfl/felicitations). Et les arbitres, leurs
// matchs et leurs notes (lib/sfl/arbitres).

import { useEffect } from "react";
import { useSession } from "@/hooks/use-session";
import { envoyerBadgeEnAttente, rafraichirBadges } from "@/lib/sfl/badges-choisis";
import { envoyerHabillageEnAttente, rafraichirHabillages } from "@/lib/sfl/habillages-choisis";
import { rafraichirIdentites } from "@/lib/sfl/identites";
import { rafraichirFelicitations } from "@/lib/sfl/felicitations";
import { envoyerPhotosEnAttente, rafraichirPhotos } from "@/lib/sfl/photos";
import { rafraichirSuivis } from "@/lib/sfl/suivis";
import { rafraichirArbitres } from "@/lib/sfl/arbitres";
import { rafraichirCartesRole } from "@/lib/sfl/cartes-role";
import { rafraichirNonJoueurs } from "@/lib/sfl/non-joueurs";
import { REFUS_EVENT } from "@/lib/sfl/saisie/store";
import { libelleEcart, type Ecart } from "@/lib/sfl/saisie/integrite";
import { haptique } from "@/lib/sfl/haptique";
import { toast } from "sonner";
import { poserVilleDevinee, rafraichirVilles } from "@/lib/sfl/villes";

export function PhotosSync() {
  const session = useSession();
  const nom = session?.server ? session.name : null;

  // Une écriture de la saison refusée (saisie/integrite.ts) : l'objet en
  // cause, en quelques mots, et rien n'est parti.
  useEffect(() => {
    const refus = (e: Event) => {
      const ecarts = (e as CustomEvent<Ecart[]>).detail ?? [];
      haptique.refus();
      toast(ecarts.map(libelleEcart).join(" · ") || "Refusé", { id: "saisie-refus" });
    };
    window.addEventListener(REFUS_EVENT, refus);
    return () => window.removeEventListener(REFUS_EVENT, refus);
  }, []);

  useEffect(() => {
    void rafraichirPhotos();
    void rafraichirBadges();
    void rafraichirHabillages();
    void rafraichirIdentites();
    void rafraichirVilles();
    void rafraichirSuivis();
    void rafraichirFelicitations();
    void rafraichirArbitres();
    void rafraichirCartesRole();
    void rafraichirNonJoueurs();
    // Au retour sur l'app : neuf lectures d'un coup (dont la liste des
    // photos, ~110 ms côté base). Un aller-retour de quelques secondes vers
    // une autre app ne les relance plus : il faut 30 s d'absence.
    let parti = 0;
    const auRetour = () => {
      if (document.visibilityState !== "visible") {
        parti = Date.now();
        return;
      }
      if (Date.now() - parti < 30_000) return;
      void rafraichirPhotos();
      void rafraichirBadges();
      void rafraichirHabillages();
      void rafraichirIdentites();
      void rafraichirVilles();
      void rafraichirSuivis();
      void rafraichirFelicitations();
      void rafraichirArbitres();
      void rafraichirCartesRole();
      void rafraichirNonJoueurs();
    };
    document.addEventListener("visibilitychange", auRetour);
    return () => document.removeEventListener("visibilitychange", auRetour);
  }, []);

  useEffect(() => {
    if (!nom) return;
    void envoyerPhotosEnAttente(nom);
    void envoyerBadgeEnAttente(nom);
    void envoyerHabillageEnAttente(nom);
    // Pas encore de ville sur la Map : celle que devine la connexion.
    void rafraichirVilles().then(() => poserVilleDevinee(nom));
  }, [nom]);

  return null;
}
