import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Employee } from "@/models/Employee";
import { SalaryTransaction } from "@/models/SalaryTransaction";
import { Transaction } from "@/models/Transaction";

const createTransactionSchema = z.object({
  type: z.enum(["payment", "advance"]),
  amount: z.coerce
    .number()
    .finite("Số tiền không hợp lệ")
    .positive("Số tiền phải lớn hơn 0"),
  month: z
    .string()
    .regex(/^\d{4}-\d{2}$/, "Tháng lương phải có định dạng YYYY-MM"),
  transactionDate: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), "Ngày giao dịch không hợp lệ"),
  note: z.string().trim().max(500, "Ghi chú tối đa 500 ký tự").optional().default(""),
  deductAdvanceAmount: z.coerce
    .number()
    .finite("Số tiền trừ ứng không hợp lệ")
    .min(0, "Số tiền trừ ứng không được âm")
    .optional()
    .default(0),
});

export async function GET(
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
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { message: "ID nhân viên không hợp lệ." },
        { status: 400 }
      );
    }

    await connectDB();

    const employee = await Employee.findById(id).lean();
    if (!employee) {
      return NextResponse.json(
        { message: "Không tìm thấy nhân viên." },
        { status: 404 }
      );
    }

    const url = new URL(request.url);
    const month = url.searchParams.get("month")?.trim() ?? "";

    const filter: Record<string, unknown> = {
      employeeId: new mongoose.Types.ObjectId(id),
    };
    if (month && /^\d{4}-\d{2}$/.test(month)) {
      filter.month = month;
    }

    const docs = await SalaryTransaction.find(filter)
      .sort({ transactionDate: -1, createdAt: -1 })
      .lean();

    let paidAmount = 0;
    let advanceAmount = 0;
    for (const doc of docs) {
      if (doc.type === "payment") {
        paidAmount += doc.amount;
      } else if (doc.type === "advance") {
        advanceAmount += doc.amount;
      }
    }

    const baseSalary = employee.baseSalary ?? 0;
    const remainingSalary = Math.max(0, baseSalary - paidAmount - advanceAmount);

    return NextResponse.json({
      items: docs.map((doc) => ({
        id: doc._id.toString(),
        employeeId: doc.employeeId.toString(),
        type: doc.type,
        amount: doc.amount,
        month: doc.month,
        transactionDate: doc.transactionDate.toISOString(),
        settledAmount: doc.settledAmount ?? 0,
        deductedAdvanceAmount: doc.deductedAdvanceAmount ?? 0,
        note: doc.note ?? "",
        createdAt: doc.createdAt.toISOString(),
      })),
      summary: {
        baseSalary,
        paidAmount,
        advanceAmount,
        remainingSalary,
      },
    });
  } catch (error) {
    console.error("GET /api/employees/[id]/salary-transactions error:", error);
    return NextResponse.json(
      { message: "Không thể tải lịch sử thanh toán lương." },
      { status: 500 }
    );
  }
}

export async function POST(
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
    if (!mongoose.isValidObjectId(id)) {
      return NextResponse.json(
        { message: "ID nhân viên không hợp lệ." },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = createTransactionSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        { message: firstIssue?.message || "Dữ liệu không hợp lệ." },
        { status: 400 }
      );
    }

    await connectDB();

    const employee = await Employee.findById(id).lean();
    if (!employee) {
      return NextResponse.json(
        { message: "Không tìm thấy nhân viên." },
        { status: 404 }
      );
    }

    const { type, amount, month, transactionDate, note, deductAdvanceAmount } = parsed.data;

    let actualDeducted = 0;
    if (type === "payment" && deductAdvanceAmount > 0) {
      const unpaidAdvances = await SalaryTransaction.find({
        employeeId: new mongoose.Types.ObjectId(id),
        type: "advance",
      }).sort({ transactionDate: 1, createdAt: 1 });

      let remainingToDeduct = deductAdvanceAmount;
      for (const adv of unpaidAdvances) {
        if (remainingToDeduct <= 0) break;
        const currentSettled = adv.settledAmount ?? 0;
        const advRemaining = adv.amount - currentSettled;
        if (advRemaining <= 0) continue;

        const deductHere = Math.min(advRemaining, remainingToDeduct);
        adv.settledAmount = currentSettled + deductHere;
        await adv.save();
        actualDeducted += deductHere;
        remainingToDeduct -= deductHere;
      }
    }

    const dbSession = await mongoose.startSession();
    let createdDoc: Awaited<ReturnType<typeof SalaryTransaction.create>>[number] | null = null;

    await dbSession.withTransaction(async () => {
      const [created] = await SalaryTransaction.create(
        [
          {
            employeeId: new mongoose.Types.ObjectId(id),
            type,
            amount,
            month,
            transactionDate: new Date(transactionDate),
            settledAmount: 0,
            deductedAdvanceAmount: actualDeducted,
            note,
            createdBy: session.user.id,
          },
        ],
        { session: dbSession }
      );
      createdDoc = created;

      const source = type === "payment" ? "salary" : "advance";
      const txAmount =
        type === "payment" ? Math.max(0, amount - actualDeducted) : amount;

      if (type === "advance") {
        await Employee.findByIdAndUpdate(
          id,
          { $inc: { totalAdvanceAmount: amount } },
          { session: dbSession }
        );
      }

      await Transaction.create(
        [
          {
            type: "chi",
            source,
            sourceId: created._id.toString(),
            amount: txAmount,
            date: new Date(transactionDate),
            note:
              note ||
              `${type === "payment" ? "Thanh toán lương" : "Tạm ứng lương"} - ${employee.name} (${month})`,
            createdBy: session.user.id,
          },
        ],
        { session: dbSession }
      );
    });

    await dbSession.endSession();
    const created = createdDoc!;

    return NextResponse.json(
      {
        message:
          type === "payment"
            ? "Thanh toán lương thành công."
            : "Tạm ứng lương thành công.",
        item: {
          id: created._id.toString(),
          employeeId: created.employeeId.toString(),
          type: created.type,
          amount: created.amount,
          month: created.month,
          transactionDate: created.transactionDate.toISOString(),
          settledAmount: created.settledAmount ?? 0,
          deductedAdvanceAmount: created.deductedAdvanceAmount ?? 0,
          note: created.note ?? "",
          createdAt: created.createdAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/employees/[id]/salary-transactions error:", error);
    return NextResponse.json(
      {
        message: "Không thể lưu giao dịch lương.",
        detail: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
