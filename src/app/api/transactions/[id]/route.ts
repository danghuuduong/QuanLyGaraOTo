import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Transaction } from "@/models/Transaction";

const updateSchema = z.object({
  type: z.enum(["thu", "chi"]).optional(),
  amount: z.coerce.number().min(1, "Số tiền phải lớn hơn 0").optional(),
  note: z.string().trim().max(500).optional(),
});

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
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
      return NextResponse.json({ message: "ID không hợp lệ." }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ." },
        { status: 400 }
      );
    }

    await connectDB();
    const record = await Transaction.findById(id);
    if (!record) {
      return NextResponse.json(
        { message: "Không tìm thấy giao dịch." },
        { status: 404 }
      );
    }

    if (parsed.data.type !== undefined) record.type = parsed.data.type;
    if (parsed.data.amount !== undefined) record.amount = parsed.data.amount;
    if (parsed.data.note !== undefined) record.note = parsed.data.note;

    await record.save();

    return NextResponse.json({
      id: record._id.toString(),
      type: record.type,
      source: record.source,
      sourceId: record.sourceId,
      amount: record.amount,
      date: record.date.toISOString(),
      note: record.note ?? "",
    });
  } catch (error) {
    console.error("PUT /api/transactions/[id] error:", error);
    return NextResponse.json(
      { message: "Không thể cập nhật giao dịch." },
      { status: 500 }
    );
  }
}
