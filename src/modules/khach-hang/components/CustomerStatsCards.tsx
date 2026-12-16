"use client";

import { TeamOutlined, BankOutlined, DollarOutlined } from "@ant-design/icons";
import type { CustomerStats } from "@/types/customer";
import { formatCurrencyVND } from "@/lib/format";

interface CustomerStatsCardsProps {
  stats: CustomerStats;
  soCongTy: number;
  tongdoanhthu: number;
}

export function CustomerStatsCards({ stats, soCongTy, tongdoanhthu }: CustomerStatsCardsProps) {
  const cards = [
    {
      key: "total",
      label: "Tổng khách hàng",
      value: `${stats.totalCustomers} khách`,
      icon: <TeamOutlined className="text-[#F25C05] text-xl" />,
    },
    {
      key: "company",
      label: "Công ty",
      value: `${soCongTy} Công ty`,
      icon: <BankOutlined className="text-[#F25C05] text-xl" />,
    },
    {
      key: "doanhthu",
      label: "Tổng Doanh thu",
      value: formatCurrencyVND(tongdoanhthu),
      icon: <DollarOutlined className="text-[#05f211] text-xl" />,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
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