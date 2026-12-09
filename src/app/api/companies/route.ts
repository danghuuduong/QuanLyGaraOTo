import { NextResponse } from "next/server";
import { z } from "zod";
import { connectDB } from "@/lib/db";
import { Company } from "@/models/Company";
import { Customer } from "@/models/Customer";
import { RepairHistory } from "@/models/RepairHistory";

const updateCompanySchema = z.object({
  oldName: z.string().trim().min(1, "Thiếu tên công ty cũ"),
  name: z.string().trim().min(1, "Vui lòng nhập tên công ty").max(120),
  address: z.string().trim().max(255).optional().default(""),
  phone: z.string().trim().max(30).optional().default(""),
  representative: z.string().trim().max(120).optional().default(""),
});

const deleteCompanySchema = z.object({
  name: z.string().trim().min(1, "Thiếu tên công ty"),
});

export async function GET() {
  try {
    await connectDB();

    const [companyDocs, customerCompanies, driverCounts, companyRevenues] =
      await Promise.all([
        Company.find({}).lean(),
        Customer.distinct("companyName"),
        Customer.aggregate<{ _id: string; count: number }>([
          { $match: { companyName: { $exists: true, $ne: "" } } },
          { $group: { _id: "$companyName", count: { $sum: 1 } } },
        ]),
        RepairHistory.aggregate<{ _id: string; totalRevenue: number }>([
          { $match: { companyName: { $exists: true, $ne: "" } } },
          {
            $group: {
              _id: "$companyName",
              totalRevenue: { $sum: { $ifNull: ["$paidAmount", 0] } },
            },
          },
        ]),
      ]);

    const companyMap = new Map(
      companyDocs.map((doc) => [doc.name.trim(), doc])
    );
    const driverCountMap = new Map(
      driverCounts.map((item) => [item._id.trim(), item.count])
    );
    const revenueMap = new Map(
      companyRevenues.map((item) => [item._id.trim(), item.totalRevenue])
    );

    const allNames = Array.from(
      new Set([
        ...companyDocs.map((d) => d.name.trim()),
        ...customerCompanies.map((c) => (c || "").trim()).filter(Boolean),
      ])
    ).sort((a, b) => a.localeCompare(b, "vi"));

    const items = allNames.map((name) => {
      const doc = companyMap.get(name);
      return {
        companyName: name,
        address: doc?.address ?? "",
        totalRevenue: revenueMap.get(name) ?? 0,
        phone: doc?.phone ?? "",
        representative: doc?.representative ?? "",
        driverCount: driverCountMap.get(name) ?? 0,
      };
    });

    return NextResponse.json({ items });
  } catch (error) {
    console.error("GET /api/companies error:", error);
    return NextResponse.json(
      { message: "Không thể tải danh sách công ty." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    const parsed = updateCompanySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ." },
        { status: 400 }
      );
    }

    const { oldName, name, address, phone, representative } = parsed.data;

    await connectDB();

    if (oldName !== name) {
      const existingNew = await Company.findOne({ name }).lean();
      if (existingNew) {
        return NextResponse.json(
          { message: `Công ty "${name}" đã tồn tại.` },
          { status: 409 }
        );
      }
    }

    await Company.findOneAndUpdate(
      { name: oldName },
      { $set: { name, address, phone, representative } },
      { upsert: true, new: true }
    );

    if (oldName !== name) {
      await Promise.all([
        Customer.updateMany(
          { companyName: oldName },
          { $set: { companyName: name } }
        ),
        RepairHistory.updateMany(
          { companyName: oldName },
          { $set: { companyName: name } }
        ),
      ]);
    }

    return NextResponse.json({
      message: "Đã cập nhật thông tin công ty.",
    });
  } catch (error) {
    console.error("PATCH /api/companies error:", error);
    return NextResponse.json(
      { message: "Không thể cập nhật thông tin công ty." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const body = await request.json();
    const parsed = deleteCompanySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { message: parsed.error.issues[0]?.message || "Dữ liệu không hợp lệ." },
        { status: 400 }
      );
    }

    const { name } = parsed.data;

    await connectDB();

    await Promise.all([
      Company.deleteOne({ name }),
      Customer.updateMany(
        { companyName: name },
        { $set: { companyName: "" } }
      ),
      RepairHistory.updateMany(
        { companyName: name },
        { $set: { companyName: "" } }
      ),
    ]);

    return NextResponse.json({
      message: "Đã xóa công ty và đồng bộ dữ liệu liên quan.",
    });
  } catch (error) {
    console.error("DELETE /api/companies error:", error);
    return NextResponse.json(
      { message: "Không thể xóa công ty." },
      { status: 500 }
    );
  }
}
