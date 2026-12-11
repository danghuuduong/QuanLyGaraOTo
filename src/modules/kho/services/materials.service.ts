import { z } from "zod";
import { connectDB } from "@/lib/db";
import { getMaterialStatus } from "@/lib/material-status";
import { Material } from "@/models/Material";
import { StockReceipt } from "@/models/StockReceipt";
import type { KhoTab, MaterialItem, MaterialsListResponse } from "@/types/material";

export interface MaterialsQueryInput {
  page?: number;
  pageSize?: number;
  tab?: KhoTab;
  search?: string;
}

export const materialPayloadSchema = z.object({
  name: z
    .string({ required_error: "Vui lòng nhập tên vật tư" })
    .trim()
    .min(1, "Vui lòng nhập tên vật tư")
    .max(150, "Tên vật tư tối đa 150 ký tự"),
  code: z
    .string({ required_error: "Vui lòng nhập mã vật tư" })
    .trim()
    .min(1, "Vui lòng nhập mã vật tư")
    .max(50, "Mã vật tư tối đa 50 ký tự"),
  quantity: z.coerce
    .number({ invalid_type_error: "Số lượng nhập phải là số" })
    .finite("Số lượng nhập không hợp lệ")
    .min(0, "Số lượng nhập phải lớn hơn hoặc bằng 0"),
  importPrice: z.coerce
    .number({ invalid_type_error: "Giá nhập phải là số" })
    .finite("Giá nhập không hợp lệ")
    .min(0, "Giá nhập phải lớn hơn hoặc bằng 0"),
  importedAt: z
    .string({ required_error: "Vui lòng chọn ngày nhập" })
    .refine((val) => !Number.isNaN(Date.parse(val)), "Ngày nhập không hợp lệ"),
  note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự").optional().default(""),
});

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function serializeMaterial(doc: {
  _id: { toString(): string };
  code: string;
  name: string;
  unit?: string;
  stock: number;
  importPrice?: number;
  minStock: number;
  lastImportedAt: Date;
  note?: string;
}): MaterialItem {
  return {
    id: doc._id.toString(),
    code: doc.code,
    name: doc.name,
    unit: doc.unit || "—",
    stock: doc.stock,
    importPrice: doc.importPrice ?? 0,
    minStock: doc.minStock,
    lastImportedAt: doc.lastImportedAt.toISOString(),
    note: doc.note ?? "",
    status: getMaterialStatus(doc.stock, doc.minStock),
  };
}

export async function findMaterialConflict(params: {
  code: string;
  name: string;
  excludeId?: string;
}): Promise<{ message: string; field: "code" | "name" } | null> {
  const codeNormalized = params.code.toLowerCase();
  const nameNormalized = params.name.toLowerCase();

  const query: Record<string, unknown> = {
    $or: [{ codeNormalized }, { nameNormalized }],
  };

  if (params.excludeId) {
    query._id = { $ne: params.excludeId };
  }

  const existing = await Material.findOne(query).lean();
  if (!existing) {
    return null;
  }

  if (existing.codeNormalized === codeNormalized) {
    return {
      message: `Mã vật tư "${params.code}" đã tồn tại trong kho.`,
      field: "code",
    };
  }

  return {
    message: `Tên vật tư "${params.name}" đã tồn tại trong kho.`,
    field: "name",
  };
}

export async function queryMaterials({
  page = 1,
  pageSize = 10,
  tab = "all",
  search = "",
}: MaterialsQueryInput): Promise<MaterialsListResponse> {
  await connectDB();

  const filter: Record<string, unknown> = {};

  if (tab === "in_stock") {
    filter.stock = { $gt: 0 };
  } else if (tab === "low_stock") {
    filter.stock = { $gt: 0 };
    filter.$expr = { $lte: ["$stock", "$minStock"] };
  } else if (tab === "out_of_stock") {
    filter.stock = { $lte: 0 };
  }

  const trimmedSearch = search.trim();
  if (trimmedSearch) {
    const regex = new RegExp(escapeRegex(trimmedSearch), "i");
    filter.$or = [{ name: regex }, { code: regex }];
  }

  const skip = (page - 1) * pageSize;

  const [
    docs,
    total,
    totalMaterials,
    lowStockCount,
    outOfStockCount,
    purchaseAgg,
  ] = await Promise.all([
    Material.find(filter)
      .sort({ lastImportedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(pageSize)
      .lean(),
    Material.countDocuments(filter),
    Material.countDocuments({}),
    Material.countDocuments({
      stock: { $gt: 0 },
      $expr: { $lte: ["$stock", "$minStock"] },
    }),
    Material.countDocuments({ stock: { $lte: 0 } }),
    StockReceipt.aggregate<{ _id: unknown; totalPurchased: number }>([
      {
        $group: {
          _id: "$materialId",
          totalPurchased: { $sum: { $multiply: ["$quantity", "$importPrice"] } },
        },
      },
    ]),
  ]);

  const purchasedMap = new Map<string, number>();
  for (const row of purchaseAgg) {
    purchasedMap.set(String(row._id), row.totalPurchased ?? 0);
  }

  return {
    items: docs.map((doc) => {
      const serialized = serializeMaterial(doc);
      return {
        ...serialized,
        totalPurchased: purchasedMap.get(serialized.id) ?? 0,
      };
    }),
    total,
    page,
    pageSize,
    stats: {
      totalMaterials,
      lowStockCount,
      outOfStockCount,
    },
  };
}
