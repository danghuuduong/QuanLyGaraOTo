"use client";

import { App, Form, Input, Segmented, Select } from "antd";
import { Plus, Save, Pencil, X } from "lucide-react";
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

type CompanyChoice = "existing" | "create";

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
  const [changingCompany, setChangingCompany] = useState(false);
  const [originalCompany, setOriginalCompany] = useState("");
  const [newCompanyName, setNewCompanyName] = useState("");
  const [companyChoice, setCompanyChoice] = useState<CompanyChoice>("existing");

  const isEdit = Boolean(editingItem);

  useEffect(() => {
    if (!open) return;

    form.resetFields();
    setChangingCompany(false);
    setNewCompanyName("");
    setCompanyChoice("existing");

    if (editingItem) {
      const company = editingItem.companyName ?? "";
      setOriginalCompany(company);

      form.setFieldsValue({
        name: editingItem.name,
        plate: editingItem.plate,
        companyName: company,
      });
    } else {
      setOriginalCompany("");
      form.setFieldsValue({
        name: "",
        plate: "",
        companyName: "",
      });
    }
  }, [open, editingItem, form]);

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      const companyName = changingCompany
        ? newCompanyName.trim()
        : originalCompany;

      const endpoint = isEdit
        ? `/api/customers/${editingItem!.id}`
        : "/api/customers";

      const response = await fetch(endpoint, {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.name.trim(),
          plate: values.plate.trim(),
          companyName: changingCompany
            ? companyName
            : values.companyName?.trim() ?? companyName,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        message?: string;
      };

      if (!response.ok) {
        message.error(payload.message || "Không thể lưu khách hàng.");
        return;
      }

      message.success(
        payload.message ||
        (isEdit
          ? "Cập nhật khách hàng thành công."
          : "Thêm khách hàng thành công.")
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

  const handleChangeCompany = () => {
    setNewCompanyName("");
    setCompanyChoice("existing");
    setChangingCompany(true);
  };

  const handleCancelCompanyChange = () => {
    setNewCompanyName(originalCompany);
    setCompanyChoice("existing");
    setChangingCompany(false);
  };

  const handleCompanyChoiceChange = (value: CompanyChoice) => {
    setCompanyChoice(value);
    setNewCompanyName("");
  };

  const companyLabel = (
    <div className="flex w-full items-center justify-between gap-2">
      <span className="text-[13px] font-medium text-gray-800">Công ty</span>
      {isEdit && changingCompany && (
        <Segmented
          size="small"
          value={companyChoice}
          onChange={(val) => handleCompanyChoiceChange(val as CompanyChoice)}
          options={[
            { label: "Đã có công ty", value: "existing" },
            { label: "Công ty mới", value: "create" },
          ]}
        />
      )}
    </div>
  );

  const companyOptions = companySuggestions.map((company) => ({
    value: company,
    label: company,
  }));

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
          label="Tên khách hàng"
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
          label="Biển số xe"
          rules={[
            { required: true, message: "Vui lòng nhập biển số xe" },
            { whitespace: true, message: "Biển số xe không hợp lệ" },
          ]}
          className="!mb-4"
        >
          <Input placeholder="VD: 43A-123.45" />
        </Form.Item>

        <Form.Item label={companyLabel} className="!mb-1">
          {isEdit && !changingCompany ? (
            <div className="flex gap-2">
              <Input
                disabled
                value={originalCompany}
                className="!text-gray-800 disabled:!text-gray-800 disabled:!opacity-100"
              />

              <button
                type="button"
                onClick={handleChangeCompany}
                className="inline-flex shrink-0 items-center gap-1 rounded-md bg-amber-100 px-3 text-xs font-semibold text-amber-700 hover:bg-amber-200"
              >
                <Pencil className="h-3.5 w-3.5" />
                Đổi
              </button>
            </div>
          ) : isEdit && changingCompany ? (
            <div className="flex gap-2">
              {companyChoice === "existing" ? (
                <Select
                  className="w-full"
                  showSearch
                  allowClear
                  placeholder="Chọn công ty đã có"
                  optionFilterProp="label"
                  options={companyOptions}
                  value={newCompanyName || undefined}
                  onChange={(val) => setNewCompanyName(val ?? "")}
                />
              ) : (
                <Input
                  value={newCompanyName}
                  onChange={(e) => setNewCompanyName(e.target.value)}
                  placeholder="Nhập tên công ty mới"
                  maxLength={120}
                />
              )}

              <button
                type="button"
                onClick={handleCancelCompanyChange}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-gray-300 px-3 text-xs font-semibold text-gray-600 hover:bg-gray-100"
              >
                <X className="h-3.5 w-3.5" />
                Hủy
              </button>
            </div>
          ) : (
            <Form.Item name="companyName" className="!mb-0">
              <Select
                showSearch
                allowClear
                placeholder="Chọn công ty (không bắt buộc)"
                options={companyOptions}
              />
            </Form.Item>
          )}
        </Form.Item>
      </Form>
    </FormModal>
  );
}