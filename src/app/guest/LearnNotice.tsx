"use client";
import { useGuestLearn } from "@/components/learn/GuestLearnProvider";

/** One-off messages from loading the record: repaired, migrated or restored from a backup. */
export function LearnNotice() {
  const learn = useGuestLearn();
  if (!learn?.notice) return null;
  return (
    <p className="card mb-6 flex items-center justify-between gap-3 !py-2 text-sm" role="status">
      <span>{learn.notice}</span>
      <button type="button" className="btn-text" onClick={learn.dismiss}>OK</button>
    </p>
  );
}
