import { householdStudent, requireContext } from "@/lib/session";
import { loadLearnState } from "@/lib/data";
import { LearnClient } from "@/components/learn/LearnClient";
import type { OldMiss } from "@/components/learn/MistakesView";

type Raw = {
  id: string; local_date: string; answer: string | null; key_idea: string | null;
  problems: { source: string; contest: string | null; year: number | null; number: number | null; url: string | null; solution_url: string | null; statement: string | null; answer: string } | null;
};

export default async function MistakesPage() {
  const ctx = await requireContext();
  const student = await householdStudent(ctx);
  if (!student) return <div className="card text-muted">No student yet.</div>;

  // Misses from the earlier timed trainer live in their own tables and are shown read-only.
  const [{ state, notice }, { data: misses }, { data: reviews }] = await Promise.all([
    loadLearnState(ctx.supabase, student.id),
    ctx.supabase
      .from("attempts")
      .select("id, local_date, answer, key_idea, problems(source, contest, year, number, url, solution_url, statement, answer)")
      .eq("student_id", student.id)
      .eq("correct", false)
      .eq("finalized", true),
    ctx.supabase.from("error_reviews").select("attempt_id, takeaway").eq("student_id", student.id),
  ]);
  const takeaways = new Map((reviews ?? []).map((r) => [r.attempt_id, r.takeaway as string]));
  const older: OldMiss[] = ((misses ?? []) as unknown as Raw[]).map(({ problems: p, ...m }) => ({
    id: m.id, date: m.local_date, yourAnswer: m.answer, correctAnswer: p?.answer ?? "?", keyIdea: m.key_idea ?? "",
    title: p?.source === "aops_wiki" ? `${p.year} ${p.contest} #${p.number}` : (p?.statement ?? "Deleted problem"),
    takeaway: takeaways.get(m.id) ?? null, link: p?.solution_url ?? p?.url ?? null,
  }));
  return <LearnClient initial={state} notice={notice} today={ctx.today} mode="mistakes" readOnly={ctx.profile.role !== "student"} older={older} />;
}
