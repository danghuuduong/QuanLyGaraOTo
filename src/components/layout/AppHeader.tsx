"use client";

import { Dropdown, Input, type MenuProps } from "antd";
import { Download, LogOut, Menu, Search, Share2, User, Settings } from "lucide-react";
import { signOut, useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import { AppButton } from "@/components/common/AppButton";
import { getPageTitleByPath } from "./navigation";

interface AppHeaderProps {
  onOpenMobileMenu: () => void;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
}

export function AppHeader({
  onOpenMobileMenu,
  searchValue = "",
  onSearchChange,
}: AppHeaderProps) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const pageTitle = getPageTitleByPath(pathname);

  const userName = session?.user?.name || "Admin";
  const userRoleLabel = session?.user?.roleLabel || "Chủ xưởng";
  const avatarInitial = userName.trim().charAt(0).toUpperCase() || "A";

  const userMenuItems: MenuProps["items"] = [
    {
      key: "user-info",
      label: (
        <div className="py-1.5 px-2 bg-gray-50 rounded-md text-sm">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FEEFE6] text-sm font-semibold text-[#F25C05]">
              {avatarInitial}
            </div>
            <div>
              <div className="text-gray-900">{userName}</div>
              <div className="text-gray-500 text-xs">{userRoleLabel}</div>
            </div>
          </div>
        </div>
      ),
      disabled: true,
    },
    { type: "divider" },
    {
      key: "profile",
      icon: <User className="h-4 w-4 text-[#3B82F6]" />,
      label: <span className="text-gray-900">Profile</span>,
      onClick: () => {
        void (window.location.href = "/profile");
      },
    },
    {
      key: "settings",
      icon: <Settings className="h-4 w-4 text-[#6B46C1]" />,
      label: <span className="text-gray-900">Settings</span>,
      onClick: () => {
        void (window.location.href = "/settings");
      },
    },
    { type: "divider" },
    {
      key: "logout",
      icon: <LogOut className="h-4 w-4 text-[#B91C1C]" />,
      label: <span className="text-[#B91C1C]">Đăng xuất</span>,
      onClick: () => {
        void signOut({ redirect: false }).then(() => {
          window.location.href = "/login";
        });
      },
    },
  ];

  return (
    <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[#EAECEF] bg-white px-4 lg:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Mở menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[#E5E7EB] text-gray-700 hover:bg-gray-100 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      <div className="flex items-center gap-2.5">
        {/* <div className="hidden w-52 md:block xl:w-64">
          <Input
            value={searchValue}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder="Tìm kiếm..."
            allowClear
            prefix={<Search className="mr-1 h-4 w-4 text-gray-400" />}
            className="!h-[38px] !rounded-[8px] !border-[#E5E7EB]"
          />
        </div> */}

        <AppButton
          variant="secondary"
          icon={<Share2 className="h-4 w-4" />}
          className="hidden sm:inline-flex"
        >
          Chia sẻ
        </AppButton>

        <Dropdown menu={{ items: userMenuItems }} trigger={["click"]} placement="bottomRight">
          <button
            type="button"
            className="cursor-pointer ml-4 flex items-center gap-1 rounded-[8px] px-1.5 py-1 text-left transition-colors hover:bg-gray-50"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FEEFE6] text-sm font-semibold text-[#F25C05]">
              {avatarInitial}
            </div>
            <div className="hidden leading-tight sm:block">
              <div className="text-sm font-semibold text-gray-900 text-[12px]">{userName}</div>
              <div className="text-xs text-gray-600 font-semibold">{userRoleLabel}</div>
            </div>
          </button>
        </Dropdown>
      </div>
    </header>
  );
}
