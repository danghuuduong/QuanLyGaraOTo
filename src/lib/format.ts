import dayjs from "dayjs";

export function formatDateDDMMYYYY(value?: string | Date | null): string {
  if (!value) return "—";
  const parsed = dayjs(value);
  if (!parsed.isValid()) return "—";
  return parsed.format("DD/MM/YYYY");
}

export function formatCurrencyVND(value: number): string {
  return new Intl.NumberFormat("vi-VN").format(value);
}
