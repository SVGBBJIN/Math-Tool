"use client";
import { useGuest } from "@/lib/guest/GuestProvider";
import { useGuestLearn } from "@/components/learn/GuestLearnProvider";
import { TodayScreen } from "@/components/learn/TodayScreen";
import { LearnNotice } from "./LearnNotice";

export default function GuestToday() {
  const { state, today } = useGuest();
  const learn = useGuestLearn();
  if (!learn || !state || !today) return <p className="text-muted">Loading…</p>;
  return (
    <>
      <LearnNotice />
      <TodayScreen store={learn.store} today={today} base="/guest" examDate={state.settings.amcDate || null} />
    </>
  );
}
