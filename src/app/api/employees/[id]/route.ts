import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { EMPLOYEE_POSITION_LABELS } from "@/lib/employee-positions";
import { Employee } from "@/models/Employee";
import { EmployeeLeave } from "@/models/EmployeeLeave";
import { SalaryTransaction } from "@/models/SalaryTransaction";
import { Transaction } from "@/models/Transaction";
import { User } from "@/models/User";
import {
  findEmployeeConflict,
  serializeEmployee,
  updateEmployeeSchema,
} from "@/modules/nhan-vien/services/employees.service";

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
        { message: "ID nhân viên không hợp lệ." },
        { status: 400 }
      );
    }

    await connectDB();

    const [employee, transactions, leaves] = await Promise.all([
      Employee.findById(id).lean(),
      SalaryTransaction.find({ employeeId: id })
        .sort({ transactionDate: -1, createdAt: -1 })
        .lean(),
      EmployeeLeave.find({ employeeId: id }).sort({ date: 1 }).lean(),
    ]);

    if (!employee) {
      return NextResponse.json(
        { message: "Không tìm thấy nhân viên." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      item: serializeEmployee(employee),
      salaryTransactions: transactions.map((tx) => ({
        id: tx._id.toString(),
        employeeId: tx.employeeId.toString(),
        type: tx.type,
        amount: tx.amount,
        month: tx.month,
        settledAmount: tx.settledAmount ?? 0,
        deductedAdvanceAmount: tx.deductedAdvanceAmount ?? 0,
        transactionDate: tx.transactionDate.toISOString(),
        note: tx.note ?? "",
        createdAt: tx.createdAt.toISOString(),
      })),
      leaves: leaves.map((lv) => ({
        id: lv._id.toString(),
        employeeId: lv.employeeId.toString(),
        date: lv.date,
        year: lv.year,
        month: lv.month,
        type: lv.type,
      })),
    });
  } catch (error) {
    console.error("GET /api/employees/[id] error:", error);
    return NextResponse.json(
      { message: "Không thể tải thông tin nhân viên." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request, context: RouteContext) {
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
        { message: "ID nhân viên không hợp lệ." },
        { status: 400 }
      );
    }

    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body || typeof body.action !== "string") {
      return NextResponse.json(
        { message: "Dữ liệu không hợp lệ." },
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

    if (body.action === "toggle_leave") {
      const date = typeof body.date === "string" ? body.date.trim() : "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return NextResponse.json(
          { message: "Ngày nghỉ không hợp lệ." },
          { status: 400 }
        );
      }
      const [yearStr, monthStr] = date.split("-");
      const month = `${yearStr}-${monthStr}`;

      const paidTx = await SalaryTransaction.findOne({
        employeeId: id,
        type: "payment",
        month,
      }).lean();
      if (paidTx) {
        return NextResponse.json(
          { message: "Tháng này đã thanh toán lương, không thể sửa ngày nghỉ." },
          { status: 400 }
        );
      }

      const leave = await EmployeeLeave.findOneAndUpdate(
        { employeeId: id, date },
        {
          $set: {
            employeeId: id,
            date,
            year: Number(yearStr),
            month,
            type: "unpaid",
            createdBy: session.user.id,
          },
        },
        { upsert: true, returnDocument: "after" }
      ).lean();

      return NextResponse.json({
        message: "Đã cập nhật nghỉ phép.",
        item: leave
          ? {
              id: leave._id.toString(),
              employeeId: leave.employeeId.toString(),
              date: leave.date,
              year: leave.year,
              month: leave.month,
              type: leave.type,
            }
          : null,
      });
    }

    if (body.action === "delete_leave") {
      const date = typeof body.date === "string" ? body.date.trim() : "";
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return NextResponse.json(
          { message: "Ngày nghỉ phép không hợp lệ." },
          { status: 400 }
        );
      }
      const [yearStr, monthStr] = date.split("-");
      const month = `${yearStr}-${monthStr}`;

      const paidTx = await SalaryTransaction.findOne({
        employeeId: id,
        type: "payment",
        month,
      }).lean();
      if (paidTx) {
        return NextResponse.json(
          { message: "Tháng này đã thanh toán lương, không thể sửa ngày nghỉ." },
          { status: 400 }
        );
      }

      await EmployeeLeave.findOneAndDelete({ employeeId: id, date });
      return NextResponse.json({ message: "Đã xoá ngày nghỉ phép." });
    }

    if (body.action === "create_salary_tx") {
      const type =
        body.type === "payment" || body.type === "advance" ? body.type : null;
      const amount = Number(body.amount ?? 0);
      const deductedAdvanceAmount = Number(
        body.deductedAdvanceAmount ?? body.deductAdvanceAmount ?? 0
      );
      const transactionDate =
        typeof body.paidAt === "string" && !Number.isNaN(Date.parse(body.paidAt))
          ? new Date(body.paidAt)
          : typeof body.transactionDate === "string" &&
              !Number.isNaN(Date.parse(body.transactionDate))
            ? new Date(body.transactionDate)
            : new Date();
      const month =
        typeof body.month === "string" && /^\d{4}-\d{2}$/.test(body.month)
          ? body.month
          : `${transactionDate.getFullYear()}-${String(
              transactionDate.getMonth() + 1
            ).padStart(2, "0")}`;
      const note = typeof body.note === "string" ? body.note.trim() : "";

      if (!type || !Number.isFinite(amount) || amount <= 0) {
        return NextResponse.json(
          { message: "Số tiền giao dịch không hợp lệ." },
          { status: 400 }
        );
      }

      const tx = await SalaryTransaction.create({
        employeeId: id,
        type,
        amount,
        month,
        deductedAdvanceAmount:
          type === "payment" && Number.isFinite(deductedAdvanceAmount)
            ? Math.max(0, deductedAdvanceAmount)
            : 0,
        transactionDate,
        note,
        createdBy: session.user.id,
      });

      if (type === "advance") {
        await Employee.findByIdAndUpdate(id, {
          $inc: { totalAdvanceAmount: amount },
        });
      } else if (deductedAdvanceAmount > 0) {
        await Employee.findByIdAndUpdate(id, {
          $inc: { totalAdvanceAmount: -deductedAdvanceAmount },
        });

        let remainingToSettle = deductedAdvanceAmount;
        const unsettledAdvances = await SalaryTransaction.find({
          employeeId: id,
          type: "advance",
        }).sort({ transactionDate: 1, createdAt: 1 });

        for (const advTx of unsettledAdvances) {
          if (remainingToSettle <= 0) break;
          const unsettled = advTx.amount - (advTx.settledAmount ?? 0);
          if (unsettled <= 0) continue;
          const settleNow = Math.min(unsettled, remainingToSettle);
          advTx.settledAmount = (advTx.settledAmount ?? 0) + settleNow;
          await advTx.save();
          remainingToSettle -= settleNow;
        }
      }

      await Transaction.findOneAndUpdate(
        {
          source: type === "advance" ? "advance" : "salary",
          sourceId: tx._id.toString(),
        },
        {
          $set: {
            type: "chi",
            amount:
              type === "payment"
                ? Math.max(0, amount - deductedAdvanceAmount)
                : amount,
            date: transactionDate,
            note:
              note ||
              (type === "advance"
                ? `Ứng lương - ${employee.name}`
                : `Trả lương - ${employee.name}`),
            createdBy: session.user.id,
          },
        },
        { upsert: true }
      );

      return NextResponse.json(
        {
          message:
            type === "advance"
              ? "Đã ghi nhận ứng lương."
              : "Đã ghi nhận trả lương.",
          item: {
            id: tx._id.toString(),
            employeeId: tx.employeeId.toString(),
            type: tx.type,
            amount: tx.amount,
            month: tx.month,
            deductedAdvanceAmount: tx.deductedAdvanceAmount ?? 0,
            transactionDate: tx.transactionDate.toISOString(),
            note: tx.note ?? "",
            createdAt: tx.createdAt.toISOString(),
          },
        },
        { status: 201 }
      );
    }

    if (body.action === "update_salary_tx") {
      const txId = typeof body.txId === "string" ? body.txId : "";
      if (!mongoose.Types.ObjectId.isValid(txId)) {
        return NextResponse.json(
          { message: "ID giao dịch không hợp lệ." },
          { status: 400 }
        );
      }
      const existingTx = await SalaryTransaction.findOne({
        _id: txId,
        employeeId: id,
      }).lean();
      if (!existingTx) {
        return NextResponse.json(
          { message: "Không tìm thấy giao dịch." },
          { status: 404 }
        );
      }

      const amount = Number(body.amount ?? existingTx.amount);
      const transactionDate =
        typeof body.paidAt === "string" && !Number.isNaN(Date.parse(body.paidAt))
          ? new Date(body.paidAt)
          : existingTx.transactionDate;
      const note =
        typeof body.note === "string" ? body.note.trim() : existingTx.note ?? "";

      const updatedTx = await SalaryTransaction.findByIdAndUpdate(
        txId,
        { $set: { amount, transactionDate, note } },
        { returnDocument: "after" }
      ).lean();

      if (existingTx.type === "advance") {
        const delta = amount - existingTx.amount;
        if (delta !== 0) {
          await Employee.findByIdAndUpdate(id, {
            $inc: { totalAdvanceAmount: delta },
          });
        }
      }

      await Transaction.findOneAndUpdate(
        {
          source: existingTx.type === "advance" ? "advance" : "salary",
          sourceId: txId,
        },
        {
          $set: {
            amount,
            date: transactionDate,
            ...(note ? { note } : {}),
          },
        }
      );

      return NextResponse.json({
        message: "Đã cập nhật giao dịch.",
        item: updatedTx
          ? {
              id: updatedTx._id.toString(),
              employeeId: updatedTx.employeeId.toString(),
              type: updatedTx.type,
              amount: updatedTx.amount,
              month: updatedTx.month,
              settledAmount: updatedTx.settledAmount ?? 0,
              deductedAdvanceAmount: updatedTx.deductedAdvanceAmount ?? 0,
              transactionDate: updatedTx.transactionDate.toISOString(),
              note: updatedTx.note ?? "",
              createdAt: updatedTx.createdAt.toISOString(),
            }
          : null,
      });
    }

    if (body.action === "delete_salary_tx") {
      const txId = typeof body.txId === "string" ? body.txId : "";
      if (!mongoose.Types.ObjectId.isValid(txId)) {
        return NextResponse.json(
          { message: "ID giao dịch không hợp lệ." },
          { status: 400 }
        );
      }
      const deletedTx = await SalaryTransaction.findOneAndDelete({
        _id: txId,
        employeeId: id,
      }).lean();
      if (!deletedTx) {
        return NextResponse.json(
          { message: "Không tìm thấy giao dịch." },
          { status: 404 }
        );
      }

      return NextResponse.json({ message: "Đã xoá giao dịch lương." });
    }

    return NextResponse.json(
      { message: "Hành động không được hỗ trợ." },
      { status: 400 }
    );
  } catch (error) {
    console.error("POST /api/employees/[id] error:", error);
    return NextResponse.json(
      { message: "Không thể xử lý yêu cầu. Vui lòng thử lại." },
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
        { message: "ID nhân viên không hợp lệ." },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = updateEmployeeSchema.safeParse(body);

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

    const existing = await Employee.findById(id).lean();
    if (!existing) {
      return NextResponse.json(
        { message: "Không tìm thấy nhân viên." },
        { status: 404 }
      );
    }

    const {
      name,
      phone,
      position,
      joinedAt,
      baseSalary,
      address,
      avatar,
      username,
      password,
      dob,
    } = parsed.data;

    const permissionsValue = Array.isArray((body as { permissions?: unknown })?.permissions)
      ? ((body as { permissions: unknown[] }).permissions.filter(
          (p): p is string => typeof p === "string"
        ))
      : existing.permissions ?? [];

    // Trường không gửi lên thì giữ giá trị cũ
    const phoneValue = phone ?? existing.phone;
    const positionValue = position ?? existing.position;
    const baseSalaryValue = baseSalary ?? existing.baseSalary ?? 0;
    const joinedAtValue = joinedAt ? new Date(joinedAt) : existing.joinedAt;
    const dobValue = dob ? new Date(dob) : existing.dob;

    const usernameValue = username ?? existing.username;

    const conflict = await findEmployeeConflict({
      phone: phoneValue,
      username: usernameValue,
      excludeEmployeeId: id,
      excludeUserId: existing.userId?.toString(),
    });
    if (conflict) {
      return NextResponse.json(conflict, { status: 409 });
    }

    const usernameNormalized = usernameValue.toLowerCase();

    if (existing.userId) {
      const userUpdate: Record<string, unknown> = {
        name,
        email: usernameNormalized,
        phone: phoneValue,
        address,
        dob: dobValue,
        role: positionValue === "quan_ly" ? "admin" : "staff",
        roleLabel: EMPLOYEE_POSITION_LABELS[positionValue],
        permissions: permissionsValue,
      };
      if (password) {
        userUpdate.passwordHash = await bcrypt.hash(password, 10);
      }
      await User.findByIdAndUpdate(existing.userId, { $set: userUpdate });
    }

    const updated = await Employee.findByIdAndUpdate(
      id,
      {
        $set: {
          name,
          phone: phoneValue,
          position: positionValue,
          joinedAt: joinedAtValue,
          baseSalary: baseSalaryValue,
          address,
          avatar,
          username,
          usernameNormalized,
          permissions: permissionsValue,
          dob: dobValue,
        },
      },
      { returnDocument: "after" }
    ).lean();

    if (!updated) {
      return NextResponse.json(
        { message: "Không tìm thấy nhân viên." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "Cập nhật thông tin nhân viên thành công.",
      item: serializeEmployee(updated),
    });
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      const firstError = Object.values(error.errors)[0];
      return NextResponse.json(
        { message: firstError?.message || "Dữ liệu cập nhật không hợp lệ." },
        { status: 400 }
      );
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: number }).code === 11000
    ) {
      return NextResponse.json(
        { message: "Số điện thoại hoặc tài khoản đăng nhập đã tồn tại." },
        { status: 409 }
      );
    }

    console.error("PUT /api/employees/[id] error:", error);
    return NextResponse.json(
      { message: "Không thể cập nhật nhân viên. Vui lòng thử lại." },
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
        { message: "ID nhân viên không hợp lệ." },
        { status: 400 }
      );
    }

    await connectDB();

    const existing = await Employee.findById(id).lean();
    if (!existing) {
      return NextResponse.json(
        { message: "Không tìm thấy nhân viên." },
        { status: 404 }
      );
    }

    if (existing.userId && existing.userId.toString() === session.user.id) {
      return NextResponse.json(
        { message: "Không thể xóa tài khoản đang đăng nhập." },
        { status: 400 }
      );
    }

    await EmployeeLeave.deleteMany({ employeeId: id });
    await SalaryTransaction.deleteMany({ employeeId: id })
    await Employee.findByIdAndDelete(id);
    if (existing.userId) {
      await User.findByIdAndDelete(existing.userId);
    }

    return NextResponse.json({
      message: "Đã xóa nhân viên khỏi hệ thống.",
    });
  } catch (error) {
    console.error("DELETE /api/employees/[id] error:", error);
    return NextResponse.json(
      { message: "Không thể xóa nhân viên. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}