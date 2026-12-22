# Les bustes des affiches de match

Chaque joueur détouré, aux deux maillots, recalé sur son visage : `public/sfl/bustes/<noirs|blancs>/<hex du nom>.webp`
(et `-s.webp`, la petite). Ils servent à `src/components/sfl/matchs/affiches.tsx`. Un joueur absent de
`src/lib/sfl/bustes.ts` est une silhouette.

Ajouter ou refaire un joueur (sa photo de carte a changé, il est nouveau) :

```bash
npx tsx tools/bustes/maillots.ts /tmp/bustes "Prénom Nom"                                   # photo + les deux maillots
python3 -I tools/bustes/bustes.py /tmp/bustes <modeles> public/sfl/bustes 0/1 "Prénom Nom"   # détourage + visage
npx tsx tools/affiches-check.ts                                                              # après l'avoir ajouté à bustes.ts
```

`<modeles>` contient, à télécharger hors du dépôt : `isnet.onnx` (isnet-general-use) et `hs.onnx` (u2net_human_seg),
des publications de rembg ; `fl.task` (face_landmarker, MediaPipe). Python : `mediapipe`, `onnxruntime`, `pillow`, `numpy`.

Regarder le résultat sur les deux fonds : les exceptions (cheveux devant un drapeau, tache de maillot) sont en tête de `bustes.py`.
