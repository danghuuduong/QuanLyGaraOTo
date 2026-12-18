"use client";

import { Spin } from "antd";

export default function DashboardLoading() {
  return (
    <div className="flex min-h-90 flex-col items-center justify-center gap-3">
      <Spin size="large" />
      <span className="text-sm text-gray-500">Đang tải dữ liệu...</span>
    </div>
  );
}
