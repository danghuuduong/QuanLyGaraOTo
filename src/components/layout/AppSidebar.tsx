"use client";

import { Tooltip } from "antd";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  Box,
  Car,
  CreditCard,
  History,
  LayoutGrid,
  ShieldCheck,
  UserCog,
  Users,
} from "lucide-react";
import { useSession } from "next-auth/react";
import type { ReactNode } from "react";
import { isNavKeyHidden } from "@/lib/permissions";
import { NAV_ITEMS } from "./navigation";

const NAV_ICONS: Record<string, ReactNode> = {
  overview: <LayoutGrid className="h-[14px] w-[14px]" strokeWidth={1.8} />,
  "xe-nha": <Car className="h-[14px] w-[14px]" strokeWidth={1.8} />,
  kho: <Box className="h-[14px] w-[14px]" strokeWidth={1.8} />,
  "mua-ban-xe": <ArrowLeftRight className="h-[14px] w-[14px]" strokeWidth={1.8} />,
  "khach-hang": <Users className="h-[14px] w-[14px]" strokeWidth={1.8} />,
  "thu-chi": <CreditCard className="h-[14px] w-[14px]" strokeWidth={1.8} />,
  "lich-su-sua-chua": <History className="h-[14px] w-[14px]" strokeWidth={1.8} />,
  "nhan-vien": <UserCog className="h-[14px] w-[14px]" strokeWidth={1.8} />,
  "tai-khoan": <ShieldCheck className="h-[14px] w-[14px]" strokeWidth={1.8} />,
};

interface AppSidebarProps {
  collapsed?: boolean;
  onNavigate?: () => void;
}

export function AppSidebar({ collapsed = false, onNavigate }: AppSidebarProps) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const role = session?.user?.role;
  const userPermissions = (session?.user as { permissions?: string[] } | undefined)?.permissions;
  const visibleItems = NAV_ITEMS.filter(
    (item) => !isNavKeyHidden(role, item.key, userPermissions)
  );

  return (
    <div className="flex h-full flex-col bg-white">
      <div
        className={`flex h-14 shrink-0 items-center border-b border-[#F0F1F3] ${collapsed ? "justify-center px-2" : "gap-2.5 px-4"
          }`}
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#F25C05] text-white shadow-xs">
          <Car
            className="h-[18px] w-[18px] animate-[carMove_2s_ease-in-out_infinite]"
            strokeWidth={2}
          />
        </div>
        {!collapsed ? (
          <span className="truncate text-[15px] font-semibold tracking-tight text-gray-900">
            Quản lý xe
          </span>
        ) : null}
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {visibleItems.map((item) => {
          const disabled = item.isHide === true;

          const isActive =
            !disabled &&
            (item.href === "/"
              ? pathname === "/"
              : pathname === item.href ||
              pathname.startsWith(`${item.href}/`));

          const linkEl = (
            <Link
              key={item.key}
              href={disabled ? "#" : item.href}
              onClick={(e) => {
                if (disabled) {
                  e.preventDefault();
                  return;
                }
                onNavigate?.();
              }}
              aria-disabled={disabled}
              tabIndex={disabled ? -1 : 0}
              className={`flex items-center rounded-[8px] py-2.5 text-[14px] transition-colors ${collapsed ? "justify-center px-0" : "gap-3 px-3"
                } ${disabled
                  ? "!cursor-not-allowed opacity-50"
                  : isActive
                    ? "!bg-[#FEEFE6] font-medium text-[#F25C05]"
                    : "font-normal text-gray-700 hover:bg-gray-100 hover:text-gray-900"
                }`}
            >
              <span
                className={
                  disabled
                    ? "text-gray-400"
                    : isActive
                      ? "text-[#F25C05]"
                      : "text-gray-500"
                }
              >
                {NAV_ICONS[item.key]}
              </span>

              {!collapsed && (
                <span
                  className={`truncate ${disabled
                    ? "text-gray-400"
                    : isActive
                      ? "text-[#F25C05]"
                      : "text-gray-700"
                    }`}
                >
                  {item.label}
                </span>
              )}
            </Link>
          );

          return collapsed ? (
            <Tooltip
              key={item.key}
              title={disabled ? `${item.label} (Chưa khả dụng)` : item.label}
              placement="right"
            >
              {linkEl}
            </Tooltip>
          ) : (
            linkEl
          );
        })}
      </nav>
    </div>
  );
}
