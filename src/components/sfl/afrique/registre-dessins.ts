// Les dessins des nations : le motif de chaque skin (<nation>.tsx) et son
// totem (totems/<nation>.tsx). Lourd (~900 Ko de tracés) : jamais importé
// directement par l'app, seulement chargé à la demande par dessins.ts, au
// premier motif de nation affiché. Les données (matières, noms, poses) sont
// dans donnees.ts, que tools/afrique-donnees.ts régénère depuis ces fichiers.

import type { CodeNation } from "@/lib/sfl/pack-afrique";
import type { SkinNation, TotemNation } from "./types";
import afriqueDuSud from "./afrique-du-sud";
import algerie from "./algerie";
import cameroun from "./cameroun";
import coteDIvoire from "./cote-d-ivoire";
import egypte from "./egypte";
import kenya from "./kenya";
import mali from "./mali";
import maroc from "./maroc";
import nigeria from "./nigeria";
import ouganda from "./ouganda";
import senegal from "./senegal";
import tanzanie from "./tanzanie";
import { TOTEMS } from "./totems";

/** Les skins complets (données et motif), une ligne par nation. */
export const SKINS_COMPLETS: Record<CodeNation, SkinNation> = {
  ke: kenya,
  ug: ouganda,
  tz: tanzanie,
  ma: maroc,
  sn: senegal,
  ci: coteDIvoire,
  ng: nigeria,
  eg: egypte,
  dz: algerie,
  cm: cameroun,
  ml: mali,
  za: afriqueDuSud,
};

export { TOTEMS };

export const MOTIFS = Object.fromEntries(Object.entries(SKINS_COMPLETS).map(([id, s]) => [id, s.Motif])) as Record<CodeNation, SkinNation["Motif"]>;
export const DESSINS = Object.fromEntries(Object.entries(TOTEMS).map(([id, t]) => [id, t.Dessin])) as Record<CodeNation, TotemNation["Dessin"]>;
