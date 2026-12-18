"use client";

import { App, Card, DatePicker, Input, Popconfirm, Segmented, Select, Tooltip } from "antd";
import {
  DownloadOutlined,
  EditOutlined,
  PlusOutlined,
  SearchOutlined,
  DeleteOutlined,
} from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import type { Dayjs } from "dayjs";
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
import type {
  RepairHistoryItem,
  RepairHistoryListResponse,
  RepairMaterialOption,
  RepairTab,
} from "@/types/repair-history";
import { RepairHistoryModal } from "./RepairHistoryModal";
import { RepairStatsCards } from "./RepairStatsCards";

interface RepairHistoryPageClientProps {
  initialData: RepairHistoryListResponse;
  initialMaterials: RepairMaterialOption[];
}

export function RepairHistoryPageClient({
  initialData,
  initialMaterials,
}: RepairHistoryPageClientProps) {
  const { message, modal } = App.useApp();
  const { headerSearch } = useHeaderSearch();
  const { data: session } = useSession();
  const role = session?.user?.role;
  const userPermissions = (session?.user as { permissions?: string[] } | undefined)?.permissions;
  const canEdit = hasPermission(role, "lich-su-sua-chua:edit", userPermissions);
  const canDelete = hasPermission(role, "lich-su-sua-chua:delete", userPermissions);
  const canViewRevenue = hasPermission(role, "repair:view_revenue", userPermissions);

  const [data, setData] = useState<RepairHistoryListResponse>(initialData);
  const [tab, setTab] = useState<RepairTab>("all");
  const [localSearch, setLocalSearch] = useState("");
  const [company, setCompany] = useState<string>("");
  const [staff, setStaff] = useState<string>("");
  const [fromDate, setFromDate] = useState<Dayjs | null>(null);
  const [toDate, setToDate] = useState<Dayjs | null>(null);
  const [page, setPage] = useState(initialData.page);
  const [pageSize, setPageSize] = useState(initialData.pageSize);
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<RepairHistoryItem | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<RepairHistoryItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const prevQueryRef = useRef({
    page: initialData.page,
    pageSize: initialData.pageSize,
    tab: "all" as string,
    effectiveSearch: "",
    company: "",
    staff: "",
    fromDate: null as Dayjs | null,
    toDate: null as Dayjs | null,
  });

  const effectiveSearch = (localSearch || headerSearch).trim();

  const fetchHistories = useCallback(
    async (params: {
      nextPage: number;
      nextPageSize: number;
      nextStatus: RepairTab;
      nextSearch: string;
      nextCompany: string;
      nextStaff: string;
      nextFrom: Dayjs | null;
      nextTo: Dayjs | null;
    }) => {
      setLoading(true);
      try {
        const searchParams = new URLSearchParams({
          page: String(params.nextPage),
          pageSize: String(params.nextPageSize),
          status: params.nextStatus,
          search: params.nextSearch,
          company: params.nextCompany,
          staff: params.nextStaff,
          from: params.nextFrom ? params.nextFrom.toISOString() : "",
          to: params.nextTo ? params.nextTo.toISOString() : "",
        });

        const response = await fetch(
          `/api/repair-history?${searchParams.toString()}`,
          { cache: "no-store" }
        );
        const payload = (await response.json()) as RepairHistoryListResponse & {
          message?: string;
        };

        if (!response.ok) {
          message.error(
            payload.message || "Không thể tải danh sách lịch sử sửa chữa."
          );
          return;
        }

        setData(payload);
      } catch {
        message.error("Lỗi kết nối máy chủ khi tải lịch sử sửa chữa.");
      } finally {
        setLoading(false);
      }
    },
    [message]
  );

  useEffect(() => {
    const prev = prevQueryRef.current;
    if (
      prev.page === page &&
      prev.pageSize === pageSize &&
      prev.tab === tab &&
      prev.effectiveSearch === effectiveSearch &&
      prev.company === company &&
      prev.staff === staff &&
      prev.fromDate === fromDate &&
      prev.toDate === toDate
    ) {
      return;
    }
    prevQueryRef.current = {
      page,
      pageSize,
      tab,
      effectiveSearch,
      company,
      staff,
      fromDate,
      toDate,
    };

    const timer = setTimeout(() => {
      void fetchHistories({
        nextPage: page,
        nextPageSize: pageSize,
        nextStatus: tab,
        nextSearch: effectiveSearch,
        nextCompany: company,
        nextStaff: staff,
        nextFrom: fromDate,
        nextTo: toDate,
      });
    }, 250);

    return () => clearTimeout(timer);
  }, [
    page,
    pageSize,
    tab,
    effectiveSearch,
    company,
    staff,
    fromDate,
    toDate,
    fetchHistories,
  ]);

  const handleTabChange = (nextTab: RepairTab) => {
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
    setEditingItem(null);
    setModalOpen(true);
  };

  const openEditModal = (record: RepairHistoryItem) => {
    setEditingItem(record);
    setModalOpen(true);
  };

  const handleModalSuccess = () => {
    if (!editingItem && page !== 1) {
      setPage(1);
      return;
    }
    void fetchHistories({
      nextPage: page,
      nextPageSize: pageSize,
      nextStatus: tab,
      nextSearch: effectiveSearch,
      nextCompany: company,
      nextStaff: staff,
      nextFrom: fromDate,
      nextTo: toDate,
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);

    try {
      const response = await fetch(`/api/repair-history/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const payload = (await response.json().catch(() => ({}))) as {
        message?: string;
      };

      if (!response.ok) {
        message.error(payload.message || "Không thể xóa lần sửa chữa.");
        return;
      }

      message.success(payload.message || "Đã xóa lần sửa chữa.");
      setDeleteTarget(null);

      const nextPage = data.items.length === 1 && page > 1 ? page - 1 : page;
      if (nextPage !== page) {
        setPage(nextPage);
      } else {
        void fetchHistories({
          nextPage,
          nextPageSize: pageSize,
          nextStatus: tab,
          nextSearch: effectiveSearch,
          nextCompany: company,
          nextStaff: staff,
          nextFrom: fromDate,
          nextTo: toDate,
        });
      }
    } catch {
      message.error("Lỗi kết nối máy chủ khi xóa lần sửa chữa.");
    } finally {
      setDeleting(false);
    }
  };

  const columns: ColumnsType<RepairHistoryItem> = [
    {
      title: "Ngày",
      dataIndex: "repairedAt",
      key: "repairedAt",
      width: 115,
      render: (value: string) => (
        <span className="text-gray-700 tabular-nums">
          {formatDateDDMMYYYY(value)}
        </span>
      ),
    },
    {
      title: "Khách hàng",
      dataIndex: "customerName",
      key: "customerName",
      width: 150,
      render: (name: string) => {
        const initial = name.trim().charAt(0).toUpperCase() || "K";
        return (
          <div className="flex items-center gap-2.5">
            {/* <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FEEFE6] text-xs font-semibold text-[#F25C05]">
              {initial}
            </span> */}
            <span className="font-semibold text-gray-900">{name}</span>
          </div>
        );
      },
    },
    {
      title: "Biển số",
      dataIndex: "plate",
      key: "plate",
      width: 120,
      render: (plate: string) => (
        <span className="font-semibold text-gray-900 tabular-nums">
          {plate}
        </span>
      ),
    },
    {
      title: "Công ty",
      dataIndex: "companyName",
      key: "companyName",
      width: 125,
      render: (companyName: string) =>
        companyName ? (
          <StatusTag tone="warning">{companyName}</StatusTag>
        ) : (
          <span className="text-gray-400">Chưa có Cty</span>
        ),
    },
    {
      title: "Ghi chú",
      dataIndex: "note",
      key: "note",
      width: 210,
      render: (note: string) =>
        note ? (
          <span className="text-gray-700">{note}</span>
        ) : (
          <span className="text-gray-400"></span>
        ),
    },
    {
      title: "Thợ sửa xe",
      dataIndex: "staffNames",
      key: "staffNames",
      width: 140,
      render: (staffNames: string[]) =>
        staffNames.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {staffNames.map((s) => (
              <span
                key={s}
                className="inline-flex items-center rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700"
              >
                {s}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-gray-400">Chưa có thợ</span>
        ),
    },
    {
      title: "Đã thay",
      dataIndex: "parts",
      key: "parts",
      width: 185,
      render: (parts: RepairHistoryItem["parts"]) =>
        parts.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {parts.map((part) => (
              <StatusTag key={`${part.materialId}-${part.code}`} tone="warning">
                {part.name} ×{part.qty}
                {part.unit ? ` ${part.unit}` : ""}
              </StatusTag>
            ))}
          </div>
        ) : (
          <span className="text-gray-400">Chỉ sửa</span>
        ),
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      key: "status",
      width: 115,
      render: (status: RepairHistoryItem["status"]) =>
        status === "done" ? (
          <StatusTag tone="success">Hoàn tất</StatusTag>
        ) : (
          <StatusTag tone="warning">Đang sửa</StatusTag>
        ),
    },
    ...(canViewRevenue
      ? [
        {
          title: "Doanh Thu",
          dataIndex: "paidAmount",
          key: "paidAmount",
          width: 140,
          render: (paidAmount?: number) =>
            !paidAmount || paidAmount <= 0 ? (
              <span className="text-gray-400">Chưa thanh toán</span>
            ) : (
              <span className="font-medium text-emerald-700">
                {formatCurrencyVND(paidAmount)}
              </span>
            ),
        },
      ]
      : []),
    ...(canEdit || canDelete
      ? [
        {
          title: "Thao tác",
          key: "actions",
          width: 88,
          align: "center" as const,
          render: (_value: unknown, record: RepairHistoryItem) => (
            <div
              className="flex items-center justify-center gap-1"
              onClick={(e) => e.stopPropagation()}
            >
              {canEdit && (
                <Tooltip title="Chỉnh sửa">
                  <button
                    type="button"
                    aria-label={`Chỉnh sửa ${record.customerName}`}
                    onClick={() => openEditModal(record)}
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] text-gray-500 transition-colors hover:bg-[#FEEFE6] hover:text-[#F25C05]"
                  >
                    <EditOutlined className="h-3.5 w-3.5" />
                  </button>
                </Tooltip>
              )}

              {canDelete && (
                <Tooltip title="Xóa">
                  <button
                    type="button"
                    aria-label={`Xóa ${record.customerName}`}
                    onClick={() => setDeleteTarget(record)}
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] text-gray-500 transition-colors hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
                  >
                    <DeleteOutlined className="h-3.5 w-3.5" />
                  </button>
                </Tooltip>
              )}
            </div>
          ),
        },
      ]
      : []),
  ];

  return (
    <div className="space-y-4">
      <RepairStatsCards stats={data.stats} canViewRevenue={canViewRevenue} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="overflow-x-auto">
          <Segmented
            value={tab}
            onChange={(val) => handleTabChange(val as RepairTab)}
            options={[
              { label: "Tất cả", value: "all" },
              { label: "Đang sửa", value: "doing" },
              { label: "Hoàn tất", value: "done" },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedRowKeys.length > 0 && (
            <Popconfirm
              title={`Xoá ${selectedRowKeys.length} nhật ký sửa chữa đã chọn?`}
              description="Hành động này không thể hoàn tác."
              okText="Xoá"
              okType="danger"
              cancelText="Huỷ"
              onConfirm={async () => {
                const ids = selectedRowKeys.map(String);
                setBulkDeleting(true);
                try {
                  const res = await fetch("/api/repair-history", {
                    method: "DELETE",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ ids }),
                  });
                  const payload = (await res.json().catch(() => ({}))) as {
                    message?: string;
                  };
                  if (!res.ok) {
                    message.error(payload.message || "Không thể xoá.");
                    return;
                  }
                  message.success(payload.message || "Đã xoá thành công.");
                  setSelectedRowKeys([]);
                  await fetchHistories({
                    nextPage: page,
                    nextPageSize: pageSize,
                    nextStatus: tab,
                    nextSearch: effectiveSearch,
                    nextCompany: company,
                    nextStaff: staff,
                    nextFrom: fromDate,
                    nextTo: toDate,
                  });
                } finally {
                  setBulkDeleting(false);
                }
              }}
            >
              <AppButton
                variant="danger"
                icon={<DeleteOutlined className="h-4 w-4" />}
                loading={bulkDeleting}
              >
                Xoá đã chọn ({selectedRowKeys.length})
              </AppButton>
            </Popconfirm>
          )}

          <AppButton
            icon={<DownloadOutlined className="h-4 w-4" />}
            className=" !bg-green-500 !text-white"
            onClick={() => setExportOpen(true)}
          >
            Xuất file
          </AppButton>

          <AppButton
            variant="primary"
            icon={<PlusOutlined className="h-4 w-4" />}
            onClick={openCreateModal}
          >
            Tạo sửa xe
          </AppButton>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:flex lg:items-center">
        <div className="sm:col-span-2 lg:flex-1">
          <Input
            value={localSearch}
            onChange={(e) => handleSearchInput(e.target.value)}
            placeholder="Nhập khách, Biển số, Công ty,.."
            allowClear
            prefix={<SearchOutlined className="mr-1 h-4 w-4 text-gray-400" />}
            className="!h-[38px] !rounded-[8px] !border-[#E5E7EB] !bg-white"
          />
        </div>

        <Select
          value={company || undefined}
          onChange={(val) => {
            setCompany(val ?? "");
            setPage(1);
          }}
          allowClear
          placeholder="Tất cả công ty"
          options={data.filterOptions.companies.map((c) => ({
            label: c,
            value: c,
          }))}
          className="w-full lg:!w-44"
        />

        <Select
          value={staff || undefined}
          onChange={(val) => {
            setStaff(val ?? "");
            setPage(1);
          }}
          allowClear
          placeholder="Tất cả nhân viên"
          options={data.filterOptions.staffs.map((s) => ({
            label: s,
            value: s,
          }))}
          className="w-full lg:!w-44"
        />

        <DatePicker
          value={fromDate}
          onChange={(val) => {
            setFromDate(val);
            setPage(1);
          }}
          format="DD/MM/YYYY"
          placeholder="dd/mm/yyyy"
          className="w-full lg:!w-36"
        />

        <DatePicker
          value={toDate}
          onChange={(val) => {
            setToDate(val);
            setPage(1);
          }}
          format="DD/MM/YYYY"
          placeholder="dd/mm/yyyy"
          className="w-full lg:!w-36"
        />
      </div>

      <div className="space-y-1.5">
        <DataTable<RepairHistoryItem>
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
                selectedRowKeys,
                onChange: (keys) => setSelectedRowKeys(keys),
              }
              : undefined
          }
          onRow={(record) => ({
            onClick: (e) => {
              if (!canEdit) return;
              const target = e.target as HTMLElement;
              if (
                target.closest(".ant-checkbox-wrapper") ||
                target.closest(".ant-table-selection-column")
              ) {
                return;
              }
              openEditModal(record);
            },
            className: "cursor-pointer",
          })}
        />
        <p className="px-1 text-xs text-gray-500">
          Bấm vào một dòng để xem và sửa chi tiết
        </p>

      </div>

      <RepairHistoryModal
        open={modalOpen}
        editingItem={editingItem}
        companySuggestions={data.filterOptions.companies}
        staffSuggestions={data.filterOptions.staffs}
        initialMaterials={initialMaterials}
        onClose={() => setModalOpen(false)}
        onSuccess={handleModalSuccess}
      />

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa lần sửa chữa"
        description={
          deleteTarget ? (
            <span>
              Bạn có chắc chắn muốn xóa lịch sử sửa chữa của{" "}
              <strong className="text-gray-900">
                {deleteTarget.customerName}
              </strong>{" "}
              ({deleteTarget.plate})? Nếu có vật tư đã thay, số lượng sẽ được
              hoàn lại vào kho.
            </span>
          ) : null
        }
        confirmLabel="Xóa"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ExportPreviewModal<RepairHistoryItem>
        open={exportOpen}
        title="Xem trước dữ liệu Nhật ký sửa xe"
        fileName="nhat-ky-sua-xe"
        dataSource={data.items}
        onClose={() => setExportOpen(false)}
        columns={[
          {
            title: "Ngày sửa",
            key: "repairedAt",
            render: (r) => new Date(r.repairedAt).toLocaleDateString("vi-VN"),
          },
          { title: "Khách hàng", key: "customerName" },
          { title: "Biển số", key: "plate" },
          {
            title: "Công ty",
            key: "companyName",
            render: (r) => r.companyName || "—",
          },
          {
            title: "Thợ sửa xe",
            key: "staffNames",
            render: (r) =>
              r.staffNames && r.staffNames.length > 0
                ? r.staffNames.join(", ")
                : "—",
          },
          {
            title: "Đã thay",
            key: "parts",
            render: (r) =>
              r.parts && r.parts.length > 0
                ? r.parts.map((p) => `${p.name} x${p.qty}`).join(", ")
                : "—",
          },
          {
            title: "Đã thu",
            key: "paidAmount",
            render: (r) => `${(r.paidAmount ?? 0).toLocaleString("vi-VN")} đ`,
          },
          {
            title: "Ghi chú",
            key: "note",
            render: (r) => r.note || "—",
          },
          {
            title: "Trạng thái",
            key: "status",
            render: (r) => (r.status === "done" ? "Hoàn tất" : "Đang sửa"),
          },
        ]}
      />
    </div>
  );
}