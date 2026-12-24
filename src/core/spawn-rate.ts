/**
 * @krizaka/motion — spawn rate by elapsed time
 * The engines write a spawn rate as a chance per reference frame (60 fps). Rolling that chance once per frame makes the
 * rate follow the screen's refresh, so a step spawns its expected count instead.
 */

/** Seconds one reference frame lasts (60 fps): the unit a per-frame spawn chance is written in. */
const REFERENCE_FRAME_SECONDS = 1 / 60;

/**
 * How many things to spawn in a step of `deltaTime` seconds, for `perFrameChance` spawns per reference frame: the whole
 * part of the expected count, plus one more with the chance of its fraction. Its mean is the expected count at any
 * frame rate, more than one spawn per frame included.
 */
export function spawnCount(perFrameChance: number, deltaTime: number, random: () => number = Math.random): number {
  const expected = (Math.max(perFrameChance, 0) * Math.max(deltaTime, 0)) / REFERENCE_FRAME_SECONDS;
  const whole = Math.floor(expected);
  return whole + (random() < expected - whole ? 1 : 0);
}
