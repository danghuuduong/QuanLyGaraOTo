
"use client";

import {
  BankOutlined,
  CheckCircleOutlined,
  DollarOutlined,
} from "@ant-design/icons";
import type { EmployeeStats } from "@/types/employee";
import { formatCurrencyVND } from "@/lib/format";

interface EmployeeStatsCardsProps {
  stats: EmployeeStats;
}

export function EmployeeStatsCards({ stats }: EmployeeStatsCardsProps) {
  const cards = [
    {
      key: "totalBaseSalary",
      label: "Lương nhân viên",
      value: formatCurrencyVND(stats.totalBaseSalary ?? 0),
      icon: <BankOutlined className="text-xl text-[#F25C05]" />,
    },
    {
      key: "totalPaidAmount",
      label: "Tổng đã thanh toán - từ trước đến nay",
      value: formatCurrencyVND(stats.totalPaidAmount ?? 0),
      icon: <CheckCircleOutlined className="text-xl text-emerald-600" />,
    },
    {
      key: "totalAdvanceAmount",
      label: "Ứng - của nhân viên",
      value: formatCurrencyVND(stats.totalAdvanceAmount ?? 0),
      icon: <DollarOutlined className="text-xl text-red-600" />,
    },
    // {
    //   key: "totalRemainingSalary",
    //   label: "Còn phải trả",
    //   value: formatCurrencyVND(stats.totalRemainingSalary ?? 0),
    //   icon: <ClockCircleOutlined className="text-xl text-blue-600" />,
    // },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
