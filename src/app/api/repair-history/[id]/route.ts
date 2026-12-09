import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { RepairHistory } from "@/models/RepairHistory";
import {
  repairHistoryPayloadSchema,
  resolveAndAdjustPartsStock,
  serializeRepairHistory,
} from "@/modules/lich-su-sua-chua/services/repair-history.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const session = await getCurrentSession();
    if (!session?.user) {
      return NextResponse.json(
        { message: "Bạn cần đăng nhập để thực hiện thao tác này." },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { message: "ID lần sửa chữa không hợp lệ." },
        { status: 400 }
      );
    }

    await connectDB();
    const doc = await RepairHistory.findById(id).lean();
    if (!doc) {
      return NextResponse.json(
        { message: "Không tìm thấy lần sửa chữa." },
        { status: 404 }
      );
    }

    return NextResponse.json({ item: serializeRepairHistory(doc) });
  } catch (error) {
    console.error("GET /api/repair-history/[id] error:", error);
    return NextResponse.json(
      { message: "Không thể tải chi tiết lần sửa chữa." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const session = await getCurrentSession();
    if (!session?.user) {
      return NextResponse.json(
        { message: "Bạn cần đăng nhập để thực hiện thao tác này." },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { message: "ID lần sửa chữa không hợp lệ." },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = repairHistoryPayloadSchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          message: firstIssue?.message || "Dữ liệu cập nhật không hợp lệ.",
          field: firstIssue?.path?.[0],
        },
        { status: 400 }
      );
    }

    await connectDB();

    const existing = await RepairHistory.findById(id).lean();
    if (!existing) {
      return NextResponse.json(
        { message: "Không tìm thấy lần sửa chữa." },
        { status: 404 }
      );
    }

    const {
      customerName,
      companyName,
      plate,
      staffNames,
      parts,
      status,
      repairedAt,
      note,
    } = parsed.data;

    const cleanStaffNames = Array.from(
      new Set(staffNames.map((s) => s.trim()).filter(Boolean))
    );

    const stockResult = await resolveAndAdjustPartsStock({
      nextParts: parts,
      previousParts: existing.parts,
    });

    if (!stockResult.ok) {
      return NextResponse.json(
        { message: stockResult.message },
        { status: stockResult.status }
      );
    }

    const updated = await RepairHistory.findByIdAndUpdate(
      id,
      {
        $set: {
          customerName,
          companyName,
          plate,
          staffNames: cleanStaffNames,
          parts: stockResult.resolvedParts,
          status,
          repairedAt: new Date(repairedAt),
          note,
        },
      },
      { returnDocument: "after" }
    ).lean();

    if (!updated) {
      return NextResponse.json(
        { message: "Không tìm thấy lần sửa chữa." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "Cập nhật lần sửa chữa thành công.",
      item: serializeRepairHistory(updated),
    });
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      const firstError = Object.values(error.errors)[0];
      return NextResponse.json(
        { message: firstError?.message || "Dữ liệu cập nhật không hợp lệ." },
        { status: 400 }
      );
    }

    console.error("PUT /api/repair-history/[id] error:", error);
    return NextResponse.json(
      { message: "Không thể cập nhật lần sửa chữa. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const session = await getCurrentSession();
    if (!session?.user) {
      return NextResponse.json(
        { message: "Bạn cần đăng nhập để thực hiện thao tác này." },
        { status: 401 }
      );
    }

    const { id } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { message: "ID lần sửa chữa không hợp lệ." },
        { status: 400 }
      );
    }

    await connectDB();

    const deleted = await RepairHistory.findByIdAndDelete(id).lean();
    if (!deleted) {
      return NextResponse.json(
        { message: "Không tìm thấy lần sửa chữa." },
        { status: 404 }
      );
    }

    if (deleted.parts && deleted.parts.length > 0) {
      await resolveAndAdjustPartsStock({
        nextParts: [],
        previousParts: deleted.parts,
      });
    }

    return NextResponse.json({
      message: "Đã xóa lần sửa chữa và hoàn lại tồn kho vật tư.",
    });
  } catch (error) {
    console.error("DELETE /api/repair-history/[id] error:", error);
    return NextResponse.json(
      { message: "Không thể xóa lần sửa chữa. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}
