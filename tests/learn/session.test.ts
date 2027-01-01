// The shape of a session, the mistakes list, and the practice streak.
import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/dates";
import { lastDays, practiceDates, streak } from "@/lib/learn/activity";
import { familyOf, getCard } from "@/lib/learn/cards";
import { snapshots } from "@/lib/learn/mastery";
import { mistakes } from "@/lib/learn/misses";
import { buildDaily, retryCardId } from "@/lib/learn/select";
import { emptyLearnState } from "@/lib/learn/state";
import { DAY0, answer, playDay } from "./helpers";

describe("session shape", () => {
  it("reviews first, then teaches, and follows a new idea with a second card on it", () => {
    let s = emptyLearnState();
    let taught = 0;
    for (let i = 0; i < 30; i++) {
      const day = addDays(DAY0, i);
      const snaps = snapshots(s.events);
      const { slots } = buildDaily(s, day);
      const learn = slots.findIndex((x) => x.role === "discover");
      const review = slots.map((x) => x.role === "reinforce" && snaps.get(x.conceptId)!.seen).lastIndexOf(true);
      if (learn >= 0) {
        expect(review).toBeLessThan(learn);
        taught++;
        const after = slots[learn + 1];
        if (slots.length === 4) expect(after.conceptId).toBe(slots[learn].conceptId);
      }
      expect(slots.length).toBeLessThanOrEqual(4);
      s = playDay(s, day);
    }
    expect(taught).toBeGreaterThan(5);
  });
});

describe("mistakes", () => {
  const C = "nt.remainders";
  const family = `${C}.f-product`;

  it("stay open until the same problem is solved, and then count as fixed", () => {
    let s = answer(emptyLearnState(), `${C}.a1`, DAY0, { correct: false });
    expect(mistakes(s).open.map((m) => m.cardId)).toEqual([`${C}.a1`]);
    s = answer(s, `${C}.a2`, DAY0); // another problem on the same idea fixes nothing
    expect(mistakes(s).open).toHaveLength(1);
    s = answer(s, `${C}.a1`, addDays(DAY0, 1));
    expect(mistakes(s).open).toHaveLength(0);
    expect(mistakes(s).fixed.map((m) => m.cardId)).toEqual([`${C}.a1`]);
    s = answer(s, `${C}.a1`, addDays(DAY0, 30), { correct: false }); // missed again: open again
    expect(mistakes(s).open).toHaveLength(1);
    expect(mistakes(s).fixed).toHaveLength(0);
  });

  it("are redone with fresh numbers when the problem has variants", () => {
    let s = answer(emptyLearnState(), `${family}~1`, DAY0, { correct: false });
    const retry = retryCardId(s, `${family}~1`)!;
    expect(retry).not.toBe(`${family}~1`);
    expect(familyOf(retry)).toBe(family);
    expect(getCard(retry)).toBeTruthy();
    s = answer(s, retry, DAY0);
    expect(mistakes(s).open).toHaveLength(0);
    expect(retryCardId(s, `${C}.a1`)).toBe(`${C}.a1`);
  });

  it("from cards that no longer exist are kept to read, not offered to redo", () => {
    const s = answer(emptyLearnState(), `${C}.a1`, DAY0, { correct: false });
    const gone = { ...s, misses: s.misses.map((m) => ({ ...m, cardId: "old.card" })) };
    expect(mistakes(gone)).toMatchObject({ open: [], fixed: [] });
    expect(mistakes(gone).retired).toHaveLength(1);
    expect(retryCardId(gone, "old.card")).toBeNull();
  });
});

describe("streak", () => {
  it("counts consecutive days and survives a day that isn't over", () => {
    let s = emptyLearnState();
    for (const i of [0, 2, 3]) s = playDay(s, addDays(DAY0, i));
    const dates = practiceDates(s);
    expect(streak(dates, addDays(DAY0, 3))).toBe(2);
    expect(streak(dates, addDays(DAY0, 4))).toBe(2);
    expect(streak(dates, addDays(DAY0, 5))).toBe(0);
    expect(lastDays(dates, addDays(DAY0, 3), 4).map((d) => d.practised)).toEqual([true, false, true, true]);
  });
});
