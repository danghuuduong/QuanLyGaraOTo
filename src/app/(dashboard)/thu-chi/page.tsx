import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { normalizeRole } from "@/lib/permissions";
import { ThuChiPageClient } from "@/modules/thu-chi/components/ThuChiPageClient";

export default async function ThuChiPage() {
  const session = await getCurrentSession();
  if (normalizeRole(session?.user?.role) !== "admin") {
    redirect("/");
  }

  return <ThuChiPageClient />;
}
