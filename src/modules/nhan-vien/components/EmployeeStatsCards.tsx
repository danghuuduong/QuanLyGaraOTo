"use client";

import { ShieldCheck, UserCheck, Users } from "lucide-react";
import type { EmployeeStats } from "@/types/employee";

interface EmployeeStatsCardsProps {
  stats: EmployeeStats;
}

export function EmployeeStatsCards({ stats }: EmployeeStatsCardsProps) {
  const cards = [
    {
      key: "total",
      label: "Tổng nhân viên",
      value: `${stats.totalEmployees} người`,
      icon: <Users className="h-5 w-5 text-[#F25C05]" strokeWidth={1.8} />,
    },
    {
      key: "active",
      label: "Đang làm việc",
      value: `${stats.activeCount} người`,
      icon: <UserCheck className="h-5 w-5 text-[#F25C05]" strokeWidth={1.8} />,
    },
    {
      key: "manager",
      label: "Cấp quản lý",
      value: `${stats.managerCount} người`,
      icon: <ShieldCheck className="h-5 w-5 text-[#F25C05]" strokeWidth={1.8} />,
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
