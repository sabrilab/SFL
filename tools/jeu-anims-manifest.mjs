// Les clips Mixamo ajoutés au jeu /jouer par bola-app#26 (lot 1), par paquet. Lu par tools/jeu-anims.mjs.
//
// Source : sabrilab/aeriea, branche assets/mixamo-raw, dossier « Mixamo Animations/Liam@<file>.fbx » (2 199 FBX ; le
// 15/11/2026, les 2 160 clips mesurables ont été balayés et mesurés pour les gestes du stick droit : roulette inversée et
// amorti de la poitrine trouvés ici ; crochet semelle trouvé puis retiré au contrôle (pied loin de la balle) ; feinte de
// frappe sur strike_foward_jog du paquet player ; passement, talonnade, frappe de l'extérieur et sombrero absents, ils
// restent en couche calculée). sabrilab/mixamo-library en est une copie exacte (mêmes empreintes git).
// file : nom du FBX dans aeriea (ou mixamo-library, même fichier) ; les FBX ne sont JAMAIS copiés dans SFL : seul
//        le .pak brouillé l'est (licence Mixamo : intégré au jeu, pas redistribué).
// loop : boucle ; fps : images par seconde (30, 15 pour les clips lents : chutes, relevés, fêtes) ; mirror : symétrie
// gauche / droite ; root: 'keep' : le déplacement des hanches reste dans le clip (plongeons) ; from / to : rognage (s) ;
// hit : instant d'impact (vitesse maximale de hitBone, entre hitAfter et hitBefore), hitAt : instant d'impact imposé
// (s) ; unturn : le lacet du bassin est retiré et rendu à part (courbe turn) ; yaw : le corps entier tourné de cet angle autour de la verticale, sans
// toucher au root motion (le tacle glissé : la glissade sur le dos de « sprint_to_backslide », tournée d'un demi-tour,
// devient une glissade pieds devant) ; noRoot : pas de root motion (la simulation fait glisser le corps) ; foulee : une seule foulée
// (from à to) d'une longue capture, refermée sur elle-même ; avance : la vitesse (m/s) d'un coureur filmé sur un tapis ; dos, bras : le buste
// et le port des bras, corrigés d'un bout à l'autre (degrés, tools/jeu-anims.mjs).
// Les paquets player, keeper et celeb (bola-game, tools/anims/manifest.mjs) ne sont pas réécrits : ils marchent.
const L = (file, x = {}) => ({ file, loop: true, ...x }), O = (file, x = {}) => ({ file, ...x });

export const PACKS = {
  player2: {
    // le tacle glissé : couché sur le dos, pieds devant, la jambe gauche tendue vers la balle ; la simulation glisse
    slide: O('sprint_to_backslide', { from: 0.3, to: 0.8, yaw: Math.PI, noRoot: true, hitAt: 0.55 }),
    // les relevés : du dos (après une glissade, un coup d'épaule, une chute en arrière) et du ventre
    getup_dos: O('getting_up (1)', { fps: 15 }),
    getup_ventre: O('stand_up (1)', { fps: 15 }),
    // les contrôles : amorti au pied (sur place), pied levé (balle haute), sombrero (balle levée), cuisse gauche
    trap: O('receive', { hitAt: 0.3 }),
    trap_l: O('receive', { hitAt: 0.3, mirror: true }),
    stall: O('stall_soccerball (2)', { hitAt: 0.35 }),
    stall_l: O('stall_soccerball', { hitAt: 0.35 }),
    kickup: O('kick_up_soccerball', { hitAt: 0.6 }),
    kickup_l: O('kick_up_soccerball', { hitAt: 0.6, mirror: true }),
    knee_l: O('kneeing_soccerball', { hit: true, hitBone: 'RightLeg', mirror: true }),
    head_std: O('header', { hitAt: 0.62 }),
    // les contacts : coups d'épaule reçus, déséquilibre en course, chutes
    hit_l: O('standing_react_large_from_left (1)'),
    hit_r: O('standing_react_large_from_right (2)'),
    stagger: O('shove_reaction (1)', { fps: 15 }),
    fall_side: O('shoulder_hit_and_fall', { fps: 15 }),
    fall_back: O('stumble_backwards', { fps: 15 }),
    fall_sweep: O('sweep_fall', { fps: 15 }),
    fall_trip: O('tripping (1)', { fps: 15 }),
    // départ, demi-tour sur place, feinte de corps
    start: O('two_cycle_sprint'),
    turn180_std: O('quick_180_turn', { unturn: true }),
    turn180_std_l: O('quick_180_turn', { unturn: true, mirror: true }),
    feint_r: O('standing_dodge_right'),
    feint_l: O('standing_dodge_right', { mirror: true }),
    // (bola-app#26, gestes trouvés dans aeriea) la roulette inversée : soccer_spin tourne vers la gauche (semelle
    // droite sur la balle à 0,30–0,40 s, le pied gauche la tire derrière vers 0,63 s) ; son miroir tourne vers la droite
    roulette_l: O('soccer_spin', { mirror: true, hitAt: 0.35 }),
    // (le crochet semelle de soccer_idle, 3,85 à 4,75 s, a été essayé puis retiré au contrôle du 15/11 : la simulation
    // touche la balle jusqu'à 1 m devant et la pousse sur le côté, le pied qui tire du clip balaie l'autre côté du corps
    // et reste à 0,5–1,2 m de la balle ; le crochet garde la course de la simulation, sans clip)
    // l'amorti de la poitrine : la cambrure de header_soccerball (bras levés, buste et tête reculés), avant la tête
    chest: O('header_soccerball', { from: 0.3, to: 0.9, hitAt: 0.45 }),
  },
  // (bola-app#32, lot A2) le porteur qui saute par-dessus un tacle glissé : « jump (1) », un saut en course (appel à 0,1 s,
  // pieds à 1 hanche du sol à 0,3 s, réception à 0,6–0,8 s, 3,2 hanches d'avance) ; root motion gardé hors des hanches
  // (la simulation le lit : rm)
  player3: {
    saut: O('jump (1)'),
  },
  // (21/12, le rig des jambes, rendu/jambes.js) les allures qui manquaient entre l'arrêt et la course : sous 2,8 m/s, le
  // trot rejoué au ralenti faisait marcher les joueurs « au ralenti ». Une vraie marche (1,42 m/s), un trot droit
  // (2,34 m/s), une course moyenne (4,25 m/s), et deux attentes debout aux mêmes appuis (les pieds à la largeur des
  // épaules) : prêt à partir (genoux pliés, buste en avant), au repos ; l'animateur les mêle selon la distance au jeu.
  player4: {
    marche: L('standard_walk'),
    // (25/12, à côté de FC Mobile : nos joueurs trottinaient « assis », genoux pliés à 50° sur la jambe qui porte, le buste à 20°. Les deux
    // captures l'étaient, « running » et « medium_run ».) Un coureur sur un tapis, haut sur ses jambes : le genou se pose à 22°, plie à 40°,
    // se tend à 14°. Le tapis accélère ; une foulée à 2,6 m/s, une autre à 4,4 m/s, du même homme : elles se mêlent sans se contredire.
    // Il portait les coudes hauts et loin du corps (35°) : les bras redescendent le long du buste, qui se redresse de 5°
    trot: L('treadmill_running', { from: 2.88, to: 3.58, foulee: true, avance: 2.62, fps: 60, dos: -5, bras: { devant: [-24, -10], ecart: [-14, -12], rentre: [-12, -12] } }),
    allure: L('treadmill_running', { from: 6.53, to: 7.02, foulee: true, avance: 4.45, fps: 60, dos: -5, bras: { devant: [-24, -10], ecart: [-14, -12], rentre: [-12, -12] } }),
    // (25/12) à reculons, en marchant : sous 1,8 m/s, la course en arrière jouée au ralenti le faisait reculer accroupi
    recule: L('walking_backwards (5)'),
    pret: L('goalkeeper_idle (1)', { fps: 15 }),
    repos: L('idle (6)', { fps: 15 }),
    // le demi-tour lancé vers la gauche (turn180, du paquet player, tourne vers la droite, planté sur le pied gauche)
    turn180_l: O('running_turn_180', { unturn: true, mirror: true }),
  },
  // (22/12, Bola : « atteindre un niveau FIFA » ; les départs, les freinages et les coupes, à gauche comme à droite) le
  // demi-tour en pleine course : change_direction, il s'assied sur ses appuis, une jambe plantée loin, la main au ras du sol,
  // et repart (0,3 à 1,5 s ; par sa gauche, son miroir par sa droite) ; et l'arrêt de run_to_stop, l'autre pied devant
  player5: {
    volte_l: O('change_direction', { from: 0.3, to: 1.5, unturn: true }),
    volte_r: O('change_direction', { from: 0.3, to: 1.5, unturn: true, mirror: true }),
    stop_r: O('run_to_stop', { mirror: true }),
  },
  keeper2: {
    k_catch_std: O('goalkeeper_catch (1)'),
    k_high: O('goalkeeper_catch (2)'),
    // le plongeon bas : la parade couchée de goalkeeper_body_block, hanches gardées (1,7 m vers sa gauche ; miroir à droite)
    k_low_l: O('goalkeeper_body_block', { root: 'keep' }),
    k_low_r: O('goalkeeper_body_block', { root: 'keep', mirror: true }),
    k_pass: O('goalkeeper_pass', { fps: 15, hit: true, hitBone: 'RightFoot' }),
    k_roll: O('goalie_throw', { fps: 15, hit: true, hitBone: 'RightHand' }),
  },
  // (17/12, Sabri : les gens qui attendent autour du terrain ne doivent pas bouger « comme s'ils allaient jouer » ; un
  // repos debout de Mixamo, à peine remuant) les attentes des spectateurs du city (rendu/figurants.js)
  public: {
    s_attend: L('idle (9)', { fps: 15 }),
    s_ennui: L('bored', { fps: 15 }),
    s_regarde: L('standing_idle_looking_ver._1 (1)', { fps: 15 }),
    s_froid: L('shoulder_rubbing (1)', { fps: 15 }),
    s_pose: L('standing_idle (2)', { fps: 15 }),
  },
  celeb2: {
    c_chest: O('standing_taunt_chest_thump', { fps: 15 }),
    c_thumbs: O('standing_thumbs_up', { fps: 15 }),
    c_victory: L('victory_idle (1)', { fps: 15 }),
    c_slide: O('sprint_to_backslide', { fps: 15 }),
  },
};
