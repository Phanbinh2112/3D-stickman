// Test shot: "A stranger waved at me, so I waved back. / But they were waving at the person behind me."
// The friend stands exactly behind our guy as seen from the first camera; the camera glide reveals them.
import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass } from "./vendor/ink";
import { LensBlur } from "./vendor/lensblur";
import { Actor, Pose } from "./characters";
import { buildStreet } from "./street";
import words from "./words.json";

export const FRAMES = 149;
const CUT = 77;       // second line starts
const REVEAL = 88;    // camera starts to glide
const REALISE = 114;  // our guy gets it

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const glide = (u: number) => { const x = clamp(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

const camera = (f: number) => {
  const push = 1 - 0.0018 * f;
  const a = { pos: V(0.5 * push, 1.5, 4.5 * push), look: V(-0.13, 1.16, 0), fov: 42 };
  const creep = Math.max(0, f - REVEAL) * 0.0035;
  const b = { pos: V(2.0 - creep * 0.5, 1.62, 4.3 - creep), look: V(-0.02, 1.12, -1), fov: 42 };
  const k = glide((f - REVEAL) / 30);
  return { pos: a.pos.lerp(b.pos, k), look: a.look.lerp(b.look, k), fov: mix(a.fov, b.fov, k), roll: 0.045 * glide((f - REALISE) / 14) };
};

const poses = (f: number): { hero: Pose; stranger: Pose; friend: Pose } => {
  const wave = (speed: number, ph = 0) => Math.sin((f / 30) * speed + ph);
  const up = glide((f - 30) / 9);              // raises the arm on "so I waved back"
  const drop = glide((f - REALISE) / 16);      // and slowly lowers it once it lands
  const realised = f >= REALISE;
  const amp = 24 * (1 - drop);
  const jolt = f >= REALISE && f < REALISE + 7 ? -14 * (1 - (f - REALISE) / 7) : 0;
  const blink = (at: number) => f >= at && f < at + 4;
  return {
    hero: {
      face: realised ? "shock" : f < 26 ? "smile" : "happy",
      look: realised ? 0.55 * glide((f - REALISE - 6) / 8) : -0.25,
      blink: blink(18) || blink(70),
      armL: [14, 6],
      armR: [mix(mix(14, 106, up), 22, drop), mix(mix(6, 156, up) + amp * up * wave(13), 34, drop)],
      bob: jolt + 5 * wave(4), tilt: realised ? 0 : 3 * wave(5) * up,
      sweat: realised ? clamp((f - REALISE - 10) / 26) : 0,
    },
    stranger: { back: true, face: "smile", armL: [14, 6], armR: [106, 156 + 24 * wave(12)], bob: 5 * wave(4, 1), tilt: 2 * wave(6) },
    friend: { face: "happy", blink: blink(134), armL: [106, 156 + 24 * wave(12, 2)], armR: [106, 156 + 24 * wave(12)], bob: -12 * Math.abs(wave(8)), tilt: 4 * wave(6) },
  };
};

const Scene: React.FC = () => {
  const f = useCurrentFrame();
  const { camera: c, scene } = useThree();
  const cam = c as THREE.PerspectiveCamera;
  const w = useMemo(() => {
    const street = buildStreet();
    const hero = new Actor({ skin: "#ffffff", top: "#ffffff", legs: "#ffffff", shoes: "#ff7a2e", scarf: "#ff7a2e" }, 0, 0);
    const stranger = new Actor({ skin: "#e9b48c", top: "#3f7fc4", legs: "#38415e", shoes: "#f3efe6", hair: "#4a2f2a", hairStyle: "short" }, -0.64, 1.75);
    const friend = new Actor({ skin: "#ffd9b8", top: "#e2557f", legs: "#4a4f8a", shoes: "#f6c945", hair: "#c8642d", hairStyle: "bun" }, -0.42, -3.9);
    street.root.add(hero.mesh, stranger.mesh, friend.mesh);
    return { street, hero, stranger, friend };
  }, []);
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

  const k = camera(f);
  cam.position.copy(k.pos); cam.up.set(0, 1, 0); cam.lookAt(k.look); cam.rotateZ(k.roll);
  cam.fov = k.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  scene.fog = w.street.fog;
  w.street.update(f, cam);
  const p = poses(f);
  w.hero.update(p.hero, cam.position); w.stranger.update(p.stranger, cam.position); w.friend.update(p.friend, cam.position);

  // focus on our guy, pulled back a little for the reveal so both read
  const dir = new THREE.Vector3(); cam.getWorldDirection(dir);
  const depth = (v: THREE.Vector3) => v.clone().sub(cam.position).dot(dir);
  const r = glide((f - REVEAL) / 30);
  fx.lens.focus = mix(depth(V(0, 1.3, 0)), depth(V(-0.2, 1.3, -1.2)), r);
  fx.lens.cInf = mix(12, 6, r);
  return <><primitive object={w.street.root} dispose={null} />{post}</>;
};

const Caption: React.FC = () => {
  const t = useCurrentFrame() / 30;
  let i = -1;
  words.forEach((x, j) => { if (t >= x.s) i = j; });
  if (i < 0 || t > words[i].e + 0.35) return null;
  return (
    <AbsoluteFill style={{ alignItems: "center", top: 1430, height: 180 }}>
      <div style={{ fontFamily: "Arial Black, Arial, sans-serif", fontWeight: 900, fontSize: 104, color: "#fff", WebkitTextStroke: "18px #17101a", paintOrder: "stroke fill" }}>
        {words[i].w.replace(/[.,]/g, "")}
      </div>
    </AbsoluteFill>
  );
};

export const Shot: React.FC = () => (
  <AbsoluteFill style={{ background: "#b8d0ec" }}>
    <ThreeCanvas width={1080} height={1920} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance" }} camera={{ fov: 42, near: 0.2, far: 1500 }}>
      <Scene />
    </ThreeCanvas>
    <Caption />
    <Audio src={staticFile("s01.wav")} />
    <Sequence from={CUT}><Audio src={staticFile("s02.wav")} /></Sequence>
  </AbsoluteFill>
);
