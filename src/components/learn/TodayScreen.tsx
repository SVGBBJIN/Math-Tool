"use client";
// Home: what today's session holds, one button to start it, and how things stand. The session
// opens over this page and shares its record, so closing it shows the result straight away.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { daysBetween, formatDate } from "@/lib/dates";
import { lastDays, practiceDates, streak } from "@/lib/learn/activity";
import { getCard } from "@/lib/learn/cards";
import { conceptOf } from "@/lib/learn/curriculum";
import { rank, snapshots } from "@/lib/learn/mastery";
import { mistakes } from "@/lib/learn/misses";
import { DOMAIN_NAME, ensureDailyProblem, getProblem, problemDayOf } from "@/lib/learn/problems";
import { ensureDaily } from "@/lib/learn/select";
import { IconCheck } from "@/components/ui/icons";
import { Level, STAGE } from "./bits";
import { SessionFeed } from "./SessionFeed";
import type { LearnStore } from "./useLearnStore";

const HASH = "#session";
const PROBLEM_SECONDS = 240;

/** The session lives at #session, so Back leaves it and a reload returns to it. */
function useSession() {
  const [open, setOpen] = useState(false);
  const pushed = useRef(false);
  useEffect(() => {
    const sync = () => { const on = window.location.hash === HASH; if (!on) pushed.current = false; setOpen(on); };
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  const start = useCallback(() => { window.history.pushState(null, "", HASH); pushed.current = true; setOpen(true); }, []);
  const close = useCallback(() => {
    if (pushed.current) return window.history.back();
    window.history.replaceState(null, "", window.location.pathname);
    setOpen(false);
  }, []);
  return { open, start, close };
}

export function TodayScreen({ store, today, base, examDate }: { store: LearnStore; today: string; base: string; examDate: string | null }) {
  const { state, update } = store;
  useEffect(() => { update((s) => ensureDailyProblem(ensureDaily(s, today), today)); }, [update, today]);
  const session = useSession();

  const snaps = useMemo(() => snapshots(state.events), [state.events]);
  const dates = useMemo(() => practiceDates(state), [state]);
  const toFix = useMemo(() => mistakes(state).open.length, [state]);

  const day = problemDayOf(state, today);
  const problem = day ? getProblem(day.problemId) : null;
  if (state.daily?.date !== today || !day || !problem) return <p className="text-muted">Getting today ready…</p>;

  const slots = state.daily.slots;
  const idea = conceptOf((slots.find((s) => s.role === "discover") ?? slots[0])?.conceptId ?? "");
  // The heading names today's idea, so its own cards go by title and the rest by idea.
  const rows = [
    ...slots.map((s) => ({ key: s.cardId, stage: STAGE[s.role], what: (s.conceptId === idea?.id ? getCard(s.cardId)?.title : conceptOf(s.conceptId)?.name) ?? "", done: s.done, seconds: getCard(s.cardId)?.seconds ?? 40 })),
    { key: "problem", stage: STAGE.problem, what: DOMAIN_NAME[problem.domain], done: day.done, seconds: PROBLEM_SECONDS },
  ];
  const left = rows.filter((r) => !r.done);
  const started = left.length < rows.length;
  const minutes = Math.max(1, Math.round(left.reduce((n, r) => n + r.seconds, 0) / 60));
  const firstTime = !state.events.length;
  const learning = [...snaps.values()].filter((s) => s.seen && s.state !== "mastered")
    .sort((a, b) => Number(b.needsReinforcement) - Number(a.needsReinforcement) || (b.lastSeen ?? "").localeCompare(a.lastSeen ?? "") || rank(b.state) - rank(a.state)).slice(0, 4);
  const run = streak(dates, today);
  const examIn = examDate ? daysBetween(today, examDate) : -1;

  return (
    <div className="space-y-10">
      <section>
        <p className="text-muted">{formatDate(today, { weekday: "long", month: "long", day: "numeric" })}{examIn >= 0 && <>, {examIn === 0 ? "AMC 10 day" : `${examIn} day${examIn === 1 ? "" : "s"} to the AMC 10`}</>}</p>
        <h1 className="h1 mt-1">{left.length === 0 ? "Done for today" : idea ? idea.name : "Today's session"}</h1>
        {left.length > 0 && idea && <p className="mt-2 max-w-xl text-[17px] leading-relaxed text-muted">{idea.description}</p>}
        {left.length === 0 && <p className="mt-2 max-w-xl text-[17px] leading-relaxed text-muted">A new session is ready tomorrow. Spacing it out is what makes it stick.</p>}

        <div className="learn-card mt-6 !p-0">
          <ol className="divide-y divide-line px-5 md:px-6">
            {rows.map((r) => (
              <li key={r.key} className="flex items-center gap-3 py-3">
                <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${r.done ? "bg-good text-white" : "border-2 border-line"}`}>{r.done && <IconCheck className="h-3.5 w-3.5" />}</span>
                <span className="w-28 shrink-0 font-semibold">{r.stage}</span>
                <span className="min-w-0 flex-1 text-muted">{r.what}</span>
                {r.done && <span className="sr-only">Done</span>}
              </li>
            ))}
          </ol>
          <div className="border-t border-line p-5 md:px-6">
            {left.length > 0
              ? <button type="button" className="btn w-full text-lg" onClick={session.start}>{started ? "Continue" : "Start"}, about {minutes} min</button>
              : <button type="button" className="btn-ghost w-full" onClick={session.start}>One more card</button>}
          </div>
        </div>
        {firstTime && <p className="mt-4 max-w-xl text-[15px] text-muted">Each session teaches one idea, has you use it, then finishes with a contest-style problem. There is no timer, and hints are free.</p>}
      </section>

      {!firstTime && (
        <section className="grid gap-4 sm:grid-cols-2">
          <div className="card">
            <h2 className="h2">{run > 0 ? `${run} day${run === 1 ? "" : "s"} in a row` : "This week"}</h2>
            <ol className="mt-4 flex justify-between">
              {lastDays(dates, today).map((d) => (
                <li key={d.date} className="flex flex-col items-center gap-1.5 text-xs font-medium text-muted">
                  <span className={`grid h-8 w-8 place-items-center rounded-full ${d.practised ? "bg-brand text-white" : "bg-canvas"} ${d.date === today && !d.practised ? "ring-2 ring-brand" : ""}`}>{d.practised && <IconCheck className="h-4 w-4" />}</span>
                  <span aria-hidden>{formatDate(d.date, { weekday: "narrow" })}</span>
                  <span className="sr-only">{formatDate(d.date, { weekday: "long" })}: {d.practised ? "practised" : "no practice"}</span>
                </li>
              ))}
            </ol>
          </div>
          <div className="card flex flex-col">
            <h2 className="h2">{toFix ? `${toFix} mistake${toFix === 1 ? "" : "s"} to fix` : "No mistakes waiting"}</h2>
            <p className="mt-1 flex-1 text-[15px] text-muted">{toFix ? "Redo each one until you get it right." : "Problems you miss are kept here to redo."}</p>
            {toFix > 0 && <Link href={`${base}/errors`} className="btn-ghost mt-4">Fix mistakes</Link>}
          </div>
        </section>
      )}

      {learning.length > 0 && (
        <section>
          <div className="flex items-baseline justify-between"><h2 className="h2">Ideas you&apos;re building</h2><Link href={`${base}/map`} className="link">All ideas</Link></div>
          <ul className="mt-3 divide-y divide-line rounded-xl border border-line bg-white px-5">
            {learning.map((s) => (
              <li key={s.conceptId} className="py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1"><span className="font-semibold">{conceptOf(s.conceptId)?.name}</span><Level state={s.state} /></div>
                <p className="mt-1 text-sm text-muted">{s.next}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {session.open && <SessionFeed store={store} today={today} onClose={session.close} />}
    </div>
  );
}
