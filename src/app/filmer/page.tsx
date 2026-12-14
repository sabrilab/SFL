"use client";

// Filmer : la caméra à filtres (components/sfl/filmer/filmer.tsx), rendue
// seulement dans le navigateur (caméra, canvas, document.body).

import dynamic from "next/dynamic";

const Filmer = dynamic(() => import("@/components/sfl/filmer/filmer").then((m) => m.Filmer), { ssr: false });

export default function FilmerPage() {
  return <Filmer />;
}
