// Small shared pieces of the learning UI.
import { STATE_LABEL, rank, type MasteryState } from "@/lib/learn/mastery";
import type { Role } from "@/lib/learn/state";

/** What each kind of card is for, in the words used across the app. */
export const STAGE: Record<Role | "problem", string> = { reinforce: "Review", discover: "Learn", apply: "Use it", problem: "Daily problem" };

/** Smooth unless the reader has asked for less motion. */
export const scrollBehavior = (): ScrollBehavior => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

const LEVELS: MasteryState[] = ["introduced", "developing", "practicing", "proficient", "mastered"];

/** Five bars, one per mastery level, with the level's name. */
export function Level({ state, label = true }: { state: MasteryState; label?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="flex gap-0.5" role="img" aria-label={`Level: ${STATE_LABEL[state]}`}>
        {LEVELS.map((l) => <span key={l} className={`h-3.5 w-1.5 rounded-[2px] ${rank(state) >= rank(l) ? (state === "mastered" ? "bg-good" : "bg-brand") : "bg-line"}`} />)}
      </span>
      {label && <span className="text-sm font-medium text-muted" aria-hidden>{STATE_LABEL[state]}</span>}
    </span>
  );
}
