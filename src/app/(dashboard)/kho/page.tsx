import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { KhoPageClient } from "@/modules/kho/components/KhoPageClient";
import { queryMaterials } from "@/modules/kho/services/materials.service";

export const dynamic = "force-dynamic";

export default async function KhoPage() {
  const session = await getCurrentSession();
  const userPermissions = (session?.user as { permissions?: string[] } | undefined)?.permissions;
  if (!hasPermission(session?.user?.role, "kho:view", userPermissions)) {
    redirect("/");
  }

  const initialData = await queryMaterials({
    page: 1,
    pageSize: 10,
    tab: "all",
    search: "",
  });

  return <KhoPageClient initialData={initialData} />;
}
