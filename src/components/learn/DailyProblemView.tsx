"use client";
// The Daily Problem, Khan Academy style: the problem stays on screen and is solved one small
// step at a time. Each step has its own answer box, a hint, and "Show me this step". Steps
// unlock in order. On "part" days the earlier steps are worked for you and you solve the key
// step; the rest of the solution is then shown.
import { useMemo, useState } from "react";
import {
  DOMAIN_NAME, checkStep, getProblem, letter, ownedSteps, problemDayOf, recordStep,
  type Problem, type ProblemDay, type Step, type StepAnswer, type StepEvent,
} from "@/lib/learn/problems";
import { numericChoices } from "@/lib/learn/problems/choices";
import { FigureView } from "./FigureView";
import { IconCheck } from "@/components/ui/icons";
import { Rich } from "./Rich";
import type { LearnStore } from "./useLearnStore";

/** A number as markup: fractions as a stacked fraction. */
const valueTex = (v: string) => (v.includes("/") ? `$\\frac{${v.split("/")[0]}}{${v.split("/")[1]}}$` : `$${v}$`);

type View = "given" | "active" | "solved" | "shown" | "after" | "hidden";

/** How each step should appear right now. */
function stepViews(p: Problem, day: ProblemDay): View[] {
  const owned = new Set(ownedSteps(p, day.mode));
  const firstOpen = p.steps.findIndex((_, k) => owned.has(k) && day.steps[k].status === "open");
  return p.steps.map((_, k) => {
    if (owned.has(k)) {
      const st = day.steps[k].status;
      if (st === "solved") return "solved";
      if (st === "shown") return "shown";
      return k === firstOpen ? "active" : "hidden";
    }
    // Part day: steps before the key step are worked for you; the rest appear once it is done.
    return k < p.part ? "given" : day.done ? "after" : "hidden";
  });
}

/** Expects today's problem to exist already (see ensureDailyProblem). */
export function DailyProblemView({ store, today }: { store: LearnStore; today: string }) {
  const { state, update } = store;
  const day = problemDayOf(state, today);
  const p = day ? getProblem(day.problemId) : null;
  if (!day || !p) return null;

  const views = stepViews(p, day);
  const owned = ownedSteps(p, day.mode);

  return (
    <section className="learn-card rise" aria-labelledby="daily-problem-title">
      <p className="text-sm text-muted">{DOMAIN_NAME[p.domain]}, difficulty {p.difficulty} of 5</p>
      <h2 id="daily-problem-title" className="mt-1 text-2xl font-bold tracking-tight">{p.title}</h2>
      <p className="prose-card mt-4"><Rich text={p.statement} /></p>
      {p.figure && <FigureView figure={p.figure} />}
      <p className="mt-4 text-sm text-muted">
        {day.mode === "full"
          ? `Try it on paper first if you like, then work through its ${p.steps.length} steps.`
          : p.part === 0
            ? "Step 1 is the key step, and it's yours. The rest of the solution follows."
            : `${p.part === 1 ? "Step 1 is" : `Steps 1 to ${p.part} are`} worked for you. Step ${p.part + 1} is the key step, and it's yours.`}
      </p>

      <ol className="mt-6 space-y-6">
        {p.steps.map((s, k) => views[k] === "hidden" ? null : (
          <li key={k} className="rise grid grid-cols-[2rem_1fr] gap-x-3">
            <StepMark index={k} view={views[k]} />
            {views[k] === "active"
              ? <ActiveStep key={`${day.date}-${k}`} step={s} index={k} total={p.steps.length} hinted={day.steps[k].hint} tries={day.steps[k].tries} onEvent={(ev) => update((st) => recordStep(st, today, k, ev))} />
              : <DoneStep step={s} view={views[k]} />}
          </li>
        ))}
      </ol>

      {day.done && <Finished p={p} day={day} solved={owned.filter((k) => day.steps[k].status === "solved").length} total={owned.length} />}
    </section>
  );
}

function StepMark({ index, view }: { index: number; view: View }) {
  const cls = view === "solved" ? "bg-good text-white" : view === "active" ? "bg-brand text-white" : "bg-canvas text-muted";
  return <span className={`grid h-8 w-8 place-items-center rounded-full text-sm font-bold ${cls}`} aria-hidden>{view === "solved" ? <IconCheck className="h-4 w-4" /> : index + 1}</span>;
}

const emptyAnswer = (s: Step): StepAnswer =>
  s.input.kind === "numeric" ? { kind: "numeric", text: "" } : s.input.kind === "choice" ? { kind: "choice", id: "" } : { kind: "amc", index: -1 };
const hasAnswer = (a: StepAnswer) => (a.kind === "numeric" ? a.text.trim() !== "" : a.kind === "choice" ? a.id !== "" : a.index >= 0);

function ActiveStep({ step, index, total, hinted, tries, onEvent }: {
  step: Step; index: number; total: number; hinted: boolean; tries: number; onEvent: (ev: StepEvent) => void;
}) {
  const [answer, setAnswer] = useState<StepAnswer>(() => emptyAnswer(step));
  const [msg, setMsg] = useState<{ tone: "wrong" | "invalid"; text: string } | null>(null);
  const [wrongPicks, setWrongPicks] = useState<(string | number)[]>([]);
  const final = index === total - 1;

  const submit = () => {
    if (!hasAnswer(answer)) return;
    const r = checkStep(step, answer);
    if (r.status === "invalid") return setMsg({ tone: "invalid", text: r.message });
    onEvent({ type: "attempt", correct: r.status === "correct" });
    if (r.status === "incorrect") {
      setMsg({ tone: "wrong", text: r.message || "Not quite. Try again, or take the hint." });
      if (answer.kind === "choice") setWrongPicks((w) => [...w, answer.id]);
      if (answer.kind === "numeric") setWrongPicks((w) => [...w, answer.text]);
      if (answer.kind === "amc") setWrongPicks((w) => [...w, answer.index]);
    }
  };
  const i = step.input;
  const picks = useMemo(() => numericChoices(step), [step]);

  return (
    <div className="min-w-0">
      <p className="text-sm font-semibold text-brand">{final ? "Final answer" : `Step ${index + 1} of ${total}`}</p>
      <p className="prose-card mt-1"><Rich text={step.prompt} /></p>

      <div className="mt-3">
        {i.kind === "numeric" && picks && (
          <div role="radiogroup" aria-label={`Answer for step ${index + 1}`} className="grid grid-cols-2 gap-2">
            {picks.map((v) => {
              const on = answer.kind === "numeric" && answer.text === v;
              const ruledOut = wrongPicks.includes(v);
              return (
                <button key={v} type="button" role="radio" aria-checked={on} disabled={ruledOut}
                  className={`option ${ruledOut ? "line-through opacity-40" : ""}`}
                  onClick={() => { setAnswer({ kind: "numeric", text: v }); setMsg(null); }}>
                  <span className="prose-card"><Rich text={valueTex(v)} /></span>
                  {i.unit && <span className="text-sm text-muted">{i.unit}</span>}
                </button>
              );
            })}
          </div>
        )}
        {i.kind === "choice" && (
          <div role="radiogroup" className="space-y-2">
            {i.options.map((o) => {
              const on = answer.kind === "choice" && answer.id === o.id;
              const ruledOut = wrongPicks.includes(o.id);
              return (
                <button key={o.id} type="button" role="radio" aria-checked={on} disabled={ruledOut}
                  className={`option ${ruledOut ? "line-through opacity-40" : ""}`}
                  onClick={() => { setAnswer({ kind: "choice", id: o.id }); setMsg(null); }}>
                  <span className={`h-4 w-4 shrink-0 rounded-full border-2 ${on ? "border-brand bg-brand" : "border-line"}`} aria-hidden />
                  <Rich text={o.text} />
                </button>
              );
            })}
          </div>
        )}
        {i.kind === "amc" && (
          <div role="radiogroup" className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {i.values.map((v, k) => {
              const on = answer.kind === "amc" && answer.index === k;
              const ruledOut = wrongPicks.includes(k);
              return (
                <button key={k} type="button" role="radio" aria-checked={on} disabled={ruledOut}
                  className={`option ${ruledOut ? "line-through opacity-40" : ""}`}
                  onClick={() => { setAnswer({ kind: "amc", index: k }); setMsg(null); }}>
                  <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${on ? "bg-brand text-white" : "bg-canvas text-muted"}`}>{letter(k)}</span>
                  <span className="prose-card"><Rich text={valueTex(v)} /></span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {msg && (
        <p className={`callout mt-3 text-[15px] ${msg.tone === "wrong" ? "bg-almost/8" : "bg-canvas"}`} role="alert">
          {msg.tone === "wrong" && <span className="font-semibold text-almost">Not quite. </span>}
          <Rich text={msg.text.replace(/^Not quite\.\s*/, "")} />
        </p>
      )}
      {hinted && (
        <p className="callout mt-3 bg-canvas text-[15px]" role="status"><span className="font-semibold">Hint: </span><Rich text={step.hint} /></p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" className="btn min-w-28" disabled={!hasAnswer(answer)} onClick={submit}>
          {tries > 0 ? "Check again" : "Check"}
        </button>
        {!hinted && <button type="button" className="btn-ghost" onClick={() => onEvent({ type: "hint" })}>Hint</button>}
        <button type="button" className="btn-text ml-auto" onClick={() => onEvent({ type: "show" })}>Show me this step</button>
      </div>
    </div>
  );
}

function answerMarkup(step: Step): string {
  const i = step.input;
  if (i.kind === "numeric") return valueTex(i.answer);
  if (i.kind === "choice") return i.options.find((o) => o.id === i.answer)?.text ?? "";
  return `(${letter(i.answer)}) ${valueTex(i.values[i.answer])}`;
}

function DoneStep({ step, view }: { step: Step; view: View }) {
  const note = view === "shown" ? "Shown" : view === "solved" ? null : "Worked for you";
  return (
    <div className="min-w-0 pt-0.5 text-[15px]">
      <p className="text-muted"><Rich text={step.prompt} />{note && <span className="chip ml-2">{note}</span>}</p>
      <p className="mt-1 font-semibold"><Rich text={answerMarkup(step)} /></p>
      <p className="mt-1"><Rich text={step.solution} /></p>
    </div>
  );
}

function Finished({ p, day, solved, total }: { p: Problem; day: ProblemDay; solved: number; total: number }) {
  const line =
    day.outcome === "clean" ? (total > 1 ? `All ${total} steps right first time, with no hints.` : "Right first time, with no hints.")
    : day.outcome === "solved" ? "You got there. Retries and hints are how this sticks."
    : total > 1 ? `You solved ${solved} of ${total} steps yourself. A similar idea will come back on another day.`
    : "You saw how the key step goes. A similar idea will come back on another day.";
  return (
    <div className="rise mt-6 border-t border-line pt-5" role="status">
      <p className="font-semibold">{day.outcome === "clean" ? "Clean solve" : day.outcome === "solved" ? "Solved" : "Problem finished"}</p>
      <p className="text-[15px] text-muted">{line}</p>
      <p className="mt-4 text-lg font-semibold leading-relaxed"><span className="marker"><Rich text={p.takeaway} /></span></p>
    </div>
  );
}
