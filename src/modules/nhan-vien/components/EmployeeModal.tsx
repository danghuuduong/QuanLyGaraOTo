"use client";

import { App, DatePicker, Form, Input, InputNumber, Select } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import { Plus, Save, Upload, X } from "lucide-react";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { AppButton } from "@/components/common/AppButton";
import { FormModal } from "@/components/common/FormModal";
import {
  EMPLOYEE_POSITIONS,
  type EmployeePosition,
} from "@/lib/employee-positions";
import type { EmployeeItem } from "@/types/employee";

interface EmployeeModalProps {
  open: boolean;
  editingItem?: EmployeeItem | null;
  onClose: () => void;
  onSuccess: () => void;
}

interface EmployeeFormValues {
  name: string;
  phone: string;
  position: EmployeePosition;
  joinedAt: Dayjs;
  baseSalary: number;
  address?: string;
  avatar?: string;
  username: string;
  password?: string;
}

const MAX_AVATAR_BYTES = 1024 * 1024;

export function EmployeeModal({
  open,
  editingItem = null,
  onClose,
  onSuccess,
}: EmployeeModalProps) {
  const { message } = App.useApp();
  const [form] = Form.useForm<EmployeeFormValues>();
  const [submitting, setSubmitting] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isEdit = Boolean(editingItem);

  useEffect(() => {
    if (!open) return;

    form.resetFields();

    if (editingItem) {
      form.setFieldsValue({
        name: editingItem.name,
        phone: editingItem.phone,
        position: editingItem.position,
        joinedAt: dayjs(editingItem.joinedAt),
        baseSalary: editingItem.baseSalary,
        address: editingItem.address,
        avatar: editingItem.avatar,
        username: editingItem.username,
        password: "",
      });
      setAvatarPreview(editingItem.avatar || "");
    } else {
      form.setFieldsValue({
        position: "tho_sua_chua",
        joinedAt: dayjs(),
        baseSalary: 0,
        avatar: "",
      });
      setAvatarPreview("");
    }
  }, [open, editingItem, form]);

  const handleAvatarFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      message.error("Vui lòng chọn tệp hình ảnh hợp lệ.");
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      message.error("Ảnh đại diện tối đa 1MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      form.setFieldValue("avatar", dataUrl);
      setAvatarPreview(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const handleClearAvatar = () => {
    form.setFieldValue("avatar", "");
    setAvatarPreview("");
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      const endpoint = isEdit
        ? `/api/employees/${editingItem!.id}`
        : "/api/employees";
      const method = isEdit ? "PUT" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.name.trim(),
          phone: values.phone.trim(),
          position: values.position,
          joinedAt: values.joinedAt.toISOString(),
          baseSalary: Number(values.baseSalary ?? 0),
          address: values.address?.trim() ?? "",
          avatar: values.avatar?.trim() ?? "",
          username: values.username.trim(),
          password: values.password ?? "",
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        message?: string;
        field?: keyof EmployeeFormValues;
      };

      if (!response.ok) {
        const errorMsg =
          payload.message ||
          (isEdit
            ? "Không thể cập nhật thông tin nhân viên."
            : "Không thể thêm nhân viên.");
        if (payload.field) {
          form.setFields([{ name: payload.field, errors: [errorMsg] }]);
        }
        message.error(errorMsg);
        return;
      }

      message.success(
        payload.message ||
          (isEdit
            ? "Cập nhật nhân viên thành công"
            : "Thêm nhân viên thành công")
      );
      onClose();
      onSuccess();
    } catch (error) {
      if (error && typeof error === "object" && "errorFields" in error) {
        return;
      }
      message.error("Đã xảy ra lỗi khi lưu thông tin nhân viên.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FormModal
      open={open}
      title={isEdit ? "Chỉnh sửa nhân viên" : "Thêm nhân viên"}
      subtitle={
        isEdit
          ? "Cập nhật hồ sơ và tài khoản đăng nhập nhân viên"
          : "Tạo hồ sơ nhân viên mới và tài khoản đăng nhập hệ thống"
      }
      submitLabel={isEdit ? "Lưu thay đổi" : "Lưu nhân viên"}
      submitIcon={
        isEdit ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />
      }
      loading={submitting}
      width={680}
      onSubmit={handleSubmit}
      onCancel={onClose}
    >
      <Form<EmployeeFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        disabled={submitting}
      >
        <div className="mb-4 flex flex-col gap-3 rounded-[8px] border border-[#E5E7EB] bg-[#F9FAFB] p-3 sm:flex-row sm:items-center">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#E5E7EB] bg-[#FEEFE6] text-base font-semibold text-[#F25C05]">
            {avatarPreview ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarPreview}
                alt="Ảnh đại diện"
                className="h-full w-full object-cover"
              />
            ) : (
              <span>NV</span>
            )}
          </div>

          <div className="flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarFileChange}
                className="hidden"
              />
              <AppButton
                variant="secondary"
                icon={<Upload className="h-3.5 w-3.5" />}
                onClick={() => fileInputRef.current?.click()}
                className="!h-8 !px-3 !text-xs"
              >
                Chọn ảnh đại diện
              </AppButton>
              {avatarPreview ? (
                <AppButton
                  variant="ghost"
                  icon={<X className="h-3.5 w-3.5" />}
                  onClick={handleClearAvatar}
                  className="!h-8 !px-2.5 !text-xs !text-[#B91C1C]"
                >
                  Xóa ảnh
                </AppButton>
              ) : null}
            </div>

            <Form.Item name="avatar" className="!mb-0">
              <Input
                placeholder="Hoặc dán đường dẫn ảnh đại diện (URL)..."
                onChange={(e) => setAvatarPreview(e.target.value.trim())}
                className="!h-9"
              />
            </Form.Item>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          <Form.Item
            name="name"
            label={
              <span className="text-[13px] font-medium text-gray-800">
                Tên nhân viên
              </span>
            }
            rules={[
              { required: true, message: "Vui lòng nhập tên nhân viên" },
              { whitespace: true, message: "Tên nhân viên không hợp lệ" },
            ]}
            className="!mb-4"
          >
            <Input placeholder="VD: Lê Văn Cường" />
          </Form.Item>

          <Form.Item
            name="phone"
            label={
              <span className="text-[13px] font-medium text-gray-800">
                Số điện thoại
              </span>
            }
            rules={[
              { required: true, message: "Vui lòng nhập số điện thoại" },
              { min: 8, message: "Số điện thoại tối thiểu 8 ký tự" },
            ]}
            className="!mb-4"
          >
            <Input placeholder="VD: 0905123456" />
          </Form.Item>
        </div>

        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          <Form.Item
            name="position"
            label={
              <span className="text-[13px] font-medium text-gray-800">
                Chức vụ
              </span>
            }
            rules={[{ required: true, message: "Vui lòng chọn chức vụ" }]}
            className="!mb-4"
          >
            <Select
              placeholder="Chọn chức vụ"
              options={EMPLOYEE_POSITIONS.map((item) => ({
                label: item.label,
                value: item.value,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="joinedAt"
            label={
              <span className="text-[13px] font-medium text-gray-800">
                Ngày vào làm
              </span>
            }
            rules={[{ required: true, message: "Vui lòng chọn ngày vào làm" }]}
            className="!mb-4"
          >
            <DatePicker
              format="DD/MM/YYYY"
              placeholder="dd/mm/yyyy"
              className="!w-full"
            />
          </Form.Item>
        </div>

        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          <Form.Item
            name="baseSalary"
            label={
              <span className="text-[13px] font-medium text-gray-800">
                Lương cơ bản (đ)
              </span>
            }
            rules={[
              { required: true, message: "Vui lòng nhập lương cơ bản" },
              {
                type: "number",
                min: 0,
                message: "Lương cơ bản phải lớn hơn hoặc bằng 0",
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

          <Form.Item
            name="address"
            label={
              <span className="text-[13px] font-medium text-gray-800">
                Địa chỉ
              </span>
            }
            className="!mb-4"
          >
            <Input placeholder="Nhập địa chỉ cư trú" maxLength={250} />
          </Form.Item>
        </div>

        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          <Form.Item
            name="username"
            label={
              <span className="text-[13px] font-medium text-gray-800">
                Tài khoản đăng nhập
              </span>
            }
            rules={[
              { required: true, message: "Vui lòng nhập tài khoản đăng nhập" },
              { min: 3, message: "Tài khoản tối thiểu 3 ký tự" },
              {
                pattern: /^\S+$/,
                message: "Tài khoản không được chứa khoảng trắng",
              },
            ]}
            className="!mb-1"
          >
            <Input placeholder="VD: lecuong hoặc email" autoComplete="off" />
          </Form.Item>

          <Form.Item
            name="password"
            label={
              <span className="text-[13px] font-medium text-gray-800">
                {isEdit ? "Mật khẩu mới (để trống nếu không đổi)" : "Mật khẩu"}
              </span>
            }
            rules={
              isEdit
                ? [
                    {
                      validator: (_rule, val: string | undefined) => {
                        if (!val || val.length >= 6) return Promise.resolve();
                        return Promise.reject(
                          new Error("Mật khẩu mới tối thiểu 6 ký tự")
                        );
                      },
                    },
                  ]
                : [
                    { required: true, message: "Vui lòng nhập mật khẩu" },
                    { min: 6, message: "Mật khẩu tối thiểu 6 ký tự" },
                  ]
            }
            className="!mb-1"
          >
            <Input.Password
              placeholder={isEdit ? "••••••••" : "Tối thiểu 6 ký tự"}
              autoComplete="new-password"
            />
          </Form.Item>
        </div>
      </Form>
    </FormModal>
  );
}
