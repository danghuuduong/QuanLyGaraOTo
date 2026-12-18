import { connectDB } from "@/lib/db";
import { ParkingRecord, type ParkingStatus } from "@/models/ParkingRecord";

export interface ParkingRecordItem {
  charAt(arg0: number): unknown;
  id: string;
  senderName: string;
  licensePlate: string;
  checkInAt: string;
  checkOutAt?: string;
  dailyPrice: number;
  finalDays?: number;
  finalAmount?: number;
  note: string;
  status: ParkingStatus;
}

export interface ParkingStats {
  parkingCount: number;
  pickedUpCount: number;
  totalRevenue: number;
}

export interface ParkingListResponse {
  items: ParkingRecordItem[];
  total: number;
  page: number;
  pageSize: number;
  stats: ParkingStats;
}

export function calcParkingDays(startIso: string | Date, endIso: string | Date): number {
  const startMs = new Date(startIso).getTime();
  const endMs = new Date(endIso).getTime();
  const hours = Math.max(0, (endMs - startMs) / (1000 * 60 * 60));
  return Math.round((hours / 24) * 10) / 10;
}

export async function queryParkingRecords(params: {
  page: number;
  pageSize: number;
  status: "all" | ParkingStatus;
  search: string;
}): Promise<ParkingListResponse> {
  await connectDB();

  const filter: Record<string, unknown> = {};
  if (params.status !== "all") {
    filter.status = params.status;
  }

  const trimmedSearch = params.search.trim();
  if (trimmedSearch) {
    const regex = new RegExp(trimmedSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ senderName: regex }, { licensePlate: regex }];
  }

  const skip = (params.page - 1) * params.pageSize;

  const [docs, total, statsAgg] = await Promise.all([
    ParkingRecord.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(params.pageSize)
      .lean(),
    ParkingRecord.countDocuments(filter),
    ParkingRecord.aggregate<{
      _id: ParkingStatus;
      count: number;
      revenue: number;
    }>([
      {
        $group: {
          _id: "$status",
          count: { $sum: 1 },
          revenue: { $sum: { $ifNull: ["$finalAmount", 0] } },
        },
      },
    ]),
  ]);

  let parkingCount = 0;
  let pickedUpCount = 0;
  let totalRevenue = 0;

  for (const row of statsAgg) {
    if (row._id === "đang gửi") {
      parkingCount = row.count;
    } else if (row._id === "đã lấy") {
      pickedUpCount = row.count;
      totalRevenue = row.revenue;
    }
  }

  const items: ParkingRecordItem[] = docs.map((doc) => ({
    id: doc._id.toString(),
    senderName: doc.senderName,
    licensePlate: doc.licensePlate,
    checkInAt: new Date(doc.checkInAt).toISOString(),
    checkOutAt: doc.checkOutAt ? new Date(doc.checkOutAt).toISOString() : undefined,
    dailyPrice: doc.dailyPrice,
    finalDays: doc.finalDays,
    finalAmount: doc.finalAmount,
    note: doc.note ?? "",
    status: doc.status,
  }));

  return {
    items,
    total,
    page: params.page,
    pageSize: params.pageSize,
    stats: {
      parkingCount,
      pickedUpCount,
      totalRevenue,
    },
  };
}
