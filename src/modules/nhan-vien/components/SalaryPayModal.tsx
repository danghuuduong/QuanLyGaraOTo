"use client";

import { App } from "antd";
import dayjs from "dayjs";
import { useState } from "react";
import { FormModal } from "@/components/common/FormModal";
import { formatCurrencyVND } from "@/lib/format";
import type { EmployeeItem } from "@/types/employee";
import { DollarOutlined } from "@ant-design/icons";

export interface SalarySummary {
    base: number; // lương cơ bản
    leaveCount: number; // số ngày nghỉ
    leaveDeduct: number; // tiền trừ do nghỉ
    debt: number; // tổng nợ ứng hiện tại
    debtDeduct: number; // nợ trừ tháng này = min(nợ, lương sau nghỉ)
    remaining: number; // còn lại trả
}

interface SalaryPayModalProps {
    open: boolean;
    employee: EmployeeItem | null;
    month: string; // YYYY-MM
    summary: SalarySummary | null;
    onClose: () => void;
    onSuccess: () => void;
}

export function SalaryPayModal({
    open,
    employee,
    month,
    summary,
    onClose,
    onSuccess,
}: SalaryPayModalProps) {
    const { message } = App.useApp();
    const [submitting, setSubmitting] = useState(false);

    const [y, m] = month.split("-");

    const handleSubmit = async () => {
        if (!employee || !summary) return;
        setSubmitting(true);
        try {
            const response = await fetch(`/api/employees/${employee.id}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "create_salary_tx",
                    type: "payment",
                    // giữ đúng logic cũ: amount = lương sau khi trừ nghỉ,
                    // phần nợ trừ gửi riêng ở deductedAdvanceAmount
                    amount: Math.max(0, summary.base - summary.leaveDeduct),
                    deductedAdvanceAmount: summary.debtDeduct,
                    month,
                    paidAt: dayjs().toISOString(),
                    note: "",
                }),
            });
            const data = (await response.json().catch(() => ({}))) as {
                message?: string;
            };
            if (!response.ok) {
                message.error(data.message || "Không thể thanh toán lương.");
                return;
            }
            message.success(data.message || "Thanh toán lương thành công.");
            onClose();
            onSuccess();
        } catch {
            message.error("Lỗi kết nối máy chủ.");
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <FormModal
            open={open}
            title={`Thanh toán lương tháng ${m}/${y}`}
            subtitle={employee?.name}
            submitLabel="Xác nhận thanh toán"
            submitIcon={<DollarOutlined className="h-4 w-4" />}
            loading={submitting}
            width={440}
            onSubmit={handleSubmit}
            onCancel={onClose}
        >
            {summary && (
                <div className="space-y-2.5 rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm">
                    <div className="flex items-center justify-between">
                        <span className="text-gray-600">Lương cơ bản</span>
                        <span className="font-medium tabular-nums text-gray-900">
                            {formatCurrencyVND(summary.base)}
                        </span>
                    </div>

                    <div className="flex items-center justify-between">
                        <span className="text-gray-600">1. Nghỉ ({summary.leaveCount} ngày)</span>
                        <span className="font-medium tabular-nums text-red-600">
                            -{formatCurrencyVND(summary.leaveDeduct)}
                        </span>
                    </div>

                    <div className="flex items-center justify-between">
                        <span className="text-gray-600">
                            2. Nợ ứng
                            {summary.debt > summary.debtDeduct && (
                                <span className="ml-1 text-xs text-gray-400">
                                    (nợ {formatCurrencyVND(summary.debt)}, trừ tối đa theo lương)
                                </span>
                            )}
                        </span>
                        <span className="font-medium tabular-nums text-red-600">
                            -{formatCurrencyVND(summary.debtDeduct)}
                        </span>
                    </div>

                    <div className="flex items-center justify-between border-t border-gray-200 pt-2.5">
                        <span className="font-semibold text-gray-900">3. Còn lại trả</span>
                        <span className="text-base font-bold tabular-nums text-blue-700">
                            {formatCurrencyVND(summary.remaining)}
                        </span>
                    </div>
                </div>
            )}
        </FormModal>
    );
}