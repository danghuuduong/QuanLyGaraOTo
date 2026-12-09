import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { LOW_STOCK_THRESHOLD } from "@/lib/material-status";
import { Material } from "@/models/Material";
import { StockReceipt } from "@/models/StockReceipt";
import {
  findMaterialConflict,
  materialPayloadSchema,
  serializeMaterial,
} from "@/modules/kho/services/materials.service";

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
    const parsed = materialPayloadSchema.safeParse(body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return NextResponse.json(
        {
          message: firstIssue?.message || "Dữ liệu nhập kho không hợp lệ.",
          field: firstIssue?.path?.[0],
        },
        { status: 400 }
      );
    }

    const { name, code, quantity, importPrice, importedAt, note } = parsed.data;

    await connectDB();

    const conflict = await findMaterialConflict({ code, name });
    if (conflict) {
      return NextResponse.json(conflict, { status: 409 });
    }

    const importDate = new Date(importedAt);

    const createdMaterial = await Material.create({
      code,
      name,
      codeNormalized: code.toLowerCase(),
      nameNormalized: name.toLowerCase(),
      unit: "",
      stock: quantity,
      importPrice,
      minStock: LOW_STOCK_THRESHOLD,
      lastImportedAt: importDate,
      note,
    });

    await StockReceipt.create({
      materialId: createdMaterial._id,
      materialCode: createdMaterial.code,
      materialName: createdMaterial.name,
      quantity,
      importPrice,
      importedAt: importDate,
      note,
      createdBy: session.user.id,
    });

    return NextResponse.json(
      {
        message: "Tạo vật tư và lưu phiếu nhập thành công.",
        item: serializeMaterial(createdMaterial),
      },
      { status: 201 }
    );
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

    console.error("POST /api/materials/import error:", error);
    return NextResponse.json(
      { message: "Không thể lưu phiếu nhập kho. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}
