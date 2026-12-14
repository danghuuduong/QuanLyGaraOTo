export const EMPLOYEE_POSITIONS = [
  { value: "admin", label: "Chủ" },
  { value: "quan_ly", label: "Quản Lý - Phụ" },
  { value: "tho_sua_chua", label: "Thợ sửa chữa" },
  { value: "ke_toan", label: "Kế toán" },
  { value: "thu_ngan", label: "Thu ngân" },
  { value: "cham_soc_khach_hang", label: "Chăm sóc khách hàng" },
  { value: "bao_ve", label: "Bảo vệ" },
  { value: "kiem_tra_chat_luong", label: "Kiểm tra chất lượng" },
  { value: "tho_dien_o_to", label: "Thợ điện ô tô" },
] as const;

export type EmployeePosition = (typeof EMPLOYEE_POSITIONS)[number]["value"];

export const EMPLOYEE_POSITION_LABELS: Record<EmployeePosition, string> =
  EMPLOYEE_POSITIONS.reduce(
    (acc, item) => {
      acc[item.value] = item.label;
      return acc;
    },
    {} as Record<EmployeePosition, string>
  );
