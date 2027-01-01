"use client";
import { useEffect } from "react";
import { AppShell } from "@/components/AppShell";
import { GUEST_COOKIE, useGuest } from "@/lib/guest/GuestProvider";

export function GuestShell({ children }: { children: React.ReactNode }) {
  const { persisted } = useGuest();

  // Remember the choice so a returning guest isn't sent to the sign-in screen (see middleware).
  useEffect(() => {
    document.cookie = `${GUEST_COOKIE}=1; path=/; max-age=31536000; samesite=lax`;
  }, []);

  return (
    <AppShell base="/guest">
      {!persisted && (
        <p className="card mb-6 !border-bad/40 text-sm text-bad" role="alert">
          This browser is blocking local storage, so your progress will be lost when you close the tab.
        </p>
      )}
      {children}
    </AppShell>
  );
}
