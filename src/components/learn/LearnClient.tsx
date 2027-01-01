"use client";
// Signed-in mode: the record comes from the server and every change is saved back through
// a server action, one save at a time and in order.
import { useCallback, useRef, useState } from "react";
import { saveLearnState } from "@/app/actions/learn";
import { toEnvelope } from "@/lib/learn/persistence";
import type { LearnState } from "@/lib/learn/state";
import { IdeasView } from "./IdeasView";
import { MistakesView, type OldMiss } from "./MistakesView";
import { TodayScreen } from "./TodayScreen";
import { useLearnStore } from "./useLearnStore";

export function LearnClient({ initial, notice, today, mode, readOnly, examDate = null, older = [] }: {
  initial: LearnState; notice: string | null; today: string; mode: "today" | "ideas" | "mistakes"; readOnly: boolean; examDate?: string | null; older?: OldMiss[];
}) {
  const [error, setError] = useState<string | null>(null);
  const [shown, setShown] = useState(notice);
  const chain = useRef<Promise<void>>(Promise.resolve());
  const persist = useCallback((s: LearnState) => {
    if (readOnly) return;
    chain.current = chain.current.then(async () => {
      try {
        const r = await saveLearnState(toEnvelope(s));
        setError(r.ok ? null : (r.error ?? "Could not save"));
      } catch {
        setError("Could not reach the server");
      }
    });
  }, [readOnly]);
  const store = useLearnStore(initial, persist);

  return (
    <>
      {/* Above the session too, which covers the page: a failed save must never be hidden. */}
      {error && <p className="card fixed inset-x-3 bottom-3 z-40 mx-auto max-w-xl !border-bad/40 !p-4 text-sm text-bad" role="alert">Progress isn&apos;t being saved: {error}. Keep this tab open and try again in a moment.</p>}
      {shown && (
        <p className="card mb-6 flex items-center justify-between gap-3 !py-2 text-sm" role="status">
          <span>{shown}</span>
          <button type="button" className="btn-text" onClick={() => setShown(null)}>OK</button>
        </p>
      )}
      {readOnly && <p className="callout mb-6 bg-canvas text-sm text-muted">Learning runs on the student&apos;s login. This is a read-only view of their progress.</p>}
      {mode === "mistakes" ? <MistakesView store={store} today={today} older={older} readOnly={readOnly} />
        : mode === "today" && !readOnly ? <TodayScreen store={store} today={today} base="" examDate={examDate} />
        : <IdeasView store={store} today={today} readOnly={readOnly} />}
    </>
  );
}
