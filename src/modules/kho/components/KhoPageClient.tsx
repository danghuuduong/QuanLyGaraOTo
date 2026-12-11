"use client";

import { App, Card, Input, Segmented, Select, Tooltip } from "antd";
import type { ColumnsType } from "antd/es/table";
import { Copy, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppButton } from "@/components/common/AppButton";
import { ConfirmModal } from "@/components/common/ConfirmModal";
import { DataTable } from "@/components/common/DataTable";
import { StatusTag } from "@/components/common/StatusTag";
import { useHeaderSearch } from "@/components/layout/AppLayout";
import { formatCurrencyVND, formatDateDDMMYYYY } from "@/lib/format";
import { MATERIAL_STATUS_META } from "@/lib/material-status";
import type { KhoTab, MaterialItem, MaterialsListResponse } from "@/types/material";
import { ImportStockModal, type MaterialModalMode } from "./ImportStockModal";
import { KhoStatsCards } from "./KhoStatsCards";

interface StockExportHistoryItem {
  id: string;
  sourceId: string;
  date: string;
  customerName: string;
  plate: string;
  companyName: string;
  staffNames: string[];
  note: string;
  items: {
    materialId: string;
    code: string;
    name: string;
    qty: number;
  }[];
}

type KhoViewTab = KhoTab | "export_history";

interface KhoPageClientProps {
  initialData: MaterialsListResponse;
}

export function KhoPageClient({ initialData }: KhoPageClientProps) {
  const { message } = App.useApp();
  const { headerSearch } = useHeaderSearch();

  const [data, setData] = useState<MaterialsListResponse>(initialData);
  const [activeTab, setActiveTab] = useState<"materials" | "export_history">(
    "materials"
  );
  const [statusFilter, setStatusFilter] = useState<KhoTab>("all");
  const [exportData, setExportData] = useState<{
    items: StockExportHistoryItem[];
    total: number;
    page: number;
    pageSize: number;
  }>({ items: [], total: 0, page: 1, pageSize: 10 });
  const [exportLoading, setExportLoading] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [page, setPage] = useState(initialData.page);
  const [pageSize, setPageSize] = useState(initialData.pageSize);
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<MaterialModalMode>("create");
  const [targetItem, setTargetItem] = useState<MaterialItem | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<MaterialItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isFirstRender = useRef(true);

  const effectiveSearch = (localSearch || headerSearch).trim();

  const fetchExportHistory = useCallback(
    async (params: {
      nextPage: number;
      nextPageSize: number;
      nextSearch: string;
    }) => {
      setExportLoading(true);
      try {
        const searchParams = new URLSearchParams({
          page: String(params.nextPage),
          pageSize: String(params.nextPageSize),
          search: params.nextSearch,
        });
        const response = await fetch(
          `/api/kho/lich-su-xuat-kho?${searchParams.toString()}`,
          { cache: "no-store" }
        );
        const payload = (await response.json()) as {
          items?: StockExportHistoryItem[];
          total?: number;
          page?: number;
          pageSize?: number;
          message?: string;
        };
        if (!response.ok) {
          message.error(payload.message || "Không thể tải lịch sử xuất kho.");
          return;
        }
        setExportData({
          items: payload.items ?? [],
          total: payload.total ?? 0,
          page: payload.page ?? params.nextPage,
          pageSize: payload.pageSize ?? params.nextPageSize,
        });
      } catch {
        message.error("Lỗi kết nối máy chủ khi tải lịch sử xuất kho.");
      } finally {
        setExportLoading(false);
      }
    },
    [message]
  );

  const fetchMaterials = useCallback(
    async (params: {
      nextPage: number;
      nextPageSize: number;
      nextTab: KhoTab;
      nextSearch: string;
    }) => {
      setLoading(true);
      try {
        const searchParams = new URLSearchParams({
          page: String(params.nextPage),
          pageSize: String(params.nextPageSize),
          tab: params.nextTab,
          search: params.nextSearch,
        });
        const response = await fetch(`/api/materials?${searchParams.toString()}`, {
          cache: "no-store",
        });
        const payload = (await response.json()) as MaterialsListResponse & {
          message?: string;
        };

        if (!response.ok) {
          message.error(payload.message || "Không thể tải dữ liệu kho.");
          return;
        }

        setData(payload);
      } catch {
        message.error("Lỗi kết nối máy chủ khi tải danh sách kho.");
      } finally {
        setLoading(false);
      }
    },
    [message]
  );

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const timer = setTimeout(() => {
      if (activeTab === "export_history") {
        void fetchExportHistory({
          nextPage: page,
          nextPageSize: pageSize,
          nextSearch: effectiveSearch,
        });
      } else {
        void fetchMaterials({
          nextPage: page,
          nextPageSize: pageSize,
          nextTab: statusFilter,
          nextSearch: effectiveSearch,
        });
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [
    page,
    pageSize,
    activeTab,
    statusFilter,
    effectiveSearch,
    fetchMaterials,
    fetchExportHistory,
  ]);

  const handleTabChange = (nextTab: KhoTab) => {
    setTab(nextTab);
    setPage(1);
  };

  const handleSearchInput = (value: string) => {
    setLocalSearch(value);
    setPage(1);
  };

  const handlePageChange = (nextPage: number, nextSize: number) => {
    setPage(nextPage);
    setPageSize(nextSize);
  };

  const openCreateModal = () => {
    setModalMode("create");
    setTargetItem(null);
    setModalOpen(true);
  };

  const openEditModal = (record: MaterialItem) => {
    setModalMode("edit");
    setTargetItem(record);
    setModalOpen(true);
  };

  const openCopyModal = (record: MaterialItem) => {
    setModalMode("copy");
    setTargetItem(record);
    setModalOpen(true);
  };

  const handleModalSuccess = () => {
    if (modalMode !== "edit" && page !== 1) {
      setPage(1);
      return;
    }
    void fetchMaterials({
      nextPage: page,
      nextPageSize: pageSize,
      nextTab: statusFilter,
      nextSearch: effectiveSearch,
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);

    try {
      const response = await fetch(`/api/materials/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const payload = (await response.json().catch(() => ({}))) as {
        message?: string;
      };

      if (!response.ok) {
        message.error(payload.message || "Không thể xóa vật tư.");
        return;
      }

      message.success(payload.message || "Đã xóa vật tư khỏi kho.");
      setDeleteTarget(null);

      const nextPage = data.items.length === 1 && page > 1 ? page - 1 : page;
      if (nextPage !== page) {
        setPage(nextPage);
      } else {
        void fetchMaterials({
          nextPage,
          nextPageSize: pageSize,
          nextTab: statusFilter,
          nextSearch: effectiveSearch,
        });
      }
    } catch {
      message.error("Lỗi kết nối máy chủ khi xóa vật tư.");
    } finally {
      setDeleting(false);
    }
  };

  const columns: ColumnsType<MaterialItem> = [
    {
      title: "Tên vật tư",
      dataIndex: "name",
      key: "name",
      render: (value: string) => (
        <span className="font-semibold text-gray-900">{value}</span>
      ),
    },
    {
      title: "Mã",
      dataIndex: "code",
      key: "code",
      width: 130,
      render: (value: string) => (
        <span className="text-gray-700">{value}</span>
      ),
    },
    {
      title: "Số lượng",
      dataIndex: "stock",
      key: "stock",
      width: 100,
      align: 'center',

      render: (value: number) => (
        <span className="font-medium text-gray-900 tabular-nums">{value}</span>
      ),
    },
    {
      title: "Tiền đã mua",
      dataIndex: "totalPurchased",
      key: "totalPurchased",
      width: 150,
      align: "right",
      render: (totalPurchased?: number) => {
        if (!totalPurchased || totalPurchased <= 0) {
          return <span className="text-gray-400">Chưa nhập tiền</span>;
        }
        return (
          <span className="font-medium text-emerald-700 tabular-nums">
            {formatCurrencyVND(totalPurchased)}
          </span>
        );
      },
    },
    {
      title: "Ngày nhập hàng",
      dataIndex: "lastImportedAt",
      key: "lastImportedAt",
      width: 150,
      render: (value: string) => (
        <span className="text-gray-700 tabular-nums">
          {formatDateDDMMYYYY(value)}
        </span>
      ),
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      key: "status",
      width: 130,
      align: 'center',
      render: (status: MaterialItem["status"]) => {
        const meta = MATERIAL_STATUS_META[status];
        return <StatusTag tone={meta.tone}>{meta.label}</StatusTag>;
      },
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 112,
      align: "center",
      render: (_value, record) => (
        <div className="flex items-center justify-center gap-1 cursor-pointer">
          <Tooltip title="Chỉnh sửa">
            <button
              type="button"
              aria-label={`Chỉnh sửa ${record.name}`}
              onClick={() => openEditModal(record)}
              className=" cursor-pointer inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-gray-500 transition-colors hover:bg-[#FEEFE6] hover:text-[#F25C05]"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </Tooltip>

          <Tooltip title="Sao chép">
            <button
              type="button"
              aria-label={`Sao chép ${record.name}`}
              onClick={() => openCopyModal(record)}
              className=" cursor-pointer inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-gray-500 transition-colors hover:bg-[#DBEAFE] hover:text-[#3B82F6]"
            >
              <Copy className="h-3.5 w-3.5" />
            </button>
          </Tooltip>

          <Tooltip title="Xóa">
            <button
              type="button"
              aria-label={`Xóa ${record.name}`}
              onClick={() => setDeleteTarget(record)}
              className=" cursor-pointer inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-gray-500 transition-colors hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
        </div>
      ),
    },
  ];

  const exportColumns: ColumnsType<StockExportHistoryItem> = [
    {
      title: "Ngày xuất",
      dataIndex: "date",
      key: "date",
      width: 120,
      render: (val: string) => (
        <span className="tabular-nums text-gray-700">
          {formatDateDDMMYYYY(val)}
        </span>
      ),
    },
    {
      title: "Khách hàng / Biển số",
      key: "customer",
      width: 180,
      render: (_val, record) => (
        <div>
          <p className="font-medium text-gray-900">{record.customerName}</p>
          <p className="text-xs text-gray-500">{record.plate}</p>
        </div>
      ),
    },
    {
      title: "Công ty",
      dataIndex: "companyName",
      key: "companyName",
      width: 150,
      render: (val: string) => (
        <span className="text-gray-700">{val || "—"}</span>
      ),
    },
    {
      title: "Thợ sửa xe",
      dataIndex: "staffNames",
      key: "staffNames",
      width: 160,
      render: (staffs: string[]) => (
        <span className="text-gray-700">
          {staffs?.length ? staffs.join(", ") : "—"}
        </span>
      ),
    },
    {
      title: "Vật tư đã xuất",
      dataIndex: "items",
      key: "items",
      render: (items: StockExportHistoryItem["items"]) =>
        items?.length ? (
          <div className="flex flex-wrap gap-1.5">
            {items.map((item, idx) => (
              <span
                key={`${item.materialId}-${idx}`}
                className="inline-flex items-center rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-800"
              >
                {item.name} ({item.code}) × <strong>{item.qty}</strong>
              </span>
            ))}
          </div>
        ) : (
          <span className="text-gray-400">—</span>
        ),
    },
    {
      title: "Ghi chú",
      dataIndex: "note",
      key: "note",
      width: 180,
      render: (val: string) => (
        <span className="text-gray-600">{val || "—"}</span>
      ),
    },
  ];

  return (
    <Card className="shadow-lg">
      <div className="space-y-4">
        <KhoStatsCards stats={data.stats} />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="overflow-x-auto">
            <Segmented
              value={activeTab}
              onChange={(val) => {
                setActiveTab(val as "materials" | "export_history");
                setPage(1);
              }}
              options={[
                { label: "Kho vật tư", value: "materials" },
                { label: "Lịch sử xuất kho", value: "export_history" },
              ]}
            />
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            {activeTab === "materials" && (
              <Select
                value={statusFilter}
                onChange={(val) => {
                  setStatusFilter(val as KhoTab);
                  setPage(1);
                }}
                className="w-full sm:!w-44"
                options={[
                  { label: "Tất cả trạng thái", value: "all" },
                  { label: "Tồn kho", value: "in_stock" },
                  { label: "Sắp hết", value: "low_stock" },
                  { label: "Hết hàng", value: "out_of_stock" },
                ]}
              />
            )}

            <div className="w-full sm:w-64">
              <Input
                value={localSearch}
                onChange={(e) => handleSearchInput(e.target.value)}
                placeholder="Tìm vật tư..."
                allowClear
                prefix={<Search className="mr-1 h-4 w-4 text-gray-400" />}
                className="!h-[38px] !rounded-[8px] !border-[#E5E7EB] !bg-white"
              />
            </div>

            <AppButton
              variant="primary"
              icon={<Plus className="h-4 w-4" />}
              onClick={openCreateModal}
              className="!h-[38px] !px-4"
            >
              Nhập kho
            </AppButton>
          </div>
        </div>

        {activeTab === "export_history" ? (
          <DataTable<StockExportHistoryItem>
            rowKey="id"
            columns={exportColumns}
            dataSource={exportData.items}
            loading={exportLoading}
            page={exportData.page}
            pageSize={exportData.pageSize}
            total={exportData.total}
            onPageChange={handlePageChange}
          />
        ) : (
          <DataTable<MaterialItem>
          rowKey="id"
          columns={columns}
          dataSource={data.items}
          loading={loading}
          page={data.page}
          pageSize={data.pageSize}
          total={data.total}
          onPageChange={handlePageChange}
        />
        )}

        <ImportStockModal
          open={modalOpen}
          mode={modalMode}
          targetItem={targetItem}
          onClose={() => setModalOpen(false)}
          onSuccess={handleModalSuccess}
        />

        <ConfirmModal
          open={Boolean(deleteTarget)}
          title="Xác nhận xóa vật tư ?"
          description={
            deleteTarget ? (
              <span>
                Bạn có chắc chắn muốn xóa vật tư{" "}
                <strong className="text-gray-900">{deleteTarget.name}</strong> (
                {deleteTarget.code}) khỏi kho? Thao tác này không thể hoàn tác.
              </span>
            ) : null
          }
          confirmLabel="Xóa"
          loading={deleting}
          onConfirm={handleConfirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    </Card>
  );
}
