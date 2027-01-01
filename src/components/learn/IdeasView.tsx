"use client";
// Every idea in the course, how far each one has got, and what would move it. Any idea with
// cards can be practised from here, including ones that are not yet in the daily session.
import { useMemo, useState } from "react";
import { formatDate } from "@/lib/dates";
import { getCard, hasCards } from "@/lib/learn/cards";
import { COURSE, conceptOf, type Concept } from "@/lib/learn/curriculum";
import { STANDARD, STATE_MEANING, rank, snapshots, type ConceptSnapshot } from "@/lib/learn/mastery";
import { scheduleOf } from "@/lib/learn/review";
import { nextInConcept, type Pick } from "@/lib/learn/select";
import { CardView } from "./CardView";
import { Drawer } from "./Drawer";
import { Level } from "./bits";
import { recordCard, tagMiss } from "./practice";
import type { LearnStore } from "./useLearnStore";

const names = (ids: string[]) => ids.map((id) => conceptOf(id)?.name).join(", ");

function Evidence({ label, have, want }: { label: string; have: number; want: number }) {
  return (
    <li className="flex items-center justify-between gap-3 py-2.5">
      <span>{label}</span>
      <span className={`text-sm font-semibold tabular-nums ${have >= want ? "text-good" : "text-muted"}`}>{Math.min(have, want)} of {want}</span>
    </li>
  );
}

function ConceptDetail({ concept, snap, store, today, readOnly }: { concept: Concept; snap: ConceptSnapshot; store: LearnStore; today: string; readOnly: boolean }) {
  const [card, setCard] = useState<Pick | null>(null);
  const [empty, setEmpty] = useState(false);
  const schedule = scheduleOf(store.state.events.filter((e) => e.conceptId === concept.id));
  const nextCard = () => {
    const pick = nextInConcept(store.update((s) => s), concept.id, today);
    setCard(pick);
    setEmpty(!pick);
  };

  if (card) {
    return (
      <CardView key={card.cardId} card={getCard(card.cardId)!} slot="explore"
        onRecord={(r) => recordCard(store, r, today)} onMissDetails={(id, t) => tagMiss(store, id, t)}
        onNext={nextCard} nextLabel="Next card"
        footer={<button type="button" className="btn-ghost w-full" onClick={() => setCard(null)}>Stop here</button>} />
    );
  }
  return (
    <div className="space-y-6">
      <div>
        {snap.seen && <div className="mb-3"><Level state={snap.state} /></div>}
        <p className="text-[17px] leading-relaxed">{concept.description}</p>
      </div>
      {!readOnly && (empty
        ? <p className="callout bg-canvas text-[15px]">Nothing new left on this idea today. Come back tomorrow.</p>
        : (
          <div>
            <button type="button" className="btn w-full" onClick={nextCard}>{snap.seen ? "Practise this idea" : "Start this idea"}</button>
            {snap.state === "locked" && <p className="mt-2 text-sm text-muted">This builds on {names(snap.blockedBy)}. You can still start it, but it may feel harder.</p>}
          </div>
        ))}
      {snap.seen && (
        <section className="card">
          <h3 className="h2">What you&apos;ve shown</h3>
          <p className="text-sm text-muted">First try, no hint, on a problem you hadn&apos;t just seen.</p>
          <ul className="mt-2 divide-y divide-line text-[15px]">
            <Evidence label="Used it on its own" have={snap.evidence.application.clean} want={STANDARD.applications} />
            <Evidence label="Spotted where it applies" have={snap.evidence.recognition.clean} want={STANDARD.recognitions} />
            <Evidence label="Adapted it to a changed problem" have={snap.evidence.transfer.clean} want={STANDARD.transfers} />
            <Evidence label="Still there after days away" have={snap.retention} want={STANDARD.retentions} />
          </ul>
          <p className="mt-3 text-[15px]"><span className="font-semibold">Next: </span>{snap.next}</p>
          {schedule && <p className="mt-1 text-sm text-muted">{schedule.due <= today ? "Due for review now." : `Next review on ${formatDate(schedule.due)}.`}</p>}
        </section>
      )}
      <section>
        <h3 className="h2">You&apos;ll be able to</h3>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[15px] marker:text-brand">
          {concept.objectives.map((o) => <li key={o.id}>{o.text}{snap.weakObjectives.includes(o.id) && <span className="ml-2 text-sm font-semibold text-almost">needs another look</span>}</li>)}
        </ul>
      </section>
    </div>
  );
}

export function IdeasView({ store, today, readOnly = false }: { store: LearnStore; today: string; readOnly?: boolean }) {
  const snaps = useMemo(() => snapshots(store.state.events), [store.state.events]);
  const [open, setOpen] = useState<string | null>(null);
  const concept = open ? conceptOf(open) : undefined;
  const written = [...snaps.values()].filter((s) => s.hasCards);
  const solid = written.filter((s) => rank(s.state) >= rank("proficient")).length;
  const met = written.filter((s) => s.seen).length;

  return (
    <div>
      <h1 className="h1">Ideas</h1>
      <p className="mt-2 max-w-xl text-[17px] leading-relaxed text-muted">
        {met ? `You've met ${met} of ${written.length} ideas, and ${solid} ${solid === 1 ? "is" : "are"} solid.` : `${written.length} ideas to learn.`} An idea moves up when you use it on your own, first try, and again days later.
      </p>

      {COURSE.domains.map((d) => {
        const all = d.units.flatMap((u) => u.concepts);
        const ready = all.filter((c) => hasCards(c.id));
        const later = all.filter((c) => !hasCards(c.id));
        return (
          <section key={d.id} className="mt-10">
            <h2 className="text-xl font-bold">{d.name}</h2>
            {ready.length > 0 && (
              <ul className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
                {ready.map((c) => {
                  const s = snaps.get(c.id)!;
                  return (
                    <li key={c.id}>
                      <button type="button" onClick={() => setOpen(c.id)} className="flex min-h-16 w-full items-center gap-4 px-5 py-3 text-left transition-colors hover:bg-canvas focus-visible:-outline-offset-2">
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold">{c.name}</span>
                          <span className={`block text-sm ${s.needsReinforcement ? "font-semibold text-almost" : "text-muted"}`}>
                            {s.needsReinforcement ? "Needs another look" : s.state === "available" ? "Ready to start" : s.state === "locked" ? `Opens after ${names(s.blockedBy)}` : STATE_MEANING[s.state]}
                          </span>
                        </span>
                        {s.seen && <Level state={s.state} label={false} />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {later.length > 0 && <p className="mt-3 text-sm leading-relaxed text-muted"><span className="font-semibold">Lessons not written yet: </span>{later.map((c) => c.name).join(", ")}.</p>}
          </section>
        );
      })}

      {concept && (
        <Drawer title={concept.name} onClose={() => setOpen(null)}>
          <ConceptDetail key={concept.id} concept={concept} snap={snaps.get(concept.id)!} store={store} today={today} readOnly={readOnly} />
        </Drawer>
      )}
    </div>
  );
}
