
"use client";

import { Button, type ButtonProps } from "antd";
import type { ReactNode } from "react";

export type AppButtonVariant =
  | "primary"
  | "secondary"
  | "danger"
  | "ghost"
  | ""
  | "default"
  | "white";

interface AppButtonProps
  extends Omit<ButtonProps, "variant" | "type" | "color"> {
  variant?: AppButtonVariant;
  children: ReactNode;
}

const animation = `
  transition-all duration-300
  ease-[cubic-bezier(0.22,1,0.36,1)]
  hover:-translate-y-[1px]
  active:translate-y-0
  active:scale-[0.97]
  focus-visible:outline-none
  focus-visible:ring-2
  disabled:!transform-none
  disabled:!transition-none
`;

export function AppButton({
  variant = "",
  className = "",
  children,
  ...props
}: AppButtonProps) {
  const base = `h-8 ${animation}`;

  if (variant === "primary") {
    return (
      <Button
        type="primary"
        size="middle"
        className={`
          ${base}
          !px-2 text-sm
          !bg-[#F25C05] hover:!bg-[#DC5203]
          !border-none !text-white !shadow-none
          hover:!shadow-[0_4px_12px_rgba(242,92,5,0.25)]
          active:!bg-[#C94800]
          focus-visible:!ring-orange-400/40
          ${className}
        `}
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
        className={`
          ${base}
          !bg-[#B91C1C] hover:!bg-[#991B1B]
          !border-none !shadow-none
          hover:!shadow-[0_4px_12px_rgba(185,28,28,0.25)]
          focus-visible:!ring-red-400/40
          ${className}
        `}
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
        className={`
          ${base}
          !text-gray-700
          hover:!bg-gray-100 hover:!text-gray-900
          active:!bg-gray-200
          focus-visible:!ring-gray-400/40
          ${className}
        `}
        {...props}
      >
        {children}
      </Button>
    );
  }

  if (variant === "secondary") {
    return (
      <Button
        type="default"
        className={`
          ${base}
          !bg-gray-100 !text-gray-700
          !border-none !shadow-none
          hover:!bg-gray-200 hover:!text-gray-900
          active:!bg-gray-300
          focus-visible:!ring-gray-400/40
          ${className}
        `}
        {...props}
      >
        {children}
      </Button>
    );
  }


  if (variant === "white") {
    return (
      <Button
        type="default"
        className={`
        ${base}
        
        !shadow-none
        hover:opacity-80
        active:opacity-70
        transition-all duration-200
        active:!bg-gray-200
        focus-visible:!ring-blue-400/40
        ${className}
      `}
        {...props}
      >
        {children}
      </Button>
    );
  }

  return (
    <Button
      type="default"
      className={`
        ${base}
        !border-none !text-gray-700
        !shadow-none
        hover:opacity-80
        active:opacity-70
        transition-all duration-200
        active:!bg-gray-200
        focus-visible:!ring-blue-400/40
        ${className}
      `}
      {...props}
    >
      {children}
    </Button>
  );
}
