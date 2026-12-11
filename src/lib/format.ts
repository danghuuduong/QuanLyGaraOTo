import dayjs from "dayjs";

export function formatDateDDMMYYYY(value?: string | Date | null): string {
  if (!value) return "—";
  const parsed = dayjs(value);
  if (!parsed.isValid()) return "—";
  return parsed.format("DD/MM/YYYY");
}


export function formatCurrencyVND(amount?: number | null): string {
  const value = amount ?? 0;
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";

  if (abs >= 1_000_000_000) {
    const ti = Math.floor(abs / 1_000_000_000);
    const tr = Math.floor((abs % 1_000_000_000) / 1_000_000);
    return `${sign}${ti}Tỉ${tr > 0 ? tr : ""}`;
  }

  if (abs >= 1_000_000) {
    const tr = Math.floor(abs / 1_000_000);
    const remainder = Math.floor((abs % 1_000_000) / 1_000);
    return `${sign}${tr}Tr${remainder > 0 ? remainder : ""}`;
  }

  if (abs >= 1_000) {
    return `${sign}${Math.floor(abs / 1_000)}K`;
  }

  return `${sign}${abs.toLocaleString("vi-VN")} đ`;
}