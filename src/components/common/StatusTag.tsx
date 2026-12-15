"use client";

import type { ReactNode } from "react";

export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral";

interface StatusTagProps {
  tone?: StatusTone;
  children: ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<StatusTone, string> = {
  success: "bg-[#DCFCE7] text-[#15803D]",
  warning: "bg-[#FEEFE6] text-[#C2410C]",
  danger: "bg-[#FEE2E2] text-[#B91C1C]",
  info: "bg-[#DBEAFE] text-[#1D4ED8]",
  neutral: "bg-gray-100 text-gray-700",
};

export function StatusTag({
  tone = "neutral",
  children,
  className = "",
}: StatusTagProps) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-md px-2.5 py-0 text-[10px]
         font-medium whitespace-nowrap ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
