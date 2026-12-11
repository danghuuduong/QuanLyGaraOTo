import dayjs from "dayjs";

export function formatDateDDMMYYYY(value?: string | Date | null): string {
  if (!value) return "—";
  const parsed = dayjs(value);
  if (!parsed.isValid()) return "—";
  return parsed.format("DD/MM/YYYY");
}


export function formatCurrencyVND(amount: number): string {
  if (amount >= 1_000_000_000) {
    const ti = Math.floor(amount / 1_000_000_000);
    const tr = Math.floor((amount % 1_000_000_000) / 1_000_000);
    return tr > 0 ? `${ti}Tỉ${String(tr).padStart(3, "0")}` : `${ti}Tỉ`;
  }

  if (amount >= 1_000_000) {
    const tr = Math.floor(amount / 1_000_000);
    const k = Math.floor((amount % 1_000_000) / 1_000);
    return k > 0 ? `${tr}Tr${String(k).padStart(3, "0")}` : `${tr}Tr`;
  }

  if (amount >= 1_000) {
    return `${Math.floor(amount / 1_000)}K`;
  }

  return `${amount.toLocaleString("vi-VN")} đ`;
}
