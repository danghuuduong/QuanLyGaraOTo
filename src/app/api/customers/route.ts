import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Customer } from "@/models/Customer";
import {
  customerPayloadSchema,
  queryCustomers,
} from "@/modules/khach-hang/services/customers.service";

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(200),
  company: z.string().max(120).optional().default(""),
  search: z.string().max(100).optional().default(""),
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
      pageSize: searchParams.get("pageSize") ?? 200,
      company: searchParams.get("company") ?? "",
      search: searchParams.get("search") ?? "",
    });

    if (!parsed.success) {
      return NextResponse.json(
        { message: "Tham số truy vấn khách hàng không hợp lệ." },
        { status: 400 }
      );
    }

    const result = await queryCustomers(parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    console.error("GET /api/customers error:", error);
    return NextResponse.json(
      { message: "Không thể tải danh sách khách hàng." },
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
    const parsed = customerPayloadSchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          message: firstIssue?.message || "Dữ liệu khách hàng không hợp lệ.",
          field: firstIssue?.path?.[0],
        },
        { status: 400 }
      );
    }

    const { name, plate, companyName } = parsed.data;

    await connectDB();

    const existed = await Customer.findOne({ name, plate }).lean();
    if (existed) {
      return NextResponse.json({
        message: "Khách hàng đã tồn tại.",
        id: existed._id.toString(),
      });
    }

    const created = await Customer.create({ name, plate, companyName });

    return NextResponse.json(
      { message: "Thêm khách hàng thành công.", id: created._id.toString() },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      const firstError = Object.values(error.errors)[0];
      return NextResponse.json(
        { message: firstError?.message || "Dữ liệu khách hàng không hợp lệ." },
        { status: 400 }
      );
    }

    console.error("POST /api/customers error:", error);
    return NextResponse.json(
      { message: "Không thể thêm khách hàng. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}
