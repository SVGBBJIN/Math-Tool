"use client";
// A panel over the page: the full screen on a phone, the right-hand side on a wide one. The
// calculator can still open on top of it.
import { useEffect, useRef } from "react";
import { CalculatorButton } from "@/components/calculator/CalculatorPopup";
import { IconClose } from "@/components/ui/icons";

export function Drawer({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    document.documentElement.classList.add("session-open");
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close.current(); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); document.documentElement.classList.remove("session-open"); opener?.focus(); };
  }, []);
  return (
    <div className="fixed inset-0 z-30 flex justify-end">
      <button type="button" className="hidden flex-1 bg-ink/30 md:block" onClick={onClose} aria-label="Close" tabIndex={-1} />
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="false" aria-label={title} className="slide-in flex w-full flex-col bg-paper outline-none md:w-[640px] md:border-l md:border-line">
        <header className="flex h-16 shrink-0 items-center gap-2 border-b border-line bg-white px-2 md:px-4">
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close"><IconClose /></button>
          <h2 className="min-w-0 flex-1 truncate font-bold">{title}</h2>
          <CalculatorButton />
        </header>
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 pb-10 md:p-6">{children}</div>
      </div>
    </div>
  );
}
