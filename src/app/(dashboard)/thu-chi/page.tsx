import { redirect } from "next/navigation";
import { getCurrentSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { Transaction } from "@/models/Transaction";
import { ThuChiPageClient } from "@/modules/thu-chi/components/ThuChiPageClient";

export const dynamic = "force-dynamic";

export default async function ThuChiPage() {
  const session = await getCurrentSession();
  const userPermissions = (session?.user as { permissions?: string[] } | undefined)?.permissions;
  if (!hasPermission(session?.user?.role, "thu-chi:view", userPermissions)) {
    redirect("/");
  }

  await connectDB();

  const filter: Record<string, unknown> = {};
  if (session?.user?.role !== "admin") {
    filter.source = "other";
  }

  const pageSize = 10;
  const [docs, total, totalsAgg] = await Promise.all([
    Transaction.find(filter)
      .populate("createdBy", "name email")
      .sort({ date: -1, createdAt: -1 })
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

  const initialData = {
    items: docs.map((doc) => ({
      id: doc._id.toString(),
      type: doc.type,
      source: doc.source,
      sourceId: doc.sourceId,
      amount: doc.amount,
      date: doc.date.toISOString(),
      note: doc.note ?? "",
      createdByName:
        (doc.createdBy as { name?: string; email?: string } | null)?.name ||
        (doc.createdBy as { email?: string } | null)?.email ||
        "",
      createdAt: doc.createdAt.toISOString(),
    })),
    total,
    summary: {
      totalThu,
      totalChi,
      net: totalThu - totalChi,
    },
  };

  return <ThuChiPageClient initialData={initialData} />;
}
