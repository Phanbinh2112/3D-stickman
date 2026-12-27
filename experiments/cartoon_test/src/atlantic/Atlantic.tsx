// "The Letter He Threw Into the Atlantic": every scene, timed to the narration in timing.json.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass } from "../vendor/ink";
import { LensBlur } from "../vendor/lensblur";
import { Card } from "../characters";
import { G, INK, LOOKS, Look, P, Person, Pose, bottle, buoy, letter, line, oval, shape } from "./cast";
import { MOODS, MoodId, SEA_Y, SetId, buildWorld, ground, wave } from "./world";
import timing from "./timing.json";

export const ATLANTIC_FRAMES = timing.total;
const A = (id: string) => timing.scenes.find((s) => s.id === id)!.a;
/** first frame of the n-th word (from 0) of a line */
const W = (id: string, n: number) => Math.round(timing.words.filter((w) => w.scene === id)[n].s * 30);

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const glide = (u: number) => { const x = clamp(u); return x * x * x * (x * (6 * x - 15) + 10); };
const pop = (u: number) => { const x = clamp(u); return x === 0 ? 0 : 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2; };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const mixP = (a: P, b: P, k: number): P => [mix(a[0], b[0], k), mix(a[1], b[1], k)];
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const S = (f: number, sp: number, ph = 0) => Math.sin((f / 30) * sp + ph);
/** hop: 0..1..0 repeated */
const hop = (f: number, sp = 9, ph = 0) => Math.abs(S(f, sp, ph));
const keys = (f: number, k: [number, number][]) => { for (let i = 1; i < k.length; i++) if (f < k[i][0]) return mix(k[i - 1][1], k[i][1], clamp((f - k[i - 1][0]) / (k[i][0] - k[i - 1][0]))); return k[k.length - 1][1]; };

type Cam = { pos: THREE.Vector3; look: THREE.Vector3; roll?: number; focus?: THREE.Vector3; blur?: number; fov?: number; fog?: number; amp?: number };
type Api = { cam: (set: SetId, mood: MoodId, c: Cam) => void; put: (a: Person, x: number, z: number, p: Pose, y?: number, scale?: number) => void; c: THREE.PerspectiveCamera };
type Stage = (w: World, f: number, api: Api) => void;

const build = () => {
  const world = buildWorld(), people: Person[] = [], cards: Card[] = [];
  const person = (l: Look, px = 190) => { const p = new Person(l, px); world.root.add(p.mesh); people.push(p); return p; };
  const card = (w: number, h: number, m: number) => { const c = new Card(w, h, m); world.root.add(c.mesh); cards.push(c); return c; };
  const crew = [LOOKS.captain, LOOKS.sailor1, LOOKS.sailor2, LOOKS.sailor3, LOOKS.sailor4,
    { ...LOOKS.sailor2, hatCol: "#8a4a7a", shirt: "#c9a06a", freckles: false, hair: "#3a2a20" }, { ...LOOKS.sailor1, hatCol: "#3a6ea0", stripes: "#3c7a68", w: 0.7 },
    { ...LOOKS.sailor3, hatCol: "#7a8a4a", shirt: "#4a6a7a", hair: "#a8602a" }, { ...LOOKS.sailor4, hatCol: "#b86a3a", stripes: "#2c4a86", hair: "#c8c0b0" }].map((l, i) => person(l as Look, i ? 120 : 160));
  // little buoys for the last shot
  const cv = document.createElement("canvas"); cv.width = 220; cv.height = 320; const g = cv.getContext("2d")!; g.lineCap = g.lineJoin = "round"; g.scale(0.5, 0.5); g.translate(220, 450); g.scale(150, 150); buoy(g, 0, 0, 1, { sail: 1, bottle: 1 });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const minis = Array.from({ length: 16 }, () => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 1.28), new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide, fog: false })); m.layers.set(3); world.root.add(m); return m; });
  return {
    world, people, cards, crew, minis, he: person(LOOKS.he, 210), elder: person(LOOKS.elder), woman: person(LOOKS.woman), officer: person(LOOKS.officer, 150), orkney: person(LOOKS.orkney), islander: person(LOOKS.islander),
    buoy: card(440, 640, 0.88), splash: card(640, 420, 1.9), sign: card(700, 1100, 1.15), calendar: card(620, 640, 0.95), arrow: card(520, 420, 60), hull: card(1100, 420, 4.3), whale: card(1300, 900, 7.5), sealA: card(420, 420, 1.35), sealB: card(420, 420, 1.15),
    map: card(1080, 1920, 2), postman: card(1000, 1000, 3.3), big: card(900, 1100, 1.25), ship: card(1300, 760, 24), food: card(1024, 200, 3.4), potato: card(420, 260, 0.52),
  };
};
type World = ReturnType<typeof build>;

const showBuoy = (w: World, api: Api, x: number, y: number, z: number, roll = 0, o = { sail: 1, bottle: 1, letter: 1 }, scale = 1) => {
  w.buoy.show([x, y + 0.28 * scale, z], scale, api.c, (g) => { g.translate(220, 450); g.scale(150, 150); buoy(g, 0, 0, 1, o); }); w.buoy.mesh.rotateZ(roll);
};
const floatBuoy = (w: World, api: Api, x: number, z: number, f: number, amp: number, scale = 1, roll = 0) =>
  showBuoy(w, api, x, SEA_Y + wave(x, z, f / 30, amp) + 0.13 * scale, z, roll + 0.13 * S(f, 2.4), undefined, scale);
const heldBuoy = (y: number, s = 0.95, o = {}) => (g: G) => buoy(g, 0.05, y, s, o);
const splash = (w: World, api: Api, x: number, z: number, u: number, s = 1) => {
  if (u <= 0 || u >= 1) return;
  w.splash.show([x, SEA_Y + 0.45 * s, z], s, api.c, (g) => {
    for (let i = 0; i < 9; i++) { const a = -2.75 + i * 0.305, r = 90 + 220 * u * (0.7 + 0.3 * ((i * 7) % 3)), q = 34 * (1 - u) + 5; g.beginPath(); g.ellipse(320 + Math.cos(a) * r, 360 + Math.sin(a) * r * 1.1 + 170 * u * u, q * 0.7, q * 1.3, a + 1.57, 0, 7); g.fillStyle = "#e9f8fb"; g.fill(); g.lineWidth = 8; g.strokeStyle = INK; g.stroke(); }
    g.beginPath(); g.ellipse(320, 372, 120 + 160 * u, 20 + 14 * u, 0, 0, 7); g.lineWidth = 12 * (1 - u) + 3; g.strokeStyle = "#ffffff"; g.stroke();
  });
};
const words = (g: G, t: string, x: number, y: number, size: number, col = INK, font = "Arial Black, Arial") => { g.font = `900 ${size}px ${font}`; g.textAlign = "center"; g.fillStyle = col; g.fillText(t, x, y); };

// ================================================================ the scenes
const throwIt: Stage = (w, f, api) => { // a01: an over-the-shoulder throw into the sea
  const T = W("a01", 8), u = (f - T) / 26, wind = glide((f - T + 14) / 12), go = glide((f - T) / 5), land = T + 26;
  api.cam("island", "day", { pos: V(mix(0.35, 0.1, glide(f / 90)), 1.5, 3.4 - f * 0.006), look: V(0.12, mix(1.38, 1.2, go), -1.2), focus: V(0, 1.3, -1.2), blur: 6, amp: 0.26 });
  const up: P = [0.42, -1.75], down: P = [0.55, 2.2], back: P = [0.95, -1.15];
  const h = mixP(mixP(up, down, wind * (1 - go)), back, go * (1 - glide((f - land) / 14)));
  const holding = f < T + 2, y = h[1];
  api.put(w.he, 0, -1.2, { eyes: f > land ? "happy" : wind > 0.4 && go < 1 ? "shut" : "open", mouth: f > land ? "laugh" : "smirk", brow: -0.2, look: f < T - 14 ? 0.3 * S(f, 3) : 0.3 * go,
    handL: f > land ? [-0.95, 2.05] : [-h[0], y], handR: f > land ? [1.05, 2.05] : [h[0] + 0.1, y], front: wind > 0.2 && go < 0.6, squash: 0.12 * wind * (1 - go), roll: 7 * go * (1 - glide((f - land) / 12)), bob: 0.03 * S(f, 5),
    hold: holding && y > 0.6 ? heldBuoy(y - 0.1, 0.9, { sail: 1, bottle: 1 }) : undefined });
  if (holding && y <= 0.6) showBuoy(w, api, 0.01, 1.3 - (y - 0.35) * 0.265, -1.28, 0.05 * S(f, 6), undefined, 0.85);
  if (u > 0.02 && u < 1) showBuoy(w, api, mix(0.1, 2.1, u), mix(1.75, SEA_Y, u) + 3.6 * u * (1 - u), mix(-1.4, -11, u), -7 * u, undefined, 0.95);
  if (u >= 1) { floatBuoy(w, api, 2.1 + (u - 1) * 0.1, -11 - (u - 1) * 0.6, f, 0.26, 0.95); splash(w, api, 2.1, -10.8, (f - land) / 17, 1.25); }
};

const mad: Stage = (w, f, api) => { // a02
  const L = W("a02", 5), k = glide((f - L + 3) / 9), t = f - A("a02");
  api.cam("island", "day", { pos: V(0.1, 1.5, -1.2 + t * 0.006), look: V(0, 1.18, 3), focus: V(0, 1.3, 2.6), blur: 7 });
  const spin: P = [1.4 + 0.13 * Math.cos(f / 2.4), -0.25 + 0.13 * Math.sin(f / 2.4)];
  api.put(w.elder, 0.42, 2.7, { eyes: k > 0.5 ? "lid" : "wide", mouth: k > 0.5 ? "smirk" : "gasp", brow: 0.3 * (1 - k), look: -0.5 * (1 - k) - 0.6 * k, handR: mixP([1, 2.35], spin, k), tilt: 3 * S(f, 7) * k });
  api.put(w.woman, -0.45, 2.9, { eyes: k > 0.5 ? "happy" : "wide", mouth: k > 0.5 ? "laugh" : "gasp", handL: mixP([-0.8, 2.35], [-0.35, 1.9], k), handR: mixP([0.95, 2.35], [0.5, 1.95], k), front: true, bob: 0.07 * hop(f, 11) * k, tilt: 5 * S(f, 10) * k });
};

const stuck: Stage = (w, f, api) => { // a03: pull back until the island is a crumb
  const go = W("a03", 6), k = glide((f - go) / 46), t = f - A("a03"), d = Math.exp(mix(Math.log(3.3), Math.log(265), k));
  api.cam("island", "day", { pos: V(0.15 * (1 - k), mix(1.45, 62, k ** 1.6) + 0.02 * t * k, -1.5 - d), look: V(0, mix(1.22, 9, k), mix(-1.5, 26, k)), blur: mix(6, 0, k), focus: V(0, 1.3, -1.5), fog: mix(1, 3.2, k), amp: 0.3 });
  const wr = k < 0.2;
  api.put(w.he, 0, -1.5, { eyes: f > go - 4 ? "wide" : "open", mouth: f > go - 4 ? "frown" : "smirk", look: f > go - 4 ? 0.7 * S(f, 9) : -0.15, lookY: f > go - 4 ? 0 : 0.7, brow: f > go - 4 ? 0.9 : 0, front: wr,
    handL: [-0.3, 2.0], handR: [0.62 + 0.09 * S(f, 26), 1.86 + 0.05 * S(f, 19)], hold: wr ? (g) => { shape(g, [[-0.55, 1.45], [0.45, 1.4], [0.5, 2.1], [-0.5, 2.15]], "#f8efd4", 0.05, false); line(g, [[-0.4, 1.62], [0.3, 1.58]], 0.04); line(g, [[-0.38, 1.78], [0.3, 1.74]], 0.04); line(g, [[0.62, 1.8], [0.95, 1.3]], 0.09, "#d2a040", false); } : undefined });
  const a = pop((f - W("a03", 11) - 4) / 9); // "him!" arrow
  if (a > 0) w.arrow.show([0, 27 + 2 * S(f, 7), -10], a, api.c, (g) => {
    g.lineJoin = "round"; g.beginPath(); [[215, 180], [305, 180], [305, 290], [360, 290], [260, 400], [160, 290], [215, 290]].forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fillStyle = "#e23c30"; g.fill(); g.lineWidth = 14; g.strokeStyle = INK; g.stroke();
    g.font = "900 150px Arial Black, Arial"; g.textAlign = "center"; g.lineWidth = 30; g.strokeText("HIM", 260, 150); g.fillStyle = "#fff"; g.fillText("HIM", 260, 150);
  });
};

const nothing: Stage = (w, f, api) => { // a04: three signs, three crosses
  const at = [W("a04", 1), W("a04", 4), W("a04", 7)], n = at.filter((x) => f >= x + 5).length, t = f - A("a04"), last = [...at].reverse().find((x) => f >= x + 5) ?? -99, hit = f - last - 5, jolt = hit >= 0 && hit < 6 ? (1 - hit / 6) * 0.05 * (hit % 2 ? 1 : -1) : 0;
  api.cam("island", "jan", { pos: V(0.05 + jolt, 1.42, 3.0 - t * 0.004), look: V(0.03 + jolt, 1.14, -1.7), focus: V(0, 1.2, -1.7), blur: 7, amp: 0.3 });
  const sag = n / 3;
  api.put(w.he, -0.52, -1.7, { eyes: n === 0 ? "open" : n < 3 ? "wide" : "lid", mouth: n === 0 ? "smirk" : "frown", brow: 0.35 * n, look: 0.75, lookY: [-0.6, -0.5, 0.0, 0.5][n], bob: 0.13 * sag, tilt: -5 * sag, handL: [-0.72, 2.4 + 0.2 * sag], handR: [0.88, 2.4 + 0.2 * sag] });
  w.sign.show([0.42, 0.86, -1.9], 1, api.c, (g) => {
    g.fillStyle = INK; g.fillRect(322, 60, 62, 1040); g.fillStyle = "#8a5a32"; g.fillRect(334, 70, 38, 1030);
    ["TELEGRAPH", "POST OFFICE", "SHIP"].forEach((s, i) => {
      const y = 175 + i * 250, r = [-0.04, 0.03, -0.03][i]; g.save(); g.translate(350, y); g.rotate(r + (f >= at[i] + 5 && f < at[i] + 11 ? 0.03 * (f % 2 ? 1 : -1) : 0));
      g.beginPath(); g.moveTo(-300, -82); g.lineTo(255, -82); g.lineTo(318, 0); g.lineTo(255, 82); g.lineTo(-300, 82); g.closePath(); g.fillStyle = "#e0bd84"; g.fill(); g.lineWidth = 15; g.strokeStyle = INK; g.stroke(); words(g, s, -14, 26, i === 1 ? 72 : 78);
      const k = clamp((f - at[i]) / 5); if (k > 0) { const s1 = mix(2.2, 1, k); g.scale(s1, s1); g.lineCap = "round"; for (const [lw, c] of [[52, INK], [32, "#e23c30"]] as [number, string][]) { g.lineWidth = lw; g.strokeStyle = c; g.beginPath(); g.moveTo(-190, -70); g.lineTo(190, 70); g.moveTo(190, -70); g.lineTo(-190, 70); g.stroke(); } }
      g.restore();
    });
  });
};

const months = ["JUNE", "JULY", "AUG", "SEPT", "OCT", "NOV", "DEC", "JANUARY"];
const flipAt = () => W("a05", 5) - 8;
const seasons: Stage = (w, f, api) => { // a05: June to January without moving a step
  const F = flipAt(), t = f - A("a05"), i = Math.max(0, Math.min(7, Math.floor((f - F) / 2.6) + 1)) * (f >= F ? 1 : 0), cold = f >= F + 9;
  api.cam("island", cold ? "jan" : "june", { pos: V(0, 1.5, -4.9 + t * 0.004), look: V(0.02, 1.32, 0), focus: V(0, 1.3, -1), blur: 6, amp: 0.2 });
  const sh = cold ? 0.03 * (f % 2 ? 1 : -1) : 0;
  api.put(w.he, 0.28, -0.8, cold ? { eyes: "wide", mouth: "frown", brow: 0.8, look: -0.4, front: true, handL: [-0.3 + sh, 1.65], handR: [0.55 + sh, 1.95], roll: sh * 25, bob: 0.06 }
    : { eyes: "happy", mouth: "laugh", handL: [-0.9, 2.1], handR: [1.4 + 0.22 * S(f, 11), -0.5], bob: 0.04 * S(f, 6), tilt: 3 * S(f, 5) });
  w.calendar.show([-0.3, 2.12, -1.1], 0.76 + 0.05 * (f >= F && i < 7 ? S(f, 40) : 0), api.c, (g) => {
    g.beginPath(); g.roundRect(24, 60, 570, 540, 26); g.fillStyle = "#fffaf0"; g.fill(); g.lineWidth = 20; g.strokeStyle = INK; g.stroke(); g.beginPath(); g.roundRect(34, 70, 550, 150, [18, 18, 0, 0]); g.fillStyle = i === 7 ? "#3f6fb0" : "#e23c30"; g.fill();
    for (const x of [160, 460]) { g.beginPath(); g.roundRect(x - 16, 16, 32, 100, 14); g.fillStyle = "#c8ccd4"; g.fill(); g.lineWidth = 12; g.stroke(); }
    words(g, i === 7 ? "1877" : "1876", 309, 185, 92, "#fff"); words(g, months[i], 309, 450, i === 7 ? 90 : 150);
  });
};

/** a rowing boat with three heads poking out of it */
const boat = (w: World, api: Api, x: number, z: number, f: number, amp: number, scare: boolean) => {
  const y = SEA_Y + wave(x, z, f / 30, amp), r = 5 * S(f, 2.1);
  [0, 1, 2].forEach((i) => api.put(w.crew[i], x + [0, -0.85, 0.85][i], z - 0.06, { eyes: scare ? "wide" : "open", mouth: scare ? "shout" : "gasp", brow: 0.6, sweat: true, handL: [-1.2, 0.3 + 0.4 * S(f, 12, i)], handR: [1.25, 0.3 + 0.4 * S(f, 12, i + 2)] }, y - 0.62));
  w.hull.show([x, y + 0.16, z + 0.12], 0.82, api.c, (g) => {
    g.beginPath(); g.moveTo(40, 90); g.quadraticCurveTo(550, 170, 1060, 90); g.quadraticCurveTo(980, 360, 790, 390); g.lineTo(310, 390); g.quadraticCurveTo(120, 360, 40, 90); g.closePath(); g.fillStyle = "#a5613f"; g.fill(); g.lineWidth = 18; g.strokeStyle = INK; g.stroke(); g.save(); g.clip();
    g.lineWidth = 34; g.strokeStyle = "#e8dcc0"; g.beginPath(); g.moveTo(30, 118); g.quadraticCurveTo(550, 198, 1070, 118); g.stroke(); g.lineWidth = 9; g.strokeStyle = INK; for (const d of [148, 220, 290]) { g.beginPath(); g.moveTo(20, d); g.quadraticCurveTo(550, d + 84, 1080, d); g.stroke(); } g.restore();
  }); w.hull.mesh.rotateZ((-r * Math.PI) / 180);
};
const saved: Stage = (w, f, api) => { // a06: storm, a boat, hope
  const t = f - A("a06"), B = W("a06", 4), T = W("a06", 10), k = clamp((f - B + 14) / 75), joy = f >= T;
  api.cam("island", "storm", { pos: V(0.1 + 0.01 * S(f, 8), 1.55, 3.3 - t * 0.007), look: V(0.12, 1.22, -3), focus: V(0, 1.3, -2.2), blur: 1.5, amp: 0.36, roll: 0.03 * S(f, 1.6) });
  if (f > B - 14) boat(w, api, mix(2.6, 1.0, k), mix(-38, -10.5, 1 - (1 - k) ** 1.7), f, 0.36, true);
  api.put(w.he, -0.42, -1.4, joy ? { eyes: "happy", mouth: "laugh", handL: [-1.3, -0.7 + 0.25 * S(f, 14)], handR: [1.35, -0.7 + 0.25 * S(f, 14, 1)], lift: 0.26 * hop(f, 8.5), squash: 0.08 * (1 - hop(f, 8.5)) }
    : { eyes: f > B ? "wide" : "lid", mouth: f > B ? "gasp" : "frown", look: 0.8, brow: 0.5, front: f <= B, handL: f > B ? [-0.9, 2.3] : [-0.2, 1.75], handR: f > B ? [1.15, 0.0] : [0.5, 1.95], tilt: 2 * S(f, 9) });
};
const crewSpots: [number, number][] = [[0.55, -2.2], [-0.62, -2.2], [0.02, -2.75], [-1.05, -3.0], [1.05, -3.0], [-0.45, -3.35], [0.55, -3.45], [-1.35, -3.6], [1.45, -3.6]];
const nine: Stage = (w, f, api) => { // a07: make that ten people stuck
  const t = f - A("a07"), K = W("a07", 6), flat = f >= K, k = glide((f - K) / 18);
  api.cam("island", "storm", { pos: V(0, mix(1.85, 1.62, k), mix(3.6, 2.3, k) - t * 0.003), look: V(0, mix(1.2, 1.24, k), -1.8), focus: V(0, 1.3, mix(-2.4, -1.1, k)), blur: mix(3, 6, k), amp: 0.4 });
  w.crew.forEach((c, i) => { const u = pop((t - i * 3.2) / 9); if (u > 0) api.put(c, crewSpots[i][0], crewSpots[i][1], { eyes: flat ? "lid" : i % 3 ? "wide" : "open", mouth: flat ? "frown" : i % 2 ? "gasp" : "flat", brow: 0.7, bob: 0.03 * S(f, 5, i), sweat: !flat && i % 2 === 0, look: crewSpots[i][0] > 0 ? -0.4 : 0.4 }, 0.32 * (crewSpots[i][1] < -3.2 ? 0.7 : 0.35), u); });
  api.put(w.he, 0, -1.0, flat ? { eyes: f > K + 12 && f < K + 17 ? "shut" : "lid", mouth: "flat", look: 0, handL: [-0.75, 2.45], handR: [0.92, 2.45], bob: 0.1 * k } : { eyes: "wide", mouth: "gasp", look: 0.5 * S(f, 6), brow: 0.5, handL: [-1.0, 1.3], handR: [1.15, 1.3] });
};

const share: Stage = (w, f, api) => { // a08: supper
  const t = f - A("a08"), k = glide(t / 85), x = mix(-0.95, 0.95, k);
  api.cam("hut", "hut", { pos: V(x * 1.05, 1.75, 4.1), look: V(x, 1.18, -0.5), focus: V(x, 1.2, -0.6), blur: 5 });
  const eat = (i: number): Partial<Pose> => ({ bob: 0.05 * S(f, 7, i), tilt: 4 * S(f, 5, i) });
  const bowl = (y: number) => (g: G) => { shape(g, [[-0.42, y], [0.55, y], [0.38, y + 0.36], [-0.24, y + 0.36]], "#b5673f", 0.05); shape(g, oval(0.06, y, 0.48, 0.1), "#f0d49a", 0.045, true, 0); };
  const seat = [-1.55, -0.78, 0, 0.78, 1.55];
  api.put(w.woman, seat[0], -0.75, { eyes: "happy", mouth: "laugh", front: true, handL: [-0.35, 1.45], handR: [0.5, 1.45], hold: bowl(1.2), look: 0.5, ...eat(0) });
  api.put(w.crew[1], seat[1], -0.75, { eyes: "happy", mouth: "laugh", handL: [-0.6, 1.45], handR: [0.8, 1.45], look: -0.5, ...eat(1) });
  api.put(w.he, seat[2], -0.75, { eyes: "open", mouth: "smirk", look: 0.5, handL: [-0.6, 1.5], handR: [0.8, 1.5], ...eat(2) });
  api.put(w.crew[0], seat[3], -0.75, { eyes: "shut", mouth: "frown", brow: 0.9, front: true, handL: [-0.1, 1.45], handR: [0.35, 1.45], ...eat(3) });
  api.put(w.elder, seat[4], -0.75, { eyes: "lid", mouth: "smirk", front: true, handL: [-0.35, 1.5], handR: [0.5, 1.5], hold: bowl(1.25), look: -0.6, ...eat(4) });
  w.food.show([0, 0.99, 0.32], 1.1, api.c, (g) => { for (let i = 0; i < 6; i++) { const X = 95 + i * 167; g.lineWidth = 9; g.strokeStyle = INK; if (i % 2) { g.beginPath(); g.ellipse(X, 130, 66, 44, 0, 0, 7); g.fillStyle = "#d59a4e"; g.fill(); g.stroke(); for (const d of [-26, 4, 34]) { g.beginPath(); g.moveTo(X + d, 100); g.lineTo(X + d - 14, 138); g.stroke(); } } else { for (const [a, b] of [[-34, 142], [34, 142], [0, 100]]) { g.beginPath(); g.ellipse(X + a, b, 38, 30, 0.3, 0, 7); g.fillStyle = "#c79a62"; g.fill(); g.stroke(); } } } });
};
const potato: Stage = (w, f, api) => { // a09: one potato, many eyes
  const D = W("a09", 7), k = glide((f - D + 8) / 14), t = f - A("a09");
  api.cam("hut", "hut", { pos: V(0, mix(1.7, 1.38, k), mix(4.1, 2.35, k) - t * 0.002), look: V(0, mix(1.18, 1.12, k), -0.4), focus: V(0, 1.1, mix(-0.6, 0.2, k)), blur: mix(5, 3, k) });
  const gulp = (i: number): Pose => ({ eyes: "wide", mouth: k > 0.5 ? "flat" : "gasp", brow: 0.8, look: k > 0.5 ? -[-0.7, 0, 0.7, -0.5, 0.5][i] : 0.8 * S(f, 7, i), lookY: 1.3 * k, sweat: k > 0.5, handL: [-0.6, 1.5], handR: [0.75, 1.5], bob: 0.14 * k + (k > 0.9 ? 0.012 * (f % 2) : 0) });
  api.put(w.he, 0, -0.62, gulp(1)); api.put(w.crew[2], -0.62, -0.72, gulp(0)); api.put(w.crew[0], 0.64, -0.72, gulp(2)); api.put(w.elder, -1.05, -1.4, gulp(3)); api.put(w.crew[3], 1.08, -1.4, gulp(4));
  w.potato.show([0, 0.97, 0.3], 1, api.c, (g) => { g.lineWidth = 9; g.strokeStyle = INK; g.beginPath(); g.ellipse(210, 200, 185, 42, 0, 0, 7); g.fillStyle = "#e8e4da"; g.fill(); g.stroke(); g.beginPath(); g.ellipse(210, 130, 92, 66, -0.15, 0, 7); g.fillStyle = "#c79a62"; g.fill(); g.stroke(); g.fillStyle = "#7a5530"; for (const [x, y] of [[170, 115], [230, 150], [248, 104]]) { g.beginPath(); g.ellipse(x, y, 8, 5, 0, 0, 7); g.fill(); } });
};

const grab: Stage = (w, f, api) => { // a10
  const G1 = W("a10", 7), UP = W("a10", 11), k = glide((f - A("a10")) / 34), up = pop((f - UP) / 9), walk = k < 1, x = mix(-1.7, -0.12, k);
  api.cam("island", "jan", { pos: V(0.15, 1.45, mix(3.2, 2.3, glide((f - UP) / 12))), look: V(0.08, mix(1.05, 1.42, up), -1.7), focus: V(0, 1.2, -1.7), blur: 6, amp: 0.3 });
  const reach = glide((f - G1 + 8) / 10) * (1 - up), y = mix(2.7, -1.75, up);
  api.put(w.he, x, -1.7, { eyes: up > 0.4 ? "wide" : "open", mouth: up > 0.4 ? "laugh" : walk ? "flat" : "gasp", look: up > 0.4 ? 0 : 0.8, lookY: up > 0.4 ? -0.6 : 0.8, brow: 0.2, walk: walk ? f * 0.42 : undefined, roll: walk ? 4 : 10 * reach,
    handL: up > 0 ? [-0.5, y] : [-0.7, 2.3], handR: up > 0 ? [0.62, y] : mixP([0.95, 2.35], [1.25, 2.75], reach), front: up > 0 && y > 0.4, lift: 0.12 * Math.sin(Math.PI * clamp((f - UP) / 11)) });
  if (up <= 0) showBuoy(w, api, 0.42, 0.33, -1.95, -0.22, { sail: 0, bottle: 0, letter: 0 });
  else showBuoy(w, api, x + 0.02, 1.3 - (y - 0.05) * 0.265 + 0.12 * Math.sin(Math.PI * clamp((f - UP) / 11)), -1.6, 0.06 * S(f, 8), { sail: 0, bottle: 0, letter: 0 }, 0.95);
};
const make: Stage = (w, f, api) => { // a11: sail, bottle, letter
  const s = pop((f - W("a11", 5) + 3) / 9), b = pop((f - W("a11", 9) + 3) / 9), l = glide((f - W("a11", 13) + 2) / 9), H = W("a11", 15), h = pop((f - H + 3) / 9), t = f - A("a11");
  api.cam("island", "day", { pos: V(0, 1.4, 2.0 - t * 0.0025), look: V(0, 1.02, -1.5), focus: V(0, 1.0, -1.2), blur: 5, amp: 0.25 });
  const last = Math.max(W("a11", 5), f >= W("a11", 9) ? W("a11", 9) : 0, f >= W("a11", 13) ? W("a11", 13) : 0), kick = f >= last ? Math.max(0, 1 - (f - last) / 8) : 0;
  api.put(w.he, -0.42, -1.75, { eyes: kick > 0.2 ? "happy" : "open", mouth: h > 0 ? "frown" : kick > 0.2 ? "laugh" : "smirk", brow: h > 0 ? 1 : 0, look: 0.8, lookY: 0.5, handL: [-0.8, 2.2], handR: [1.25, 1.55 - 0.3 * kick], bob: -0.06 * kick, tilt: 4 * kick });
  showBuoy(w, api, 0.17, 0.62, -1.0, 0.05 * kick * (f % 2 ? 1 : -1), { sail: s, bottle: b, letter: l }, 1.0 + 0.06 * kick);
  if (h > 0) w.big.show([0, 1.18, -0.35], h * 0.84, api.c, (g) => { g.save(); g.translate(450, 550); g.rotate(-0.05 + 0.015 * S(f, 6)); g.scale(620, 620); letter(g, 0, 0, 1, "SEND\nHELP!"); g.restore(); });
};
const release: Stage = (w, f, api) => { // a12
  const t = f - A("a12"), k = clamp(t / 38);
  api.cam("island", "day", { pos: V(0.1, 1.6, 0.9), look: V(0.1, mix(0.75, 0.95, k), -6), focus: V(0, 1, -3.6), blur: 2, amp: 0.2 });
  api.put(w.he, -0.36, -3.1, { eyes: "open", mouth: "smirk", brow: 0.7, look: 0.7, handL: [-0.8, 2.3], handR: [1.25 + 0.18 * S(f, 12), -0.35], tilt: 3 });
  floatBuoy(w, api, 0.42 + 0.2 * k, mix(-4.7, -8.6, k), f, 0.2, 1);
};

const seal = (c: Card, api: Api, x: number, y: number, z: number, f: number, flip: number, s = 1) => {
  c.show([x, y, z], s, api.c, (g) => {
    g.translate(210, 210); g.scale(flip * 130, 130); const n = 0.05 * S(f, 8, flip);
    shape(g, [[-0.5, 1.4], [-0.62, 0.4], [-0.45, -0.6 + n], [0.05, -1.05 + n], [0.6, -0.8 + n], [0.95, -0.42 + n], [0.6, -0.12 + n], [0.55, 0.5], [0.75, 1.4]], "#7d8794", 0.07);
    for (const [a, b] of [[0.1, -0.62], [0.5, -0.6]]) { g.beginPath(); g.ellipse(a, b + n, 0.09, 0.12, 0, 0, 7); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(a - 0.03, b - 0.05 + n, 0.03, 0, 7); g.fillStyle = "#fff"; g.fill(); }
    g.beginPath(); g.ellipse(0.88, -0.45 + n, 0.1, 0.07, 0, 0, 7); g.fillStyle = INK; g.fill(); for (const d of [-0.1, 0, 0.1]) line(g, [[0.66, -0.32 + n + d * 0.4], [0.28, -0.24 + n + d]], 0.025);
  });
};
const voyage: Stage = (w, f, api) => { // a13: rocks, seals, a whale with questions
  const Wh = W("a13", 11), bx = keys(f, [[A("a13") - 10, -1.6], [W("a13", 4), 2.4], [W("a13", 7), 8.4], [Wh, 13.6], [A("a14"), 14.6]]), k = glide((f - Wh + 4) / 18), out = glide((f - Wh + 2) / 22);
  api.cam("ocean", "day", { pos: V(bx + mix(0.25, 1.1, out), mix(1.05, 1.9, out), mix(4.6, 11, out)), look: V(bx + mix(0.25, 1.15, out), mix(0.5, 1.35, out), -1), focus: V(bx, 0.4, 0), blur: 3, amp: 0.26 });
  floatBuoy(w, api, bx, 0, f, 0.26, 1.15, -0.1);
  if (k < 0.6) { seal(w.sealA, api, 8.4, 0.62, -2.5, f, bx > 8.4 ? 1 : -1); seal(w.sealB, api, 9.85, 0.48, -3.2, f + 9, bx > 9.8 ? 1 : -1); }
  if (k > 0) w.whale.show([15.9, mix(-3.4, 1.15, k) + 0.08 * S(f, 2), -5], 1, api.c, (g) => {
    g.translate(650, 575); g.scale(240, 240);
    shape(g, [[-2.3, 1.45], [-2.35, 0.1], [-1.9, -0.85], [-0.9, -1.4], [0.5, -1.35], [1.7, -0.8], [2.35, 0.2], [2.4, 1.45]], "#4f7396", 0.06);
    const l = -0.16, bl = f % 52 > 47; // it stares at the tiny boat
    for (const [x, y] of [[-1.45, -0.35], [-0.35, -0.42]]) { g.beginPath(); g.ellipse(x, y, 0.27, bl ? 0.03 : 0.32, 0, 0, 7); g.fillStyle = "#fff"; g.fill(); g.lineWidth = 0.05; g.strokeStyle = INK; g.stroke(); if (!bl) { g.beginPath(); g.arc(x + l, y + 0.13, 0.12, 0, 7); g.fillStyle = INK; g.fill(); } }
    line(g, [[-1.75, -0.86], [-1.2, -0.78]], 0.1); line(g, [[-0.62, -1.02], [-0.3, -1.15], [0, -0.98]], 0.1);
    line(g, [[-1.5, 0.3], [-1.1, 0.22], [-0.7, 0.34], [-0.3, 0.24]], 0.06);
    const q = pop((f - W("a13", 12)) / 8); if (q > 0) { g.save(); g.translate(1.15, -1.3); g.rotate(0.15 + 0.08 * S(f, 7)); g.scale(q * 0.01, q * 0.01); g.font = "900 105px Arial Black, Arial"; g.textAlign = "center"; g.lineWidth = 16; g.lineJoin = "round"; g.strokeStyle = INK; g.strokeText("?", 0, 0); g.fillStyle = "#ffd23f"; g.fillText("?", 0, 0); g.restore(); }
  });
};

const chart: Stage = (w, f, api) => { // a14: the map
  const t = f - A("a14"), N = W("a14", 6), GS = W("a14", 10), run = clamp((f - GS) / 62), D = 4.63;
  const z = glide((f - GS + 6) / 26), px = mix(-0.18, 0, z), py = mix(-0.32, 0, z);
  api.cam("map", "day", { pos: V(px, py, mix(D * 0.62, D * 0.985, z) - t * 0.0008), look: V(px, py, 0), focus: V(0, 0, 0), blur: 0 });
  const path = (u: number): P => { const q = (a: number, b: number, c: number, d: number) => (1 - u) ** 3 * a + 3 * (1 - u) ** 2 * u * b + 3 * (1 - u) * u * u * c + u ** 3 * d; return [q(330, 330, 480, 745), q(1210, 900, 640, 560)]; };
  w.map.show([0, 0, 0], 1, api.c, (g) => {
    g.fillStyle = "#6fb6c6"; g.fillRect(0, 0, 1080, 1920); g.lineCap = "round"; g.lineJoin = "round";
    const flow = f >= N ? (f - N) * 5 : 0; g.strokeStyle = "#93ccd6"; g.lineWidth = 13;
    for (let i = 0; i < 30; i++) { const s = ((i * 263 + flow * 0.8) % 1300) - 110, x = s, y = 1880 - ((i * 397) % 1900) - s * 0.35; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 30, y - 34, x + 62, y - 16); g.quadraticCurveTo(x + 90, y + 2, x + 124, y - 28); g.stroke(); }
    const land = (p: P[], c = "#8cb45c") => { shape(g, p, c, 15, true, 8); };
    land([[800, 760], [905, 735], [1010, 770], [1120, 740], [1130, 1700], [960, 1710], [900, 1600], [830, 1560], [860, 1450], [770, 1390], [835, 1290], [740, 1210], [800, 1100], [725, 1010], [790, 900]]);
    land([[560, 960], [625, 930], [640, 1010], [590, 1070], [560, 1150], [520, 1230], [490, 1190], [520, 1080]]); // outer isles
    for (const [x, y, r] of [[830, 545, 44], [905, 490, 30], [890, 590, 26]]) land(oval(x, y, r, r * 0.8, 9)); land(oval(300, 1262, 40, 30, 9), "#7aa050");
    const lab = (s: string, x: number, y: number, k: number) => { g.font = `900 ${k}px Arial Black, Arial`; g.textAlign = "center"; g.lineWidth = k * 0.26; g.strokeStyle = INK; g.strokeText(s, x, y); g.fillStyle = "#fff8e6"; g.fillText(s, x, y); };
    lab("SCOTLAND", 862, 1250, 50); lab("ORKNEY", 880, 372, 58); lab("HIM", 300, 1372, 62);
    if (run > 0) {
      const pts = Array.from({ length: 40 }, (_, i) => path((i / 39) * run)); for (const [lw, c] of [[70, INK], [46, "#f08a3c"]] as [number, string][]) { g.lineWidth = lw; g.strokeStyle = c; g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.stroke(); }
      g.lineWidth = 10; g.strokeStyle = "#ffd9a0"; g.setLineDash([34, 44]); g.lineDashOffset = -f * 7; g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.stroke(); g.setLineDash([]);
      if (f > GS + 8) { g.save(); g.translate(300, 790); g.rotate(-0.95); lab("GULF STREAM", 0, 0, 50); g.restore(); }
    }
    const b = path(run), wob = 0.12 * S(f, 7); g.save(); g.translate(b[0], b[1] - 40); g.rotate(wob); g.scale(58, 58); buoy(g, 0, 0, 1, { sail: 1, bottle: 1 }); g.restore();
  });
};
const postman: Stage = (w, f, api) => { // a15: the sea puts on a cap
  const O = W("a15", 6), P1 = W("a15", 9), t = f - A("a15"), k = glide((f - O + 7) / 14), cap = pop((f - P1 + 3) / 9), x = 60 + t * 0.012, lift = 1.55 * k;
  api.cam("ocean", "day", { pos: V(x + 0.1, mix(1.0, 1.5, k), mix(4.3, 7.4, k)), look: V(x, mix(0.5, 1.2, k), 0), focus: V(x, 0.6, 0), blur: 3, amp: 0.24 });
  if (k > 0) w.postman.show([x, mix(-2.2, 0.72, k) + 0.05 * S(f, 4), -0.35], 1, api.c, (g) => {
    g.translate(500, 560); g.scale(250, 250); const s = 0.05 * S(f, 5);
    shape(g, [[-1.75, 1.7], [-1.5, 0.5], [-1.15, -0.5], [-0.4, -1.12 + s], [0.5, -1.1 + s], [1.12, -0.5], [1.5, 0.5], [1.75, 1.7]], "#3f9fb4", 0.06);
    for (const a of [-1.05, -0.2, 0.68]) shape(g, oval(a, 0.98 + 0.05 * Math.sin(f / 6 + a), 0.42, 0.16, 10), "#e4f6f4", 0.04, true, 0);
    for (const q of [-1, 1]) { g.lineWidth = 0.3; g.strokeStyle = INK; const hx = q * 1.35, hy = -0.95 + s; g.beginPath(); g.moveTo(q * 1.2, 0.1); g.quadraticCurveTo(q * 1.85, -0.3, hx, hy); g.stroke(); g.lineWidth = 0.2; g.strokeStyle = "#3f9fb4"; g.stroke(); }
    for (const q of [-0.36, 0.36]) { g.beginPath(); g.ellipse(q, -0.18, 0.13, 0.19, 0, 0, 7); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(q - 0.04, -0.26, 0.045, 0, 7); g.fillStyle = "#fff"; g.fill(); }
    shape(g, [[-0.34, 0.18], [0, 0.24], [0.34, 0.18], [0.2, 0.46], [0, 0.52], [-0.2, 0.46]], "#5e1a24", 0.05, true, 0);
    if (cap > 0) { // postman's cap and satchel
      g.save(); g.translate(0, -0.72 - 1.1 * (1 - cap)); g.rotate(-0.06); shape(g, [[-0.86, -0.08], [-0.66, -0.52], [0, -0.64], [0.66, -0.52], [0.86, -0.08], [0, 0.02]], "#2f4f9a", 0.055); shape(g, [[-0.7, -0.14], [0.7, -0.14], [0.7, 0.08], [-0.7, 0.08]], "#c8382e", 0.045, false, 0); shape(g, [[-0.62, 0.06], [0.62, 0.06], [0.42, 0.24], [0, 0.29], [-0.42, 0.24]], "#1c2236", 0.045, true, 0); shape(g, oval(0, -0.3, 0.13, 0.13), "#e3b84a", 0.035, true, 0); g.restore();
      line(g, [[-1.05, -0.15], [-0.1, 0.72], [0.72, 1.02]], 0.13, INK); line(g, [[-1.05, -0.15], [-0.1, 0.72], [0.72, 1.02]], 0.08, "#8a5a32");
    }
  });
  if (k < 0.02) floatBuoy(w, api, x, 0, f, 0.24, 1.15); else showBuoy(w, api, x - 0.05, mix(SEA_Y + 0.15, 1.86, k) + 0.05 * S(f, 4) - 0, -0.2, 0.1 * S(f, 4) , undefined, mix(1.15, 0.85, k)); void lift;
};

const sandY = (z: number) => SEA_Y + (z + 2.5) * 0.09;
const washed: Stage = (w, f, api) => { // a16
  const LAND = W("a16", 6) + 6, I = W("a16", 9), k = glide((f - A("a16")) / (LAND - A("a16"))), z = mix(-15, -0.75, k), wk = glide((f - I + 4) / 34), take = f >= W("a16", 12) + 6, t = f - A("a16");
  api.cam("orkney", "gold", { pos: V(0.05, 1.5, 3.9 - t * 0.004), look: V(0.02, mix(0.72, 0.98, wk), -1.2), focus: V(0.3, 0.6, -1), blur: 3, amp: 0.1 });
  const x = 0.35; if (z < -2.2) floatBuoy(w, api, x, z, f, 0.1, 1.05); else showBuoy(w, api, x, sandY(z) + 0.24, z, -0.3 * glide((f - LAND) / 7) + (f > LAND ? 0 : 0.1 * S(f, 3)), { sail: 1, bottle: take ? 0 : 1, letter: 1 }, 1.05);
  if (wk > 0) api.put(w.orkney, mix(-1.9, -0.4, wk), -0.95, take ? { eyes: "wide", mouth: "gasp", look: 0.2, lookY: 0.6, front: true, brow: 0.6, handL: [-0.35, 1.95], handR: [0.5, 1.95], bob: 0.03 * S(f, 9), hold: (g) => bottle(g, 0.08, 1.75, 0.75) }
    : { eyes: wk > 0.9 ? "wide" : "open", mouth: wk > 0.9 ? "gasp" : "flat", look: 0.9, lookY: 0.7, walk: wk < 1 ? f * 0.4 : undefined, handL: [-0.75, 2.35], handR: [1.1, 2.2] }, sandY(-0.95));
};

const drawShip = (g: G, f: number) => {
  g.lineJoin = "round"; g.lineCap = "round"; g.lineWidth = 11; g.strokeStyle = INK;
  for (let i = 0; i < 6; i++) { const u = ((f / 46 + i / 6) % 1), r = 26 + 64 * u; g.beginPath(); g.arc(600 + 330 * u, 185 - 120 * u + 14 * Math.sin(i * 2), r, 0, 7); g.fillStyle = `rgb(${210 - 50 * u},${208 - 48 * u},${214 - 40 * u})`; if (u < 0.9) { g.fill(); g.stroke(); } }
  const box = (x: number, y: number, ww: number, h: number, c: string) => { g.beginPath(); g.roundRect(x, y, ww, h, 8); g.fillStyle = c; g.fill(); g.stroke(); };
  for (const x of [330, 900]) { box(x - 9, 130, 18, 380, "#8a5a32"); box(x - 110, 220, 220, 14, "#8a5a32"); g.lineWidth = 5; g.beginPath(); g.moveTo(x, 135); g.lineTo(x - 210, 500); g.moveTo(x, 135); g.lineTo(x + 210, 500); g.stroke(); g.lineWidth = 11; }
  box(556, 190, 88, 320, "#e2b13c"); box(550, 180, 100, 44, "#2a2630"); box(430, 420, 360, 100, "#f4efe2"); g.fillStyle = INK; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(475 + i * 68, 468, 15, 0, 7); g.fill(); }
  g.beginPath(); g.moveTo(70, 485); g.lineTo(1235, 505); g.quadraticCurveTo(1200, 660, 1130, 730); g.lineTo(230, 730); g.quadraticCurveTo(140, 640, 70, 485); g.closePath(); g.fillStyle = "#2a2f42"; g.fill(); g.lineWidth = 15; g.stroke();
  g.save(); g.clip(); g.fillStyle = "#c8382e"; g.fillRect(0, 672, 1300, 80); g.fillStyle = "#f4efe2"; g.fillRect(0, 540, 1300, 22); g.restore(); box(190, 452, 130, 26, "#4a4f60");
  const fl = 10 * Math.sin(f / 4); g.beginPath(); g.moveTo(1190, 505); g.lineTo(1190, 340); g.stroke(); g.beginPath(); g.moveTo(1190, 345); g.quadraticCurveTo(1230, 335 + fl, 1285, 350 + fl); g.lineTo(1285, 425 + fl); g.quadraticCurveTo(1230, 412 + fl, 1190, 425); g.closePath(); g.fillStyle = "#e23c30"; g.fill(); g.lineWidth = 9; g.stroke();
};
const gunboat: Stage = (w, f, api) => { // a17
  const GB = W("a17", 6), k = clamp((f - GB + 14) / 58), see = f >= GB + 8, t = f - A("a17");
  api.cam("island", "gold", { pos: V(0.05, mix(1.5, 1.7, k), 3.1), look: V(0.1, mix(1.15, 1.6, k), -4), focus: V(0, 1.3, -1.8), blur: 1.5, amp: 0.2 });
  if (f > GB - 14) w.ship.show([mix(27, 1.6, 1 - (1 - k) ** 2), 4.6 + 0.15 * S(f, 1.8), -44], 0.72, api.c, (g) => drawShip(g, f));
  const j = see ? hop(f, 8) : 0;
  api.put(w.he, -0.48, -1.4, see ? { eyes: "wide", mouth: "laugh", look: 0.7, handL: [-1.2, 0.2], handR: [1.45, 0.1 + 0.12 * S(f, 14)], lift: 0.12 * j, brow: 0.3 } : { eyes: t > 14 && t < 18 ? "shut" : "lid", mouth: "flat", look: -0.4, front: true, handL: [-0.72, 0.62], handR: [0.8, 2.3], tilt: -8, bob: 0.05 });
  api.put(w.crew[0], 0.5, -1.7, see ? { eyes: "wide", mouth: "gasp", look: 0.4, handL: [-1.1, 1.3], handR: [1.2, -0.4], brow: 0.5 } : { eyes: "lid", mouth: "frown", brow: 0.8, look: 0.3, tilt: 4 });
};
const tenSpots: [number, number][] = [[0.6, -1.9], [-0.68, -1.9], [0.05, -2.4], [-1.1, -2.7], [1.1, -2.7], [-0.5, -3.0], [0.62, -3.1], [-1.35, -3.3], [1.45, -3.3]];
const home: Stage = (w, f, api) => { // a18
  const t = f - A("a18");
  api.cam("island", "gold", { pos: V(0, 1.75, 3.5 - t * 0.01), look: V(0, 1.42, -2), focus: V(0, 1.3, -1.6), blur: 2.5, amp: 0.2, roll: 0.015 * S(f, 5) });
  w.ship.show([1.6, 4.9 + 0.15 * S(f, 1.8), -40], 0.72, api.c, (g) => drawShip(g, f));
  const cheer = (i: number): Pose => ({ eyes: "happy", mouth: "laugh", handL: [-1.25, -0.6 + 0.3 * S(f, 13, i)], handR: [1.32, -0.6 + 0.3 * S(f, 13, i + 1)], lift: 0.2 * hop(f, 8, i * 1.3), tilt: 4 * S(f, 8, i) });
  w.crew.forEach((c, i) => api.put(c, tenSpots[i][0], tenSpots[i][1], cheer(i), 0.18 * (tenSpots[i][1] < -2.9 ? 1 : 0))); api.put(w.he, 0, -1.15, cheer(0.4), -0.12);
};

const guilty: Stage = (w, f, api) => { // a19
  const L = W("a19", 4), k = glide((f - L - 6) / 9), t = f - A("a19");
  api.cam("island", "june", { pos: V(0, 1.45, -1.0 + t * 0.012), look: V(0, 1.2, 3), focus: V(0, 1.3, 2.7), blur: 6 });
  api.put(w.elder, 0.42, 2.7, { eyes: k > 0.5 ? "wide" : "happy", mouth: k > 0.5 ? "flat" : "laugh", look: k * -0.9, sweat: k > 0.6, brow: k, handL: mixP([-0.3, 1.9], [-0.8, 2.4], k), handR: mixP([0.5, 1.9], [0.98, 2.4], k), front: k < 0.5, bob: 0.06 * hop(f, 11) * (1 - k) });
  api.put(w.woman, -0.45, 2.85, { eyes: k > 0.5 ? "wide" : "happy", mouth: k > 0.5 ? "flat" : "laugh", look: k * 0.9, sweat: k > 0.6, brow: k, handL: mixP([-0.3, 1.9], [-0.75, 2.4], k), handR: mixP([0.5, 1.9], [0.92, 2.4], k), front: k < 0.5, bob: 0.06 * hop(f, 11, 1) * (1 - k) });
};
const everyone: Stage = (w, f, api) => { // a20: the whole bay is full of post
  const t = f - A("a20"), P1 = W("a20", 2), k = glide((t - 4) / 62);
  api.cam("island", "june", { pos: V(0, mix(1.6, 3.5, k), mix(2.6, 4.6, k)), look: V(0.05, mix(1.25, 0.75, k), mix(-2, -6, k)), focus: V(0, 1.2, -2), blur: 2.5, amp: 0.2 });
  const toss = (i: number): Pose => { const u = ((f - P1 + 40 - i * 7) % 26) / 26, up = u < 0.45; return { eyes: up ? "open" : "happy", mouth: up ? "smirk" : "laugh", look: 0.2 - i * 0.2, front: up, handL: up ? [-0.5, 1.9] : [-1.0, -0.7], handR: up ? [0.65, 1.9] : [1.15, -0.7], lift: up ? 0 : 0.08 * Math.sin(Math.PI * (u - 0.45) / 0.55), hold: up ? heldBuoy(1.85, 0.62, { sail: 1, bottle: 1 }) : undefined, bob: 0.04 * S(f, 7, i) }; };
  api.put(w.elder, 0.78, -2.2, toss(0)); api.put(w.woman, -0.78, -2.2, toss(1)); api.put(w.islander, 0, -2.7, toss(2));
  w.minis.forEach((m, i) => { // fly out one after another, then bob away
    const born = A("a20") - 24 + i * 5.2, u = clamp((f - born) / 16); if (f < born) return;
    const x1 = -3.4 + ((i * 2.63) % 6.8), z1 = -7 - ((i * 3.7) % 13), x0 = [0.78, -0.78, 0][i % 3], z = mix(-2.4, z1, u) - (u >= 1 ? (f - born - 16) * 0.012 : 0), x = mix(x0, x1, u);
    const y = u < 1 ? mix(1.6, SEA_Y, u) + 5 * u * (1 - u) : SEA_Y + wave(x, z, f / 30, 0.2) + 0.13; m.visible = true; m.position.set(x, y + 0.28, z); m.quaternion.copy(api.c.quaternion); m.rotateZ(u < 1 ? -6.283 * u : 0.14 * S(f, 2.4, i));
  });
};

const SCENES: [string, Stage][] = [["a01", throwIt], ["a02", mad], ["a03", stuck], ["a04", nothing], ["a05", seasons], ["a06", saved], ["a07", nine], ["a08", share], ["a09", potato], ["a10", grab], ["a11", make],
  ["a12", release], ["a13", voyage], ["a14", chart], ["a15", postman], ["a16", washed], ["a17", gunboat], ["a18", home], ["a19", guilty], ["a20", everyone]];

// ================================================================ renderer
const Scene: React.FC = () => {
  const f = useCurrentFrame(), { camera, scene } = useThree(), cam = camera as THREE.PerspectiveCamera;
  const w = useMemo(build, []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, cam, { widthNear: 4.4, widthFar: 2.6 }), lens: new LensBlur({ maxCoC: 22, nearScale: 1.1 }),
    bloom: new BloomEffect({ intensity: 0.35, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 }), tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
  }), [scene, cam]);
  useEffect(() => () => fx.ink.dispose(), [fx]);
  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink} dispose={null} /><primitive object={fx.lens.pre} dispose={null} /><primitive object={fx.lens.main} dispose={null} /><primitive object={fx.bloom} dispose={null} /><primitive object={fx.tone} dispose={null} />
    </EffectComposer>
  ), [fx]);
  for (const a of [...w.people, ...w.cards]) a.mesh.visible = false;
  for (const m of w.minis) m.visible = false;
  let tint = MOODS.day.tint as [number, number, number], set: SetId = "island";
  const [, stage] = [...SCENES].reverse().find(([id]) => f >= A(id))!;
  stage(w, f, {
    c: cam,
    cam: (s, mood, k) => {
      set = s; tint = MOODS[mood].tint as [number, number, number];
      cam.position.copy(k.pos); cam.up.set(0, 1, 0); cam.lookAt(k.look); cam.rotateZ(k.roll ?? 0); cam.fov = k.fov ?? 42; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      const focus = k.focus ?? k.look, dir = cam.getWorldDirection(new THREE.Vector3()); fx.lens.focus = Math.max(0.3, focus.clone().sub(cam.position).dot(dir)); fx.lens.cInf = k.blur ?? 5;
      w.world.dress(s, mood, cam.position, V(0, 0, s === "ocean" ? 0 : Math.min(4, k.look.z)).setX(s === "ocean" ? k.look.x : 0), f, k.amp ?? 0.22);
      w.world.fog.near *= k.fog ?? 1; w.world.fog.far *= k.fog ?? 1; scene.fog = s === "map" ? null : w.world.fog;
    },
    put: (a, x, z, p, y, scale) => a.show(x, z, p, cam.position, tint, y ?? (set === "island" ? Math.max(ground(x, z), -0.25) : 0), scale),
  });
  return <><primitive object={w.world.root} dispose={null} />{post}</>;
};

/** rain, snow and lightning drawn over the picture */
const Weather: React.FC = () => {
  const f = useCurrentFrame(), rain = f >= A("a06") && f < A("a08"), snow = f >= flipAt() + 9 && f < A("a06");
  if (!rain && !snow) return null;
  const n = rain ? 90 : 80, L = [A("a06") + 8, A("a06") + 66], fl = rain ? Math.max(0, ...L.map((a) => (f >= a && f < a + 7 ? [0.75, 0.2, 0.55, 0.4, 0.25, 0.12, 0.05][f - a] : 0))) : 0;
  return (
    <AbsoluteFill><svg width={1080} height={1920}>
      {Array.from({ length: n }, (_, i) => {
        const r = (k: number) => Math.abs(Math.sin((i + 1) * k) * 43758.5) % 1, sp = rain ? 62 + 30 * r(3.1) : 7 + 9 * r(3.1), y = ((r(7.7) * 2100 + f * sp) % 2100) - 90;
        if (rain) { const x = ((r(1.3) * 1300 - y * 0.2 + 1300) % 1300) - 60; return <line key={i} x1={x} y1={y} x2={x - 18} y2={y + 90} stroke="#d5e6f4" strokeWidth={3 + 2 * r(5)} opacity={0.5} strokeLinecap="round" />; }
        return <circle key={i} cx={(r(1.3) * 1160 + 40 * Math.sin(f / 18 + i) + f * 1.5) % 1160 - 40} cy={y} r={5 + 9 * r(5)} fill="#ffffff" opacity={0.9} />;
      })}
      {fl > 0 ? <rect width={1080} height={1920} fill="#eaf2ff" opacity={fl} /> : null}
    </svg></AbsoluteFill>
  );
};

const Caption: React.FC = () => {
  const t = useCurrentFrame() / 30; let i = -1;
  timing.words.forEach((x, j) => { if (t >= x.s - 0.02) i = j; });
  if (i < 0 || t > timing.words[i].e + 0.3) return null;
  const k = clamp((t - timing.words[i].s) / 0.09);
  return (
    <AbsoluteFill style={{ alignItems: "center", top: 1430, height: 180 }}>
      <div style={{ fontFamily: "Arial Black, Arial, sans-serif", fontWeight: 900, fontSize: 104, color: "#fff", WebkitTextStroke: "18px #17101a", paintOrder: "stroke fill", transform: `scale(${0.88 + 0.12 * k})` }}>{timing.words[i].w.replace(/[.,]/g, "")}</div>
    </AbsoluteFill>
  );
};

export const Atlantic: React.FC = () => (
  <AbsoluteFill style={{ background: "#9ccbe6" }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 42, near: 0.2, far: 1500 }}><Scene /></ThreeCanvas>
    <Weather /><Caption />
    {timing.scenes.map((s) => <Sequence key={s.id} from={s.a}><Audio src={staticFile(`atlantic/${s.id}.wav`)} /></Sequence>)}
    <Audio src={staticFile("atlantic/sfx.wav")} />
  </AbsoluteFill>
);
