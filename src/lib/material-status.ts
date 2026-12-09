export type MaterialStatus = "in_stock" | "low_stock" | "out_of_stock";

export const LOW_STOCK_THRESHOLD = 3;

export function getMaterialStatus(
  stock: number,
  minStock: number = LOW_STOCK_THRESHOLD
): MaterialStatus {
  if (stock <= 0) {
    return "out_of_stock";
  }
  if (stock <= minStock) {
    return "low_stock";
  }
  return "in_stock";
}

export const MATERIAL_STATUS_META: Record<
  MaterialStatus,
  { label: string; tone: "success" | "warning" | "danger" }
> = {
  in_stock: { label: "Còn hàng", tone: "success" },
  low_stock: { label: "Sắp hết", tone: "warning" },
  out_of_stock: { label: "Hết hàng", tone: "danger" },
};
