"use client";

import { formatCurrencyVND } from "@/lib/format";
import { App, Form, Input, Modal } from "antd";
import { useEffect, useState } from "react";

export interface CompanySummaryItem {
  companyName: string;
  address: string;
  totalRevenue: number;
  phone: string;
  representative: string;
  driverCount: number;
}

interface CompanyModalProps {
  open: boolean;
  editingCompany: CompanySummaryItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

interface CompanyFormValues {
  name: string;
  address: string;
  phone: string;
  representative: string;
}

export function CompanyModal({
  open,
  editingCompany,
  onClose,
  onSuccess,
}: CompanyModalProps) {
  const { message } = App.useApp();
  const [form] = Form.useForm<CompanyFormValues>();
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingCompany) {
      form.setFieldsValue({
        name: editingCompany.companyName,
        address: editingCompany.address || "",
        phone: editingCompany.phone || "",
        representative: editingCompany.representative || "",
      });
    } else {
      form.resetFields();
    }
  }, [open, editingCompany, form]);

  const handleSubmit = async (values: CompanyFormValues) => {
    if (!editingCompany) return;
    setSubmitting(true);
    try {
      const response = await fetch("/api/companies", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          oldName: editingCompany.companyName,
          name: values.name.trim(),
          address: (values.address || "").trim(),
          phone: (values.phone || "").trim(),
          representative: (values.representative || "").trim(),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        message?: string;
      };

      if (!response.ok) {
        message.error(payload.message || "Không thể cập nhật thông tin công ty.");
        return;
      }

      message.success(payload.message || "Đã cập nhật thông tin công ty.");
      onClose();
      onSuccess();
    } catch {
      message.error("Lỗi kết nối máy chủ.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={editingCompany ? "Chỉnh sửa thông tin công ty" : "Thêm công ty"}
      okText={editingCompany ? "Lưu thay đổi" : "Thêm mới"}
      cancelText="Hủy"
      confirmLoading={submitting}
      onOk={() => form.submit()}
      onCancel={onClose}
      destroyOnClose
    >
      <Form
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        className="mt-4"
      >
        <Form.Item
          name="name"
          label="Tên công ty"
          rules={[
            { required: true, message: "Vui lòng nhập tên công ty" },
            { max: 120, message: "Tên công ty tối đa 120 ký tự" },
          ]}
        >
          <Input placeholder="Nhập tên công ty" />
        </Form.Item>

        <Form.Item
          name="address"
          label="Địa chỉ công ty"
          rules={[{ max: 255, message: "Địa chỉ tối đa 255 ký tự" }]}
        >
          <Input placeholder="Nhập địa chỉ công ty" />
        </Form.Item>

        <Form.Item
          name="phone"
          label="Số điện thoại"
          rules={[{ max: 30, message: "Số điện thoại tối đa 30 ký tự" }]}
        >
          <Input placeholder="Nhập số điện thoại" />
        </Form.Item>

        <Form.Item
          name="representative"
          label="Người đại diện"
          rules={[{ max: 120, message: "Người đại diện tối đa 120 ký tự" }]}
        >
          <Input placeholder="Nhập tên người đại diện" />
        </Form.Item>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Form.Item label="Tổng doanh thu">
            <Input
              value={formatCurrencyVND(editingCompany?.totalRevenue ?? 0)}
              disabled
            />
          </Form.Item>

          <Form.Item label="Số lượng tài xế">
            <Input value={String(editingCompany?.driverCount ?? 0)} disabled />
          </Form.Item>
        </div>
      </Form>
    </Modal>
  );
}
