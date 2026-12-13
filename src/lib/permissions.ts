export type UserRole = "admin" | "staff";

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
  staff: ["nhan-vien", "kho", "khach-hang", "thu-chi"],
};

/**
 * Danh sách API prefix bị chặn theo từng role (trả về 403).
 */
export const ROLE_BLOCKED_API_PREFIXES: Record<UserRole, string[]> = {
  admin: [],
  staff: [
    "/api/employees",
    "/api/materials",
    "/api/kho",
    "/api/customers",
    "/api/companies",
    "/api/transactions",
  ],
};

/**
 * Danh sách quyền thao tác theo từng role.
 * Lần sau muốn phân quyền thêm chỉ cần thêm/bớt permission trong mảng này.
 */
export const ROLE_PERMISSIONS: Record<UserRole, AppPermission[] | ["*"]> = {
  admin: ["*"],
  staff: ["repair:create"],
};

export function normalizeRole(role?: string | null): UserRole {
  return role === "admin" ? "admin" : "staff";
}

export function isNavKeyHidden(role: string | null | undefined, navKey: string): boolean {
  const normalized = normalizeRole(role);
  return ROLE_HIDDEN_NAV_KEYS[normalized].includes(navKey);
}

export function hasPermission(
  role: string | null | undefined,
  permission: AppPermission
): boolean {
  const normalized = normalizeRole(role);
  const perms = ROLE_PERMISSIONS[normalized];
  if (perms[0] === "*") return true;
  return (perms as AppPermission[]).includes(permission);
}
