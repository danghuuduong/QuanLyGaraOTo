import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Customer } from "@/models/Customer";
import { RepairHistory } from "@/models/RepairHistory";
import { customerPayloadSchema } from "@/modules/khach-hang/services/customers.service";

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
        { message: "ID khách hàng không hợp lệ." },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = customerPayloadSchema.safeParse(body);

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

    const { name, plate, companyName } = parsed.data;
    const newCompany = companyName ?? "";

    await connectDB();

    const existingCustomer = await Customer.findById(id).lean();

    if (!existingCustomer) {
      return NextResponse.json(
        { message: "Không tìm thấy khách hàng." },
        { status: 404 }
      );
    }

    const existed = await Customer.findOne({
      _id: { $ne: id },
      name,
      plate,
    }).lean();

    if (existed) {
      return NextResponse.json(
        { message: `Khách hàng "${name}" với biển số "${plate}" đã tồn tại.` },
        { status: 409 }
      );
    }

    const oldName = existingCustomer.name;
    const oldPlate = existingCustomer.plate;
    const oldCompany = existingCustomer.companyName ?? "";

    const updated = await Customer.findByIdAndUpdate(
      id,
      { $set: { name, plate, companyName: newCompany } },
      { returnDocument: "after" }
    ).lean();

    if (!updated) {
      return NextResponse.json(
        { message: "Không tìm thấy khách hàng." },
        { status: 404 }
      );
    }

    if (
      oldName !== name ||
      oldPlate !== plate ||
      oldCompany !== newCompany
    ) {
      await RepairHistory.updateMany(
        {
          customerName: oldName,
          plate: oldPlate,
        },
        {
          $set: {
            customerName: name,
            plate,
            companyName: newCompany,
          },
        }
      );
    }

    return NextResponse.json({
      message: "Cập nhật khách hàng và lịch sử sửa chữa thành công.",
      id: updated._id.toString(),
    });
  } catch (error) {
    if (error instanceof mongoose.Error.ValidationError) {
      const firstError = Object.values(error.errors)[0];
      return NextResponse.json(
        { message: firstError?.message || "Dữ liệu cập nhật không hợp lệ." },
        { status: 400 }
      );
    }

    console.error("PUT /api/customers/[id] error:", error);

    return NextResponse.json(
      { message: "Không thể cập nhật khách hàng. Vui lòng thử lại." },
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
        { message: "ID khách hàng không hợp lệ." },
        { status: 400 }
      );
    }

    await connectDB();

    const deleted = await Customer.findByIdAndDelete(id).lean();

    if (!deleted) {
      return NextResponse.json(
        { message: "Không tìm thấy khách hàng." },
        { status: 404 }
      );
    }

    await RepairHistory.deleteMany({
      customerName: deleted.name,
      plate: deleted.plate,
    });

    return NextResponse.json({
      message: "Đã xóa khách hàng và lịch sử sửa chữa liên quan.",
    });
  } catch (error) {
    console.error("DELETE /api/customers/[id] error:", error);

    return NextResponse.json(
      { message: "Không thể xóa khách hàng. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}