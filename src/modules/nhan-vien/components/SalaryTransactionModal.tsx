"use client";

import { App, DatePicker, Form, Input, InputNumber } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { DollarSign, HandCoins } from "lucide-react";
import { useEffect, useState } from "react";
import { FormModal } from "@/components/common/FormModal";
import type { EmployeeItem, SalaryTransactionType } from "@/types/employee";
import { formatCurrencyVND } from "@/lib/format";

interface SalaryTransactionModalProps {
  open: boolean;
  type: SalaryTransactionType;
  employee: EmployeeItem | null;
  defaultMonth: string; // YYYY-MM
  onClose: () => void;
  onSuccess: () => void;
}

interface SalaryTransactionFormValues {
  amount: number;
  transactionDate: Dayjs;
  month?: Dayjs;
  note?: string;
}

export function SalaryTransactionModal({
  open,
  type,
  employee,
  defaultMonth,
  onClose,
  onSuccess,
}: SalaryTransactionModalProps) {
  const { message } = App.useApp();
  const [form] = Form.useForm<SalaryTransactionFormValues>();
  const [submitting, setSubmitting] = useState(false);

  const isPayment = type === "payment";
  const remaining = employee?.remainingSalary ?? employee?.baseSalary ?? 0;

  useEffect(() => {
    if (!open || !employee) return;
    form.setFieldsValue({
      amount: remaining > 0 ? remaining : undefined,
      transactionDate: dayjs(),
      month: dayjs(defaultMonth, "YYYY-MM"),
      note: "",
    });
  }, [open, employee, defaultMonth, remaining, form]);

  const handleSubmit = async () => {
    if (!employee) return;
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      const monthStr = isPayment
        ? (values.month ?? dayjs(defaultMonth, "YYYY-MM")).format("YYYY-MM")
        : values.transactionDate.format("YYYY-MM");

      const response = await fetch(
        `/api/employees/${employee.id}/salary-transactions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type,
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
        message.error(data.message || "Không thể lưu giao dịch lương.");
        return;
      }

      message.success(
        data.message ||
        (isPayment ? "Thanh toán lương thành công." : "Tạm ứng lương thành công.")
      );
      onClose();
      onSuccess();
    } catch (error) {
      if (error && typeof error === "object" && "errorFields" in error) {
        return;
      }
      message.error("Lỗi kết nối máy chủ khi lưu giao dịch.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormModal
      open={open}
      title={isPayment ? "Thanh toán lương" : "Tạm ứng lương"}
      subtitle={
        employee
          ? `${employee.name} • Còn phải trả: ${formatCurrencyVND(remaining)}`
          : undefined
      }
      submitLabel={isPayment ? "Xác nhận thanh toán" : "Xác nhận tạm ứng"}
      submitIcon={
        isPayment ? (
          <DollarSign className="h-4 w-4" />
        ) : (
          <HandCoins className="h-4 w-4" />
        )
      }
      loading={submitting}
      width={480}
      onSubmit={handleSubmit}
      onCancel={onClose}
    >
      <Form<SalaryTransactionFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        disabled={submitting}
      >
        <Form.Item
          name="amount"
          label={
            <span className="text-[13px] font-medium text-gray-800">
              {isPayment ? "Số tiền thanh toán" : "Số tiền tạm ứng"}
            </span>
          }
          rules={[
            { required: true, message: "Vui lòng nhập số tiền" },
            {
              type: "number",
              min: 1,
              message: "Số tiền phải lớn hơn 0",
            },
          ]}
          className="!mb-4"
        >
          <InputNumber
            min={1}
            className="!w-full"
            placeholder="Nhập số tiền"
            formatter={(value) =>
              `${value ?? ""}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
            }
            parser={(value) => Number((value ?? "0").replace(/,/g, ""))}
            addonAfter="đ"
          />
        </Form.Item>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Form.Item
            name="transactionDate"
            label={
              <span className="text-[13px] font-medium text-gray-800">
                {isPayment ? "Ngày thanh toán" : "Ngày ứng"}
              </span>
            }
            rules={[{ required: true, message: "Vui lòng chọn ngày" }]}
            className="!mb-4"
          >
            <DatePicker
              format="DD/MM/YYYY"
              className="!w-full"
              placeholder="Chọn ngày"
            />
          </Form.Item>

          {isPayment && (
            <Form.Item
              name="month"
              label={
                <span className="text-[13px] font-medium text-gray-800">
                  Tháng lương
                </span>
              }
              rules={[{ required: true, message: "Vui lòng chọn tháng lương" }]}
              className="!mb-4"
            >
              <DatePicker
                picker="month"
                format="MM/YYYY"
                className="!w-full"
                placeholder="Chọn tháng"
              />
            </Form.Item>
          )}
        </div>

        <Form.Item
          name="note"
          label={
            <span className="text-[13px] font-medium text-gray-800">
              Ghi chú
            </span>
          }
          className="!mb-1"
        >
          <Input.TextArea
            rows={2}
            placeholder="Nhập ghi chú (không bắt buộc)"
            maxLength={500}
          />
        </Form.Item>
      </Form>
    </FormModal>
  );
}
