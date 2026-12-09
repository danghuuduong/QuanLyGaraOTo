"use client";

import { Button, type ButtonProps } from "antd";
import type { ReactNode } from "react";

export type AppButtonVariant = "primary" | "secondary" | "danger" | "ghost";

interface AppButtonProps extends Omit<ButtonProps, "variant" | "type" | "color"> {
  variant?: AppButtonVariant;
  children: ReactNode;
}

export function AppButton({
  variant = "primary",
  className = "",
  children,
  ...props
}: AppButtonProps) {
  if (variant === "primary") {
    return (
      <Button
        type="primary"
        size="middle"
        className={`!h-8 !px-4 text-sm !bg-[#F25C05] hover:!bg-[#DC5203] !border-[#F25C05] !text-white !shadow-none transition-colors ${className}`}
        {...props}
      >
        {children}
      </Button>
    );
  }

  if (variant === "danger") {
    return (
      <Button
        type="primary"
        danger
        className={`!h-8 !bg-[#B91C1C] hover:!bg-[#991B1B] !border-[#B91C1C] !shadow-none transition-colors ${className}`}
        {...props}
      >
        {children}
      </Button>
    );
  }

  if (variant === "ghost") {
    return (
      <Button
        type="text"
        className={`!h-8 !text-gray-700 hover:!bg-gray-100 transition-colors ${className}`}
        {...props}
      >
        {children}
      </Button>
    );
  }

  return (
    <Button
      type="default"
      className={`!h-8 !border-[#E5E7EB] !bg-white !text-gray-700 hover:!border-gray-300 hover:!text-gray-900 !shadow-none transition-colors ${className}`}
      {...props}
    >
      {children}
    </Button>
  );
}
