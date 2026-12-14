"use client";

import { App, Card, Popconfirm, Segmented, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import { ArrowDownLeft, ArrowUpRight, Download, Trash2, Wallet } from "lucide-react";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import { AppButton } from "@/components/common/AppButton";
import { DataTable } from "@/components/common/DataTable";
import { ExportPreviewModal } from "@/components/common/ExportPreviewModal";
import { formatCurrencyVND } from "@/lib/format";
import { hasPermission } from "@/lib/permissions";

interface TransactionItem {
  id: string;
  type: "thu" | "chi";
  source: string;
  sourceId: string;
  amount: number;
  date: string;
  note: string;
  createdAt: string;
}

interface TransactionsSummary {
  totalThu: number;
  totalChi: number;
  net: number;
}

const SOURCE_LABELS: Record<string, string> = {
  repair: "Sửa xe",
  salary: "Trả lương",
  advance: "Ứng lương",
  import_stock: "Nhập kho",
};

export function ThuChiPageClient() {
  const { message } = App.useApp();
  const { data: session } = useSession();
  const userPermissions = (session?.user as { permissions?: string[] } | undefined)?.permissions;
  const canDelete = hasPermission(session?.user?.role, "thu-chi:delete", userPermissions);

  const [tab, setTab] = useState<"all" | "thu" | "chi">("all");
  const [items, setItems] = useState<TransactionItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [summary, setSummary] = useState<TransactionsSummary>({
    totalThu: 0,
    totalChi: 0,
    net: 0,
  });
  const [loading, setLoading] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const fetchTransactions = useCallback(
    async (nextPage: number, nextPageSize: number, nextType: "all" | "thu" | "chi") => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(nextPage),
          pageSize: String(nextPageSize),
          type: nextType,
        });
        const res = await fetch(`/api/transactions?${params.toString()}`, {
          cache: "no-store",
        });
        const payload = (await res.json()) as {
          items?: TransactionItem[];
          total?: number;
          summary?: TransactionsSummary;
          message?: string;
        };
        if (!res.ok) {
          message.error(payload.message || "Không thể tải dữ liệu thu chi.");
          return;
        }
        setItems(payload.items ?? []);
        setTotal(payload.total ?? 0);
        if (payload.summary) {
          setSummary(payload.summary);
        }
      } catch {
        message.error("Lỗi kết nối máy chủ khi tải dữ liệu thu chi.");
      } finally {
        setLoading(false);
      }
    },
    [message]
  );

  useEffect(() => {
    void fetchTransactions(page, pageSize, tab);
  }, [page, pageSize, tab, fetchTransactions]);

  const handleDeleteIds = async (ids: string[]) => {
    setBulkDeleting(true);
    try {
      const res = await fetch("/api/transactions", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        message?: string;
      };
      if (!res.ok) {
        message.error(payload.message || "Không thể xoá giao dịch.");
        return;
      }
      message.success(payload.message || "Đã xoá thành công.");
      setSelectedRowKeys([]);
      await fetchTransactions(page, pageSize, tab);
    } finally {
      setBulkDeleting(false);
    }
  };

  const columns: ColumnsType<TransactionItem> = [
    {
      title: "Ngày",
      dataIndex: "date",
      key: "date",
      width: 130,
      render: (val: string) => (
        <span className="text-[13px] text-gray-700">
          {new Date(val).toLocaleDateString("vi-VN")}
        </span>
      ),
    },
    {
      title: "Loại",
      dataIndex: "type",
      key: "type",
      width: 110,
      render: (val: "thu" | "chi") =>
        val === "thu" ? (
          <Tag color="green">Nguồn thu</Tag>
        ) : (
          <Tag color="red">Nguồn chi</Tag>
        ),
    },
    {
      title: "Nguồn",
      dataIndex: "source",
      key: "source",
      width: 130,
      render: (val: string) => (
        <span className="text-[13px] font-medium text-gray-800">
          {SOURCE_LABELS[val] ?? val}
        </span>
      ),
    },
    {
      title: "Số tiền",
      dataIndex: "amount",
      key: "amount",
      width: 150,
      align: "right",
      render: (val: number, record) => (
        <span
          className={`font-semibold tabular-nums ${record.type === "thu" ? "text-emerald-700" : "text-red-600"
            }`}
        >
          {record.type === "thu" ? "+" : "-"}
          {formatCurrencyVND(val ?? 0)}
        </span>
      ),
    },
    {
      title: "Ghi chú",
      dataIndex: "note",
      key: "note",
      render: (val: string) => (
        <span className="text-[13px] text-gray-600">{val || "—"}</span>
      ),
    },
    ...(canDelete
      ? [
          {
            title: "Thao tác",
            key: "actions",
            width: 100,
            align: "center" as const,
            render: (_: unknown, record: TransactionItem) => (
              <Popconfirm
                title="Xoá giao dịch này?"
                okText="Xoá"
                okType="danger"
                cancelText="Huỷ"
                onConfirm={() => handleDeleteIds([record.id])}
              >
                <button
                  type="button"
                  className="cursor-pointer rounded p-1.5 text-gray-500 hover:bg-red-50 hover:text-red-600"
                  title="Xoá"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </Popconfirm>
            ),
          },
        ]
      : []),
  ];

  return (
    <Card className="shadow-lg">
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-4">
            <div>
              <p className="text-xs font-medium text-gray-500">Lợi nhuận</p>
              <p
                className={`mt-1 text-xl font-bold tabular-nums ${summary.net >= 0 ? "text-blue-700" : "text-red-600"
                  }`}
              >
                {formatCurrencyVND(summary.net)}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <Wallet className="h-5 w-5" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-4">
            <div>
              <p className="text-xs font-medium text-gray-500">Tổng nguồn thu</p>
              <p className="mt-1 text-xl font-bold text-emerald-700 tabular-nums">
                {formatCurrencyVND(summary.totalThu)}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <ArrowDownLeft className="h-5 w-5" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-white p-4">
            <div>
              <p className="text-xs font-medium text-gray-500">Tổng nguồn chi</p>
              <p className="mt-1 text-xl font-bold text-red-600 tabular-nums">
                {formatCurrencyVND(summary.totalChi)}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-red-50 text-red-600">
              <ArrowUpRight className="h-5 w-5" />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Segmented
            value={tab}
            onChange={(val) => {
              setTab(val as "all" | "thu" | "chi");
              setPage(1);
              setSelectedRowKeys([]);
            }}
            options={[
              { label: "Tất cả", value: "all" },
              { label: "Nguồn thu", value: "thu" },
              { label: "Nguồn chi", value: "chi" },
            ]}
          />

          <div className="flex flex-wrap items-center gap-2">
            {canDelete && selectedRowKeys.length > 0 && (
              <Popconfirm
                title={`Xoá ${selectedRowKeys.length} giao dịch đã chọn?`}
                description="Hành động này không thể hoàn tác."
                okText="Xoá"
                okType="danger"
                cancelText="Huỷ"
                onConfirm={() => handleDeleteIds(selectedRowKeys.map(String))}
              >
                <AppButton
                  variant="danger"
                  icon={<Trash2 className="h-4 w-4" />}
                  loading={bulkDeleting}
                >
                  Xoá đã chọn ({selectedRowKeys.length})
                </AppButton>
              </Popconfirm>
            )}
            <AppButton
              icon={<Download className="h-4 w-4" />}
              className="!bg-green-500 !text-white"
              onClick={() => setExportOpen(true)}
            >
              Xuất file
            </AppButton>
          </div>
        </div>

        <DataTable<TransactionItem>
          rowKey="id"
          columns={columns}
          dataSource={items}
          loading={loading}
          page={page}
          pageSize={pageSize}
          total={total}
          onPageChange={(nextPage, nextPageSize) => {
            setPage(nextPage);
            setPageSize(nextPageSize);
          }}
          rowSelection={
            canDelete
              ? {
                  selectedRowKeys,
                  onChange: (keys) => setSelectedRowKeys(keys),
                }
              : undefined
          }
        />

        <ExportPreviewModal<TransactionItem>
          open={exportOpen}
          title="Xem trước dữ liệu Thu chi"
          fileName="thu-chi"
          dataSource={items}
          onClose={() => setExportOpen(false)}
          columns={[
            {
              title: "Ngày",
              key: "date",
              render: (r) => new Date(r.date).toLocaleDateString("vi-VN"),
            },
            {
              title: "Loại",
              key: "type",
              render: (r) => (r.type === "thu" ? "Nguồn thu" : "Nguồn chi"),
            },
            {
              title: "Nguồn",
              key: "source",
              render: (r) => SOURCE_LABELS[r.source] ?? r.source,
            },
            {
              title: "Số tiền",
              key: "amount",
              render: (r) =>
                `${r.type === "thu" ? "+" : "-"}${formatCurrencyVND(r.amount ?? 0)}`,
            },
            {
              title: "Ghi chú",
              key: "note",
              render: (r) => r.note || "—",
            },
          ]}
        />
      </div>
    </Card>
  );
}
