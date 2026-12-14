import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { RoleSetting } from "@/models/RoleSetting";

export async function GET() {
  try {
    const session = await getCurrentSession();
    if (!session?.user || session.user.role !== "admin") {
      return NextResponse.json(
        { message: "Bạn không có quyền truy cập." },
        { status: 403 }
      );
    }

    await connectDB();
    const docs = await RoleSetting.find({}).lean();
    const staffDoc = docs.find((d) => d.role === "staff");
    const moderatorDoc = docs.find((d) => d.role === "moderator");

    return NextResponse.json({
      staff: staffDoc?.permissions ?? [],
      moderator: moderatorDoc?.permissions ?? [],
    });
  } catch (error) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json(
      { message: "Không thể tải cài đặt phân quyền." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getCurrentSession();
    if (!session?.user || session.user.role !== "admin") {
      return NextResponse.json(
        { message: "Bạn không có quyền thực hiện thao tác này." },
        { status: 403 }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      role?: "staff" | "moderator";
      permissions?: unknown;
    } | null;

    const role = body?.role === "moderator" ? "moderator" : "staff";
    const permissions = Array.isArray(body?.permissions)
      ? body.permissions.filter((p): p is string => typeof p === "string")
      : [];

    await connectDB();
    await RoleSetting.findOneAndUpdate(
      { role },
      { $set: { role, permissions } },
      { upsert: true }
    );

    return NextResponse.json({
      message: "Đã lưu cài đặt phân quyền.",
      role,
      permissions,
    });
  } catch (error) {
    console.error("PUT /api/settings error:", error);
    return NextResponse.json(
      { message: "Không thể lưu cài đặt phân quyền." },
      { status: 500 }
    );
  }
}
