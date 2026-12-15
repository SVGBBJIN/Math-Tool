import { describe, expect, it } from "vitest";
import { PROBLEMS, PROBLEM_FAMILIES, checkStep, type Problem } from "@/lib/learn/problems";
import { numericChoices } from "@/lib/learn/problems/choices";

const all: Problem[] = [...PROBLEMS, ...PROBLEM_FAMILIES.flatMap((f) => [0, 1, 2, 3, 4, 5, 6, 7].map((seed) => f.make(seed)))];

describe("numeric steps as multiple choice", () => {
  it("every numeric step offers distinct options with exactly one right answer", () => {
    let checked = 0;
    for (const p of all) for (const s of p.steps) {
      const opts = numericChoices(s);
      if (s.input.kind !== "numeric") { expect(opts).toBeNull(); continue; }
      expect(opts, `${p.id}: ${s.prompt}`).not.toBeNull();
      expect(opts!.length).toBe(4);
      expect(new Set(opts).size).toBe(4);
      const right = opts!.filter((o) => checkStep(s, { kind: "numeric", text: o }).status === "correct");
      expect(right, `${p.id}: ${s.prompt}`).toHaveLength(1);
      checked++;
    }
    expect(checked).toBeGreaterThan(10);
  });
  it("is stable for the same step", () => {
    const s = all.flatMap((p) => p.steps).find((x) => x.input.kind === "numeric")!;
    expect(numericChoices(s)).toEqual(numericChoices(s));
  });
});
