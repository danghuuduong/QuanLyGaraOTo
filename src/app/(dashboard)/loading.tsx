"use client";

import { Card, Spin } from "antd";

export default function DashboardLoading() {
  return (
    <Card className="shadow-lg">
      <div className="flex min-h-[360px] flex-col items-center justify-center gap-3">
        <Spin size="large" />
        <span className="text-sm text-gray-500">Đang tải dữ liệu...</span>
      </div>
    </Card>
  );
}
