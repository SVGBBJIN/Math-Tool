import { LoginForms } from "./LoginForms";

export default function LoginPage() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <p className="text-3xl font-bold tracking-tight">AMC Coach</p>
      <p className="mb-6 text-muted">One short session a day for the AMC 10.</p>
      <LoginForms />
    </div>
  );
}
