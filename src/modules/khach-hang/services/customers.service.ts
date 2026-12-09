import { z } from "zod";
import { connectDB } from "@/lib/db";
import { Customer } from "@/models/Customer";
import { RepairHistory } from "@/models/RepairHistory";
import type { CustomerItem, CustomersListResponse } from "@/types/customer";

export const customerPayloadSchema = z.object({
  name: z
    .string({ required_error: "Vui lòng nhập tên khách hàng" })
    .trim()
    .min(1, "Vui lòng nhập tên khách hàng")
    .max(120, "Tên khách hàng tối đa 120 ký tự"),
  plate: z
    .string({ required_error: "Vui lòng nhập biển số xe" })
    .trim()
    .min(1, "Vui lòng nhập biển số xe")
    .max(30, "Biển số tối đa 30 ký tự"),
  companyName: z
    .string()
    .trim()
    .max(120, "Tên công ty tối đa 120 ký tự")
    .optional()
    .default(""),
});

export interface CustomersQueryInput {
  page?: number;
  pageSize?: number;
  company?: string;
  search?: string;
}

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function queryCustomers({
  page = 1,
  pageSize = 10,
  company = "",
  search = "",
}: CustomersQueryInput): Promise<CustomersListResponse> {
  await connectDB();

  const filter: Record<string, unknown> = {};

  const trimmedCompany = company.trim();
  if (trimmedCompany === "__individual__") {
    filter.$or = [{ companyName: "" }, { companyName: { $exists: false } }];
  } else if (trimmedCompany) {
    filter.companyName = trimmedCompany;
  }

  const trimmedSearch = search.trim();
  if (trimmedSearch) {
    const regex = new RegExp(escapeRegex(trimmedSearch), "i");
    const searchOr = [
      { name: regex },
      { plate: regex },
      { companyName: regex },
    ];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchOr }];
      delete filter.$or;
    } else {
      filter.$or = searchOr;
    }
  }

  const skip = (page - 1) * pageSize;

  const [
    docs,
    total,
    totalCustomers,
    withCompanyCount,
    rawCompanies,
    repairCounts,
  ] = await Promise.all([
    Customer.find(filter)
      .sort({ createdAt: -1, name: 1 })
      .skip(skip)
      .limit(pageSize)
      .lean(),
    Customer.countDocuments(filter),
    Customer.countDocuments({}),
    Customer.countDocuments({ companyName: { $exists: true, $ne: "" } }),
    Customer.distinct("companyName"),
    RepairHistory.aggregate<{
      _id: { customerName: string; plate: string };
      count: number;
      totalRevenue: number;
    }>([
      {
        $group: {
          _id: { customerName: "$customerName", plate: "$plate" },
          count: { $sum: 1 },
          totalRevenue: { $sum: { $ifNull: ["$paidAmount", 0] } },
        },
      },
    ]),
  ]);

  const countMap = new Map<string, number>();
  const revenueMap = new Map<string, number>();
  for (const row of repairCounts) {
    const key = `${row._id.customerName}::${row._id.plate}`;
    countMap.set(key, row.count);
    revenueMap.set(key, row.totalRevenue ?? 0);
  }

  const items: CustomerItem[] = docs.map((doc) => ({
    id: doc._id.toString(),
    name: doc.name,
    plate: doc.plate,
    companyName: doc.companyName ?? "",
    repairCount: countMap.get(`${doc.name}::${doc.plate}`) ?? 0,
    totalRevenue: revenueMap.get(`${doc.name}::${doc.plate}`) ?? 0,
    createdAt: doc.createdAt.toISOString(),
  }));

  const companies = rawCompanies
    .filter((c): c is string => typeof c === "string" && c.trim().length > 0)
    .sort((a, b) => a.localeCompare(b, "vi"));

  return {
    items,
    total,
    page,
    pageSize,
    stats: {
      totalCustomers,
      withCompanyCount,
      individualCount: Math.max(0, totalCustomers - withCompanyCount),
    },
    companies,
  };
}
