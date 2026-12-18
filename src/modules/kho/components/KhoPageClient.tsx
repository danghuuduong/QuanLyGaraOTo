"use client";

import { App, Card, Input, Popconfirm, Segmented, Select, Tooltip } from "antd";
import {
  CopyOutlined,
  DownloadOutlined,
  EditOutlined,
  PlusOutlined,
  SearchOutlined,
  DeleteOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { AppButton } from "@/components/common/AppButton";
import { hasPermission } from "@/lib/permissions";
import { ConfirmModal } from "@/components/common/ConfirmModal";
import { DataTable } from "@/components/common/DataTable";
import { ExportPreviewModal } from "@/components/common/ExportPreviewModal";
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

interface StockImportHistoryItem {
  id: string;
  materialId: string;
  materialCode: string;
  materialName: string;
  quantity: number;
  importPrice: number;
  importedAt: string;
  note: string;
}

type KhoActiveTab = "materials" | "export_history" | "import_history";

interface KhoPageClientProps {
  initialData: MaterialsListResponse;
}

export function KhoPageClient({ initialData }: KhoPageClientProps) {
  const { message, modal } = App.useApp();
  const { headerSearch } = useHeaderSearch();
  const { data: session } = useSession();
  const role = session?.user?.role;
  const userPermissions = (session?.user as { permissions?: string[] } | undefined)
    ?.permissions;
  const canCreate = hasPermission(role, "kho:create", userPermissions);
  const canEdit = hasPermission(role, "kho:edit", userPermissions);
  const canDelete = hasPermission(role, "kho:delete", userPermissions);

  const [data, setData] = useState<MaterialsListResponse>(initialData);
  const [activeTab, setActiveTab] = useState<KhoActiveTab>("materials");
  const [statusFilter, setStatusFilter] = useState<KhoTab>("all");
  const [exportData, setExportData] = useState<{
    items: StockExportHistoryItem[];
    total: number;
    page: number;
    pageSize: number;
  }>({ items: [], total: 0, page: 1, pageSize: 10 });
  const [exportLoading, setExportLoading] = useState(false);
  const [importData, setImportData] = useState<{
    items: StockImportHistoryItem[];
    total: number;
    page: number;
    pageSize: number;
  }>({ items: [], total: 0, page: 1, pageSize: 10 });
  const [importLoading, setImportLoading] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [page, setPage] = useState(initialData.page);
  const [pageSize, setPageSize] = useState(initialData.pageSize);
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<MaterialModalMode>("create");
  const [targetItem, setTargetItem] = useState<MaterialItem | null>(null);
  const [selectedMaterialKeys, setSelectedMaterialKeys] = useState<React.Key[]>([]);
  const [selectedExportKeys, setSelectedExportKeys] = useState<React.Key[]>([]);
  const [selectedImportKeys, setSelectedImportKeys] = useState<React.Key[]>([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<MaterialItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const prevQueryRef = useRef({
    page: initialData.page,
    pageSize: initialData.pageSize,
    activeTab: "materials" as string,
    statusFilter: "all" as string,
    effectiveSearch: "",
  });

  const effectiveSearch = (localSearch || headerSearch).trim();

  const selectedCount =
    activeTab === "materials"
      ? selectedMaterialKeys.length
      : activeTab === "export_history"
        ? selectedExportKeys.length
        : selectedImportKeys.length;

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

  const fetchImportHistory = useCallback(
    async (params: {
      nextPage: number;
      nextPageSize: number;
      nextSearch: string;
    }) => {
      setImportLoading(true);
      try {
        const searchParams = new URLSearchParams({
          page: String(params.nextPage),
          pageSize: String(params.nextPageSize),
          search: params.nextSearch,
        });
        const response = await fetch(
          `/api/kho/lich-su-nhap-kho?${searchParams.toString()}`,
          { cache: "no-store" }
        );
        const payload = (await response.json()) as {
          items?: StockImportHistoryItem[];
          total?: number;
          page?: number;
          pageSize?: number;
          message?: string;
        };
        if (!response.ok) {
          message.error(payload.message || "Không thể tải lịch sử nhập kho.");
          return;
        }
        setImportData({
          items: payload.items ?? [],
          total: payload.total ?? 0,
          page: payload.page ?? params.nextPage,
          pageSize: payload.pageSize ?? params.nextPageSize,
        });
      } catch {
        message.error("Lỗi kết nối máy chủ khi tải lịch sử nhập kho.");
      } finally {
        setImportLoading(false);
      }
    },
    [message]
  );

  useEffect(() => {
    const prev = prevQueryRef.current;
    if (
      prev.page === page &&
      prev.pageSize === pageSize &&
      prev.activeTab === activeTab &&
      prev.statusFilter === statusFilter &&
      prev.effectiveSearch === effectiveSearch
    ) {
      return;
    }
    prevQueryRef.current = {
      page,
      pageSize,
      activeTab,
      statusFilter,
      effectiveSearch,
    };

    const timer = setTimeout(() => {
      if (activeTab === "export_history") {
        void fetchExportHistory({
          nextPage: page,
          nextPageSize: pageSize,
          nextSearch: effectiveSearch,
        });
      } else if (activeTab === "import_history") {
        void fetchImportHistory({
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
    fetchImportHistory,
  ]);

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

  const openImportMoreModal = (record: MaterialItem) => {
    setModalMode("import_more");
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
    if (activeTab === "import_history") {
      void fetchImportHistory({
        nextPage: page,
        nextPageSize: pageSize,
        nextSearch: effectiveSearch,
      });
    }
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

  const handleBulkDelete = () => {
    const isExport = activeTab === "export_history";
    const isImport = activeTab === "import_history";
    const ids = (
      isExport
        ? selectedExportKeys
        : isImport
          ? selectedImportKeys
          : selectedMaterialKeys
    ).map(String);

    modal.confirm({
      title: isExport
        ? `Xoá ${ids.length} bản ghi lịch sử xuất kho?`
        : isImport
          ? `Xoá ${ids.length} bản ghi lịch sử nhập kho?`
          : `Xoá ${ids.length} vật tư đã chọn?`,
      content: "Hành động này không thể hoàn tác.",
      okText: "Xoá",
      okType: "danger",
      cancelText: "Huỷ",
      onOk: async () => {
        setBulkDeleting(true);
        try {
          const res = await fetch(
            isExport
              ? "/api/kho/lich-su-xuat-kho"
              : isImport
                ? "/api/kho/lich-su-nhap-kho"
                : "/api/materials",
            {
              method: "DELETE",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ids }),
            }
          );
          const payload = (await res.json().catch(() => ({}))) as {
            message?: string;
          };
          if (!res.ok) {
            message.error(payload.message || "Không thể xoá.");
            return;
          }
          message.success(payload.message || "Đã xoá thành công.");
          if (isExport) {
            setSelectedExportKeys([]);
            void fetchExportHistory({
              nextPage: page,
              nextPageSize: pageSize,
              nextSearch: effectiveSearch,
            });
          } else if (isImport) {
            setSelectedImportKeys([]);
            void fetchImportHistory({
              nextPage: page,
              nextPageSize: pageSize,
              nextSearch: effectiveSearch,
            });
          } else {
            setSelectedMaterialKeys([]);
            void fetchMaterials({
              nextPage: page,
              nextPageSize: pageSize,
              nextTab: statusFilter,
              nextSearch: effectiveSearch,
            });
          }
        } catch {
          message.error("Lỗi kết nối máy chủ khi xoá.");
        } finally {
          setBulkDeleting(false);
        }
      },
    });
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
      render: (value: string) => <span className="text-gray-700">{value}</span>,
    },
    {
      title: "Số lượng",
      dataIndex: "stock",
      key: "stock",
      width: 100,
      align: "center",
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
      align: "center",
      render: (status: MaterialItem["status"]) => {
        const meta = MATERIAL_STATUS_META[status];
        return <StatusTag tone={meta.tone}>{meta.label}</StatusTag>;
      },
    },
    ...(canCreate || canEdit || canDelete
      ? [
        {
          title: "Thao tác",
          key: "actions",
          width: 140,
          align: "center" as const,
          render: (_value: unknown, record: MaterialItem) => (
            <div className="flex items-center justify-center gap-1">
              {canCreate && (
                <Tooltip title="Nhập thêm">
                  <button
                    type="button"
                    aria-label={`Nhập thêm ${record.name}`}
                    onClick={() => openImportMoreModal(record)}
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] text-gray-500 transition-colors hover:bg-emerald-50 hover:text-emerald-600"
                  >
                    <PlusOutlined className="text-sm" />
                  </button>
                </Tooltip>
              )}

              {canEdit && (
                <Tooltip title="Chỉnh sửa">
                  <button
                    type="button"
                    aria-label={`Chỉnh sửa ${record.name}`}
                    onClick={() => openEditModal(record)}
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] text-gray-500 transition-colors hover:bg-[#FEEFE6] hover:text-[#F25C05]"
                  >
                    <EditOutlined className="text-sm" />
                  </button>
                </Tooltip>
              )}

              {/* {canCreate && (
                <Tooltip title="Sao chép">
                  <button
                    type="button"
                    aria-label={`Sao chép ${record.name}`}
                    onClick={() => openCopyModal(record)}
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] text-gray-500 transition-colors hover:bg-[#DBEAFE] hover:text-[#3B82F6]"
                  >
                    <CopyOutlined className="text-sm" />
                  </button>
                </Tooltip>
              )} */}

              {canDelete && (
                <Tooltip title="Xóa">
                  <button
                    type="button"
                    aria-label={`Xóa ${record.name}`}
                    onClick={() => setDeleteTarget(record)}
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] text-gray-500 transition-colors hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
                  >
                    <DeleteOutlined className="text-sm" />
                  </button>
                </Tooltip>
              )}
            </div>
          ),
        },
      ]
      : []),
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
    ...(canDelete
      ? [
        {
          title: "Thao tác",
          key: "actions",
          width: 80,
          align: "center" as const,
          render: (_: unknown, record: StockExportHistoryItem) => (
            <Popconfirm
              title="Xoá bản ghi xuất kho này?"
              okText="Xoá"
              okType="danger"
              cancelText="Huỷ"
              onConfirm={async () => {
                try {
                  const res = await fetch("/api/kho/lich-su-xuat-kho", {
                    method: "DELETE",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ ids: [record.id] }),
                  });
                  const payload = (await res.json().catch(() => ({}))) as {
                    message?: string;
                  };
                  if (!res.ok) {
                    message.error(payload.message || "Không thể xoá.");
                    return;
                  }
                  message.success(payload.message || "Đã xoá.");
                  void fetchExportHistory({
                    nextPage: page,
                    nextPageSize: pageSize,
                    nextSearch: effectiveSearch,
                  });
                } catch {
                  message.error("Lỗi kết nối máy chủ khi xoá.");
                }
              }}
            >
              <button
                type="button"
                className="cursor-pointer rounded p-1.5 text-gray-500 hover:bg-red-50 hover:text-red-600"
                title="Xoá"
              >
                <DeleteOutlined />
              </button>
            </Popconfirm>
          ),
        },
      ]
      : []),
  ];

  const importColumns: ColumnsType<StockImportHistoryItem> = [
    {
      title: "Ngày nhập",
      dataIndex: "importedAt",
      key: "importedAt",
      width: 140,
      render: (val: string) => (
        <span className="text-[13px] text-gray-700">
          {new Date(val).toLocaleDateString("vi-VN")}
        </span>
      ),
    },
    {
      title: "Mã vật tư",
      dataIndex: "materialCode",
      key: "materialCode",
      width: 130,
      render: (val: string) => (
        <span className="font-mono text-[13px] font-medium text-gray-900">
          {val}
        </span>
      ),
    },
    {
      title: "Tên vật tư",
      dataIndex: "materialName",
      key: "materialName",
      width: 220,
      render: (val: string) => (
        <span className="text-[13px] font-medium text-gray-900">{val}</span>
      ),
    },
    {
      title: "Số lượng",
      dataIndex: "quantity",
      key: "quantity",
      width: 110,
      align: "right",
      render: (val: number) => (
        <span className="font-semibold text-emerald-700">
          +{val.toLocaleString("vi-VN")}
        </span>
      ),
    },
    {
      title: "Giá nhập",
      dataIndex: "importPrice",
      key: "importPrice",
      width: 140,
      align: "right",
      render: (val: number) => (
        <span className="text-[13px] text-gray-700">
          {val.toLocaleString("vi-VN")} đ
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
          width: 80,
          align: "center" as const,
          render: (_: unknown, record: StockImportHistoryItem) => (
            <Popconfirm
              title="Xoá bản ghi nhập kho này?"
              okText="Xoá"
              okType="danger"
              cancelText="Huỷ"
              onConfirm={async () => {
                try {
                  const res = await fetch("/api/kho/lich-su-nhap-kho", {
                    method: "DELETE",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ ids: [record.id] }),
                  });
                  const payload = (await res.json().catch(() => ({}))) as {
                    message?: string;
                  };
                  if (!res.ok) {
                    message.error(payload.message || "Không thể xoá.");
                    return;
                  }
                  message.success(payload.message || "Đã xoá.");
                  void fetchImportHistory({
                    nextPage: page,
                    nextPageSize: pageSize,
                    nextSearch: effectiveSearch,
                  });
                } catch {
                  message.error("Lỗi kết nối máy chủ khi xoá.");
                }
              }}
            >
              <button
                type="button"
                className="cursor-pointer rounded p-1.5 text-gray-500 hover:bg-red-50 hover:text-red-600"
                title="Xoá"
              >
                <DeleteOutlined />
              </button>
            </Popconfirm>
          ),
        },
      ]
      : []),
  ];

  return (
    <div className="space-y-4">
      <KhoStatsCards stats={data.stats} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="overflow-x-auto">
          <Segmented
            value={activeTab}
            onChange={(val) => {
              setActiveTab(val as KhoActiveTab);
              setPage(1);
            }}
            options={[
              { label: "Kho vật tư", value: "materials" },
              { label: "Lịch sử nhập kho", value: "import_history" },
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
              prefix={<SearchOutlined className="mr-1 text-gray-400" />}
              className="!h-[38px] !rounded-[8px] !border-[#E5E7EB] !bg-white"
            />
          </div>

          {canDelete && selectedCount > 0 && (
            <AppButton
              variant="danger"
              icon={<DeleteOutlined />}
              loading={bulkDeleting}
              onClick={handleBulkDelete}
              className="!h-[38px] !px-4"
            >
              Xoá đã chọn ({selectedCount})
            </AppButton>
          )}

          <AppButton
            icon={<DownloadOutlined />}
            className="!h-[38px] !bg-green-500 !px-4 !text-white"
            onClick={() => setExportOpen(true)}
          >
            Xuất file
          </AppButton>

          {canCreate && (
            <AppButton
              variant="primary"
              icon={<PlusOutlined />}
              onClick={openCreateModal}
              className="!h-[38px] !px-4"
            >
              Nhập kho
            </AppButton>
          )}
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
          rowSelection={
            canDelete
              ? {
                selectedRowKeys: selectedExportKeys,
                onChange: (keys) => setSelectedExportKeys(keys),
              }
              : undefined
          }
        />
      ) : activeTab === "import_history" ? (
        <DataTable<StockImportHistoryItem>
          rowKey="id"
          columns={importColumns}
          dataSource={importData.items}
          loading={importLoading}
          page={importData.page}
          pageSize={importData.pageSize}
          total={importData.total}
          onPageChange={handlePageChange}
          rowSelection={
            canDelete
              ? {
                selectedRowKeys: selectedImportKeys,
                onChange: (keys) => setSelectedImportKeys(keys),
              }
              : undefined
          }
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
          rowSelection={
            canDelete
              ? {
                selectedRowKeys: selectedMaterialKeys,
                onChange: (keys) => setSelectedMaterialKeys(keys),
              }
              : undefined
          }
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

      <ExportPreviewModal<MaterialItem>
        open={exportOpen}
        title="Xem trước dữ liệu Kho vật tư"
        fileName="kho-vat-tu"
        dataSource={data.items}
        onClose={() => setExportOpen(false)}
        columns={[
          { title: "Mã vật tư", key: "code" },
          { title: "Tên vật tư", key: "name" },
          { title: "Đơn vị", key: "unit" },
          { title: "Tồn kho", key: "quantity" },
          {
            title: "Giá nhập",
            key: "importPrice",
            render: (r) => `${(r.importPrice ?? 0).toLocaleString("vi-VN")} đ`,
          },
        ]}
      />
    </div>
  );
}