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
  queryRepairHistories,
  repairHistoryPayloadSchema,
  resolveAndAdjustPartsStock,
  serializeRepairHistory,
} from "@/modules/lich-su-sua-chua/services/repair-history.service";

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  status: z.enum(["all", "doing", "done"]).default("all"),
  search: z.string().max(100).optional().default(""),
  company: z.string().max(120).optional().default(""),
  staff: z.string().max(120).optional().default(""),
  from: z.string().max(40).optional().default(""),
  to: z.string().max(40).optional().default(""),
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
      pageSize: searchParams.get("pageSize") ?? 10,
      status: searchParams.get("status") ?? "all",
      search: searchParams.get("search") ?? "",
      company: searchParams.get("company") ?? "",
      staff: searchParams.get("staff") ?? "",
      from: searchParams.get("from") ?? "",
      to: searchParams.get("to") ?? "",
    });

    if (!parsed.success) {
      return NextResponse.json(
        { message: "Tham số lọc lịch sử sửa chữa không hợp lệ." },
        { status: 400 }
      );
    }

    const result = await queryRepairHistories(parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    console.error("GET /api/repair-history error:", error);
    return NextResponse.json(
      { message: "Không thể tải danh sách lịch sử sửa chữa." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const session = await getCurrentSession();
    if (!session?.user) {
      return NextResponse.json(
        { message: "Bạn cần đăng nhập để thực hiện thao tác này." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = repairHistoryPayloadSchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          message: firstIssue?.message || "Dữ liệu lần sửa chữa không hợp lệ.",
          field: firstIssue?.path?.[0],
        },
        { status: 400 }
      );
    }

    await connectDB();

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
    });

    if (!stockResult.ok) {
      return NextResponse.json(
        { message: stockResult.message },
        { status: stockResult.status }
      );
    }

    try {
      const userId = session.user.id;
      const dbSession = await mongoose.startSession();
      let createdDoc: Awaited<ReturnType<typeof RepairHistory.create>>[number] | null = null;

      await dbSession.withTransaction(async () => {
        const [created] = await RepairHistory.create(
          [
            {
              customerName,
              companyName,
              plate,
              staffNames: cleanStaffNames,
              parts: stockResult.resolvedParts,
              status,
              repairedAt: new Date(repairedAt),
              paidAmount,
              note,
              createdBy: userId,
            },
          ],
          { session: dbSession }
        );
        createdDoc = created;

        await Transaction.findOneAndUpdate(
          { source: "repair", sourceId: created._id.toString() },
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

        if (stockResult.resolvedParts.length > 0) {
          await StockExportHistory.findOneAndUpdate(
            { sourceId: created._id.toString() },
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
        }

        const revenueAmount = paidAmount ?? 0;
        if (revenueAmount > 0) {
          await Customer.findOneAndUpdate(
            { name: customerName, plate },
            { $inc: { totalRevenue: revenueAmount } },
            { session: dbSession }
          );
          if (companyName?.trim()) {
            await Company.findOneAndUpdate(
              { name: companyName.trim() },
              { $inc: { totalRevenue: revenueAmount } },
              { upsert: true, session: dbSession }
            );
          }
        }
      });

      await dbSession.endSession();

      return NextResponse.json(
        {
          message: "Thêm lần sửa chữa thành công.",
          item: serializeRepairHistory(createdDoc!),
        },
        { status: 201 }
      );
    } catch (createError) {
      await resolveAndAdjustPartsStock({
        nextParts: [],
        previousParts: stockResult.resolvedParts,
      });
      throw createError;
    }
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      const firstError = Object.values(error.errors)[0];
      return NextResponse.json(
        { message: firstError?.message || "Dữ liệu lần sửa chữa không hợp lệ." },
        { status: 400 }
      );
    }

    console.error("POST /api/repair-history error:", error);
    return NextResponse.json(
      { message: "Không thể thêm lần sửa chữa. Vui lòng thử lại." },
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
        { message: "Vui lòng chọn ít nhất một nhật ký sửa chữa để xóa." },
        { status: 400 }
      );
    }

    await connectDB();
    const result = await RepairHistory.deleteMany({ _id: { $in: ids } });

    return NextResponse.json({
      message: `Đã xóa ${result.deletedCount} nhật ký sửa chữa.`,
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    console.error("DELETE /api/repair-history error:", error);
    return NextResponse.json(
      { message: "Không thể xóa nhật ký sửa chữa. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}
