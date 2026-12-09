import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { LoginBrandingPanel } from "@/modules/auth/components/LoginBrandingPanel";
import { LoginForm } from "@/modules/auth/components/LoginForm";

export default async function LoginPage() {
  const session = await getCurrentSession();
  if (session?.user) {
    redirect("/kho");
  }

  return (
    <main className="grid min-h-screen grid-cols-1 lg:grid-cols-2">
      <LoginBrandingPanel />
      <Suspense fallback={<div className="flex-1 bg-white" />}>
        <LoginForm />
      </Suspense>
    </main>
  );
}
