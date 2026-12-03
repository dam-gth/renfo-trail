/* rig3d.js — mannequin 3D (Three.js) piloté par les poses de exercises.js.
   Mêmes paramètres que rig.js (angles sagittaux en degrés, hanche = racine, sol automatique) plus :
     abN/abF : abduction des jambes (écartement latéral, + = vers l'extérieur)
     aaN/aaF : abduction des bras
     roll    : roulis du corps entier autour de l'axe avant (−90 = allongé sur le côté gauche, côté droit en haut)
     tilt    : inclinaison latérale du tronc        hz : décalage latéral (px)
   « near » (n) = côté droit, « far » (f) = côté gauche. Le bonhomme regarde vers +x. */
import * as THREE from './vendor/three.module.min.js';

const S = 0.01, GROUND = 200, D = Math.PI / 180;
const L = { torso: .58, thigh: .5, shin: .46, foot: .2, ua: .36, fa: .32, head: .11, neck: .07, hipW: .09, shW: .17 };
const v = (p, k, d = 0) => (p[k] === undefined ? d : p[k]);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

function dir(theta, phi, s) { const t = theta * D, f = phi * D; return V3(Math.sin(t) * Math.cos(f), -Math.cos(t) * Math.cos(f), s * Math.sin(f)); }

export function joints(p) {
  const hip = V3((v(p, 'hx', 100) - 100) * S, 0, v(p, 'hz') * S);
  const tor = v(p, 'tor') * D, tilt = v(p, 'tilt') * D;
  const up = V3(Math.sin(tor), Math.cos(tor) * Math.cos(tilt), Math.cos(tor) * Math.sin(tilt));
  const lat = V3(0, -Math.sin(tilt), Math.cos(tilt));
  const neck = hip.clone().addScaledVector(up, L.torso);
  const head = neck.clone().addScaledVector(up, L.neck + L.head);
  const J = { hip, neck, head, sh: neck.clone() };
  for (const [side, s, th, kn, ft, ab, ua, el, aa] of [['N', 1, 'tn', 'kn', 'fn', 'abN', 'un', 'en', 'aaN'], ['F', -1, 'tf', 'kf', 'ff', 'abF', 'uf', 'ef', 'aaF']]) {
    const hj = hip.clone().addScaledVector(V3(0, 0, 1), s * L.hipW);
    const knee = hj.clone().addScaledVector(dir(v(p, th), v(p, ab), s), L.thigh);
    const ank = knee.clone().addScaledVector(dir(v(p, th) - v(p, kn), v(p, ab), s), L.shin);
    const f = v(p, ft) * D;
    const toe = ank.clone().add(V3(L.foot * Math.cos(f), -L.foot * Math.sin(f) - .05, 0));
    const heel = ank.clone().add(V3(-.06 * Math.cos(f), .06 * Math.sin(f) - .05, 0));
    const sh = neck.clone().addScaledVector(lat, s * L.shW).addScaledVector(up, -.03);
    const elb = sh.clone().addScaledVector(dir(v(p, ua), v(p, aa), s), L.ua);
    const hand = elb.clone().addScaledVector(dir(v(p, ua) + v(p, el), v(p, aa), s), L.fa);
    Object.assign(J, { ['hip' + side]: hj, ['knee' + side]: knee, ['ank' + side]: ank, ['toe' + side]: toe, ['heel' + side]: heel, ['sh' + side]: sh, ['el' + side]: elb, ['hand' + side]: hand });
  }
  const roll = v(p, 'roll') * D;
  if (roll) { const c = Math.cos(roll), s = Math.sin(roll); for (const k in J) { const q = J[k]; const y = q.y * c - q.z * s, z = q.y * s + q.z * c; q.y = y; q.z = z; } }
  let minY = Infinity;
  for (const k in J) { const r = k === 'head' ? L.head : (k.startsWith('toe') || k.startsWith('heel') ? .02 : .045); minY = Math.min(minY, J[k].y - r); }
  const dy = p.hy !== undefined ? (GROUND - p.hy) * S - J.hip.y : -minY + v(p, 'lift') * S;
  for (const k in J) J[k].y += dy;
  return J;
}

// ---------- scène ----------
const ACCENT = 0xff7a3d, IRON = 0x2b2f3a, PROP = 0x3a3d47;
function capsule(r, len, mat) { const m = new THREE.Mesh(new THREE.CapsuleGeometry(r, Math.max(0.001, len - 2 * r), 6, 14), mat); m.castShadow = true; m.receiveShadow = true; return m; }
const UP = V3(0, 1, 0);
function place(mesh, a, b) { mesh.position.copy(a).add(b).multiplyScalar(.5); const d = b.clone().sub(a); mesh.quaternion.setFromUnitVectors(UP, d.normalize()); }

export function createFigure(scene) {
  const skin = new THREE.MeshStandardMaterial({ color: 0xece3d6, roughness: .48, metalness: .04 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: .55, metalness: .1 });
  const g = new THREE.Group(); scene.add(g);
  const seg = (r, len, mat = skin) => { const m = capsule(r, len, mat); g.add(m); return m; };
  const F = {
    torso: seg(.11, L.torso + .1), pelvis: seg(.1, L.hipW * 2 + .08), shoulders: seg(.065, L.shW * 2 + .02),
    head: new THREE.Mesh(new THREE.SphereGeometry(L.head, 24, 18), skin),
    thighN: seg(.075, L.thigh + .06), shinN: seg(.058, L.shin + .04), thighF: seg(.075, L.thigh + .06), shinF: seg(.058, L.shin + .04),
    uaN: seg(.05, L.ua + .03), faN: seg(.044, L.fa + .02), uaF: seg(.05, L.ua + .03), faF: seg(.044, L.fa + .02),
    handN: new THREE.Mesh(new THREE.SphereGeometry(.045, 16, 12), skin), handF: new THREE.Mesh(new THREE.SphereGeometry(.045, 16, 12), skin),
    footN: new THREE.Mesh(new THREE.BoxGeometry(.27, .06, .09), dark), footF: new THREE.Mesh(new THREE.BoxGeometry(.27, .06, .09), dark),
  };
  for (const k of ['head', 'handN', 'handF', 'footN', 'footF']) { F[k].castShadow = true; F[k].receiveShadow = true; g.add(F[k]); }
  const FX = V3(1, 0, 0);
  function foot(mesh, heel, toe) { mesh.position.copy(heel).add(toe).multiplyScalar(.5).add(V3(0, .03, 0)); const d = toe.clone().sub(heel); mesh.quaternion.setFromUnitVectors(FX, d.normalize()); }
  return {
    group: g,
    apply(J) {
      place(F.torso, J.hip, J.neck); place(F.pelvis, J.hipF, J.hipN); place(F.shoulders, J.shF, J.shN); F.head.position.copy(J.head);
      place(F.thighN, J.hipN, J.kneeN); place(F.shinN, J.kneeN, J.ankN); place(F.thighF, J.hipF, J.kneeF); place(F.shinF, J.kneeF, J.ankF);
      place(F.uaN, J.shN, J.elN); place(F.faN, J.elN, J.handN); place(F.uaF, J.shF, J.elF); place(F.faF, J.elF, J.handF);
      F.handN.position.copy(J.handN); F.handF.position.copy(J.handF); foot(F.footN, J.heelN, J.toeN); foot(F.footF, J.heelF, J.toeF);
    },
  };
}

function propsGroup(scene) { const g = new THREE.Group(); scene.add(g); return g; }
const matProp = new THREE.MeshStandardMaterial({ color: PROP, roughness: .7, metalness: .05 });
const matIron = new THREE.MeshStandardMaterial({ color: IRON, roughness: .35, metalness: .7 });
const matAccent = new THREE.MeshStandardMaterial({ color: ACCENT, roughness: .4, metalness: .2, emissive: ACCENT, emissiveIntensity: .25 });
const to2 = (q) => ({ x: q.x / S + 100, y: GROUND - q.y / S });
function box(w, h, d, mat = matProp) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.castShadow = true; m.receiveShadow = true; return m; }
function cyl(r, len, mat) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 20), mat); m.castShadow = true; return m; }

function buildProps(g, props, hold, J, roll) {
  while (g.children.length) g.remove(g.children[0]);
  for (const pr of props || []) {
    const anc = pr.anchor ? J[pr.anchor] : null;
    const a2 = anc ? to2(anc) : { x: 0, y: 0 };
    const z = (anc ? anc.z : 0) + (pr.z || 0) * S;
    if (pr.type === 'rect') {
      const x0 = a2.x + (pr.x || 0), y0 = a2.y + (pr.y || 0), h = pr.h === 'ground' ? Math.max(0, GROUND - y0) : pr.h;
      if (h <= 0) continue;
      const m = box(pr.w * S, h * S, (pr.d || 50) * S); m.position.set((x0 + pr.w / 2 - 100) * S, (GROUND - y0 - h / 2) * S, z); g.add(m);
    } else if (pr.type === 'circle') {
      const m = cyl(pr.r * S, .3, matProp); m.rotation.x = Math.PI / 2; m.position.set((a2.x + (pr.x || 0) - 100) * S, (GROUND - a2.y - (pr.y || 0)) * S, z); g.add(m);
    } else if (pr.type === 'line' || pr.type === 'band') {
      const A = pr.from ? J[pr.from].clone() : V3(-1, 0, 0), B = pr.to ? J[pr.to].clone() : V3(-1, 0, 0);
      A.add(V3((pr.fx || 0) * S, -(pr.fy || 0) * S, 0)); B.add(V3((pr.tx || 0) * S, -(pr.ty || 0) * S, 0));
      if (!pr.from) A.set(((pr.fx || 0) - 100) * S, (GROUND - (pr.fy || 0)) * S, z); if (!pr.to) B.set(((pr.tx || 0) - 100) * S, (GROUND - (pr.ty || 0)) * S, z);
      const len = A.distanceTo(B); const m = cyl(pr.type === 'band' ? .012 : .03, len, pr.type === 'band' ? matAccent : matProp); place(m, A, B); g.add(m);
    }
  }
  const rollQ = new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), (roll || 0) * D);
  const dumbbell = (at) => { const d = new THREE.Group(); const h = cyl(.016, .2, matIron); h.rotation.x = Math.PI / 2; d.add(h); for (const s of [-1, 1]) { const p = cyl(.05, .045, matIron); p.rotation.x = Math.PI / 2; p.position.z = s * .09; d.add(p); } d.position.copy(at); d.quaternion.copy(rollQ); g.add(d); };
  const barbell = (at, len = 1.7) => { const b = new THREE.Group(); const h = cyl(.014, len, matIron); h.rotation.x = Math.PI / 2; b.add(h); for (const s of [-1, 1]) for (const k of [0, 1]) { const p = cyl(.14 - k * .03, .03, k ? matAccent : matIron); p.rotation.x = Math.PI / 2; p.position.z = s * (len / 2 - .12 - k * .035); b.add(p); } b.position.copy(at); b.quaternion.copy(rollQ); g.add(b); };
  if (hold === 'db') { dumbbell(J.handN); dumbbell(J.handF); }
  else if (hold === 'db1') dumbbell(J.handN);
  else if (hold === 'bb-back') barbell(J.neck.clone().add(V3(-.04, .04, 0)));
  else if (hold === 'bb-hands') barbell(J.handN.clone().add(J.handF).multiplyScalar(.5));
  else if (hold === 'bb-hip') barbell(J.hip.clone().add(V3(0, .11, 0)), 1.5);
  else if (hold === 'kb') { const at = J.handN.clone().add(J.handF).multiplyScalar(.5); const b = new THREE.Mesh(new THREE.SphereGeometry(.075, 20, 14), matIron); b.position.copy(at).add(V3(.02, -.1, 0)); b.castShadow = true; g.add(b); const t = new THREE.Mesh(new THREE.TorusGeometry(.05, .012, 10, 20), matIron); t.position.copy(at).add(V3(.02, -.02, 0)); t.rotation.y = Math.PI / 2; g.add(t); }
}


// ---------- Machines (géométrie procédurale, même style que le mannequin) ----------
const matFrame = new THREE.MeshStandardMaterial({ color: 0x24262e, roughness: .45, metalness: .65 });
const matPad = new THREE.MeshStandardMaterial({ color: 0x7a3620, roughness: .85, metalness: .05 });
const matPlate = new THREE.MeshStandardMaterial({ color: 0x3a3d47, roughness: .5, metalness: .4 });
const mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; return m; };
const bar = (a, b, r = .025, mat = matFrame) => { const m = cyl(r, a.distanceTo(b), mat); place(m, a, b); return m; };
const boxAt = (w, h, d, x, y, z, mat = matFrame, rz = 0) => { const m = mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.z = rz; return m; };
const roller = (at, len = .42, r = .06) => { const m = mesh(new THREE.CylinderGeometry(r, r, len, 18), matPad); m.rotation.x = Math.PI / 2; m.position.copy(at); return m; };
function stack(g, x, z, h = 1.0, w = .32) {
  g.add(boxAt(w, h, .26, x, h / 2, z, matPlate));
  for (let i = 1; i < 9; i++) g.add(boxAt(w + .01, .012, .27, x, (h / 9) * i, z, matFrame));
  g.add(boxAt(w + .02, .05, .28, x, h * .35, z, matAccent));
  for (const dz of [-.1, .1]) g.add(bar(V3(x, 0, z + dz), V3(x, h + .35, z + dz), .012));
  g.add(boxAt(w + .16, .05, .4, x, h + .37, z, matFrame));
}
const mid = (a, b) => a.clone().add(b).multiplyScalar(.5);
const MACHINES = {
  // Presse horizontale : siège incliné, plateau qui suit les pieds, rails.
  'leg-press': {
    build(g, J, pose) {
      const tor = (pose.tor || 0) * D, hip = J.hip;
      g.add(boxAt(2.1, .06, .9, hip.x + .55, .03, 0));
      g.add(boxAt(.55, .07, .52, hip.x + .06, hip.y - .1, 0, matPad));
      g.add(boxAt(.4, hip.y - .14, .3, hip.x + .06, (hip.y - .14) / 2, 0));
      const up = V3(Math.sin(tor), Math.cos(tor), 0), c = hip.clone().addScaledVector(up, .36).add(V3(-.14 * Math.cos(tor), .14 * Math.sin(tor), 0));
      g.add(boxAt(.07, .78, .52, c.x, c.y, 0, matPad, -tor));
      for (const dz of [-.33, .33]) { g.add(bar(V3(hip.x + .3, .12, dz), V3(hip.x + 1.55, .12, dz), .03)); g.add(bar(V3(hip.x + .3, .12, dz), V3(hip.x + .3, .62, dz), .03)); }
      for (const dz of [-.3, .3]) g.add(bar(V3(hip.x - .05, hip.y, dz), V3(hip.x - .05, hip.y + .22, dz), .018));
    },
    update(g, J) {
      const a = mid(J.ankN, J.ankF), k = mid(J.kneeN, J.kneeF), d = a.clone().sub(k).normalize();
      const c = a.clone().addScaledVector(d, .14).add(V3(0, .04, 0));
      const p = boxAt(.06, .9, .9, c.x, c.y, c.z, matPlate, Math.atan2(d.y, d.x) - Math.PI / 2 + Math.PI / 2); p.rotation.z = Math.atan2(d.y, d.x); g.add(p);
      for (const dz of [-.45, .45]) { const w = mesh(new THREE.CylinderGeometry(.19, .19, .04, 24), matPlate); w.rotation.x = Math.PI / 2; w.position.set(c.x + .08, c.y, dz); g.add(w); }
      for (const dz of [-.33, .33]) g.add(bar(V3(c.x, .12, dz), V3(c.x - .2, .12, dz), .035, matPlate));
    },
  },
  // Leg extension : siège, pivot au genou, rouleau devant les chevilles, charge derrière.
  'leg-extension': {
    build(g, J) {
      const hip = J.hip;
      g.add(boxAt(.5, .07, .52, hip.x + .08, hip.y - .1, 0, matPad));
      g.add(boxAt(.07, .62, .5, hip.x - .2, hip.y + .26, 0, matPad, .08));
      for (const dz of [-.22, .22]) { g.add(bar(V3(hip.x - .05, .03, dz), V3(hip.x - .05, hip.y - .12, dz), .03)); g.add(bar(V3(hip.x + .25, .03, dz), V3(hip.x + .25, hip.y - .12, dz), .03)); }
      g.add(boxAt(1.1, .05, .7, hip.x - .1, .025, 0));
      for (const s of [-1, 1]) g.add(bar(J.hip.clone().add(V3(.05, .12, .3 * s)), J.hip.clone().add(V3(.25, .12, .3 * s)), .016));
      stack(g, hip.x - .8, 0, 1.0);
      g.add(bar(V3(hip.x - .8, 1.25, 0), V3(hip.x - .1, 1.25, 0), .03)); g.add(bar(V3(hip.x - .1, 1.25, 0), V3(hip.x - .1, .03, 0), .03));
    },
    update(g, J) {
      const k = mid(J.kneeN, J.kneeF), a = mid(J.ankN, J.ankF), d = a.clone().sub(k).normalize(), pad = a.clone().addScaledVector(d, .06).add(V3(.04, 0, 0));
      g.add(roller(pad, .46)); g.add(bar(k.clone().add(V3(.06, 0, 0)), pad, .022)); g.add(bar(k.clone().add(V3(.06, 0, -.3)), k.clone().add(V3(.06, 0, .3)), .03));
    },
  },
  // Leg curl allongé : banc, rouleau derrière les chevilles, pivot au genou, charge à la tête.
  'leg-curl': {
    build(g, J) {
      const hip = J.hip, top = hip.y - .12;
      g.add(boxAt(1.45, .09, .48, hip.x - .05, top, 0, matPad));
      g.add(boxAt(.4, .07, .44, hip.x + .55, top + .04, 0, matPad, -.12));
      for (const dx of [-.6, .5]) for (const dz of [-.18, .18]) g.add(bar(V3(hip.x + dx, .03, dz), V3(hip.x + dx, top - .05, dz), .03));
      g.add(boxAt(1.5, .05, .6, hip.x - .05, .025, 0));
      for (const s of [-1, 1]) g.add(bar(V3(hip.x + .75, top - .05, .22 * s), V3(hip.x + .95, top - .35, .22 * s), .016));
      stack(g, hip.x + 1.35, 0, .9);
    },
    update(g, J) {
      const k = mid(J.kneeN, J.kneeF), a = mid(J.ankN, J.ankF), d = a.clone().sub(k).normalize(), pad = a.clone().addScaledVector(d, .07);
      g.add(roller(pad, .46)); g.add(bar(k.clone().add(V3(0, -.02, 0)), pad, .022)); g.add(bar(k.clone().add(V3(0, -.02, -.3)), k.clone().add(V3(0, -.02, .3)), .03));
    },
  },
  // Poulie basse : colonne avec charge, câble vers la cheville éloignée.
  cable: {
    build(g, J) {
      const z = .95;
      g.add(boxAt(.14, 2.1, .14, 0, 1.05, z)); g.add(boxAt(.9, .05, .5, 0, .025, z)); g.add(boxAt(.14, .08, .5, 0, 2.12, z));
      stack(g, -.32, z, 1.0, .3);
      const pul = mesh(new THREE.CylinderGeometry(.06, .06, .05, 20), matPlate); pul.rotation.z = Math.PI / 2; pul.position.set(.1, .14, z - .1); g.add(pul);
      g.add(bar(V3(0, .9, z - .08), V3(0, 1.3, z - .08), .02));
    },
    update(g, J) {
      const A = V3(.1, .14, .85), B = J.ankF.clone().add(V3(0, .05, 0));
      g.add(bar(A, B, .011, matAccent));
      const cuff = mesh(new THREE.TorusGeometry(.075, .018, 10, 24), matPad); cuff.position.copy(B); cuff.rotation.x = Math.PI / 2; g.add(cuff);
    },
  },
  // Mollets debout : cadre derrière, coussins sur les épaules, marche sous les pieds, charge.
  calf: {
    build(g, J) {
      const x = -.42;
      for (const dz of [-.32, .32]) g.add(bar(V3(x, .03, dz), V3(x, 2.05, dz), .035));
      g.add(boxAt(.1, .08, .74, x, 2.08, 0)); g.add(boxAt(.8, .05, .9, x + .1, .025, 0));
      stack(g, x - .35, 0, 1.0, .3);
    },
    update(g, J) {
      const up = J.neck.clone().sub(J.hip).normalize();
      for (const sh of [J.shN, J.shF]) { const c = sh.clone().addScaledVector(up, .09); g.add(boxAt(.26, .1, .13, c.x, c.y, c.z, matPad)); }
      const c = mid(J.shN, J.shF).addScaledVector(up, .1), piv = V3(-.42, 2.0, 0);
      g.add(bar(c.clone().add(V3(0, 0, -.2)), c.clone().add(V3(0, 0, .2)), .025)); g.add(bar(piv, c, .028));
      for (const s of [-1, 1]) g.add(bar(c.clone().add(V3(0, 0, .2 * s)), c.clone().add(V3(.25, .1, .2 * s)), .016));
    },
  },
};
function makeMachine(scene, kind, J0, pose0) {
  const def = MACHINES[kind]; if (!def) return null;
  const st = new THREE.Group(), dyn = new THREE.Group(); scene.add(st); scene.add(dyn);
  def.build(st, J0, pose0);
  return { update(J) { while (dyn.children.length) dyn.remove(dyn.children[0]); def.update(dyn, J); }, dispose() { scene.remove(st); scene.remove(dyn); } };
}

function makeScene(alpha = true) {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x3a3540, .85));
  const sun = new THREE.DirectionalLight(0xfff2e6, 2.2); sun.position.set(2.4, 4.2, 2.8); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.camera.left = sun.shadow.camera.bottom = -2.2; sun.shadow.camera.right = sun.shadow.camera.top = 2.2; sun.shadow.camera.near = .5; sun.shadow.camera.far = 12; sun.shadow.radius = 4; sun.shadow.bias = -.0008;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xff9a62, .5); fill.position.set(-3, 1.5, -2); scene.add(fill);
  const rim = new THREE.DirectionalLight(0x7fd7ff, .45); rim.position.set(-1, 2.5, 3.5); scene.add(rim);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(2.3, 48), new THREE.MeshStandardMaterial({ color: 0x16161b, roughness: 1, transparent: true, opacity: alpha ? .85 : 1 }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = -.002; disc.receiveShadow = true; scene.add(disc);
  const sh = new THREE.Mesh(new THREE.CircleGeometry(2.3, 48), new THREE.ShadowMaterial({ opacity: .45 })); sh.rotation.x = -Math.PI / 2; sh.receiveShadow = true; scene.add(sh);
  return scene;
}
function makeRenderer(canvas, w, h) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); r.setSize(w, h, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.outputColorSpace = THREE.SRGBColorSpace;
  return r;
}
const VIEWS = { tq: { az: 38, el: 16 }, front: { az: 80, el: 14 }, side: { az: 4, el: 12 }, back: { az: 140, el: 16 } };
function frame(J) { let min = V3(Infinity, Infinity, Infinity), max = V3(-Infinity, -Infinity, -Infinity); for (const k in J) { min.min(J[k]); max.max(J[k]); } min.y = 0; return { c: min.clone().add(max).multiplyScalar(.5), ext: Math.max(max.x - min.x, max.y - min.y, max.z - min.z) }; }

export function mount(el, anim, opts = {}) {
  const canvas = document.createElement('canvas'); canvas.className = 'c3d'; el.querySelectorAll('canvas.c3d').forEach(c => c.remove()); el.prepend(canvas);
  const scene = makeScene(true), fig = createFigure(scene), pg = propsGroup(scene);
  const pose0 = RIG.interpolate(anim.frames, 0), mach = anim.machine ? makeMachine(scene, anim.machine, joints(pose0), pose0) : null;
  const cam = new THREE.PerspectiveCamera(30, 1, .1, 40);
  let w = el.clientWidth || 300, h = el.clientHeight || 300; const r = makeRenderer(canvas, w, h); cam.aspect = w / h; cam.updateProjectionMatrix();
  const ro = new ResizeObserver(() => { w = el.clientWidth; h = el.clientHeight; if (w && h) { r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } }); ro.observe(el);
  const view = VIEWS[anim.view || 'tq']; let az = view.az, elv = view.el, dAz = 0, dEl = 0, dragging = false, lastX = 0, lastY = 0, idle = 0;
  const target = V3(0, .9, 0); let dist = 3.2;
  canvas.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; lastY = e.clientY; canvas.setPointerCapture(e.pointerId); idle = 0; });
  canvas.addEventListener('pointermove', e => { if (!dragging) return; dAz += (e.clientX - lastX) * .5; dEl = Math.max(-25, Math.min(40, dEl - (e.clientY - lastY) * .3)); lastX = e.clientX; lastY = e.clientY; });
  canvas.addEventListener('pointerup', () => { dragging = false; }); canvas.addEventListener('pointercancel', () => { dragging = false; });
  let raf, running = true; const t0 = performance.now();
  function tick(now) {
    if (!running) return;
    const t = (now - t0) / 1000;
    const pose = RIG.interpolate(anim.frames, t); const J = joints(pose); fig.apply(J); buildProps(pg, anim.props, anim.hold, J, pose.roll); if (mach) mach.update(J);
    const fr = frame(J); target.lerp(V3(fr.c.x, Math.max(.45, fr.c.y), fr.c.z), .06); dist += ((opts.dist || 1) * Math.max(2.6, fr.ext * 2.1 + 1.1) * (mach ? 1.45 : 1) - dist) * .06;
    if (!dragging) idle += 1 / 60; const sway = dragging ? 0 : Math.sin(t * .35) * 7;
    const A = (az + dAz + sway) * D, E = (elv + dEl) * D;
    cam.position.set(target.x + dist * Math.cos(E) * Math.sin(A), target.y + dist * Math.sin(E), target.z + dist * Math.cos(E) * Math.cos(A)); cam.lookAt(target);
    r.render(scene, cam); raf = requestAnimationFrame(tick);
  }
  raf = requestAnimationFrame(tick);
  return () => { running = false; cancelAnimationFrame(raf); ro.disconnect(); r.dispose(); r.forceContextLoss(); };
}

// Vignettes : rendu unique hors écran, mis en cache.
let thumbCtx = null; const thumbCache = new Map();
export function thumb(anim, key) {
  if (thumbCache.has(key)) return thumbCache.get(key);
  if (!thumbCtx) { const canvas = document.createElement('canvas'); const r = makeRenderer(canvas, 220, 220); r.setPixelRatio(1.5); const scene = makeScene(true); thumbCtx = { r, scene, fig: createFigure(scene), pg: propsGroup(scene), cam: new THREE.PerspectiveCamera(30, 1, .1, 40), canvas }; }
  const { r, scene, fig, pg, cam, canvas } = thumbCtx;
  const f = anim.frames; const t = f.length > 1 ? f[0].d + f[1].d * .999 : f[0].d * .999;
  const pose = RIG.interpolate(f, t); const J = joints(pose); fig.apply(J); buildProps(pg, anim.props, anim.hold, J, pose.roll);
  const mach = anim.machine ? makeMachine(scene, anim.machine, J, pose) : null; if (mach) mach.update(J);
  const fr = frame(J); const view = VIEWS[anim.view || 'tq']; const dist = Math.max(2.6, fr.ext * 2.1 + 1.1) * (mach ? 1.45 : 1), A = view.az * D, E = view.el * D;
  const target = V3(fr.c.x, Math.max(.45, fr.c.y), fr.c.z);
  cam.position.set(target.x + dist * Math.cos(E) * Math.sin(A), target.y + dist * Math.sin(E), target.z + dist * Math.cos(E) * Math.cos(A)); cam.lookAt(target);
  r.render(scene, cam); if (mach) mach.dispose(); const url = canvas.toDataURL('image/png'); thumbCache.set(key, url); return url;
}
window.RIG3D = { mount, thumb, joints };
