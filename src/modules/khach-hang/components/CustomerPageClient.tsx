
"use client";

import {
  App,
  Card,
  Input,
  Segmented,
  Select,
  Tooltip,
} from "antd";
import {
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
import {
  formatCurrencyVND,
  formatDateDDMMYYYY,
} from "@/lib/format";
import type {
  CustomerItem,
  CustomersListResponse,
} from "@/types/customer";
import {
  CompanyModal,
  type CompanySummaryItem,
} from "./CompanyModal";
import { CustomerModal } from "./CustomerModal";
import { CustomerStatsCards } from "./CustomerStatsCards";

interface CustomerPageClientProps {
  initialData: CustomersListResponse;
}

export function CustomerPageClient({
  initialData,
}: CustomerPageClientProps) {
  const { message } = App.useApp();
  const { headerSearch } = useHeaderSearch();
  const { data: session } = useSession();

  const userPermissions = (
    session?.user as { permissions?: string[] } | undefined
  )?.permissions;

  const canCreate = hasPermission(
    session?.user?.role,
    "khach-hang:create",
    userPermissions
  );

  const canEdit = hasPermission(
    session?.user?.role,
    "khach-hang:edit",
    userPermissions
  );

  const canDelete = hasPermission(
    session?.user?.role,
    "khach-hang:delete",
    userPermissions
  );

  const [data, setData] =
    useState<CustomersListResponse>(initialData);

  const [activeTab, setActiveTab] = useState<
    "customers" | "companies"
  >("customers");

  const [companyFilter, setCompanyFilter] = useState("");
  const [localSearch, setLocalSearch] = useState("");
  const [page, setPage] = useState(initialData.page);
  const [pageSize, setPageSize] = useState(initialData.pageSize);
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] =
    useState<CustomerItem | null>(null);

  const [deleteTarget, setDeleteTarget] =
    useState<CustomerItem | null>(null);

  const [deleting, setDeleting] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const [companiesData, setCompaniesData] =
    useState<CompanySummaryItem[]>([]);

  const [companiesLoading, setCompaniesLoading] = useState(false);
  const [companyModalOpen, setCompanyModalOpen] = useState(false);

  const [editingCompany, setEditingCompany] =
    useState<CompanySummaryItem | null>(null);

  const [deleteCompanyTarget, setDeleteCompanyTarget] =
    useState<CompanySummaryItem | null>(null);

  const [deletingCompany, setDeletingCompany] = useState(false);

  const prevQueryRef = useRef({
    page: initialData.page,
    pageSize: initialData.pageSize,
    companyFilter: "",
    effectiveSearch: "",
  });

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

        const payload =
          (await response.json()) as CustomersListResponse & {
            message?: string;
          };

        if (!response.ok) {
          message.error(
            payload.message || "Không thể tải danh sách khách hàng."
          );
          return;
        }

        setData(payload);
      } catch {
        message.error(
          "Lỗi kết nối máy chủ khi tải danh sách khách hàng."
        );
      } finally {
        setLoading(false);
      }
    },
    [message]
  );

  const fetchCompanies = useCallback(async () => {
    setCompaniesLoading(true);

    try {
      const response = await fetch("/api/companies", {
        cache: "no-store",
      });

      const payload = (await response.json()) as {
        items?: CompanySummaryItem[];
        message?: string;
      };

      if (!response.ok) {
        message.error(
          payload.message || "Không thể tải danh sách công ty."
        );
        return;
      }

      setCompaniesData(payload.items ?? []);
    } catch {
      message.error(
        "Lỗi kết nối máy chủ khi tải danh sách công ty."
      );
    } finally {
      setCompaniesLoading(false);
    }
  }, [message]);

  useEffect(() => {
    if (activeTab === "companies") {
      void fetchCompanies();
    }
  }, [activeTab, fetchCompanies]);

  useEffect(() => {
    const prev = prevQueryRef.current;
    if (
      prev.page === page &&
      prev.pageSize === pageSize &&
      prev.companyFilter === companyFilter &&
      prev.effectiveSearch === effectiveSearch
    ) {
      return;
    }
    prevQueryRef.current = { page, pageSize, companyFilter, effectiveSearch };

    const timer = setTimeout(() => {
      void fetchCustomers({
        nextPage: page,
        nextPageSize: pageSize,
        nextCompany: companyFilter,
        nextSearch: effectiveSearch,
      });
    }, 250);

    return () => clearTimeout(timer);
  }, [
    page,
    pageSize,
    companyFilter,
    effectiveSearch,
    fetchCustomers,
  ]);

  const handleSearchInput = (value: string) => {
    setLocalSearch(value);
    setPage(1);
  };

  const handlePageChange = (
    nextPage: number,
    nextSize: number
  ) => {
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
      const response = await fetch(
        `/api/customers/${deleteTarget.id}`,
        {
          method: "DELETE",
        }
      );

      const payload = (await response.json().catch(() => ({}))) as {
        message?: string;
      };

      if (!response.ok) {
        message.error(
          payload.message || "Không thể xóa khách hàng."
        );
        return;
      }

      message.success(payload.message || "Đã xóa khách hàng.");
      setDeleteTarget(null);

      const nextPage =
        data.items.length === 1 && page > 1
          ? page - 1
          : page;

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
      message.error(
        "Lỗi kết nối máy chủ khi xóa khách hàng."
      );
    } finally {
      setDeleting(false);
    }
  };

  const columns: ColumnsType<CustomerItem> = [
    // {
    //   title: "Khách hàng",
    //   dataIndex: "name",
    //   key: "name",
    //   width: 220,
    //   render: (name: string) => {
    //     return (
    //       <div className="flex items-center gap-2.5">
    //         <span className="font-semibold text-gray-900">
    //           {name}
    //         </span>
    //       </div>
    //     );
    //   },
    // },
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
          <span className="text-gray-400">Chưa có cty</span>
        ),
    },
    {
      title: "Lượt sửa",
      dataIndex: "repairCount",
      key: "repairCount",
      width: 110,
      align: "center",
      render: (count: number) => (
        <span className="font-medium text-gray-900 tabular-nums">
          {count}
        </span>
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
      title: "Doanh thu",
      dataIndex: "totalRevenue",
      key: "totalRevenue",
      width: 140,
      align: "right",
      render: (revenue?: number) => (
        <span className="font-bold text-emerald-600 tabular-nums">
          {formatCurrencyVND(revenue ?? 0)}
        </span>
      ),
    },
    ...(canEdit || canDelete
      ? [
        {
          title: "Thao tác",
          key: "actions",
          width: 88,
          align: "center" as const,
          render: (
            _value: unknown,
            record: CustomerItem
          ) => (
            <div
              className="flex items-center justify-center gap-1"
              onClick={(e) => e.stopPropagation()}
            >
              {canEdit && (
                <Tooltip title="Chỉnh sửa">
                  <button
                    type="button"
                    aria-label={`Chỉnh sửa ${record.name}`}
                    onClick={() => openEditModal(record)}
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] text-gray-500 transition-colors hover:bg-[#FEEFE6] hover:text-[#F25C05]"
                  >
                    <EditOutlined />
                  </button>
                </Tooltip>
              )}

              {canDelete && (
                <Tooltip title="Xóa">
                  <button
                    type="button"
                    aria-label={`Xóa ${record.name}`}
                    onClick={() => setDeleteTarget(record)}
                    className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] text-gray-500 transition-colors hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
                  >
                    <DeleteOutlined />
                  </button>
                </Tooltip>
              )}
            </div>
          ),
        },
      ]
      : []),
  ];

  const congty = new Set(
    data.items
      .map((item) => item.companyName?.trim())
      .filter(Boolean)
  ).size;

  const khachLe = new Set(
    data.items
      .filter((item) => !item.companyName?.trim())
      .map((item) => item.name?.trim())
      .filter(Boolean)
  ).size;

  const companyColumns: ColumnsType<CompanySummaryItem> = [
    {
      title: "Tên công ty",
      dataIndex: "companyName",
      key: "companyName",
      render: (value: string) => (
        <span className="font-medium text-gray-900">
          {value}
        </span>
      ),
    },
    {
      title: "Địa chỉ công ty",
      dataIndex: "address",
      key: "address",
      render: (value: string) => (
        <span className="text-gray-600">
          {value || "Chưa có địa chỉ"}
        </span>
      ),
    },
    {
      title: "Số điện thoại",
      dataIndex: "phone",
      key: "phone",
      render: (value: string) => (
        <span className="text-gray-600">
          {value || "Chưa có"}
        </span>
      ),
    },
    {
      title: "Người đại diện",
      dataIndex: "representative",
      key: "representative",
      render: (value: string) => (
        <span className="text-gray-600">
          {value || "Chưa có"}
        </span>
      ),
    },
    {
      title: "Số lượng tài xế",
      dataIndex: "driverCount",
      key: "driverCount",
      align: "center",
      render: (value: number) => (
        <span className="font-medium text-gray-900">
          {value}
        </span>
      ),
    },
    {
      title: "Tổng doanh thu",
      dataIndex: "totalRevenue",
      key: "totalRevenue",
      align: "right",
      render: (value: number) => (
        <span className="font-bold text-emerald-700 tabular-nums">
          {formatCurrencyVND(value)}
        </span>
      ),
    },
    {
      title: "Thao tác",
      key: "actions",
      align: "right",
      width: 100,
      render: (_, record) => (
        <div
          className="flex items-center justify-end gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <Tooltip title="Chỉnh sửa">
            <button
              type="button"
              aria-label={`Chỉnh sửa ${record.companyName}`}
              onClick={() => {
                setEditingCompany(record);
                setCompanyModalOpen(true);
              }}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900"
            >
              <EditOutlined />
            </button>
          </Tooltip>

          <Tooltip title="Xóa">
            <button
              type="button"
              aria-label={`Xóa ${record.companyName}`}
              onClick={() => setDeleteCompanyTarget(record)}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] text-gray-500 transition-colors hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
            >
              <DeleteOutlined />
            </button>
          </Tooltip>
        </div>
      ),
    },
  ];

  const handleCompanySyncSuccess = () => {
    void fetchCompanies();

    void fetchCustomers({
      nextPage: page,
      nextPageSize: pageSize,
      nextCompany: companyFilter,
      nextSearch: effectiveSearch,
    });
  };

  const handleConfirmDeleteCompany = async () => {
    if (!deleteCompanyTarget) return;

    setDeletingCompany(true);

    try {
      const response = await fetch("/api/companies", {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: deleteCompanyTarget.companyName,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        message?: string;
      };

      if (!response.ok) {
        message.error(
          payload.message || "Không thể xóa công ty."
        );
        return;
      }

      message.success(payload.message || "Đã xóa công ty.");
      setDeleteCompanyTarget(null);
      handleCompanySyncSuccess();
    } catch {
      message.error(
        "Lỗi kết nối máy chủ khi xóa công ty."
      );
    } finally {
      setDeletingCompany(false);
    }
  };

  return (
    <>
      <div className="space-y-4">
        <CustomerStatsCards
          stats={data.stats}
          soCongTy={congty}
          tongdoanhthu={data.items.reduce(
            (sum, item) => sum + (item.totalRevenue ?? 0),
            0
          )}
        />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="overflow-x-auto">
            <Segmented
              value={activeTab}
              onChange={(val) =>
                setActiveTab(val as "customers" | "companies")
              }
              options={[
                {
                  label: "Khách hàng",
                  value: "customers",
                },
                {
                  label: "Công ty",
                  value: "companies",
                },
              ]}
            />
          </div>

          <div>
            <AppButton
              icon={<DownloadOutlined />}
              className="!bg-green-500 !text-white"
              onClick={() => setExportOpen(true)}
            >
              Xuất file
            </AppButton>

            {canCreate && (
              <AppButton
                variant="primary"
                icon={<PlusOutlined />}
                onClick={() => {
                  if (activeTab === "companies") {
                    setEditingCompany(null);
                    setCompanyModalOpen(true);
                  } else {
                    openCreateModal();
                  }
                }}
                className="ml-2"
              >
                {activeTab === "companies"
                  ? "Thêm công ty"
                  : "Thêm khách hàng"}
              </AppButton>
            )}
          </div>
        </div>

        {activeTab === "customers" ? (
          <>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:flex lg:items-center">
              <div className="sm:col-span-2 lg:flex-1">
                <Input
                  value={localSearch}
                  onChange={(e) =>
                    handleSearchInput(e.target.value)
                  }
                  placeholder="Tìm biển số, công ty..."
                  allowClear
                  prefix={
                    <SearchOutlined className="mr-1 text-gray-400" />
                  }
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
                  {
                    label: "Chưa có Cty",
                    value: "__individual__",
                  },
                  ...data.companies.map((c) => ({
                    label: c,
                    value: c,
                  })),
                ]}
              />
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
          </>
        ) : (
          <DataTable<CompanySummaryItem>
            rowKey="companyName"
            columns={companyColumns}
            dataSource={companiesData}
            loading={companiesLoading}
            page={1}
            pageSize={companiesData.length || 10}
            total={companiesData.length}
            onPageChange={() => { }}
          />
        )}
      </div>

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
              <strong className="text-gray-900">
                {deleteTarget.name}
              </strong>{" "}
              ({deleteTarget.plate})?
            </span>
          ) : null
        }
        confirmLabel="Xóa"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <CompanyModal
        open={companyModalOpen}
        editingCompany={editingCompany}
        onClose={() => setCompanyModalOpen(false)}
        onSuccess={handleCompanySyncSuccess}
      />

      <ExportPreviewModal<CustomerItem>
        open={exportOpen}
        title="Xem trước dữ liệu Khách hàng"
        fileName="khach-hang"
        dataSource={data.items}
        onClose={() => setExportOpen(false)}
        columns={[
          {
            title: "Tên khách hàng",
            key: "name",
          },
          {
            title: "Biển số",
            key: "plate",
          },
          {
            title: "Công ty",
            key: "companyName",
            render: (r) => r.companyName || "—",
          },
          {
            title: "Số lần sửa",
            key: "repairCount",
          },
          {
            title: "Doanh thu",
            key: "totalRevenue",
            render: (r) =>
              `${(r.totalRevenue ?? 0).toLocaleString("vi-VN")} đ`,
          },
        ]}
      />

      <ConfirmModal
        open={Boolean(deleteCompanyTarget)}
        title="Xác nhận xóa công ty"
        description={
          deleteCompanyTarget ? (
            <span>
              Bạn có chắc chắn muốn xóa công ty{" "}
              <strong className="text-gray-900">
                {deleteCompanyTarget.companyName}
              </strong>
              ? Tên công ty sẽ bị xóa khỏi danh sách khách hàng
              và lịch sử sửa chữa.
            </span>
          ) : null
        }
        confirmLabel="Xóa"
        loading={deletingCompany}
        onConfirm={handleConfirmDeleteCompany}
        onCancel={() => setDeleteCompanyTarget(null)}
      />
    </>
  );
}
