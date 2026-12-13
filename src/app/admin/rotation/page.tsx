import type { Metadata } from "next";
import { PageRotation } from "@/components/sfl/admin/rotation/page-rotation";

export const metadata: Metadata = { title: "Admin · Rotation à 3 équipes" };

// La rotation à trois équipes sur un terrain (13/12/2026) : chrono de 5 min,
// 2 buts ou la fin du temps, le changement d'équipe et la feuille.
export default function RotationPage() {
  return <PageRotation />;
}
