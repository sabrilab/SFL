"use client";

// Les fenêtres qui s'ouvrent d'elles-mêmes après l'accueil (layout.tsx,
// dans ApresAccueil) : la cérémonie des nouvelles cartes, les nouveaux
// badges, les invitations, l'écran et le bandeau Bola Plus. Rien d'elles ne
// s'affiche au premier rendu (elles attendent la session, la saison, le
// splash, puis un délai) : leur code arrive donc juste après la page, dans
// son propre fichier, au lieu de peser sur le premier chargement de chaque
// écran (three.js des badges, les cartes en grand, les annonces : ~300 Ko
// compressés de moins avant de pouvoir toucher l'app). Même comportement,
// mêmes écrans.

import dynamic from "next/dynamic";

export const NouvellesCartes = dynamic(() => import("@/components/sfl/nouvelle-carte").then((m) => m.NouvellesCartes), { ssr: false });
export const NouveauxBadges = dynamic(() => import("@/components/sfl/vitrine").then((m) => m.NouveauxBadges), { ssr: false });
export const InvitationCarte = dynamic(() => import("@/components/sfl/invitation-carte").then((m) => m.InvitationCarte), { ssr: false });
export const OuvertureBolaPlus = dynamic(() => import("@/components/sfl/bola-plus-rappels").then((m) => m.OuvertureBolaPlus), { ssr: false });
export const BandeauBolaPlus = dynamic(() => import("@/components/sfl/bola-plus-rappels").then((m) => m.BandeauBolaPlus), { ssr: false });
