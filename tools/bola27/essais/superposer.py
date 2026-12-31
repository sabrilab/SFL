"""L'accueil superposé à l'image de Bola, à la même échelle (31/12/2026) : ce qui n'est pas à sa place se voit au premier coup d'œil, là où les juges disaient « raide » ou « tassé ».
   python3 tools/bola27/essais/superposer.py <image.jpeg> <sortie.png> <photo.png…>      (Pillow)
   L'image : /mnt/project-files/bola27-corps/references/objectif-29-12.jpeg (jamais dans le dépôt). Les photos : l'accueil couché, 844 × 390 à 3 pixels par point, le joueur figé (figer-accueil.sh).
   De gauche à droite : l'image ; puis, pour chaque photo, la photo et le mélange des deux. Repères : le milieu du bas de la chaussure d'appui, et la hauteur jusqu'au creux du col."""
import sys
from PIL import Image
IMAGE, PHOTO, ECHELLE, Z = (155, 967), (451, 1049.6), 1.018, 1.5  # le même point du pied sur l'image et sur la photo ; pixels de la photo pour un pixel de l'image ; agrandissement
L, H, X0, Y0 = 330, 950, 70, 907  # le cadre, en pixels de l'image : sa taille, et ce qu'il prend à gauche et au-dessus du repère
def cadrer(im, c, s): return im.transform((int(L * Z), int(H * Z)), Image.EXTENT, (c[0] - X0 * s, c[1] - Y0 * s, c[0] + (L - X0) * s, c[1] + (H - Y0) * s), Image.BICUBIC)
if __name__ == '__main__':
    R = cadrer(Image.open(sys.argv[1]).convert('RGB'), IMAGE, 1); V = [R]
    for f in sys.argv[3:]: A = cadrer(Image.open(f).convert('RGB'), PHOTO, ECHELLE); V += [A, Image.blend(R, A, .5)]
    o = Image.new('RGB', (sum(i.width + 6 for i in V), R.height)); x = 0
    for i in V: o.paste(i, (x, 0)); x += i.width + 6
    o.save(sys.argv[2])
