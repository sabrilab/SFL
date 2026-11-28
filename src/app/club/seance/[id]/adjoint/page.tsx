"use client";

// Le direct d'un match tel que le voit l'adjoint à qui l'entraîneur l'a
// partagé (components/sfl/club/direct.tsx, DirectAdjoint).

import { useParams } from "next/navigation";
import { DirectDuMatch } from "@/components/sfl/club/direct";

export default function DirectAdjointPage() {
  const { id } = useParams<{ id: string }>();
  return <DirectDuMatch key={id} id={id} apercuAdjoint />;
}
