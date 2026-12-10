import test from "node:test";
import assert from "node:assert/strict";
import { judgeFlow, SAMPLES } from "../scripts/check-motion.mjs";

const moving = {
  readings: [["0px", "-5px", "-10px", "-15px", "-20px", "-25px", "-30px"]],
  running: true,
  hub: "breathe",
};

test("a travelling photon passes", () => {
  assert.deepEqual(judgeFlow(moving, "no-preference", "x"), []);
});

test("a static dash offset fails, whatever the timing", () => {
  const frozen = { ...moving, readings: [["0px"]] };
  const problems = judgeFlow(frozen, "no-preference", "x");
  assert.equal(problems.length, 1);
  assert.match(problems[0], /do not travel \(1 distinct positions of \d+/);
  assert.ok(SAMPLES >= 4);
});

test("a non-length offset fails", () => {
  const bad = { ...moving, readings: [["0", "calc(1px)", "-1px", "-2px"]] };
  assert.match(judgeFlow(bad, "no-preference", "x").join(), /not an interpolated length/);
});

test("reduced motion rests on one value", () => {
  assert.deepEqual(judgeFlow({ ...moving, readings: [["0px"]] }, "reduce", "x"), []);
  assert.equal(judgeFlow(moving, "reduce", "x").length, 1);
});
