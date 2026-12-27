// Sets for the Atlantic letter: the island, the living sea, the hut and the Orkney beach.
import * as THREE from "three";
import { NOINK } from "../vendor/ink";
import { TONE, untone } from "../vendor/shade";
import { canvasTex, lam } from "../street";

type C3 = [number, number, number];
type Mood = { lit: C3; shade: C3; lift: C3; sky: [string, string, string]; fog: [number, number]; tint: C3; sea: string; foam: string };
export const MOODS = {
  day: { lit: [1.45, 1.42, 1.32], shade: [0.42, 0.44, 0.6], lift: [0.04, 0.05, 0.1], sky: ["#dcebf0", "#9ccbe6", "#5a9fd6"], fog: [60, 420], tint: [1.1, 1.09, 1.07], sea: "#3f9fb4", foam: "#e4f6f4" },
  june: { lit: [1.62, 1.5, 1.24], shade: [0.46, 0.44, 0.56], lift: [0.05, 0.05, 0.08], sky: ["#fdf0cf", "#9ad8ee", "#48a4e4"], fog: [70, 460], tint: [1.16, 1.12, 1.04], sea: "#35aec0", foam: "#f4fffa" },
  jan: { lit: [0.98, 1.08, 1.3], shade: [0.36, 0.42, 0.62], lift: [0.05, 0.06, 0.11], sky: ["#cfd9e6", "#a9bace", "#8499b6"], fog: [14, 130], tint: [0.92, 0.98, 1.1], sea: "#587f98", foam: "#e6eef6" },
  storm: { lit: [0.6, 0.7, 0.95], shade: [0.2, 0.24, 0.42], lift: [0.02, 0.03, 0.07], sky: ["#5f7088", "#3c4a64", "#262f48"], fog: [10, 90], tint: [0.78, 0.85, 1.02], sea: "#48708a", foam: "#dbe8f0" },
  gold: { lit: [1.7, 1.38, 1.0], shade: [0.5, 0.38, 0.54], lift: [0.06, 0.04, 0.08], sky: ["#ffe2a8", "#f7b98c", "#8fa8d8"], fog: [60, 400], tint: [1.18, 1.05, 0.94], sea: "#4a9cae", foam: "#fff2da" },
  hut: { lit: [1.35, 0.98, 0.62], shade: [0.36, 0.24, 0.26], lift: [0.03, 0.015, 0.02], sky: ["#1a1418", "#1a1418", "#1a1418"], fog: [30, 60], tint: [1.12, 0.96, 0.8], sea: "#000000", foam: "#000000" },
} satisfies Record<string, Mood>;
export type MoodId = keyof typeof MOODS;
export type SetId = "island" | "ocean" | "hut" | "orkney" | "map";

const ss = (a: number, b: number, x: number) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
const adder = (root: THREE.Object3D) => (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, shadow = true) => {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; root.add(m); return m;
};
const stones = (base: string, w = 512, h = 256) => canvasTex(w, h, (g) => {
  g.fillStyle = "#4a4148"; g.fillRect(0, 0, w, h); let y = 4, r = 0;
  while (y < h) { let x = r % 2 ? -34 : 4; while (x < w) { const k = Math.abs(Math.sin(x * 12.9 + y * 7.1)), ww = 48 + 46 * k; g.fillStyle = "#" + new THREE.Color(base).offsetHSL(0, 0, (k - 0.5) * 0.13).getHexString(); g.beginPath(); g.roundRect(x, y, ww - 6, 38, 12); g.fill(); x += ww; } y += 44; r++; }
});

// ---------------------------------------------------------------- the sea: a toon wave patch that follows the camera
export const SEA_Y = -0.32;
export const wave = (x: number, z: number, t: number, amp: number) =>
  amp * (0.5 * Math.sin(x * 0.42 + z * 0.3 + t * 1.5) + 0.32 * Math.sin(z * 0.75 - x * 0.2 + t * 2.0) + 0.18 * Math.sin(x * 1.15 + z * 0.9 - t * 2.6));
const buildSea = () => {
  const root = new THREE.Group(), N = 110, S = 92;
  const geo = new THREE.PlaneGeometry(S, S, N, N); geo.rotateX(-Math.PI / 2); geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array((N + 1) ** 2 * 3), 3));
  const mat = lam("#ffffff"); mat.vertexColors = true; const patch = new THREE.Mesh(geo, mat); patch.frustumCulled = false; patch.receiveShadow = true;
  const farMat = lam("#ffffff"), far = new THREE.Mesh(new THREE.RingGeometry(44, 900, 64).rotateX(-Math.PI / 2), farMat); far.position.y = -0.04;
  root.add(patch, far); for (const m of [patch, far]) m.layers.set(NOINK);
  const pos = geo.attributes.position as THREE.BufferAttribute, col = geo.attributes.color as THREE.BufferAttribute, c = new THREE.Color(), a = new THREE.Color(), b = new THREE.Color();
  return {
    root,
    update: (cx: number, cz: number, t: number, amp: number, mood: Mood) => {
      root.position.set(Math.round(cx / 2) * 2, SEA_Y, Math.round(cz / 2) * 2); a.set(mood.sea); b.set(mood.foam); farMat.color.set(mood.sea);
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), z = pos.getZ(i), e = 1 - ss(34, 44, Math.max(Math.abs(x), Math.abs(z))), h = wave(x + root.position.x, z + root.position.z, t, 1);
        pos.setY(i, h * amp * e); c.copy(a).lerp(b, 0.85 * ss(0.5, 0.78, h) * e); col.setXYZ(i, c.r, c.g, c.b);
      }
      pos.needsUpdate = col.needsUpdate = true; geo.computeVertexNormals();
    },
  };
};

// ---------------------------------------------------------------- the island (shore at z = -4, village and hill toward +z)
export const ground = (x: number, z: number) => {
  const r = 1 - Math.hypot(x / 46, (z - 34) / 40), n = Math.sin(x * 0.23) * Math.cos(z * 0.19) + 0.5 * Math.sin(x * 0.51 + z * 0.4);
  return -1.6 + 1.6 * ss(0, 0.055, r) + ss(0.36, 0.98, r) * (25 + 2.2 * n) + ss(0.3, 0.5, r) * n * 0.5;
};
const buildIsland = () => {
  const root = new THREE.Group(), add = adder(root);
  const N = 150, geo = new THREE.PlaneGeometry(104, 96, N, N); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, 34);
  const p = geo.attributes.position as THREE.BufferAttribute, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = ground(x, z), r = 1 - Math.hypot(x / 46, (z - 34) / 40), n = Math.sin(x * 0.9 + z * 0.5) * Math.sin(z * 0.7 - x * 0.3);
    p.setY(i, y); c.set(r < 0.062 ? "#bcae95" : y > 19 + n * 2 ? "#8f8b8a" : n > 0.35 ? "#7fa856" : "#6c9a4c"); col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const mat = lam("#ffffff"); mat.vertexColors = true; add(geo, mat, 0, 0, 0, false);
  const rock = lam("#8a8385"), thatch = lam("#c9a75e"), wall = lam("", stones("#a39a96")), door = lam("#5a3c2c"), dark = lam("#2c2630");
  const cottage = (x: number, z: number, rot: number) => {
    const g = new THREE.Group(), a = adder(g); a(new THREE.BoxGeometry(4.2, 1.7, 2.6), wall, 0, 0.85, 0);
    const roof = a(new THREE.CylinderGeometry(1.62, 1.62, 4.6, 20, 1, false, 0, Math.PI), thatch, 0, 1.55, 0); roof.rotation.set(0, 0, Math.PI / 2); roof.scale.set(0.72, 1, 1);
    a(new THREE.BoxGeometry(0.8, 1.35, 0.1), door, -0.5, 0.68, -1.33); a(new THREE.BoxGeometry(0.55, 0.45, 0.1), dark, 1.05, 1.05, -1.33);
    for (const dx of [-1.6, 0, 1.6]) { const t = a(new THREE.TorusGeometry(1.2, 0.03, 6, 20, Math.PI), dark, dx, 1.55, 0); t.rotation.y = Math.PI / 2; t.scale.set(1.36, 0.98, 1); }
    g.position.set(x, ground(x, z), z); g.rotation.y = rot; root.add(g);
  };
  cottage(-5.6, 9, 0.18); cottage(0.6, 11.5, 0); cottage(7, 9.5, -0.2); cottage(12.5, 13, -0.35); cottage(-11.5, 12.5, 0.35);
  const boulder = (x: number, y: number, z: number, s: number, sy = 0.8) => { const m = add(new THREE.IcosahedronGeometry(s, 2), rock, x, y, z); m.scale.y = sy; m.rotation.set(x, z, 0); return m; };
  for (const [x, z, s] of [[-3.2, -3.4, 0.55], [-4.2, -3.0, 0.8], [3.6, -3.5, 0.7], [4.7, -2.9, 0.45], [-6.4, -3.4, 0.5], [6.6, -3.6, 0.9]]) boulder(x, 0.1, z, s);
  for (const [x, z, h, w] of [[-34, -62, 26, 9], [40, -84, 34, 11], [-62, -30, 18, 8]]) {
    const st = add(new THREE.ConeGeometry(w, h, 9, 4), rock, x, h / 2 - 2, z, false); st.rotation.y = x;
    add(new THREE.ConeGeometry(w * 0.36, h * 0.34, 9), lam("#eef0ee"), x, h - 2 - h * 0.17 + 0.3, z, false).rotation.y = x;
  }
  return { root };
};

const buildHut = () => {
  const root = new THREE.Group(), add = adder(root), wall = lam("", stones("#8d8078", 1024, 512)), wood = lam("#8a5a3a"), beam = lam("#5e3d2a");
  add(new THREE.BoxGeometry(9, 4, 0.2), wall, 0, 2, -2.6, false); for (const x of [-4, 4]) add(new THREE.BoxGeometry(0.2, 4, 9), lam("#7a6c66"), x, 2, 1, false);
  add(new THREE.BoxGeometry(9, 0.1, 10), lam("#6b5140"), 0, -0.05, 1, false); for (const y of [3.1]) for (const z of [-2, -0.4, 1.2]) add(new THREE.BoxGeometry(9, 0.2, 0.2), beam, 0, y, z);
  add(new THREE.BoxGeometry(4.4, 0.12, 0.95), wood, 0, 0.82, 0); for (const x of [-1.9, 1.9]) for (const z of [-0.35, 0.35]) add(new THREE.BoxGeometry(0.13, 0.8, 0.13), beam, x, 0.4, z);
  // hearth, shelf, hanging lamp
  add(new THREE.BoxGeometry(1.5, 1.5, 0.4), lam("#5c5258"), -2.7, 0.75, -2.35); const fire = add(new THREE.PlaneGeometry(0.95, 0.9), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.0, 0.25), fog: false }), -2.7, 0.6, -2.13, false);
  add(new THREE.BoxGeometry(2.2, 0.08, 0.35), wood, 1.9, 2.05, -2.35); for (const x of [1.1, 1.5, 2.4]) add(new THREE.CylinderGeometry(0.12, 0.14, 0.32, 14), lam(x === 1.5 ? "#a8624a" : "#7d8d8a"), x, 2.25, -2.35);
  const lamp = add(new THREE.SphereGeometry(0.13, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.7, 0.7), fog: false }), 0.1, 2.5, -0.5, false); void lamp;
  return { root, fire };
};

const buildOrkney = () => {
  const root = new THREE.Group(), add = adder(root);
  const sand = canvasTex(1024, 1024, (g) => { g.fillStyle = "#ecd2a0"; g.fillRect(0, 0, 1024, 1024); for (let i = 0; i < 160; i++) { const a = Math.abs(Math.sin(i * 91.7) * 43758.5) % 1, b = Math.abs(Math.sin(i * 47.3) * 24634.6) % 1; g.fillStyle = i % 2 ? "rgba(180,120,80,0.22)" : "rgba(255,248,225,0.45)"; g.beginPath(); g.ellipse(a * 1024, b * 1024, 10 + b * 24, 3 + a * 5, 0, 0, 7); g.fill(); } });
  sand.wrapS = sand.wrapT = THREE.RepeatWrapping; sand.repeat.set(9, 5);
  const f = add(new THREE.PlaneGeometry(70, 24), lam("", sand), 0, 0.589, 7.6, false); f.rotation.x = -Math.PI / 2 - 0.09;
  const grass = lam("#86a552"), cliff = lam("#a88468");
  for (const [x, z, s] of [[-34, -34, 15], [30, -48, 18], [52, -30, 12]]) { const a = add(new THREE.CylinderGeometry(s, s * 1.12, 7, 18), cliff, x, 2.6, z, false); a.scale.x = 1.7; const b = add(new THREE.CylinderGeometry(s * 0.96, s * 1.01, 0.9, 18), grass, x, 6.4, z, false); b.scale.x = 1.7; }
  for (const [x, z, s] of [[-2.8, -1.6, 0.5], [3.4, -2.2, 0.7], [2.4, 0.4, 0.22]]) { const m = add(new THREE.IcosahedronGeometry(s, 2), lam("#94888a"), x, -0.2, z); m.scale.y = 0.65; }
  return { root };
};

/** rocks that slide past in the open-sea shot */
const buildOcean = () => {
  const root = new THREE.Group(), add = adder(root), rock = lam("#7f7a80");
  for (const [x, z, s, h] of [[2.2, -3.2, 1.3, 1.5], [3.8, -4.4, 1.9, 1.9], [0.6, -5.2, 1.0, 1.3], [8.4, -2.7, 1.15, 0.5], [9.8, -3.4, 0.9, 0.45]]) { const m = add(new THREE.IcosahedronGeometry(s, 2), rock, x, SEA_Y, z); m.scale.y = h; m.rotation.y = x; }
  return { root };
};

export const buildWorld = () => {
  const all = new THREE.Group(), sea = buildSea(), island = buildIsland(), hut = buildHut(), orkney = buildOrkney(), ocean = buildOcean();
  const sun = new THREE.DirectionalLight("#ffffff", 2.8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 120 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  const u = { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 a; uniform vec3 b; uniform vec3 c; varying vec3 d; void main(){ float e = normalize(d).y; gl_FragColor = vec4(mix(mix(a, b, smoothstep(0.0, 0.16, e)), c, smoothstep(0.16, 0.6, e)), 1.0); }" }));
  sky.layers.set(NOINK); sky.renderOrder = -10; sky.frustumCulled = false;
  const fog = new THREE.Fog("#fff", 1, 2);
  all.add(sun, sun.target, sky, sea.root, island.root, hut.root, orkney.root, ocean.root);
  return {
    root: all, fog,
    /** switch set + mood; call after the camera is placed */
    dress: (set: SetId, moodId: MoodId, cam: THREE.Vector3, focus: THREE.Vector3, frame: number, amp: number) => {
      const m: Mood = MOODS[moodId];
      island.root.visible = set === "island"; hut.root.visible = set === "hut"; orkney.root.visible = set === "orkney"; ocean.root.visible = set === "ocean";
      sea.root.visible = set === "island" || set === "ocean" || set === "orkney"; sky.visible = set !== "map";
      TONE.uLitCol.value.set(...m.lit); TONE.uShadeCol.value.set(...m.shade); TONE.uShadeLift.value.set(...m.lift);
      u.a.value.copy(untone(m.sky[0])); u.b.value.copy(untone(m.sky[1])); u.c.value.copy(untone(m.sky[2])); fog.color.copy(u.a.value); [fog.near, fog.far] = m.fog;
      sky.position.copy(cam); sun.target.position.copy(focus); sun.position.set(-0.6, 1.1, set === "hut" ? 1 : 0.15).normalize().multiplyScalar(50).add(focus);
      if (sea.root.visible) sea.update(cam.x, cam.z, frame / 30, amp, m);
      const k = 1 + 0.18 * Math.sin(frame * 0.9) + 0.1 * Math.sin(frame * 2.3); (hut.fire.material as THREE.MeshBasicMaterial).color.setRGB(2.4 * k, 1.0 * k, 0.25 * k);
    },
  };
};
