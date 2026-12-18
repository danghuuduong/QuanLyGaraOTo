
"use client";

import {
  App,
  Card,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Segmented,
  Select,
  Tag,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  ArrowRightOutlined,
  DownloadOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  SaveOutlined,
  SearchOutlined,
  WalletOutlined,
  DollarOutlined,
} from "@ant-design/icons";
import { useSession } from "next-auth/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppButton } from "@/components/common/AppButton";
import { DataTable } from "@/components/common/DataTable";
import { ExportPreviewModal } from "@/components/common/ExportPreviewModal";
import { FormModal } from "@/components/common/FormModal";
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
  createdByName?: string;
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
  parking: "Quản lý gửi xe",
  other: "Chi khác",
};

interface ThuChiPageClientProps {
  initialData?: {
    items: TransactionItem[];
    total: number;
    summary: TransactionsSummary;
  };
}

export function ThuChiPageClient({ initialData }: ThuChiPageClientProps) {
  const { message } = App.useApp();
  const { data: session } = useSession();
  const userPermissions = (session?.user as { permissions?: string[] } | undefined)?.permissions;
  const canDelete = hasPermission(session?.user?.role, "thu-chi:delete", userPermissions);

  const [tab, setTab] = useState<"all" | "thu" | "chi">("all");
  const [items, setItems] = useState<TransactionItem[]>(initialData?.items ?? []);
  const [total, setTotal] = useState(initialData?.total ?? 0);
  const [page, setPage] = useState(1);
  const [searchText, setSearchText] = useState("");
  const [creatorFilter, setCreatorFilter] = useState("");
  const [sourceFilter, setSourceFilter] = useState("");
  const [pageSize, setPageSize] = useState(10);
  const [summary, setSummary] = useState<TransactionsSummary>(
    initialData?.summary ?? {
      totalThu: 0,
      totalChi: 0,
      net: 0,
    }
  );
  const [loading, setLoading] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<TransactionItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm<{
    type: "thu" | "chi";
    source: string;
    amount: number;
    note?: string;
  }>();

  const fetchTransactions = useCallback(
    async (
      nextPage: number,
      nextPageSize: number,
      nextType: "all" | "thu" | "chi",
      nextSearch = searchText,
      nextCreator = creatorFilter,
      nextSource = sourceFilter
    ) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(nextPage),
          pageSize: String(nextPageSize),
          type: nextType,
        });
        if (nextSearch.trim()) params.set("search", nextSearch.trim());
        if (nextCreator.trim()) params.set("creator", nextCreator.trim());
        if (nextSource) params.set("source", nextSource);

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
    [searchText, creatorFilter, sourceFilter, message]
  );

  const prevQueryRef = useRef({
    page: 1,
    pageSize: 10,
    tab: "all" as "all" | "thu" | "chi",
    searchText: "",
    creatorFilter: "",
    sourceFilter: "",
    initialized: Boolean(initialData),
  });

  useEffect(() => {
    const prev = prevQueryRef.current;
    if (
      prev.initialized &&
      prev.page === page &&
      prev.pageSize === pageSize &&
      prev.tab === tab &&
      prev.searchText === searchText &&
      prev.creatorFilter === creatorFilter &&
      prev.sourceFilter === sourceFilter
    ) {
      return;
    }
    prevQueryRef.current = {
      page,
      pageSize,
      tab,
      searchText,
      creatorFilter,
      sourceFilter,
      initialized: true,
    };

    const timer = setTimeout(() => {
      void fetchTransactions(page, pageSize, tab, searchText, creatorFilter, sourceFilter);
    }, 250);
    return () => clearTimeout(timer);
  }, [page, pageSize, tab, searchText, creatorFilter, sourceFilter, fetchTransactions]);

  const handleSaveTransaction = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      const endpoint = editingItem
        ? `/api/transactions/${editingItem.id}`
        : "/api/transactions";

      const res = await fetch(endpoint, {
        method: editingItem ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editingItem
            ? {
                type: values.type,
                amount: values.amount,
                note: values.note?.trim() ?? "",
              }
            : {
                type: values.type,
                source: values.source,
                sourceId: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                amount: values.amount,
                date: new Date().toISOString(),
                note: values.note?.trim() ?? "",
              }
        ),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        message?: string;
      };
      if (!res.ok) {
        throw new Error(payload.message ?? "Không thể lưu phiếu thu chi.");
      }

      message.success(
        editingItem
          ? "Đã cập nhật phiếu thu chi."
          : "Đã tạo phiếu thu chi thành công."
      );
      setCreateModalOpen(false);
      setEditingItem(null);
      await fetchTransactions(page, pageSize, tab, searchText, creatorFilter, sourceFilter);
    } catch (err) {
      if (err instanceof Error && err.message) {
        message.error(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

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
      title: "Nguồn",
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
      title: "Đến Từ",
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
    {
      title: "Người tạo",
      dataIndex: "createdByName",
      key: "createdByName",
      width: 150,
      render: (val?: string) => (
        <span className="text-[13px] text-gray-700">{val || "—"}</span>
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
            <div className="flex items-center justify-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setEditingItem(record);
                  form.resetFields();
                  form.setFieldsValue({
                    type: record.type,
                    source: record.source,
                    amount: record.amount,
                    note: record.note,
                  });
                  setCreateModalOpen(true);
                }}
                className="cursor-pointer rounded p-1.5 text-gray-500 hover:bg-blue-50 hover:text-blue-600"
                title="Sửa"
              >
                <EditOutlined className="text-base" />
              </button>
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
                <DeleteOutlined className="text-base" />
              </button>
            </Popconfirm>
            </div>
          ),
        },
      ]
      : []),
  ];

  return (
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
            <WalletOutlined className="text-xl" />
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
            <DollarOutlined className="text-xl" />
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
            <ArrowRightOutlined className="text-xl" />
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
                icon={<DeleteOutlined />}
                loading={bulkDeleting}
              >
                Xoá đã chọn ({selectedRowKeys.length})
              </AppButton>
            </Popconfirm>
          )}
          <AppButton
            icon={<DownloadOutlined />}
            className="!bg-green-500 !text-white"
            onClick={() => setExportOpen(true)}
          >
            Xuất file
          </AppButton>

          <AppButton
            variant="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              setEditingItem(null);
              form.resetFields();
              form.setFieldsValue({
                type: "chi",
                source: "other",
              });
              setCreateModalOpen(true);
            }}
          >
            Thêm phiếu
          </AppButton>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <Input
          value={searchText}
          onChange={(e) => {
            setSearchText(e.target.value);
            setPage(1);
          }}
          placeholder="Tìm ghi chú, mã phiếu..."
          allowClear
          prefix={<SearchOutlined className="mr-1 text-gray-400" />}
          className="!h-[38px] !rounded-[8px] !border-[#E5E7EB] !bg-white"
        />

        <Input
          value={creatorFilter}
          onChange={(e) => {
            setCreatorFilter(e.target.value);
            setPage(1);
          }}
          placeholder="Lọc theo người tạo..."
          allowClear
          prefix={<SearchOutlined className="mr-1 text-gray-400" />}
          className="!h-[38px] !rounded-[8px] !border-[#E5E7EB] !bg-white"
        />

        <Select
          value={sourceFilter || undefined}
          onChange={(val) => {
            setSourceFilter(val ?? "");
            setPage(1);
          }}
          allowClear
          placeholder="Tất cả nguồn"
          className="w-full"
          options={Object.entries(SOURCE_LABELS).map(([value, label]) => ({
            value,
            label,
          }))}
        />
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

      <FormModal
        open={createModalOpen}
        title={editingItem ? "Chỉnh sửa phiếu thu chi" : "Thêm phiếu thu chi"}
        subtitle={
          editingItem
            ? "Cập nhật thông tin giao dịch"
            : "Tạo giao dịch thu hoặc chi mới"
        }
        submitLabel={editingItem ? "Lưu thay đổi" : "Lưu phiếu"}
        submitIcon={editingItem ? <SaveOutlined /> : <PlusOutlined />}
        loading={submitting}
        width={480}
        onSubmit={handleSaveTransaction}
        onCancel={() => {
          setCreateModalOpen(false);
          setEditingItem(null);
        }}
      >
        <Form
          form={form}
          layout="vertical"
          requiredMark={false}
          disabled={submitting}
        >
          <Form.Item
            name="type"
            label="Nguồn"
            rules={[{ required: true, message: "Vui lòng chọn loại" }]}
          >
            <Select
              options={[
                { label: "Chi", value: "chi" },
                { label: "Thu", value: "thu" },
              ]}
            />
          </Form.Item>

          <Form.Item
            name="source"
            label="Đến từ"
            rules={[{ required: true, message: "Vui lòng chọn nguồn" }]}
          >
            <Select
              disabled
              options={[
                { label: "Sửa xe", value: "repair" },
                { label: "Trả lương", value: "salary" },
                { label: "Ứng lương", value: "advance" },
                { label: "Nhập kho", value: "import_stock" },
                { label: "Quản lý gửi xe", value: "parking" },
                { label: "Chi khác", value: "other" },
              ]}
            />
          </Form.Item>

          <Form.Item
            name="amount"
            label="Số tiền (VNĐ)"
            rules={[
              { required: true, message: "Vui lòng nhập số tiền" },
              { type: "number", min: 1, message: "Số tiền phải lớn hơn 0" },
            ]}
          >
            <InputNumber<number>
              min={1}
              step={10000}
              placeholder="100000"
              className="!w-full"
              formatter={(value) =>
                `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
              }
              parser={(value) => Number((value || "").replace(/,/g, ""))}
            />
          </Form.Item>

          <Form.Item name="note" label="Ghi chú">
            <Input.TextArea
              rows={3}
              placeholder="Nhập ghi chú (nếu có)..."
              maxLength={500}
            />
          </Form.Item>
        </Form>
      </FormModal>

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
  );
}
