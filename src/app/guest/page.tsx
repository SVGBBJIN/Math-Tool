"use client";
import { useGuest } from "@/lib/guest/GuestProvider";
import { useGuestLearn } from "@/components/learn/GuestLearnProvider";
import { ScrollFeed } from "@/components/learn/ScrollFeed";
import { LearnNotice } from "./LearnNotice";

export default function GuestToday() {
  const { today } = useGuest();
  const learn = useGuestLearn();
  if (!learn || !today) return <p className="learn-card text-muted">Loading…</p>;
  return (
    <ScrollFeed store={learn.store} today={today} mapHref="/guest/map" banner={<LearnNotice />} />
  );
}
