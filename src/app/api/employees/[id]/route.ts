import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { EMPLOYEE_POSITION_LABELS } from "@/lib/employee-positions";
import { Employee } from "@/models/Employee";
import { User } from "@/models/User";
import {
  findEmployeeConflict,
  serializeEmployee,
  updateEmployeeSchema,
} from "@/modules/nhan-vien/services/employees.service";

interface RouteContext {
  params: Promise<{ id: string }>;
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

    const conflict = await findEmployeeConflict({
      phone,
      username,
      excludeEmployeeId: id,
      excludeUserId: existing.userId?.toString(),
    });
    if (conflict) {
      return NextResponse.json(conflict, { status: 409 });
    }

    const usernameNormalized = username.toLowerCase();

    if (existing.userId) {
      const userUpdate: Record<string, unknown> = {
        name,
        email: usernameNormalized,
        phone,
        address,
        dob: new Date(dob),  // THÊM: update dob cho User
        role: position === "quan_ly" ? "admin" : "staff",
        roleLabel: EMPLOYEE_POSITION_LABELS[position],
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
          phone,
          position,
          joinedAt: new Date(joinedAt),
          baseSalary,
          address,
          avatar,
          username,
          usernameNormalized,
          dob: new Date(dob),  // THÊM: update dob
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
