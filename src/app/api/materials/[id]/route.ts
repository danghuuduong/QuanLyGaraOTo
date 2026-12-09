import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Material } from "@/models/Material";
import { StockReceipt } from "@/models/StockReceipt";
import {
  findMaterialConflict,
  materialPayloadSchema,
  serializeMaterial,
} from "@/modules/kho/services/materials.service";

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
        { message: "ID vật tư không hợp lệ." },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = materialPayloadSchema.safeParse(body);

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

    const { name, code, quantity, importPrice, importedAt, note } = parsed.data;

    await connectDB();

    const conflict = await findMaterialConflict({ code, name, excludeId: id });
    if (conflict) {
      return NextResponse.json(conflict, { status: 409 });
    }

    const updated = await Material.findByIdAndUpdate(
      id,
      {
        $set: {
          code,
          name,
          codeNormalized: code.toLowerCase(),
          nameNormalized: name.toLowerCase(),
          stock: quantity,
          importPrice,
          lastImportedAt: new Date(importedAt),
          note,
        },
      },
      { returnDocument: "after" }
    ).lean();

    if (!updated) {
      return NextResponse.json(
        { message: "Không tìm thấy vật tư trong kho." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "Cập nhật vật tư thành công.",
      item: serializeMaterial(updated),
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: number }).code === 11000
    ) {
      return NextResponse.json(
        { message: "Mã vật tư hoặc tên vật tư đã tồn tại trong kho." },
        { status: 409 }
      );
    }

    console.error("PUT /api/materials/[id] error:", error);
    return NextResponse.json(
      { message: "Không thể cập nhật vật tư. Vui lòng thử lại." },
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
        { message: "ID vật tư không hợp lệ." },
        { status: 400 }
      );
    }

    await connectDB();

    const deleted = await Material.findByIdAndDelete(id).lean();
    if (!deleted) {
      return NextResponse.json(
        { message: "Không tìm thấy vật tư trong kho." },
        { status: 404 }
      );
    }

    await StockReceipt.deleteMany({ materialId: deleted._id });

    return NextResponse.json({
      message: "Đã xóa vật tư khỏi kho.",
    });
  } catch (error) {
    console.error("DELETE /api/materials/[id] error:", error);
    return NextResponse.json(
      { message: "Không thể xóa vật tư. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}
