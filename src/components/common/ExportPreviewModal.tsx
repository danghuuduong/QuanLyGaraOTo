
"use client";

import { Modal, Radio, Table } from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  DownloadOutlined,
  FileExcelOutlined,
  FilePdfOutlined,
} from "@ant-design/icons";
import { useState } from "react";
import { AppButton } from "@/components/common/AppButton";

export interface ExportColumn<T> {
  title: string;
  key: string;
  render?: (record: T) => string | number;
}

interface ExportPreviewModalProps<T extends { id: string }> {
  open: boolean;
  title: string;
  fileName: string;
  columns: ExportColumn<T>[];
  dataSource: T[];
  onClose: () => void;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function ExportPreviewModal<T extends { id: string }>({
  open,
  title,
  fileName,
  columns,
  dataSource,
  onClose,
}: ExportPreviewModalProps<T>) {
  const [format, setFormat] = useState<"excel" | "pdf">("excel");

  const getCellValue = (col: ExportColumn<T>, record: T): string | number => {
    if (col.render) return col.render(record);
    const val = (record as Record<string, unknown>)[col.key];
    if (val === null || val === undefined) return "";
    return String(val);
  };

  const handleExportExcel = () => {
    const header = columns.map((c) => escapeCsvCell(c.title)).join(",");
    const rows = dataSource.map((record) =>
      columns.map((c) => escapeCsvCell(getCellValue(c, record))).join(",")
    );
    const csvContent = "\uFEFF" + [header, ...rows].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fileName}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onClose();
  };

  const handleExportPdf = () => {
    const printWindow = window.open("", "_blank", "width=1000,height=700");
    if (!printWindow) return;

    const exportTitle = title.replace(/^Xem trước dữ liệu\s+/i, "");

    const thead = `<tr>${columns
      .map((c) => `<th>${c.title}</th>`)
      .join("")}</tr>`;

    const tbody = dataSource
      .map(
        (record) =>
          `<tr>${columns
            .map((c) => `<td>${getCellValue(c, record)}</td>`)
            .join("")}</tr>`
      )
      .join("");

    printWindow.document.write(`
      <!DOCTYPE html>
      <html lang="vi">
      <head>
        <meta charset="utf-8" />
        <title>${exportTitle}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 24px; color: #111827; }
          h2 { margin: 0 0 16px; font-size: 18px; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; }
          th, td { border: 1px solid #d1d5db; padding: 8px 10px; text-align: left; }
          th { background-color: #f3f4f6; font-weight: 600; }
        </style>
      </head>
      <body>
        <h2>${exportTitle}</h2>
        <table>
          <thead>${thead}</thead>
          <tbody>${tbody}</tbody>
        </table>
      </body>
      </html>
    `);

    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
    onClose();
  };

  const handleExport = () => {
    if (format === "excel") {
      handleExportExcel();
    } else {
      handleExportPdf();
    }
  };

  const tableColumns: ColumnsType<T> = columns.map((col) => ({
    title: col.title,
    key: col.key,
    render: (_: unknown, record: T) => getCellValue(col, record),
  }));

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title={title}
      width={1150}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <Radio.Group
            value={format}
            onChange={(e) => setFormat(e.target.value as "excel" | "pdf")}
          >
            <Radio.Button value="excel">
              <span className="inline-flex items-center gap-1.5">
                <FileExcelOutlined className="text-emerald-600" />
                Excel (.csv)
              </span>
            </Radio.Button>
            <Radio.Button value="pdf">
              <span className="inline-flex items-center gap-1.5">
                <FilePdfOutlined className="text-red-600" />
                PDF
              </span>
            </Radio.Button>
          </Radio.Group>

          <div className="flex items-center gap-2">
            <AppButton onClick={onClose}>Đóng</AppButton>
            <AppButton
              variant="primary"
              icon={<DownloadOutlined />}
              onClick={handleExport}
              disabled={dataSource.length === 0}
            >
              Xuất file
            </AppButton>
          </div>
        </div>
      }
    >
      <div className="max-h-[420px] overflow-auto">
        <Table<T>
          rowKey="id"
          size="small"
          columns={tableColumns}
          dataSource={dataSource}
          pagination={false}
          bordered
        />
      </div>
    </Modal>
  );
}
