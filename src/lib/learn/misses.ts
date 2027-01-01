// Mistakes, derived from the misses log and the evidence log. A mistake is open until the same
// problem (or a fresh variant of it) is answered correctly; nothing extra is stored.
import { familyOf, getCard } from "./cards";
import type { LearnState, Miss } from "./state";

export interface Mistakes {
  /** Still to fix, oldest first, one per problem. */
  open: Miss[];
  /** Answered correctly since, newest first. */
  fixed: Miss[];
  /** From cards that no longer exist: kept to read, can't be redone. */
  retired: Miss[];
}

export function mistakes(s: LearnState): Mistakes {
  const lastOutcome = new Map<string, string>();
  for (const e of s.events) lastOutcome.set(e.family, e.outcome);
  // Several misses on one problem are one mistake: keep the latest.
  const latest = new Map<string, Miss>();
  for (const m of s.misses) latest.set(familyOf(m.cardId), m);
  const out: Mistakes = { open: [], fixed: [], retired: [] };
  for (const [family, m] of latest) {
    if (!getCard(m.cardId)) out.retired.push(m);
    else if (lastOutcome.get(family) === "correct") out.fixed.push(m);
    else out.open.push(m);
  }
  const byDate = (a: Miss, b: Miss) => a.at.localeCompare(b.at);
  out.open.sort(byDate);
  out.fixed.sort((a, b) => byDate(b, a));
  return out;
}
