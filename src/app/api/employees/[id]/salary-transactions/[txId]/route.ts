import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { SalaryTransaction } from "@/models/SalaryTransaction";

const updateTransactionSchema = z.object({
  amount: z.coerce
    .number()
    .finite("Số tiền không hợp lệ")
    .positive("Số tiền phải lớn hơn 0"),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; txId: string }> }
) {
  try {
    const session = await getCurrentSession();
    if (!session?.user) {
      return NextResponse.json(
        { message: "Bạn cần đăng nhập để thực hiện thao tác này." },
        { status: 401 }
      );
    }

    const { id, txId } = await context.params;
    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(txId)) {
      return NextResponse.json(
        { message: "ID không hợp lệ." },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = updateTransactionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ." },
        { status: 400 }
      );
    }

    await connectDB();

    const tx = await SalaryTransaction.findOne({
      _id: new mongoose.Types.ObjectId(txId),
      employeeId: new mongoose.Types.ObjectId(id),
    });

    if (!tx) {
      return NextResponse.json(
        { message: "Không tìm thấy giao dịch." },
        { status: 404 }
      );
    }

    if (parsed.data.amount < (tx.settledAmount ?? 0)) {
      return NextResponse.json(
        {
          message: `Số tiền không thể nhỏ hơn số đã khấu trừ (${(
            tx.settledAmount ?? 0
          ).toLocaleString("vi-VN")} đ).`,
        },
        { status: 400 }
      );
    }

    tx.amount = parsed.data.amount;
    await tx.save();

    return NextResponse.json({
      message: "Cập nhật số tiền thành công.",
      item: {
        id: tx._id.toString(),
        amount: tx.amount,
      },
    });
  } catch (error) {
    console.error("PATCH /api/employees/[id]/salary-transactions/[txId] error:", error);
    return NextResponse.json(
      { message: "Không thể cập nhật giao dịch." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; txId: string }> }
) {
  try {
    const session = await getCurrentSession();
    if (!session?.user) {
      return NextResponse.json(
        { message: "Bạn cần đăng nhập để thực hiện thao tác này." },
        { status: 401 }
      );
    }

    const { id, txId } = await context.params;
    if (!mongoose.isValidObjectId(id) || !mongoose.isValidObjectId(txId)) {
      return NextResponse.json(
        { message: "ID không hợp lệ." },
        { status: 400 }
      );
    }

    await connectDB();

    const deleted = await SalaryTransaction.findOneAndDelete({
      _id: new mongoose.Types.ObjectId(txId),
      employeeId: new mongoose.Types.ObjectId(id),
    });

    if (!deleted) {
      return NextResponse.json(
        { message: "Không tìm thấy giao dịch." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "Đã xoá giao dịch.",
    });
  } catch (error) {
    console.error("DELETE /api/employees/[id]/salary-transactions/[txId] error:", error);
    return NextResponse.json(
      { message: "Không thể xoá giao dịch." },
      { status: 500 }
    );
  }
}
