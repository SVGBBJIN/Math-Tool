"use client";
// The home screen as a gated scroll feed. Every page is one full screen, snapped like a short-video
// feed: today's three cards, then the Daily Problem, then a wrap-up, then bonus cards for as long as
// the student wants to keep scrolling. The gate is the teaching mechanic: the next page does not
// exist until the current one is answered, so scrolling can't skip the work. A missed card is
// queued again right behind itself with a fresh variant. The learning engine is untouched: this
// file only decides what is on screen and in what order.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { addDays } from "@/lib/dates";
import { getCard } from "@/lib/learn/cards";
import { conceptOf } from "@/lib/learn/curriculum";
import { snapshots } from "@/lib/learn/mastery";
import { ensureDailyProblem, problemDayOf } from "@/lib/learn/problems";
import { dailyStatus, ensureDaily, nextExtra, nextInConcept } from "@/lib/learn/select";
import type { Role, Slot } from "@/lib/learn/state";
import type { CardResult } from "@/lib/learn/record";
import { CardView } from "./CardView";
import { DailyProblemView } from "./DailyProblemView";
import { ProgressSummary } from "./ProgressSummary";
import { recordCard, tagMiss } from "./practice";
import type { LearnStore } from "./useLearnStore";

type Tone = Role | "extra" | "problem" | "wrap";
interface Page {
  id: string;
  kind: "card" | "problem" | "wrap" | "end";
  tone: Tone;
  cardId?: string;
  conceptId?: string;
  slot?: Slot;
  reason?: string;
  /** Where the page came from: today's plan, a re-queue after a miss, or a bonus card. */
  tag?: "daily" | "retry" | "extra";
}

const TONE_LABEL: Record<Tone, string> = { discover: "New idea", reinforce: "Level up", apply: "Use it", extra: "Bonus round", problem: "Daily problem", wrap: "Wrap-up" };
const XP_CLEAN = 15;
const XP_OK = 10;

function streakOf(dates: Set<string>, today: string) {
  let d = dates.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (dates.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

export function ScrollFeed({ store, today, mapHref, banner }: { store: LearnStore; today: string; mapHref: string; banner?: React.ReactNode }) {
  const { state, update } = store;
  useEffect(() => { update((s) => ensureDailyProblem(ensureDaily(s, today), today)); }, [update, today]);

  const [pages, setPages] = useState<Page[] | null>(null);
  const [answered, setAnswered] = useState<Set<string>>(() => new Set());
  const [skipped, setSkipped] = useState(false);
  const retried = useRef(new Set<string>());
  const exhausted = useRef(false);
  const bonus = useRef(0);
  const scroller = useRef<HTMLDivElement>(null);

  const slots = useMemo(() => (state.daily?.date === today ? state.daily.slots : []), [state.daily, today]);
  const status = dailyStatus(state, today);
  const day = problemDayOf(state, today);
  const problemDone = day?.done ?? false;

  // Build the feed once today's plan exists: the cards still to do, the problem, the wrap-up.
  useEffect(() => {
    if (pages || !slots.length) return;
    const cards: Page[] = slots.filter((s) => !s.done && getCard(s.cardId)).map((s) => ({
      id: `c:${s.cardId}`, kind: "card", tone: s.role, cardId: s.cardId, conceptId: s.conceptId, slot: s.role, reason: s.reason, tag: "daily",
    }));
    setPages([...cards, { id: "problem", kind: "problem", tone: "problem" }, { id: "wrap", kind: "wrap", tone: "wrap" }]);
  }, [pages, slots]);

  const isComplete = useCallback((p: Page) => {
    if (p.kind === "card") return answered.has(p.id);
    if (p.kind === "problem") return problemDone || skipped;
    return true;
  }, [answered, problemDone, skipped]);

  const firstOpen = pages ? pages.findIndex((p) => !isComplete(p)) : -1;
  const visible = pages ? pages.slice(0, firstOpen === -1 ? pages.length : firstOpen + 1) : [];

  // Past the wrap-up the feed never runs dry: once everything is answered, line up another card.
  useEffect(() => {
    if (!pages || firstOpen !== -1 || exhausted.current) return;
    const pick = nextExtra(store.update((s) => s), today);
    if (!pick) {
      exhausted.current = true;
      setPages((prev) => prev && [...prev, { id: "end", kind: "end", tone: "wrap" }]);
      return;
    }
    bonus.current += 1;
    setPages((prev) => prev && [...prev, { id: `x:${bonus.current}:${pick.cardId}`, kind: "card", tone: "extra", cardId: pick.cardId, conceptId: pick.conceptId, slot: "extra", reason: pick.reason, tag: "extra" }]);
  }, [pages, firstOpen, store, today]);

  const scrollTo = useCallback((id: string) => {
    requestAnimationFrame(() => document.getElementById(`feed-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, []);
  const next = useCallback((id: string) => {
    const k = pages?.findIndex((p) => p.id === id) ?? -1;
    const target = pages?.[k + 1];
    if (target) scrollTo(target.id);
  }, [pages, scrollTo]);

  // Lock the page behind the feed, and let the arrow keys and space bar page through it.
  useEffect(() => {
    document.documentElement.classList.add("feed-open");
    const onKey = (e: KeyboardEvent) => {
      const el = scroller.current;
      if (!el || e.target !== document.body) return;
      const dir = e.key === "ArrowDown" || e.key === "PageDown" ? 1 : e.key === "ArrowUp" || e.key === "PageUp" ? -1 : 0;
      if (!dir) return;
      e.preventDefault();
      el.scrollBy({ top: dir * el.clientHeight * 0.9, behavior: "smooth" });
    };
    window.addEventListener("keydown", onKey);
    return () => { document.documentElement.classList.remove("feed-open"); window.removeEventListener("keydown", onKey); };
  }, []);

  const onRecord = (page: Page) => (r: CardResult) => {
    const out = recordCard(store, r, today);
    setAnswered((prev) => new Set(prev).add(page.id));
    // A miss comes straight back as a fresh variant of the same idea, once per idea per session.
    if (r.outcome !== "correct" && page.tag !== "retry" && page.conceptId && !retried.current.has(page.conceptId)) {
      retried.current.add(page.conceptId);
      const pick = nextInConcept(store.update((s) => s), page.conceptId, today);
      if (pick) {
        const retry: Page = { id: `r:${pick.cardId}`, kind: "card", tone: "reinforce", cardId: pick.cardId, conceptId: pick.conceptId, slot: "reinforce", reason: "That one slipped, so here's a fresh take on the same idea.", tag: "retry" };
        setPages((prev) => {
          if (!prev) return prev;
          const at = prev.findIndex((p) => p.id === page.id);
          return [...prev.slice(0, at + 1), retry, ...prev.slice(at + 1)];
        });
      }
    }
    return out;
  };

  // HUD numbers.
  const stats = useMemo(() => {
    const dates = new Set(state.events.map((e) => e.date));
    const todays = state.events.filter((e) => e.date === today && e.outcome === "correct");
    const xp = todays.reduce((sum, e) => sum + (e.attempts <= 1 && !e.hintUsed ? XP_CLEAN : XP_OK), 0);
    return { streak: streakOf(dates, today), xp };
  }, [state.events, today]);
  const snaps = useMemo(() => snapshots(state.events), [state.events]);
  const changedToday = useMemo(() => {
    const before = snapshots(state.events.filter((e) => e.date < today));
    return [...snaps.values()].filter((s) => s.seen && before.get(s.conceptId)!.state !== s.state);
  }, [snaps, state.events, today]);

  const segments = [...slots.map((s) => s.done), problemDone];

  if (!pages) {
    return <div className="feed grid place-items-center" style={{ ["--pa" as string]: "#1d4ed8", ["--pb" as string]: "#4f46e5" }}><p className="font-bold text-white/90">Getting today&apos;s cards ready…</p></div>;
  }

  return (
    <div className="feed" ref={scroller}>
      <div className="feed-hud">
        <div className="mx-auto flex max-w-md items-center gap-3">
          <div className="flex flex-1 gap-1.5" role="progressbar" aria-label="Today" aria-valuemin={0} aria-valuemax={segments.length} aria-valuenow={segments.filter(Boolean).length}>
            {segments.map((d, k) => <span key={k} className={`h-2 flex-1 rounded-full transition-colors duration-500 ${d ? "bg-white" : "bg-white/25"}`} />)}
          </div>
          <span className="hud-pill" title="Day streak"><span aria-hidden>🔥</span>{stats.streak}</span>
          <span key={stats.xp} className="hud-pill pop" title="XP earned today"><span aria-hidden>⚡</span>{stats.xp}</span>
        </div>
        {banner && <div className="mx-auto mt-2 max-w-md text-sm">{banner}</div>}
      </div>

      {visible.map((page, k) => {
        const done = isComplete(page);
        return (
          <section key={page.id} id={`feed-${page.id}`} className="feed-page" data-tone={page.tone} aria-label={TONE_LABEL[page.tone]}>
            <Doodles />
            <div className="relative mx-auto w-full max-w-md">
              <p className="mb-3 flex items-center gap-2 px-1 text-sm font-extrabold uppercase tracking-wider text-white/90">
                <span className="rounded-full bg-white/20 px-3 py-1">{TONE_LABEL[page.tone]}</span>
                {page.tag === "daily" && <span className="text-white/70">{slots.findIndex((s) => s.cardId === page.cardId) + 1} of {slots.length}</span>}
                {page.tag === "retry" && <span aria-hidden>🔁</span>}
              </p>

              {page.kind === "card" && page.cardId && getCard(page.cardId) && (
                <CardView
                  key={page.id}
                  card={getCard(page.cardId)!}
                  slot={page.slot ?? "extra"}
                  reason={page.reason}
                  onRecord={onRecord(page)}
                  onMissDetails={(id, t) => tagMiss(store, id, t)}
                  onNext={() => next(page.id)}
                  nextLabel="Keep scrolling ↓" />
              )}

              {page.kind === "problem" && (
                <>
                  <DailyProblemView store={store} today={today} />
                  {!done && (
                    <button type="button" className="mx-auto mt-4 block text-sm font-bold text-white/80 underline decoration-white/40 underline-offset-4 hover:text-white" onClick={() => { setSkipped(true); next(page.id); }}>
                      Skip for now
                    </button>
                  )}
                </>
              )}

              {page.kind === "wrap" && (
                <div className="space-y-4">
                  <section className="learn-card card-in">
                    <h2 className="text-2xl font-extrabold tracking-tight">{status.complete ? "That's today. Nice." : "Today so far"}</h2>
                    <p className="mt-1 text-[15px] text-muted">{stats.xp} XP earned · {stats.streak} day streak</p>
                    {changedToday.length ? (
                      <ul className="mt-3 space-y-1 text-[15px]">
                        {changedToday.map((s) => <li key={s.conceptId}><span className="font-semibold">{conceptOf(s.conceptId)?.name}</span>: {s.next}</li>)}
                      </ul>
                    ) : (
                      <p className="mt-3 text-[15px] text-muted">Progress shows up when an idea is used independently, so it can take a few days to move. That&apos;s by design.</p>
                    )}
                    <Link href={mapHref} className="btn-ghost mt-4">See your map</Link>
                  </section>
                  <ProgressSummary snaps={snaps} events={state.events} mapHref={mapHref} />
                  <p className="text-center text-sm font-semibold text-white/85">Want more? Keep scrolling for bonus cards. Stopping here is fine too: spacing helps more than volume.</p>
                </div>
              )}

              {page.kind === "end" && (
                <section className="learn-card card-in text-center">
                  <p className="text-4xl" aria-hidden>🎉</p>
                  <h2 className="mt-2 text-xl font-extrabold">You&apos;ve run out of fresh cards today</h2>
                  <p className="mt-1 text-[15px] text-muted">More will be ready tomorrow. Have a look at your map to see what grew.</p>
                  <Link href={mapHref} className="btn mt-4">Open the map</Link>
                </section>
              )}
            </div>

            {done && k < visible.length - 1 && (k === visible.length - 2 || page.kind === "problem") && (
              <button type="button" className="swipe-hint" onClick={() => next(page.id)} aria-label="Next page">
                <span aria-hidden>Swipe up</span><span aria-hidden className="swipe-arrow">↑</span>
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
}

/** Faint floating math symbols behind each page. Decoration only. */
function Doodles() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden select-none" aria-hidden>
      {[["∑", "8%", "14%", 0], ["π", "78%", "10%", 1.2], ["√", "86%", "62%", 0.6], ["÷", "6%", "70%", 1.8], ["∞", "62%", "86%", 0.3], ["%", "30%", "92%", 2.1]].map(([g, x, y, d]) => (
        <span key={String(g)} className="doodle" style={{ left: x as string, top: y as string, animationDelay: `${d}s` }}>{g}</span>
      ))}
    </div>
  );
}
