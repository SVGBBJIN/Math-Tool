"use client";
// The step-by-step calculator, opened from a button in the header or in a session. It is a panel
// that doesn't block the page, so the problem you're working on stays visible beside it (on a
// phone it covers most of the screen and closes with ✕ or Esc). The math is in src/lib/calc.
import { createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from "react";
import { DOMAINS, TOOLS, runTool, type CalcResult, type Domain, type Tool } from "@/lib/calc";
import { parseRich } from "@/lib/learn/cards/markup";
import { Rich } from "@/components/learn/Rich";
import { IconCalc, IconClose } from "@/components/ui/icons";

/** Rich text that falls back to plain text instead of crashing on unexpected markup. */
function SafeRich({ text }: { text: string }) {
  try {
    parseRich(text);
  } catch {
    return <span>{text.replace(/\$/g, "")}</span>;
  }
  return <Rich text={text} />;
}

const PANEL_ID = "calculator-panel";
const CalcCtx = createContext<{ open: boolean; toggle: () => void }>({ open: false, toggle: () => {} });

/** Holds one calculator for the whole app, so what was typed survives moving between pages. */
export function CalculatorProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLElement | null>(null);
  const close = useCallback(() => { setOpen(false); opener.current?.focus(); }, []);
  const toggle = useCallback(() => {
    if (open) return close();
    opener.current = document.activeElement as HTMLElement | null;
    setOpen(true);
  }, [open, close]);
  const value = useMemo(() => ({ open, toggle }), [open, toggle]);
  return <CalcCtx.Provider value={value}>{children}<CalculatorPanel open={open} close={close} /></CalcCtx.Provider>;
}

export function CalculatorButton() {
  const { open, toggle } = useContext(CalcCtx);
  return (
    <button type="button" className={`icon-btn ${open ? "!text-brand" : ""}`} onClick={toggle} aria-expanded={open} aria-controls={PANEL_ID} aria-label="Calculator" title="Calculator">
      <IconCalc />
    </button>
  );
}

function CalculatorPanel({ open, close }: { open: boolean; close: () => void }) {
  const [toolId, setToolId] = useState(TOOLS[0].id);
  const [values, setValues] = useState<Record<string, Record<string, string>>>({});
  const [outcome, setOutcome] = useState<{ toolId: string; result?: CalcResult; error?: string } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const panelId = PANEL_ID;

  const tool = TOOLS.find((t) => t.id === toolId)!;
  const domain = tool.domain;
  const vals = values[toolId] ?? {};
  const shown = outcome?.toolId === toolId ? outcome : null;

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLElement>("input, textarea, select")?.focus();
  }, [open]);

  useEffect(() => {
    // Scroll only the panel's own body (scrollIntoView would also scroll the fixed panel itself).
    const box = scrollRef.current;
    const res = resultRef.current;
    if (shown && box && res) box.scrollTo({ top: res.offsetTop - 12, behavior: "smooth" });
  }, [shown]);

  const setField = (key: string, v: string) => setValues((all) => ({ ...all, [toolId]: { ...all[toolId], [key]: v } }));
  const pickTool = (t: Tool) => setToolId(t.id);
  const pickDomain = (d: Domain) => pickTool(TOOLS.find((t) => t.domain === d)!);

  const calculate = (input: Record<string, string>) => {
    const filled = Object.fromEntries(tool.fields.map((f) => [f.key, input[f.key] ?? (f.kind === "select" ? f.options![0][0] : "")]));
    const r = runTool(tool, filled);
    setOutcome({ toolId, ...("error" in r ? { error: r.error } : { result: r.result }) });
  };

  return (
    <>
      <div
        ref={panelRef}
        id={panelId}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        hidden={!open}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            close();
          }
        }}
        className="fixed inset-x-2 bottom-2 top-2 z-50 flex flex-col overflow-hidden rounded-xl border border-line bg-white shadow-[0_16px_48px_-16px_rgb(27_33_48/0.35)] data-[open=false]:hidden md:inset-x-auto md:bottom-4 md:right-4 md:top-20 md:w-[420px]"
        data-open={open}
      >
        <header className="flex items-center justify-between gap-2 border-b border-line py-1.5 pl-4 pr-1.5">
          <h2 id={titleId} className="font-bold">Step-by-step calculator</h2>
          <button type="button" onClick={close} className="icon-btn" aria-label="Close calculator"><IconClose /></button>
        </header>

        <div ref={scrollRef} className="relative flex-1 overflow-y-auto overscroll-contain px-4 pb-5 pt-3">
          {/* Area, then tool */}
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Area">
            {DOMAINS.map((d) => (
              <button
                key={d}
                type="button"
                role="tab"
                aria-selected={d === domain}
                onClick={() => pickDomain(d)}
                className={`min-h-9 rounded-md px-3 text-sm font-semibold transition-colors ${d === domain ? "bg-ink text-white" : "bg-canvas text-muted hover:text-ink"}`}
              >
                {d}
              </button>
            ))}
          </div>
          <label className="label mt-3" htmlFor={`${panelId}-tool`}>Tool</label>
          <select id={`${panelId}-tool`} className="input" value={toolId} onChange={(e) => setToolId(e.target.value)}>
            {TOOLS.filter((t) => t.domain === domain).map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </select>
          <p className="mt-1.5 text-sm text-muted">{tool.blurb}</p>

          <form
            className="mt-3 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              calculate(vals);
            }}
          >
            {tool.fields.map((f) => {
              const id = `${panelId}-${tool.id}-${f.key}`;
              const v = vals[f.key] ?? "";
              return (
                <div key={f.key}>
                  <label className="label" htmlFor={id}>
                    {f.label}
                    {f.optional && <span className="font-normal"> (optional)</span>}
                  </label>
                  {f.kind === "select" ? (
                    <select id={id} className="input" value={v || f.options![0][0]} onChange={(e) => setField(f.key, e.target.value)}>
                      {f.options!.map(([val, lab]) => (
                        <option key={val} value={val}>{lab}</option>
                      ))}
                    </select>
                  ) : f.kind === "lines" ? (
                    <textarea
                      id={id}
                      className="input min-h-28 font-[family-name:var(--font-math)]"
                      value={v}
                      placeholder={f.placeholder}
                      spellCheck={false}
                      onChange={(e) => setField(f.key, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                          e.preventDefault();
                          calculate(vals);
                        }
                      }}
                    />
                  ) : (
                    <input
                      id={id}
                      className="input font-[family-name:var(--font-math)]"
                      value={v}
                      placeholder={f.placeholder}
                      autoComplete="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      onChange={(e) => setField(f.key, e.target.value)}
                    />
                  )}
                  {f.hint && <p className="mt-1 text-xs text-muted">{f.hint}</p>}
                </div>
              );
            })}
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="submit" className="btn flex-1">Show steps</button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  setValues((all) => ({ ...all, [toolId]: tool.example }));
                  calculate(tool.example);
                }}
              >
                Example
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  setValues((all) => ({ ...all, [toolId]: {} }));
                  setOutcome(null);
                }}
              >
                Clear
              </button>
            </div>
          </form>

          <div ref={resultRef} aria-live="polite">
            {shown?.error && (
              <p className="callout mt-4 bg-bad/5 text-sm text-bad" role="alert">
                {shown.error}
              </p>
            )}
            {shown?.result && (
              <div className="mt-5">
                <ol className="space-y-3">
                  {shown.result.steps.map((s, k) => (
                    <li key={k} className="rounded-lg border border-line p-3">
                      <p className="mb-1 flex items-center gap-2 text-sm font-bold">
                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-canvas text-xs" aria-hidden>
                          {k + 1}
                        </span>
                        <span>
                          <span className="sr-only">Step {k + 1}: </span>
                          {s.title}
                        </span>
                      </p>
                      <div className="space-y-1.5 overflow-x-auto pl-8 text-[15px] leading-relaxed">
                        {s.lines.map((l, j) => (
                          <p key={j}><SafeRich text={l} /></p>
                        ))}
                      </div>
                    </li>
                  ))}
                </ol>
                <div className="callout mt-3 bg-brand/5">
                  <p className="text-sm font-semibold text-muted">Answer</p>
                  <p className="mt-1 overflow-x-auto text-lg font-semibold"><SafeRich text={shown.result.answer} /></p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
