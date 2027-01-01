import Link from "next/link";
import { signOut } from "../../actions/account";
import { householdStudent, requireContext } from "@/lib/session";
import { HouseholdForm, StudentForm } from "./SettingsForms";

export default async function SettingsPage() {
  const ctx = await requireContext();
  const student = await householdStudent(ctx);
  const isParent = ctx.profile.role === "parent";
  return (
    <div className="space-y-4 md:space-y-6">
      <h1 className="h1">Settings</h1>
      <section className="card">
        <h2 className="h2">Dates &amp; time zone</h2>
        <HouseholdForm
          disabled={false}
          timezone={ctx.household.timezone}
          amcDate={ctx.household.amc_date ?? ""}
          finalsStart={ctx.household.finals_start ?? ""}
          finalsEnd={ctx.household.finals_end ?? ""}
        />
      </section>
      <section className="card">
        <h2 className="h2">Student</h2>
        {student ? (
          <p className="mt-1 text-sm">
            <span className="font-semibold">{student.display_name}</span> has a login. Share it with them and have them sign in on their phone.
          </p>
        ) : isParent ? (
          <StudentForm />
        ) : null}
      </section>
      <section className="card">
        <h2 className="h2">Problem bank</h2>
        <p className="mt-1 text-sm text-muted">Links and problems you have collected, with their tags and answers.</p>
        <Link href="/problems" className="btn-ghost mt-4">Open the problem bank</Link>
      </section>
      <section className="card">
        <h2 className="h2">Account</h2>
        <p className="mt-1 text-sm text-muted">Signed in as {ctx.profile.display_name} ({ctx.profile.role}).</p>
        <form action={signOut} className="mt-4"><button className="btn-ghost">Sign out</button></form>
      </section>
    </div>
  );
}
