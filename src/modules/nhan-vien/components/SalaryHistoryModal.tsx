"use client";

import {
  App,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Table,
  Tabs,
  Tag,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs, { type Dayjs } from "dayjs";
import { Check, CheckCircle2, DollarSign, HandCoins, Pencil, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppButton } from "@/components/common/AppButton";
import { LeaveManagementTab, type EmployeeLeaveItem } from "./LeaveManagementTab";
import { formatCurrencyVND, formatDateDDMMYYYY } from "@/lib/format";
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
  deductAdvanceAmount?: number;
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

  const prevMonth = dayjs(defaultMonth, "YYYY-MM").subtract(1, "month");
  const currentYear = prevMonth.year();
  const [selectedYear, setSelectedYear] = useState<number>(currentYear);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(
    prevMonth.format("YYYY-MM")
  );
  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [editingAmount, setEditingAmount] = useState<number | null>(null);
  const [advanceAmountInput, setAdvanceAmountInput] = useState<number | null>(null);
  const [submittingAdvance, setSubmittingAdvance] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [allItems, setAllItems] = useState<SalaryTransactionItem[]>([]);
  const [leaves, setLeaves] = useState<EmployeeLeaveItem[]>([]);

  const yearOptions = useMemo(() => {
    const years = [currentYear, currentYear, currentYear + 1, currentYear + 2];
    return Array.from(new Set(years)).map((y) => ({
      label: `Năm ${y}`,
      value: y,
    }));
  }, [currentYear]);

  const fetchAllTransactions = useCallback(async () => {
    if (!employee) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/employees/${employee.id}`, {
        cache: "no-store",
      });
      const payload = (await res.json()) as {
        salaryTransactions?: SalaryTransactionItem[];
        leaves?: EmployeeLeaveItem[];
        message?: string;
      };
      if (!res.ok) {
        message.error(payload.message || "Không thể tải lịch sử lương.");
        return;
      }
      setAllItems(payload.salaryTransactions ?? []);
      setLeaves(payload.leaves ?? []);
    } catch {
      message.error("Lỗi kết nối máy chủ khi tải lịch sử lương.");
    } finally {
      setLoading(false);
    }
  }, [employee, message]);

  useEffect(() => {
    if (open && employee) {
      const target = dayjs(defaultMonth, "YYYY-MM").subtract(1, "month");
      setSelectedYear(target.year());
      setSelectedMonthKey(target.format("YYYY-MM"));
      setEditingTxId(null);
      setEditingAmount(null);
      void fetchAllTransactions();
    }
  }, [open, employee, defaultMonth, fetchAllTransactions]);

  // Compute per-month stats for selectedYear
  const monthStatsMap = useMemo(() => {
    const base = employee?.baseSalary ?? 0;
    const map = new Map<
      number,
      {
        paid: number;
        advance: number;
        unpaidLeaveCount: number;
        unpaidDeduction: number;
        remaining: number;
        isPaidOff: boolean;
      }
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
      const daysInMonth = dayjs(`${monthKey}-01`).daysInMonth();
      const unpaidLeaveCount = leaves.filter(
        (l) => l.month === monthKey && l.type === "unpaid"
      ).length;
      const dailyRate = base > 0 && daysInMonth > 0 ? Math.round(base / daysInMonth) : 0;
      const unpaidDeduction = unpaidLeaveCount * dailyRate;

      const remaining = Math.max(0, base - paid);
      const isPaidOff = paid > 0 || (base > 0 && paid + unpaidDeduction >= base);
      map.set(m, {
        paid,
        advance,
        unpaidLeaveCount,
        unpaidDeduction,
        remaining,
        isPaidOff,
      });
    }
    return map;
  }, [allItems, leaves, employee?.baseSalary, selectedYear]);

  const selectedMonthNum = useMemo(() => {
    const prefix = `${selectedYear}-`;
    if (!selectedMonthKey.startsWith(prefix)) return null;
    const parsed = Number(selectedMonthKey.slice(prefix.length));
    return parsed >= 1 && parsed <= 12 ? parsed : null;
  }, [selectedMonthKey, selectedYear]);

  const selectedMonthStats =
    (selectedMonthNum ? monthStatsMap.get(selectedMonthNum) : undefined) ?? {
      paid: 0,
      advance: 0,
      unpaidLeaveCount: 0,
      unpaidDeduction: 0,
      remaining: employee?.baseSalary ?? 0,
      isPaidOff: false,
    };

  const advanceItems = useMemo(
    () => allItems.filter((item) => item.type === "advance"),
    [allItems]
  );

  const totalAdvanceDebt = useMemo(
    () =>
      advanceItems.reduce(
        (sum, item) => sum + Math.max(0, item.amount - (item.settledAmount ?? 0)),
        0
      ),
    [advanceItems]
  );

  const watchedAmount = Form.useWatch("amount", form) ?? 0;
  const watchedDeduct = Form.useWatch("deductAdvanceAmount", form) ?? 0;
  const maxDeductForMonth = Math.min(totalAdvanceDebt, selectedMonthStats.remaining);
  const netPayable = Math.max(0, selectedMonthStats.remaining - watchedDeduct);
  const remainingDebtAfter = Math.max(0, totalAdvanceDebt - watchedDeduct);
  const totalReceived = Number(watchedAmount) + Number(watchedDeduct);

  useEffect(() => {
    if (!open) return;
    const defaultDeduct = Math.min(totalAdvanceDebt, selectedMonthStats.remaining);
    form.setFieldsValue({
      amount: selectedMonthStats.remaining > 0 ? selectedMonthStats.remaining : 0,
      deductAdvanceAmount: defaultDeduct,
      transactionDate: dayjs(),
      note: "",
    });
  }, [open, selectedMonthNum, selectedYear, selectedMonthStats.remaining, totalAdvanceDebt, form]);

  const handleQuickAdvance = async () => {
    if (!employee || !advanceAmountInput || advanceAmountInput <= 0) {
      message.warning("Vui lòng nhập số tiền ứng hợp lệ.");
      return;
    }
    setSubmittingAdvance(true);
    try {
      const now = dayjs();
      const response = await fetch(`/api/employees/${employee.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_salary_tx",
          type: "advance",
          amount: Number(advanceAmountInput),
          month: now.format("YYYY-MM"),
          paidAt: now.toISOString(),
          note: "",
        }),
      });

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

  const handleUpdateAdvance = async (txId: string) => {
    if (!employee || !editingAmount || editingAmount <= 0) {
      message.warning("Vui lòng nhập số tiền hợp lệ.");
      return;
    }
    try {
      const response = await fetch(`/api/employees/${employee.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_salary_tx",
          txId,
          amount: Number(editingAmount),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) {
        message.error(data.message || "Không thể cập nhật.");
        return;
      }
      message.success(data.message || "Cập nhật thành công.");
      setEditingTxId(null);
      setEditingAmount(null);
      await fetchAllTransactions();
      onSuccess?.();
    } catch {
      message.error("Lỗi kết nối máy chủ.");
    }
  };

  const handleDeleteAdvance = async (txId: string) => {
    if (!employee) return;
    try {
      const response = await fetch(`/api/employees/${employee.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete_salary_tx", txId }),
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) {
        message.error(data.message || "Không thể xoá.");
        return;
      }
      message.success(data.message || "Đã xoá.");
      await fetchAllTransactions();
      onSuccess?.();
    } catch {
      message.error("Lỗi kết nối máy chủ.");
    }
  };

  const handleQuickSubmit = async () => {
    if (!employee || !selectedMonthNum || selectedMonthStats.isPaidOff) return;
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      const monthStr = `${selectedYear}-${String(selectedMonthNum).padStart(2, "0")}`;
      const response = await fetch(`/api/employees/${employee.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_salary_tx",
          type: "payment",
          amount: Math.max(
            0,
            Number(values.amount) - selectedMonthStats.unpaidDeduction
          ),
          deductedAdvanceAmount: Number(values.deductAdvanceAmount ?? 0),
          month: monthStr,
          paidAt: values.transactionDate
            ? values.transactionDate.toISOString()
            : new Date().toISOString(),
          note: values.note?.trim() ?? "",
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        message?: string;
      };

      if (!response.ok) {
        message.error(data.message || "Không thể lưu giao dịch.");
        return;
      }

      message.success(data.message || "Thanh toán lương thành công.");
      await fetchAllTransactions();
      onSuccess?.();
    } catch (error) {
      if (error && typeof error === "object" && "errorFields" in error) {
        return;
      }
      console.error("handleQuickSubmit error:", error);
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
      width: 110,
      render: (val: string) => (
        <span className="tabular-nums text-gray-700">
          {formatDateDDMMYYYY(val)}
        </span>
      ),
    },
    {
      title: "Số tiền",
      dataIndex: "amount",
      key: "amount",
      width: 140,
      align: "right",
      render: (amount: number, record: SalaryTransactionItem) => {
        if (editingTxId === record.id) {
          return (
            <InputNumber
              size="small"
              min={1}
              value={editingAmount}
              onChange={(val) => setEditingAmount(val)}
              className="!w-28"
              formatter={(value) =>
                `${value ?? ""}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
              }
              parser={(value) => Number((value ?? "0").replace(/,/g, ""))}
            />
          );
        }
        return (
          <span className="font-semibold tabular-nums text-amber-700">
            {formatCurrencyVND(amount)}
          </span>
        );
      },
    },
    {
      title: "Trạng thái",
      key: "status",
      width: 130,
      align: "center",
      render: (_: unknown, record: SalaryTransactionItem) => {
        const settled = record.settledAmount ?? 0;
        const remaining = Math.max(0, record.amount - settled);
        if (remaining === 0) {
          return (
            <Tag color="green" className="!m-0">
              Đã thanh toán
            </Tag>
          );
        }
        if (settled > 0) {
          return (
            <Tag color="blue" className="!m-0">
              Còn {formatCurrencyVND(remaining)}
            </Tag>
          );
        }
        return (
          <Tag color="orange" className="!m-0">
            Chưa thanh toán
          </Tag>
        );
      },
    },
    {
      title: "",
      key: "actions",
      width: 72,
      align: "center",
      render: (_: unknown, record: SalaryTransactionItem) => {
        if (editingTxId === record.id) {
          return (
            <div className="flex items-center justify-center gap-1">
              <button
                type="button"
                onClick={() => void handleUpdateAdvance(record.id)}
                className="cursor-pointer rounded p-1 text-emerald-600 hover:bg-green-50"
                title="Lưu"
              >
                <Check className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingTxId(null);
                  setEditingAmount(null);
                }}
                className="cursor-pointer rounded p-1 text-gray-500 hover:bg-gray-100"
                title="Huỷ"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        }
        const canDelete =
          record.amount === 0 || (record.settledAmount ?? 0) >= record.amount;
        const canEdit = (record.settledAmount ?? 0) === 0 && record.amount > 0;
        return (
          <div className="flex items-center justify-center gap-1">
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  setEditingTxId(record.id);
                  setEditingAmount(record.amount);
                }}
                className="cursor-pointer rounded p-1 text-gray-500 hover:bg-blue-50 hover:text-blue-600"
                title="Sửa số tiền"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            )}
            {canDelete && (
              <Popconfirm
                title="Xoá lần ứng này?"
                okText="Xoá"
                cancelText="Huỷ"
                onConfirm={() => void handleDeleteAdvance(record.id)}
              >
                <button
                  type="button"
                  className="cursor-pointer rounded p-1 text-gray-500 hover:bg-red-50 hover:text-red-600"
                  title="Xoá"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </Popconfirm>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <Modal
      open={open}
      title={
        employee
          ? `Lương, Nghỉ phép, Ứng   =>   ${employee.name}`
          : "Lương, Nghỉ phép, Ứng"
      }
      footer={null}
      onCancel={onClose}
      width={600}
      styles={{ body: { height: 600, overflowY: "auto" } }}
      destroyOnClose
      centered
    >
      <Tabs
        defaultActiveKey="salary"
        items={[
          {
            key: "salary",
            label: "Quản lý lương",
            children: (
              <div className="pt-2">
                {/* Chọn năm + 12 tháng + Form thanh toán */}
                <div className="space-y-4 rounded-lg border border-gray-200 bg-gray-50/60 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-gray-900">
                      Bảng lương theo năm
                    </span>
                    <Select
                      value={selectedYear}
                      onChange={(val) => {
                        setSelectedYear(val);
                        setSelectedMonthKey("");
                      }}
                      options={yearOptions}
                      className="w-36"
                    />
                  </div>

                  {/* 12 tháng */}
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {Array.from({ length: 12 }, (_, idx) => {
                      const monthNum = idx + 1;
                      const monthKey = `${selectedYear}-${String(monthNum).padStart(2, "0")}`;
                      const stat = monthStatsMap.get(monthNum)!;
                      const isSelected = selectedMonthKey === monthKey;

                      return (
                        <button
                          key={monthNum}
                          type="button"
                          disabled={stat.isPaidOff}
                          onClick={() => setSelectedMonthKey(monthKey)}
                          className={`flex flex-col items-start rounded-lg border p-2.5 text-left transition-all ${stat.isPaidOff
                            ? "cursor-not-allowed border-emerald-200 bg-green-50/70 opacity-70"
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
                              ? `Đã nhận `
                              : `Chưa trả lương`}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Form thanh toán lương cho tháng đang chọn */}
                  <div className="rounded-lg border border-gray-200 bg-white p-3.5">
                    {!selectedMonthNum ? (
                      <p className="py-4 text-center text-xs text-gray-500">
                        Vui lòng chọn tháng cần thanh toán trong năm {selectedYear}.
                      </p>
                    ) : selectedMonthStats.isPaidOff ? (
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
                                Lương
                              </span>
                            }
                            rules={[
                              { required: true, message: "Nhập số tiền" },
                              { type: "number", min: 0, message: "Không được âm" },
                            ]}
                            className="!mb-2"
                          >
                            <InputNumber
                              min={0}
                              disabled
                              className="!w-full"
                              placeholder="0"
                              formatter={(value) =>
                                `${value ?? ""}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
                              }
                              parser={(value) =>
                                Number((value ?? "0").replace(/,/g, "")) as 0
                              }
                              addonAfter="đ"
                            />
                          </Form.Item>

                          {/* <Form.Item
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
                    </Form.Item> */}

                          <Form.Item
                            name="deductAdvanceAmount"
                            label={
                              <span className="text-xs font-medium text-gray-700">
                                Tiền nợ (đang nợ: {formatCurrencyVND(totalAdvanceDebt)})
                              </span>
                            }
                            rules={[
                              { type: "number", min: 0, message: "Không được âm" },
                            ]}
                            className="!mb-2"
                          >
                            <InputNumber
                              min={0}
                              max={maxDeductForMonth}
                              className="!w-full"
                              placeholder="0"
                              formatter={(value) =>
                                `${value ?? ""}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
                              }
                              parser={(value) =>
                                Number((value ?? "0").replace(/,/g, "")) as 0
                              }
                              addonAfter="đ"
                            />
                          </Form.Item>

                        </div>



                        <div className="mb-3 space-y-1 rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-xs">
                          {selectedMonthStats.unpaidLeaveCount > 0 && (
                            <div className="flex items-center justify-between text-red-600">
                              <span>
                                Nghỉ không lương ({selectedMonthStats.unpaidLeaveCount} ngày):
                              </span>
                              <span className="font-semibold tabular-nums">
                                -{formatCurrencyVND(selectedMonthStats.unpaidDeduction)}
                              </span>
                            </div>
                          )}
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-gray-700">
                              Tiền thực trả lương tháng {selectedMonthNum}/{selectedYear}:
                            </span>
                            <span
                              className={`text-sm font-bold tabular-nums ${Number(watchedAmount) -
                                Number(watchedDeduct) -
                                selectedMonthStats.unpaidDeduction <
                                0
                                ? "text-red-600"
                                : "text-blue-700"
                                }`}
                            >
                              {formatCurrencyVND(
                                Number(watchedAmount) -
                                Number(watchedDeduct) -
                                selectedMonthStats.unpaidDeduction
                              )}
                            </span>
                          </div>
                        </div>

                        <Popconfirm
                          title={`Đúng thông tin tháng ${selectedMonthNum}/${selectedYear} chưa ?`}
                          description={`Thực trả: ${formatCurrencyVND(
                            Number(watchedAmount) -
                            Number(watchedDeduct) -
                            selectedMonthStats.unpaidDeduction
                          )}`}
                          okText="Chắc chắn đúng"
                          cancelText="Huỷ"
                          onConfirm={handleQuickSubmit}
                        >
                          <AppButton
                            variant="default"
                            icon={<DollarSign className="h-4 w-4" />}
                            loading={submitting}
                            className="w-full !bg-green-600 !text-white hover:!bg-green-700 hover:!text-white active:scale-[0.98] transition-all duration-200"
                          >
                            Thanh toán lương
                          </AppButton>
                        </Popconfirm>
                      </Form>
                    )}
                  </div>
                </div>
              </div>
            ),
          },
          {
            key: "leave",
            label: "Quản lý nghỉ phép",
            children: employee ? (
              <LeaveManagementTab
                employeeId={employee.id}
                baseSalary={employee.baseSalary ?? 0}
                defaultMonth={defaultMonth}
                yearOptions={yearOptions}
                leaves={leaves}
                onRefresh={fetchAllTransactions}
              />
            ) : null,
          },
          {
            key: "advance",
            label: "Ứng Lương trước",
            children: (
              <div className="space-y-4 pt-2">
                {/* Thẻ Tổng đã ứng & Tiền còn nợ */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-gray-200 bg-gray-50/70 px-4 py-3">
                    <div className="text-xs text-gray-500">Tổng đã ứng</div>
                    <div className="mt-1 text-base tabular-nums text-gray-900">
                      {formatCurrencyVND(
                        advanceItems.reduce((sum, item) => sum + item.amount, 0)
                      )}
                    </div>
                  </div>
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3">
                    <div className="text-xs text-amber-700">Tiền còn nợ</div>
                    <div className="mt-1 text-base font-bold tabular-nums text-amber-800">
                      {formatCurrencyVND(totalAdvanceDebt)}
                    </div>
                  </div>
                </div>

                {/* Form nhập tiền ứng + nút Ứng */}
                <div className="flex items-center gap-2">
                  <InputNumber
                    min={1}
                    value={advanceAmountInput}
                    onChange={(val) => setAdvanceAmountInput(val)}
                    className="!w-full !flex-1"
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
                    className="!h-10"
                  >
                    Ứng
                  </AppButton>
                </div>

                {/* Bảng lịch sử ứng tiền */}
                <Table<SalaryTransactionItem>
                  rowKey="id"
                  bordered
                  columns={advanceColumns}
                  dataSource={advanceItems}
                  loading={loading}
                  pagination={{ pageSize: 7, hideOnSinglePage: true }}
                  size="small"
                  locale={{ emptyText: "Chưa có lịch sử ứng tiền." }}
                />
              </div>
            ),
          },
        ]}
      />
    </Modal>
  );
}
