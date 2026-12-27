// node stills.mjs 10,60,130 : one bundle + one browser for all stills (saved to out/)
import { bundle } from "@remotion/bundler";
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";
const frames = process.argv[2].split(",").map(Number);
const chromiumOptions = { gl: "angle" };
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.tsx") });
const puppeteerInstance = await openBrowser("chrome", { chromiumOptions });
const onBrowserLog = (l) => { if ((l.type === "error" || l.type === "warning") && !/deprecated|PCFSoft/.test(l.text)) console.log(l.type, l.text.slice(0, 600)); };
const composition = await selectComposition({ serveUrl, id: process.argv[3] ?? "WrongWave", puppeteerInstance, chromiumOptions, onBrowserLog });
for (const frame of frames) {
  await renderStill({ composition, serveUrl, frame, output: `out/t_${frame}.jpg`, imageFormat: "jpeg", scale: 0.5, puppeteerInstance, chromiumOptions, onBrowserLog });
  console.log("still", frame);
}
await puppeteerInstance.close({ silent: true });

