import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession } from "@/lib/auth";
import { queryMaterials } from "@/modules/kho/services/materials.service";

const querySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  tab: z.enum(["all", "in_stock", "low_stock", "out_of_stock"]).default("all"),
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
      pageSize: searchParams.get("pageSize") ?? 10,
      tab: searchParams.get("tab") ?? "all",
      search: searchParams.get("search") ?? "",
    });

    if (!parsed.success) {
      return NextResponse.json(
        { message: "Tham số truy vấn không hợp lệ." },
        { status: 400 }
      );
    }

    const result = await queryMaterials(parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    console.error("GET /api/materials error:", error);
    return NextResponse.json(
      { message: "Không thể tải danh sách vật tư." },
      { status: 500 }
    );
  }
}
