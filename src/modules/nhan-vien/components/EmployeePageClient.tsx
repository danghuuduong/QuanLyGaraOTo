
"use client";

import { App, Card, Input, Select, Tag, Tooltip } from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import {
  DownloadOutlined,
  DollarOutlined,
  LoadingOutlined,
  EditOutlined,
  PlusOutlined,
  SearchOutlined,
  DeleteOutlined,
} from "@ant-design/icons";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { formatCurrencyVND } from "@/lib/format";
import type { EmployeeItem, EmployeesListResponse } from "@/types/employee";
import { EmployeeModal } from "./EmployeeModal";
import { EmployeeStatsCards } from "./EmployeeStatsCards";
import { SalaryPayModal, type SalarySummary } from "./SalaryPayModal";
import { AdvanceModal } from "./AdvanceModal";

interface EmployeePageClientProps {
  initialData: EmployeesListResponse;
}

/**
 * API GET /api/employees cần trả thêm cho mỗi nhân viên (theo tháng đang chọn):
 * - leaveDates: string[]  -> các ngày nghỉ, dạng "YYYY-MM-DD"
 * - monthPaid: boolean    -> tháng này đã thanh toán lương chưa
 */
type EmployeeRow = EmployeeItem & {
  leaveDates?: string[];
  monthPaid?: boolean;
};

const WEEKDAYS = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const pad = (n: number) => String(n).padStart(2, "0");

export function EmployeePageClient({ initialData }: EmployeePageClientProps) {
  const { message } = App.useApp();
  const { headerSearch } = useHeaderSearch();
  const { data: session } = useSession();

  const userPermissions = (
    session?.user as { permissions?: string[] } | undefined
  )?.permissions;

  const canCreate = hasPermission(
    session?.user?.role,
    "nhan-vien:create",
    userPermissions
  );
  const canEdit = hasPermission(
    session?.user?.role,
    "nhan-vien:edit",
    userPermissions
  );
  const canDelete = hasPermission(
    session?.user?.role,
    "nhan-vien:delete",
    userPermissions
  );

  const [data, setData] = useState<EmployeesListResponse>(initialData);
  const [positionFilter, setPositionFilter] = useState<string>("all");
  const [year, setYear] = useState<number>(() => dayjs().year());
  const [month, setMonth] = useState<number>(() => dayjs().month() + 1);
  const [localSearch, setLocalSearch] = useState("");
  const [page, setPage] = useState(initialData.page);
  const [pageSize, setPageSize] = useState(initialData.pageSize);
  const [loading, setLoading] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<EmployeeItem | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<EmployeeItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [payTarget, setPayTarget] = useState<EmployeeRow | null>(null);
  const [advanceTarget, setAdvanceTarget] = useState<EmployeeRow | null>(null);

  const [savingCell, setSavingCell] = useState<string | null>(null);

  // Khóa đồng bộ để tránh click liên tục trước khi React cập nhật state.
  const savingCellRef = useRef(false);

  const prevQueryRef = useRef<unknown>(null);

  const selectedMonth = `${year}-${pad(month)}`;

  const daysInMonth = useMemo(
    () => dayjs(`${selectedMonth}-01`).daysInMonth(),
    [selectedMonth]
  );

  const effectiveSearch = (localSearch || headerSearch).trim();

  const monthOptions = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        label: `Tháng ${i + 1}`,
        value: i + 1,
      })),
    []
  );

  const yearOptions = useMemo(() => {
    const now = dayjs().year();

    return Array.from({ length: 5 }, (_, i) => now - 2 + i).map((y) => ({
      label: `Năm ${y}`,
      value: y,
    }));
  }, []);

  const fetchEmployees = useCallback(
    async (params: {
      nextPage: number;
      nextPageSize: number;
      nextPosition: string;
      nextSearch: string;
      nextMonth: string;
    }) => {
      setLoading(true);

      try {
        const searchParams = new URLSearchParams({
          page: String(params.nextPage),
          pageSize: String(params.nextPageSize),
          position: params.nextPosition,
          search: params.nextSearch,
          month: params.nextMonth,
        });

        const response = await fetch(
          `/api/employees?${searchParams.toString()}`,
          {
            cache: "no-store",
          }
        );

        const text = await response.text();

        const payload = (text ? JSON.parse(text) : {}) as EmployeesListResponse & {
          message?: string;
        };

        if (!response.ok) {
          message.error(
            payload.message || "Không thể tải danh sách nhân viên."
          );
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
    [message]
  );

  const reload = useCallback(
    (overridePage?: number) =>
      fetchEmployees({
        nextPage: overridePage ?? page,
        nextPageSize: pageSize,
        nextPosition: positionFilter,
        nextSearch: effectiveSearch,
        nextMonth: selectedMonth,
      }),
    [
      fetchEmployees,
      page,
      pageSize,
      positionFilter,
      effectiveSearch,
      selectedMonth,
    ]
  );

  useEffect(() => {
    if (prevQueryRef.current === null) {
      prevQueryRef.current = reload;
      return;
    }
    if (prevQueryRef.current === reload) {
      return;
    }
    prevQueryRef.current = reload;

    const timer = setTimeout(() => {
      void reload();
    }, 250);

    return () => clearTimeout(timer);
  }, [reload]);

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

    void reload();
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

      const nextPage =
        data.items.length === 1 && page > 1 ? page - 1 : page;

      if (nextPage !== page) setPage(nextPage);
      else void reload(nextPage);
    } catch {
      message.error("Lỗi kết nối máy chủ khi xóa nhân viên.");
    } finally {
      setDeleting(false);
    }
  };

  // ---- Tính lương ----

  const calcSummary = useCallback(
    (record: EmployeeRow): SalarySummary => {
      const base = record.baseSalary ?? 0;
      const leaveCount = record.leaveDates?.length ?? 0;

      const dailyRate =
        base > 0 && daysInMonth > 0
          ? Math.round(base / daysInMonth)
          : 0;

      const leaveDeduct = Math.min(base, leaveCount * dailyRate);
      const debt = record.debtAmount ?? 0;
      const debtDeduct = Math.min(
        debt,
        Math.max(0, base - leaveDeduct)
      );

      const remaining = Math.max(
        0,
        base - leaveDeduct - debtDeduct
      );

      return {
        base,
        leaveCount,
        leaveDeduct,
        debt,
        debtDeduct,
        remaining,
      };
    },
    [daysInMonth]
  );

  // ---- Chấm nghỉ: click ô ngày để bật/tắt ----

  const handleToggleLeave = async (
    record: EmployeeRow,
    dateStr: string
  ) => {
    // Chặn click liên tục khi API đang xử lý.
    if (savingCellRef.current || record.monthPaid) return;

    savingCellRef.current = true;

    const isLeave = record.leaveDates?.includes(dateStr) ?? false;
    const cellKey = `${record.id}|${dateStr}`;

    setSavingCell(cellKey);

    try {
      const response = await fetch(`/api/employees/${record.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: isLeave ? "delete_leave" : "toggle_leave",
          date: dateStr,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        message?: string;
      };

      if (!response.ok) {
        message.error(payload.message || "Không thể lưu ngày nghỉ.");
        return;
      }

      setData((prev) => ({
        ...prev,
        items: (prev.items as EmployeeRow[]).map((it) =>
          it.id === record.id
            ? {
              ...it,
              leaveDates: isLeave
                ? (it.leaveDates ?? []).filter((d) => d !== dateStr)
                : [...(it.leaveDates ?? []), dateStr],
            }
            : it
        ),
      }));
    } catch {
      message.error("Lỗi kết nối máy chủ.");
    } finally {
      savingCellRef.current = false;
      setSavingCell(null);
    }
  };

  // ---- Cột ----

  const dayColumns: ColumnsType<EmployeeRow> = Array.from(
    { length: daysInMonth },
    (_, idx) => {
      const day = idx + 1;
      const dateStr = `${selectedMonth}-${pad(day)}`;
      const weekday = dayjs(dateStr).day();
      const isWeekend = weekday === 0;

      return {
        title: (
          <div className="flex w-full flex-col items-center justify-center text-center leading-tight">
            <span className="text-[11px] font-semibold">{day}</span>
            <span
              className={`text-[9px] font-normal ${isWeekend ? "text-red-500" : "text-gray-400"
                }`}
            >
              {WEEKDAYS[weekday]}
            </span>
          </div>
        ),

        key: `d${day}`,
        width: 26,
        align: "center",

        onCell: (record: EmployeeRow) => {
          const locked = !canEdit || Boolean(record.monthPaid);

          return {
            className: `no-padding ${record.position !== "admin" && !locked
              ? "cursor-pointer"
              : "cursor-not-allowed"
              }`,
            style: {
              padding: 0,
              textAlign: "center" as const,
            },
            onClick: () => {
              if (record.position === "admin" || locked) return;
              void handleToggleLeave(record, dateStr);
            },
          };
        },

        onHeaderCell: () => ({
          className: "no-padding",
          style: { padding: 0 },
        }),

        render: (_: unknown, record: EmployeeRow) => {
          if (record.position === "admin") return null;

          const isLeave = record.leaveDates?.includes(dateStr) ?? false;
          const isSaving = savingCell === `${record.id}|${dateStr}`;
          const locked = !canEdit || Boolean(record.monthPaid);

          return (
            <div className="flex h-full min-h-7 w-full items-center justify-center">
              <span
                className={`flex h-6 w-6 items-center justify-center rounded text-xs font-bold leading-none ${isSaving
                  ? "text-blue-500"
                  : isLeave
                    ? "text-red-500 text-[17px]"
                    : "text-transparent"
                  } ${locked ? "cursor-not-allowed" : ""}`}
                title={
                  locked
                    ? record.monthPaid
                      ? "Tháng đã thanh toán, không sửa được"
                      : ""
                    : isLeave
                      ? "Click để huỷ ngày nghỉ"
                      : "Click để chấm nghỉ"
                }
              >
                {isSaving ? (
                  <LoadingOutlined
                    className="animate-spin text-blue-500"
                  />
                ) : isLeave ? (
                  "X"
                ) : (
                  ""
                )}
              </span>
            </div>
          );
        },
      } as ColumnsType<EmployeeRow>[number];
    }
  );

  const columns: ColumnsType<EmployeeRow> = [
    {
      title: "Nhân viên",
      dataIndex: "name",
      key: "name",
      width: 70,
      fixed: "left",
      render: (name: string, record) => {
        return (
          <div className="flex items-center gap-2.5">
            <div className="min-w-0">
              <div className="truncate font-semibold text-gray-900">
                {name}
              </div>
              <StatusTag
                tone={record.position === "quan_ly" ? "warning" : "info"}
              >
                {EMPLOYEE_POSITION_LABELS[
                  record.position as EmployeePosition
                ] ?? record.position}
              </StatusTag>
            </div>
          </div>
        );
      },
    },
    {
      title: "Lương",
      dataIndex: "baseSalary",
      key: "baseSalary",
      width: 30,
      fixed: "left",
      align: "center",
      onHeaderCell: () => ({
        style: {
          borderRight: "1px solid #E5E7EB",
          boxShadow: "4px 0 8px -2px rgba(15, 23, 42, 0.08)",
        },
      }),
      onCell: () => ({
        style: {
          borderRight: "1px solid #E5E7EB",
          boxShadow: "4px 0 8px -2px rgba(15, 23, 42, 0.08)",
        },
      }),
      render: (salary: number) => (
        <span className="no-padding-left font-medium text-[12px] text-gray-900 tabular-nums">
          {formatCurrencyVND(salary)}
        </span>
      ),
    },
    ...dayColumns,
    {
      title: "Ứng",
      key: "debt",
      width: 50,
      fixed: "right",
      onHeaderCell: () => ({
        style: {
          borderLeft: "1px solid #E5E7EB",
          boxShadow: "-4px 0 8px -2px rgba(15, 23, 42, 0.08)",
        },
      }),
      onCell: () => ({
        style: {
          borderLeft: "1px solid #E5E7EB",
          boxShadow: "-4px 0 8px -2px rgba(15, 23, 42, 0.08)",
        },
      }),
      align: "right",
      render: (_: unknown, record: EmployeeRow) => (
        <span className="text-red-600 tabular-nums text-sm text-[12px]">
          {formatCurrencyVND(record.debtAmount ?? 0)}
        </span>
      ),
    },
    {
      title: "Còn",
      key: "remaining",
      width: 50,
      fixed: "right",
      align: "right",
      render: (_: unknown, record: EmployeeRow) => {
        if (record.position === "admin") return null;

        return (
          <span className="text-blue-700 tabular-nums text-[12px]">
            {formatCurrencyVND(calcSummary(record).remaining)}
          </span>
        );
      },
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 198,
      align: "center",
      render: (_value, record) => {
        const isAdminRow = record.position === "admin";

        return (
          <div className="flex items-center justify-center gap-0.5">

            {!isAdminRow &&
              (record.monthPaid ? (
                <Tag color="green" className="!m-0 !h-8 !leading-[30px]">
                  Đã Xong
                </Tag>
              ) : (
                canEdit && (
                  <button
                    type="button"
                    onClick={() => setPayTarget(record)}
                    className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[6px] border border-emerald-200 bg-green-500 px-1 text-xs font-medium text-white transition-colors hover:border-emerald-300 hover:bg-emerald-100"
                  >
                    Trả Lương
                  </button>
                )
              ))}

            {canEdit && !isAdminRow && (
              <button
                type="button"
                onClick={() => setAdvanceTarget(record)}
                className="inline-flex h-8 cursor-pointer items-center gap-0.5 rounded-[6px] border border-amber-200 bg-amber-50 px-1 text-xs font-medium text-amber-700 transition-colors hover:border-amber-300 hover:bg-amber-100"
              >
                <DollarOutlined className="h-3.5 w-3.5" />
                Ứng
              </button>
            )}

            {canEdit && (
              <Tooltip title="Chỉnh sửa">
                <button
                  type="button"
                  aria-label={`Chỉnh sửa ${record.name}`}
                  onClick={() => openEditModal(record)}
                  className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] text-gray-500 transition-colors hover:bg-[#FEEFE6] hover:text-[#F25C05]"
                >
                  <EditOutlined className="h-3.5 w-3.5" />
                </button>
              </Tooltip>
            )}

            {canDelete && (
              <Tooltip
                title={
                  record.position === "quan_ly" && session?.user?.role !== "admin"
                    ? ""
                    : "Xóa"
                }
              >
                <button
                  type="button"
                  aria-label={`Xóa ${record.name}`}
                  aria-hidden={
                    record.position === "quan_ly" && session?.user?.role !== "admin"
                  }
                  tabIndex={
                    record.position === "quan_ly" && session?.user?.role !== "admin"
                      ? -1
                      : 0
                  }
                  onClick={() => setDeleteTarget(record)}
                  className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-[6px] text-gray-500 transition-colors hover:bg-[#FEE2E2] hover:text-[#B91C1C] ${
                    record.position === "quan_ly" && session?.user?.role !== "admin"
                      ? "invisible"
                      : ""
                  }`}
                >
                  <DeleteOutlined className="h-3.5 w-3.5" />
                </button>
              </Tooltip>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-4">
      <EmployeeStatsCards stats={data.stats} />

      <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="w-full sm:w-64">
            <Input
              value={localSearch}
              onChange={(e) => handleSearchInput(e.target.value)}
              placeholder="Tìm tên, SĐT, tài khoản..."
              allowClear
              prefix={<SearchOutlined className="mr-1 h-4 w-4 text-gray-400" />}
              className="!h-[38px] !rounded-[8px] !border-[#E5E7EB] !bg-white"
            />
          </div>

          <Select
            value={month}
            onChange={(val) => {
              setMonth(val);
              setPage(1);
            }}
            options={monthOptions}
            className="w-full sm:!w-32"
          />

          <Select
            value={year}
            onChange={(val) => {
              setYear(val);
              setPage(1);
            }}
            options={yearOptions}
            className="w-full sm:!w-32"
          />

          {/* <Select
              value={positionFilter}
              onChange={(val) => {
                setPositionFilter(val ?? "all");
                setPage(1);
              }}
              className="w-full sm:!w-48"
              options={[
                { label: "Tất cả chức vụ", value: "all" },
                ...EMPLOYEE_POSITIONS.map((item) => ({
                  label: item.label,
                  value: item.value,
                })),
              ]}
            /> */}
        </div>

        <div className="flex items-center gap-2">
          <AppButton
            icon={<DownloadOutlined className="h-4 w-4" />}
            className="!bg-green-500 !text-white"
          >
            Xuất file
          </AppButton>

          {canCreate && (
            <AppButton
              variant="primary"
              icon={<PlusOutlined className="h-4 w-4" />}
              onClick={openCreateModal}
              className="!h-[38px] !px-4"
            >
              Tạo nhân viên
            </AppButton>
          )}
        </div>
      </div>

      {/* LƯU Ý: DataTable cần forward prop `scroll` xuống antd Table */}
      <DataTable<EmployeeRow>
        bordered
        rowKey="id"
        columns={columns}
        dataSource={data.items as EmployeeRow[]}
        loading={loading}
        page={data.page}
        pageSize={data.pageSize}
        total={data.total}
        onPageChange={handlePageChange}
        scroll={{ x: "max-content" }}
      />

      <EmployeeModal
        open={modalOpen}
        editingItem={editingItem}
        onClose={() => setModalOpen(false)}
        onSuccess={handleModalSuccess}
      />

      <SalaryPayModal
        open={Boolean(payTarget)}
        employee={payTarget}
        month={selectedMonth}
        summary={payTarget ? calcSummary(payTarget) : null}
        onClose={() => setPayTarget(null)}
        onSuccess={() => void reload()}
      />

      <AdvanceModal
        open={Boolean(advanceTarget)}
        employee={advanceTarget}
        onClose={() => setAdvanceTarget(null)}
        onSuccess={() => void reload()}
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
  );
}