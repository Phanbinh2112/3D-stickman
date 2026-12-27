// A sunny little street built from simple geometry with painted canvas textures.
import * as THREE from "three";
import { NOINK } from "./vendor/ink";
import { TONE, twoTone, untone } from "./vendor/shade";

const SUN = new THREE.Vector3(0.62, 1.15, 0.6).normalize();
const FOG = "#b8d0ec";

const rng = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

export const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  return t;
};
export const lam = (color: string, map?: THREE.Texture) =>
  twoTone(new THREE.MeshLambertMaterial({ color: map ? "#ffffff" : color, map: map ?? null, side: THREE.DoubleSide }));

const facade = (wall: string, door: string, seed: number, w: number, h: number) => {
  const PX = 150; // px per metre
  return canvasTex(w * PX, h * PX, (g) => {
    const r = rng(seed), CW = w * PX, CH = h * PX;
    g.fillStyle = wall; g.fillRect(0, 0, CW, CH);
    for (let i = 0; i < 70; i++) { // painterly patches
      g.fillStyle = r() > 0.5 ? "rgba(255,255,255,0.06)" : "rgba(60,30,60,0.06)";
      g.fillRect(r() * CW, r() * CH, 40 + r() * 150, 14 + r() * 26);
    }
    g.fillStyle = "rgba(60,40,70,0.35)"; g.fillRect(0, CH - 60, CW, 60);
    const frame = (x: number, y: number, ww: number, hh: number, fill: string) => {
      g.fillStyle = "#241726"; g.fillRect(x - 18, y - 18, ww + 36, hh + 36);
      g.fillStyle = "#fbf3e2"; g.fillRect(x - 13, y - 13, ww + 26, hh + 26);
      g.fillStyle = "#241726"; g.fillRect(x - 4, y - 4, ww + 8, hh + 8);
      g.fillStyle = fill; g.fillRect(x, y, ww, hh);
    };
    const win = (x: number, y: number) => {
      frame(x, y, 120, 165, "#7fb9dc");
      g.fillStyle = "rgba(255,255,255,0.5)";
      g.beginPath(); g.moveTo(x + 14, y + 110); g.lineTo(x + 84, y + 10); g.lineTo(x + 112, y + 10); g.lineTo(x + 34, y + 130); g.fill();
      g.fillStyle = "#fbf3e2"; g.fillRect(x + 56, y, 8, 165); g.fillRect(x, y + 78, 120, 8);
      g.fillStyle = "#241726"; g.fillRect(x - 30, y + 180, 180, 30);
      g.fillStyle = door; g.fillRect(x - 25, y + 185, 170, 20);
    };
    const n = 3, step = CW / n;
    for (let floor = 0; floor < Math.floor(h / 2.6); floor++)
      for (let i = 0; i < n; i++) {
        const x = step * (i + 0.5) - 60, y = CH - 340 - floor * 390;
        if (floor === 0 && i === 1) {
          frame(x - 10, CH - 330, 140, 325, door);
          g.fillStyle = "rgba(0,0,0,0.18)"; g.fillRect(x + 8, CH - 300, 104, 110); g.fillRect(x + 8, CH - 165, 104, 130);
          g.fillStyle = "#ffd86b"; g.beginPath(); g.arc(x + 112, CH - 170, 9, 0, 7); g.fill();
        } else if (y > 20) win(x, y);
      }
  });
};

const roofTex = (color: string) => canvasTex(512, 512, (g) => {
  g.fillStyle = color; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = "rgba(40,15,35,0.5)"; g.lineWidth = 6;
  for (let y = 0; y < 8; y++) for (let x = -1; x < 8; x++) {
    g.beginPath(); g.arc(x * 64 + (y % 2) * 32 + 32, y * 64, 34, 0, Math.PI); g.stroke();
  }
});

const pavers = () => {
  const t = canvasTex(1024, 1024, (g) => {
    const r = rng(77);
    g.fillStyle = "#8d7f86"; g.fillRect(0, 0, 1024, 1024);
    for (let y = 0; y < 8; y++) for (let x = -1; x < 5; x++) {
      const k = Math.floor(r() * 3);
      g.fillStyle = ["#e2cfb2", "#d8c3a6", "#ead9be"][k];
      g.beginPath(); g.roundRect(x * 256 + (y % 2) * 128 + 5, y * 128 + 5, 246, 118, 14); g.fill();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.9, 40);
  return t;
};

export const buildStreet = () => {
  const root = new THREE.Group();
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x: number, y: number, z: number, shadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true;
    root.add(m); return m;
  };

  // two-tone light colours: warm sun, cool violet shade
  TONE.uLitCol.value.set(1.5, 1.42, 1.26);
  TONE.uShadeCol.value.set(0.42, 0.4, 0.56);
  TONE.uShadeLift.value.set(0.04, 0.05, 0.1);
  TONE.uSat.value = 1.12;

  const sun = new THREE.DirectionalLight("#fff3e0", 2.8);
  sun.position.copy(SUN).multiplyScalar(50).add(new THREE.Vector3(0, 0, -12));
  sun.target.position.set(0, 0, -12);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 110 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  root.add(sun, sun.target);

  // ground
  const path = add(new THREE.PlaneGeometry(3.8, 80), lam("", pavers()), 0, 0, -28, false); path.rotation.x = -Math.PI / 2;
  const lawn = lam("#79bd55");
  add(new THREE.BoxGeometry(30, 0.14, 80), lawn, -16.9, 0.02, -28, false);
  add(new THREE.BoxGeometry(30, 0.14, 80), lawn, 16.9, 0.02, -28, false);

  // houses
  const walls = ["#f08f6a", "#f6cf6d", "#7cc4b4", "#e9e0cf", "#e2758a", "#8db3e2"];
  const doors = ["#2f7f86", "#c8403c", "#f2a03d", "#3f6fb0", "#f6d365", "#b5483f"];
  const roofs = ["#b5483f", "#4f6f9f", "#a8552f", "#7a4a78"];
  let n = 0;
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++, n++) {
    const w = 5.6, dep = 5, h = [5.4, 6.6, 5.0, 7.2, 5.8, 6.4][(i + (s > 0 ? 2 : 0)) % 6];
    const z = (s > 0 ? -7.5 : -3.2) - i * 6.7, x = s * (4.0 + dep / 2);
    const c = walls[(n * 5 + 1) % 6], side = lam(c);
    const front = lam("", facade(c, doors[(n * 5 + 2) % 6], 11 + n * 7, w, h));
    const mats = [side, side, side, side, side, side]; mats[s > 0 ? 1 : 0] = front;
    add(new THREE.BoxGeometry(dep, h, w), mats, x, h / 2, z);
    const sh = new THREE.Shape(); sh.moveTo(-dep / 2 - 0.45, 0); sh.lineTo(0, 2.3); sh.lineTo(dep / 2 + 0.45, 0); sh.closePath();
    const rt = roofTex(roofs[n % 4]); rt.wrapS = rt.wrapT = THREE.RepeatWrapping; rt.repeat.set(0.45, 0.45);
    add(new THREE.ExtrudeGeometry(sh, { depth: w + 0.5, bevelEnabled: false }), lam("", rt), x, h, z - w / 2 - 0.25);
    add(new THREE.BoxGeometry(0.6, 1.5, 0.6), lam("#a35a48"), x + s * 1.0, h + 2.0, z - 1.2);
    add(new THREE.BoxGeometry(0.9, 0.22, 1.5), lam("#d9cbb8"), s * 3.6, 0.15, z);
  }

  // trees
  const trunk = lam("#8a5a3c"), greens = [lam("#4fa047"), lam("#62b34d"), lam("#3f8f4a")];
  const tree = (x: number, z: number, k: number) => {
    add(new THREE.CylinderGeometry(0.11 * k, 0.17 * k, 1.9 * k, 10), trunk, x, 0.95 * k, z);
    ([[0, 2.5, 0, 0.95], [0.5, 2.1, 0.25, 0.65], [-0.5, 2.15, -0.1, 0.68]] as const).forEach(([dx, y, dz, r], i) =>
      add(new THREE.IcosahedronGeometry(r * k, 4), greens[i], x + dx * k, y * k, z + dz * k));
  };
  tree(-2.75, -6.6, 1.0); tree(2.75, -10.9, 1.1); tree(-2.8, -13.3, 1.15); tree(2.8, -17.6, 1.0); tree(-2.8, -20, 1.1); tree(2.8, -24.3, 1.1);

  // picket fence + lamp posts
  const white = lam("#fbf3e2"), iron = lam("#38434f"), glow = lam("#ffe9a8");
  for (const s of [-1, 1]) for (let z = 1; z > -36; z -= 0.42) {
    if (Math.abs(((z + 100 + (s > 0 ? 7.5 : 3.2)) % 6.7) - 0) < 0.8) continue;
    add(new THREE.BoxGeometry(0.06, 0.62, 0.2), white, s * 2.15, 0.36, z);
  }
  for (const [x, z] of [[2.0, -5.2], [-2.0, -10], [2.0, -14.5], [-2.0, -17]] as const) {
    add(new THREE.CylinderGeometry(0.05, 0.08, 3.1, 10), iron, x, 1.55, z);
    add(new THREE.CylinderGeometry(0.2, 0.13, 0.42, 8), glow, x, 3.3, z);
    add(new THREE.ConeGeometry(0.28, 0.24, 8), iron, x, 3.62, z);
  }

  // bunting
  const flagMats = ["#e8483f", "#f6c945", "#3f8fd0", "#5bb562"].map((c) => lam(c));
  [-7.6, -12.5, -18].forEach((z, k) => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) { const u = i / 16; pts.push(new THREE.Vector3(-4 + 8 * u, 5.0 - 3.2 * u * (1 - u), z)); }
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.018, 5), iron, 0, 0, 0, false);
    for (let i = 1; i < 16; i++) {
      const g = new THREE.Shape(); g.moveTo(-0.17, 0); g.lineTo(0.17, 0); g.lineTo(0, -0.42); g.closePath();
      add(new THREE.ShapeGeometry(g), flagMats[(i + k) % 4], pts[i].x, pts[i].y, z, false);
    }
  });

  // the end of the street
  const hill = lam("#6fb05c");
  for (const [x, z, r] of [[-22, -88, 24], [16, -96, 28], [48, -90, 24], [-58, -92, 28]] as const) add(new THREE.SphereGeometry(r, 40, 24), hill, x, -r * 0.55, z, false);
  const gate = lam("", facade("#e9e0cf", "#c8403c", 5, 9, 7));
  add(new THREE.BoxGeometry(9, 7, 4), gate, 0, 3.5, -52, false);
  const gs = new THREE.Shape(); gs.moveTo(-5, 0); gs.lineTo(0, 3.4); gs.lineTo(5, 0); gs.closePath();
  add(new THREE.ExtrudeGeometry(gs, { depth: 4.5, bevelEnabled: false }), lam("#b5483f"), 0, 7, -54.2, false);

  // sky + clouds (never outlined)
  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { a: { value: untone("#c9def2") }, b: { value: untone("#6fa6e6") }, c: { value: untone("#3f7fd6") } },
    vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 a; uniform vec3 b; uniform vec3 c; varying vec3 d; void main(){ float e = normalize(d).y; gl_FragColor = vec4(mix(mix(a, b, smoothstep(0.0, 0.2, e)), c, smoothstep(0.2, 0.6, e)), 1.0); }",
  }));
  sky.layers.set(NOINK); sky.renderOrder = -10; root.add(sky);
  const cloud = canvasTex(512, 256, (g) => {
    for (const [c, dy] of [["#c9d6f0", 10], ["#ffffff", -4]] as const) {
      g.fillStyle = c;
      for (const [x, y, r] of [[120, 160, 60], [200, 115, 80], [300, 125, 72], [390, 165, 54]]) { g.beginPath(); g.arc(x, y + dy, r, 0, 7); g.fill(); }
      g.beginPath(); g.roundRect(70, 158 + dy, 370, 60, 30); g.fill();
    }
  });
  const clouds: THREE.Mesh[] = [];
  for (const [x, y, z, k] of [[-30, 62, -170, 40], [34, 88, -190, 46], [6, 42, -200, 30], [-75, 58, -120, 40]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(k, k / 2), new THREE.MeshBasicMaterial({ map: cloud, transparent: true, depthWrite: false, fog: false }));
    m.position.set(x, y, z); m.layers.set(NOINK); clouds.push(m); root.add(m);
  }

  return {
    root,
    fog: new THREE.Fog(untone(FOG).getHex(), 22, 190),
    update: (f: number, cam: THREE.Camera) => { clouds.forEach((m, i) => { m.position.x += 0; m.quaternion.copy(cam.quaternion); m.position.y = [62, 88, 42, 58][i] + Math.sin(f / 60 + i) * 0.2; }); },
  };
};
