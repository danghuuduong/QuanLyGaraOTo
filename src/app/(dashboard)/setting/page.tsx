import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { normalizeRole } from "@/lib/permissions";
import { SettingPageClient } from "@/modules/setting/components/SettingPageClient";

export default async function SettingPage() {
  const session = await getCurrentSession();
  if (normalizeRole(session?.user?.role) !== "admin") {
    redirect("/");
  }

  return <SettingPageClient />;
}
