import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { ParkingRecord } from "@/models/ParkingRecord";
import { Transaction } from "@/models/Transaction";
import { calcParkingDays } from "@/modules/quan-ly-bai-xe/services/parking.service";

const updateSchema = z.object({
  action: z.enum(["update", "checkout"]).default("update"),
  senderName: z.string().trim().min(1).max(120).optional(),
  licensePlate: z.string().trim().min(1).max(30).optional(),
  dailyPrice: z.coerce.number().min(1).optional(),
  checkInAt: z.string().optional(),
  finalAmount: z.coerce.number().min(0).optional(),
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

    const body = await request.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message ?? "Dữ liệu không hợp lệ." },
        { status: 400 }
      );
    }

    await connectDB();
    const userId = session.user.id;
    const dbSession = await mongoose.startSession();
    let resultPayload: Record<string, unknown> | null = null;

    await dbSession.withTransaction(async () => {
      const record = await ParkingRecord.findById(id).session(dbSession);
      if (!record) {
        throw new Error("NOT_FOUND");
      }

      if (parsed.data.action === "checkout") {
        const checkOutAt = new Date();
        const days = calcParkingDays(record.checkInAt, checkOutAt);
        const totalAmount =
          parsed.data.finalAmount !== undefined
            ? Math.round(parsed.data.finalAmount)
            : Math.round(days * record.dailyPrice);

        record.checkOutAt = checkOutAt;
        record.finalDays = days;
        record.finalAmount = totalAmount;
        record.status = "đã lấy";
        await record.save({ session: dbSession });

        await Transaction.findOneAndUpdate(
          { source: "parking", sourceId: record._id.toString() },
          {
            $set: {
              type: "thu",
              source: "parking",
              sourceId: record._id.toString(),
              amount: totalAmount,
              date: checkOutAt,
              note: `Thu tiền gửi xe ${record.licensePlate} - ${record.senderName} (${days} ngày)`,
              createdBy: userId,
            },
          },
          { upsert: true, new: true, session: dbSession }
        );

        resultPayload = {
          id: record._id.toString(),
          senderName: record.senderName,
          licensePlate: record.licensePlate,
          checkInAt: record.checkInAt.toISOString(),
          checkOutAt: record.checkOutAt.toISOString(),
          dailyPrice: record.dailyPrice,
          finalDays: record.finalDays,
          finalAmount: record.finalAmount,
          status: record.status,
        };
        return;
      }

      if (parsed.data.senderName !== undefined) {
        record.senderName = parsed.data.senderName;
      }
      if (parsed.data.licensePlate !== undefined) {
        record.licensePlate = parsed.data.licensePlate.toUpperCase();
      }
      if (parsed.data.dailyPrice !== undefined) {
        record.dailyPrice = parsed.data.dailyPrice;
      }
      if (parsed.data.checkInAt !== undefined) {
        record.checkInAt = new Date(parsed.data.checkInAt);
      }
      if (parsed.data.note !== undefined) {
        record.note = parsed.data.note;
      }

      if (record.status === "đã lấy" && record.checkOutAt) {
        const days = calcParkingDays(record.checkInAt, record.checkOutAt);
        record.finalDays = days;
        record.finalAmount = Math.round(days * record.dailyPrice);

        await Transaction.findOneAndUpdate(
          { source: "parking", sourceId: record._id.toString() },
          {
            $set: {
              amount: record.finalAmount,
              note: `Thu tiền gửi xe ${record.licensePlate} - ${record.senderName} (${days} ngày)`,
            },
          },
          { session: dbSession }
        );
      }

      await record.save({ session: dbSession });

      resultPayload = {
        id: record._id.toString(),
        senderName: record.senderName,
        licensePlate: record.licensePlate,
        checkInAt: record.checkInAt.toISOString(),
        checkOutAt: record.checkOutAt ? record.checkOutAt.toISOString() : undefined,
        dailyPrice: record.dailyPrice,
        finalDays: record.finalDays,
        finalAmount: record.finalAmount,
        note: record.note ?? "",
        status: record.status,
      };
    });

    await dbSession.endSession();
    return NextResponse.json(resultPayload);
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return NextResponse.json({ message: "Không tìm thấy xe." }, { status: 404 });
    }
    console.error("PUT /api/parking/[id] error:", error);
    return NextResponse.json(
      { message: "Không thể cập nhật thông tin xe." },
      { status: 500 }
    );
  }
}

export async function DELETE(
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
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ message: "ID không hợp lệ." }, { status: 400 });
    }

    await connectDB();
    const userId = session.user.id;
    const dbSession = await mongoose.startSession();

    await dbSession.withTransaction(async () => {
      const deleted = await ParkingRecord.findByIdAndDelete(id, {
        session: dbSession,
      });
      if (!deleted) {
        throw new Error("NOT_FOUND");
      }

      await Transaction.deleteOne(
        { source: "parking", sourceId: id },
        { session: dbSession }
      );
    });

    await dbSession.endSession();
    return NextResponse.json({ message: "Đã xoá thông tin xe." });
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") {
      return NextResponse.json({ message: "Không tìm thấy xe." }, { status: 404 });
    }
    console.error("DELETE /api/parking/[id] error:", error);
    return NextResponse.json(
      { message: "Không thể xoá thông tin xe." },
      { status: 500 }
    );
  }
}
