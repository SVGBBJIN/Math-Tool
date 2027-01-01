"use client";
// Today's session as a full-screen feed: review, learn, use it, the Daily Problem, then a recap.
// The next page doesn't exist until the current one is answered, so scrolling can't skip the
// work. It ends at the recap; anything after that is asked for, one card at a time. The learning
// engine decides what to show: this file only decides what is on screen and in what order.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getCard } from "@/lib/learn/cards";
import { DIMENSION_OF } from "@/lib/learn/cards/types";
import { conceptOf } from "@/lib/learn/curriculum";
import { snapshots } from "@/lib/learn/mastery";
import { mistakes } from "@/lib/learn/misses";
import { getProblem, problemDayOf } from "@/lib/learn/problems";
import { nextExtra, nextInConcept } from "@/lib/learn/select";
import type { LearnState, Slot } from "@/lib/learn/state";
import type { CardResult } from "@/lib/learn/record";
import { CalculatorButton } from "@/components/calculator/CalculatorPopup";
import { IconClose } from "@/components/ui/icons";
import { CardView } from "./CardView";
import { DailyProblemView } from "./DailyProblemView";
import { Level, STAGE, scrollBehavior } from "./bits";
import { Rich } from "./Rich";
import { recordCard, tagMiss } from "./practice";
import type { LearnStore } from "./useLearnStore";

type Page =
  | { id: string; kind: "card"; label: string; cardId: string; conceptId: string; slot: Slot; reason: string }
  | { id: string; kind: "problem" | "recap" | "end"; label: string };

const extraPage = (state: LearnState, today: string, n: number): Page => {
  const pick = nextExtra(state, today);
  return pick
    ? { id: `extra-${n}`, kind: "card", label: "One more", slot: "extra", cardId: pick.cardId, conceptId: pick.conceptId, reason: pick.reason }
    : { id: "end", kind: "end", label: "All done" };
};

/** What is left of today: unanswered cards, the problem, the recap. If nothing is left, an extra card. */
function firstPages(state: LearnState, today: string): Page[] {
  const cards: Page[] = (state.daily?.date === today ? state.daily.slots : [])
    .filter((s) => !s.done && getCard(s.cardId))
    .map((s) => ({ id: `card-${s.cardId}`, kind: "card", label: STAGE[s.role], cardId: s.cardId, conceptId: s.conceptId, slot: s.role, reason: s.reason }));
  const day = problemDayOf(state, today);
  const todo: Page[] = day && !day.done ? [...cards, { id: "problem", kind: "problem", label: STAGE.problem }] : cards;
  return todo.length ? [...todo, { id: "recap", kind: "recap", label: "Recap" }] : [extraPage(state, today, 0)];
}

const domId = (id: string) => `session-${id}`;

export function SessionFeed({ store, today, onClose }: { store: LearnStore; today: string; onClose: () => void }) {
  const { state } = store;
  const [pages, setPages] = useState<Page[]>(() => firstPages(state, today));
  const [finished, setFinished] = useState<Set<string>>(() => new Set());
  const [current, setCurrent] = useState(pages[0].id);
  const retried = useRef(new Set<string>());
  const feed = useRef<HTMLDivElement>(null);

  const slots = state.daily?.date === today ? state.daily.slots : [];
  const problemDone = problemDayOf(state, today)?.done ?? false;
  const isOpen = (p: Page) => (p.kind === "card" ? !finished.has(p.id) : p.kind === "problem" ? !problemDone && !finished.has(p.id) : false);
  const firstOpen = pages.findIndex(isOpen);
  const visible = firstOpen === -1 ? pages : pages.slice(0, firstOpen + 1);

  const goTo = useCallback((id: string) => {
    // After the next render, so a page that was just added exists.
    setTimeout(() => {
      const el = document.getElementById(domId(id));
      el?.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
      el?.focus({ preventScroll: true });
    }, 30);
  }, []);
  const next = (id: string) => {
    const target = pages[pages.findIndex((p) => p.id === id) + 1];
    if (target) goTo(target.id);
  };
  const oneMore = () => {
    const page = extraPage(store.update((s) => s), today, pages.length);
    setPages((prev) => [...prev, page]);
    goTo(page.id);
  };

  // Lock the page behind the session, and let Escape leave it.
  useEffect(() => {
    document.documentElement.classList.add("session-open");
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => { document.documentElement.classList.remove("session-open"); window.removeEventListener("keydown", onKey); };
  }, [onClose]);

  // The header names whichever page fills the screen.
  const shown = visible.length;
  useEffect(() => {
    const root = feed.current;
    if (!root) return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setCurrent(e.target.id.slice(domId("").length));
    }, { root, rootMargin: "-50% 0px -50% 0px" });
    root.querySelectorAll("section").forEach((el) => { if (el.parentElement === root) io.observe(el); });
    return () => io.disconnect();
  }, [shown]);

  const onRecord = (page: Extract<Page, { kind: "card" }>) => (r: CardResult) => {
    const out = recordCard(store, r, today);
    setFinished((prev) => new Set(prev).add(page.id));
    // A miss on a practice card brings one more card on the same idea, unless one is already coming.
    const at = pages.findIndex((p) => p.id === page.id);
    const comingUp = pages.slice(at + 1).some((p) => p.kind === "card" && p.conceptId === page.conceptId);
    const practice = DIMENSION_OF[getCard(page.cardId)!.type] !== "comprehension";
    if (r.outcome !== "correct" && practice && !comingUp && page.slot !== "extra" && !retried.current.has(page.conceptId)) {
      retried.current.add(page.conceptId);
      const pick = nextInConcept(store.update((s) => s), page.conceptId, today);
      if (pick) {
        const again: Page = { id: `again-${pick.cardId}`, kind: "card", label: "Second look", slot: "reinforce", cardId: pick.cardId, conceptId: pick.conceptId, reason: "That one slipped, so here's another card on the same idea." };
        setPages((prev) => [...prev.slice(0, at + 1), again, ...prev.slice(at + 1)]);
      }
    }
    return out;
  };

  const segments = [...slots.map((s) => s.done), problemDone];
  const label = pages.find((p) => p.id === current)?.label ?? "";

  return (
    <div className="session" role="dialog" aria-modal="false" aria-label="Today's session">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-2 px-2 md:px-6">
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Leave the session" title="Leave. Your progress is saved."><IconClose /></button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{label}</p>
            <div className="mt-1.5 flex gap-1" role="progressbar" aria-label="Today's session" aria-valuemin={0} aria-valuemax={segments.length} aria-valuenow={segments.filter(Boolean).length}>
              {segments.map((d, k) => <span key={k} className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${d ? "bg-brand" : "bg-line"}`} />)}
            </div>
          </div>
          <CalculatorButton />
        </div>
      </header>

      <div className="session-feed" ref={feed}>
        {visible.map((page) => (
          <section key={page.id} id={domId(page.id)} tabIndex={-1} className="session-page outline-none" aria-label={page.label}>
            <div className="mx-auto w-full max-w-2xl">
              {page.kind === "card" && getCard(page.cardId) && (
                <CardView card={getCard(page.cardId)!} slot={page.slot} reason={page.reason}
                  onRecord={onRecord(page)} onMissDetails={(id, t) => tagMiss(store, id, t)}
                  onNext={() => (page.slot === "extra" ? oneMore() : next(page.id))}
                  nextLabel={page.slot === "extra" ? "One more card" : "Continue"}
                  footer={page.slot === "extra" ? <button type="button" className="btn-ghost w-full" onClick={onClose}>Finish</button> : undefined} />
              )}

              {page.kind === "problem" && (
                <>
                  <DailyProblemView store={store} today={today} />
                  <div className="mt-4 flex justify-center">
                    {problemDone
                      ? <button type="button" className="btn w-full" onClick={() => next(page.id)}>Continue</button>
                      : !finished.has(page.id) && <button type="button" className="btn-text" onClick={() => { setFinished((f) => new Set(f).add(page.id)); next(page.id); }}>Skip the problem for now</button>}
                  </div>
                </>
              )}

              {page.kind === "recap" && <Recap state={state} today={today} onMore={oneMore} onClose={onClose} />}

              {page.kind === "end" && (
                <div className="learn-card rise">
                  <h2 className="text-2xl font-bold tracking-tight">No fresh cards left today</h2>
                  <p className="mt-2 text-muted">Ideas stick better with a night in between. More will be ready tomorrow.</p>
                  <button type="button" className="btn mt-5 w-full" onClick={onClose}>Finish</button>
                </div>
              )}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

/** What today amounted to: what to remember, and which ideas moved. */
function Recap({ state, today, onMore, onClose }: { state: LearnState; today: string; onMore: () => void; onClose: () => void }) {
  const { takeaways, moved, right, answered, missed } = useMemo(() => {
    const todays = state.events.filter((e) => e.date === today);
    const day = problemDayOf(state, today);
    const problem = day?.done ? getProblem(day.problemId) : null;
    const before = snapshots(state.events.filter((e) => e.date < today));
    return {
      takeaways: [...new Set([...todays.map((e) => getCard(e.cardId)?.takeaway), problem?.takeaway].filter((t): t is string => !!t))].slice(0, 6),
      moved: [...snapshots(state.events).values()].filter((s) => s.seen && before.get(s.conceptId)!.state !== s.state),
      right: todays.filter((e) => e.outcome === "correct").length,
      answered: todays.length,
      missed: mistakes(state).open.filter((m) => m.date === today).length,
    };
  }, [state, today]);

  return (
    <div className="learn-card rise">
      <h2 className="text-2xl font-bold tracking-tight">That&apos;s today&apos;s session</h2>
      {answered > 0 && <p className="mt-1 text-muted">{right} of {answered} cards right.{missed > 0 && ` ${missed === 1 ? "The one you missed is" : "The ones you missed are"} under Mistakes to redo.`}</p>}

      {takeaways.length > 0 && (
        <>
          <h3 className="mt-6 font-semibold">Before you go, can you say why each of these is true?</h3>
          <ul className="mt-3 space-y-3 text-[17px] leading-relaxed">
            {takeaways.map((t) => <li key={t}><span className="marker"><Rich text={t} /></span></li>)}
          </ul>
        </>
      )}

      {moved.length > 0 && (
        <>
          <h3 className="mt-6 font-semibold">Ideas that moved</h3>
          <ul className="mt-2 divide-y divide-line">
            {moved.map((s) => (
              <li key={s.conceptId} className="flex flex-wrap items-center justify-between gap-x-4 py-2">
                <span>{conceptOf(s.conceptId)?.name}</span><Level state={s.state} />
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <button type="button" className="btn flex-1" onClick={onClose}>Finish</button>
        <button type="button" className="btn-ghost flex-1" onClick={onMore}>One more card</button>
      </div>
    </div>
  );
}
