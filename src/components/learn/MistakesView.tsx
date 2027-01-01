"use client";
// Problems missed and not yet put right. A mistake is fixed by solving it again: with new numbers
// when the problem has a family of variants, otherwise the same problem after a gap.
import { useMemo, useState } from "react";
import { formatDate } from "@/lib/dates";
import { getCard } from "@/lib/learn/cards";
import { conceptOf } from "@/lib/learn/curriculum";
import { mistakes } from "@/lib/learn/misses";
import { setMissTakeaway } from "@/lib/learn/record";
import { retryCardId } from "@/lib/learn/select";
import type { Miss } from "@/lib/learn/state";
import { ERROR_TYPES } from "@/lib/tags";
import { CardView } from "./CardView";
import { Drawer } from "./Drawer";
import { Rich } from "./Rich";
import { recordCard, tagMiss } from "./practice";
import type { LearnStore } from "./useLearnStore";

/** A miss from the earlier timed trainer: kept to read. */
export interface OldMiss { id: string; date: string; title: string; yourAnswer: string | null; correctAnswer: string; keyIdea: string; takeaway: string | null; link: string | null }

const cause = (m: Miss) => ERROR_TYPES.find((e) => e.value === m.errorType)?.label;

function Note({ miss, store, today }: { miss: Miss; store: LearnStore; today: string }) {
  const [text, setText] = useState(miss.takeaway ?? "");
  const [editing, setEditing] = useState(false);
  if (!editing) {
    return (
      <p className="text-[15px]">
        {miss.takeaway && <><span className="font-semibold">Next time: </span>{miss.takeaway} </>}
        <button type="button" className="btn-text text-sm" onClick={() => setEditing(true)}>{miss.takeaway ? "Edit note" : "Add a note to self"}</button>
      </p>
    );
  }
  return (
    <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); store.update((s) => setMissTakeaway(s, miss.id, text, today)); setEditing(false); }}>
      <label className="label" htmlFor={`note-${miss.id}`}>Next time I will…</label>
      <input id={`note-${miss.id}`} className="input" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} autoFocus />
      <div className="flex gap-2"><button className="btn" disabled={!text.trim()}>Save note</button><button type="button" className="btn-text px-3" onClick={() => setEditing(false)}>Cancel</button></div>
    </form>
  );
}

export function MistakesView({ store, today, older, readOnly = false }: { store: LearnStore; today: string; older: OldMiss[]; readOnly?: boolean }) {
  const { open, fixed, retired } = useMemo(() => mistakes(store.state), [store.state]);
  // The ones from earlier days first: solving a problem just after seeing its answer proves little.
  const queue = useMemo(() => [...open.filter((m) => m.date < today), ...open.filter((m) => m.date >= today)], [open, today]);
  const [active, setActive] = useState<{ missId: string; cardId: string; n: number } | null>(null);
  const [tried, setTried] = useState<Set<string>>(() => new Set());

  const start = (m: Miss) => {
    const cardId = retryCardId(store.update((s) => s), m.cardId);
    if (cardId) { setTried((t) => new Set(t).add(m.cardId)); setActive({ missId: m.id, cardId, n: (active?.n ?? 0) + 1 }); }
  };
  // One pass through the queue: a problem missed again waits for the next pass.
  const upNext = queue.find((m) => !tried.has(m.cardId) && m.id !== active?.missId);
  const older2 = [...older, ...retired.map((m) => ({ id: m.id, date: m.date, title: m.problem, yourAnswer: m.userAnswer || null, correctAnswer: m.correctAnswer, keyIdea: m.note, takeaway: m.takeaway, link: null }))].sort((a, b) => b.date.localeCompare(a.date));

  return (
    <div>
      <h1 className="h1">Mistakes</h1>
      <p className="mt-2 max-w-xl text-[17px] leading-relaxed text-muted">
        {queue.length ? "Solve each one again to clear it. Where possible the numbers change, so you can't do it from memory." : "Nothing to fix. When you miss a problem it waits here until you can solve it."}
      </p>
      {!readOnly && queue.length > 0 && <button type="button" className="btn mt-5 w-full sm:w-auto" onClick={() => { setTried(new Set()); start(queue[0]); }}>Fix {queue.length === 1 ? "it" : `all ${queue.length}`} now</button>}

      {queue.length > 0 && (
        <ul className="mt-8 space-y-4">
          {queue.map((m) => {
            const card = getCard(m.cardId)!;
            return (
              <li key={m.id} className="card">
                <p className="text-sm text-muted">{[conceptOf(m.conceptId)?.name, m.date === today ? "missed today" : formatDate(m.date), cause(m)].filter(Boolean).join(", ")}</p>
                <p className="prose-card mt-1"><Rich text={card.prompt} /></p>
                <p className="mt-2 text-[15px] text-muted">{m.outcome === "skipped" ? "You asked to see the answer." : <>You answered: {m.userAnswer || "nothing"}</>}</p>
                {!readOnly && (
                  <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
                    <button type="button" className="btn-ghost" onClick={() => start(m)}>Solve it again</button>
                    {m.date === today && <span className="text-sm text-muted">Better tomorrow, once it&apos;s less fresh.</span>}
                  </div>
                )}
                {!readOnly && <div className="mt-2"><Note miss={m} store={store} today={today} /></div>}
              </li>
            );
          })}
        </ul>
      )}

      {fixed.length > 0 && (
        <details className="mt-10">
          <summary className="cursor-pointer py-2 text-lg font-bold">Fixed ({fixed.length})</summary>
          <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-white px-5">
            {fixed.map((m) => (
              <li key={m.id} className="py-3 text-[15px]">
                <p><Rich text={getCard(m.cardId)!.prompt} /></p>
                <p className="text-sm text-muted">{conceptOf(m.conceptId)?.name}{m.takeaway && `. Next time: ${m.takeaway}`}</p>
              </li>
            ))}
          </ul>
        </details>
      )}

      {older2.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer py-2 text-lg font-bold">From earlier practice ({older2.length})</summary>
          <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-white px-5">
            {older2.map((m) => (
              <li key={m.id} className="py-3 text-[15px]">
                <p className="font-semibold">{m.title}</p>
                <p className="text-sm text-muted">{formatDate(m.date, { year: "numeric", month: "short", day: "numeric" })}. You: {m.yourAnswer ?? "blank"}. Answer: {m.correctAnswer}.</p>
                {m.keyIdea && <p className="mt-1">{m.keyIdea}</p>}
                {m.takeaway && <p className="mt-1"><span className="font-semibold">Next time: </span>{m.takeaway}</p>}
                {m.link && <a href={m.link} target="_blank" rel="noopener noreferrer" className="link">Read the solution</a>}
              </li>
            ))}
          </ul>
        </details>
      )}

      {active && (
        <Drawer title="Fix a mistake" onClose={() => setActive(null)}>
          <CardView key={active.n} card={getCard(active.cardId)!} slot="explore"
            onRecord={(r) => recordCard(store, r, today)} onMissDetails={(id, t) => tagMiss(store, id, t)}
            onNext={() => (upNext ? start(upNext) : setActive(null))} nextLabel={upNext ? "Next mistake" : "Done"} />
        </Drawer>
      )}
    </div>
  );
}
