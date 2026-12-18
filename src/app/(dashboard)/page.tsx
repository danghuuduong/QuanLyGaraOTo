import { GET as getOverview } from "@/app/api/overview/route";
import { OverviewPageClient } from "@/modules/tong-quan/components/OverviewPageClient";

export const dynamic = "force-dynamic";

export default async function OverviewPage() {
  const currentYear = new Date().getFullYear();
  let initialData = null;

  try {
    const res = await getOverview(
      new Request(`http://localhost/api/overview?period=year&year=${currentYear}`)
    );
    if (res.ok) {
      initialData = await res.json();
    }
  } catch {
    initialData = null;
  }

  return <OverviewPageClient initialData={initialData} />;
}
