export interface NavMenuItem {
  key: string;
  label: string;
  href: string;
  isHide?: boolean; // true = hiển thị nhưng bị disable
}

export const NAV_ITEMS: NavMenuItem[] = [
  { key: "overview", label: "Tổng quan", href: "/" },
  { key: "thu-chi", label: "Thu chi", href: "/thu-chi" },
  {
    key: "lich-su-sua-chua",
    label: "Nhật ký sửa xe",
    href: "/lich-su-sua-chua",
  },
  {
    key: "khach-hang",
    label: "Khách hàng & Cty",
    href: "/khach-hang",
  },
  { key: "xe-nha", label: "Xe nhà", href: "/xe-nha", isHide: true, },
  {
    key: "mua-ban-xe",
    label: "Mua bán xe",
    href: "/mua-ban-xe",
    isHide: true,
  },
  { key: "kho", label: "Kho", href: "/kho" },
  {
    key: "quan-ly-bai-xe",
    label: "Quản lý gửi xe",
    href: "/quan-ly-bai-xe",
  },
  {
    key: "nhan-vien",
    label: "Nhân viên",
    href: "/nhan-vien",
  },
  {
    key: "setting",
    label: "Cài đặt Quyền",
    href: "/setting",
  },
];

export function getPageTitleByPath(pathname: string): string {
  const matched = NAV_ITEMS.find((item) =>
    item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
  );
  return matched?.label ?? "Quản lý xe";
}
