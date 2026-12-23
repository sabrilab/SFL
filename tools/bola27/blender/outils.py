"""Blender en Python (bpy), sans fenêtre : ce que partagent les scènes du joueur de base (23/12/2026, Bola : « le faire avec
Blender version Python […] dans le cloud »). Repères : Blender, z vers le haut, le joueur regarde −y, sa gauche vers +x, 1 = 1 m ;
le jeu, y vers le haut, il regarde +z."""
import bpy, bmesh, math, numpy as np
from mathutils import Vector

def jeu(P):  # du jeu à Blender
    P = np.asarray(P, float); return np.stack([P[..., 0], -P[..., 2], P[..., 1]], -1)
def versJeu(P):
    P = np.asarray(P, float); return np.stack([P[..., 0], P[..., 2], -P[..., 1]], -1)

def vide():
    bpy.ops.wm.read_factory_settings(use_empty=True); return bpy.context.scene

def objet(nom, V, F, lisse=True):
    m = bpy.data.meshes.new(nom); m.from_pydata([tuple(v) for v in V], [], [tuple(int(i) for i in f) for f in F]); m.update()
    o = bpy.data.objects.new(nom, m); bpy.context.scene.collection.objects.link(o)
    if lisse: m.polygons.foreach_set('use_smooth', [True] * len(m.polygons))
    return o
def points(o):
    a = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', a); return a.reshape(-1, 3)
def poser(o, P):
    o.data.vertices.foreach_set('co', np.asarray(P).ravel()); o.data.update()
def actif(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
def appliquer(o):
    """Tous les modificateurs, appliqués."""
    d = bpy.context.evaluated_depsgraph_get(); m = bpy.data.meshes.new_from_object(o.evaluated_get(d)); o.modifiers.clear(); o.data = m; return o
def subdiviser(o, n):
    m = o.modifiers.new('sub', 'SUBSURF'); m.levels = m.render_levels = n; return m

def noeud(nt, genre, **v):
    n = nt.nodes.new(genre)
    for k, x in v.items():
        if k in n.inputs: n.inputs[k].default_value = x
        else: setattr(n, k, x)
    return n
def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]; return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c) + (1.,)
def matiere(nom, couleur, rugueux=.5, sss=0., **plus):
    m = bpy.data.materials.new(nom); m.use_nodes = True; p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = lin(couleur) if isinstance(couleur, str) else couleur; p.inputs['Roughness'].default_value = rugueux
    if sss: p.inputs['Subsurface Weight'].default_value = sss; p.inputs['Subsurface Radius'].default_value = (1., .35, .2); p.inputs['Subsurface Scale'].default_value = .009
    for k, v in plus.items(): p.inputs[k.replace('_', ' ')].default_value = v
    return m

def halo(nt, fond):
    """Le bleu, plus clair derrière le joueur."""
    c = noeud(nt, 'ShaderNodeTexCoord'); v = noeud(nt, 'ShaderNodeVectorMath', operation='DISTANCE'); v.inputs[1].default_value = (.5, .55, 0); r = noeud(nt, 'ShaderNodeValToRGB'); nt.links.new(c.outputs['Window'], v.inputs[0]); nt.links.new(v.outputs['Value'], r.inputs[0])
    e = r.color_ramp.elements; e[0].color = lin('#1272dc'); e[1].position = .75; e[1].color = lin('#0a36a4'); return r.outputs[0]
def studio(fond='#0a6fd6'):
    """Le fond bleu et les lampes de ses images : une clé chaude devant à gauche, un contre-jour froid de chaque côté."""
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.use_denoising = True; s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = lin('#9fb6d8'); b.inputs[1].default_value = .30
    # le fond n'éclaire pas : il n'est vu que de la caméra
    nt = w.node_tree; lp = noeud(nt, 'ShaderNodeLightPath'); f = noeud(nt, 'ShaderNodeBackground', Strength=1.); nt.links.new(halo(nt, fond), f.inputs[0]); mx = noeud(nt, 'ShaderNodeMixShader')
    nt.links.new(lp.outputs['Is Camera Ray'], mx.inputs[0]); nt.links.new(b.outputs[0], mx.inputs[1]); nt.links.new(f.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], nt.nodes['World Output'].inputs[0])
    def lampe(p, cible, watts, taille, c):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = watts; l.size = taille; l.color = c; o = bpy.data.objects.new('l', l); s.collection.objects.link(o); o.location = p
        o.rotation_euler = (Vector(cible) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); return o
    lampe((-1.7, -2.4, 2.9), (0, 0, 1.4), 150, .9, (1, .87, .74)); lampe((2.4, -1.8, 1.9), (0, 0, 1.3), 16, 1.8, (.86, .92, 1))
    lampe((1.9, 1.9, 2.5), (0, 0, 1.45), 150, .8, (.74, .86, 1)); lampe((-2.1, 1.7, 2.3), (0, 0, 1.4), 130, .8, (1, .90, .80))

def photo(fichier, angle, cible=(0, 0, 1.62), large=.36, taille=(700, 800), ech=48, haut=0., focale=85):
    s = bpy.context.scene; c = bpy.data.objects.get('cam')
    if not c: c = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(c); s.camera = c
    c.data.lens = focale; c.data.sensor_width = 36; c.data.sensor_fit = 'HORIZONTAL'; d = large * focale / 36; a = math.radians(angle); h = math.radians(haut)
    p = Vector(cible) + Vector((math.sin(a) * math.cos(h), -math.cos(a) * math.cos(h), math.sin(h))) * d; c.location = p; c.rotation_euler = (Vector(cible) - p).to_track_quat('-Z', 'Y').to_euler()
    s.render.resolution_x, s.render.resolution_y = taille; s.cycles.samples = ech; s.render.image_settings.file_format = 'JPEG'; s.render.image_settings.quality = 92; s.render.filepath = fichier; bpy.ops.render.render(write_still=True)

def kit(piece, base='/home/user/SFL/public/jeu/tetes/'):
    """Une pièce de la tête du kit (Quaternius, CC0, déjà dans le jeu), recousue : sommets (jeu), triangles."""
    import json
    b = open(base + 'kit.bin', 'rb').read(); d = json.load(open(base + 'kit.json'))['pieces'][piece]
    P = np.frombuffer(b, '<f4', d['n'] * 3, d['p']).reshape(-1, 3).astype(float); X = np.frombuffer(b, '<u2', d['i'], d['ix']).reshape(-1, 3)
    _, u, inv = np.unique(np.round(P * 2e4).astype(int), axis=0, return_index=True, return_inverse=True); X = inv.ravel()[X]
    X = X[(X[:, 0] != X[:, 1]) & (X[:, 1] != X[:, 2]) & (X[:, 0] != X[:, 2])]; return P[u], X
