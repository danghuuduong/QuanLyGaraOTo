import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { ThuChiPageClient } from "@/modules/thu-chi/components/ThuChiPageClient";

export default async function ThuChiPage() {
  const session = await getCurrentSession();
  const userPermissions = (session?.user as { permissions?: string[] } | undefined)?.permissions;
  if (!hasPermission(session?.user?.role, "thu-chi:view", userPermissions)) {
    redirect("/");
  }

  return <ThuChiPageClient />;
}
