"use client";

import { Table, type TableProps } from "antd";

interface DataTableProps<T extends object> extends Omit<TableProps<T>, "pagination"> {
  page?: number;
  pageSize?: number;
  total?: number;
  onPageChange?: (page: number, pageSize: number) => void;
  showPagination?: boolean;

}

export function DataTable<T extends object>({
  page = 1,
  pageSize = 10,
  total = 0,
  onPageChange,
  showPagination = true,
  className = "",
  locale,
  ...props
}: DataTableProps<T>) {
  return (
    <div
      className={`overflow-hidden rounded-[8px] border border-[#E5E7EB] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${className}`}
    >
      <Table<T>
        scroll={{ x: "max-content" }}
        locale={{
          emptyText: "Chưa có dữ liệu phù hợp",
          ...locale,
        }}
        size="middle"
        pagination={
          showPagination
            ? {
              current: page,
              pageSize,
              total,
              showSizeChanger: true,
              pageSizeOptions: ["7", "10", "20", "50"],
              showTotal: (t, range) =>
                `${range[0]}-${range[1]} / ${t} mục`,
              onChange: (nextPage, nextSize) => {
                onPageChange?.(nextPage, nextSize);
              },
              className: "!px-4 !py-3 !mb-0",
            }
            : false
        }
        {...props}
      />
    </div>
  );
}
