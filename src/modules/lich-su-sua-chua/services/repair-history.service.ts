import mongoose from "mongoose";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { Employee } from "@/models/Employee";
import { Material } from "@/models/Material";
import { RepairHistory, type IRepairPart } from "@/models/RepairHistory";
import type {
  RepairHistoryItem,
  RepairHistoryListResponse,
  RepairMaterialOption,
  RepairTab,
} from "@/types/repair-history";

export interface RepairHistoryQueryInput {
  page?: number;
  pageSize?: number;
  status?: RepairTab;
  search?: string;
  company?: string;
  staff?: string;
  from?: string;
  to?: string;
}

export const repairPartInputSchema = z.object({
  materialId: z
    .string()
    .trim()
    .refine((id) => mongoose.Types.ObjectId.isValid(id), "Vật tư không hợp lệ"),
  qty: z.coerce
    .number({ invalid_type_error: "Số lượng vật tư phải là số" })
    .int("Số lượng vật tư phải là số nguyên")
    .min(1, "Số lượng vật tư tối thiểu là 1"),
});

export const repairHistoryPayloadSchema = z.object({
  customerName: z
    .string({ required_error: "Vui lòng nhập tên khách hàng" })
    .trim()
    .min(1, "Vui lòng nhập tên khách hàng")
    .max(120, "Tên khách hàng tối đa 120 ký tự"),
  companyName: z.string().trim().max(120, "Tên công ty tối đa 120 ký tự").optional().default(""),
  plate: z
    .string({ required_error: "Vui lòng nhập biển số xe" })
    .trim()
    .min(1, "Vui lòng nhập biển số xe")
    .max(30, "Biển số tối đa 30 ký tự"),
  staffNames: z
    .array(z.string().trim().min(1))
    .max(20, "Tối đa 20 nhân viên")
    .optional()
    .default([]),
  parts: z.array(repairPartInputSchema).max(50).optional().default([]),
  status: z.enum(["doing", "done"]).default("doing"),
  repairedAt: z
    .string({ required_error: "Vui lòng chọn ngày sửa" })
    .refine((val) => !Number.isNaN(Date.parse(val)), "Ngày sửa không hợp lệ"),
  paidAmount: z.coerce.number().min(0, "Số tiền thanh toán không hợp lệ").optional().default(0),
  note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự").optional().default(""),
});

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function serializeRepairHistory(doc: {
  _id: { toString(): string };
  customerName: string;
  companyName?: string;
  plate: string;
  staffNames?: string[];
  parts?: IRepairPart[];
  status: "doing" | "done";
  repairedAt: Date;
  paidAmount?: number;
  note?: string;
}): RepairHistoryItem {
  return {
    id: doc._id.toString(),
    customerName: doc.customerName,
    companyName: doc.companyName ?? "",
    plate: doc.plate,
    staffNames: doc.staffNames ?? [],
    parts: (doc.parts ?? []).map((part) => ({
      materialId: part.materialId.toString(),
      code: part.code,
      name: part.name,
      unit: part.unit ?? "",
      qty: part.qty,
    })),
    status: doc.status,
    repairedAt: doc.repairedAt.toISOString(),
    paidAmount: doc.paidAmount ?? 0,
    note: doc.note ?? "",
  };
}

export function mergeDuplicateParts(
  parts: Array<{ materialId: string; qty: number }>
): Array<{ materialId: string; qty: number }> {
  const map = new Map<string, number>();
  for (const part of parts) {
    map.set(part.materialId, (map.get(part.materialId) ?? 0) + part.qty);
  }
  return Array.from(map.entries()).map(([materialId, qty]) => ({
    materialId,
    qty,
  }));
}

export async function resolveAndAdjustPartsStock(params: {
  nextParts: Array<{ materialId: string; qty: number }>;
  previousParts?: IRepairPart[];
}): Promise<
  | { ok: true; resolvedParts: IRepairPart[] }
  | { ok: false; message: string; status: number }
> {
  const mergedNext = mergeDuplicateParts(params.nextParts);
  const prevMap = new Map<string, number>();
  for (const prev of params.previousParts ?? []) {
    const id = prev.materialId.toString();
    prevMap.set(id, (prevMap.get(id) ?? 0) + prev.qty);
  }

  const nextMap = new Map<string, number>();
  for (const item of mergedNext) {
    nextMap.set(item.materialId, item.qty);
  }

  const allMaterialIds = Array.from(
    new Set([...prevMap.keys(), ...nextMap.keys()])
  );

  if (allMaterialIds.length === 0) {
    return { ok: true, resolvedParts: [] };
  }

  const materials = await Material.find({ _id: { $in: allMaterialIds } }).lean();
  const materialById = new Map(materials.map((m) => [m._id.toString(), m]));

  for (const item of mergedNext) {
    const mat = materialById.get(item.materialId);
    if (!mat) {
      return {
        ok: false,
        message: "Có vật tư không tồn tại trong kho.",
        status: 400,
      };
    }

    const prevQty = prevMap.get(item.materialId) ?? 0;
    const delta = item.qty - prevQty;
    if (delta > 0 && mat.stock < delta) {
      return {
        ok: false,
        message: `Vật tư "${mat.name}" chỉ còn ${mat.stock} trong kho (cần thêm ${delta}).`,
        status: 400,
      };
    }
  }

  const bulkOps = allMaterialIds
    .map((id) => {
      const prevQty = prevMap.get(id) ?? 0;
      const nextQty = nextMap.get(id) ?? 0;
      const stockDelta = prevQty - nextQty;
      if (stockDelta === 0) return null;
      return {
        updateOne: {
          filter: { _id: new mongoose.Types.ObjectId(id) },
          update: { $inc: { stock: stockDelta } },
        },
      };
    })
    .filter((op): op is NonNullable<typeof op> => op !== null);

  if (bulkOps.length > 0) {
    await Material.bulkWrite(bulkOps);
  }

  const resolvedParts: IRepairPart[] = mergedNext.map((item) => {
    const mat = materialById.get(item.materialId)!;
    return {
      materialId: new mongoose.Types.ObjectId(item.materialId),
      code: mat.code,
      name: mat.name,
      unit: mat.unit ?? "",
      qty: item.qty,
    };
  });

  return { ok: true, resolvedParts };
}

export async function listRepairMaterialOptions(): Promise<RepairMaterialOption[]> {
  await connectDB();
  const docs = await Material.find({})
    .sort({ name: 1 })
    .select("_id code name unit stock")
    .lean();

  return docs.map((doc) => ({
    id: doc._id.toString(),
    code: doc.code,
    name: doc.name,
    unit: doc.unit ?? "",
    stock: doc.stock,
  }));
}

export async function queryRepairHistories({
  page = 1,
  pageSize = 10,
  status = "all",
  search = "",
  company = "",
  staff = "",
  from = "",
  to = "",
}: RepairHistoryQueryInput): Promise<RepairHistoryListResponse> {
  await connectDB();

  const filter: Record<string, unknown> = {};

  if (status === "doing" || status === "done") {
    filter.status = status;
  }

  const trimmedSearch = search.trim();
  if (trimmedSearch) {
    const regex = new RegExp(escapeRegex(trimmedSearch), "i");
    filter.$or = [
      { customerName: regex },
      { plate: regex },
      { note: regex },
      { companyName: regex },
    ];
  }

  const trimmedCompany = company.trim();
  if (trimmedCompany) {
    filter.companyName = trimmedCompany;
  }

  const trimmedStaff = staff.trim();
  if (trimmedStaff) {
    filter.staffNames = trimmedStaff;
  }

  if (from || to) {
    const dateRange: Record<string, Date> = {};
    if (from && !Number.isNaN(Date.parse(from))) {
      const fromDate = new Date(from);
      fromDate.setHours(0, 0, 0, 0);
      dateRange.$gte = fromDate;
    }
    if (to && !Number.isNaN(Date.parse(to))) {
      const toDate = new Date(to);
      toDate.setHours(23, 59, 59, 999);
      dateRange.$lte = toDate;
    }
    if (Object.keys(dateRange).length > 0) {
      filter.repairedAt = dateRange;
    }
  }

  const skip = (page - 1) * pageSize;

  const [
    docs,
    total,
    totalCount,
    doingCount,
    partsAgg,
    rawCompanies,
    rawStaffs,
    employeeDocs,
    revenueAgg,
  ] = await Promise.all([
    RepairHistory.find(filter)
      .sort({ repairedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(pageSize)
      .lean(),
    RepairHistory.countDocuments(filter),
    RepairHistory.countDocuments({}),
    RepairHistory.countDocuments({ status: "doing" }),
    RepairHistory.aggregate<{ totalParts: number }>([
      { $unwind: "$parts" },
      { $group: { _id: null, totalParts: { $sum: "$parts.qty" } } },
    ]),
    RepairHistory.distinct("companyName"),
    RepairHistory.distinct("staffNames"),
    Employee.find({ isActive: true }).select("name").lean(),
    RepairHistory.aggregate<{ totalRevenue: number }>([
      { $match: filter },
      { $group: { _id: null, totalRevenue: { $sum: { $ifNull: ["$paidAmount", 0] } } } },
    ]),
  ]);

  const companies = rawCompanies
    .filter((c): c is string => typeof c === "string" && c.trim().length > 0)
    .sort((a, b) => a.localeCompare(b, "vi"));

  const staffs = Array.from(
    new Set([
      ...employeeDocs
        .map((emp) => emp.name?.trim())
        .filter((n): n is string => Boolean(n)),
      ...rawStaffs.filter(
        (s): s is string => typeof s === "string" && s.trim().length > 0
      ),
    ])
  ).sort((a, b) => a.localeCompare(b, "vi"));

  return {
    items: docs.map(serializeRepairHistory),
    total,
    page,
    pageSize,
    stats: {
      totalCount,
      doingCount,
      totalPartsUsed: partsAgg[0]?.totalParts ?? 0,
      totalRevenue: revenueAgg[0]?.totalRevenue ?? 0,
    },
    filterOptions: {
      companies,
      staffs,
    },
  };
}
