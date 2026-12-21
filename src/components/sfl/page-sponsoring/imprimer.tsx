"use client";

// Le bouton « Enregistrer en PDF » de la plaquette de sponsoring
// (page-sponsoring.tsx) : la boîte d'impression du navigateur, où l'on choisit
// « Enregistrer au format PDF ». La mise en page imprimée est dans
// page-sponsoring.css (@media print).

export function Imprimer({ texte }: { texte: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex h-12 items-center rounded-full bg-[#f3faf1] px-6 text-[15px] font-semibold text-[#0f2618] transition-opacity active:opacity-70"
    >
      {texte}
    </button>
  );
}
