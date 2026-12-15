import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { hasPermission } from "@/lib/permissions";
import { EmployeePageClient } from "@/modules/nhan-vien/components/EmployeePageClient";
import { queryEmployees } from "@/modules/nhan-vien/services/employees.service";

export const dynamic = "force-dynamic";

export default async function NhanVienPage() {
  const session = await getCurrentSession();
  const userPermissions = (session?.user as { permissions?: string[] } | undefined)?.permissions;
  if (!hasPermission(session?.user?.role, "nhan-vien:view", userPermissions)) {
    redirect("/");
  }

  const vnMonth = new Date(Date.now() + 7 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 7);

  const initialData = await queryEmployees({
    page: 1,
    pageSize: 10,
    position: "all",
    search: "",
    month: vnMonth,
  });

  return <EmployeePageClient initialData={initialData} />;
}
