import { EmployeePageClient } from "@/modules/nhan-vien/components/EmployeePageClient";
import { queryEmployees } from "@/modules/nhan-vien/services/employees.service";

export const dynamic = "force-dynamic";

export default async function NhanVienPage() {
  const initialData = await queryEmployees({
    page: 1,
    pageSize: 10,
    position: "all",
    search: "",
  });

  return <EmployeePageClient initialData={initialData} />;
}
