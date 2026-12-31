// Un changement, comme au bord du terrain : la flèche verte entre, la rouge sort.

import { ArrowDown, ArrowUp } from "lucide-react";
import { cn } from "@/lib/utils";

const ROND = "grid size-5 shrink-0 place-items-center rounded-full text-white shadow-[0_0_0_1.5px_#0b0b0c]";

export const FlecheEntre = ({ className }: { className?: string }) => (
  <span aria-hidden className={cn(ROND, "bg-[#1fa055]", className)}>
    <ArrowUp className="size-3.5" strokeWidth={3} />
  </span>
);
export const FlecheSort = ({ className }: { className?: string }) => (
  <span aria-hidden className={cn(ROND, "bg-[#d9372c]", className)}>
    <ArrowDown className="size-3.5" strokeWidth={3} />
  </span>
);
