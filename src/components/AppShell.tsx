"use client";
// The frame around every page: three places to go, plus the calculator and settings. Tabs sit in
// the header on a wide screen and along the bottom on a phone.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalculatorButton, CalculatorProvider } from "./calculator/CalculatorPopup";
import { IconIdeas, IconMistakes, IconSettings, IconToday } from "./ui/icons";

const TABS = [
  { href: "", label: "Today", Icon: IconToday },
  { href: "/map", label: "Ideas", Icon: IconIdeas },
  { href: "/errors", label: "Mistakes", Icon: IconMistakes },
];

export function AppShell({ base = "", children }: { base?: string; children: React.ReactNode }) {
  const path = usePathname();
  const home = base || "/";
  const isActive = (href: string) => (href === "" ? path === home : path === base + href || path.startsWith(`${base}${href}/`));
  return (
    <CalculatorProvider>
      <header className="app-chrome border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-2 px-4 md:px-8">
          <Link href={home} className="mr-auto text-lg font-bold tracking-tight">AMC Coach</Link>
          <nav className="mr-2 hidden h-full gap-1 md:flex" aria-label="Main">
            {TABS.map((t) => (
              <Link key={t.label} href={base + t.href || "/"} aria-current={isActive(t.href) ? "page" : undefined}
                className={`flex items-center border-b-2 px-3 pt-0.5 font-semibold transition-colors ${isActive(t.href) ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"}`}>
                {t.label}
              </Link>
            ))}
          </nav>
          <CalculatorButton />
          <Link href={`${base}/settings`} className={`icon-btn ${isActive("/settings") ? "!text-brand" : ""}`} aria-label="Settings" title="Settings"><IconSettings /></Link>
        </div>
      </header>

      <main className="shell pt-6 md:pt-10">{children}</main>

      <nav className="app-chrome fixed inset-x-0 bottom-0 z-10 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Main">
        <ul className="grid grid-cols-3">
          {TABS.map((t) => (
            <li key={t.label}>
              <Link href={base + t.href || "/"} aria-current={isActive(t.href) ? "page" : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold ${isActive(t.href) ? "text-brand" : "text-muted"}`}>
                <t.Icon className="h-6 w-6" />{t.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </CalculatorProvider>
  );
}
