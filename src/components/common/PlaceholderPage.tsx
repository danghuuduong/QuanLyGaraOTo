"use client"
import { ToolOutlined } from "@ant-design/icons";

interface PlaceholderPageProps {
  title: string;
  description?: string;
}

export function PlaceholderPage({
  title,
  description = "Trang này chưa Làm , chờ phát triển sau !",
}: PlaceholderPageProps) {
  return (
    <div className="rounded-[8px] border border-[#E5E7EB] bg-white p-8 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#FEEFE6] text-[#F25C05]">
        <ToolOutlined className="h-6 w-6" />
      </div>
      <h2 className="mt-4 text-base font-semibold text-gray-900">{title}</h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-gray-500">
        {description}
      </p>
    </div>
  );
}
