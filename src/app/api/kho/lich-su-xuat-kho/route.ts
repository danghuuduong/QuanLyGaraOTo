import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { StockExportHistory } from "@/models/StockExportHistory";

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
        { message: "Tham số truy vấn lịch sử xuất kho không hợp lệ." },
        { status: 400 }
      );
    }

    await connectDB();

    const { page, pageSize, search } = parsed.data;
    const filter: Record<string, unknown> = {};
    if (search) {
      const regex = new RegExp(
        search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        "i"
      );
      filter.$or = [
        { customerName: regex },
        { plate: regex },
        { companyName: regex },
        { "items.name": regex },
        { "items.code": regex },
      ];
    }

    const skip = (page - 1) * pageSize;
    const [docs, total] = await Promise.all([
      StockExportHistory.find(filter)
        .sort({ date: -1, createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .lean(),
      StockExportHistory.countDocuments(filter),
    ]);

    return NextResponse.json({
      items: docs.map((doc) => ({
        id: doc._id.toString(),
        sourceId: doc.sourceId,
        date: doc.date.toISOString(),
        customerName: doc.customerName,
        plate: doc.plate,
        companyName: doc.companyName ?? "",
        staffNames: doc.staffNames ?? [],
        note: doc.note ?? "",
        items: (doc.items ?? []).map((item) => ({
          materialId: item.materialId.toString(),
          code: item.code,
          name: item.name,
          qty: item.qty,
        })),
        createdAt: doc.createdAt.toISOString(),
      })),
      total,
      page,
      pageSize,
    });
  } catch (error) {
    console.error("GET /api/kho/lich-su-xuat-kho error:", error);
    return NextResponse.json(
      { message: "Không thể tải lịch sử xuất kho." },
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
    const result = await StockExportHistory.deleteMany({ _id: { $in: ids } });

    return NextResponse.json({
      message: `Đã xóa ${result.deletedCount} bản ghi lịch sử xuất kho.`,
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    console.error("DELETE /api/kho/lich-su-xuat-kho error:", error);
    return NextResponse.json(
      { message: "Không thể xóa lịch sử xuất kho. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}
