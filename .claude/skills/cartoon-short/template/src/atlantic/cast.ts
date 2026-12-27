// The Atlantic-letter cast: the approved character sheet redrawn as posable canvas cards.
// Units: head radius = 1, head centre = (0, 0), y down, soles at y = 4.9.
import * as THREE from "three";
import { NOINK } from "../vendor/ink";

export const INK = "#1d1822";
export const M = 0.265; // metres per unit
export type G = CanvasRenderingContext2D;
export type P = [number, number];

export type Look = {
  hat?: "bowler" | "tam" | "beanie" | "scarf" | "officer"; hatCol?: string; band?: string;
  coat?: string; frock?: boolean; shirt: string; vest?: string; tie?: string; stripes?: string; suspenders?: string; belt?: boolean; shawl?: string; chain?: boolean;
  hair?: string; lock?: boolean; mous?: "curl" | "droopy"; bushy?: boolean; stubble?: boolean; freckles?: boolean; blush?: boolean; w?: number;
};
export type Pose = {
  eyes?: "open" | "wide" | "lid" | "happy" | "shut"; mouth?: "smirk" | "laugh" | "gasp" | "frown" | "flat" | "shout";
  brow?: number;              // + worried, - cross
  look?: number; lookY?: number; blink?: boolean; sweat?: boolean;
  handL?: P; handR?: P;       // where the hands are, in units
  front?: boolean;            // arms drawn over the body
  bob?: number; tilt?: number; roll?: number; lift?: number; walk?: number; squash?: number;
  talk?: { o: number; w: number; t: number }; // talking mouth: open 0-1, width, teeth; replaces `mouth` (see src/acting.ts)
  hold?: (g: G) => void;      // prop drawn in front of the body, under the hands
};

export const LOOKS = {
  he: { hat: "bowler", hatCol: "#7a5a3a", band: "#3a2414", coat: "#8a7148", shirt: "#f4ecd8", vest: "#5e3b2a", tie: "#b8322a", hair: "#7a3e1e", lock: true, mous: "curl", w: 0.6 },
  elder: { hat: "tam", hatCol: "#2f4a78", band: "#c8382e", shirt: "#8b6b4a", belt: true, hair: "#e8e4da", bushy: true, w: 0.68 },
  woman: { hat: "scarf", hatCol: "#b5362f", shirt: "#4a3f5c", shawl: "#6f8f6a", hair: "#5a3a22", blush: true, w: 0.66 },
  captain: { hat: "officer", hatCol: "#26304e", coat: "#26304e", frock: true, shirt: "#efe6d2", hair: "#2a2024", mous: "droopy", stubble: true, w: 0.74 },
  sailor1: { hat: "beanie", hatCol: "#b03a2e", shirt: "#f2ede0", stripes: "#2c4a86", hair: "#3a2a20", stubble: true, w: 0.62 },
  sailor2: { hat: "beanie", hatCol: "#3c7a68", shirt: "#5b7ea6", suspenders: "#4a2f1c", belt: true, hair: "#c8642a", lock: true, freckles: true, w: 0.54 },
  sailor3: { hat: "beanie", hatCol: "#d29a34", shirt: "#7a4a44", belt: true, hair: "#2a2024", mous: "droopy", w: 0.72 },
  sailor4: { hat: "beanie", hatCol: "#4a5a8a", shirt: "#e9dcc0", stripes: "#a83a34", hair: "#6a4a2a", bushy: true, w: 0.64 },
  officer: { hat: "officer", hatCol: "#f4f2ea", coat: "#1c2a52", frock: true, shirt: "#ffffff", vest: "#e8e2d0", chain: true, hair: "#8a8a8a", mous: "curl", w: 0.8 },
  orkney: { hat: "tam", hatCol: "#6a5a3a", band: "#e0b040", shirt: "#c08a4a", suspenders: "#3a2a1a", belt: true, hair: "#a8602a", bushy: true, w: 0.7 },
  islander: { hat: "scarf", hatCol: "#3f6fa0", shirt: "#7a4a3a", shawl: "#d0a860", hair: "#8a8a8a", w: 0.6 },
} satisfies Record<string, Look>;

const shadeHex = (c: string, k: number) => { // k<0 darker, k>0 lighter
  const n = new THREE.Color(c).lerp(new THREE.Color(k < 0 ? "#000" : "#fff"), Math.abs(k)); return "#" + n.getHexString();
};
/** closed Catmull-Rom curve through the points, or a polygon */
export const trace = (g: G, p: P[], smooth = true, closed = true) => {
  g.beginPath(); const n = p.length, at = (i: number) => (closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]);
  g.moveTo(...p[0]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    if (smooth) g.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
    else g.lineTo(...c);
  }
  if (closed) g.closePath();
};
/** filled ink-lined shape with the heavy line on its right side */
export const shape = (g: G, p: P[], fill: string | CanvasGradient, lw = 0.05, smooth = true, heavy = 0.03) => {
  if (heavy) { g.save(); g.translate(heavy, heavy * 0.6); trace(g, p, smooth); g.fillStyle = g.strokeStyle = INK; g.lineWidth = lw; g.fill(); g.stroke(); g.restore(); }
  trace(g, p, smooth); g.fillStyle = fill; g.fill(); g.lineWidth = lw; g.strokeStyle = INK; g.stroke();
};
export const line = (g: G, p: P[], lw: number, col = INK, smooth = true) => { trace(g, p, smooth, false); g.lineWidth = lw; g.strokeStyle = col; g.stroke(); };
export const oval = (x: number, y: number, rx: number, ry: number, n = 14): P[] => Array.from({ length: n }, (_, i) => [x + rx * Math.cos((i / n) * 6.2832), y + ry * Math.sin((i / n) * 6.2832)]);
const dot = (g: G, x: number, y: number, rx: number, ry: number, col: string) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fillStyle = col; g.fill(); };
const grad = (g: G, c: string, y0: number, y1: number) => { const k = g.createLinearGradient(0, y0, 0, y1); k.addColorStop(0, shadeHex(c, 0.12)); k.addColorStop(1, shadeHex(c, -0.2)); return k; };

/** two-bone noodle limb from a to b, bending to side s */
const limb = (g: G, a: P, b: P, L: number, s: number, lw: number) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.max(0.01, Math.hypot(dx, dy)), h = Math.sqrt(Math.max(0, L * L - (d * d) / 4));
  const e: P = [(a[0] + b[0]) / 2 + (s * dy * h) / d, (a[1] + b[1]) / 2 - (s * dx * h) / d];
  g.lineWidth = lw; g.strokeStyle = INK; g.beginPath(); g.moveTo(...a);
  g.quadraticCurveTo(2 * e[0] - (a[0] + b[0]) / 2, 2 * e[1] - (a[1] + b[1]) / 2, ...b); g.stroke();
};

// ---------------------------------------------------------------- props
export const buoy = (g: G, x: number, y: number, s: number, o: { sail?: number; bottle?: number; letter?: number } = {}) => {
  g.save(); g.translate(x, y); g.scale(s, s);
  const sail = o.sail ?? 0;
  if (sail > 0.01) {
    g.save(); g.translate(0, -0.8); g.scale(1, sail);
    line(g, [[0, 0], [0, -2.1]], 0.19, INK, false); line(g, [[0, 0], [0, -2.1]], 0.1, "#8a5a32", false);
    shape(g, [[0.1, -1.98], [0.75, -1.25], [1.25, -0.5], [0.6, -0.3], [0.1, -0.35]], "#f6ecd2", 0.05);
    shape(g, [[0.32, -1.05], [0.64, -1.0], [0.6, -0.7], [0.3, -0.75]], "#b08a5a", 0.03, false, 0);
    g.restore();
  }
  g.beginPath(); g.arc(0.05, 0.03, 1.02, 0, 7); g.arc(0.05, 0.03, 0.52, 7, 0, true); g.fillStyle = INK; g.fill("evenodd");
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4 - 0.39; g.beginPath(); g.arc(0, 0, 1, a, a + 0.786); g.arc(0, 0, 0.52, a + 0.786, a, true); g.closePath();
    g.fillStyle = k % 2 ? "#d2382c" : "#f4efe2"; g.fill(); g.lineWidth = 0.035; g.strokeStyle = INK; g.stroke();
  }
  for (const r of [0.52, 1]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.lineWidth = 0.07; g.stroke(); }
  if (o.bottle) bottle(g, 0, 0.2, 0.72 * o.bottle, o.letter ?? 1);
  g.restore();
};
export const bottle = (g: G, x: number, y: number, s: number, letter = 1) => {
  g.save(); g.translate(x, y); g.scale(s, s);
  shape(g, [[-0.13, -0.95], [0.13, -0.95], [0.14, -0.5], [0.34, -0.2], [0.34, 0.66], [0, 0.72], [-0.34, 0.66], [-0.34, -0.2], [-0.14, -0.5]], "#8cc4a4", 0.05);
  if (letter > 0.01) {
    g.save(); g.translate(0, -1.5 * (1 - letter));
    shape(g, [[-0.17, -0.2], [0.17, -0.24], [0.19, 0.5], [-0.15, 0.53]], "#f6ecd0", 0.03, false, 0);
    for (let k = 0; k < 4; k++) line(g, [[-0.1, -0.05 + k * 0.14], [0.12, -0.07 + k * 0.14]], 0.03, "#5a4a3a", false);
    g.restore();
  }
  if (letter > 0.95) shape(g, [[-0.11, -1.12], [0.11, -1.12], [0.12, -0.9], [-0.12, -0.9]], "#b8854a", 0.04, false, 0);
  g.restore();
};
export const letter = (g: G, x: number, y: number, s: number, text?: string) => {
  g.save(); g.translate(x, y); g.scale(s, s);
  shape(g, [[-0.6, -0.8], [0.58, -0.84], [0.62, 0.78], [-0.58, 0.82]], "#f8efd4", 0.05, false);
  if (text) {
    g.fillStyle = "#3a2c30"; g.textAlign = "center"; g.save(); g.scale(0.01, 0.01); g.font = "900 34px Georgia, serif";
    text.split("\n").forEach((t, i) => g.fillText(t, 1, -28 + i * 38)); g.restore();
  } else for (let k = 0; k < 5; k++) line(g, [[-0.4, -0.5 + k * 0.17], [0.4, -0.52 + k * 0.17]], 0.035, "#4a4038", false);
  g.beginPath(); g.arc(0.36, 0.56, 0.13, 0, 7); g.fillStyle = "#c0302a"; g.fill(); g.lineWidth = 0.03; g.strokeStyle = INK; g.stroke();
  g.restore();
};

// ---------------------------------------------------------------- the person
export function drawPerson(g: G, L: Look, p: Pose) {
  g.lineCap = "round"; g.lineJoin = "round";
  const bw = L.w ?? 0.62, bob = p.bob ?? 0, y0 = 0.78, y1 = 2.83, bx = 0.08, x0 = bx - bw, x1 = bx + bw;
  // legs stay planted while the body bobs
  const wk = p.walk, foot = (s: number): P => {
    const base = bx + s * 0.4; if (wk === undefined) return [base, 4.84];
    const a = wk + (s > 0 ? Math.PI : 0); return [bx + s * 0.12 + 0.75 * Math.sin(a), 4.84 - 0.55 * Math.max(0, Math.cos(a))];
  };
  if (L.frock) {
    g.save(); g.translate(0, bob);
    shape(g, [[x0 + 0.06, y1 - 0.5], [x1 - 0.06, y1 - 0.5], [x1 + 0.08, y1 + 0.55], [bx + 0.1, y1 + 0.6], [bx, y1 + 0.25], [bx - 0.1, y1 + 0.6], [x0 - 0.08, y1 + 0.55]], shadeHex(L.coat!, -0.3), 0.05, false);
    g.restore();
  }
  for (const s of [-1, 1]) {
    const f = foot(s); limb(g, [bx + s * 0.28, y1 - 0.15 + bob], f, 1.1, wk === undefined ? -s * 0.35 : -1, 0.1);
    dot(g, f[0] + s * (wk === undefined ? 0.1 : 0.12), f[1] + 0.03, 0.19, 0.075, INK);
  }
  g.save(); g.translate(0, bob);
  const arms = () => {
    for (const [s, h] of [[-1, p.handL ?? [x0 - 0.22, 2.4]], [1, p.handR ?? [x1 + 0.22, 2.4]]] as [number, P][]) {
      limb(g, [bx + s * (bw - 0.13), 1.18], h, 0.88, h[1] < 1.1 ? s * 1 : -s * -1, 0.1); dot(g, h[0], h[1], 0.135, 0.135, INK);
    }
  };
  if (!p.front) arms();

  // body bean with clothes clipped inside
  const bean: P[] = [[x0 + 0.16, y0 - 0.1], [x1 - 0.16, y0 - 0.1], [x1 - 0.02, y0 + 0.5], [x1 + 0.04, y1 - 0.75], [x1 - 0.12, y1 - 0.04], [bx, y1 + 0.02], [x0 + 0.12, y1 - 0.04], [x0 - 0.04, y1 - 0.75], [x0 + 0.02, y0 + 0.5]];
  shape(g, bean, INK, 0.09, true, 0.05);
  g.save(); trace(g, bean); g.clip();
  const fill = L.coat ?? L.shirt; g.fillStyle = grad(g, fill, y0, y1); g.fillRect(-2, 0, 4, 4);
  const cx = bx + 0.06;
  if (L.coat) {
    const vy = y0 + 0.6;
    if (L.vest) { shape(g, [[cx - 0.3, y0], [cx + 0.3, y0], [cx + 0.26, y1 - 0.45], [cx, y1 - 0.3], [cx - 0.26, y1 - 0.45]], L.vest, 0.03, false, 0); for (let y = vy + 0.12; y < y1 - 0.5; y += 0.24) dot(g, cx, y, 0.04, 0.04, "#e3b84a"); }
    shape(g, [[cx - 0.32, y0 - 0.1], [cx + 0.32, y0 - 0.1], [cx, vy + 0.05]], L.shirt, 0.02, false, 0);
    if (L.tie) shape(g, [[cx - 0.08, y0], [cx + 0.08, y0], [cx + 0.1, vy + 0.2], [cx, vy + 0.32], [cx - 0.1, vy + 0.2]], L.tie, 0.03, false, 0);
    for (const s of [-1, 1]) shape(g, [[cx + s * 0.3, y0 - 0.1], [cx + s * (L.vest ? 0.14 : 0.03), vy + 0.1], [cx + s * 0.5, y0 + 0.36], [cx + s * 0.52, y0 - 0.1]], shadeHex(L.coat, s < 0 ? 0.14 : -0.1), 0.035, false, 0);
    if (!L.vest) line(g, [[cx, vy], [cx + 0.02, y1]], 0.04);
    for (const s of [-1, 1]) line(g, [[cx + s * 0.36, y1 - 0.7], [cx + s * 0.62, y1 - 0.73]], 0.03);
    if (L.chain) { line(g, [[cx - 0.24, 1.8], [cx, 1.96], [cx + 0.24, 1.82]], 0.045, "#e3b84a"); dot(g, cx + 0.26, 1.84, 0.08, 0.08, "#e3b84a"); }
  } else {
    if (L.stripes) for (let y = y0 + 0.1; y < y1; y += 0.27) line(g, [[-1.2, y - 0.03], [bx, y + 0.05], [1.4, y - 0.03]], 0.11, L.stripes);
    if (!L.shawl) { line(g, [[cx, y0], [cx, y1 - 0.3]], 0.025); for (let y = y0 + 0.35; y < y1 - 0.45; y += 0.3) dot(g, cx + 0.06, y, 0.035, 0.035, "#f4ecd8"); }
    if (L.suspenders) for (const s of [-1, 1]) { const q: P[] = [[cx + s * 0.42, y0 - 0.1], [cx + s * 0.34, y1]]; line(g, q, 0.13, INK, false); line(g, q, 0.08, L.suspenders, false); }
    if (L.belt) { g.fillStyle = "#3a2414"; g.fillRect(-1.5, y1 - 0.47, 3, 0.17); shape(g, [[cx - 0.13, y1 - 0.5], [cx + 0.13, y1 - 0.5], [cx + 0.13, y1 - 0.27], [cx - 0.13, y1 - 0.27]], "#e3b84a", 0.03, false, 0); }
    if (L.shawl) { shape(g, [[-1.2, y0 - 0.2], [1.4, y0 - 0.2], [1.2, y0 + 0.7], [bx, y0 + 1.25], [-1.0, y0 + 0.7]], L.shawl, 0.045, false, 0); for (const x of [-0.4, -0.15, 0.1, 0.35, 0.6]) line(g, [[x, y0], [x * 0.7 + 0.03, y0 + 0.95]], 0.02, shadeHex(L.shawl, -0.35)); }
  }
  g.fillStyle = "rgba(25,12,40,0.22)"; g.beginPath(); g.ellipse(x0, 1.9, 0.26, 1.2, 0, 0, 7); g.fill();
  g.restore();
  trace(g, bean); g.lineWidth = 0.06; g.strokeStyle = INK; g.stroke();
  p.hold?.(g);
  if (p.front) arms();

  // head
  g.save(); g.translate(0, 0.6); g.rotate(((p.tilt ?? 0) * Math.PI) / 180); g.translate(0, -0.6);
  const hd: P[] = [[-0.62, -0.84], [0, -1.02], [0.62, -0.86], [0.96, -0.2], [0.94, 0.35], [0.6, 0.9], [0.05, 1.04], [-0.56, 0.92], [-0.92, 0.38], [-0.97, -0.2]];
  shape(g, hd, "#fbf5ee", 0.06, true, 0.06);
  g.save(); trace(g, hd); g.clip();
  g.fillStyle = "rgba(120,80,110,0.10)"; g.beginPath(); g.ellipse(0.95, 0.2, 0.42, 1.1, 0.1, 0, 7); g.fill();
  if (L.lock) shape(g, [[-1.2, -0.8], [-0.55, -0.8], [-0.72, -0.42], [-1.1, -0.05]], L.hair!, 0.035, true, 0);
  if (L.stubble) for (let i = 0; i < 70; i++) { const a = 0.3 + ((i * 0.618) % 1) * 2.5, r = 0.72 + ((i * 0.377) % 1) * 0.24; dot(g, Math.cos(a) * r, 0.05 + Math.sin(a) * r * 0.95, 0.014, 0.014, "rgba(80,70,85,0.7)"); }
  g.restore();
  face(g, L, p); hat(g, L); g.restore(); g.restore();
}

function face(g: G, L: Look, p: Pose) {
  const dx = (p.look ?? 0) * 0.16, dy = (p.lookY ?? 0) * 0.12, eyes = p.blink ? "shut" : p.eyes ?? "open", br = p.brow ?? 0;
  const smiling = p.mouth === "laugh" || eyes === "happy";
  if (L.blush || smiling) for (const x of [-0.52, 0.5]) dot(g, x + dx, 0.24 + dy, 0.14, 0.075, "rgba(240,130,130,0.4)");
  if (L.freckles) for (const [x, y] of [[-0.5, 0.18], [-0.42, 0.26], [-0.56, 0.28], [0.42, 0.16], [0.5, 0.25], [0.38, 0.27]]) dot(g, x + dx, y + dy, 0.022, 0.02, "#c87a4a");
  for (const s of [-1, 1]) {
    const x = s * 0.26 + dx, y = -0.03 + dy;
    if (eyes === "happy") line(g, [[x - 0.12, y + 0.05], [x, y - 0.09], [x + 0.12, y + 0.05]], 0.065);
    else if (eyes === "shut") line(g, [[x - 0.12, y], [x, y + 0.05], [x + 0.12, y]], 0.055);
    else if (eyes === "lid") { g.save(); g.beginPath(); g.rect(x - 0.3, y - 0.03, 0.6, 0.4); g.clip(); dot(g, x, y, 0.105, 0.14, INK); g.restore(); line(g, [[x - 0.15, y - 0.02], [x + 0.15, y - 0.04]], 0.05); }
    else { const w = eyes === "wide"; dot(g, x, y, w ? 0.13 : 0.1, w ? 0.185 : 0.145, INK); dot(g, x - 0.035, y - 0.06, 0.03, 0.04, "#fff"); }
    const by = -0.4 + dy - (eyes === "wide" ? 0.08 : 0), inn = by - br * 0.16, out = by + br * 0.1;
    trace(g, [[x - s * 0.14, inn - 0.06], [x + s * 0.18, out - 0.02], [x + s * 0.18, out + 0.02], [x - s * 0.13, inn + 0.05]], false); g.fillStyle = INK; g.fill();
  }
  const mx = 0.03 + dx, my = 0.4 + dy, m = p.mouth ?? "smirk";
  if (L.bushy) {
    const c = L.hair!; shape(g, [[-0.98, 0.0], [-0.72, 0.36], [-0.36, 0.58], [0.03, 0.64], [0.4, 0.58], [0.74, 0.34], [0.98, 0.0], [1.02, 0.6], [0.72, 1.12], [0.38, 1.28], [0.05, 1.6], [-0.32, 1.3], [-0.72, 1.12], [-1.02, 0.6]], c, 0.05);
    for (const x of [-0.5, -0.22, 0.08, 0.36, 0.6]) line(g, [[x, 0.8], [x * 0.85, 1.1]], 0.025, "rgba(60,40,40,0.45)");
  }
  if (p.talk) {
    const o = Math.min(1, p.talk.o), rx = 0.2 * p.talk.w * (0.85 + 0.25 * o), ry = 0.02 + 0.27 * o, cy = my + 0.03 + ry * 0.35;
    if (o < 0.07) line(g, [[mx - rx, my + 0.02], [mx, my + 0.045], [mx + rx, my + 0.01]], 0.05);
    else {
      const q = oval(mx, cy, rx, ry); shape(g, q, "#5e1a24", 0.045, true, 0); g.save(); trace(g, q); g.clip();
      if (o > 0.3) dot(g, mx, cy + ry * 0.85, rx * 0.7, ry * 0.45, "#ec7a82");
      if (p.talk.t > 0.5 && o > 0.14) { g.fillStyle = "#fffaf0"; g.fillRect(mx - rx, cy - ry, 2 * rx, Math.min(0.11, ry * 0.6)); }
      g.restore(); trace(g, q); g.lineWidth = 0.045; g.strokeStyle = INK; g.stroke();
    }
  } else if (m === "smirk") line(g, [[mx - 0.22, my + 0.01], [mx, my + 0.06], [mx + 0.19, my - 0.01], [mx + 0.25, my - 0.07]], 0.05);
  else if (m === "frown") line(g, [[mx - 0.22, my + 0.09], [mx, my], [mx + 0.22, my + 0.09]], 0.05);
  else if (m === "flat") line(g, [[mx - 0.17, my + 0.02], [mx + 0.17, my + 0.02]], 0.05);
  else {
    const q: P[] = m === "laugh" ? [[mx - 0.36, my - 0.1], [mx, my - 0.04], [mx + 0.36, my - 0.12], [mx + 0.24, my + 0.22], [mx, my + 0.32], [mx - 0.24, my + 0.22]] : m === "gasp" ? oval(mx, my + 0.04, 0.13, 0.2) : oval(mx, my + 0.04, 0.25, 0.27);
    shape(g, q, "#5e1a24", 0.05, true, 0); g.save(); trace(g, q); g.clip();
    dot(g, mx, my + (m === "gasp" ? 0.2 : 0.29), 0.17, 0.12, "#ec7a82"); if (m === "laugh") { g.fillStyle = "#fffaf0"; g.fillRect(mx - 0.27, my - 0.14, 0.54, 0.15); } g.restore();
    trace(g, q); g.lineWidth = 0.05; g.strokeStyle = INK; g.stroke();
  }
  if (L.mous) for (const s of [-1, 1]) shape(g, (L.mous === "curl"
    ? [[mx, 0.22], [mx + s * 0.26, 0.24], [mx + s * 0.46, 0.3], [mx + s * 0.6, 0.18], [mx + s * 0.56, 0.36], [mx + s * 0.34, 0.42], [mx + s * 0.05, 0.32]]
    : [[mx, 0.24], [mx + s * 0.25, 0.25], [mx + s * 0.36, 0.42], [mx + s * 0.33, 0.62], [mx + s * 0.24, 0.42], [mx + s * 0.05, 0.35]]).map(([x, y]) => [x, y + dy] as P), L.hair!, 0.035, true, 0);
  if (p.sweat) for (const [x, y, k] of [[0.88, -0.35, 1], [-0.94, -0.1, 0.8]]) shape(g, [[x, y - 0.17 * k], [x + 0.08 * k, y + 0.02], [x, y + 0.1 * k], [x - 0.08 * k, y + 0.02]], "#a8dcf8", 0.03, true, 0);
}

function hat(g: G, L: Look) {
  const c = L.hatCol ?? "#444"; if (!L.hat) return;
  if (L.hat === "bowler") {
    shape(g, oval(0, -0.7, 1.08, 0.17), shadeHex(c, -0.15), 0.05);
    shape(g, [[-0.8, -0.72], [-0.78, -1.1], [-0.48, -1.5], [0, -1.62], [0.48, -1.5], [0.78, -1.1], [0.8, -0.72], [0, -0.64]], grad(g, c, -1.6, -0.6), 0.055);
    line(g, [[-0.77, -0.83], [0, -0.76], [0.77, -0.83]], 0.14, L.band); dot(g, -0.35, -1.3, 0.15, 0.07, "rgba(255,255,255,0.35)");
  } else if (L.hat === "tam") {
    shape(g, [[-1.32, -0.98], [-1.0, -1.32], [0, -1.45], [1.05, -1.3], [1.32, -0.95], [0.9, -0.72], [-0.9, -0.72]], grad(g, c, -1.45, -0.7), 0.055);
    shape(g, [[-0.95, -0.84], [0.95, -0.84], [0.97, -0.58], [0, -0.53], [-0.97, -0.58]], shadeHex(c, -0.3), 0.045, false, 0); shape(g, oval(0.05, -1.5, 0.16, 0.14), L.band!, 0.045);
  } else if (L.hat === "beanie") {
    shape(g, [[-0.98, -0.62], [-0.95, -1.05], [-0.5, -1.42], [0, -1.5], [0.5, -1.42], [0.95, -1.05], [0.98, -0.62]], grad(g, c, -1.5, -0.6), 0.055);
    shape(g, [[-1.05, -0.8], [1.05, -0.8], [1.05, -0.52], [0, -0.47], [-1.05, -0.52]], shadeHex(c, -0.25), 0.05, false); for (let x = -0.85; x < 0.9; x += 0.21) line(g, [[x, -0.74], [x, -0.56]], 0.025);
  } else if (L.hat === "scarf") {
    const o: P[] = [[0, -1.3], [0.75, -1.12], [1.2, -0.4], [1.12, 0.45], [0.6, 0.98], [0, 1.12], [-0.6, 0.98], [-1.12, 0.45], [-1.2, -0.4], [-0.75, -1.12]], i: P[] = oval(0, 0.05, 0.84, 0.86, 16);
    trace(g, o); const path = new Path2D(); void path; g.save();
    g.beginPath(); g.moveTo(...o[0]); for (let k = 0; k < o.length; k++) { const n = o.length, a = o[(k + n - 1) % n], b = o[k], d = o[(k + 1) % n], e = o[(k + 2) % n]; g.bezierCurveTo(b[0] + (d[0] - a[0]) / 6, b[1] + (d[1] - a[1]) / 6, d[0] - (e[0] - b[0]) / 6, d[1] - (e[1] - b[1]) / 6, ...d); }
    g.closePath(); g.moveTo(...i[0]); for (const q of i) g.lineTo(...q); g.closePath(); g.fillStyle = grad(g, c, -1.3, 1); g.fill("evenodd"); g.restore();
    trace(g, o); g.lineWidth = 0.06; g.strokeStyle = INK; g.stroke(); trace(g, i); g.lineWidth = 0.05; g.stroke();
    for (const s of [-1, 1]) shape(g, [[0, 1.05], [s * 0.32, 1.12], [s * 0.26, 1.42], [s * 0.05, 1.2]], c, 0.04, true, 0);
  } else {
    shape(g, [[-1.22, -1.02], [-0.9, -1.36], [0, -1.46], [0.9, -1.36], [1.22, -1.02], [0.9, -0.84], [-0.9, -0.84]], grad(g, c, -1.45, -0.8), 0.055);
    shape(g, [[-0.95, -0.94], [0.95, -0.94], [0.95, -0.66], [-0.95, -0.66]], "#1c2236", 0.045, false, 0); line(g, [[-0.9, -0.72], [0.9, -0.72]], 0.055, "#e3b84a", false);
    shape(g, [[-0.8, -0.68], [0.8, -0.68], [0.6, -0.46], [0, -0.4], [-0.6, -0.46]], "#101018", 0.045, true, 0); shape(g, oval(0, -0.9, 0.12, 0.12), "#e3b84a", 0.03, true, 0);
  }
}

/** yaw-only billboard, redrawn for each pose */
export class Person {
  readonly mesh: THREE.Mesh; private g: G; private tex: THREE.CanvasTexture; private mat: THREE.MeshBasicMaterial;
  constructor(private look: Look, private px = 190) {
    const cv = document.createElement("canvas"); cv.width = Math.round(5.2 * px); cv.height = Math.round(7.2 * px); this.g = cv.getContext("2d")!;
    this.tex = new THREE.CanvasTexture(cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    const geo = new THREE.PlaneGeometry(5.2 * M, 7.2 * M); geo.translate(0, (4.9 + 2.2 - 3.6) * M, 0);
    this.mat = new THREE.MeshBasicMaterial({ map: this.tex, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.castShadow = true; this.mesh.layers.set(NOINK); this.mesh.visible = false;
  }
  show(x: number, z: number, p: Pose, cam: THREE.Vector3, tint: [number, number, number], y = 0, scale = 1) {
    const g = this.g, k = this.px; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    g.setTransform(k, 0, 0, k, 2.6 * k, 2.2 * k); drawPerson(g, this.look, p); this.tex.needsUpdate = true;
    this.mat.color.setRGB(...tint); const m = this.mesh; m.visible = true; m.position.set(x, y + (p.lift ?? 0), z);
    const q = p.squash ?? 0; m.scale.set(scale * (1 + q * 0.5), scale * (1 - q), scale);
    m.rotation.set(0, Math.atan2(cam.x - x, cam.z - z), (-(p.roll ?? 0) * Math.PI) / 180, "YXZ");
  }
}
