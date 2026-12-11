import { NextResponse } from "next/server";
import dayjs from "dayjs";
import { getCurrentSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Customer } from "@/models/Customer";
import { Material } from "@/models/Material";
import { Transaction } from "@/models/Transaction";

function calcPercentChange(current: number, previous: number): number | null {
  if (previous === 0) {
    return current === 0 ? 0 : null;
  }
  return Math.round(((current - previous) / Math.abs(previous)) * 100);
}

export async function GET(request: Request) {
  try {
    const session = await getCurrentSession();
    if (!session?.user) {
      return NextResponse.json(
        { message: "Bạn cần đăng nhập để thực hiện thao tác này." },
        { status: 401 }
      );
    }

    await connectDB();

    const url = new URL(request.url);
    const period = (url.searchParams.get("period") || "month") as "month" | "year" | "all";
    const now = dayjs();

    let startDate: Date | null = null;
    let endDate: Date | null = null;
    let prevStartDate: Date | null = null;
    let prevEndDate: Date | null = null;

    if (period === "month") {
      const m = url.searchParams.get("month") || now.format("YYYY-MM");
      const target = dayjs(`${m}-01`);
      startDate = target.startOf("month").toDate();
      endDate = target.endOf("month").toDate();
      const prev = target.subtract(1, "month");
      prevStartDate = prev.startOf("month").toDate();
      prevEndDate = prev.endOf("month").toDate();
    } else if (period === "year") {
      const y = Number(url.searchParams.get("year") || now.year());
      const target = dayjs(`${y}-01-01`);
      startDate = target.startOf("year").toDate();
      endDate = target.endOf("year").toDate();
      const prev = target.subtract(1, "year");
      prevStartDate = prev.startOf("year").toDate();
      prevEndDate = prev.endOf("year").toDate();
    }

    const [transactions, lowStockCount, customerCount] = await Promise.all([
      Transaction.find({}, { type: 1, source: 1, amount: 1, date: 1 }).lean(),
      Material.countDocuments({ stock: { $lte: 5 } }),
      Customer.countDocuments({}),
    ]);

    const inRange = (d: Date, s: Date | null, e: Date | null) => {
      if (!s || !e) return true;
      const t = d.getTime();
      return t >= s.getTime() && t <= e.getTime();
    };

    // Current period
    let repairRevenue = 0;
    let repairCount = 0;
    let salaryExpense = 0;
    let advanceExpense = 0;
    let stockExpense = 0;

    for (const tx of transactions) {
      if (!inRange(new Date(tx.date), startDate, endDate)) continue;
      if (tx.type === "thu") {
        repairRevenue += tx.amount ?? 0;
        if (tx.source === "repair") {
          repairCount += 1;
        }
      } else if (tx.type === "chi") {
        if (tx.source === "salary") {
          salaryExpense += tx.amount ?? 0;
        } else if (tx.source === "advance") {
          advanceExpense += tx.amount ?? 0;
        } else if (tx.source === "import_stock") {
          stockExpense += tx.amount ?? 0;
        }
      }
    }

    const totalRevenue = repairRevenue;
    const totalExpense = salaryExpense + advanceExpense + stockExpense;
    const profit = totalRevenue - totalExpense;

    // Previous period (for % comparison)
    let prevRevenue = 0;
    let prevExpense = 0;
    if (prevStartDate && prevEndDate) {
      for (const tx of transactions) {
        if (!inRange(new Date(tx.date), prevStartDate, prevEndDate)) continue;
        if (tx.type === "thu") {
          prevRevenue += tx.amount ?? 0;
        } else if (tx.type === "chi") {
          prevExpense += tx.amount ?? 0;
        }
      }
    }
    const prevProfit = prevRevenue - prevExpense;

    // Chart data: last 6 months
    const chartData: { label: string; revenue: number; expense: number }[] = [];
    const anchor = startDate ? dayjs(startDate) : now;
    for (let i = 5; i >= 0; i--) {
      const m = anchor.subtract(i, "month");
      const mStart = m.startOf("month").toDate();
      const mEnd = m.endOf("month").toDate();

      let mRev = 0;
      let mExp = 0;
      for (const tx of transactions) {
        if (!inRange(new Date(tx.date), mStart, mEnd)) continue;
        if (tx.type === "thu") {
          mRev += tx.amount ?? 0;
        } else if (tx.type === "chi") {
          mExp += tx.amount ?? 0;
        }
      }

      chartData.push({
        label: `T${m.month() + 1}`,
        revenue: mRev,
        expense: mExp,
      });
    }

    return NextResponse.json({
      period,
      totalRevenue,
      totalExpense,
      profit,
      revenueChangePct:
        period === "all" ? null : calcPercentChange(totalRevenue, prevRevenue),
      expenseChangePct:
        period === "all" ? null : calcPercentChange(totalExpense, prevExpense),
      profitChangePct:
        period === "all" ? null : calcPercentChange(profit, prevProfit),
      revenueBySource: [
        { label: "Sửa chữa", amount: repairRevenue },
        { label: "Xe nhà (container, tài xế)", amount: 0 },
        { label: "Mua bán xe", amount: 0 },
      ],
      expenseByType: [
        { label: "Lương", amount: salaryExpense },
        { label: "Nhập kho", amount: stockExpense },
        { label: "Tiền ứng", amount: advanceExpense },
        { label: "Chi khác", amount: 0 },
      ],
      chartData,
      alerts: {
        expiringInspection: 0,
        lowStockCount,
        repairCount,
        customerCount,
      },
    });
  } catch (error) {
    console.error("GET /api/overview error:", error);
    return NextResponse.json(
      { message: "Không thể tải dữ liệu tổng quan." },
      { status: 500 }
    );
  }
}
