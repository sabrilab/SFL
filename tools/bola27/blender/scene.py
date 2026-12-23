"""Les images du joueur de base : python scene.py <dossier>. Même cadre que l'image de Bola, de près, trois joueurs sur la même base, un tour."""
import sys
from joueur import *
D = sys.argv[1] + '/'
JOUEURS = [dict(), dict(peau='#cf9468', coiffure=meches, poil='#2a1b12', barbe=barbe), dict(peau='#6e432c', coiffure=ras, poil='#0f0b0a', barbe=barbe, iris='#3a2012')]
for i, v in enumerate(JOUEURS):
    vide(); studio(); base(**v); photo(f'{D}buste{i}.jpg', 17, large=.50, ech=64, cible=(0, 0, 1.555), taille=(1000, 1150))
    if i: continue
    bpy.ops.wm.save_as_mainfile(filepath=D + 'joueur-de-base.blend', compress=True)
    photo(D + 'affiche.jpg', 17, large=.82, ech=72, cible=(0, 0, 1.235), taille=(1080, 1920)); photo(D + 'visage.jpg', 10, large=.30, ech=72, cible=(.0, -.05, 1.655), taille=(1200, 1200)); photo(D + 'profil.jpg', 85, large=.42, ech=48, cible=(0, 0, 1.60), taille=(1000, 1150))
    for k in range(20): photo(f'{D}tour{k:02}.jpg', k * 18, large=1.10, ech=20, cible=(0, 0, .93), taille=(420, 780), focale=110)
