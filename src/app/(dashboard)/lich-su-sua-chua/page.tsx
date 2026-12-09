import { RepairHistoryPageClient } from "@/modules/lich-su-sua-chua/components/RepairHistoryPageClient";
import {
  listRepairMaterialOptions,
  queryRepairHistories,
} from "@/modules/lich-su-sua-chua/services/repair-history.service";

export const dynamic = "force-dynamic";

export default async function LichSuSuaChuaPage() {
  const [initialData, initialMaterials] = await Promise.all([
    queryRepairHistories({
      page: 1,
      pageSize: 10,
      status: "all",
    }),
    listRepairMaterialOptions(),
  ]);

  return (
    <RepairHistoryPageClient
      initialData={initialData}
      initialMaterials={initialMaterials}
    />
  );
}
