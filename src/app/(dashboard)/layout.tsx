import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { getCurrentSession } from "@/lib/auth";

export default async function DashboardGroupLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await getCurrentSession();
  if (!session?.user) {
    redirect("/login");
  }

  return <AppLayout>{children}</AppLayout>;
}
