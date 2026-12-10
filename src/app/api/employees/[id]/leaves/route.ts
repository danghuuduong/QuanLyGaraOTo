import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Employee } from "@/models/Employee";
import { EmployeeLeave } from "@/models/EmployeeLeave";

const createLeaveSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày không hợp lệ (YYYY-MM-DD)"),
  type: z.enum(["paid", "unpaid"]),
});

export async function GET(
  _request: Request,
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
      return NextResponse.json({ message: "ID nhân viên không hợp lệ." }, { status: 400 });
    }

    await connectDB();

    const docs = await EmployeeLeave.find({
      employeeId: new mongoose.Types.ObjectId(id),
    })
      .sort({ date: 1 })
      .lean();

    return NextResponse.json({
      items: docs.map((doc) => ({
        id: doc._id.toString(),
        employeeId: doc.employeeId.toString(),
        date: doc.date,
        year: doc.year,
        month: doc.month,
        type: doc.type,
      })),
    });
  } catch (error) {
    console.error("GET /api/employees/[id]/leaves error:", error);
    return NextResponse.json(
      { message: "Không thể tải danh sách nghỉ phép." },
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
      return NextResponse.json({ message: "ID nhân viên không hợp lệ." }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const parsed = createLeaveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ." },
        { status: 400 }
      );
    }

    await connectDB();

    const employee = await Employee.findById(id).lean();
    if (!employee) {
      return NextResponse.json({ message: "Không tìm thấy nhân viên." }, { status: 404 });
    }

    const { date, type } = parsed.data;
    const year = Number(date.slice(0, 4));
    const month = date.slice(0, 7);

    const existing = await EmployeeLeave.findOne({
      employeeId: new mongoose.Types.ObjectId(id),
      date,
    });

    if (type === "paid" && (!existing || existing.type !== "paid")) {
      const paidCount = await EmployeeLeave.countDocuments({
        employeeId: new mongoose.Types.ObjectId(id),
        year,
        type: "paid",
      });
      if (paidCount >= 3) {
        return NextResponse.json(
          { message: `Nhân viên đã hết 3 lượt nghỉ phép có lương trong năm ${year}.` },
          { status: 400 }
        );
      }
    }

    if (existing) {
      existing.type = type;
      await existing.save();
    } else {
      await EmployeeLeave.create({
        employeeId: new mongoose.Types.ObjectId(id),
        date,
        year,
        month,
        type,
        createdBy: session.user.id,
      });
    }

    return NextResponse.json({
      message:
        type === "paid"
          ? "Đã lưu nghỉ phép có lương."
          : "Đã lưu nghỉ phép không lương.",
    });
  } catch (error) {
    console.error("POST /api/employees/[id]/leaves error:", error);
    return NextResponse.json(
      { message: "Không thể lưu ngày nghỉ phép." },
      { status: 500 }
    );
  }
}

export async function DELETE(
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
      return NextResponse.json({ message: "ID nhân viên không hợp lệ." }, { status: 400 });
    }

    const url = new URL(request.url);
    const date = url.searchParams.get("date")?.trim() ?? "";
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ message: "Ngày không hợp lệ." }, { status: 400 });
    }

    await connectDB();

    await EmployeeLeave.findOneAndDelete({
      employeeId: new mongoose.Types.ObjectId(id),
      date,
    });

    return NextResponse.json({ message: "Đã huỷ ngày nghỉ phép." });
  } catch (error) {
    console.error("DELETE /api/employees/[id]/leaves error:", error);
    return NextResponse.json(
      { message: "Không thể huỷ ngày nghỉ phép." },
      { status: 500 }
    );
  }
}
