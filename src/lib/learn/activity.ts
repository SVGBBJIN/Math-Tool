// When the student practised: the dates behind the week strip and the streak.
import { addDays } from "../dates";
import type { LearnState } from "./state";

/** Days with at least one answered card or a finished Daily Problem. */
export function practiceDates(s: LearnState): Set<string> {
  return new Set([...s.events.filter((e) => !e.legacy).map((e) => e.date), ...s.problemDays.filter((d) => d.done).map((d) => d.date)]);
}

/** Consecutive days practised, up to today. A day not practised yet doesn't break it until it is over. */
export function streak(dates: Set<string>, today: string): number {
  let d = dates.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (dates.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

export const lastDays = (dates: Set<string>, today: string, n = 7) =>
  Array.from({ length: n }, (_, k) => addDays(today, k - n + 1)).map((date) => ({ date, practised: dates.has(date) }));
