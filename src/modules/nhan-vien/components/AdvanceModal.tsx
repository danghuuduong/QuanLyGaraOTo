"use client";

import { App, InputNumber, Spin, Table, Tag } from "antd";
import {
    CheckOutlined,
    DollarOutlined,
    EditOutlined,
    CloseOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import { useCallback, useEffect, useState } from "react";
import { FormModal } from "@/components/common/FormModal";
import { formatCurrencyVND } from "@/lib/format";
import type { EmployeeItem, SalaryTransactionItem } from "@/types/employee";

interface AdvanceModalProps {
    open: boolean;
    employee: EmployeeItem | null;
    onClose: () => void;
    onSuccess: () => void;
}

export function AdvanceModal({
    open,
    employee,
    onClose,
    onSuccess,
}: AdvanceModalProps) {
    const { message } = App.useApp();
    const [amount, setAmount] = useState<number | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [history, setHistory] = useState<SalaryTransactionItem[]>([]);
    const [loadingHistory, setLoadingHistory] = useState(false);
    const [editingTxId, setEditingTxId] = useState<string | null>(null);
    const [editingAmount, setEditingAmount] = useState<number | null>(null);

    const fetchHistory = useCallback(async () => {
        if (!employee) return;
        setLoadingHistory(true);
        try {
            const res = await fetch(`/api/employees/${employee.id}`, {
                cache: "no-store",
            });
            const payload = (await res.json().catch(() => ({}))) as {
                salaryTransactions?: SalaryTransactionItem[];
            };
            if (res.ok) {
                setHistory(
                    (payload.salaryTransactions ?? []).filter(
                        (tx) => tx.type === "advance"
                    )
                );
            }
        } finally {
            setLoadingHistory(false);
        }
    }, [employee]);

    useEffect(() => {
        if (open) {
            setAmount(null);
            setEditingTxId(null);
            setEditingAmount(null);
            void fetchHistory();
        }
    }, [open, employee?.id, fetchHistory]);

    const handleSubmit = async () => {
        if (!employee) return;
        if (!amount || amount <= 0) {
            message.warning("Vui lòng nhập số tiền ứng hợp lệ.");
            return;
        }
        setSubmitting(true);
        try {
            const now = dayjs();
            const response = await fetch(`/api/employees/${employee.id}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "create_salary_tx",
                    type: "advance",
                    amount: Number(amount),
                    month: now.format("YYYY-MM"),
                    paidAt: now.toISOString(),
                    note: "",
                }),
            });
            const data = (await response.json().catch(() => ({}))) as {
                message?: string;
            };
            if (!response.ok) {
                message.error(data.message || "Không thể lưu tiền ứng.");
                return;
            }
            message.success(data.message || "Ứng tiền thành công.");
            setAmount(null);
            void fetchHistory();
            onSuccess();
        } catch {
            message.error("Lỗi kết nối máy chủ.");
        } finally {
            setSubmitting(false);
        }
    };

    const handleUpdateAdvance = async (txId: string) => {
        if (!employee || !editingAmount || editingAmount <= 0) {
            message.warning("Vui lòng nhập số tiền hợp lệ.");
            return;
        }
        try {
            const res = await fetch(`/api/employees/${employee.id}`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    action: "update_salary_tx",
                    txId,
                    amount: Number(editingAmount),
                }),
            });
            const data = (await res.json().catch(() => ({}))) as {
                message?: string;
            };
            if (!res.ok) {
                message.error(data.message || "Không thể cập nhật.");
                return;
            }
            message.success(data.message || "Cập nhật thành công.");
            setEditingTxId(null);
            setEditingAmount(null);
            await fetchHistory();
            onSuccess();
        } catch {
            message.error("Lỗi kết nối máy chủ.");
        }
    };

    const columns: ColumnsType<SalaryTransactionItem> = [
        {
            title: "Ngày",
            dataIndex: "transactionDate",
            key: "transactionDate",
            width: 100,
            render: (val: string) => (
                <span className="text-xs text-gray-600">
                    {dayjs(val).format("DD/MM/YYYY")}
                </span>
            ),
        },
        {
            title: "Số tiền",
            dataIndex: "amount",
            key: "amount",
            align: "right",
            render: (val: number, record) =>
                editingTxId === record.id ? (
                    <InputNumber<number>
                        size="small"
                        min={1}
                        value={editingAmount}
                        onChange={(v) => setEditingAmount(v)}
                        formatter={(v) =>
                            `${v ?? ""}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
                        }
                        parser={(v) => Number((v ?? "0").replace(/,/g, ""))}
                        className="!w-28"
                    />
                ) : (
                    <span className="text-xs font-semibold text-amber-700 tabular-nums">
                        {formatCurrencyVND(val)}
                    </span>
                ),
        },
        {
            title: "Trạng thái",
            key: "status",
            width: 120,
            align: "center",
            render: (_: unknown, record) => {
                const settled = record.settledAmount ?? 0;
                if (settled >= record.amount) {
                    return <Tag color="green">Đã thanh toán</Tag>;
                }
                if (settled > 0) {
                    return (
                        <Tag color="orange">
                            Còn {formatCurrencyVND(record.amount - settled)}
                        </Tag>
                    );
                }
                return <Tag color="red">Chưa thanh toán</Tag>;
            },
        },
        {
            title: "",
            key: "actions",
            width: 64,
            align: "center",
            render: (_: unknown, record) => {
                if (editingTxId === record.id) {
                    return (
                        <div className="flex items-center justify-center gap-1">
                            <button
                                type="button"
                                onClick={() => void handleUpdateAdvance(record.id)}
                                className="cursor-pointer rounded p-1 text-emerald-600 hover:bg-emerald-50"
                                title="Lưu"
                            >
                                <CheckOutlined className="text-sm" />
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
                                <CloseOutlined className="text-sm" />
                            </button>
                        </div>
                    );
                }
                const canEdit = (record.settledAmount ?? 0) === 0 && record.amount > 0;
                return canEdit ? (
                    <button
                        type="button"
                        onClick={() => {
                            setEditingTxId(record.id);
                            setEditingAmount(record.amount);
                        }}
                        className="cursor-pointer rounded p-1 text-gray-500 hover:bg-blue-50 hover:text-blue-600"
                        title="Sửa số tiền"
                    >
                        <EditOutlined className="text-sm" />
                    </button>
                ) : null;
            },
        },
    ];

    return (
        <FormModal
            open={open}
            width={680}
            title="Ứng tiền"
            subtitle={
                employee
                    ? `${employee.name} • Đang nợ: ${formatCurrencyVND(employee.debtAmount ?? 0)}`
                    : undefined
            }
            submitLabel="Xác nhận ứng"
            submitIcon={<DollarOutlined />}
            loading={submitting}
            onSubmit={handleSubmit}
            onCancel={onClose}
        >
            <div className="space-y-1.5">
                <label className="text-[13px] font-medium text-gray-800">
                    Số tiền ứng
                </label>
                <InputNumber<number>
                    min={1}
                    autoFocus
                    value={amount}
                    onChange={(val) => setAmount(val)}
                    onPressEnter={() => void handleSubmit()}
                    disabled={submitting}
                    className="!w-full"
                    placeholder="Nhập số tiền muốn ứng"
                    formatter={(value) =>
                        `${value ?? ""}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
                    }
                    parser={(value) => Number((value ?? "0").replace(/,/g, ""))}
                    addonAfter="đ"
                />
            </div>

            <div className="mt-4 border-t border-gray-200 pt-3">
                <div className="mb-2 text-[13px] font-medium text-gray-800">
                    Lịch sử ứng tiền
                </div>
                {loadingHistory ? (
                    <div className="flex justify-center py-6">
                        <Spin size="small" />
                    </div>
                ) : (
                    <Table<SalaryTransactionItem>
                        rowKey="id"
                        size="small"
                        columns={columns}
                        dataSource={history}
                        pagination={false}
                        scroll={{ y: 200 }}
                        locale={{ emptyText: "Chưa có lịch sử ứng tiền" }}
                    />
                )}
            </div>
        </FormModal>
    );
}