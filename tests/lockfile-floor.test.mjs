import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

// krizaka-internal#7492: no copy of a package may sit below the first patched version of an open high advisory.
// minimatch: GHSA-cf2h-pxjq-68xw (high, >= 11.0.0 <= 11.0.6, fixed in 11.0.7); 11.0.10 also fixes the two later
// advisories listed for 11.0.7 (https://github.com/advisories/GHSA-cf2h-pxjq-68xw, https://inlinr.com/packages/minimatch/releases/11.0.7).
const FLOORS = { minimatch: [11, 0, 10] };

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

for (const [name, floor] of Object.entries(FLOORS)) {
  test(`every locked copy of ${name} is at or above ${floor.join(".")}`, () => {
    const versions = lockedVersions(name);
    assert.ok(versions.length > 0, `${name} is locked`);
    for (const version of versions) {
      assert.ok(atOrAbove(version, floor), `locked ${name} ${version} is below ${floor.join(".")}`);
    }
  });
}
