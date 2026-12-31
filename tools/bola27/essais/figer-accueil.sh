# (31/12) Deux photos de l'accueil prises au même souffle. Le joueur respire et se balance : deux versions photographiées à deux instants différents
# n'ont pas le même coude ni la même épaule, et un jury juge la respiration. Ce script change une version d'ESSAI déjà construite (jamais celle que
# l'on met en ligne) : la pose s'y arrête à l'instant window.__t, que la capture pose avant de charger la page (addInitScript('window.__t = 11.3')).
#
#   bash tools/bola27/essais/figer-accueil.sh <dossier construit>…
for d in "$@"; do f=$(grep -lE "/4\.3\)" "$d"/bola27/match-*.js); sed -i -E 's/([a-zA-Z_$]+)\+=Math\.min\(([a-zA-Z_$]+),\.1\);let ([a-zA-Z_$]+)=/\1=globalThis.__t??\1+Math.min(\2,.1);let \3=/' "$f"; echo "$d : $(grep -c 'globalThis.__t??' "$f") pose figée"; done
