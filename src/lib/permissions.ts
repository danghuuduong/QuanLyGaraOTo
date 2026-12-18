export type UserRole = "admin" | "moderator" | "staff";

export type PermissionAction = "view" | "create" | "edit" | "delete";

export interface PermissionModuleConfig {
  key: string;
  label: string;
  actions: PermissionAction[];
}

export const PERMISSION_MODULES: PermissionModuleConfig[] = [
  { key: "overview", label: "Tổng quan", actions: ["view"] },
  { key: "thu-chi", label: "Thu chi", actions: ["view", "create", "edit", "delete"] },
  { key: "lich-su-sua-chua", label: "Nhật ký sửa xe", actions: ["view", "create", "edit", "delete"] },
  { key: "khach-hang", label: "Khách hàng & Cty", actions: ["view", "create", "edit", "delete"] },
  { key: "kho", label: "Kho", actions: ["view", "create", "edit", "delete"] },
  { key: "quan-ly-bai-xe", label: "Quản lý gửi xe", actions: ["view", "create", "edit", "delete"] },
  { key: "nhan-vien", label: "Nhân viên", actions: ["view", "create", "edit", "delete"] },
];

export type AppPermission =
  | "repair:create"
  | "repair:edit"
  | "repair:delete"
  | "repair:view_revenue";

/**
 * Danh sách route key bị ẩn theo từng role.
 * Lần sau muốn ẩn/hiện trang nào chỉ cần thêm/bớt key trong mảng này.
 */
export const ROLE_HIDDEN_NAV_KEYS: Record<UserRole, string[]> = {
  admin: [],
  moderator: ["setting"],
  staff: ["nhan-vien", "kho", "khach-hang", "thu-chi", "setting"],
};

/**
 * Danh sách API prefix bị chặn theo từng role (trả về 403).
 */
export const ROLE_BLOCKED_API_PREFIXES: Record<UserRole, string[]> = {
  admin: [],
  moderator: ["/api/settings"],
  staff: [
    "/api/employees",
    "/api/materials",
    "/api/kho",
    "/api/customers",
    "/api/companies",
    "/api/transactions",
    "/api/settings",
  ],
};

/**
 * Danh sách quyền thao tác theo từng role.
 * Lần sau muốn phân quyền thêm chỉ cần thêm/bớt permission trong mảng này.
 */
export const ROLE_PERMISSIONS: Record<UserRole, AppPermission[] | ["*"]> = {
  admin: ["*"],
  moderator: [],
  staff: ["repair:create"],
};

export function normalizeRole(role?: string | null): UserRole {
  if (role === "admin") return "admin";
  if (role === "moderator") return "moderator";
  return "staff";
}

export function isNavKeyHidden(
  role: string | null | undefined,
  navKey: string,
  userPermissions?: string[] | null
): boolean {
  const normalized = normalizeRole(role);
  if (normalized === "admin") return false;
  if (Array.isArray(userPermissions)) {
    return !userPermissions.includes(`${navKey}:view`);
  }
  return ROLE_HIDDEN_NAV_KEYS[normalized].includes(navKey);
}

export function hasPermission(
  role: string | null | undefined,
  permission: AppPermission | string,
  userPermissions?: string[] | null
): boolean {
  const normalized = normalizeRole(role);
  if (normalized === "admin") return true;
  if (Array.isArray(userPermissions)) {
    return userPermissions.includes(permission);
  }
  const perms = ROLE_PERMISSIONS[normalized];
  if (perms[0] === "*") return true;
  return (perms as string[]).includes(permission);
}
