// "I Waved Back at the Wrong Person": the whole Short, seven scenes timed to the narration.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass } from "./vendor/ink";
import { LensBlur } from "./vendor/lensblur";
import { TONE } from "./vendor/shade";
import { Actor, Card, Look, Pose, drawCharacter } from "./characters";
import { buildStreet } from "./street";
import { buildBeach, buildBedroom, TONES } from "./sets";
import timing from "./timing.json";

export const FRAMES = timing.total;
type SceneId = "s01" | "s02" | "s03" | "s04" | "s05" | "s06" | "s07";
const start = (id: SceneId) => timing.scenes.find((s) => s.id === id)!.a;
/** first frame of the n-th word (from 0) of a scene, relative to that scene */
const word = (id: SceneId, n: number) => Math.round(timing.words.filter((w) => w.scene === id)[n].s * 30) - start(id);

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const glide = (u: number) => { const x = clamp(u); return x * x * x * (x * (6 * x - 15) + 10); };
/** overshooting pop from 0 to 1 */
const pop = (u: number) => { const x = clamp(u); return x === 0 ? 0 : 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2; };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
type Cam = { pos: THREE.Vector3; look: THREE.Vector3; fov?: number; roll?: number; focus?: THREE.Vector3; blur: number };

const HERO: Look = { skin: "#ffffff", top: "#ffffff", legs: "#ffffff", shoes: "#ff7a2e", scarf: "#ff7a2e" };
const STRANGER: Look = { skin: "#e9b48c", top: "#3f7fc4", legs: "#38415e", shoes: "#f3efe6", hair: "#4a2f2a", hairStyle: "short" };
const FRIEND: Look = { skin: "#ffd9b8", top: "#e2557f", legs: "#4a4f8a", shoes: "#f6c945", hair: "#c8642d", hairStyle: "bun" };
const INCOGNITO: Look = { skin: "#ffffff", top: "#35a89a", legs: "#f0c987", shoes: "#8a5a3c", hat: true, shades: true, moustache: "#5a3524", flowers: "#ffe9f0", tag: ["HI, I'M", "NOT BOB"] };
const TOURIST: Look = { skin: "#b97a56", top: "#f2a03d", legs: "#3f6fb0", shoes: "#fbf3e2", hair: "#2c1e26", hairStyle: "bun" };
const WALK_IDLE: Pick<Pose, "armL" | "armR"> = { armL: [14, 6], armR: [14, 6] };

const build = () => {
  const street = buildStreet(), bedroom = buildBedroom(), beach = buildBeach();
  const actor = (root: THREE.Group, look: Look, x: number, z: number, tint?: [number, number, number]) => { const a = new Actor(look, x, z, tint); root.add(a.mesh); return a; };
  const card = (root: THREE.Group, w: number, h: number, m: number) => { const c = new Card(w, h, m); root.add(c.mesh); return c; };
  const mini = document.createElement("canvas"); mini.width = 1260; mini.height = 1680;
  return {
    street, bedroom, beach, mini,
    hero: actor(street.root, HERO, 0, 0), stranger: actor(street.root, STRANGER, 0, 0), friend: actor(street.root, FRIEND, 0, 0),
    sleeper: actor(bedroom.root, HERO, 0, -1.05, [0.6, 0.7, 1.08]),
    bob: actor(beach.root, INCOGNITO, 0, 0), tourist: actor(beach.root, TOURIST, 0, 0),
    bonk: card(street.root, 640, 640, 1.25), stars: card(street.root, 640, 320, 1.0), dust: card(street.root, 640, 320, 1.1),
    bubble: card(bedroom.root, 1024, 860, 1.42),
  };
};
type World = ReturnType<typeof build>;
const place = (a: Actor, x: number, z: number) => a.mesh.position.set(x, 0, z);

// ---------------------------------------------------------------- scenes: pose everything, return the camera
type Stage = (w: World, f: number, apply: (c: Cam) => THREE.PerspectiveCamera) => void;

const waveScene: Stage = (w, f, apply) => { // s01 + s02 are one continuous shot
  const REVEAL = start("s02") + 11, REALISE = start("s02") + word("s02", 7);
  const up = glide((f - word("s01", 5) + 8) / 9), drop = glide((f - REALISE) / 16), hit = f >= REALISE;
  const wv = (sp: number, ph = 0) => Math.sin((f / 30) * sp + ph), amp = 24 * (1 - drop) * up;
  const push = 1 - 0.0018 * f, creep = Math.max(0, f - REVEAL) * 0.0035, k = glide((f - REVEAL) / 28);
  const cam = apply({
    pos: V(0.5 * push, 1.5, 4.5 * push).lerp(V(2.0 - creep * 0.5, 1.62, 4.3 - creep), k),
    look: V(-0.13, 1.16, 0).lerp(V(-0.02, 1.12, -1), k), roll: 0.045 * glide((f - REALISE) / 14),
    focus: V(0, 1.3, 0).lerp(V(-0.2, 1.3, -1.2), k), blur: mix(12, 6, k),
  });
  const blink = (at: number) => f >= at && f < at + 4;
  place(w.hero, 0, 0); place(w.stranger, -0.64, 1.75); place(w.friend, -0.42, -3.9);
  w.hero.update({
    face: hit ? "shock" : up < 0.3 ? "smile" : "happy", look: hit ? 0.55 * glide((f - REALISE - 6) / 8) : -0.25, blink: blink(18) || blink(70),
    armL: [14, 6], armR: [mix(mix(14, 106, up), 22, drop), mix(mix(6, 156, up) + amp * wv(13), 34, drop)],
    bob: (hit && f < REALISE + 7 ? -14 * (1 - (f - REALISE) / 7) : 0) + 5 * wv(4), tilt: hit ? 0 : 3 * wv(5) * up,
    sweat: hit ? clamp((f - REALISE - 10) / 26) : 0,
  }, cam.position);
  w.stranger.update({ back: true, face: "smile", armL: [14, 6], armR: [106, 156 + 24 * wv(12)], bob: 5 * wv(4, 1), tilt: 2 * wv(6) }, cam.position);
  w.friend.update({ face: "happy", armL: [106, 156 + 24 * wv(12, 2)], armR: [106, 156 + 24 * wv(12)], bob: -12 * Math.abs(wv(8)), tilt: 4 * wv(6) }, cam.position);
};

const stretchScene: Stage = (w, f, apply) => { // s03
  const S = word("s03", 6), up = pop((f - 14) / 12), k = glide((f - S) / 24), wv = (sp: number, ph = 0) => Math.sin((f / 30) * sp + ph);
  const cam = apply({ pos: V(0.15, 1.45, mix(4.9, 4.35, k) - f * 0.003), look: V(0, mix(1.22, 1.32, k), 0), roll: -0.02, focus: V(0, 1.3, 0), blur: 5 });
  place(w.hero, 0, 0); place(w.stranger, -0.98, -2.5); place(w.friend, 0.98, -2.5);
  const lean = up * 11 * Math.sin((f - 14) / 11);
  w.hero.update({ face: "awkward", look: 0.75 * Math.sign(wv(3.2)) * glide(Math.abs(wv(3.2)) * 3), reach: mix(1, 1.42, up),
    armL: [mix(14, 136, up), mix(6, 171, up)], armR: [mix(14, 136, up), mix(6, 171, up)], roll: lean, tilt: -lean * 0.5, sweat: clamp((f - 20) / 50) }, cam.position);
  const stare = (ph: number): Pose => ({ face: "flat", ...WALK_IDLE, look: ph < 0 ? 0.4 : -0.4, blink: f > 44 && f < 49, bob: 3 * wv(3, ph) });
  w.stranger.update(stare(-1), cam.position); w.friend.update(stare(1), cam.position);
};

const runScene: Stage = (w, f, apply) => { // s04: straight into a lamp post at x -2, z -10
  const HIT = word("s04", 8), Z1 = -9.6, speed = 0.165;
  const hit = f >= HIT, dz = Math.min(0, f - HIT) * speed, z = Z1 - dz, after = f - HIT;
  const back = hit ? glide(after / 7) : 0;
  const kick = hit && after < 8 ? (after % 2 ? -1 : 1) * 0.05 * (1 - after / 8) : 0;
  const cz = z + mix(0, -0.04, back);
  const cam = apply({ pos: V(mix(1.72, 1.8, back), 1.3 + kick, cz + 0.25), look: V(-1.95, 1.2 + kick, cz - 0.12 + 0.2 * back), roll: hit ? 0.05 * glide(after / 10) : -0.03, focus: V(-1.9, 1.3, z), blur: 5 });
  place(w.hero, -1.9, z + back * 0.1);
  const ph = f * 0.62, s = Math.sin(ph), c = Math.cos(ph);
  w.hero.update(hit
    ? { face: "dizzy", armL: [40, 20], armR: [46, 26], legs: [[-10, -4], [16, 10]], lift: 0.09, roll: -10 * back + 2 * Math.sin(after / 3), tilt: 6 * Math.sin(after / 4) }
    : { face: "shock", look: 0.8, armL: [112 + 16 * s, 160 + 34 * c], armR: [112 - 16 * s, 160 - 34 * c], legs: [[52 * s, 52 * s - 40 - 26 * c], [-52 * s, -52 * s - 40 + 26 * c]],
        roll: 13, lift: 0.11 + 0.07 * Math.abs(c), sweat: 0.3 + 0.2 * s }, cam.position);
  if (!hit) w.dust.show([-1.85, 0.2, z + 0.62], 0.85, cam, (g) => {
    for (let i = 0; i < 5; i++) {
      const u = ((f / 9 + i / 5) % 1), r = 26 + 40 * u * (1 - u * 0.4);
      g.fillStyle = "#fff4dc"; g.strokeStyle = "#241726"; g.lineWidth = 9;
      if (u < 0.86) { g.beginPath(); g.arc(560 - 440 * u, 220 - 90 * u + (i % 2) * 24, r * (1 - u * 0.5), 0, 7); g.fill(); g.stroke(); }
    }
  });
  if (hit && after < 13) w.bonk.show([-1.8, 2.12, Z1 - 0.38], 0.72 * pop(after / 5) * (after > 10 ? (13 - after) / 3 : 1), cam, (g) => {
    const star = (r0: number, r1: number, fill: string) => {
      g.beginPath(); for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12, r = i % 2 ? r0 : r1 * (i % 4 ? 0.86 : 1); g.lineTo(320 + r * Math.cos(a), 320 + r * Math.sin(a)); }
      g.closePath(); g.fillStyle = fill; g.fill(); g.lineWidth = 14; g.strokeStyle = "#241726"; g.stroke();
    };
    star(205, 300, "#ffd23f"); star(150, 215, "#ff6b3d");
    g.save(); g.translate(320, 350); g.rotate(-0.14); g.font = "900 118px Arial Black, Arial"; g.textAlign = "center";
    g.lineWidth = 26; g.strokeStyle = "#241726"; g.strokeText("BONK", 0, 0); g.fillStyle = "#fff"; g.fillText("BONK", 0, 0); g.restore();
  });
  if (hit && after >= 9) w.stars.show([-1.8, 1.98, z + back * 0.32], glide((after - 9) / 5), cam, (g) => {
    for (let i = 0; i < 4; i++) {
      const a = after / 5 + (i * Math.PI) / 2, x = 320 + 230 * Math.cos(a), y = 160 + 70 * Math.sin(a), R = 40 + 10 * Math.sin(a);
      g.beginPath(); for (let k = 0; k < 10; k++) { const b = (k * Math.PI) / 5 - 1.57, r = k % 2 ? R * 0.45 : R; g.lineTo(x + r * Math.cos(b), y + r * Math.sin(b)); }
      g.closePath(); g.fillStyle = "#ffd23f"; g.fill(); g.lineWidth = 9; g.strokeStyle = "#241726"; g.stroke();
    }
  });
};

const nightScene: Stage = (w, f, apply) => { // s05
  const R = word("s05", 3), E = word("s05", 8), k = glide((f - E) / 16);
  const cam = apply({ pos: V(mix(0.5, 0.12, k), mix(1.8, 1.62, k), mix(3.35, 1.55, k) - f * 0.003), look: V(mix(0.26, 0.02, k), mix(1.55, 1.42, k), -1.1), roll: 0.03 * k, focus: V(0, 1.35, -1.05), blur: 4 });
  const twitch = f > E + 4 && Math.floor(f / 3) % 4 === 0 ? 3 : 0;
  w.sleeper.update({ face: "tired", armL: [22, -30], armR: [22, -30], look: k > 0.4 ? 0 : 0.5, bob: 3 * Math.sin(f / 14), tilt: twitch, blink: f > 12 && f < 16 }, cam.position);
  const g2 = w.mini.getContext("2d")!, t = f / 30;
  drawCharacter(g2, HERO, { face: "happy", armL: [14, 6], armR: [106, 156 + 24 * Math.sin(t * 13)], tilt: 4 * Math.sin(t * 6) });
  const s = pop((f - R + 3) / 10) * (1 - k);
  w.bubble.show([0.42, 2.5, -1.3], s, cam, (g) => {
    const blobs: [number, number, number][] = [[250, 300, 170], [420, 210, 180], [640, 210, 180], [790, 320, 170], [720, 470, 170], [500, 500, 180], [290, 460, 165]];
    const dots: [number, number, number][] = [[330, 700, 44], [262, 785, 28]];
    g.fillStyle = "#241726"; for (const [x, y, r] of [...blobs, ...dots]) { g.beginPath(); g.arc(x, y, r + 14, 0, 7); g.fill(); }
    g.fillStyle = "#cfe6ff"; for (const [x, y, r] of [...blobs, ...dots]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.drawImage(w.mini, 190, 260, 920, 1420, 300, 105, 337, 520);
    // replay arrow
    g.strokeStyle = "#241726"; g.lineWidth = 40; const a0 = t * 5;
    g.beginPath(); g.arc(765, 400, 62, a0, a0 + 4.6); g.stroke();
    g.strokeStyle = "#ff7a2e"; g.lineWidth = 20; g.beginPath(); g.arc(765, 400, 62, a0, a0 + 4.6); g.stroke();
    g.save(); g.translate(765 + 62 * Math.cos(a0 + 4.6), 400 + 62 * Math.sin(a0 + 4.6)); g.rotate(a0 + 4.6 + Math.PI / 2);
    g.beginPath(); g.moveTo(-4, -40); g.lineTo(52, 0); g.lineTo(-4, 40); g.closePath(); g.fillStyle = "#ff7a2e"; g.fill(); g.lineWidth = 10; g.strokeStyle = "#241726"; g.stroke(); g.restore();
  });
};

const abroadScene: Stage = (w, f, apply) => { // s06
  const N = word("s06", 7), k = glide((f - N + 6) / 16), wv = (sp: number) => Math.sin((f / 30) * sp);
  const cam = apply({ pos: V(mix(-0.5, 0.1, k), mix(1.35, 1.3, k), mix(5.3, 2.75, k) - f * 0.004), look: V(0.04, mix(1.35, 1.12, k), 0), roll: 0.03 * k, focus: V(0, 1.2, 0), blur: mix(4, 9, k) });
  place(w.bob, 0, 0);
  w.bob.update({ face: "smile", armL: [38, -42], armR: [38, -42], bob: 4 * wv(4), tilt: 4 * wv(3) }, cam.position);
};

const againScene: Stage = (w, f, apply) => { // s07: the hook all over again
  const L = word("s07", 2), H = word("s07", 5), wv = (sp: number, ph = 0) => Math.sin((f / 30) * sp + ph);
  const push = 1 - 0.0028 * f, up = glide((f - H) / 12);
  const cam = apply({ pos: V(0.5 * push, 1.5, 4.3 * push), look: V(-0.13, 1.2, 0), focus: V(0, 1.3, 0), blur: 10 });
  place(w.bob, 0, 0); place(w.tourist, -0.64, 1.75);
  const jolt = f >= L && f < L + 7 ? -14 * (1 - (f - L) / 7) : 0;
  w.bob.update({ face: "shock", look: -0.6, slide: glide((f - L) / 7), armL: [16, 4], armR: [mix(14, 100, up), mix(6, 150, up)], bob: jolt + 3 * wv(4), tilt: 2 * wv(3) }, cam.position);
  w.tourist.update({ back: true, face: "smile", armL: [14, 6], armR: [106, 156 + 24 * wv(12)], bob: 5 * wv(4, 1), tilt: 2 * wv(6) }, cam.position);
};

const SCENES: { id: SceneId; set: "street" | "bedroom" | "beach"; stage: Stage }[] = [
  { id: "s01", set: "street", stage: waveScene },
  { id: "s03", set: "street", stage: stretchScene },
  { id: "s04", set: "street", stage: runScene },
  { id: "s05", set: "bedroom", stage: nightScene },
  { id: "s06", set: "beach", stage: abroadScene },
  { id: "s07", set: "beach", stage: againScene },
];

// ---------------------------------------------------------------- renderer
const Scene: React.FC = () => {
  const f = useCurrentFrame();
  const { camera: c, scene } = useThree();
  const cam = c as THREE.PerspectiveCamera;
  const w = useMemo(build, []);
  const fx = useMemo(() => ({
    ink: new InkPass(scene, cam, { widthNear: 4.4, widthFar: 2.6 }),
    lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
    bloom: new BloomEffect({ intensity: 0.35, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
  }), [scene, cam]);
  useEffect(() => () => fx.ink.dispose(), [fx]);
  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink} dispose={null} />
      <primitive object={fx.lens.pre} dispose={null} />
      <primitive object={fx.lens.main} dispose={null} />
      <primitive object={fx.bloom} dispose={null} />
      <primitive object={fx.tone} dispose={null} />
    </EffectComposer>
  ), [fx]);

  const cur = [...SCENES].reverse().find((s) => f >= start(s.id))!;
  for (const a of [w.hero, w.stranger, w.friend, w.sleeper, w.bob, w.tourist, w.bonk, w.stars, w.dust, w.bubble]) a.mesh.visible = false;
  for (const k of ["street", "bedroom", "beach"] as const) w[k].root.visible = k === cur.set;
  const t = TONES[cur.set];
  TONE.uLitCol.value.set(...t.lit); TONE.uShadeCol.value.set(...t.shade); TONE.uShadeLift.value.set(...t.lift);
  scene.fog = w[cur.set].fog;
  cur.stage(w, f - start(cur.id), (k) => {
    cam.position.copy(k.pos); cam.up.set(0, 1, 0); cam.lookAt(k.look); cam.rotateZ(k.roll ?? 0);
    cam.fov = k.fov ?? 42; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const dir = new THREE.Vector3(); cam.getWorldDirection(dir);
    fx.lens.focus = Math.max(0.3, (k.focus ?? k.look).clone().sub(cam.position).dot(dir)); fx.lens.cInf = k.blur;
    return cam;
  });
  w.street.update(f, cam); w.beach.update(f);
  return <><primitive object={w.street.root} dispose={null} /><primitive object={w.bedroom.root} dispose={null} /><primitive object={w.beach.root} dispose={null} />{post}</>;
};

const Caption: React.FC = () => {
  const t = useCurrentFrame() / 30;
  let i = -1;
  timing.words.forEach((x, j) => { if (t >= x.s) i = j; });
  if (i < 0 || t > timing.words[i].e + 0.35) return null;
  return (
    <AbsoluteFill style={{ alignItems: "center", top: 1430, height: 180 }}>
      <div style={{ fontFamily: "Arial Black, Arial, sans-serif", fontWeight: 900, fontSize: 104, color: "#fff", WebkitTextStroke: "18px #17101a", paintOrder: "stroke fill" }}>
        {timing.words[i].w.replace(/[.,]/g, "")}
      </div>
    </AbsoluteFill>
  );
};

export const Short: React.FC = () => (
  <AbsoluteFill style={{ background: "#b8d0ec" }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 42, near: 0.2, far: 1500 }}>
      <Scene />
    </ThreeCanvas>
    <Caption />
    {timing.scenes.map((s) => <Sequence key={s.id} from={s.a}><Audio src={staticFile(`${s.id}.wav`)} /></Sequence>)}
    <Audio src={staticFile("sfx.wav")} />
  </AbsoluteFill>
);
