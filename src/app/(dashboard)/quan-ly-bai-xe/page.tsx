import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { QuanLyBaiXeClient } from "@/modules/quan-ly-bai-xe/components/QuanLyBaiXeClient";
import { queryParkingRecords } from "@/modules/quan-ly-bai-xe/services/parking.service";

export const dynamic = "force-dynamic";

export default async function QuanLyBaiXePage() {
  const session = await getCurrentSession();
  if (!session?.user) {
    redirect("/login");
  }

  const initialData = await queryParkingRecords({
    page: 1,
    pageSize: 10,
    status: "all",
    search: "",
  });

  return <QuanLyBaiXeClient initialData={initialData} />;
}
