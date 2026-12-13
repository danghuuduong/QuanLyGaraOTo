
"use client";

import { App, Card, Select, Spin, Tooltip } from "antd";
import {
  ArrowDown,
  ArrowUp,
  ClipboardCheck,
  History,
  Package,
  Users,
  Wallet,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { formatCurrencyVND } from "@/lib/format";

type PeriodType = "month" | "year" | "all";

interface OverviewData {
  period: PeriodType;
  totalRevenue: number;
  totalExpense: number;
  profit: number;
  revenueChangePct: number | null;
  expenseChangePct: number | null;
  profitChangePct: number | null;
  revenueBySource: { label: string; amount: number }[];
  expenseByType: { label: string; amount: number }[];
  chartData: { label: string; revenue: number; expense: number }[];
  alerts: {
    expiringInspection: number;
    lowStockCount: number;
    repairCount: number;
    customerCount: number;
  };
}


function PercentBadge({
  pct,
  positiveIsGood = true,
}: {
  pct: number | null;
  positiveIsGood?: boolean;
}) {
  if (pct === null) return null;

  const isPositive = pct >= 0;
  const isGood = positiveIsGood ? isPositive : !isPositive;

  return (
    <span
      className={`inline-flex items-center rounded px-1.5 py-0.5 text-xs font-semibold ${isGood
        ? "bg-emerald-50 text-emerald-700"
        : "bg-red-50 text-red-600"
        }`}
    >
      {isPositive ? "+" : ""}
      {pct}%
    </span>
  );
}

export function OverviewPageClient() {
  const { message } = App.useApp();

  const currentDate = new Date();

  const [selectedMonth, setSelectedMonth] = useState<number | undefined>(
    undefined
  );

  const [selectedYear, setSelectedYear] = useState<number | undefined>(
    currentDate.getFullYear()
  );

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<OverviewData | null>(null);

  // Danh sách tháng
  const monthOptions = useMemo(
    () =>
      Array.from({ length: 12 }, (_, index) => ({
        label: `Tháng ${index + 1}`,
        value: index + 1,
      })),
    []
  );

  // Danh sách năm
  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();

    return [currentYear - 2, currentYear - 1, currentYear, currentYear + 1].map(
      (year) => ({
        label: `Năm ${year}`,
        value: year,
      })
    );
  }, []);

  // Xác định chế độ lọc
  const showAll = selectedMonth === undefined && selectedYear === undefined;

  const fetchOverview = useCallback(async () => {
    setLoading(true);

    try {
      const params = new URLSearchParams();

      if (selectedMonth !== undefined && selectedYear !== undefined) {
        // Có cả tháng và năm: lọc theo tháng
        params.set("period", "month");

        params.set(
          "month",
          `${selectedYear}-${String(selectedMonth).padStart(2, "0")}`
        );
      } else if (selectedYear !== undefined) {
        // Chỉ có năm: lọc theo năm
        params.set("period", "year");
        params.set("year", String(selectedYear));
      } else {
        // Không chọn tháng và năm: toàn bộ dữ liệu
        params.set("period", "all");
      }

      const res = await fetch(`/api/overview?${params.toString()}`, {
        cache: "no-store",
      });

      const json = (await res.json()) as OverviewData & {
        message?: string;
      };

      if (!res.ok) {
        message.error(
          json.message || "Không thể tải dữ liệu tổng quan."
        );
        return;
      }

      setData(json);
    } catch {
      message.error("Lỗi kết nối máy chủ khi tải tổng quan.");
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedYear, message]);

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  // Giá trị lớn nhất của biểu đồ
  const maxChartVal = useMemo(() => {
    if (!data?.chartData?.length) return 1;

    return Math.max(
      1,
      ...data.chartData.flatMap((item) => [
        item.revenue,
        item.expense,
      ])
    );
  }, [data]);

  // Giá trị lớn nhất của nguồn thu
  const maxRevenueSource = useMemo(() => {
    if (!data?.revenueBySource?.length) return 1;

    return Math.max(
      1,
      ...data.revenueBySource.map((item) => item.amount)
    );
  }, [data]);

  // Giá trị lớn nhất của loại chi
  const maxExpenseType = useMemo(() => {
    if (!data?.expenseByType?.length) return 1;

    return Math.max(
      1,
      ...data.expenseByType.map((item) => item.amount)
    );
  }, [data]);

  return (
    <Card>
      <div className="space-y-5">

        {/* Bộ lọc thời gian */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-b border-gray-200 pb-3">

          {/* Chọn tháng */}
          <Select
            size="small"
            allowClear
            value={selectedMonth}
            onChange={(value) => setSelectedMonth(value)}
            options={monthOptions}
            placeholder="Tháng"
            className="w-28"
          />

          {/* Chọn năm */}
          <Select
            size="small"
            allowClear
            value={selectedYear}
            onChange={(value) => {
              setSelectedYear(value);

              // Nếu xóa năm thì xóa luôn tháng
              // để chuyển về chế độ Toàn bộ
              if (value === undefined) {
                setSelectedMonth(undefined);
              }
            }}
            options={yearOptions}
            placeholder="Năm"
            className="w-28"
          />

          {/* Nút Toàn bộ */}
          <button
            type="button"
            onClick={() => {
              setSelectedMonth(undefined);
              setSelectedYear(undefined);
            }}
            className={`h-6 rounded-md px-2.5 text-xs font-medium transition-colors ${showAll
              ? "bg-[#F25C05] text-white"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
          >
            Toàn bộ
          </button>
        </div>

        <Spin spinning={loading}>
          <div className="space-y-5">

            {/* Hàng 1: Biểu đồ Thu - Chi + Nguồn thu / Chi theo loại */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">

              {/* Biểu đồ */}
              <div className="flex flex-col justify-between rounded-xl border
               border-gray-200 bg-white p-5 lg:col-span-8">

                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-medium text-gray-500">
                      {showAll
                        ? "Thu - chi toàn bộ"
                        : selectedMonth !== undefined && selectedYear !== undefined
                          ? `Thu - chi theo tuần (T${selectedMonth}/${selectedYear})`
                          : `Thu - chi theo tháng (${selectedYear})`}
                    </div>

                    <div className="mt-1 flex items-center gap-2.5">
                      <span className="text-base font-bold tabular-nums text-gray-900 sm:text-2xl">
                        Lợi nhuận{" "}
                        {formatCurrencyVND(data?.profit ?? 0)}
                      </span>

                      <PercentBadge
                        pct={data?.profitChangePct ?? null}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-xs text-gray-600">
                    <span className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#FDE4D2]" />
                      Chi
                    </span>

                    <span className="flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#F25C05]" />
                      Thu
                    </span>
                  </div>
                </div>

                <div className="mt-8 flex h-52 w-full min-w-0 items-end justify-start gap-1 overflow-x-auto px-1 pb-1 sm:justify-around sm:gap-3 sm:px-2">
                  {(data?.chartData ?? []).map((item, idx) => {
                    const expHeight = Math.max(
                      8,
                      Math.round(
                        (item.expense / maxChartVal) * 165
                      )
                    );

                    const revHeight = Math.max(
                      8,
                      Math.round(
                        (item.revenue / maxChartVal) * 165
                      )
                    );

                    const isLast =
                      idx === (data?.chartData.length ?? 0) - 1;

                    return (
                      <Tooltip
                        key={item.label}
                        title={
                          <div className="text-xs">
                            <div>
                              Chi: {formatCurrencyVND(item.expense)}
                            </div>
                            <div>
                              Thu: {formatCurrencyVND(item.revenue)}
                            </div>
                          </div>
                        }
                      >
                        <div className="flex flex-1 flex-col items-center gap-2">
                          <div className="flex items-end gap-1.5">
                            <div
                              style={{ height: `${expHeight}px` }}
                              className="w-5 rounded-t-md bg-[#FDE4D2] transition-all sm:w-6"
                            />

                            <div
                              style={{ height: `${revHeight}px` }}
                              className="w-5 rounded-t-md bg-[#F25C05] transition-all sm:w-6"
                            />
                          </div>

                          <span
                            className={`text-xs ${isLast
                              ? "font-semibold text-gray-900"
                              : "text-gray-400"
                              }`}
                          >
                            {item.label}
                          </span>
                        </div>
                      </Tooltip>
                    );
                  })}
                </div>
              </div>

              {/* Cột phải: Thu theo nguồn & Chi theo loại */}
              <div className="flex flex-col gap-4 lg:col-span-4">

                {/* Thu theo nguồn */}
                <div className="rounded-xl border border-gray-200 bg-white p-5">
                  <h3 className="mb-3.5 text-sm font-semibold text-gray-900">
                    Thu theo nguồn
                  </h3>

                  <div className="space-y-3">
                    {(data?.revenueBySource ?? []).map((item) => {
                      const pct =
                        item.amount > 0
                          ? Math.max(
                            6,
                            Math.round(
                              (item.amount / maxRevenueSource) * 100
                            )
                          )
                          : 0;

                      return (
                        <div key={item.label} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-gray-600">
                              {item.label}
                            </span>

                            <span className="font-semibold tabular-nums text-gray-900">
                              {item.amount > 0
                                ? formatCurrencyVND(item.amount)
                                : "Chưa có"}
                            </span>
                          </div>

                          <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
                            <div
                              style={{ width: `${pct}%` }}
                              className="h-full rounded-full bg-[#F25C05]"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Chi theo loại */}
                <div className="rounded-xl border border-gray-200 bg-white p-5">
                  <h3 className="mb-3.5 text-sm font-semibold text-gray-900">
                    Chi theo loại
                  </h3>

                  <div className="space-y-3">
                    {(data?.expenseByType ?? []).map((item) => {
                      const pct =
                        item.amount > 0
                          ? Math.max(
                            6,
                            Math.round(
                              (item.amount / maxExpenseType) * 100
                            )
                          )
                          : 0;

                      return (
                        <div key={item.label} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-gray-600">
                              {item.label}
                            </span>

                            <span className="font-semibold tabular-nums text-gray-900">
                              {formatCurrencyVND(item.amount)}
                            </span>
                          </div>

                          <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
                            <div
                              style={{ width: `${pct}%` }}
                              className="h-full rounded-full bg-blue-600"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Hàng 2: 3 Card Tổng thu, Tổng chi, Lợi nhuận */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">

              {/* Tổng thu */}
              <div className="rounded-xl border border-gray-200 bg-white p-4">
                <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500">
                  <ArrowUp className="h-3.5 w-3.5 text-emerald-600" />
                  Tổng thu
                </div>

                <div className="mt-2 flex items-center gap-2">
                  <span className="text-xl font-bold tabular-nums text-gray-900">
                    {formatCurrencyVND(data?.totalRevenue ?? 0)}
                  </span>

                  <PercentBadge
                    pct={data?.revenueChangePct ?? null}
                  />
                </div>
              </div>

              {/* Tổng chi */}
              <div className="rounded-xl border border-gray-200 bg-white p-4">
                <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500">
                  <ArrowDown className="h-3.5 w-3.5 text-red-600" />
                  Tổng chi
                </div>

                <div className="mt-2 flex items-center gap-2">
                  <span className="text-xl font-bold tabular-nums text-gray-900">
                    {formatCurrencyVND(data?.totalExpense ?? 0)}
                  </span>

                  <PercentBadge
                    pct={data?.expenseChangePct ?? null}
                    positiveIsGood={false}
                  />
                </div>
              </div>

              {/* Lợi nhuận */}
              <div className="rounded-xl border border-orange-200 bg-[#FFF5EF] p-4">
                <div className="flex items-center gap-1.5 text-xs font-medium text-gray-600">
                  <Wallet className="h-3.5 w-3.5 text-[#F25C05]" />
                  Lợi nhuận
                </div>

                <div className="mt-2 flex items-center gap-2">
                  <span className="text-xl font-bold tabular-nums text-gray-900">
                    {formatCurrencyVND(data?.profit ?? 0)}
                  </span>

                  <PercentBadge
                    pct={data?.profitChangePct ?? null}
                  />
                </div>
              </div>
            </div>

            {/* Hàng 3: Cần chú ý */}
            <div>
              <h3 className="mb-3 text-sm font-semibold text-gray-900">
                Cần chú ý
              </h3>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">

                {/* Xe sắp hết đăng kiểm */}
                <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-[#F25C05]">
                    <ClipboardCheck className="h-4 w-4" />
                  </div>

                  <div>
                    <div className="text-xs text-gray-500">
                      Xe sắp hết đăng kiểm
                    </div>

                    <div className="text-base font-bold text-red-600">
                      {data?.alerts.expiringInspection ?? 0} xe
                    </div>
                  </div>
                </div>

                {/* Hàng sắp hết */}
                <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-[#F25C05]">
                    <Package className="h-4 w-4" />
                  </div>

                  <div>
                    <div className="text-xs text-gray-500">
                      Hàng sắp hết
                    </div>

                    <div className="text-base font-bold text-red-600">
                      {data?.alerts.lowStockCount ?? 0} món
                    </div>
                  </div>
                </div>

                {/* Lượt sửa */}
                <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-[#F25C05]">
                    <History className="h-4 w-4" />
                  </div>

                  <div>
                    <div className="text-xs text-gray-500">
                      Lượt sửa
                    </div>

                    <div className="text-base font-bold text-gray-900">
                      {data?.alerts.repairCount ?? 0} lượt
                    </div>
                  </div>
                </div>

                {/* Khách hàng */}
                <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-4">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-[#F25C05]">
                    <Users className="h-4 w-4" />
                  </div>

                  <div>
                    <div className="text-xs text-gray-500">
                      Khách hàng
                    </div>

                    <div className="text-base font-bold text-gray-900">
                      {data?.alerts.customerCount ?? 0} khách
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Spin>
      </div>
    </Card>
  );
}
