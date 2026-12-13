import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { StockReceipt } from "@/models/StockReceipt";

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().optional().default(""),
});

export async function GET(request: Request) {
  try {
    const session = await getCurrentSession();
    if (!session?.user) {
      return NextResponse.json(
        { message: "Bạn cần đăng nhập để thực hiện thao tác này." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const parsed = querySchema.safeParse({
      page: searchParams.get("page") ?? 1,
      pageSize: searchParams.get("pageSize") ?? 20,
      search: searchParams.get("search") ?? "",
    });

    if (!parsed.success) {
      return NextResponse.json(
        { message: "Tham số truy vấn không hợp lệ." },
        { status: 400 }
      );
    }

    const { page, pageSize, search } = parsed.data;
    await connectDB();

    const filter: Record<string, unknown> = {};
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [
        { materialCode: regex },
        { materialName: regex },
        { note: regex },
      ];
    }

    const [docs, total] = await Promise.all([
      StockReceipt.find(filter)
        .sort({ importedAt: -1, createdAt: -1 })
        .skip((page - 1) * pageSize)
        .limit(pageSize)
        .lean(),
      StockReceipt.countDocuments(filter),
    ]);

    return NextResponse.json({
      items: docs.map((doc) => ({
        id: doc._id.toString(),
        materialId: doc.materialId.toString(),
        materialCode: doc.materialCode,
        materialName: doc.materialName,
        quantity: doc.quantity,
        importPrice: doc.importPrice ?? 0,
        importedAt: doc.importedAt.toISOString(),
        note: doc.note ?? "",
        createdAt: doc.createdAt.toISOString(),
      })),
      total,
      page,
      pageSize,
    });
  } catch (error) {
    console.error("GET /api/kho/lich-su-nhap-kho error:", error);
    return NextResponse.json(
      { message: "Không thể tải lịch sử nhập kho." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getCurrentSession();
    if (!session?.user) {
      return NextResponse.json(
        { message: "Bạn cần đăng nhập để thực hiện thao tác này." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    const ids = Array.isArray(body?.ids)
      ? body.ids.filter(
          (id: unknown): id is string =>
            typeof id === "string" && mongoose.Types.ObjectId.isValid(id)
        )
      : [];

    if (ids.length === 0) {
      return NextResponse.json(
        { message: "Vui lòng chọn ít nhất một bản ghi để xóa." },
        { status: 400 }
      );
    }

    await connectDB();
    const result = await StockReceipt.deleteMany({ _id: { $in: ids } });

    return NextResponse.json({
      message: `Đã xóa ${result.deletedCount} bản ghi lịch sử nhập kho.`,
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    console.error("DELETE /api/kho/lich-su-nhap-kho error:", error);
    return NextResponse.json(
      { message: "Không thể xóa lịch sử nhập kho. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}
