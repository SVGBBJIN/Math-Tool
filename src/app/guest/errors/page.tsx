"use client";
import { useGuest } from "@/lib/guest/GuestProvider";
import { useGuestLearn } from "@/components/learn/GuestLearnProvider";
import { MistakesView, type OldMiss } from "@/components/learn/MistakesView";
import { LearnNotice } from "../LearnNotice";

export default function GuestMistakes() {
  const { state, today } = useGuest();
  const learn = useGuestLearn();
  if (!learn || !state || !today) return <p className="text-muted">Loading…</p>;

  const reviewBy = new Map(state.errorReviews.map((r) => [r.attempt_id, r]));
  const older: OldMiss[] = state.attempts.filter((a) => !a.correct && a.finalized).map((a) => {
    const p = state.problems.find((x) => x.id === a.problem_id);
    return {
      id: a.id, date: a.local_date, yourAnswer: a.answer, correctAnswer: p?.answer ?? "?", keyIdea: a.key_idea ?? "",
      title: p?.source === "aops_wiki" ? `${p.year} ${p.contest} #${p.number}` : (p?.statement ?? "Deleted problem"),
      takeaway: reviewBy.get(a.id)?.takeaway ?? null, link: p?.solution_url ?? p?.url ?? null,
    };
  });
  return (
    <>
      <LearnNotice />
      <MistakesView store={learn.store} today={today} older={older} />
    </>
  );
}
