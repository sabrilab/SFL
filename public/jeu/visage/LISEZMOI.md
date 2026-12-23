Le lecteur de visage de « Ton joueur » : MediaPipe Face Landmarker (Google), licence Apache 2.0 (LICENSE.txt).
Accord de Bola le 23/12/2026. Fichiers d'origine, non modifiés (sauf le lien de carte des sources) :
- vision_bundle.js (vision_bundle.mjs, renommé), vision_wasm_internal.js/.wasm : paquet npm @mediapipe/tasks-vision 1.5.0
- visage.task : modèle face_landmarker float16 version 1 (storage.googleapis.com/mediapipe-models)
Chargés seulement quand on donne une photo (src/lib/jeu/lecteur-visage.js). La photo ne quitte pas l'appareil.
