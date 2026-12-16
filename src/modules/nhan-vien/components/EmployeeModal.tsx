"use client";

import { App, DatePicker, Form, Input, InputNumber, Select } from "antd";
import {
  PlusOutlined,
  SaveOutlined,
} from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import { useSession } from "next-auth/react";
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
  baseSalary: number;
  address?: string;
  avatar?: string;
  username: string;
  password?: string;
  dob: Dayjs;
}

const MAX_AVATAR_BYTES = 1024 * 1024;

const labelCls = "text-[13px] font-medium text-gray-800";
const rowCls = "grid grid-cols-1 gap-x-4 sm:grid-cols-2";
const itemCls = "!mb-4";

export function EmployeeModal({
  open,
  editingItem = null,
  onClose,
  onSuccess,
}: EmployeeModalProps) {
  const { message } = App.useApp();
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "admin";
  const [form] = Form.useForm<EmployeeFormValues & { role?: "moderator" | "staff" }>();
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
        baseSalary: editingItem.baseSalary,
        address: editingItem.address,
        avatar: editingItem.avatar,
        username: editingItem.username,
        password: "",
        dob: dayjs(editingItem.dob),
      });
      setAvatarPreview(editingItem.avatar || "");
    } else {
      form.setFieldsValue({
        position: "tho_sua_chua",
        baseSalary: 0,
        avatar: "",
        dob: dayjs(),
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
      const values = form.getFieldsValue();
      setSubmitting(true);

      const endpoint = isEdit
        ? `/api/employees/${editingItem!.id}`
        : "/api/employees";
      const method = isEdit ? "PUT" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.name?.trim(),
          phone: values.phone?.trim(),
          position: values.position,
          baseSalary: Number(values.baseSalary ?? 0),
          address: values.address?.trim() ?? "",
          avatar: values.avatar?.trim() ?? "",
          username: values.username?.trim(),
          password: values.password ?? "",
          dob: values.dob?.toISOString(),
          role: isAdmin ? (values.role ?? "staff") : "staff",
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
        isEdit ? (
          <SaveOutlined className="h-4 w-4" />
        ) : (
          <PlusOutlined className="h-4 w-4" />
        )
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
        <div className={rowCls}>
          <Form.Item
            name="name"
            label={<span className={labelCls}>Tên nhân viên</span>}
            rules={[
              { required: true, message: "Vui lòng nhập tên nhân viên" },
              { whitespace: true, message: "Tên nhân viên không hợp lệ" },
            ]}
            className={itemCls}
          >
            <Input placeholder="VD: Lê Văn Cường" />
          </Form.Item>

          <Form.Item
            name="phone"
            label={<span className={labelCls}>Số điện thoại</span>}
            rules={[{ min: 8, message: "Số điện thoại tối thiểu 8 ký tự" }]}
            className={itemCls}
          >
            <Input placeholder="VD: 0905123456" />
          </Form.Item>
        </div>

        <div className={rowCls}>
          <Form.Item
            name="position"
            label={<span className={labelCls}>Vai trò</span>}
            rules={[
              {
                validator: (_rule, val: string | undefined) => {
                  if (!val) return Promise.resolve();
                  if (!EMPLOYEE_POSITIONS.some((item) => item.value === val)) {
                    return Promise.reject(new Error("Vui lòng chọn chức vụ"));
                  }
                  return Promise.resolve();
                },
              },
            ]}
            className={itemCls}
          >
            <Select
              placeholder="Chọn vai trò"
              options={EMPLOYEE_POSITIONS.map((item) => ({
                label: item.label,
                value: item.value,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="baseSalary"
            label={<span className={labelCls}>Lương cơ bản (đ)</span>}
            rules={[
              { required: true, message: "Vui lòng nhập lương cơ bản" },
              {
                type: "number",
                min: 0,
                message: "Lương cơ bản phải lớn hơn hoặc bằng 0",
              },
            ]}
            className={itemCls}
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

        <div className={rowCls}>
          <Form.Item
            name="address"
            label={<span className={labelCls}>Địa chỉ</span>}
            className={itemCls}
          >
            <Input placeholder="Nhập địa chỉ cư trú" maxLength={250} />
          </Form.Item>

          <Form.Item
            name="dob"
            label={<span className={labelCls}>Ngày sinh</span>}
            className={itemCls}
          >
            <DatePicker
              format="DD/MM/YYYY"
              placeholder="dd/mm/yyyy"
              className="!w-full"
            />
          </Form.Item>
        </div>

        <div className={rowCls}>
          <Form.Item
            name="username"
            label={<span className={labelCls}>Tài khoản đăng nhập</span>}
            rules={[
              {
                validator: (_rule, val: string | undefined) => {
                  if (!val || val.trim().length === 0) return Promise.resolve();
                  if (val.trim().length < 3) {
                    return Promise.reject(
                      new Error("Tài khoản tối thiểu 3 ký tự")
                    );
                  }
                  if (!/^\S+$/.test(val)) {
                    return Promise.reject(
                      new Error("Tài khoản không được chứa khoảng trắng")
                    );
                  }
                  return Promise.resolve();
                },
              },
            ]}
            className={isAdmin ? itemCls : "!mb-0"}
          >
            <Input placeholder="VD: lecuong hoặc email" autoComplete="off" />
          </Form.Item>

          <Form.Item
            name="password"
            label={
              <span className={labelCls}>
                {isEdit ? "Mật khẩu mới (để trống nếu không đổi)" : "Mật khẩu"}
              </span>
            }
            rules={[
              {
                validator: (_rule, val: string | undefined) => {
                  if (!val || val.length >= 6) return Promise.resolve();
                  return Promise.reject(
                    new Error(
                      isEdit
                        ? "Mật khẩu mới tối thiểu 6 ký tự"
                        : "Mật khẩu tối thiểu 6 ký tự"
                    )
                  );
                },
              },
            ]}
            className={isAdmin ? itemCls : "!mb-0"}
          >
            <Input.Password
              placeholder={isEdit ? "••••••••" : "Tối thiểu 6 ký tự"}
              autoComplete="new-password"
            />
          </Form.Item>
        </div>

        {isAdmin && !(isEdit && editingItem?.position === "quan_ly") && (
          <Form.Item
            name="role"
            label={<span className={labelCls}>Quyền hạn</span>}
            initialValue="staff"
            className="!mb-0"
          >
            <Select
              options={[
                { label: "Cấp 2 — Quản lý", value: "moderator" },
                { label: "Cấp 3 — Nhân viên", value: "staff" },
              ]}
            />
          </Form.Item>
        )}
      </Form>
    </FormModal>
  );
}