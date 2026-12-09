"use client";

import { App, Card, Input, Select, Tooltip } from "antd";
import type { ColumnsType } from "antd/es/table";
import { Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppButton } from "@/components/common/AppButton";
import { ConfirmModal } from "@/components/common/ConfirmModal";
import { DataTable } from "@/components/common/DataTable";
import { StatusTag } from "@/components/common/StatusTag";
import { useHeaderSearch } from "@/components/layout/AppLayout";
import { formatDateDDMMYYYY } from "@/lib/format";
import type { CustomerItem, CustomersListResponse } from "@/types/customer";
import { CustomerModal } from "./CustomerModal";
import { CustomerStatsCards } from "./CustomerStatsCards";

interface CustomerPageClientProps {
  initialData: CustomersListResponse;
}

export function CustomerPageClient({ initialData }: CustomerPageClientProps) {
  const { message } = App.useApp();
  const { headerSearch } = useHeaderSearch();

  const [data, setData] = useState<CustomersListResponse>(initialData);
  const [companyFilter, setCompanyFilter] = useState<string>("");
  const [localSearch, setLocalSearch] = useState("");
  const [page, setPage] = useState(initialData.page);
  const [pageSize, setPageSize] = useState(initialData.pageSize);
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<CustomerItem | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<CustomerItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isFirstRender = useRef(true);

  const effectiveSearch = (localSearch || headerSearch).trim();

  const fetchCustomers = useCallback(
    async (params: {
      nextPage: number;
      nextPageSize: number;
      nextCompany: string;
      nextSearch: string;
    }) => {
      setLoading(true);
      try {
        const searchParams = new URLSearchParams({
          page: String(params.nextPage),
          pageSize: String(params.nextPageSize),
          company: params.nextCompany,
          search: params.nextSearch,
        });
        const response = await fetch(
          `/api/customers?${searchParams.toString()}`,
          { cache: "no-store" }
        );
        const payload = (await response.json()) as CustomersListResponse & {
          message?: string;
        };

        if (!response.ok) {
          message.error(payload.message || "Không thể tải danh sách khách hàng.");
          return;
        }

        setData(payload);
      } catch {
        message.error("Lỗi kết nối máy chủ khi tải danh sách khách hàng.");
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
      void fetchCustomers({
        nextPage: page,
        nextPageSize: pageSize,
        nextCompany: companyFilter,
        nextSearch: effectiveSearch,
      });
    }, 250);

    return () => clearTimeout(timer);
  }, [page, pageSize, companyFilter, effectiveSearch, fetchCustomers]);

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

  const openEditModal = (record: CustomerItem) => {
    setEditingItem(record);
    setModalOpen(true);
  };

  const handleModalSuccess = () => {
    if (!editingItem && page !== 1) {
      setPage(1);
      return;
    }
    void fetchCustomers({
      nextPage: page,
      nextPageSize: pageSize,
      nextCompany: companyFilter,
      nextSearch: effectiveSearch,
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);

    try {
      const response = await fetch(`/api/customers/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const payload = (await response.json().catch(() => ({}))) as {
        message?: string;
      };

      if (!response.ok) {
        message.error(payload.message || "Không thể xóa khách hàng.");
        return;
      }

      message.success(payload.message || "Đã xóa khách hàng.");
      setDeleteTarget(null);

      const nextPage = data.items.length === 1 && page > 1 ? page - 1 : page;
      if (nextPage !== page) {
        setPage(nextPage);
      } else {
        void fetchCustomers({
          nextPage,
          nextPageSize: pageSize,
          nextCompany: companyFilter,
          nextSearch: effectiveSearch,
        });
      }
    } catch {
      message.error("Lỗi kết nối máy chủ khi xóa khách hàng.");
    } finally {
      setDeleting(false);
    }
  };

  const columns: ColumnsType<CustomerItem> = [
    {
      title: "Khách hàng",
      dataIndex: "name",
      key: "name",
      width: 220,
      render: (name: string) => {
        const initial = name.trim().charAt(0).toUpperCase() || "K";
        return (
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FEEFE6] text-xs font-semibold text-[#F25C05]">
              {initial}
            </span>
            <span className="font-semibold text-gray-900">{name}</span>
          </div>
        );
      },
    },
    {
      title: "Biển số",
      dataIndex: "plate",
      key: "plate",
      width: 140,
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
      width: 180,
      render: (companyName: string) =>
        companyName ? (
          <StatusTag tone="warning">{companyName}</StatusTag>
        ) : (
          <span className="text-gray-400">Khách lẻ</span>
        ),
    },
    {
      title: "Lượt sửa",
      dataIndex: "repairCount",
      key: "repairCount",
      width: 110,
      align: "center",
      render: (count: number) => (
        <span className="font-medium text-gray-900 tabular-nums">{count}</span>
      ),
    },
    {
      title: "Ngày tạo",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 130,
      render: (val: string) => (
        <span className="text-gray-700 tabular-nums">
          {formatDateDDMMYYYY(val)}
        </span>
      ),
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 88,
      align: "center",
      render: (_value, record) => (
        <div
          className="flex items-center justify-center gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <Tooltip title="Chỉnh sửa">
            <button
              type="button"
              aria-label={`Chỉnh sửa ${record.name}`}
              onClick={() => openEditModal(record)}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] text-gray-500 transition-colors hover:bg-[#FEEFE6] hover:text-[#F25C05]"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
          </Tooltip>

          <Tooltip title="Xóa">
            <button
              type="button"
              aria-label={`Xóa ${record.name}`}
              onClick={() => setDeleteTarget(record)}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] text-gray-500 transition-colors hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </Tooltip>
        </div>
      ),
    },
  ];

  return (
    <Card className="shadow-lg">
      <div className="space-y-4">
        <CustomerStatsCards stats={data.stats} />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="w-full sm:w-64">
              <Input
                value={localSearch}
                onChange={(e) => handleSearchInput(e.target.value)}
                placeholder="Tìm tên, biển số, công ty..."
                allowClear
                prefix={<Search className="mr-1 h-4 w-4 text-gray-400" />}
                className="!h-[38px] !rounded-[8px] !border-[#E5E7EB] !bg-white"
              />
            </div>

            <Select
              value={companyFilter || undefined}
              onChange={(val) => {
                setCompanyFilter(val ?? "");
                setPage(1);
              }}
              allowClear
              placeholder="Tất cả công ty"
              className="w-full sm:!w-52"
              options={[
                { label: "Khách lẻ", value: "__individual__" },
                ...data.companies.map((c) => ({
                  label: c,
                  value: c,
                })),
              ]}
            />
          </div>

          <AppButton
            variant="primary"
            icon={<Plus className="h-4 w-4" />}
            onClick={openCreateModal}
            className="!h-[38px] !px-4"
          >
            Thêm khách hàng
          </AppButton>
        </div>

        <DataTable<CustomerItem>
          rowKey="id"
          columns={columns}
          dataSource={data.items}
          loading={loading}
          page={data.page}
          pageSize={data.pageSize}
          total={data.total}
          onPageChange={handlePageChange}
          onRow={(record) => ({
            onClick: () => openEditModal(record),
            className: "cursor-pointer",
          })}
        />

        <CustomerModal
          open={modalOpen}
          editingItem={editingItem}
          companySuggestions={data.companies}
          onClose={() => setModalOpen(false)}
          onSuccess={handleModalSuccess}
        />

        <ConfirmModal
          open={Boolean(deleteTarget)}
          title="Xác nhận xóa khách hàng"
          description={
            deleteTarget ? (
              <span>
                Bạn có chắc chắn muốn xóa khách hàng{" "}
                <strong className="text-gray-900">{deleteTarget.name}</strong> (
                {deleteTarget.plate})?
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
