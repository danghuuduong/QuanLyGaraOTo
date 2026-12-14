"use client";

import { App, Card, DatePicker, Input, Select, Tooltip } from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import {
  DollarSign,
  Download,
  HandCoins,
  History,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wallet,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { AppButton } from "@/components/common/AppButton";
import { hasPermission } from "@/lib/permissions";
import { ConfirmModal } from "@/components/common/ConfirmModal";
import { DataTable } from "@/components/common/DataTable";
import { StatusTag } from "@/components/common/StatusTag";
import { useHeaderSearch } from "@/components/layout/AppLayout";
import {
  EMPLOYEE_POSITIONS,
  EMPLOYEE_POSITION_LABELS,
  type EmployeePosition,
} from "@/lib/employee-positions";
import { formatCurrencyVND, formatDateDDMMYYYY } from "@/lib/format";
import type {
  EmployeeItem,
  EmployeesListResponse,
  SalaryTransactionType,
} from "@/types/employee";
import { EmployeeModal } from "./EmployeeModal";
import { EmployeeStatsCards } from "./EmployeeStatsCards";
import { SalaryHistoryModal } from "./SalaryHistoryModal";
import { SalaryTransactionModal } from "./SalaryTransactionModal";
import { CalendarOutlined } from "@ant-design/icons";

interface EmployeePageClientProps {
  initialData: EmployeesListResponse;
}

export function EmployeePageClient({ initialData }: EmployeePageClientProps) {
  const { message } = App.useApp();
  const { headerSearch } = useHeaderSearch();
  const { data: session } = useSession();
  const userPermissions = (session?.user as { permissions?: string[] } | undefined)?.permissions;
  const canCreate = hasPermission(session?.user?.role, "nhan-vien:create", userPermissions);
  const canEdit = hasPermission(session?.user?.role, "nhan-vien:edit", userPermissions);
  const canDelete = hasPermission(session?.user?.role, "nhan-vien:delete", userPermissions);

  const [data, setData] = useState<EmployeesListResponse>(initialData);
  const [positionFilter, setPositionFilter] = useState<string>("all");
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    dayjs().format("YYYY-MM")
  );
  const [localSearch, setLocalSearch] = useState("");
  const [page, setPage] = useState(initialData.page);
  const [pageSize, setPageSize] = useState(initialData.pageSize);
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<EmployeeItem | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<EmployeeItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [salaryTxModal, setSalaryTxModal] = useState<{
    open: boolean;
    type: SalaryTransactionType;
    employee: EmployeeItem | null;
  }>({ open: false, type: "payment", employee: null });

  const [salaryHistoryModal, setSalaryHistoryModal] = useState<{
    open: boolean;
    employee: EmployeeItem | null;
  }>({ open: false, employee: null });

  const isFirstRender = useRef(true);

  const effectiveSearch = (localSearch || headerSearch).trim();

  const fetchEmployees = useCallback(
    async (params: {
      nextPage: number;
      nextPageSize: number;
      nextPosition: string;
      nextSearch: string;
      nextMonth?: string;
    }) => {
      setLoading(true);
      try {
        const searchParams = new URLSearchParams({
          page: String(params.nextPage),
          pageSize: String(params.nextPageSize),
          position: params.nextPosition,
          search: params.nextSearch,
          month: params.nextMonth ?? selectedMonth,
        });
        const response = await fetch(
          `/api/employees?${searchParams.toString()}`,
          { cache: "no-store" }
        );
        const text = await response.text();
        const payload = (text ? JSON.parse(text) : {}) as EmployeesListResponse & {
          message?: string;
        };

        if (!response.ok) {
          message.error(payload.message || "Không thể tải danh sách nhân viên.");
          return;
        }

        setData(payload);
      } catch (error) {
        console.error("fetchEmployees error:", error);
        message.error("Lỗi kết nối máy chủ khi tải danh sách nhân viên.");
      } finally {
        setLoading(false);
      }
    },
    [message, selectedMonth]
  );

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const timer = setTimeout(() => {
      void fetchEmployees({
        nextPage: page,
        nextPageSize: pageSize,
        nextPosition: positionFilter,
        nextSearch: effectiveSearch,
        nextMonth: selectedMonth,
      });
    }, 250);

    return () => clearTimeout(timer);
  }, [page, pageSize, positionFilter, effectiveSearch, selectedMonth, fetchEmployees]);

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

  const openEditModal = (record: EmployeeItem) => {
    setEditingItem(record);
    setModalOpen(true);
  };

  const handleModalSuccess = () => {
    if (!editingItem && page !== 1) {
      setPage(1);
      return;
    }
    void fetchEmployees({
      nextPage: page,
      nextPageSize: pageSize,
      nextPosition: positionFilter,
      nextSearch: effectiveSearch,
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);

    try {
      const response = await fetch(`/api/employees/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const payload = (await response.json().catch(() => ({}))) as {
        message?: string;
      };

      if (!response.ok) {
        message.error(payload.message || "Không thể xóa nhân viên.");
        return;
      }

      message.success(payload.message || "Đã xóa nhân viên.");
      setDeleteTarget(null);

      const nextPage = data.items.length === 1 && page > 1 ? page - 1 : page;
      if (nextPage !== page) {
        setPage(nextPage);
      } else {
        void fetchEmployees({
          nextPage,
          nextPageSize: pageSize,
          nextPosition: positionFilter,
          nextSearch: effectiveSearch,
        });
      }
    } catch {
      message.error("Lỗi kết nối máy chủ khi xóa nhân viên.");
    } finally {
      setDeleting(false);
    }
  };

  const columns: ColumnsType<EmployeeItem> = [
    {
      title: "Họ và tên",
      dataIndex: "name",
      key: "name",
      width: 210,
      render: (name: string, record) => {
        const initial = name.trim().charAt(0).toUpperCase() || "N";
        return (
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#FEEFE6] text-xs font-semibold text-[#F25C05]">
              {record.avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={record.avatar}
                  alt={name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{initial}</span>
              )}
            </div>
            <span className="truncate font-semibold text-gray-900">{name}</span>
          </div>
        );
      },
    },
    {
      title: "Số điện thoại",
      dataIndex: "phone",
      key: "phone",
      width: 135,
      render: (phone: string) => (
        <span className="text-gray-700 tabular-nums">{phone}</span>
      ),
    },
    {
      title: "Chức vụ",
      dataIndex: "position",
      key: "position",
      width: 122,
      render: (pos: EmployeePosition) => (
        <StatusTag tone={pos === "quan_ly" ? "warning" : "info"}>
          {EMPLOYEE_POSITION_LABELS[pos] ?? pos}
        </StatusTag>
      ),
    },
    // {
    //   title: "Ngày vào làm",
    //   dataIndex: "joinedAt",
    //   key: "joinedAt",
    //   width: 130,
    //   render: (val: string) => (
    //     <span className="text-gray-700 tabular-nums">
    //       {formatDateDDMMYYYY(val)}
    //     </span>
    //   ),
    // },
    {
      title: "Lương",
      dataIndex: "baseSalary",
      key: "baseSalary",
      width: 80,
      align: "right",
      render: (salary: number) => (
        <span className="font-medium text-gray-900 tabular-nums">
          {formatCurrencyVND(salary)}
        </span>
      ),
    },
    {
      title: "Tổng trả",//Tổng tiền mã đã từng thanh toán lương , ứng ...
      dataIndex: "paidAmount",
      key: "paidAmount",
      width: 122,
      align: "right",
      render: (paid?: number) => (
        <span className="font-medium text-emerald-700 tabular-nums">
          {formatCurrencyVND(paid ?? 0)}
        </span>
      ),
    },
    {
      title: "Tổng ứng",
      dataIndex: "advanceAmount",
      key: "advanceAmount",
      width: 140,
      align: "right",
      render: (adv?: number) => (
        <span className="font-medium text-amber-700 tabular-nums">
          {formatCurrencyVND(adv ?? 0)}
        </span>
      ),
    },
    {
      title: "Đang nợ Ứng",
      dataIndex: "debtAmount",
      key: "debtAmount",
      width: 140,
      align: "right",
      render: (debt?: number) => (
        <span className="font-medium text-red-600 tabular-nums">
          {formatCurrencyVND(debt ?? 0)}
        </span>
      ),
    },
    {
      title: "Địa chỉ",
      dataIndex: "address",
      key: "address",
      width: 155,
      render: (address: string) => (
        <span
          className="text-gray-600"
          title={address || "Chưa có"}
        >
          {address && address.length > 14
            ? address.slice(0, 14) + "..."
            : address || "Chưa có"}
        </span>
      ),
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 233,
      align: "center",
      render: (_value, record) => (
        <div
          className="flex items-center justify-center gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() =>
              setSalaryHistoryModal({ open: true, employee: record })
            }
            className={`cursor-pointer inline-flex h-9 items-center gap-1 rounded-[6px]
            border border-emerald-200 bg-emerald-50 px-2
            text-emerald-600 transition-colors hover:border-emerald-300
            hover:bg-emerald-100 ${record.position === "admin" ? "invisible" : ""}`}
          >
            <span className="flex flex-col">
              <span className="text-xs font-medium">Lương & Ứng</span>
              <span className="text-xs font-medium">Nghỉ Phép</span>
            </span>
          </button>


          {canEdit && (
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
          )}

          {canDelete && (
            <Tooltip title={record.position === "quan_ly" ? "" : "Xóa"}>
              <button
                type="button"
                aria-label={`Xóa ${record.name}`}
                aria-hidden={record.position === "quan_ly"}
                tabIndex={record.position === "quan_ly" ? -1 : 0}
                onClick={() => setDeleteTarget(record)}
                className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] text-gray-500 transition-colors hover:bg-[#FEE2E2] hover:text-[#B91C1C] ${record.position === "quan_ly" ? "invisible" : ""
                  }`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
          )}

        </div>
      ),
    },
  ];

  return (
    <Card className="shadow-lg">
      <div className="space-y-4">
        <EmployeeStatsCards stats={data.stats} />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="w-full sm:w-64">
              <Input
                value={localSearch}
                onChange={(e) => handleSearchInput(e.target.value)}
                placeholder="Tìm tên, SĐT, tài khoản..."
                allowClear
                prefix={<Search className="mr-1 h-4 w-4 text-gray-400" />}
                className="!h-[38px] !rounded-[8px] !border-[#E5E7EB] !bg-white"
              />
            </div>

            <DatePicker
              picker="month"
              format="MM/YYYY"
              allowClear={false}
              value={dayjs(selectedMonth, "YYYY-MM")}
              onChange={(val) => {
                if (val) {
                  setSelectedMonth(val.format("YYYY-MM"));
                  setPage(1);
                }
              }}
              className="w-full sm:!w-40"
              placeholder="Chọn tháng"
            />

            <Select
              value={positionFilter}
              onChange={(val) => {
                setPositionFilter(val ?? "all");
                setPage(1);
              }}
              className="w-full sm:!w-52"
              options={[
                { label: "Tất cả chức vụ", value: "all" },
                ...EMPLOYEE_POSITIONS.map((item) => ({
                  label: item.label,
                  value: item.value,
                })),
              ]}
            />
          </div>
          <div className="flex align-center gap-2">
            <AppButton
              icon={<Download className="h-4 w-4" />}
              className=" !bg-green-500 !text-white"
            >
              Xuất file
            </AppButton>

            {canCreate && (
              <AppButton
                variant="primary"
                icon={<Plus className="h-4 w-4" />}
                onClick={openCreateModal}
                className="!h-[38px] !px-4"
              >
                Tạo nhân viên
              </AppButton>
            )}
          </div>
        </div>

        <DataTable<EmployeeItem>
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

        <EmployeeModal
          open={modalOpen}
          editingItem={editingItem}
          onClose={() => setModalOpen(false)}
          onSuccess={handleModalSuccess}
        />

        <SalaryTransactionModal
          open={salaryTxModal.open}
          type={salaryTxModal.type}
          employee={salaryTxModal.employee}
          defaultMonth={selectedMonth}
          onClose={() =>
            setSalaryTxModal((prev) => ({ ...prev, open: false }))
          }
          onSuccess={handleModalSuccess}
        />

        <SalaryHistoryModal
          open={salaryHistoryModal.open}
          employee={salaryHistoryModal.employee}
          defaultMonth={selectedMonth}
          onClose={() =>
            setSalaryHistoryModal((prev) => ({ ...prev, open: false }))
          }
          onSuccess={handleModalSuccess}
        />

        <ConfirmModal
          open={Boolean(deleteTarget)}
          title="Xác nhận xóa nhân viên"
          description={
            deleteTarget ? (
              <span>
                Bạn có chắc chắn muốn xóa nhân viên{" "}
                <strong className="text-gray-900">
                  {deleteTarget.name}
                </strong>{" "}
                ({deleteTarget.phone})? Tài khoản đăng nhập của nhân viên này
                cũng sẽ bị xóa.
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
