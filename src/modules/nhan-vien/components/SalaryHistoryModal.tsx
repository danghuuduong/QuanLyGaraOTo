"use client";

import {
  App,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Segmented,
  Select,
  Table,
  Tag,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs, { type Dayjs } from "dayjs";
import { CheckCircle2, DollarSign, HandCoins } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppButton } from "@/components/common/AppButton";
import { formatDateDDMMYYYY } from "@/lib/format";
import type {
  EmployeeItem,
  SalaryTransactionItem,
  SalaryTransactionType,
} from "@/types/employee";

interface SalaryHistoryModalProps {
  open: boolean;
  employee: EmployeeItem | null;
  defaultMonth: string; // YYYY-MM
  onClose: () => void;
  onSuccess?: () => void;
}

interface QuickTxFormValues {
  amount: number;
  transactionDate: Dayjs;
  note?: string;
}

export function SalaryHistoryModal({
  open,
  employee,
  defaultMonth,
  onClose,
  onSuccess,
}: SalaryHistoryModalProps) {
  const { message } = App.useApp();
  const [form] = Form.useForm<QuickTxFormValues>();

  const currentYear = dayjs(defaultMonth, "YYYY-MM").year();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [selectedMonthNum, setSelectedMonthNum] = useState<number>(
    dayjs(defaultMonth, "YYYY-MM").month() + 1
  );
  const [advanceAmountInput, setAdvanceAmountInput] = useState<number | null>(null);
  const [submittingAdvance, setSubmittingAdvance] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [allItems, setAllItems] = useState<SalaryTransactionItem[]>([]);

  const yearOptions = useMemo(() => {
    const years = [currentYear - 1, currentYear, currentYear + 1, currentYear + 2];
    return Array.from(new Set(years)).map((y) => ({
      label: `Năm ${y}`,
      value: y,
    }));
  }, [currentYear]);

  const fetchAllTransactions = useCallback(async () => {
    if (!employee) return;
    setLoading(true);
    try {
      const response = await fetch(
        `/api/employees/${employee.id}/salary-transactions`,
        { cache: "no-store" }
      );
      const payload = (await response.json()) as {
        items?: SalaryTransactionItem[];
        message?: string;
      };
      if (!response.ok) {
        message.error(payload.message || "Không thể tải lịch sử lương.");
        return;
      }
      setAllItems(payload.items ?? []);
    } catch {
      message.error("Lỗi kết nối máy chủ khi tải lịch sử lương.");
    } finally {
      setLoading(false);
    }
  }, [employee, message]);

  useEffect(() => {
    if (open && employee) {
      setSelectedYear(dayjs(defaultMonth, "YYYY-MM").year());
      setSelectedMonthNum(dayjs(defaultMonth, "YYYY-MM").month() + 1);
      void fetchAllTransactions();
    }
  }, [open, employee, defaultMonth, fetchAllTransactions]);

  // Compute per-month stats for selectedYear
  const monthStatsMap = useMemo(() => {
    const base = employee?.baseSalary ?? 0;
    const map = new Map<
      number,
      { paid: number; advance: number; remaining: number; isPaidOff: boolean }
    >();

    for (let m = 1; m <= 12; m++) {
      const monthKey = `${selectedYear}-${String(m).padStart(2, "0")}`;
      let paid = 0;
      let advance = 0;
      for (const tx of allItems) {
        if (tx.month === monthKey) {
          if (tx.type === "payment") paid += tx.amount;
          else if (tx.type === "advance") advance += tx.amount;
        }
      }
      const remaining = base - paid - advance;
      const isPaidOff = base > 0 && remaining <= 0;
      map.set(m, { paid, advance, remaining, isPaidOff });
    }
    return map;
  }, [allItems, employee?.baseSalary, selectedYear]);

  const selectedMonthStats = monthStatsMap.get(selectedMonthNum) ?? {
    paid: 0,
    advance: 0,
    remaining: employee?.baseSalary ?? 0,
    isPaidOff: false,
  };

  useEffect(() => {
    if (!open) return;
    form.setFieldsValue({
      amount:
        selectedMonthStats.remaining > 0
          ? selectedMonthStats.remaining
          : undefined,
      transactionDate: dayjs(),
      note: "",
    });
  }, [open, selectedMonthNum, selectedYear, selectedMonthStats.remaining, form]);

  const advanceItems = useMemo(
    () => allItems.filter((item) => item.type === "advance"),
    [allItems]
  );

  const handleQuickAdvance = async () => {
    if (!employee || !advanceAmountInput || advanceAmountInput <= 0) {
      message.warning("Vui lòng nhập số tiền ứng hợp lệ.");
      return;
    }
    setSubmittingAdvance(true);
    try {
      const now = dayjs();
      const response = await fetch(
        `/api/employees/${employee.id}/salary-transactions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "advance",
            amount: Number(advanceAmountInput),
            month: now.format("YYYY-MM"),
            transactionDate: now.toISOString(),
            note: "",
          }),
        }
      );

      const data = (await response.json().catch(() => ({}))) as {
        message?: string;
      };
      if (!response.ok) {
        message.error(data.message || "Không thể lưu tạm ứng.");
        return;
      }

      message.success(data.message || "Tạm ứng lương thành công.");
      setAdvanceAmountInput(null);
      await fetchAllTransactions();
      onSuccess?.();
    } catch {
      message.error("Lỗi kết nối máy chủ.");
    } finally {
      setSubmittingAdvance(false);
    }
  };

  const handleQuickSubmit = async () => {
    if (!employee || selectedMonthStats.isPaidOff) return;
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      const monthStr = `${selectedYear}-${String(selectedMonthNum).padStart(2, "0")}`;
      const response = await fetch(
        `/api/employees/${employee.id}/salary-transactions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "payment",
            amount: Number(values.amount),
            month: monthStr,
            transactionDate: values.transactionDate.toISOString(),
            note: values.note?.trim() ?? "",
          }),
        }
      );

      const data = (await response.json().catch(() => ({}))) as {
        message?: string;
      };

      if (!response.ok) {
        message.error(data.message || "Không thể lưu giao dịch.");
        return;
      }

      message.success(
        data.message ||
        (txType === "payment"
          ? "Thanh toán lương thành công."
          : "Tạm ứng lương thành công.")
      );
      await fetchAllTransactions();
      onSuccess?.();
    } catch (error) {
      if (error && typeof error === "object" && "errorFields" in error) {
        return;
      }
      message.error("Lỗi kết nối máy chủ.");
    } finally {
      setSubmitting(false);
    }
  };

  const advanceColumns: ColumnsType<SalaryTransactionItem> = [
    {
      title: "Ngày ứng",
      dataIndex: "transactionDate",
      key: "transactionDate",
      width: 105,
      render: (val: string) => (
        <span className="tabular-nums text-gray-700">
          {formatDateDDMMYYYY(val)}
        </span>
      ),
    },
    {
      title: "Tháng",
      dataIndex: "month",
      key: "month",
      width: 85,
      render: (m: string) => (
        <Tag color="orange" className="!m-0">
          {dayjs(m, "YYYY-MM").format("MM/YYYY")}
        </Tag>
      ),
    },
    {
      title: "Số tiền",
      dataIndex: "amount",
      key: "amount",
      width: 120,
      align: "right",
      render: (amount: number) => (
        <span className="font-semibold tabular-nums text-amber-700">
          {amount.toLocaleString("vi-VN")} đ
        </span>
      ),
    },
    {
      title: "Ghi chú",
      dataIndex: "note",
      key: "note",
      render: (note: string) => (
        <span className="text-gray-600">{note || "—"}</span>
      ),
    },
  ];

  return (
    <Modal
      open={open}
      title={
        employee
          ? `Quản lý lương & ứng tiền — ${employee.name}`
          : "Quản lý lương"
      }
      footer={null}
      onCancel={onClose}
      width={1040}
      destroyOnClose
    >
      <div className="grid grid-cols-1 gap-5 pt-2 lg:grid-cols-12">
        {/* Bên trái: Nhập tiền ứng + Table lịch sử Ứng tiền */}
        <div className="space-y-3 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold text-gray-900">
              Ứng tiền & Lịch sử ứng
            </h4>
            <span className="text-xs text-gray-500">
              Tổng: {advanceItems.length} lần ứng
            </span>
          </div>

          <div className="flex items-center gap-2">
            <InputNumber
              min={1}
              value={advanceAmountInput}
              onChange={(val) => setAdvanceAmountInput(val)}
              className="!flex-1 "
              placeholder="Nhập số tiền muốn ứng"
              formatter={(value) =>
                `${value ?? ""}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
              }
              parser={(value) => Number((value ?? "0").replace(/,/g, ""))}
              addonAfter="đ"
            />
            <AppButton
              variant="primary"
              icon={<HandCoins className="h-4 w-4" />}
              loading={submittingAdvance}
              onClick={handleQuickAdvance}
            >
              Ứng
            </AppButton>
          </div>

          <Table<SalaryTransactionItem>
            rowKey="id"
            columns={advanceColumns}
            dataSource={advanceItems}
            loading={loading}
            pagination={{ pageSize: 7, hideOnSinglePage: true }}
            size="small"
            locale={{ emptyText: "Chưa có lịch sử ứng tiền." }}
          />
        </div>

        {/* Bên phải: Chọn năm + 12 tháng + Form thanh toán/ứng */}
        <div className="space-y-4 rounded-lg border border-gray-200 bg-gray-50/60 p-4 lg:col-span-6">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold text-gray-900">
              Bảng lương theo năm
            </span>
            <Select
              value={selectedYear}
              onChange={(val) => setSelectedYear(val)}
              options={yearOptions}
              className="w-36"
            />
          </div>

          {/* 12 tháng */}
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {Array.from({ length: 12 }, (_, idx) => {
              const monthNum = idx + 1;
              const stat = monthStatsMap.get(monthNum)!;
              const isSelected = selectedMonthNum === monthNum;

              return (
                <button
                  key={monthNum}
                  type="button"
                  disabled={stat.isPaidOff}
                  onClick={() => setSelectedMonthNum(monthNum)}
                  className={`flex flex-col items-start rounded-lg border p-2.5 text-left transition-all ${stat.isPaidOff
                    ? "cursor-not-allowed border-emerald-200 bg-emerald-50/70 opacity-70"
                    : isSelected
                      ? "cursor-pointer border-[#F25C05] bg-[#FEEFE6]/60 ring-1 ring-[#F25C05]"
                      : "cursor-pointer border-gray-200 bg-white hover:border-gray-300"
                    }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-xs font-semibold text-gray-900">
                      Tháng {monthNum}
                    </span>
                    {stat.isPaidOff && (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    )}
                  </div>
                  <span
                    className={`mt-1 text-[11px] font-medium ${stat.isPaidOff ? "text-emerald-700" : "text-gray-500"
                      }`}
                  >
                    {stat.isPaidOff
                      ? "Đã nhận"
                      : `Còn: ${stat.remaining.toLocaleString("vi-VN")} đ`}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Form thanh toán lương cho tháng đang chọn */}
          <div className="rounded-lg border border-gray-200 bg-white p-3.5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-gray-800">
                Thanh toán tháng {selectedMonthNum}/{selectedYear} — Còn phải trả:{" "}
                <span className="text-blue-700">
                  {selectedMonthStats.remaining.toLocaleString("vi-VN")} đ
                </span>
              </span>
            </div>

            {selectedMonthStats.isPaidOff ? (
              <p className="py-2 text-center text-xs font-medium text-emerald-700">
                Tháng {selectedMonthNum}/{selectedYear} đã nhận đủ lương.
              </p>
            ) : (
              <Form<QuickTxFormValues>
                form={form}
                layout="vertical"
                requiredMark={false}
                disabled={submitting}
              >
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <Form.Item
                    name="amount"
                    label={
                      <span className="text-xs font-medium text-gray-700">
                        Số tiền thanh toán
                      </span>
                    }
                    rules={[
                      { required: true, message: "Nhập số tiền" },
                      { type: "number", min: 1, message: "Phải > 0" },
                    ]}
                    className="!mb-2"
                  >
                    <InputNumber
                      min={1}
                      className="!w-full"
                      placeholder="0"
                      formatter={(value) =>
                        `${value ?? ""}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
                      }
                      parser={(value) =>
                        Number((value ?? "0").replace(/,/g, ""))
                      }
                      addonAfter="đ"
                    />
                  </Form.Item>

                  <Form.Item
                    name="transactionDate"
                    label={
                      <span className="text-xs font-medium text-gray-700">
                        Ngày thanh toán
                      </span>
                    }
                    rules={[{ required: true, message: "Chọn ngày" }]}
                    className="!mb-2"
                  >
                    <DatePicker format="DD/MM/YYYY" className="!w-full" />
                  </Form.Item>
                </div>

                <Form.Item
                  name="note"
                  label={
                    <span className="text-xs font-medium text-gray-700">
                      Ghi chú
                    </span>
                  }
                  className="!mb-3"
                >
                  <Input placeholder="Ghi chú (không bắt buộc)" maxLength={500} />
                </Form.Item>

                <AppButton
                  variant="primary"
                  icon={<DollarSign className="h-4 w-4" />}
                  loading={submitting}
                  onClick={handleQuickSubmit}
                  className="w-full"
                >
                  Xác nhận thanh toán lương
                </AppButton>
              </Form>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
}
