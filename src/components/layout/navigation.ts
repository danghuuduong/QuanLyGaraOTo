export interface NavMenuItem {
  key: string;
  label: string;
  href: string;
}

export const NAV_ITEMS: NavMenuItem[] = [
  { key: "overview", label: "Tổng quan", href: "/" },
  { key: "lich-su-sua-chua", label: "Lịch sử sửa chữa", href: "/lich-su-sua-chua" },
  { key: "khach-hang", label: "Khách hàng & Cty", href: "/khach-hang" },
  { key: "xe-nha", label: "Xe nhà", href: "/xe-nha" },
  { key: "mua-ban-xe", label: "Mua bán xe", href: "/mua-ban-xe" },
  { key: "thu-chi", label: "Thu chi", href: "/thu-chi" },
  { key: "kho", label: "Kho", href: "/kho" },
  { key: "nhan-vien", label: "Nhân viên", href: "/nhan-vien" },
  // { key: "tai-khoan", label: "Tài khoản", href: "/tai-khoan" },
];

export function getPageTitleByPath(pathname: string): string {
  const matched = NAV_ITEMS.find((item) =>
    item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
  );
  return matched?.label ?? "Quản lý xe";
}
