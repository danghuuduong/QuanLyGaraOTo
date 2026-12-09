"use client";

import { App, DatePicker, Form, Input, InputNumber, Select } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { Plus, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { FormModal } from "@/components/common/FormModal";
import type { MaterialItem } from "@/types/material";

export type MaterialModalMode = "create" | "edit" | "copy";

interface ImportStockModalProps {
  open: boolean;
  mode?: MaterialModalMode;
  targetItem?: MaterialItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

interface ImportStockFormValues {
  name: string;
  code: string;
  quantity: number;
  importPrice: number;
  supplierPlaceholder?: string;
  importedAt: Dayjs;
  note?: string;
}

export function ImportStockModal({
  open,
  mode = "create",
  targetItem = null,
  onClose,
  onSuccess,
}: ImportStockModalProps) {
  const { message } = App.useApp();
  const [form] = Form.useForm<ImportStockFormValues>();
  const [submitting, setSubmitting] = useState(false);

  const isEdit = mode === "edit" && Boolean(targetItem);

  useEffect(() => {
    if (!open) return;

    form.resetFields();

    if (mode === "edit" && targetItem) {
      form.setFieldsValue({
        name: targetItem.name,
        code: targetItem.code,
        quantity: targetItem.stock,
        importPrice: targetItem.importPrice,
        importedAt: dayjs(targetItem.lastImportedAt),
        note: targetItem.note ?? "",
      });
      return;
    }

    if (mode === "copy" && targetItem) {
      form.setFieldsValue({
        name: `${targetItem.name} (Bản sao)`,
        code: `${targetItem.code}-COPY`,
        quantity: targetItem.stock,
        importPrice: targetItem.importPrice,
        importedAt: dayjs(),
        note: targetItem.note ?? "",
      });
      return;
    }

    form.setFieldsValue({
      quantity: 0,
      importPrice: 0,
      importedAt: dayjs(),
    });
  }, [open, mode, targetItem, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      const endpoint = isEdit
        ? `/api/materials/${targetItem!.id}`
        : "/api/materials/import";
      const method = isEdit ? "PUT" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.name.trim(),
          code: values.code.trim(),
          quantity: Number(values.quantity ?? 0),
          importPrice: Number(values.importPrice ?? 0),
          importedAt: values.importedAt.toISOString(),
          note: values.note?.trim() ?? "",
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        message?: string;
        field?: "name" | "code" | "quantity" | "importPrice" | "importedAt" | "note";
      };

      if (!response.ok) {
        const errorMsg =
          data.message ||
          (isEdit
            ? "Không thể cập nhật vật tư."
            : "Không thể lưu phiếu nhập kho.");
        if (data.field) {
          form.setFields([{ name: data.field, errors: [errorMsg] }]);
        }
        message.error(errorMsg);
        return;
      }

      message.success(
        data.message ||
        (isEdit ? "Cập nhật vật tư thành công" : "Lưu phiếu nhập kho thành công")
      );
      onClose();
      onSuccess();
    } catch (error) {
      if (error && typeof error === "object" && "errorFields" in error) {
        return;
      }
      message.error("Đã xảy ra lỗi khi lưu thông tin vật tư.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormModal
      open={open}
      title={isEdit ? "Chỉnh sửa vật tư" : "Nhập kho"}
      subtitle={
        isEdit
          ? "Cập nhật thông tin vật tư trong kho"
          : mode === "copy"
            ? "Sao chép từ vật tư có sẵn và chỉnh sửa mã/tên mới"
            : "Tạo phiếu nhập vật tư mới"
      }
      submitLabel={isEdit ? "Lưu thay đổi" : "Lưu phiếu nhập"}
      submitIcon={
        isEdit ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />
      }
      loading={submitting}
      width={560}
      onSubmit={handleSubmit}
      onCancel={onClose}
    >
      <Form<ImportStockFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        disabled={submitting}
      >
        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          <Form.Item
            name="name"
            label={<span className="text-[13px] font-medium text-gray-800">Vật tư</span>}
            rules={[
              { required: true, message: "Vui lòng nhập tên vật tư" },
              { whitespace: true, message: "Tên vật tư không hợp lệ" },
            ]}
            className="!mb-4"
          >
            <Input placeholder="Nhập tên vật tư mới" />
          </Form.Item>

          <Form.Item
            name="code"
            label={<span className="text-[13px] font-medium text-gray-800">Mã vật tư</span>}
            rules={[
              { required: true, message: "Vui lòng nhập mã vật tư" },
              { whitespace: true, message: "Mã vật tư không hợp lệ" },
            ]}
            className="!mb-4"
          >
            <Input placeholder="VD: VT-008" />
          </Form.Item>
        </div>

        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          <Form.Item
            name="quantity"
            label={
              <span className="text-[13px] font-medium text-gray-800">
                {isEdit ? "Số lượng tồn" : "Số lượng nhập"}
              </span>
            }
            rules={[
              { required: true, message: "Vui lòng nhập số lượng" },
              {
                type: "number",
                min: 0,
                message: "Số lượng phải lớn hơn hoặc bằng 0",
              },
            ]}
            className="!mb-4"
          >
            <InputNumber
              min={0}
              precision={0}
              className="!w-full"
              placeholder="0"
            />
          </Form.Item>

          <Form.Item
            name="importPrice"
            label={
              <span className="text-[13px] font-medium text-gray-800">
                Giá nhập (đ)
              </span>
            }
            rules={[
              { required: true, message: "Vui lòng nhập giá nhập" },
              {
                type: "number",
                min: 0,
                message: "Giá nhập phải lớn hơn hoặc bằng 0",
              },
            ]}
            className="!mb-4"
          >
            <InputNumber<number>
              min={0}
              className="!w-full"
              placeholder="0"
              formatter={(value) =>
                `${value ?? ""}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
              }
              parser={(value) => Number((value || "0").replace(/,/g, ""))}
            />
          </Form.Item>
        </div>

        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          <Form.Item
            name="supplierPlaceholder"
            label={
              <span className="text-[13px] font-medium text-gray-800">
                Nhà cung cấp
              </span>
            }
            className="!mb-4"
          >
            <Select
              disabled
              placeholder="[Chọn nhà cung cấp]"
              options={[]}
            />
          </Form.Item>

          <Form.Item
            name="importedAt"
            label={
              <span className="text-[13px] font-medium text-gray-800">
                Ngày nhập
              </span>
            }
            rules={[{ required: true, message: "Vui lòng chọn ngày nhập" }]}
            className="!mb-4"
          >
            <DatePicker
              format="DD/MM/YYYY"
              placeholder="dd/mm/yyyy"
              className="!w-full"
            />
          </Form.Item>
        </div>

        <Form.Item
          name="note"
          label={
            <span className="text-[13px] font-medium text-gray-800">
              Ghi chú
            </span>
          }
          className="!mb-1"
        >
          <Input.TextArea
            rows={3}
            placeholder="Ghi chú thêm (không bắt buộc)"
            maxLength={500}
          />
        </Form.Item>
      </Form>
    </FormModal>
  );
}
