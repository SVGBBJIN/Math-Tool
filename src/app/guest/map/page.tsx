"use client";
import { useGuest } from "@/lib/guest/GuestProvider";
import { useGuestLearn } from "@/components/learn/GuestLearnProvider";
import { IdeasView } from "@/components/learn/IdeasView";
import { LearnNotice } from "../LearnNotice";

export default function GuestMap() {
  const { today } = useGuest();
  const learn = useGuestLearn();
  if (!learn || !today) return <p className="text-muted">Loading…</p>;
  return (
    <>
      <LearnNotice />
      <IdeasView store={learn.store} today={today} />
    </>
  );
}
