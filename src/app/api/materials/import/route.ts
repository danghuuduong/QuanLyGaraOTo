import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { LOW_STOCK_THRESHOLD } from "@/lib/material-status";
import { Material } from "@/models/Material";
import { StockReceipt } from "@/models/StockReceipt";
import { Transaction } from "@/models/Transaction";
import {
  findMaterialConflict,
  materialPayloadSchema,
  serializeMaterial,
} from "@/modules/kho/services/materials.service";

const restockPayloadSchema = z.object({
  mode: z.literal("restock"),
  materialId: z.string().trim().min(1, "Vui lòng chọn vật tư"),
  quantity: z.coerce.number().int().min(1, "Số lượng phải lớn hơn 0"),
  importPrice: z.coerce.number().min(0, "Giá nhập không hợp lệ"),
  importedAt: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), "Ngày nhập không hợp lệ"),
  note: z.string().trim().max(500).optional().default(""),
});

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
    await connectDB();

    if (body?.mode === "restock") {
      const parsed = restockPayloadSchema.safeParse(body);
      if (!parsed.success) {
        const firstIssue = parsed.error.issues[0];
        return NextResponse.json(
          {
            message: firstIssue?.message || "Dữ liệu nhập thêm không hợp lệ.",
            field: firstIssue?.path?.[0],
          },
          { status: 400 }
        );
      }

      const { materialId, quantity, importPrice, importedAt, note } =
        parsed.data;

      if (!mongoose.Types.ObjectId.isValid(materialId)) {
        return NextResponse.json(
          { message: "ID vật tư không hợp lệ." },
          { status: 400 }
        );
      }

      const importDate = new Date(importedAt);
      const userId = session.user.id;
    const dbSession = await mongoose.startSession();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let updatedMaterial: any = null;

      await dbSession.withTransaction(async () => {
        updatedMaterial = await Material.findByIdAndUpdate(
          materialId,
          {
            $inc: { stock: quantity },
            $set: {
              importPrice,
              lastImportedAt: importDate,
            },
          },
          { returnDocument: "after", session: dbSession }
        ).lean();

        if (!updatedMaterial) {
          throw new Error("MATERIAL_NOT_FOUND");
        }

        const [receipt] = await StockReceipt.create(
          [
            {
              materialId: updatedMaterial._id,
              materialCode: updatedMaterial.code,
              materialName: updatedMaterial.name,
              quantity,
              importPrice,
              importedAt: importDate,
              note,
              createdBy: userId,
            },
          ],
          { session: dbSession }
        );

        await Transaction.create(
          [
            {
              type: "chi",
              source: "import_stock",
              sourceId: receipt._id.toString(),
              amount: quantity * importPrice,
              date: importDate,
              note: note || `Nhập thêm ${updatedMaterial.name} (${quantity})`,
              createdBy: userId,
            },
          ],
          { session: dbSession }
        );
      });

      await dbSession.endSession();

      return NextResponse.json(
        {
          message: "Nhập thêm vật tư thành công.",
          item: serializeMaterial(updatedMaterial!),
        },
        { status: 201 }
      );
    }

    // Default: mode === "create" (Tạo vật tư mới)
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
    const unit = typeof body?.unit === "string" ? body.unit.trim() : "";

    const conflict = await findMaterialConflict({ code, name });
    if (conflict) {
      return NextResponse.json(conflict, { status: 409 });
    }

    const importDate = new Date(importedAt);
    const userId = session.user.id;
    const dbSession = await mongoose.startSession();
    let createdDoc: Awaited<ReturnType<typeof Material.create>>[number] | null =
      null;

    await dbSession.withTransaction(async () => {
      const [createdMaterial] = await Material.create(
        [
          {
            code,
            name,
            codeNormalized: code.toLowerCase(),
            nameNormalized: name.toLowerCase(),
            unit,
            stock: quantity,
            importPrice,
            minStock: LOW_STOCK_THRESHOLD,
            lastImportedAt: importDate,
            note,
          },
        ],
        { session: dbSession }
      );
      createdDoc = createdMaterial;

      const [receipt] = await StockReceipt.create(
        [
          {
            materialId: createdMaterial._id,
            materialCode: createdMaterial.code,
            materialName: createdMaterial.name,
            quantity,
            importPrice,
            importedAt: importDate,
            note,
            createdBy: userId,
          },
        ],
        { session: dbSession }
      );

      await Transaction.create(
        [
          {
            type: "chi",
            source: "import_stock",
            sourceId: receipt._id.toString(),
            amount: quantity * importPrice,
            date: importDate,
            note: note || `Nhập kho ${createdMaterial.name} (${quantity})`,
            createdBy: userId,
          },
        ],
        { session: dbSession }
      );
    });

    await dbSession.endSession();

    return NextResponse.json(
      {
        message: "Tạo vật tư và lưu phiếu nhập thành công.",
        item: serializeMaterial(createdDoc!),
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof Error && error.message === "MATERIAL_NOT_FOUND") {
      return NextResponse.json(
        { message: "Không tìm thấy vật tư trong kho." },
        { status: 404 }
      );
    }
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
