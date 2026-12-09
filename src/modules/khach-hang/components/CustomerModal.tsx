"use client";

import { App, AutoComplete, Form, Input } from "antd";
import { Plus, Save } from "lucide-react";
import { useEffect, useState } from "react";
import { FormModal } from "@/components/common/FormModal";
import type { CustomerItem } from "@/types/customer";

interface CustomerModalProps {
  open: boolean;
  editingItem?: CustomerItem | null;
  companySuggestions: string[];
  onClose: () => void;
  onSuccess: () => void;
}

interface CustomerFormValues {
  name: string;
  plate: string;
  companyName?: string;
}

export function CustomerModal({
  open,
  editingItem = null,
  companySuggestions,
  onClose,
  onSuccess,
}: CustomerModalProps) {
  const { message } = App.useApp();
  const [form] = Form.useForm<CustomerFormValues>();
  const [submitting, setSubmitting] = useState(false);

  const isEdit = Boolean(editingItem);

  useEffect(() => {
    if (!open) return;

    form.resetFields();

    if (editingItem) {
      form.setFieldsValue({
        name: editingItem.name,
        plate: editingItem.plate,
        companyName: editingItem.companyName,
      });
    }
  }, [open, editingItem, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      const endpoint = isEdit
        ? `/api/customers/${editingItem!.id}`
        : "/api/customers";
      const method = isEdit ? "PUT" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.name.trim(),
          plate: values.plate.trim(),
          companyName: values.companyName?.trim() ?? "",
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        message?: string;
      };

      if (!response.ok) {
        message.error(
          payload.message ||
            (isEdit
              ? "Không thể cập nhật khách hàng."
              : "Không thể thêm khách hàng.")
        );
        return;
      }

      message.success(
        payload.message ||
          (isEdit
            ? "Cập nhật khách hàng thành công"
            : "Thêm khách hàng thành công")
      );
      onClose();
      onSuccess();
    } catch (error) {
      if (error && typeof error === "object" && "errorFields" in error) {
        return;
      }
      message.error("Đã xảy ra lỗi khi lưu thông tin khách hàng.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormModal
      open={open}
      title={isEdit ? "Chỉnh sửa khách hàng" : "Thêm khách hàng"}
      subtitle={
        isEdit
          ? "Cập nhật thông tin khách hàng và biển số xe"
          : "Thêm hồ sơ khách hàng mới vào hệ thống"
      }
      submitLabel={isEdit ? "Lưu thay đổi" : "Lưu khách hàng"}
      submitIcon={
        isEdit ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />
      }
      loading={submitting}
      width={520}
      onSubmit={handleSubmit}
      onCancel={onClose}
    >
      <Form<CustomerFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        disabled={submitting}
      >
        <Form.Item
          name="name"
          label={
            <span className="text-[13px] font-medium text-gray-800">
              Tên khách hàng
            </span>
          }
          rules={[
            { required: true, message: "Vui lòng nhập tên khách hàng" },
            { whitespace: true, message: "Tên khách hàng không hợp lệ" },
          ]}
          className="!mb-4"
        >
          <Input placeholder="VD: Nguyễn Văn Phương" />
        </Form.Item>

        <Form.Item
          name="plate"
          label={
            <span className="text-[13px] font-medium text-gray-800">
              Biển số xe
            </span>
          }
          rules={[
            { required: true, message: "Vui lòng nhập biển số xe" },
            { whitespace: true, message: "Biển số xe không hợp lệ" },
          ]}
          className="!mb-4"
        >
          <Input placeholder="VD: 43A-123.45" />
        </Form.Item>

        <Form.Item
          name="companyName"
          label={
            <span className="text-[13px] font-medium text-gray-800">
              Công ty
            </span>
          }
          className="!mb-1"
        >
          <AutoComplete
            allowClear
            placeholder="VD: Công ty A (không bắt buộc)"
            options={companySuggestions.map((company) => ({ value: company }))}
            filterOption={(input, option) =>
              String(option?.value ?? "")
                .toLowerCase()
                .includes(input.toLowerCase())
            }
          />
        </Form.Item>
      </Form>
    </FormModal>
  );
}
