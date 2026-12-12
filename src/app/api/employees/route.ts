import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { EMPLOYEE_POSITION_LABELS } from "@/lib/employee-positions";
import { Employee } from "@/models/Employee";
import { User } from "@/models/User";
import {
  createEmployeeSchema,
  findEmployeeConflict,
  queryEmployees,
  serializeEmployee,
} from "@/modules/nhan-vien/services/employees.service";

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  position: z.string().max(60).optional().default("all"),
  search: z.string().max(100).optional().default(""),
  month: z.string().max(20).optional().default(""),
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
      position: searchParams.get("position") ?? "all",
      search: searchParams.get("search") ?? "",
      month: searchParams.get("month") ?? "",
    });

    if (!parsed.success) {
      return NextResponse.json(
        { message: "Tham số truy vấn nhân viên không hợp lệ." },
        { status: 400 }
      );
    }

    const result = await queryEmployees(parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    console.error("GET /api/employees error:", error);
    return NextResponse.json(
      { message: "Không thể tải danh sách nhân viên." },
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
    const parsed = createEmployeeSchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          message: firstIssue?.message || "Dữ liệu nhân viên không hợp lệ.",
          field: firstIssue?.path?.[0],
        },
        { status: 400 }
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
    } = parsed.data;

    await connectDB();

    const usernameNormalized = username?.toLowerCase() || `emp_${Date.now().toString().slice(-6)}`;
    const passwordHash = password ? await bcrypt.hash(password, 10) : '';

    const conflict = await findEmployeeConflict({ phone, username: usernameNormalized });
    if (conflict) {
      return NextResponse.json(conflict, { status: 409 });
    }

    const createdUser = await User.create({
      name,
      email: usernameNormalized,
      phone,
      address,
      dob: new Date(values.dob),  // THÊM: lưu dob vào User
      passwordHash,
      role: position === "quan_ly" ? "admin" : "staff",
      roleLabel: EMPLOYEE_POSITION_LABELS[position],
      isActive: true,
    });

    try {
      const createdEmployee = await Employee.create({
        name,
        phone,
        position,
        baseSalary,
        address,
        avatar,
        username,
        usernameNormalized,
        userId: createdUser._id,
        isActive: true,
        dob: new Date(values.dob),  // THÊM: lưu dob vào Employee
      });

      return NextResponse.json(
        {
          message: "Thêm nhân viên thành công.",
          item: serializeEmployee(createdEmployee),
        },
        { status: 201 }
      );
    } catch (createError) {
      await User.findByIdAndDelete(createdUser._id);
      throw createError;
    }
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      const firstError = Object.values(error.errors)[0];
      return NextResponse.json(
        { message: firstError?.message || "Dữ liệu nhân viên không hợp lệ." },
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

    console.error("POST /api/employees error:", error);
    return NextResponse.json(
      { message: "Không thể thêm nhân viên. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}
