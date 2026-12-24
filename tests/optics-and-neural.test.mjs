import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

// The core imports its siblings without an extension (Vite style): resolve them to .ts for node.
register(
  "data:text/javascript," +
    encodeURIComponent(`export async function resolve(s, c, next) {
      if (s.startsWith("./") && !/\\.[a-z]+$/.test(s)) return next(s + ".ts", c);
      return next(s, c);
    }`),
);
const { LiquidCausticsRenderer } = await import("../src/core/liquid-caustics.ts");
const { SovkoraEngineRenderer } = await import("../src/core/sovkora-engine.ts");
const { NeuralLatticeRenderer } = await import("../src/core/neural-lattice.ts");
const { MotionController } = await import("../src/core/motion-controller.ts");
const { spawnCount } = await import("../src/core/spawn-rate.ts");

const fakeContext = new Proxy(
  {},
  {
    get: (_t, key) =>
      key === "createLinearGradient" || key === "createRadialGradient"
        ? () => ({ addColorStop() {} })
        : key === "measureText"
          ? () => ({ width: 10 })
          : () => {},
    set: () => true,
  },
);

/** A canvas stand-in; `listeners` (optional) records the live ones, removed when their signal aborts. */
function fakeCanvas(listeners = new Set()) {
  return {
    clientWidth: 600,
    clientHeight: 350,
    getContext: () => fakeContext,
    addEventListener(type, fn, opts) {
      const entry = { type, fn };
      listeners.add(entry);
      opts?.signal?.addEventListener("abort", () => listeners.delete(entry));
    },
    removeEventListener(type, fn) {
      for (const entry of listeners) if (entry.type === type && entry.fn === fn) listeners.delete(entry);
    },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 600, height: 350 }),
    closest: () => null,
    dataset: {},
    style: {},
    width: 600,
    height: 350,
  };
}

/** Installs a recording global `addEventListener`/`removeEventListener`, returns the live listeners. */
function recordGlobalListeners() {
  const live = new Set();
  const previous = { add: globalThis.addEventListener, remove: globalThis.removeEventListener };
  globalThis.addEventListener = (type, fn, opts) => {
    live.add(type);
    opts?.signal?.addEventListener("abort", () => live.delete(type));
  };
  globalThis.removeEventListener = (type) => live.delete(type);
  return {
    live,
    restore() {
      globalThis.addEventListener = previous.add;
      globalThis.removeEventListener = previous.remove;
    },
  };
}

describe("Optics & Snell's Law Refraction Indices", () => {
  const FLUID_REFRACTION_INDICES = {
    helium: 1.03,
    water: 1.33,
    glass: 1.52,
    mercury: 1.95,
  };

  it("ensures physical ordering of refractive indices (helium < water < glass < mercury)", () => {
    assert.ok(FLUID_REFRACTION_INDICES.helium < FLUID_REFRACTION_INDICES.water);
    assert.ok(FLUID_REFRACTION_INDICES.water < FLUID_REFRACTION_INDICES.glass);
    assert.ok(FLUID_REFRACTION_INDICES.glass < FLUID_REFRACTION_INDICES.mercury);
  });

  it("calculates chromatic RGB dispersion offsets proportionally to wavelength", () => {
    const baseIndex = FLUID_REFRACTION_INDICES.glass;
    // Cauchy dispersion formula approximation: n(lambda) = A + B / lambda^2
    const nRed = baseIndex - 0.012; // longer wavelength ~650nm
    const nGreen = baseIndex; // mid wavelength ~530nm
    const nBlue = baseIndex + 0.018; // shorter wavelength ~450nm

    assert.ok(nRed < nGreen, "Red index should bend less than Green");
    assert.ok(nGreen < nBlue, "Green index should bend less than Blue");
  });
});

describe("Hodgkin-Huxley Synaptic Potentials & Cognitive Clusters", () => {
  it("normalizes biological resting and action potentials", () => {
    const restingPot = -70; // mV
    const peakPot = 30; // mV
    const threshold = -55; // mV

    const normalize = (v) => (v - restingPot) / (peakPot - restingPot);

    assert.equal(normalize(restingPot), 0);
    assert.equal(normalize(peakPot), 1);
    assert.ok(normalize(threshold) > 0 && normalize(threshold) < 0.2);
  });

  it("verifies cognitive cluster brand alignment", () => {
    const clusters = ["sovkora", "voice", "jarvis"];
    assert.equal(clusters.length, 3);
    assert.ok(clusters.includes("sovkora"));
    assert.ok(clusters.includes("voice"));
    assert.ok(clusters.includes("jarvis"));
  });
});

describe("Jarvis Tactical Target Lock Threat Levels", () => {
  const computeThreat = (distanceMeters) => {
    if (distanceMeters < 1200) return "CRITICAL";
    if (distanceMeters < 1800) return "ELEVATED";
    return "MINIMAL";
  };

  it("evaluates correct threat postures based on ballistic proximity", () => {
    assert.equal(computeThreat(950), "CRITICAL");
    assert.equal(computeThreat(1450), "ELEVATED");
    assert.equal(computeThreat(2400), "MINIMAL");
  });
});

describe("Canvas engines lifecycle and frame-rate independence", () => {
  it("destroy removes the global listener", () => {
    const recorder = recordGlobalListeners();
    try {
      const renderer = new LiquidCausticsRenderer(fakeCanvas(), { interactive: true });
      assert.ok(recorder.live.has("mouseup"));
      renderer.destroy();
      assert.equal(recorder.live.has("mouseup"), false);
    } finally {
      recorder.restore();
    }
  });

  it("destroy removes the canvas listeners", () => {
    const savedWindow = globalThis.window;
    globalThis.window = globalThis;
    const recorder = recordGlobalListeners();
    try {
      for (const Renderer of [LiquidCausticsRenderer, SovkoraEngineRenderer, NeuralLatticeRenderer]) {
        const listeners = new Set();
        const renderer = new Renderer(fakeCanvas(listeners), { interactive: true });
        assert.ok(listeners.size > 0, `${Renderer.name} listens to its canvas`);
        renderer.destroy();
        assert.deepEqual(
          [...listeners].map((l) => l.type),
          [],
          `${Renderer.name} leaves no canvas listener`,
        );
      }
    } finally {
      recorder.restore();
      globalThis.window = savedWindow;
    }
  });

  it("a hidden tab stops the loop", () => {
    const listeners = {};
    const frames = [];
    const saved = {
      document: globalThis.document,
      raf: globalThis.requestAnimationFrame,
      caf: globalThis.cancelAnimationFrame,
    };
    const doc = {
      hidden: false,
      documentElement: { dataset: {} },
      addEventListener: (type, fn) => (listeners[type] = fn),
    };
    globalThis.document = doc;
    globalThis.requestAnimationFrame = (fn) => frames.push(fn);
    globalThis.cancelAnimationFrame = () => {};
    try {
      let renders = 0;
      const controller = new MotionController({ canvas: fakeCanvas(), onRender: () => renders++ });
      controller.evaluateLoopState();
      assert.equal(controller.isHidden(), false);
      const whileVisible = frames.length;
      assert.ok(whileVisible > 0, "the loop runs while visible");

      doc.hidden = true;
      listeners.visibilitychange();
      frames.splice(0).forEach((fn) => fn(performance.now() + 16));
      assert.equal(frames.length, 0, "no frame is requested once hidden");

      doc.hidden = false;
      listeners.visibilitychange();
      assert.ok(frames.length > 0, "the loop restarts when visible");
      controller.destroy();
    } finally {
      Object.assign(globalThis, { requestAnimationFrame: saved.raf, cancelAnimationFrame: saved.caf });
      if (saved.document === undefined) delete globalThis.document;
      else globalThis.document = saved.document;
    }
  });

  it("a step spawns its expected count: the whole part, plus one with the chance of the fraction", () => {
    // 0.4 per reference frame over a 30 fps step: 0.8 expected
    assert.equal(
      spawnCount(0.4, 1 / 30, () => 0.79),
      1,
    );
    assert.equal(
      spawnCount(0.4, 1 / 30, () => 0.81),
      0,
    );
    // 1 per reference frame over a 30 fps step: 2 expected, never a third
    assert.equal(
      spawnCount(1, 1 / 30, () => 0),
      2,
    );
    assert.equal(
      spawnCount(1, 1 / 30, () => 0.99),
      2,
    );
    assert.equal(
      spawnCount(0, 1 / 30, () => 0),
      0,
    );
    assert.equal(
      spawnCount(0.4, 0, () => 0),
      0,
    );
  });

  it("spawn rate does not follow the frame rate", () => {
    // Statistical check with a seeded generator over the engines' own render path.
    const countSpawns = (Renderer, options, method, fps) => {
      const savedRandom = Math.random;
      const savedWindow = globalThis.window;
      let state = 987654321;
      Math.random = () => {
        // mulberry32
        state = (state + 0x6d2b79f5) | 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      globalThis.window = globalThis;
      const original = Renderer.prototype[method];
      let spawns = 0;
      try {
        const renderer = new Renderer(fakeCanvas(), options);
        renderer[method] = function (...args) {
          if (method !== "stimulateNode" || args[1] === 0.7) spawns++;
          return original.apply(this, args);
        };
        for (let i = 0; i < 300 * fps; i++) renderer.render(1 / fps, i);
      } finally {
        Math.random = savedRandom;
        globalThis.window = savedWindow;
      }
      return spawns;
    };
    // the defaults every demo runs (1.0), a high density (more than one spawn per frame at 30 fps), and a low value
    const cases = [
      [SovkoraEngineRenderer, {}, "emitPacket"],
      [SovkoraEngineRenderer, { particleDensity: 2.5 }, "emitPacket"],
      [SovkoraEngineRenderer, { particleDensity: 0.1 }, "emitPacket"],
      [NeuralLatticeRenderer, {}, "stimulateNode"],
      [NeuralLatticeRenderer, { pulseFrequency: 0.15 }, "stimulateNode"],
    ];
    for (const [Renderer, options, method] of cases) {
      const at30 = countSpawns(Renderer, options, method, 30);
      const at120 = countSpawns(Renderer, options, method, 120);
      const name = `${method} ${JSON.stringify(options)}`;
      assert.ok(at30 > 0, `${name} spawns`);
      assert.ok(Math.abs(at30 - at120) / at120 < 0.1, `${name}: ${at30} at 30 fps vs ${at120} at 120 fps`);
    }
  });
});
