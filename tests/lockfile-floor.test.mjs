import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// krizaka-internal#7492: no copy of a package may sit below the first patched version of an open high advisory.
// minimatch: GHSA-cf2h-pxjq-68xw (high, >= 11.0.0 <= 11.0.6, fixed in 11.0.7); 11.0.10 also fixes the two later
// advisories listed for 11.0.7 (https://github.com/advisories/GHSA-cf2h-pxjq-68xw, https://inlinr.com/packages/minimatch/releases/11.0.7).
// semver: GHSA-rfgr-cjwv-66j6 (ReDoS, medium; fixed in 6.3.2 and 7.8.6 per major), krizaka-internal#7957 (Scorecard alert 7).
const FLOORS = { minimatch: [11, 0, 10] };
const SEMVER_FLOORS = { 6: [6, 3, 2], 7: [7, 8, 6] };

const lock = readFileSync(new URL("../pnpm-lock.yaml", import.meta.url), "utf8");

const parse = (version) => version.split(".").map(Number);

const atOrAbove = (version, floor) => {
  const [a, b, c] = parse(version);
  const [x, y, z] = floor;
  if (a !== x) return a > x;
  if (b !== y) return b > y;
  return c >= z;
};

const lockedVersions = (name) =>
  [...lock.matchAll(new RegExp(String.raw`^ {2}${name}@(\d+\.\d+\.\d+):`, "gm"))].map((m) => m[1]);

test("every locked copy of minimatch is at or above 11.0.10", () => {
  const versions = lockedVersions("minimatch");
  assert.ok(versions.length > 0, "minimatch is locked");
  for (const version of versions) {
    assert.ok(atOrAbove(version, FLOORS.minimatch), `locked minimatch ${version} is below 11.0.10`);
  }
});

test("every locked copy of semver is at or above the patched version of its major", () => {
  const versions = lockedVersions("semver");
  assert.ok(versions.length > 0, "semver is locked");
  for (const version of versions) {
    const floor = SEMVER_FLOORS[parse(version)[0]];
    assert.ok(floor, `locked semver ${version} has a major with no patched version`);
    assert.ok(atOrAbove(version, floor), `locked semver ${version} is below ${floor.join(".")}`);
  }
});
