// Our own flat cartoon cast, drawn on a canvas and shown as camera-facing cards.
// Design space: 900 x 1200 units, soles at y = 1150, centre x = 450.
import * as THREE from "three";
import { NOINK } from "./vendor/ink";

const INK = "#241726";
const LINE = 13;
export const SU = 0.0019; // metres per design unit (a figure is ~1.75 m tall)
const W = 900, H = 1200, RES = 1.4;

export type Look = {
  skin: string; top: string; legs: string; shoes: string;
  scarf?: string; hair?: string; hairStyle?: "short" | "bun";
  hat?: boolean; shades?: boolean; moustache?: string; tag?: [string, string]; flowers?: string;
};
export type Pose = {
  back?: boolean;                       // seen from behind: no face
  face: "happy" | "shock" | "smile" | "awkward" | "flat" | "tired" | "dizzy";
  blink?: boolean;
  look?: number;                        // pupils / features shift, -1..1
  armL: [number, number];               // upper, lower arm angle in degrees: 0 = down, 90 = out, 180 = up
  armR: [number, number];
  bob?: number; tilt?: number; sweat?: number;
  reach?: number;                       // arm length multiplier (stretching)
  legs?: [[number, number], [number, number]]; // upper, lower leg swing in degrees, + = screen right
  roll?: number;                        // whole-body lean in degrees, + = clockwise
  lift?: number;                        // metres off the ground
  slide?: number;                       // sunglasses: 0 = on, 1 = slid down the nose
};

type G = CanvasRenderingContext2D;
type P = [number, number];

const outlined = (g: G, path: () => void, fill: string, line = LINE) => {
  g.beginPath(); path(); g.fillStyle = fill; g.fill();
  g.lineWidth = line; g.strokeStyle = INK; g.stroke();
};
const limb = (g: G, pts: P[], color: string, w: number) => {
  const run = () => {
    g.beginPath(); g.moveTo(...pts[0]);
    if (pts.length === 3) g.quadraticCurveTo(...pts[1], ...pts[2]); else g.lineTo(...pts[1]);
    g.stroke();
  };
  g.lineWidth = w + LINE * 1.7; g.strokeStyle = INK; run();
  g.lineWidth = w; g.strokeStyle = color; run();
};

export function drawCharacter(g: G, look: Look, p: Pose) {
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, W * RES, H * RES);
  g.setTransform(RES, 0, 0, RES, 0, 0);
  g.lineCap = "round"; g.lineJoin = "round";
  const bob = p.bob ?? 0;
  const hipY = 850 + bob, shY = 610 + bob, cx = 450;

  // legs + shoes stay planted
  if (p.legs) p.legs.forEach(([a, b], i) => {
    const r = Math.PI / 180, L = 138, hip: P = [cx + (i ? 26 : -26), hipY];
    const kn: P = [hip[0] + Math.sin(a * r) * L, hip[1] + Math.cos(a * r) * L];
    const ft: P = [kn[0] + Math.sin(b * r) * L, kn[1] + Math.cos(b * r) * L];
    limb(g, [hip, [2 * kn[0] - (hip[0] + ft[0]) / 2, 2 * kn[1] - (hip[1] + ft[1]) / 2], ft], look.legs, 34);
    outlined(g, () => g.ellipse(ft[0] + 18, ft[1] + 8, 46, 24, (-b * r) / 2, 0, Math.PI * 2), look.shoes);
  });
  else for (const s of [-1, 1]) {
    limb(g, [[cx + s * 38, hipY], [cx + s * 50, 1000], [cx + s * 52, 1118]], look.legs, 34);
    outlined(g, () => g.ellipse(cx + s * 66, 1128, 46, 24, 0, 0, Math.PI * 2), look.shoes);
  }

  const arm = (s: number, [a, b]: [number, number]) => {
    const r = Math.PI / 180, sh: P = [cx + s * 78, shY + 38], AL = 138 * (p.reach ?? 1);
    const el: P = [sh[0] + s * Math.sin(a * r) * AL, sh[1] + Math.cos(a * r) * AL];
    const ha: P = [el[0] + s * Math.sin(b * r) * AL, el[1] + Math.cos(b * r) * AL];
    // control point pushed past the elbow so the curve really bends there
    const k: P = [2 * el[0] - (sh[0] + ha[0]) / 2, 2 * el[1] - (sh[1] + ha[1]) / 2];
    limb(g, [sh, k, ha], look.top, 32);
    outlined(g, () => g.arc(ha[0], ha[1], 31, 0, Math.PI * 2), look.skin);
  };
  const raised = (a: [number, number]) => a[0] > 70;
  if (!raised(p.armL)) arm(-1, p.armL);
  if (!raised(p.armR)) arm(1, p.armR);

  // torso: a soft bean
  outlined(g, () => {
    g.moveTo(cx - 70, shY);
    g.bezierCurveTo(cx - 118, shY + 80, cx - 112, hipY + 30, cx - 58, hipY + 42);
    g.quadraticCurveTo(cx, hipY + 54, cx + 58, hipY + 42);
    g.bezierCurveTo(cx + 112, hipY + 30, cx + 118, shY + 80, cx + 70, shY);
    g.closePath();
  }, look.top);
  g.save(); g.clip(); // painted shade on the side away from the sun
  if (look.flowers) for (const [x, y] of [[-62, 690], [30, 650], [70, 745], [-20, 770], [-75, 830], [45, 850]]) {
    g.fillStyle = look.flowers;
    for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(cx + x + 15 * Math.cos(k * 1.257), y + bob + 15 * Math.sin(k * 1.257), 11, 0, 7); g.fill(); }
    g.fillStyle = "#ffd84d"; g.beginPath(); g.arc(cx + x, y + bob, 8, 0, 7); g.fill();
  }
  g.fillStyle = "rgba(70,50,120,0.20)";
  g.beginPath(); g.ellipse(cx - 120, 760 + bob, 85, 220, 0, 0, Math.PI * 2); g.fill();
  g.restore();
  if (look.tag) {
    outlined(g, () => g.roundRect(cx - 74, 668 + bob, 148, 104, 12), "#ffffff", 9);
    g.fillStyle = "#e0483e"; g.beginPath(); g.roundRect(cx - 69, 673 + bob, 138, 36, [8, 8, 0, 0]); g.fill();
    g.textAlign = "center"; g.fillStyle = "#ffffff"; g.font = "900 24px Arial"; g.fillText(look.tag[0], cx, 700 + bob);
    g.fillStyle = INK; g.font = "900 26px Arial"; g.fillText(look.tag[1], cx, 748 + bob);
  }
  if (raised(p.armL)) arm(-1, p.armL);
  if (raised(p.armR)) arm(1, p.armR);

  if (look.scarf) {
    outlined(g, () => g.roundRect(cx + 18, shY + 6, 50, 150, 14), look.scarf);
    outlined(g, () => g.roundRect(cx - 98, shY - 32, 196, 58, 28), look.scarf);
  }

  // head
  g.save();
  g.translate(cx, 430 + bob); g.rotate(((p.tilt ?? 0) * Math.PI) / 180);
  if (look.hairStyle === "bun") outlined(g, () => g.arc(0, -205, 52, 0, Math.PI * 2), look.hair!);
  const head = () => g.ellipse(0, 0, 176, 170, 0, 0, Math.PI * 2);
  outlined(g, head, look.skin, LINE + 2);
  g.save(); g.beginPath(); head(); g.clip();
  g.fillStyle = "rgba(90,60,140,0.13)";
  g.beginPath(); g.ellipse(-150, 40, 90, 210, 0.25, 0, Math.PI * 2); g.fill();
  if (look.hair) {
    g.fillStyle = look.hair; g.strokeStyle = INK; g.lineWidth = LINE;
    g.beginPath();
    if (p.back) g.rect(-200, -200, 400, 275);
    else { g.moveTo(-200, -30); g.quadraticCurveTo(-120, -90, -40, -92); g.quadraticCurveTo(90, -95, 200, -20); g.lineTo(200, -220); g.lineTo(-200, -220); g.closePath(); }
    g.fill(); g.stroke();
  }
  g.restore();
  g.beginPath(); head(); g.lineWidth = LINE + 2; g.strokeStyle = INK; g.stroke();

  if (!p.back) {
    const dx = (p.look ?? 0) * 34;
    for (const s of [-1, 1]) {
      const ex = dx + s * 62;
      g.strokeStyle = INK; g.fillStyle = INK; g.lineWidth = 12;
      if (p.face === "dizzy") {
        g.beginPath(); g.moveTo(ex - 24, -26); g.lineTo(ex + 24, 22); g.moveTo(ex + 24, -26); g.lineTo(ex - 24, 22); g.stroke();
      } else if (p.blink) { g.beginPath(); g.moveTo(ex - 24, 2); g.lineTo(ex + 24, 2); g.stroke(); }
      else if (p.face === "shock" || p.face === "tired") {
        if (p.face === "tired") { g.fillStyle = "rgba(90,60,140,0.35)"; g.beginPath(); g.ellipse(ex, 24, 50, 42, 0, 0, 7); g.fill(); }
        outlined(g, () => g.ellipse(ex, -6, 40, 48, 0, 0, Math.PI * 2), "#ffffff", 10);
        g.fillStyle = INK; g.beginPath(); g.arc(ex + (p.look ?? 0) * 12, -4, 11, 0, Math.PI * 2); g.fill();
      } else { g.beginPath(); g.ellipse(ex, 0, 17, 25, 0, 0, Math.PI * 2); g.fill(); }
      const worried = p.face === "shock" || p.face === "tired" || p.face === "awkward" || p.face === "dizzy";
      const by = p.face === "shock" || p.face === "tired" ? -92 : -60;
      g.lineWidth = 13; g.beginPath();
      if (worried) { g.moveTo(ex - s * 26, by - 8); g.lineTo(ex + s * 28, by + 10); }
      else if (p.face === "flat") { g.moveTo(ex - 28, by + 6); g.lineTo(ex + 28, by + 6); }
      else { g.moveTo(ex - 28, by + 4); g.quadraticCurveTo(ex, by - 14, ex + 28, by + 4); }
      g.stroke();
    }
    if (p.face === "happy") {
      outlined(g, () => { g.moveTo(dx - 62, 62); g.quadraticCurveTo(dx, 78, dx + 62, 62); g.quadraticCurveTo(dx + 46, 134, dx, 134); g.quadraticCurveTo(dx - 46, 134, dx - 62, 62); g.closePath(); }, "#5a1e28", 11);
      g.fillStyle = "#e86e78"; g.beginPath(); g.ellipse(dx, 119, 26, 11, 0, 0, Math.PI * 2); g.fill();
    } else if (p.face === "smile") {
      g.lineWidth = 12; g.beginPath(); g.moveTo(dx - 44, 70); g.quadraticCurveTo(dx, 104, dx + 44, 70); g.stroke();
    } else if (p.face === "awkward") {
      outlined(g, () => g.roundRect(dx - 66, 66, 132, 46, 20), "#ffffff", 11);
      g.lineWidth = 6; g.beginPath(); g.moveTo(dx - 62, 89); g.lineTo(dx + 62, 89);
      for (const x of [-33, 0, 33]) { g.moveTo(dx + x, 68); g.lineTo(dx + x, 110); }
      g.stroke();
    } else if (p.face === "flat" || p.face === "tired") {
      g.lineWidth = 12; g.beginPath(); g.moveTo(dx - 34, 90); g.lineTo(dx + 34, 90); g.stroke();
    } else if (p.face === "dizzy") {
      g.lineWidth = 12; g.beginPath(); g.moveTo(dx - 54, 92);
      for (let k = 0; k < 4; k++) g.quadraticCurveTo(dx - 40 + k * 27, k % 2 ? 114 : 70, dx - 27 + k * 27, 92);
      g.stroke();
    } else outlined(g, () => g.ellipse(dx, 92, 19, 25, 0, 0, Math.PI * 2), "#5a1e28", 10);
    if (look.moustache) outlined(g, () => {
      g.moveTo(dx, 48); g.bezierCurveTo(dx + 40, 30, dx + 66, 74, dx + 104, 44); g.bezierCurveTo(dx + 92, 96, dx + 30, 92, dx, 66);
      g.bezierCurveTo(dx - 30, 92, dx - 92, 96, dx - 104, 44); g.bezierCurveTo(dx - 66, 74, dx - 40, 30, dx, 48); g.closePath();
    }, look.moustache, 8);
    if (look.shades) {
      const y = -8 + 56 * (p.slide ?? 0);
      g.lineWidth = 14; g.strokeStyle = INK; g.beginPath(); g.moveTo(-172, y - 24); g.lineTo(172, y - 24); g.stroke();
      for (const s of [-1, 1]) {
        outlined(g, () => g.roundRect(dx + s * 66 - 54, y - 34, 108, 68, [10, 10, 34, 34]), "#1d2a44", 11);
        g.strokeStyle = "rgba(255,255,255,0.75)"; g.lineWidth = 9; g.beginPath(); g.moveTo(dx + s * 66 - 28, y + 6); g.lineTo(dx + s * 66 - 6, y - 18); g.stroke();
      }
    }
    if (p.sweat) {
      const y = -70 + 60 * p.sweat;
      outlined(g, () => { g.moveTo(-138, y - 42); g.quadraticCurveTo(-104, y + 6, -138, y + 12); g.quadraticCurveTo(-172, y + 6, -138, y - 42); g.closePath(); }, "#8fd6ff", 8);
    }
  }
  if (look.hat) {
    outlined(g, () => { g.moveTo(-112, -112); g.quadraticCurveTo(-104, -262, 0, -258); g.quadraticCurveTo(104, -262, 112, -112); g.closePath(); }, "#f4d58a");
    outlined(g, () => g.ellipse(0, -112, 236, 40, 0, 0, Math.PI * 2), "#f4d58a");
    g.fillStyle = "#e0483e"; g.strokeStyle = INK; g.lineWidth = 9;
    g.beginPath(); g.moveTo(-111, -150); g.quadraticCurveTo(0, -122, 111, -150); g.lineTo(108, -186); g.quadraticCurveTo(0, -158, -108, -186); g.closePath(); g.fill(); g.stroke();
  }
  g.restore();
}

/** Flat effect card (bursts, stars, dust, thought bubble); draw() works in a w x h px canvas. */
export class Card {
  readonly mesh: THREE.Mesh;
  private g: G;
  private tex: THREE.CanvasTexture;
  constructor(private w: number, private h: number, metres: number) {
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    this.g = cv.getContext("2d")!;
    this.tex = new THREE.CanvasTexture(cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(metres, (metres * h) / w),
      new THREE.MeshBasicMaterial({ map: this.tex, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, fog: false }));
    this.mesh.layers.set(NOINK); this.mesh.visible = false;
  }
  show(pos: [number, number, number], scale: number, cam: THREE.Camera, draw: (g: G) => void) {
    this.mesh.visible = scale > 0.01;
    if (!this.mesh.visible) return;
    this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, this.w, this.h);
    this.g.lineJoin = "round"; this.g.lineCap = "round";
    draw(this.g); this.tex.needsUpdate = true;
    this.mesh.position.set(...pos); this.mesh.scale.setScalar(scale); this.mesh.quaternion.copy(cam.quaternion);
  }
}

/** A yaw-only billboard that redraws itself for each pose. */
export class Actor {
  readonly mesh: THREE.Mesh;
  private g: G;
  private tex: THREE.CanvasTexture;
  constructor(private look: Look, x: number, z: number, tint: [number, number, number] = [1.16, 1.12, 1.08]) {
    const cv = document.createElement("canvas");
    cv.width = W * RES; cv.height = H * RES;
    this.g = cv.getContext("2d")!;
    this.tex = new THREE.CanvasTexture(cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 8;
    const geo = new THREE.PlaneGeometry(W * SU, H * SU);
    geo.translate(0, (1150 - H / 2) * SU, 0);
    const mat = new THREE.MeshBasicMaterial({ map: this.tex, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide, color: new THREE.Color(...tint) });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.position.set(x, 0, z);
    this.mesh.castShadow = true;
    this.mesh.layers.set(NOINK);
  }
  update(pose: Pose, cam: THREE.Vector3) {
    drawCharacter(this.g, this.look, pose);
    this.tex.needsUpdate = true;
    this.mesh.visible = true;
    this.mesh.position.y = pose.lift ?? 0;
    this.mesh.rotation.set(0, Math.atan2(cam.x - this.mesh.position.x, cam.z - this.mesh.position.z), (-(pose.roll ?? 0) * Math.PI) / 180, "YXZ");
  }
}
