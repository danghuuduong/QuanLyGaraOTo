
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Company } from "@/models/Company";
import { Customer } from "@/models/Customer";
import { RepairHistory } from "@/models/RepairHistory";
import { StockExportHistory } from "@/models/StockExportHistory";
import { Transaction } from "@/models/Transaction";
import {
  repairHistoryPayloadSchema,
  resolveAndAdjustPartsStock,
  serializeRepairHistory,
} from "@/modules/lich-su-sua-chua/services/repair-history.service";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const companyPayloadSchema = z.object({
  companyName: z.string().trim().max(120, "Tên công ty tối đa 120 ký tự"),
});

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

// PATCH: Chỉ cập nhật công ty của phiếu sửa chữa.
export async function PATCH(request: Request, context: RouteContext) {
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
    const parsed = companyPayloadSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          message:
            parsed.error.issues[0]?.message || "Tên công ty không hợp lệ.",
        },
        { status: 400 }
      );
    }

    await connectDB();

    const updated = await RepairHistory.findByIdAndUpdate(
      id,
      {
        $set: {
          companyName: parsed.data.companyName,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    ).lean();

    if (!updated) {
      return NextResponse.json(
        { message: "Không tìm thấy lần sửa chữa." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: parsed.data.companyName
        ? "Đã cập nhật công ty cho phiếu sửa chữa."
        : "Đã xóa công ty khỏi phiếu sửa chữa.",
      item: serializeRepairHistory(updated),
    });
  } catch (error) {
    console.error("PATCH /api/repair-history/[id] error:", error);
    return NextResponse.json(
      { message: "Không thể cập nhật công ty. Vui lòng thử lại." },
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
      paidAmount,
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

    const userId = session.user.id;
    const dbSession = await mongoose.startSession();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let updated: any = null;

    await dbSession.withTransaction(async () => {
      updated = await RepairHistory.findByIdAndUpdate(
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
            paidAmount,
            note,
          },
        },
        { returnDocument: "after", session: dbSession }
      ).lean();

      if (updated) {
        await Transaction.findOneAndUpdate(
          { source: "repair", sourceId: id },
          {
            $set: {
              type: "thu",
              amount: paidAmount ?? 0,
              date: new Date(repairedAt),
              note: note || `Sửa xe ${plate} - ${customerName}`,
              createdBy: userId,
            },
          },
          { upsert: true, session: dbSession }
        );

        await StockExportHistory.findOneAndUpdate(
          { sourceId: id },
          {
            $set: {
              date: new Date(repairedAt),
              customerName,
              plate,
              companyName,
              staffNames: cleanStaffNames,
              note: note ?? "",
              items: stockResult.resolvedParts.map((p) => ({
                materialId: p.materialId,
                code: p.code,
                name: p.name,
                qty: p.qty,
              })),
            },
          },
          { upsert: true, session: dbSession }
        );

        const revenueDelta = (paidAmount ?? 0) - (existing.paidAmount ?? 0);
        if (revenueDelta !== 0) {
          await Customer.findOneAndUpdate(
            { name: customerName, plate },
            { $inc: { totalRevenue: revenueDelta } },
            { session: dbSession }
          );
          if (companyName?.trim()) {
            await Company.findOneAndUpdate(
              { name: companyName.trim() },
              { $inc: { totalRevenue: revenueDelta } },
              { upsert: true, session: dbSession }
            );
          }
        }
      }
    });

    await dbSession.endSession();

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

    return NextResponse.json({
      message: "Đã xóa nhật ký sửa chữa.",
    });
  } catch (error) {
    console.error("DELETE /api/repair-history/[id] error:", error);

    return NextResponse.json(
      { message: "Không thể xóa lần sửa chữa. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}
