import dayjs from "dayjs";

export function formatDateDDMMYYYY(value?: string | Date | null): string {
  if (!value) return "—";
  const parsed = dayjs(value);
  if (!parsed.isValid()) return "—";
  return parsed.format("DD/MM/YYYY");
}


export function formatCurrencyVND(amount: number): string {
  if (amount >= 1_000_000) {
    const tr = Math.floor(amount / 1_000_000);
    const remainder = Math.floor((amount % 1_000_000) / 1_000);

    return remainder > 0 ? `${tr}Tr${remainder}` : `${tr}Tr `;
  }

  if (amount >= 1_000) {
    const k = Math.floor(amount / 1_000);
    return `${k}K`;
  }

  return `${amount.toLocaleString("vi-VN")} đ`;
}

