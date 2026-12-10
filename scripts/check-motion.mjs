#!/usr/bin/env node
/* Motion is real: the engine flow's photons travel and the engine breathes, in a real browser with reduced motion OFF
   (and stand still with it ON). The overflow check runs under reduced motion, so it could never see a frozen figure:
   until krizaka-ui 3.30.1 every dot sat still (a unitless keyframe value is not interpolable with a length).
   Sampled by the dash offsets of the visible stage over ~700 ms, desktop and phone, dark and light.
     node scripts/check-motion.mjs --base http://localhost:4173 */
import { chromium } from "playwright";

export const PATHS = ["/sovkora/", "/krizaka-ui/"]; // the home is by task now (krizaka-ui#434): the engine flow lives on /sovkora/ and the components page
export const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 900 },
  { name: "phone", width: 390, height: 844 },
];

const i = process.argv.indexOf("--base");
const base = (i > 0 ? process.argv[i + 1] : "http://localhost:4173").replace(/\/$/, "");

/** Runs in the page: wait until the photons' animations have started (no fixed delay), then seek each one to known
    points of its own timeline and read the dash offset there. The readings depend on the animation, never on the
    frame timing or the timers of the run. A photon with no animation (reduced motion) is read as it stands. */
export async function sampleFlow(page) {
  await page.locator(".kz-flow").first().scrollIntoViewIfNeeded();
  return page.evaluate(async (steps) => {
    const stage = [...document.querySelectorAll(".kz-flow-stage")].find((el) => el.getClientRects().length > 0);
    if (!stage) return { error: "no visible EngineFlow stage" };
    const photons = [...stage.querySelectorAll(".kz-flow-photon:not([data-halo])")];
    if (!photons.length) return { error: "no photon drawn" };
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const started = (p) => p.getAnimations().some((a) => a.playState === "running" && Number(a.currentTime) > 0);
    const deadline = performance.now() + 8000; // the loops start ~1.2 s after load (html[data-motion])
    const waiting = () => !reduced && !photons.every(started) && performance.now() < deadline;
    while (waiting()) await new Promise((r) => requestAnimationFrame(r));
    const running = photons.every((p) => p.getAnimations().some((a) => a.playState === "running"));
    const readings = photons.map((p) => {
      const seen = new Set();
      const anim = p.getAnimations()[0];
      if (!anim) {
        for (let n = 0; n < steps; n++) seen.add(getComputedStyle(p).strokeDashoffset);
        return [...seen];
      }
      anim.pause();
      const { delay, duration } = anim.effect.getComputedTiming();
      for (let n = 0; n < steps; n++) {
        anim.currentTime = delay + (n / steps) * Number(duration);
        seen.add(getComputedStyle(p).strokeDashoffset);
      }
      return [...seen];
    });
    const hub = stage.querySelector(".kz-flow-hub-mark");
    return {
      readings,
      running,
      hub: hub ? getComputedStyle(hub).animationName : null,
    };
  }, SAMPLES);
}

export const SAMPLES = 7;

/** Pure verdict on a sample: the problems it shows (none when the flow behaves). */
export function judgeFlow(r, reducedMotion, where) {
  if (r.error) return [`${where}: ${r.error}`];
  const distinct = Math.min(...r.readings.map((v) => v.length));
  if (reducedMotion === "reduce")
    return distinct === 1 ? [] : [`${where}: the photons move (${distinct} positions) under reduced motion`];
  const problems = [];
  if (!r.readings.every((v) => v.every((x) => /^-?[\d.]+(px)?$/.test(x))))
    problems.push(`${where}: the dash offset is not an interpolated length`);
  if (distinct < 4)
    problems.push(`${where}: the photons do not travel (${distinct} distinct positions of ${SAMPLES} sampled)`);
  if (!r.running) problems.push(`${where}: a photon animation is not running`);
  if (r.hub === "none") problems.push(`${where}: the engine does not breathe`);
  return problems;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const browser = await chromium.launch();
  const problems = [];
  let checks = 0;
  for (const reducedMotion of ["no-preference", "reduce"])
    for (const theme of ["dark", "light"])
      for (const vp of VIEWPORTS)
        for (const path of PATHS) {
          const context = await browser.newContext({
            viewport: { width: vp.width, height: vp.height },
            colorScheme: theme,
            reducedMotion,
          });
          await context.addInitScript((t) => localStorage.setItem("kz-theme", t), theme);
          const page = await context.newPage();
          await page.goto(base + path, { waitUntil: "networkidle" });
          const r = await sampleFlow(page);
          const where = `${path} ${vp.name} ${theme} reduced-motion=${reducedMotion}`;
          checks++;
          problems.push(...judgeFlow(r, reducedMotion, where));
          await context.close();
        }
  await browser.close();
  if (problems.length) {
    console.error(problems.join("\n"));
    process.exit(1);
  }
  console.log(
    `check-motion: ${checks} page × viewport × theme × motion preference, the engine flow moves (and rests under reduced motion)`,
  );
}
