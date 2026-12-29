import struct,json,numpy as np
TYPES = ((np.uint16, 3, 'n'), (np.int8, 3, 'n'), (np.uint8, 1, 'n'), (np.uint8, 4, 'n'), (np.uint8, 4, 'n'), (np.uint16, 3, 't'))
cale = lambda x: x + (-x % 4)
def lire(p):
    d = open(p, 'rb').read(); h = struct.unpack('<I', d[:4])[0]; E = json.loads(d[4:4 + h]); o = 4 + h; R = {}
    for k, e in E.items():
        B = []
        for T, m, q in TYPES: s = m * e[q] * np.dtype(T).itemsize; B.append(np.frombuffer(d[o:o + s], T).reshape(-1, m)); o += cale(s)
        R[k] = B
    return E, R
def ecrire(p, E, R):
    j = json.dumps(E, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); s = struct.pack('<I', len(j)) + j
    for k in E:
        for (T, _, _), a in zip(TYPES, R[k]): b = np.ascontiguousarray(a, T).tobytes(); s += b + b'\0' * (-len(b) % 4)
    open(p, 'wb').write(s); return len(s)
def pos(E,R,k): e=E[k]; return R[k][0]/65535*np.array(e['b'])+e['a']
