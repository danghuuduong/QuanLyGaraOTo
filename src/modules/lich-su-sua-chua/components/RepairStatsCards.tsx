"use client";

import { Box, Car, History, Wallet } from "lucide-react";
import { formatCurrencyVND } from "@/lib/format";
import type { RepairHistoryStats } from "@/types/repair-history";

interface RepairStatsCardsProps {
  stats: RepairHistoryStats;
  canViewRevenue?: boolean;
}

export function RepairStatsCards({
  stats,
  canViewRevenue = true,
}: RepairStatsCardsProps) {
  const cards = [
    ...(canViewRevenue
      ? [
          {
            key: "revenue",
            label: "Doanh thu",
            value: formatCurrencyVND(stats.totalRevenue ?? 0),
            icon: <Wallet className="h-5 w-5 text-emerald-600" strokeWidth={1.8} />,
          },
        ]
      : []),
    {
      key: "total",
      label: "Tổng lượt sửa",
      value: `${stats.totalCount} lượt`,
      icon: <History className="h-5 w-5 text-[#F25C05]" strokeWidth={1.8} />,
    },
    {
      key: "doing",
      label: "Xe đang sửa",
      value: `${stats.doingCount} xe`,
      icon: <Car className="h-5 w-5 text-[#F25C05]" strokeWidth={1.8} />,
    },
    {
      key: "parts",
      label: "Đồ đã thay",
      value: `${stats.totalPartsUsed} món`,
      icon: <Box className="h-5 w-5 text-[#F25C05]" strokeWidth={1.8} />,
    },
  ];

  return (
    <div
      className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${
        canViewRevenue ? "lg:grid-cols-4" : "lg:grid-cols-3"
      }`}
    >
      {cards.map((card) => (
        <div
          key={card.key}
          className="flex items-center gap-3.5 rounded-[8px] border border-[#E5E7EB] bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-shadow hover:shadow-[0_2px_8px_rgba(15,23,42,0.06)]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px]">
            {card.icon}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-gray-500">{card.label}</p>
            <p className="mt-0.5 text-md font-bold leading-tight text-gray-900">
              {card.value}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
