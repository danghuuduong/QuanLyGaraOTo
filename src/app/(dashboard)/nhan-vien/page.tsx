import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { normalizeRole } from "@/lib/permissions";
import { EmployeePageClient } from "@/modules/nhan-vien/components/EmployeePageClient";
import { queryEmployees } from "@/modules/nhan-vien/services/employees.service";

export const dynamic = "force-dynamic";

export default async function NhanVienPage() {
  const session = await getCurrentSession();
  if (normalizeRole(session?.user?.role) !== "admin") {
    redirect("/");
  }

  const initialData = await queryEmployees({
    page: 1,
    pageSize: 10,
    position: "all",
    search: "",
  });

  return <EmployeePageClient initialData={initialData} />;
}
