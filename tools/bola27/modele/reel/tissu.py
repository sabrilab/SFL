"""Un tissu qui tombe sur le vrai corps, simulé dans Blender (bpy) : le short, le maillot.
    tomber(points, triangles, corps, accroche, images…) → points posés (mêmes indices), normales"""
import numpy as np, bpy
def souder(v, t, e=1e-4):
    _, i, r = np.unique(np.round(v / e).astype(np.int64), axis=0, return_index=True, return_inverse=True); r = r.ravel(); T = r[t]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; return v[i], T, r
def diviser(v, t, W=None):
    """Chaque triangle en quatre ; les points d'origine gardent leur numéro."""
    A = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); u, r = np.unique(A, axis=0, return_inverse=True); r = r.ravel() + len(v); n = len(t); a, b, c = r[:n], r[n:2 * n], r[2 * n:]
    T = np.concatenate([np.stack([t[:, 0], a, c], 1), np.stack([a, t[:, 1], b], 1), np.stack([c, b, t[:, 2]], 1), np.stack([a, b, c], 1)]); f = lambda X: np.concatenate([X, X[u].mean(1)]); return (f(v), T) if W is None else (f(v), T, f(W))
def voisins(t, n):
    import scipy.sparse as sp
    e = np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]); M = sp.coo_matrix((np.ones(2 * len(e)), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), (n, n)).tocsr(); M.data[:] = 1; return sp.diags(1 / np.maximum(1, np.asarray(M.sum(1)).ravel())) @ M
def bords(t):
    e = np.sort(np.concatenate([t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]), 1); u, c = np.unique(e, axis=0, return_counts=True); return np.unique(u[c == 1])
def normales(v, t):
    f = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); n = np.zeros_like(v)
    for k in range(3): np.add.at(n, t[:, k], f)
    return n / np.maximum(1e-12, np.linalg.norm(n, axis=1, keepdims=True))
B = lambda p: np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1); J = lambda p: np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1)
def maille(nom, v, t):
    m = bpy.data.meshes.new(nom); m.from_pydata(B(v).tolist(), [], t.tolist()); m.update(); o = bpy.data.objects.new(nom, m); bpy.context.scene.collection.objects.link(o); return o
def tomber(v, t, corps, tenir, images=50, marge=.003, masse=.2, tension=12, pli=.25, ample=0., frein=6, qualite=8, gravite=1., depart=None, propre=False, air=1., clef=None):
    """v, t : le tissu à sa taille cousue ; corps : (points, triangles) ; tenir : 0 libre … 1 cousu ; depart : la forme de départ, si elle n'est pas la forme cousue"""
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.frame_start = 1; sc.frame_end = images; sc.gravity = (0, 0, -9.81 * gravite)
    for k, (cv, ct) in enumerate(corps):
        c = maille(f'corps{k}', cv, ct); c.modifiers.new('c', 'COLLISION'); q = c.collision; q.thickness_outer = marge; q.thickness_inner = .02; q.cloth_friction = 4; q.damping = .6; q.use_culling = True
    o = maille('tissu', v if depart is None else depart, t); g = o.vertex_groups.new(name='tenir')
    for i in np.nonzero(tenir > .004)[0]: g.add([int(i)], float(tenir[i]), 'REPLACE')
    if depart is not None: o.shape_key_add(name='Basis'); k = o.shape_key_add(name='cousu'); k.data.foreach_set('co', B(v).astype('f4').ravel()); k.value = 0
    m = o.modifiers.new('tissu', 'CLOTH'); s = m.settings; s.quality = qualite; s.mass = masse; s.tension_stiffness = s.compression_stiffness = tension; s.shear_stiffness = tension * .6; s.bending_stiffness = pli; s.tension_damping = s.compression_damping = s.shear_damping = frein; s.bending_damping = .5; s.air_damping = air
    s.vertex_group_mass = 'tenir'; s.pin_stiffness = 1.; s.shrink_min = -ample
    if depart is not None: s.rest_shape_key = o.data.shape_keys.key_blocks['cousu']
    c = m.collision_settings; c.use_collision = True; c.distance_min = marge; c.collision_quality = 3; c.use_self_collision = propre; c.self_distance_min = .003; c.friction = 4
    m.point_cache.frame_start = 1; m.point_cache.frame_end = images
    for f in range(1, images + 1): sc.frame_set(f)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); r = np.empty(len(e.vertices) * 3); e.vertices.foreach_get('co', r); return J(r.reshape(-1, 3))
