// The two extra sets: a bedroom at 3 am and a beach far, far away.
import * as THREE from "three";
import { NOINK } from "./vendor/ink";
import { untone } from "./vendor/shade";
import { canvasTex, lam } from "./street";

type C3 = [number, number, number];
export type Tone = { lit: C3; shade: C3; lift: C3 };
export const TONES: Record<"street" | "bedroom" | "beach", Tone> = {
  street: { lit: [1.5, 1.42, 1.26], shade: [0.42, 0.4, 0.56], lift: [0.04, 0.05, 0.1] },
  bedroom: { lit: [0.5, 0.6, 1.05], shade: [0.17, 0.2, 0.46], lift: [0.012, 0.018, 0.06] },
  beach: { lit: [1.55, 1.45, 1.22], shade: [0.46, 0.44, 0.6], lift: [0.05, 0.06, 0.1] },
};

const adder = (root: THREE.Group) => (geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x: number, y: number, z: number, shadow = true) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true;
  root.add(m); return m;
};
const sunLight = (root: THREE.Group, dir: C3, size: number) => {
  const sun = new THREE.DirectionalLight("#ffffff", 2.8);
  sun.position.set(...dir).normalize().multiplyScalar(40);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 90 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  root.add(sun, sun.target);
};
const flat = (map: THREE.Texture | null, color = "#ffffff") => new THREE.MeshBasicMaterial({ map, color, fog: false });

export const buildBedroom = () => {
  const root = new THREE.Group(), add = adder(root);
  sunLight(root, [-0.55, 0.9, 1.0], 6);
  const paper = canvasTex(1024, 1024, (g) => {
    g.fillStyle = "#7f93d6"; g.fillRect(0, 0, 1024, 1024);
    g.fillStyle = "#8c9fe0"; for (let x = 0; x < 1024; x += 128) g.fillRect(x, 0, 64, 1024);
  });
  add(new THREE.BoxGeometry(7, 5, 0.2), lam("", paper), 0, 2.5, -2.1, false);
  add(new THREE.BoxGeometry(0.2, 5, 9), lam("#7587cc"), -2.6, 2.5, 1, false);
  add(new THREE.BoxGeometry(0.2, 5, 9), lam("#7587cc"), 2.6, 2.5, 1, false);
  add(new THREE.BoxGeometry(7, 0.1, 9), lam("#a87458"), 0, -0.05, 1, false);
  add(new THREE.BoxGeometry(7, 0.22, 0.08), lam("#dfe3f5"), 0, 0.11, -1.96, false);

  // window with the moon
  const night = canvasTex(512, 640, (g) => {
    const k = g.createLinearGradient(0, 0, 0, 640); k.addColorStop(0, "#141c4a"); k.addColorStop(1, "#3c4c9a");
    g.fillStyle = k; g.fillRect(0, 0, 512, 640);
    g.fillStyle = "#fff3c4"; g.beginPath(); g.arc(170, 200, 74, 0, 7); g.fill();
    g.fillStyle = "#1c2658"; g.beginPath(); g.arc(205, 180, 66, 0, 7); g.fill();
    g.fillStyle = "#ffffff"; for (const [x, y, r] of [[380, 90, 5], [430, 230, 4], [330, 330, 5], [90, 400, 4], [440, 440, 5], [240, 500, 4], [300, 160, 3]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  });
  const frame = lam("#f2ead8");
  add(new THREE.BoxGeometry(1.06, 1.3, 0.08), frame, -0.86, 2.55, -1.97);
  const pane = add(new THREE.PlaneGeometry(0.9, 1.14), flat(night), -0.86, 2.55, -1.92, false); pane.castShadow = false;
  add(new THREE.BoxGeometry(0.05, 1.14, 0.05), frame, -0.86, 2.55, -1.9);
  add(new THREE.BoxGeometry(0.9, 0.05, 0.05), frame, -0.86, 2.55, -1.9);

  // bed
  const wood = lam("#a5613f"), sheet = lam("#f1f0f7");
  add(new THREE.BoxGeometry(1.7, 1.25, 0.12), wood, 0, 0.72, -1.88);
  add(new THREE.BoxGeometry(1.55, 0.42, 2.9), sheet, 0, 0.34, -0.4);
  add(new THREE.BoxGeometry(1.66, 0.3, 3.0), wood, 0, 0.15, -0.4);
  const pillow = add(new THREE.SphereGeometry(0.5, 32, 20), sheet, 0, 0.92, -1.62); pillow.scale.set(1.15, 0.62, 0.3);
  const quilt = canvasTex(1024, 1024, (g) => {
    const cols = ["#f0784a", "#f6b04c", "#e8605f", "#f4d27a"];
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) { g.fillStyle = cols[(x * 3 + y * 5) % 4]; g.fillRect(x * 205, y * 205, 205, 205); }
    g.strokeStyle = "#241726"; g.lineWidth = 6; for (let i = 0; i <= 5; i++) { g.strokeRect(i * 205, -9, 0.1, 1040); g.strokeRect(-9, i * 205, 1040, 0.1); }
  });
  add(new THREE.BoxGeometry(1.72, 0.5, 2.0), lam("", quilt), 0, 0.6, 0.16);
  const roll = add(new THREE.CylinderGeometry(0.09, 0.09, 1.74, 20), sheet, 0, 0.84, -0.84); roll.rotation.z = Math.PI / 2;

  // nightstand, clock
  add(new THREE.BoxGeometry(0.56, 0.72, 0.5), wood, 1.16, 0.36, -1.6);
  add(new THREE.BoxGeometry(0.46, 0.22, 0.04), lam("#c47a50"), 1.16, 0.5, -1.33);
  add(new THREE.BoxGeometry(0.44, 0.24, 0.16), lam("#30344f"), 1.08, 0.84, -1.5);
  const clock = canvasTex(256, 128, (g) => {
    g.fillStyle = "#170d1c"; g.fillRect(0, 0, 256, 128);
    g.fillStyle = "#ff6a5a"; g.font = "900 92px Consolas, monospace"; g.textAlign = "center"; g.fillText("3:07", 128, 96);
  });
  add(new THREE.PlaneGeometry(0.38, 0.19), new THREE.MeshBasicMaterial({ map: clock, color: new THREE.Color(1.7, 1.7, 1.7) }), 1.08, 0.84, -1.415, false);
  return { root, fog: new THREE.Fog("#20285a", 30, 60) };
};

export const buildBeach = () => {
  const root = new THREE.Group(), add = adder(root);
  sunLight(root, [0.7, 1.25, 0.65], 12);
  const sand = canvasTex(1024, 1024, (g) => {
    g.fillStyle = "#f6dc9c"; g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 220; i++) {
      const a = Math.abs(Math.sin(i * 91.7) * 43758.5) % 1, b = Math.abs(Math.sin(i * 47.3) * 24634.6) % 1;
      g.fillStyle = i % 2 ? "rgba(200,140,80,0.25)" : "rgba(255,250,225,0.5)"; g.beginPath(); g.ellipse(a * 1024, b * 1024, 10 + b * 24, 3 + a * 5, 0, 0, 7); g.fill();
    }
  });
  sand.wrapS = sand.wrapT = THREE.RepeatWrapping; sand.repeat.set(10, 6);
  const floor = add(new THREE.PlaneGeometry(60, 26), lam("", sand), 0, 0, -1, false); floor.rotation.x = -Math.PI / 2;
  const band = (z0: number, z1: number, color: string, y: number) => {
    const m = add(new THREE.PlaneGeometry(900, z0 - z1), flat(null, "#" + untone(color).getHexString()), 0, y, (z0 + z1) / 2, false);
    m.rotation.x = -Math.PI / 2; m.layers.set(NOINK); return m;
  };
  const foam = band(-10.4, -12, "#ffffff", 0.02);
  band(-11.4, -22, "#5fd6d0", 0.03); band(-22, -60, "#2fb4cc", 0.04); band(-60, -500, "#2a86c4", 0.05);
  const crests = [-15, -20, -27, -36, -48].map((z, i) => { const m = band(z, z - 0.28 - i * 0.12, "#c9f4f0", 0.06); m.scale.x = 0.012 + i * 0.006; return m; });
  const isle = lam("#5fae62");
  const i1 = add(new THREE.SphereGeometry(30, 32, 16), isle, -62, -14, -210, false); i1.scale.set(1.5, 0.9, 1);
  const i2 = add(new THREE.SphereGeometry(22, 32, 16), isle, 70, -10, -230, false); i2.scale.set(1.8, 0.8, 1);

  // palms
  const trunk = lam("#b07a4c"), leaf = [lam("#3fa552"), lam("#58bb55")], nut = lam("#7a4a30");
  const palm = (x: number, z: number, h: number, bend: number) => {
    const pts = [0, 0.35, 0.7, 1].map((u) => new THREE.Vector3(x + bend * u * u, h * u, z));
    const curve = new THREE.CatmullRomCurve3(pts);
    add(new THREE.TubeGeometry(curve, 24, 0.13, 10), trunk, 0, 0, 0);
    for (let i = 0; i < 9; i++) {
      const p = curve.getPoint(i / 9), r = add(new THREE.TorusGeometry(0.135, 0.022, 6, 16), trunk, p.x, p.y, p.z); r.rotation.x = Math.PI / 2;
    }
    const top = pts[3];
    for (let i = 0; i < 9; i++) {
      const g = new THREE.PlaneGeometry(0.62, 2.0, 2, 10); g.translate(0, 1.0, 0);
      const a = g.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < a.count; k++) {
        const u = a.getY(k) / 2, w = Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1)) ** 0.7, ang = 0.5 + u * 1.9;
        a.setXYZ(k, a.getX(k) * w, Math.cos(ang) * 1.15 * u * 1.5 + 0.1 - Math.abs(a.getX(k)) * 0.5 * w, Math.sin(ang * 0.75) * 1.9 * u);
      }
      g.computeVertexNormals();
      const m = add(g, leaf[i % 2], top.x, top.y, top.z); m.rotation.y = (i / 9) * Math.PI * 2 + 0.2;
    }
    for (const [dx, dz] of [[0.14, 0.12], [-0.13, 0.13], [0.02, -0.15]]) add(new THREE.SphereGeometry(0.12, 16, 12), nut, top.x + dx, top.y - 0.08, top.z + dz);
  };
  palm(-1.9, -3.6, 3.5, 0.7); palm(2.5, -6.2, 4.4, -0.8);

  // umbrella, towel, ball
  const stripes = canvasTex(1024, 64, (g) => { for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? "#fff6e6" : "#ef5350"; g.fillRect((i * 1024) / 12, 0, 1024 / 12 + 1, 64); } });
  const um = add(new THREE.ConeGeometry(1.15, 0.55, 24, 1, true), lam("", stripes), 1.55, 2.05, -2.6); um.rotation.z = -0.16;
  const pole = add(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 10), lam("#f4efe2"), 1.4, 1.1, -2.6); pole.rotation.z = -0.16;
  const towel = add(new THREE.BoxGeometry(0.9, 0.03, 1.9), lam("#3f8fd0"), 1.35, 0.02, -1.9); towel.rotation.y = 0.2;
  const ballTex = canvasTex(512, 256, (g) => { ["#ef5350", "#fff6e6", "#ffd24a", "#fff6e6", "#3f8fd0", "#fff6e6"].forEach((c, i) => { g.fillStyle = c; g.fillRect((i * 512) / 6, 0, 86, 256); }); });
  const ball = add(new THREE.SphereGeometry(0.25, 32, 20), lam("", ballTex), -0.95, 0.25, -0.9); ball.rotation.set(0.5, 0.4, 0.5);

  const sky = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { a: { value: untone("#d6f1f4") }, b: { value: untone("#7cc8ee") }, c: { value: untone("#3f97dc") } },
    vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 a; uniform vec3 b; uniform vec3 c; varying vec3 d; void main(){ float e = normalize(d).y; gl_FragColor = vec4(mix(mix(a, b, smoothstep(0.0, 0.16, e)), c, smoothstep(0.16, 0.6, e)), 1.0); }",
  }));
  sky.layers.set(NOINK); sky.renderOrder = -10; root.add(sky);
  return {
    root, fog: new THREE.Fog(untone("#d6f1f4").getHex(), 60, 420),
    update: (f: number) => {
      foam.position.z = -11.2 + 0.35 * Math.sin(f / 16);
      crests.forEach((m, i) => { m.position.x = 3 * Math.sin(f / 40 + i * 2) + (i % 2 ? 3 : -3); });
    },
  };
};
