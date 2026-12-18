import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { ParkingRecord } from "@/models/ParkingRecord";
import { Transaction } from "@/models/Transaction";
import { queryParkingRecords } from "@/modules/quan-ly-bai-xe/services/parking.service";

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(10),
  status: z.enum(["all", "đang gửi", "đã lấy"]).default("all"),
  search: z.string().max(100).optional().default(""),
});

const createSchema = z.object({
  senderName: z.string().trim().min(1, "Vui lòng nhập tên người gửi").max(120),
  licensePlate: z.string().trim().min(1, "Vui lòng nhập biển số").max(30),
  dailyPrice: z.coerce.number().min(1, "Giá/ngày phải lớn hơn 0"),
  checkInAt: z.string().optional(),
  note: z.string().trim().max(500).optional().default(""),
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
    });

    if (!parsed.success) {
      return NextResponse.json(
        { message: "Tham số truy vấn không hợp lệ." },
        { status: 400 }
      );
    }

    const result = await queryParkingRecords(parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    console.error("GET /api/parking error:", error);
    return NextResponse.json(
      { message: "Không thể tải danh sách bãi xe." },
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

    const body = await request.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ." },
        { status: 400 }
      );
    }

    await connectDB();

    const created = await ParkingRecord.create({
      senderName: parsed.data.senderName,
      licensePlate: parsed.data.licensePlate.toUpperCase(),
      dailyPrice: parsed.data.dailyPrice,
      checkInAt: parsed.data.checkInAt ? new Date(parsed.data.checkInAt) : new Date(),
      note: parsed.data.note,
      status: "đang gửi",
    });

    return NextResponse.json(
      {
        id: created._id.toString(),
        senderName: created.senderName,
        licensePlate: created.licensePlate,
        checkInAt: created.checkInAt.toISOString(),
        dailyPrice: created.dailyPrice,
        note: created.note,
        status: created.status,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/parking error:", error);
    return NextResponse.json(
      { message: "Không thể thêm xe vào bãi." },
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
      ? (body.ids as unknown[]).filter(
          (id): id is string =>
            typeof id === "string" && mongoose.Types.ObjectId.isValid(id)
        )
      : [];

    if (ids.length === 0) {
      return NextResponse.json(
        { message: "Vui lòng chọn ít nhất một xe để xoá." },
        { status: 400 }
      );
    }

    await connectDB();
    const dbSession = await mongoose.startSession();

    await dbSession.withTransaction(async () => {
      await ParkingRecord.deleteMany(
        { _id: { $in: ids } },
        { session: dbSession }
      );
      await Transaction.deleteMany(
        { source: "parking", sourceId: { $in: ids } },
        { session: dbSession }
      );
    });

    await dbSession.endSession();
    return NextResponse.json({ message: `Đã xoá ${ids.length} xe.` });
  } catch (error) {
    console.error("DELETE /api/parking error:", error);
    return NextResponse.json(
      { message: "Không thể xoá danh sách xe." },
      { status: 500 }
    );
  }
}
