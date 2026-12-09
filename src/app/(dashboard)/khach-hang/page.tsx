import { CustomerPageClient } from "@/modules/khach-hang/components/CustomerPageClient";
import { queryCustomers } from "@/modules/khach-hang/services/customers.service";

export const dynamic = "force-dynamic";

export default async function KhachHangPage() {
  const initialData = await queryCustomers({
    page: 1,
    pageSize: 10,
    company: "",
    search: "",
  });

  return <CustomerPageClient initialData={initialData} />;
}
