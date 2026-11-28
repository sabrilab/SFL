"use client";

// La vidéo d'un match (Bola Club), calée sur son direct : chaque action
// devient un moment de la vidéo (components/sfl/club/video-match.tsx).

import { useParams } from "next/navigation";
import { VideoDuMatch } from "@/components/sfl/club/video-match";

export default function VideoClubPage() {
  const { id } = useParams<{ id: string }>();
  return <VideoDuMatch key={id} id={id} />;
}
