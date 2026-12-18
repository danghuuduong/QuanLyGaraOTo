import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Transaction } from "@/models/Transaction";
import { User } from "@/models/User";

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  type: z.enum(["all", "thu", "chi"]).default("all"),
  source: z.string().trim().optional().default(""),
  search: z.string().trim().max(100).optional().default(""),
  creator: z.string().trim().max(100).optional().default(""),
  from: z.string().optional().default(""),
  to: z.string().optional().default(""),
});

const upsertSchema = z.object({
  type: z.enum(["thu", "chi"]),
  source: z.string().trim().min(1, "Thiếu nguồn giao dịch (source)"),
  sourceId: z.string().trim().min(1, "Thiếu ID gốc (sourceId)"),
  amount: z.coerce.number().min(0, "Số tiền không hợp lệ"),
  date: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), "Ngày không hợp lệ"),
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
      pageSize: searchParams.get("pageSize") ?? 20,
      type: searchParams.get("type") ?? "all",
      source: searchParams.get("source") ?? "",
      search: searchParams.get("search") ?? "",
      creator: searchParams.get("creator") ?? "",
      from: searchParams.get("from") ?? "",
      to: searchParams.get("to") ?? "",
    });

    if (!parsed.success) {
      return NextResponse.json(
        { message: "Tham số truy vấn thu chi không hợp lệ." },
        { status: 400 }
      );
    }

    await connectDB();

    const { page, pageSize, type, source, search, creator, from, to } = parsed.data;
    const filter: Record<string, unknown> = {};

    if (type !== "all") filter.type = type;
    if (session.user.role !== "admin") {
      filter.source = "other";
    } else if (source) {
      filter.source = source;
    }
    if (search) {
      const regex = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = [{ note: regex }, { sourceId: regex }];
    }
    if (creator) {
      const creatorRegex = new RegExp(
        creator.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
        "i"
      );
      const matchedUsers = await User.find({
        $or: [{ name: creatorRegex }, { email: creatorRegex }],
      })
        .select("_id")
        .lean();
      filter.createdBy = { $in: matchedUsers.map((u) => u._id) };
    }
    if (from || to) {
      const dateRange: Record<string, Date> = {};
      if (from && !Number.isNaN(Date.parse(from))) {
        dateRange.$gte = new Date(from);
      }
      if (to && !Number.isNaN(Date.parse(to))) {
        dateRange.$lte = new Date(to);
      }
      if (Object.keys(dateRange).length > 0) {
        filter.date = dateRange;
      }
    }

    const skip = (page - 1) * pageSize;
    const [docs, total, totalsAgg] = await Promise.all([
      Transaction.find(filter)
        .populate("createdBy", "name email")
        .sort({ date: -1, createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .lean(),
      Transaction.countDocuments(filter),
      Transaction.aggregate<{ _id: "thu" | "chi"; total: number }>([
        { $match: filter },
        { $group: { _id: "$type", total: { $sum: "$amount" } } },
      ]),
    ]);

    let totalThu = 0;
    let totalChi = 0;
    for (const row of totalsAgg) {
      if (row._id === "thu") totalThu = row.total;
      else if (row._id === "chi") totalChi = row.total;
    }

    return NextResponse.json({
      items: docs.map((doc) => ({
        id: doc._id.toString(),
        type: doc.type,
        source: doc.source,
        sourceId: doc.sourceId,
        amount: doc.amount,
        date: doc.date.toISOString(),
        note: doc.note ?? "",
        createdBy: doc.createdBy?.toString() ?? "",
        createdByName:
          (doc.createdBy as { name?: string; email?: string } | null)?.name ||
          (doc.createdBy as { email?: string } | null)?.email ||
          "",
        createdAt: doc.createdAt.toISOString(),
      })),
      total,
      page,
      pageSize,
      summary: {
        totalThu,
        totalChi,
        net: totalThu - totalChi,
      },
    });
  } catch (error) {
    console.error("GET /api/transactions error:", error);
    return NextResponse.json(
      { message: "Không thể tải danh sách thu chi." },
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
    const parsed = upsertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ." },
        { status: 400 }
      );
    }

    await connectDB();

    const { type, source, sourceId, amount, date, note } = parsed.data;
    const doc = await Transaction.findOneAndUpdate(
      { source, sourceId },
      {
        $set: {
          type,
          amount,
          date: new Date(date),
          note,
          createdBy: session.user.id,
        },
      },
      { upsert: true, returnDocument: "after" }
    ).lean();

    return NextResponse.json({
      message: "Lưu giao dịch thu chi thành công.",
      item: {
        id: doc!._id.toString(),
        type: doc!.type,
        source: doc!.source,
        sourceId: doc!.sourceId,
        amount: doc!.amount,
        date: doc!.date.toISOString(),
        note: doc!.note ?? "",
      },
    });
  } catch (error) {
    console.error("POST /api/transactions error:", error);
    return NextResponse.json(
      { message: "Không thể lưu giao dịch thu chi." },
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
      ? body.ids.filter(
          (id: unknown): id is string =>
            typeof id === "string" && mongoose.Types.ObjectId.isValid(id)
        )
      : [];

    if (ids.length === 0) {
      return NextResponse.json(
        { message: "Vui lòng chọn ít nhất một giao dịch để xóa." },
        { status: 400 }
      );
    }

    await connectDB();
    const result = await Transaction.deleteMany({ _id: { $in: ids } });

    return NextResponse.json({
      message: `Đã xóa ${result.deletedCount} giao dịch.`,
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    console.error("DELETE /api/transactions error:", error);
    return NextResponse.json(
      { message: "Không thể xóa giao dịch. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}
