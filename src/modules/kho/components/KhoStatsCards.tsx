"use client";

import { ArrowDownOutlined, AppstoreOutlined, UnorderedListOutlined } from "@ant-design/icons";
import type { MaterialStats } from "@/types/material";

interface KhoStatsCardsProps {
  stats: MaterialStats;
}

export function KhoStatsCards({ stats }: KhoStatsCardsProps) {
  const cards = [
    {
      key: "total",
      label: "Tổng vật tư",
      value: `${stats.totalMaterials} món`,
      icon: <AppstoreOutlined className="h-5 w-5 text-[#F25C05]" />,
    },
    {
      key: "low",
      label: "Sắp hết",
      value: `${stats.lowStockCount} món`,
      icon: <UnorderedListOutlined className="h-5 w-5 text-[#F25C05]" />,
    },
    {
      key: "out",
      label: "Hết hàng",
      value: `${stats.outOfStockCount} món`,
      icon: <ArrowDownOutlined className="h-5 w-5 text-[#F25C05]" />,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {cards.map((card) => (
        <div
          key={card.key}
          className="flex items-center gap-3.5 rounded-[8px] border border-[#E5E7EB] bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-shadow hover:shadow-[0_2px_8px_rgba(15,23,42,0.06)]"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[8px] ">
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