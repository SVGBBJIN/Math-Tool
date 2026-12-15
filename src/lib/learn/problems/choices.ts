// Multiple-choice options for a numeric Daily Problem step. The student taps an answer instead of
// typing one; the answer is still checked by `checkStep`, so nothing about grading changes.
// Options are the right answer, the step's known slips (which carry their own feedback) and a few
// near misses, shuffled the same way every time for the same step.
import { parseRational, rAdd, rDiv, rEq, rMul, rShow, rSub, type Rational } from "../math/rational";
import type { Step } from "./types";

const r = (n: number): Rational => ({ n: BigInt(n), d: 1n });

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(xs: T[], rand: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** Answer strings (parseable by `parseRational`) for a numeric step, the right one among them. Null for other step kinds. */
export function numericChoices(step: Step, count = 4): string[] | null {
  const i = step.input;
  if (i.kind !== "numeric") return null;
  const right = parseRational(i.answer);
  if (!right) return null;
  const rand = rng(hash(`${step.prompt}|${i.answer}`));
  const nonNegative = right.n >= 0n;
  const chosen: Rational[] = [right];
  const add = (v: Rational | null) => {
    if (!v || v.d === 0n || chosen.length >= count) return;
    if (nonNegative && v.n < 0n) return;
    if (chosen.some((c) => rEq(c, v))) return;
    chosen.push(v);
  };
  for (const s of shuffle(i.slips ?? [], rand).slice(0, count - 2)) add(parseRational(s.answer));
  const near = [rAdd(right, r(1)), rSub(right, r(1)), rAdd(right, r(2)), rSub(right, r(2)), rMul(right, r(2)), rAdd(right, r(10)), rSub(right, r(10))];
  if (right.n !== 0n) near.push(rDiv(right, r(2)));
  for (const v of shuffle(near, rand)) add(v);
  for (let k = 3; chosen.length < count && k < 40; k++) add(rAdd(right, r(k)));
  return shuffle(chosen, rand).map(rShow);
}
