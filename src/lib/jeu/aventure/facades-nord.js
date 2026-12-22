// Les façades du Nord, au pixel (22/12/2026, Ilyes : « vraiment, tu regardes la gueule du bâtiment, les façades »).
//
// Trois morceaux de GLSL que facades.js met à leur place dans sa matière, quand la ville est du Nord :
//   OUTILS    la lecture des goûts (gouts.js : une texture de 256 maisons types), la brique des maisons, son soubassement
//   MAISON    la façade d'une maison, sur la rue et sur cour : baies, tours de baies, volets roulants, porte, garage, vitrine,
//             cordon, frise, soubassement
//   TOITS     la couverture : tuiles, ardoises, zinc, gravier, dans la teinte lue sur la photo aérienne
//   BOUTIQUE  une devanture : l'enseigne, le coffre du rideau, les vitres, leurs affiches, et la salle derrière, selon le métier
//   RELIEFS   ce que couture.js pose en avant des murs (corniches, appuis, marches, gouttières, souches) et ce qui ferme les
//             cours (murets, haies, plaques de béton, portails)
//
// Les nombres (hauteurs, travées) sont ceux de gouts.js (etages, demiBaie) : les appuis en relief tombent juste sur les baies.

/** Un toit. Ses mesures viennent avec lui : vF.x et vH.w, où l'on est dans son rectangle (le long, en travers) ; vK, la taille de ce rectangle ; vH.x, son angle ; vH.z, où passe le faîte. */
export const TOITS = `
        float ic = floor(vG.x * .25 + .01), so = vG.y, plat = step(.97, N0.y), k = 1. - smoothstep(16., 60., dist); vec4 tt = gout(ic + (so < .5 ? 32. : 0.), 10); int ma = so > 3.5 ? 2 : int(tt.a * 255. + .5); vec3 t = so > 3.5 ? vec3(.20, .21, .22) : tt.rgb;
        vec2 loc = vec2(vF.x, vH.w), dims = vec2(vK.x + vK.y * 256., vK.z + vK.w * 256.) * .1, q; float bord = 9., an = vH.x * .02454369;
        if (dims.x > .5) { vec2 e = min(loc, dims - loc); bord = min(e.x, e.y); }
        if (plat > .5) { T0 = vec3(cos(an), 0., sin(an)); B0 = vec3(-T0.z, 0., T0.x); q = loc; }
        else { vec2 dn = normalize(N0.xz); T0 = vec3(-dn.y, 0., dn.x); B0 = normalize(cross(T0, N0)); q = vec2(dot(vMo.xz, T0.xz), dot(vMo.xz, dn) / max(N0.y, .2)); }
        float px = fwidth(q.x) + fwidth(q.y), net = 1. - smoothstep(.02, .10, px), mi = 1. - smoothstep(.10, .34, px); vec4 n1 = texture2D(tBruit, q / 2.3 + a * 7.), n2 = texture2D(tBruit, q / 8.7 + a * 3.); float age = h1(a * 13.7);
        if (ma == 0) { // la tuile : son galbe, l'ombre du rang du dessus, les plus cuites
          vec2 g = q / vec2(.215, .33), i = floor(g), f = fract(g); float h = h2(i + a * 31.);
          c = t * mix(1., .78 + .44 * h, net) * (1. + (n1.g - .5) * .34 + (n2.r - .5) * .22); c *= 1. - .34 * net * smoothstep(.70, 1., .5 - .5 * sin(f.x * 6.283)); c *= 1. - mix(.10 * mi, .56, net) * smoothstep(.70, 1., f.y);
          gBo = vec2(cos(f.x * 6.283) * .58 * net, -.20 * net); c = mix(c, vec3(.075, .080, .050), smoothstep(.62, .84, n2.g + (n1.r - .5) * .3) * (.20 + .55 * age));
        } else if (ma == 1) { // l'ardoise : posée en quinconce, chacune renvoie le ciel à sa façon
          vec2 g = q / vec2(.27, .19); g.x += mod(floor(g.y), 2.) * .5; vec2 i = floor(g), f = fract(g); float h = h2(i + a * 31.);
          c = t * mix(1., .76 + .48 * h, net) * (1. + (n1.g - .5) * .26 + (n2.r - .5) * .16); c *= 1. - .45 * net * (1. - smoothstep(.02, .06, min(f.x, 1. - f.x))); c *= 1. - mix(.08 * mi, .50, net) * smoothstep(.80, 1., f.y);
          gBo = vec2((h - .5) * .16, -.12 + (fract(h * 7.) - .5) * .12) * net; c = mix(c, vec3(.085, .092, .055), smoothstep(.66, .86, n2.g + (n1.r - .5) * .3) * .6 * age);
        } else if (ma == 2) { // le zinc : de longues feuilles debout, un ourlet entre deux
          vec2 z = plat > .5 && dims.x < dims.y ? q.yx : q; float s = (.5 - abs(fract(z.x / .62) - .5)) * .62, o = 1. - smoothstep(.012, .012 + max(.014, px * .7), s), i = floor(z.x / .62 + .5);
          c = t * (.92 + .16 * h1(i * 1.7 + a * 9.) * mi) * (1. + (texture2D(tBruit, z / vec2(1.1, 7.) + a).g - .5) * .30 + (n2.g - .5) * .22); c *= 1. + (o * .36 - (1. - smoothstep(.03, .09, s)) * (1. - o) * .22) * mix(.35, 1., net); c *= 1. - .22 * mi * (1. - smoothstep(.012, .03, abs(fract(z.y / 3.1 + h1(i)) - .5) * 3.1));
        } else if (ma == 3) { // le gravier : son grain, des flaques, un bord de ciment
          c = t * (.80 + .40 * mix(.5, texture2D(tBruit, q / .37).r, net)) * (1. + (n1.g - .5) * .26 + (n2.g - .5) * .30); c *= 1. - .24 * smoothstep(.60, .70, n2.r); gBo = (n1.ra - .5) * .22 * k;
        } else if (ma == 4) { // le bitume : des lés d'un mètre, collés l'un sur l'autre
          vec2 z = dims.x < dims.y ? q.yx : q; float s = (.5 - abs(fract(z.y) - .5)); c = t * (.90 + .20 * h1(floor(z.y) + a * 9.)) * (1. + (n1.g - .5) * .30 + (n2.g - .5) * .30); c *= 1. - .30 * mi * (1. - smoothstep(.02, .02 + max(.02, px), s)); c = mix(c, vec3(.16, .155, .14), smoothstep(.64, .74, n2.r) * .35);
        } else if (ma == 5) { // la tôle claire et la membrane : des nervures, ce que la pluie y laisse
          vec2 z = dims.x < dims.y ? q.yx : q; float s = abs(fract(z.x / .33) - .5); c = t * (1. - .16 * net * smoothstep(.30, .42, s)) * (1. + (n2.g - .5) * .16); c = mix(c, vec3(.17, .165, .14), smoothstep(.52, .82, texture2D(tBruit, z / vec2(1.7, 9.) + a).g) * .34); gBo.x = (fract(z.x / .33) - .5) * .4 * net * step(.30, s);
        } else { c = t * (.70 + .60 * mix(.5, n1.r, k)) * (1. + (n2.g - .5) * .5); c = mix(c, vec3(.17, .13, .075), smoothstep(.55, .75, n2.r) * .5); gBo = (n1.ra - .5) * .5 * k; } // un toit planté
        if (plat < .5) {
          float r = vH.z > .5 ? abs(loc.y - vH.z / 255. * dims.y) : 9., fa = 1. - smoothstep(.15, .15 + max(.02, px), r); // le faîte : une file de tuiles rondes, scellées au mortier
          if (fa > .001) { float s = fract(loc.x / .38); vec3 cf = (ma == 0 ? t * 1.06 : vec3(.17, .175, .18)) * (.88 + .24 * h1(floor(loc.x / .38) + a)); cf *= 1. - .40 * net * smoothstep(.86, 1., s); c = mix(c, cf, fa); gBo *= 1. - fa; c = mix(c, vec3(.33, .315, .29), bande(r, .13, .17, .01) * net * .6); }
          c = mix(c, vec3(.27, .28, .29), bande(vF.y, vF.w - .04, vF.w + .09, .02) * k);
        } else if (dims.x > .5) {
          float re = 1. - smoothstep(.20, .20 + max(.02, px), bord); c = mix(c * (1. - .30 * (1. - smoothstep(.20, .62, bord))), mix(vec3(.30, .295, .28), vec3(.21, .22, .23), step(.5, age)) * (.9 + .2 * n1.g), re); gBo *= 1. - re; // l'acrotère, et son ombre
          // les jours du toit : une verrière sur l'annexe, des lanterneaux sur les grands
          float aire = dims.x * dims.y; vec2 p = vec2(9.), d = vec2(.52, .80); float g = a;
          if (aire < 80.) { if (h1(a * 17.3) < .62 && min(dims.x, dims.y) > 2.4) { p = loc - dims * .5 - (vec2(h1(a * 3.1), h1(a * 5.3)) - .5) * max(dims - 2.6, 0.) * .7; if (h1(a * 7.7) < .3) d = vec2(.85, 1.1); } }
          else if (h1(a * 5.1) < .58) { vec2 m = vec2(7.2, 6.), nb = max(floor(dims / m), 1.), e = dims / nb, i = floor(loc / e); g = h2(i + a * 7.); d = vec2(.62); if (g < .72 && bord > .9) p = (fract(loc / e) - .5) * e; }
          float cad = bt(p, d + .09, max(.012, px * .5)), ve = bt(p, d, max(.010, px * .5)); if (cad > .001) { c = mix(c, vec3(.42, .42, .41), cad); gBo *= 1. - cad; vec3 rv = cielVers(vec3(reflect(V, N0).x, abs(reflect(V, N0).y) + .02, reflect(V, N0).z)); c = mix(c, vec3(.050, .062, .068), ve); gEm += ve * (rv * .34 + lampeDe(fract(g * 9.)) * uFenetres * step(fract(g * 31.), .4) * .7); c = mix(c, vec3(.36), ve * net * (1. - smoothstep(.015, .03, abs(p.x)))); }
          c *= 1. - .38 * (bt(p - vec2(.10, .14), d + .12, .10) - cad) * step(.001, bt(p - vec2(.10, .14), d + .12, .10) - cad);
        }`;
/** La salle d'un commerce, vue à travers la vitre. m : son métier (l'ordre des enseignes, facades.js) ; g : le point de la vitre, depuis 1,40 m du sol ; v : le regard, z vers le dedans ; dv : la demi-largeur. */
const SALLE = `
      vec3 salle(float m, vec2 g, vec3 v, float dv, vec3 fond, float a, float soir) {
        vec3 B = vec3(dv, 1.36, 3.4 + h1(a * 2.7) * 1.6), s = vec3(v.x < 0. ? -1. : 1., v.y < 0. ? -1. : 1., 1.), t = vec3((B.xy - s.xy * clamp(g, -B.xy + .05, B.xy - .05)) / max(abs(v.xy), vec2(.001)), B.z / v.z); float z = min(t.x, min(t.y, t.z)), ch = h1(a * 6.1); vec3 f = vec3(g, 0.) + v * z, cc, lu = vec3(0.); vec2 et = z >= t.z ? f.xy : f.zy;
        bool rayons = (m > 4.5 && m < 7.5) || (m > 8.5 && m < 9.5) || (m > 11.5 && m < 12.5) || (m > 15.5 && ch > .62), manger = m < 2.5 || (m > 7.5 && m < 8.5) || (m > 9.5 && m < 10.5), bar = (m > 2.5 && m < 3.5) || m > 12.5 && m < 13.5; vec3 mur = bar ? vec3(.30, .20, .13) : manger ? mix(vec3(.62, .60, .56), fond, .22) : vec3(.66, .65, .62);
        if (z >= t.y) { if (v.y > 0.) { cc = vec3(.72); lu = vec3(1., .97, .90) * step(abs(fract(f.x / 1.5) - .5), .11) * step(abs(fract(f.z / 1.5) - .5), .38) * (.55 + soir * 1.6); } else cc = mix(vec3(.40, .37, .33), vec3(.25, .235, .22), step(.5, fract(floor(f.x / .4) * .5 + floor(f.z / .4) * .5))); }
        else {
          cc = mur * (z >= t.z ? 1. : .8);
          if (rayons && et.y < .95) { vec2 q = et / vec2(.17, .36), i = floor(q), e = fract(q); float h = h2(i + a * 91.); vec3 o = vec3(h2(i + 1.3), h2(i + 4.1), h2(i + 7.7)); o = m > 4.5 && m < 5.5 ? mix(vec3(.72), o, .22) : m > 8.5 && m < 9.5 ? mix(vec3(.16, .30, .10), vec3(.75, .25, .35), step(.62, h)) : m > 11.5 && m < 12.5 ? mix(vec3(dot(o, vec3(.33))), o, .45) * .8 : mix(vec3(dot(o, vec3(.33))), o, .72); cc = mix(cc * .42, o * (.55 + .5 * h), step(e.y, .42 + h * .40) * step(abs(e.x - .5), .44)); cc = mix(cc, vec3(.60), step(.93, e.y)); }
          else if (manger) { cc *= 1. - .16 * step(et.y, .2) * step(.90, max(fract(et.x / .15), fract(et.y / .15))); if (z >= t.z) { vec2 q = vec2(f.x / .92, (f.y - .82) / .62), i = floor(q); float h = h2(i + a * 13.); vec2 e = fract(q) - .5; float pa = step(abs(e.x), .45) * step(abs(q.y - .5), .5) * step(abs(f.x), dv - .3); vec3 pl = h < .4 ? vec3(.95, .80, .45) : h < .7 ? fond + .15 : vec3(.90, .88, .82); pl *= .55 + .55 * step(.35, fract(q.y * 5.)) * step(-.3, e.x); cc = mix(cc, vec3(.05), pa); lu += pl * pa * (.30 + soir * .9); } }
          else if (bar) { float r = step(abs(fract(et.y / .42) - .5), .34) * step(-.35, et.y) * step(et.y, .92); vec2 i = floor(vec2(et.x / .085, et.y / .42)); float h = h2(i + a * 7.); cc = mix(cc, mix(vec3(.10, .22, .10), vec3(.55, .30, .08), h) * 1.2, r * step(abs(fract(et.x / .085) - .5), .30) * step(.18, h)); lu += vec3(1., .62, .28) * r * .10 * (1. + soir * 2.); }
          else if (m > 3.5 && m < 4.5) { vec2 q = vec2(et.x / 1.15, et.y - .22); float mi = step(abs(fract(q.x) - .5), .33) * step(abs(q.y), .58), bo = step(abs(fract(q.x) - .5), .37) * step(abs(q.y), .62) - mi; cc = mix(cc, vec3(.42, .46, .48), mi); lu += vec3(1., .95, .86) * bo * (.35 + soir * .9); }
          else if (m > 10.5 && m < 11.5) { vec2 q = vec2(fract(et.x / .72) - .5, (et.y + .62) / .72); float r = length(q * vec2(.72, .72)); cc = mix(cc, vec3(.70, .71, .72), step(abs(q.x), .47) * step(abs(q.y), .62)); cc = mix(cc, vec3(.20, .23, .26), step(r, .20)); cc = mix(cc, vec3(.50), step(.20, r) * step(r, .235)); }
          else if (z >= t.z) { vec2 q = vec2(fract(et.x / 1.3) - .5, et.y - .25); float h = h1(floor(et.x / 1.3) + a * 5.); cc = mix(cc, mix(vec3(.20, .33, .48), vec3(.62, .48, .30), h) * (.7 + .5 * step(q.y, .1)), step(abs(q.x), .26) * step(abs(q.y), .36) * step(.3, h)); }
        }
        // devant : un comptoir, des tables, des cageots
        float zc = manger || bar ? 1.5 : m > 6.5 && m < 7.5 ? .55 : m > 3.5 && m < 4.5 ? 1.7 : rayons ? 2.1 : 1.9; if (v.z * z > zc) { vec2 k = g + v.xy * (zc / v.z); float hc = manger || bar ? -.36 : m > 6.5 && m < 7.5 ? -.52 : m > 3.5 && m < 4.5 ? -.30 : -.62, la = m > 3.5 && m < 4.5 ? step(abs(fract(k.x / 1.15) - .5), .22) : step(abs(k.x + dv * .1), dv * .82); if (k.y < hc && la > .5) { cc = manger ? mix(vec3(.62), fond, step(k.y, hc - .16) * .8) : bar ? vec3(.22, .13, .075) : m > 6.5 && m < 7.5 ? mix(vec3(.72, .16, .07), mix(vec3(.20, .42, .09), vec3(.85, .62, .10), h1(floor(k.x / .42) + a)), step(.4, h1(floor(k.x / .42) * 1.7 + a))) * (.6 + .6 * h2(floor(k / .07))) : m > 3.5 && m < 4.5 ? vec3(.06, .06, .065) : vec3(.36, .30, .24); if (m > 6.5 && m < 7.5 && k.y < hc - .22) cc = vec3(.40, .29, .17) * (.7 + .4 * step(.5, fract(k.y / .11))); cc = mix(cc, vec3(.66, .65, .62), step(hc - .045, k.y)); lu = vec3(0.); f.z = zc; } }
        vec3 ton = bar ? vec3(1., .72, .44) : m > 15.5 ? vec3(1., .92, .80) : vec3(1., .95, .87); return cc * (gJour * .26 * exp(-f.z * .55) + ton * (.075 + soir * .80) * (1.1 - .10 * f.z)) + lu; }`;
/** La devanture. */
export const BOUTIQUE = `
          float k = bou - 1., x = xD, ca = h1(a * 19.), va = floor(h1(a * 53.) * (NBV[int(bou + .5)] + (bou > 15.5 ? .0 : 1.))); if (bou > 15.5) va += 1.; if (va > .5) k = DEB[int(bou + .5)] + va - 1.; // (son enseigne, ou une autre du même métier)
          vec2 cel = vec2(mod(k, 2.), floor(k * .5)); vec3 fond = texture2D(tMots, vec2((cel.x + .02) * .5, 1. - (cel.y + .5) / RANGS)).rgb; bool sans = bou > 15.5 && h1(a * 29.) < .18; if (sans) { float h = h1(a * 47.); fond = h < .3 ? vec3(.55, .54, .51) : h < .5 ? vec3(.05, .052, .058) : h < .65 ? vec3(.045, .10, .20) : h < .8 ? vec3(.20, .045, .05) : h < .9 ? vec3(.05, .13, .08) : vec3(.45, .33, .12); }
          vec3 cadreV = ca < .30 ? fond * .8 : ca < .56 ? vec3(.045, .045, .05) : ca < .82 ? vec3(.33, .335, .34) : vec3(.56, .56, .55); bool la = abs(x) < dv + .14; if (la) { c = cadreV * (.9 + .2 * su.g); gBo = vec2(0.); }
          if (la && y > 2.70 && y < 3.30) { float ux = .5 - clamp(x / min(4.8, (dv + .14) * 2.32), -.49, .49); vec3 e = sans ? fond : texture2D(tMots, vec2((cel.x + ux) * .5, 1. - (cel.y + 1. - (y - 2.70) / .60) / RANGS)).rgb; c = e * (.92 + .16 * su.r); gEm += e * (uAllume * (sans ? .25 : 1.25) + .02); c *= 1. - .45 * bande(y, 3.25, 3.4, .015); gBo.y = -.3 * bande(y, 2.70, 2.73, .01); }
          else if (la && y > 2.46 && y <= 2.70) { c = mix(vec3(.30, .305, .31), cadreV, .4) * (.86 + .28 * su.g) * (1. - .40 * smoothstep(2.62, 2.70, y)); c *= 1. - .6 * bande(y, 2.46, 2.485, .008); } // le coffre du rideau
          else if (la && y <= 2.46 && bou > 14.5 && bou < 15.5) { float lam = fract(y / .085), fa = step(abs(x), dv); c = mix(c, mix(vec3(.27, .275, .28), vec3(.36, .355, .34), h1(a * 3.7)) * (.78 + .34 * su.g) * (1. - .45 * smoothstep(.6, 1., lam) * net), fa); gBo = vec2(0., (lam - .5) * .8 * net) * fa; vec2 q = vec2(x - (h1(a * 7.7) - .5) * dv, y - 1.35); c = mix(c, vec3(.62, .61, .57) * (.8 + .4 * h2(floor(q / vec2(.03, .05)))), bt(q, vec2(.15, .21), aa) * step(.5, h1(a * 9.9)) * fa); vit = 1.; }
          else if (la && y <= 2.46) {
            float n = max(1., floor(dv * 2. / 1.42 + .5)), w = dv * 2. / n, i = clamp(floor((x + dv) / w), 0., n - 1.), gi = h2(vec2(i, a * 77.)); bool po = i == floor(h1(a * 5.7) * n * .999) && n > 1.5; float bas = po ? .08 : .38; vec2 d = vec2(po ? min(w * .5 - .06, .50) : w * .5 - .035, (2.42 - bas) * .5), p = vec2(x + dv - (i + .5) * w, y - (2.42 + bas) * .5); float ve = bt(p, d, aa);
            if (y < bas && !po) c = mix(cadreV * .8, socleDe(vec2(u, y), .38, a * 255., a, net, fin), step(.55, h1(a * 3.3))) * (1. - .4 * bande(y, .35, .38, .006));
            if (ve > .001) { float co; vec3 q = creux(p, d, .09, pl, co), o = vec3(0.); vit = 1.;
              if (co > .5) o = cadreV * (co > 1.5 && co < 2.5 ? .3 : .6);
              else {
                vec3 dd = dist < 95. ? salle(bou, vec2(q.x + x - p.x, q.y + (2.42 + bas) * .5 - 1.40), v, dv, fond, a, uAllume) : vec3(.5, .46, .40) * (.10 * gJour + .06 + uAllume * .6); dd = mix(dd, vec3(.5, .46, .40) * (.10 * gJour + .06 + uAllume * .6), smoothstep(50., 95., dist));
                // sur la vitre : un film dépoli, des affiches, les horaires, une bande à la couleur de la maison
                float col = 0.; vec3 pa = vec3(.70, .69, .66); float yb = p.y + d.y;
                if (gi < .26 && !po) { col = .86 * step(yb, d.y * (.55 + .5 * fract(gi * 31.))); pa = vec3(.62, .64, .65); } else if (gi < .42) { col = step(d.y * 2. - .30, yb); pa = fond * 1.1; }
                if (bou > 1.5 && bou < 2.5 || bou > 9.5 && bou < 10.5) { vec2 m2 = vec2(p.x / .46, (p.y - d.y + .46) / .36), im = floor(m2); float hm = h2(im + a * 17.); if (abs(m2.y - .5) < .5 && abs(p.x) < .69 && gi > .3) { vec2 e = fract(m2) - .5; col = 1.; pa = mix(vec3(.72, .08, .05), vec3(.85, .60, .10), step(.5, hm)); pa = mix(pa, mix(vec3(.50, .26, .08), vec3(.80, .62, .30), fract(hm * 7.)), step(length(e * vec2(1., 1.2)), .33)); } }
                for (int j = 0; j < 2; j++) { float hj = h2(vec2(i * 3. + float(j), a * 41.)); vec2 o2 = p - vec2((fract(hj * 7.) - .5) * (d.x * 1.3 - .3), (fract(hj * 13.) - .35) * d.y * .9); float af = bt(o2, vec2(.15, .21), aa) * step(hj, .34); if (af > .01) { col = max(col, af); pa = mix(vec3(.76, .75, .71), mix(vec3(.75, .25, .12), vec3(.12, .30, .52), fract(hj * 29.)), step(-.02, o2.y) * step(.4, fract(hj * 17.))) * (.75 + .35 * step(.45, fract(o2.y / .055 + .2))); } }
                if (po) { float ba = bande(p.y, -.16, -.08, aa); col = max(col, ba); pa = mix(pa, cadreV, ba); float po2 = bt(p - vec2(d.x - .09, .02), vec2(.018, .34), aa); col = max(col, po2); pa = mix(pa, vec3(.60, .61, .62), po2); }
                float fr3 = .10 + .90 * pow(1. - clamp(v.z, 0., 1.), 4.); gEm += (mix(dd, reflete(V, N0, h1(a + i)), fr3) * (1. - col) + pa * col * uAllume * .22) * ve; o = pa * col; noirV = 1. - ve * (1. - col); }
              c = mix(c, o, ve); } }`;
/** Les fonctions. À mettre après outils(monde). */
export const OUTILS = `
      uniform sampler2D tGouts; vec4 gout(float g, int r) { return texelFetch(tGouts, ivec2(int(g + .5), r), 0); }
      /** La brique des maisons : des rangs de 6,8 cm, un en long, un en bout ; pe : 1, elle est peinte, on n'en voit plus que le relief. */
      vec3 rangs(vec3 b, vec2 p, float net, float a, float pe) {
        float r = floor(p.y / .068), k = mod(r, 2.), l = mix(.225, .1125, k); vec2 q = vec2(p.x / l + k * .5 + .25, p.y / .068), i = floor(q), f = fract(q) - .5, e = (.5 - abs(f)) * vec2(l, .068); float h = h2(i + a * 57.), j = 1. - smoothstep(.0015, .0085, min(e.x, e.y));
        gBo += sign(f) * (1. - smoothstep(0., .012, e)) * .55 * net;
        float g1 = texture2D(tBruit, p / vec2(57.6, 17.4) + a).r, g2 = texture2D(tBruit, p / 6.7 + a * 3.).g, g3 = texture2D(tBruit, p / 1.9 + a * 5.).r;
        vec3 c = b * (1. + ((h - .5) * .36 * net + (g1 - .5) * .42 * (1. - net)) * (1. - pe * .75) + (g2 - .5) * .20 + (g3 - .5) * .14); c = mix(c, c * vec3(.60, .56, .60), step(.94, fract(h * 17.)) * net * (1. - pe));
        return mix(c, mix(vec3(.31, .285, .25), b * .70, pe), j * mix(.60, .46, pe) * net + (1. - net) * mix(.10, .03, pe)); }
      /** Le soubassement : des pierres, du ciment ou une couche de peinture. hs : son dessus. */
      vec3 socleDe(vec2 p, float hs, float g, float a, float net, float fin) {
        vec4 s = gout(g, 5); float r = h1(a * 8.8), n = texture2D(tBruit, p / 1.3 + a).r; vec3 c = s.rgb * (.84 + .32 * n);
        if (r > .52) { vec2 t = vec2(.62, .31), q = p / t; q.x += mod(floor(q.y), 2.) * .5; vec2 e = (.5 - abs(fract(q) - .5)) * t; c *= 1. - .34 * (1. - smoothstep(.004, .014, min(e.x, e.y))) * fin; c *= .93 + .14 * h2(floor(q) + a * 9.); gBo += (vec2(n, texture2D(tBruit, p / .7).g) - .5) * .10 * fin; }
        return c * (1. + .22 * bande(p.y, hs - .05, hs, .008)) * (.72 + .28 * smoothstep(0., .4, p.y)); }
${SALLE}`;

/** La façade. Lit u, y, L, H, st, bou, nT, nE, porte, a, nu, base ; peint c, gEm, gBo, noirV, vit. */
export const MAISON = `
        else if (st < 1.5) {
          int ar = int(gout(vK.x, 8).a * 255. + .5), dc = int(gout(vK.x, 9).a * 255. + .5), dr = int(vH.z + .5), tour = ar & 3, frise = (dc >> 2) & 3; bool dos = st > .5, cote = (dr & 64) != 0, porche = (dr & 32) != 0; float g = floor(a * 255. + .5), arc = !dos && (ar & 4) != 0 ? .15 : 0., gm = h1(vK.x * .137);
          float fr = H > 4.6 ? .62 : .25, e0 = nE > 1.5 ? min(3.75, (H - fr) / nE * 1.1) : H - fr, et = nE > 1.5 ? (H - fr - e0) / (nE - 1.) : 3., tr = L / max(nT, 1.), ix = clamp(floor(u / tr), 0., max(nT - 1., 0.)), iy = y < e0 ? 0. : min(1. + floor((y - e0) / et), nE - 1.), y0 = iy > .5 ? e0 + (iy - 1.) * et : 0., cx = (ix + .5) * tr; bool rdc = iy < .5;
          float bas = rdc ? min(.92, e0 * .3) : et * .24, haut = rdc ? min(e0 - .48, 3.2) : min(et - .42, bas + 1.95), gar = (dr & 1) != 0 ? vK.y / 255. * L : -99., gl = .9 + .07 * float((dr >> 1) & 15), hs = (ar & 8) != 0 ? min(.92, e0 * .3) : .5; vec2 d = vec2(min(tr * .325, .74), 0.); gs = h2(vec2(ix, iy) + a * 71.);
          vec3 cl = mix(gout(g, 1).rgb, base, .10) * (.80 + .30 * texture2D(tBruit, vec2(u, y) / 3.3 + a).g) * (1. - .16 * texture2D(tBruit, vec2(u / .9, y / 7.) + a).r); int quoi = nT > .5 && H > 2.6 ? 1 : 0; // 1 une fenêtre, 2 la porte, 3 le garage
          if (dos) { d.x = min(tr * .27, .62); bas += .12; haut = min(haut, bas + 1.45); }
          if (rdc) {
            if (porte > 0. && abs(u - porte) < .84) { quoi = 2; cx = porte; d.x = .49; bas = .14; } else if (abs(u - gar) < gl + .34) { quoi = 3; cx = gar; d.x = gl; bas = .02; haut = porche ? haut : min(haut, 2.42); }
            else if (bou > .5 || (porte > 0. && abs(cx - porte) < d.x + mix(.72, 1.2, chez)) || abs(cx - gar) < gl + d.x + .26) quoi = 0;
          }
          bool mure = quoi == 1 && !dos && !rdc && nT > 2.5 && h1(vK.x * .31) > .86 && abs(ix - floor(nT * .5)) < .5; // (une baie murée, à sa place dans le dessin)
          if (quoi == 1 && (dos ? gs < .26 : cote && gs < .52)) quoi = 0;
          d.y = max((haut - bas) * .5, .3); vec2 p = vec2(u - cx, y - y0 - bas - d.y), q = p; if (quoi != 3 || porche) q.y += step(0., q.y) * arc * q.x * q.x / (d.x * d.x); float la = quoi > 0 && y < H - .1 ? 1. : 0., e = bt(q, d, aa) * la;
          // les bandes de brique blanche d'un rang bourgeois, le cordon à l'étage, le câble qui court dessous
          if (!dos && ((dc >> 4) & 1) != 0 && fini < .5) nu = c = mix(c, c * .25 + vec3(.40, .385, .34), step(mod(floor(y / .068), 9.), 2.5) * moy);
          if (!dos && nE > 1.5) { int co = dc & 3; float bc = bande(y, e0 - .10, e0 + .06, aa); if (co > 0) { c = mix(c, cl, bc * moy); c *= 1. - .34 * bande(y, e0 - .19, e0 - .10, .025) * moy; if (co > 1) { float pa = bt(vec2(p.x, y - e0 + .34), vec2(d.x + .05, .13), aa) * step(y, e0); c = mix(c, mix(cl, h1(a * 4.7) < .5 ? vec3(.07, .13, .11) : vec3(.30, .22, .12), step(abs(abs(fract(p.x / .3) - .5) + abs(y - e0 + .34) / .3 - .25), .1)), pa * moy); } } if (gm > .35) c *= 1. - .55 * bande(y, e0 - .315, e0 - .300, aa * .5) * fin; }
          // le tour de la baie
          if (la > .5 && quoi != 3) {
            vec2 o = vec2(abs(q.x) - d.x, q.y - d.y); vec3 ct = dos ? min(base * 1.3, vec3(.55)) : cl; float cote2 = step(-d.y - .06, q.y);
            if (tour == 1 && !dos) { float en = bt(vec2(q.x, q.y - .09), vec2(d.x + .17, d.y + .09), aa), cf = step(abs(q.x), .10) * step(d.y, q.y) * step(q.y, d.y + .27); c = mix(c, ct * (1. + .10 * cf), max(en, cf) * moy); gBo *= 1. - max(en, cf); gBo.x += sign(q.x) * 1.1 * bande(o.x, .13, .17, .008) * cote2 * fin; c *= 1. - .30 * bande(o.x, .17, .22, .02) * cote2 * step(o.y, .1) * moy; }
            else if (tour == 2 && !dos) { float k = mod(floor(y / .068), 8.), w = k < 4. ? .17 : .33, en = bt(vec2(q.x, q.y - .07), vec2(d.x + w, d.y + .07), aa); c = mix(c, mix(ct, vec3(.47, .45, .40), .5) * (.94 + .10 * h2(vec2(floor(q.x / .11), floor(y / .068)))), en * moy); }
            else if (tour == 3 && !dos) { float en = bt(vec2(q.x, q.y - d.y - .11), vec2(d.x + .11, .11), aa); vec3 bi = fini > .5 ? base * .92 : base * mix(.70, 1.05, step(.24, fract((q.x + .5) / .078)) * net + (1. - net) * .7); c = mix(c, h1(vK.x * .71) < .3 ? ct : bi, en * moy); gBo *= 1. - en; c *= 1. - .25 * bande(o.y, .22, .27, .02) * step(o.x, .1) * moy; }
            else { float en = bt(vec2(q.x, q.y - d.y - .12), vec2(d.x + (dos ? .10 : .16), .12), aa); c = mix(c, ct, en * moy * (dos ? .55 : 1.)); gBo *= 1. - en; if (gm < .3 && !dos) c = mix(c, ct * .55, smoothstep(.05, .035, abs(length(vec2(abs(q.x) - d.x * .62, q.y - d.y - .12)) - .03)) * fin); }
            if (quoi == 1) { float ap = bt(vec2(p.x, p.y + d.y + .05), vec2(d.x + .11, .05), aa); c = mix(c, mix(ct, vec3(.24, .245, .25), step(.45, h1(a * 3.1))) * 1.08, ap * moy); gBo = mix(gBo, vec2(0., .5), ap * fin); c *= 1. - .42 * bt(vec2(p.x, p.y + d.y + .15), vec2(d.x + .11, .05), .05) * moy; }
          }
          // le haut du mur : la frise de brique, l'ombre de la corniche ; le bas : le soubassement, ses soupiraux
          float t = H - y; if (t > 0. && t < fr + .05 && !dos) {
            if (frise == 1) { float de = max(step(.5, fract(u / .235)) * bande(t, .30, .44, .006), step(.5, fract(u / .235 + .5)) * bande(t, .44, .54, .006)); c = mix(c * (1. - .30 * bande(t, .28, .56, .02) * moy), nu * 1.12, de * moy); }
            else if (frise == 2) { vec2 k = vec2(fract(u / .62) - .5, (t - .40) / .30); float lo = abs(k.x) * 1.7 + abs(k.y); c = mix(c, vec3(.33, .28, .17), step(lo, .62) * moy); c = mix(c, base * .75, step(lo, .30) * moy); }
            else if (frise == 3) c = mix(c, mod(floor(u / .11) + floor(t / .11), 2.) < .5 ? vec3(.44, .42, .36) : base * .55, bande(t, .24, .57, aa) * moy);
            c = mix(c, cl, bande(t, -.1, .13, aa) * moy); c *= 1. - .50 * (1. - smoothstep(.10, .55, t)) * moy; }
          if (y < hs && quoi != 2 && quoi != 3) { vec2 bs = gBo; gBo = vec2(0.); c = dos ? mix(c, vec3(.20, .195, .18), .6 * step(y, .3)) : socleDe(vec2(u, y), hs, g, a, net, fin); if (dos) gBo = bs;
            if (!dos && quoi == 1 && gm > .42) { float so = bt(vec2(p.x, y - .30), vec2(.19, .075), aa) * step(.42, hs); c = mix(c, vec3(.012) + vec3(.07) * step(.6, fract(p.x / .045)), so * moy); } }
          // dans la baie
          if (e > .001) {
            float co, cad = 1.; vec3 o, bo = gout(g, 2).rgb; vec4 vo = gout(g, 3), po = gout(g, 4); if (mure) { vec3 r = creux(q, d, .07, pl, co); o = co > .5 ? nu * (co < 2.5 ? .45 : .9) : nu * .90; }
            else if (quoi == 1) {
              float ferme = vo.a > .001 ? step(fract(gs * 83.), (rdc ? .44 : .24) + .30 * uNuit) * (dos ? .5 : 1.) : 0., descend = d.y - 2. * d.y * (fract(gs * 47.) + uNuit * .5 > .42 ? 1.02 : .18 + .5 * fract(gs * 29.)); bool rideau = ferme > .4 && q.y > descend; vec3 r = creux(q, d, rideau ? .055 : .14, pl, co); vec2 f = r.xy;
              if (co > .5) { o = (tour == 1 && !dos ? cl : mix(base, cl, .4)) * (co < 1.5 ? .62 : co < 2.5 ? .26 : 1.) * (1. - r.z * 2.); gBo = vec2(0.); }
              else if (rideau) { float lam = fract(f.y / .046); o = vo.rgb * (1. - .42 * smoothstep(.72, 1., lam) * net) * (1. - .55 * smoothstep(.10, 0., d.y - q.y - .02) * step(.01, d.y - q.y)); o = mix(o, vo.rgb * .5, bande(f.y, descend, descend + .05, .006)); gBo = vec2(0., (lam - .5) * .7 * net); }
              else { // deux vantaux, une imposte ; trois quand la baie est large
                float ab = d.x > .62 ? abs(abs(f.x) - d.x * .34) : abs(f.x), im = d.y - (rdc ? .46 : .38), men = max(max(step(d.x - .055, abs(f.x)), step(d.y - .06, abs(f.y))), max(step(ab, .038) * step(f.y, im), step(abs(f.y - im), .026) * step(.35, h1(a * 12.)))); men *= 1. - smoothstep(60., 140., dist) * .6;
                o = bo * .86 * (.80 + .2 * smoothstep(-d.y, d.y * .2, -f.y)); cad = men; if (men < .5) { o = vec3(0.); gEm += vitre(f, d, v, V, N0, gs, dist, uFenetres, 0.) * e; } }
              if (!dos && !rdc && ((dc >> 5) & 1) != 0 && p.y < -d.y + .52) { float k = p.y + d.y, ba = max(1. - smoothstep(.010, .010 + aa, abs(fract(q.x / .10) - .5) * .10), max(step(.485, k), bande(k, .06, .085, aa * .5))); ba = mix(ba, .34, smoothstep(14., 40., dist)); o = mix(o, vec3(.028, .03, .032), ba); gEm *= 1. - ba * e; cad = max(cad, ba); } // (le garde-corps en fer)
            } else if (quoi == 2) { // la porte et son imposte
              vec3 r = creux(q, d, .17, pl, co); float k = r.y + d.y, im = min(2.16, 2. * d.y - .16); int s = int(po.a * 255. + .5); gBo = vec2(0.); if (co > .5) o = (tour == 1 ? cl : mix(base, cl, .5)) * (co < 1.5 ? .58 : co < 2.5 ? .24 : .9);
              else if (k > im + .05 && 2. * d.y - im > .3) { float men = step(d.x - .05, abs(r.x)) + step(2. * d.y - .055, k); o = po.rgb * .9; if (men < .5) { cad = 0.; o = vec3(0.); gEm += vitre(vec2(r.x, 0.), vec2(d.x, .2), v, V, N0, fract(a * 7.3 + .2), dist, uFenetres * 1.4, 0.) * e; } }
              else { o = po.rgb * (.90 + .1 * step(abs(r.x), d.x - .045)); vec2 b2 = vec2(abs(r.x) - .20, 0.);
                if (s == 0) { float ve = bt(vec2(r.x, k - 1.42), vec2(.30, .56), aa * .6), fe = max(1. - smoothstep(.007, .007 + aa, abs(fract(r.x / .088) - .5) * .088), 1. - smoothstep(.008, .008 + aa, abs(length(vec2(abs(r.x) - .13, abs(k - 1.42) - .22)) - .11))); fe = mix(fe, .42, smoothstep(10., 28., dist)); o = mix(o, mix(mix(vec3(.05, .06, .065), reflete(V, N0, a) * .5, .35), vec3(.022), fe), ve); o *= 1. - .3 * (bt(vec2(r.x, k - .44), vec2(.31, .29), .02) - bt(vec2(r.x, k - .44), vec2(.27, .25), .02)); }
                else if (s == 1) { vec2 l2 = vec2(r.x, k - 1.62); float lu = step(length(l2), .27) * step(0., l2.y), pn = bt(vec2(b2.x, k - .52), vec2(.13, .36), .012) + bt(vec2(b2.x, k - 1.24), vec2(.13, .22), .012); o *= 1. - .16 * (pn - bt(vec2(b2.x, k - .52), vec2(.105, .335), .012) - bt(vec2(b2.x, k - 1.24), vec2(.105, .195), .012)); o = mix(o, vec3(.10, .12, .13) + po.rgb * .5 * step(abs(fract(atan(l2.y, l2.x) / .628) - .5), .08), lu); }
                else if (s == 2) { b2.y = mod(k, .70) - .37; float pn = bt(b2, vec2(.135, .27), .012); o *= .78 + .44 * pn; gBo = (step(.115, abs(b2.x)) * sign(b2.x) * vec2(1., 0.) + step(.25, abs(b2.y)) * sign(b2.y) * vec2(0., 1.)) * pn * .8 * fin; }
                else { float fe = bt(vec2(r.x + .16, k - 1.10), vec2(.055, .78), aa * .6); o = mix(o * (1. - .16 * step(.93, fract(k / .22)) * fin), vec3(.12, .14, .15), fe); }
                o = mix(o, vec3(.60, .52, .34), step(length((vec2(r.x - .38, k - 1.02)) * vec2(1., .5)), .032)); o = mix(o, vec3(.42, .38, .28), bt(vec2(r.x, k - .98), vec2(.12, .018), aa * .4) * step(float(s), 2.5)); o *= .55 + .45 * smoothstep(0., .25, k); }
            } else { // le garage, ou la porte cochère
              vec3 r = creux(q, d, .12, pl, co); gBo = vec2(0.); float gt = h1(a * 41.), k = r.y + d.y; vec3 gc = porche ? po.rgb : gt < .46 ? vo.rgb : gt < .62 ? vec3(.22, .23, .24) : gt < .80 ? po.rgb : vec3(.50, .49, .46);
              if (co > .5) o = mix(base, cl, .4) * (co < 1.5 ? .5 : co < 2.5 ? .2 : .6); else if (porche || gt > .66) { float vb = fract(r.x / .135), x2 = abs(r.x); o = gc * (.86 + .14 * h2(vec2(floor(r.x / .135), a * 9.))) * (1. - .42 * step(.93, vb) * fin); o *= 1. - .6 * step(x2, .012); float ca = bt(vec2(x2 - d.x * .5, k - 2. * d.y + .42), vec2(d.x * .5 - .14, .15), aa); o = mix(o, vec3(.05, .06, .065) + gc * .7 * step(abs(fract(r.x / .3) - .5), .06), ca * step(1.05, d.x)); o = mix(o, gc * .6, bande(k, .0, .12, .01)); }
              else { o = gc * (1. - .36 * smoothstep(.90, 1., fract(k / .30)) * net) * (.93 + .1 * smoothstep(.0, .3, fract(k / .30))); gBo = vec2(0., (step(.92, fract(k / .30)) - step(fract(k / .30), .06)) * .5 * fin); }
              o *= .6 + .4 * smoothstep(0., .3, k); }
            c = mix(c, o, e); noirV = mix(1., co < .5 && cad < .5 ? 0. : 1., e); vit = e;
          }
          if (quoi == 3 && la > .5) { float en = bt(vec2(q.x, q.y - d.y - .11), vec2(d.x + .16, .11), aa); c = mix(c, mix(cl, vec3(.34, .33, .31), .5), en * (1. - e) * moy); }
          if (quoi == 2 && chez < .5) { // la marche, le numéro, le coffret du gaz, la lanterne
            c = mix(c, vec3(.27, .27, .265) * (.8 + .4 * step(.10, y)), bt(vec2(u - porte, y - .07), vec2(.60, .07), aa)); float sg = porte > L * .5 ? -1. : 1.; vec2 z = vec2((u - porte) * sg, y); c = mix(c, vec3(.02, .06, .20), bt(z - vec2(.76, 1.82), vec2(.075, .055), aa) * fin * (1. - e)); if (h1(a * 53.) > .66) { float g2 = length((vec2(u - porte, y - haut - .16)) * vec2(1., .8)); gEm += vec3(1., .62, .28) * uAllume * (3.2 * smoothstep(.10, .05, g2) + .22 * exp(-g2 * 3.2)); } }
          if (rdc && porte > 0. && !dos && chez < .5 && h1(a * 23.) < .42) { vec2 z = vec2(abs(u - porte) - 1.02, y - .62); if ((u - porte) * (porte > L * .5 ? -1. : 1.) > 0.) { float bx = bt(z, vec2(.15, .20), aa); c = mix(c, vec3(.50, .47, .39) * (1. - .3 * step(.135, abs(z.x)) - .2 * step(abs(z.y - .02), .01)), bx * moy); gBo *= 1. - bx; } }
        }`;

/** Ce qui dépasse des murs, et ce qui ferme les cours. */
export const RELIEFS = `
        else if (st > 10.5) {
          float g = floor(a * 255. + .5), dessus = step(.6, N0.y), k = h1(a * 17.3), b1 = texture2D(tBruit, vec2(u, y) / 3.1 + a).g; vec2 pm = vec2(u, y); gBo = vec2(0.);
          if (st < 11.5) { // un mur de clôture : de la brique, peinte ou enduite, et son chaperon
            vec3 bm = k < .55 ? gout(g, 0).rgb : k < .75 ? vec3(.44, .42, .38) : vec3(.60, .585, .54); c = k < .75 ? rangs(bm, pm, net, a, k < .55 ? 0. : 1.) : enduit(bm, pm, fin, a); c = mix(c, h1(a * 29.) < .5 ? vec3(.36, .345, .32) : vec3(.23, .10, .07), max(dessus, step(H - .09, y))); c *= (.74 + .3 * b1) * (.62 + .38 * smoothstep(0., .5, y)); c = mix(c, vec3(.09, .11, .045), smoothstep(.62, .82, b1) * .5 * (1. - smoothstep(.2, 1.2, y)));
          } else if (st < 12.5) { // une haie : des feuilles, du creux entre elles, plus sombre au pied
            float n1 = texture2D(tBruit, pm / .41 + a).r, n2 = texture2D(tBruit, (pm + vL.xz * .3) / 1.7 + a * 3.).g, n3 = texture2D(tBruit, vL.xz / 5.1 + y * .1).g; c = mix(vec3(.030, .055, .018), k < .5 ? vec3(.085, .125, .035) : k < .8 ? vec3(.055, .10, .040) : vec3(.12, .125, .045), smoothstep(.25, .75, n1 * .6 + n2 * .5)) * (.6 + .8 * n3); c *= mix(.45 + .55 * smoothstep(0., 1.1, y), 1.15, dessus); gBo = (vec2(n1, texture2D(tBruit, pm / .37 + .5).g) - .5) * 1.7 * fin;
          } else if (st < 13.5) { // des plaques de béton entre des poteaux
            float x = abs(fract(u / 2.05) - .5) * 2.05, po = step(.95, x); c = vec3(.375, .36, .33) * (.78 + .4 * b1) * (1. - .35 * (1. - po) * (1. - smoothstep(.006, .02, abs(fract(y / .5 + .5) - .5) * .5))); c *= 1. + .12 * po; c *= 1. - .35 * bande(x, .92, .95, .01); c *= .7 + .3 * smoothstep(0., .4, y);
          } else if (st < 14.5) { // un portail
            vec3 pc = k < .30 ? vec3(.030, .075, .050) : k < .52 ? vec3(.030, .032, .035) : k < .70 ? vec3(.58, .575, .55) : k < .86 ? vec3(.22, .235, .25) : vec3(.20, .095, .045); float x = min(u, L - u), la2 = fract(u / .118), jour = step(.5, h1(a * 5.7)) * step(H * .46, y) * step(y, H - .10) * step(.09, x); c = pc * (.88 + .16 * b1) * (1. - .38 * smoothstep(.88, 1., la2) * fin); gBo = vec2((step(.9, la2) - step(la2, .06)) * .6 * fin, 0.); c = mix(c, vec3(.05, .055, .04) + vec3(.05, .07, .02) * b1, jour * step(.30, la2)); c *= 1. - .5 * step(abs(u - L * .5), .012) * step(2., L); c = mix(c, pc * 1.15, max(step(x, .06), step(H - .07, y)));
          } else if (st < 15.5) { // la corniche
            int ty = (int(gout(vK.x, 8).a * 255. + .5) >> 4) & 3; vec3 cc = ty == 0 ? vec3(.13, .135, .14) : ty == 1 ? gout(g, 6).rgb : base * .95; c = cc * (.90 + .16 * b1) * (dessus > .5 ? .8 : 1.); if (ty == 1 && N0.y < -.2) { float mo = step(.52, fract(u / .37)); c *= mix(.52, 1.08, mo); } if (ty == 2 && N0.y < -.2) c *= mix(.62, 1.1, step(.5, fract(u / .235))); if (ty != 0 && dessus > .5) c = vec3(.15, .155, .16);
          } else if (st < 16.5) { // un pignon mis à nu : la brique du voisin disparu, du ciment, du bitume, de la peinture
            c = k < .46 ? rangs(gout(g, 0).a < .002 ? base : vec3(.17, .083, .062), pm, net, a, 0.) : k < .80 ? enduit(mix(vec3(.33, .32, .30), vec3(.43, .41, .37), h1(a * 3.3)), pm, fin, a) : k < .90 ? rangs(vec3(.60, .585, .54), pm, net, a, 1.) : vec3(.085, .09, .10) * (1. - .4 * step(.86, fract(y / .24)) * net); c *= .74 + .42 * b1; c *= 1. - .24 * smoothstep(.45, .75, texture2D(tBruit, vec2(u / 1.7 + a, y / 24.)).g);
          } else if (st < 17.5) c = mix(socleDe(pm, H, g, a, net, fin), gout(g, 5).rgb * 1.1, dessus);
          else if (st < 18.5) { c = mix(gout(g, 1).rgb, vec3(.25, .255, .26), step(.45, h1(a * 3.1)) * step(.5, vK.y)) * (.92 + .14 * b1); c *= N0.y < -.5 ? .4 : 1.; } // un appui, un cordon, une marche
          else if (st < 19.5) { c = mix(vec3(.21, .22, .23), vec3(.34, .35, .36), k) * (.9 + .2 * b1); c *= 1. - .3 * step(abs(fract(y / 1.9) - .5), .02); } // le zinc
          else if (st < 20.5) { vec2 k2 = min(vec2(u, y - H), vec2(L, .98) - vec2(u, y - H)); c = vec3(.10, .105, .11); if (min(k2.x, k2.y) > .07) { vec3 rf = reflect(V, N0); gEm += cielVers(normalize(vec3(rf.x, abs(rf.y) + .05, rf.z))) * (.16 + .5 * pow(1. - clamp(-dot(V, N0), 0., 1.), 3.)) + lampeDe(fract(a * 9.7)) * step(fract(a * 51.3), uFenetres * .7) * .8; c = vec3(.01); noirV = .2; } } // une fenêtre de toit
          else if (st < 21.5) { c = vec3(.34, .135, .075) * (.75 + .5 * b1); c *= 1. - .6 * dessus; } // un mitron
          else { c = rangs(k < .7 ? vec3(.24, .115, .080) : vec3(.50, .48, .43), pm, net, a, step(.7, k)); c = mix(c, vec3(.36, .35, .33), step(H - .14, y)); c *= .66 + .4 * b1; } // une souche
        }`;
