"use client";

import { App, Radio, Select, Tag } from "antd";
import dayjs from "dayjs";
import { useMemo, useState } from "react";
import { formatCurrencyVND } from "@/lib/format";

export interface EmployeeLeaveItem {
  id: string;
  employeeId: string;
  date: string; // YYYY-MM-DD
  year: number;
  month: string; // YYYY-MM
  type: "paid" | "unpaid";
}

interface LeaveManagementTabProps {
  employeeId: string;
  baseSalary: number;
  defaultMonth: string; // YYYY-MM
  yearOptions: { label: string; value: number }[];
  leaves: EmployeeLeaveItem[];
  onRefresh: () => Promise<void>;
}

export function LeaveManagementTab({
  employeeId,
  baseSalary,
  defaultMonth,
  yearOptions,
  leaves,
  onRefresh,
}: LeaveManagementTabProps) {
  const { message } = App.useApp();
  const prevMonth = dayjs(defaultMonth, "YYYY-MM").subtract(1, "month");
  const initialYear = prevMonth.year();
  const initialMonthKey = prevMonth.format("YYYY-MM");

  const [selectedYear, setSelectedYear] = useState<number>(initialYear);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(initialMonthKey);
  const [leaveType, setLeaveType] = useState<"paid" | "unpaid">("unpaid");
  const [savingDate, setSavingDate] = useState<string | null>(null);

  const selectedMonthNum = useMemo(() => {
    const prefix = `${selectedYear}-`;
    if (!selectedMonthKey.startsWith(prefix)) return null;
    const m = Number(selectedMonthKey.slice(prefix.length));
    return m >= 1 && m <= 12 ? m : null;
  }, [selectedMonthKey, selectedYear]);

  const monthOptions = useMemo(
    () =>
      Array.from({ length: 12 }, (_, idx) => ({
        label: `Tháng ${idx + 1}`,
        value: idx + 1,
      })),
    []
  );

  const usedPaidInYear = useMemo(
    () => leaves.filter((l) => l.year === selectedYear && l.type === "paid").length,
    [leaves, selectedYear]
  );
  const remainingPaidLeaves = Math.max(0, 3 - usedPaidInYear);

  const leaveByDateMap = useMemo(() => {
    const map = new Map<string, EmployeeLeaveItem>();
    for (const l of leaves) {
      map.set(l.date, l);
    }
    return map;
  }, [leaves]);

  const daysInSelectedMonth = useMemo(() => {
    if (!selectedMonthNum) return 0;
    return dayjs(`${selectedYear}-${String(selectedMonthNum).padStart(2, "0")}-01`).daysInMonth();
  }, [selectedYear, selectedMonthNum]);

  const dailyDeduction = useMemo(() => {
    if (!daysInSelectedMonth || baseSalary <= 0) return 0;
    return Math.round(baseSalary / daysInSelectedMonth);
  }, [baseSalary, daysInSelectedMonth]);

  const selectedMonthLeaves = useMemo(() => {
    if (!selectedMonthNum) return { paid: 0, unpaid: 0 };
    const monthKey = `${selectedYear}-${String(selectedMonthNum).padStart(2, "0")}`;
    let paid = 0;
    let unpaid = 0;
    for (const l of leaves) {
      if (l.month === monthKey) {
        if (l.type === "paid") paid += 1;
        else unpaid += 1;
      }
    }
    return { paid, unpaid };
  }, [leaves, selectedYear, selectedMonthNum]);

  const handleToggleDay = async (day: number) => {
    if (!selectedMonthNum || savingDate) return;
    const dateStr = `${selectedYear}-${String(selectedMonthNum).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const existing = leaveByDateMap.get(dateStr);

    setSavingDate(dateStr);
    try {
      if (existing) {
        const res = await fetch(`/api/employees/${employeeId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "delete_leave", date: dateStr }),
        });
        const data = (await res.json().catch(() => ({}))) as { message?: string };
        if (!res.ok) {
          message.error(data.message || "Không thể huỷ ngày nghỉ.");
          return;
        }
        message.success(data.message || "Đã huỷ ngày nghỉ.");
      } else {
        if (leaveType === "paid" && remainingPaidLeaves <= 0) {
          message.warning(`Đã hết 3 lượt nghỉ phép có lương trong năm ${selectedYear}.`);
          return;
        }
        const res = await fetch(`/api/employees/${employeeId}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "toggle_leave",
            date: dateStr,
            type: leaveType,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as { message?: string };
        if (!res.ok) {
          message.error(data.message || "Không thể lưu ngày nghỉ.");
          return;
        }
        message.success(data.message || "Đã lưu ngày nghỉ.");
      }
      await onRefresh();
    } catch {
      message.error("Lỗi kết nối máy chủ.");
    } finally {
      setSavingDate(null);
    }
  };

  return (
    <div className="pt-2">
      <div className="space-y-4 rounded-lg border border-gray-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Tag color={remainingPaidLeaves > 0 ? "green" : "red"} className="!h-10 !m-0">
              Phép {selectedYear}:  {remainingPaidLeaves}/3 lượt
            </Tag>
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={selectedMonthNum}
              placeholder="Chọn tháng"
              onChange={(m) =>
                setSelectedMonthKey(`${selectedYear}-${String(m).padStart(2, "0")}`)
              }
              options={monthOptions}
              className="w-28"
            />
            <Select
              value={selectedYear}
              onChange={(val) => {
                setSelectedYear(val);
                if (selectedMonthNum) {
                  setSelectedMonthKey(`${val}-${String(selectedMonthNum).padStart(2, "0")}`);
                } else {
                  setSelectedMonthKey("");
                }
              }}
              options={yearOptions}
              className="w-28"
            />
          </div>
        </div>
        {!selectedMonthNum ? (
          <p className="py-12 text-center text-xs text-gray-500">
            Vui lòng chọn tháng trong năm {selectedYear} để chấm nghỉ phép.
          </p>
        ) : (
          <>
            <div className="rounded-md border border-gray-200 bg-gray-50 p-2.5">
              <Radio.Group
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value)}
                className="!flex w-full items-center justify-between gap-3"
              >
                <Radio value="unpaid" className="text-xs">
                  Nghỉ không lương (trừ tiền)
                </Radio>
                <Radio
                  value="paid"
                  disabled={remainingPaidLeaves <= 0}
                  className="text-xs"
                >
                  Nghỉ có lương (còn {remainingPaidLeaves} lượt)
                </Radio>
              </Radio.Group>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {Array.from({ length: daysInSelectedMonth }, (_, idx) => {
                const day = idx + 1;
                const dateStr = `${selectedYear}-${String(selectedMonthNum).padStart(
                  2,
                  "0"
                )}-${String(day).padStart(2, "0")}`;
                const existing = leaveByDateMap.get(dateStr);
                const isSaving = savingDate === dateStr;

                return (
                  <button
                    key={day}
                    type="button"
                    disabled={isSaving}
                    onClick={() => void handleToggleDay(day)}
                    className={`flex h-9 cursor-pointer flex-col items-center justify-center rounded-md border text-xs font-medium transition-all ${existing?.type === "paid"
                      ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                      : existing?.type === "unpaid"
                        ? "border-red-500 bg-red-50 text-red-700"
                        : "border-gray-200 bg-white text-gray-700 hover:border-gray-400"
                      } ${isSaving ? "opacity-50" : ""}`}
                    title={
                      existing
                        ? existing.type === "paid"
                          ? "Nghỉ có lương (click để huỷ)"
                          : "Nghỉ không lương (click để huỷ)"
                        : "Click để chọn ngày nghỉ"
                    }
                  >
                    <span>{day}</span>
                    {existing && (
                      <span className="text-[9px] leading-none">
                        {existing.type === "paid" ? "P" : "KL"}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-xs">
              <span>
                Có lương: <strong>{selectedMonthLeaves.paid}</strong> ngày • Không lương:{" "}
                <strong>{selectedMonthLeaves.unpaid}</strong> ngày
              </span>
              <span className="font-semibold text-red-600">
                Trừ lương: -{formatCurrencyVND(selectedMonthLeaves.unpaid * dailyDeduction)}
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
