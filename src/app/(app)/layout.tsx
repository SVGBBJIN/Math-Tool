import { requireContext } from "@/lib/session";
import { AppShell } from "@/components/AppShell";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireContext();
  return <AppShell>{children}</AppShell>;
}
