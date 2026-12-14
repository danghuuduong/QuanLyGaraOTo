import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { CustomerPageClient } from "@/modules/khach-hang/components/CustomerPageClient";
import { queryCustomers } from "@/modules/khach-hang/services/customers.service";

export const dynamic = "force-dynamic";

export default async function KhachHangPage() {
  const session = await getCurrentSession();
  const userPermissions = (session?.user as { permissions?: string[] } | undefined)?.permissions;
  if (!hasPermission(session?.user?.role, "khach-hang:view", userPermissions)) {
    redirect("/");
  }

  const initialData = await queryCustomers({
    page: 1,
    pageSize: 10,
    company: "",
    search: "",
  });

  return <CustomerPageClient initialData={initialData} />;
}
