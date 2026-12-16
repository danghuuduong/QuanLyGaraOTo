
"use client";

import { Input, Form, Modal, message } from "antd";
import {
  MailOutlined,
  PhoneOutlined,
  CalendarOutlined,
  EnvironmentOutlined,
  LogoutOutlined,
  SafetyOutlined,
  EditOutlined,
} from "@ant-design/icons";
import { useState, useEffect, type ReactNode } from "react";
import { useSession, signOut } from "next-auth/react";

import { formatCurrencyVND, formatDateDDMMYYYY } from "@/lib/format";
import { EMPLOYEE_POSITION_LABELS } from "@/lib/employee-positions";
import { AppButton } from "@/components/common/AppButton";

interface UserProfile {
  id: string;
  name: string;
  email: string;
  phone: string;
  dob: string;
  address: string;
  role: "admin" | "staff";
  roleLabel: string;
  salary: number;
  position: string;
  totalReceived: number;
  totalUsed: number;
}

const EMPTY_USER: UserProfile = {
  id: "",
  name: "",
  email: "",
  phone: "",
  dob: "",
  address: "",
  role: "staff",
  roleLabel: "Nhân viên",
  salary: 0,
  position: "staff",
  totalReceived: 0,
  totalUsed: 0,
};

// Tên Việt: lấy chữ cái đầu của tên gọi (từ cuối)
function getInitial(name: string) {
  const last = name.trim().split(/\s+/).pop();
  return last ? last.charAt(0).toUpperCase() : "?";
}

export default function ProfilePage() {
  const { data: session } = useSession();
  const [user, setUser] = useState<UserProfile>(EMPTY_USER);
  const [isEditing, setIsEditing] = useState(false);
  const [isPasswordOpen, setIsPasswordOpen] = useState(false);

  useEffect(() => {
    if (!session?.user?.id) return;
    fetch("/api/profile")
      .then((res) => res.json())
      .then((data) => {
        if (data.user) setUser(data.user);
      })
      .catch((err) => console.error("Lỗi load profile:", err));
  }, [session?.user?.id]);

  const positionLabel =
    EMPLOYEE_POSITION_LABELS[user.position as keyof typeof EMPLOYEE_POSITION_LABELS] ||
    user.position;

  return (
    <>
      <div className="space-y-6">
        {/* Header */}
        <section className="flex flex-col items-center gap-5 rounded-2xl border border-gray-200 bg-white p-6 text-center sm:flex-row sm:text-left">
          <div
            aria-hidden
            className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-[#F25C05] text-3xl font-semibold text-white"
          >
            {getInitial(user.name)}
          </div>
          <div className="min-w-0">
            <h2 className="truncate text-2xl font-bold text-gray-900">
              {user.name || "Chưa có tên"}
            </h2>
            <p className="mt-1 truncate text-gray-500">Tài khoản : {user.email}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-2 items-center sm:justify-start">
              <span> Chức vụ: </span>
              <span className="rounded-full bg-orange-50 px-3 py-1 text-sm font-medium text-[#F25C05]">
                {user.roleLabel}
              </span>
            </div>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Thông tin liên hệ */}
          <section className="rounded-2xl border border-gray-200 bg-white p-6 lg:col-span-2">
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">Thông tin liên hệ</h3>
              {!isEditing && (
                <AppButton
                  variant="secondary"
                  icon={<EditOutlined className="text-base" />}
                  onClick={() => setIsEditing(true)}
                >
                  Chỉnh sửa
                </AppButton>
              )}
            </div>

            {isEditing ? (
              <EditProfileForm
                user={user}
                onSaved={(updated) => {
                  setUser(updated);
                  setIsEditing(false);
                }}
                onCancel={() => setIsEditing(false)}
              />
            ) : (
              <div className="divide-y divide-gray-100">
                <InfoRow
                  icon={<PhoneOutlined className="text-base" />}
                  label="Số điện thoại"
                  value={user.phone}
                />
                <InfoRow
                  icon={<CalendarOutlined className="text-base" />}
                  label="Ngày sinh"
                  value={formatDateDDMMYYYY(user.dob)}
                />
                <InfoRow
                  icon={<MailOutlined className="text-base" />}
                  label="Tài khoản đăng nhập"
                  value={user.email}
                />
                <InfoRow
                  icon={<EnvironmentOutlined className="text-base" />}
                  label="Địa chỉ"
                  value={user.address}
                />
              </div>
            )}
          </section>

          <div className="space-y-6">
            {/* Thu nhập */}
            <section className="rounded-2xl border border-gray-200 bg-white p-6">
              <h3 className="text-lg font-semibold text-gray-900">Thu nhập</h3>
              <p className="mt-4 text-sm text-gray-500">Lương cơ bản</p>
              <p className="mt-1 text-3xl font-bold text-[#F25C05]">
                {formatCurrencyVND(user.salary)}
              </p>

              <dl className="mt-5 divide-y divide-gray-100 border-t border-gray-100">
                <div className="flex items-center justify-between py-3">
                  <dt className="text-gray-600">Tổng đã nhận</dt>
                  <dd className="font-semibold text-green-600">
                    {formatCurrencyVND(user.totalReceived)}
                  </dd>
                </div>
                <div className="flex items-center justify-between pt-3">
                  <dt className="text-gray-600">Tổng đã ứng</dt>
                  <dd className="font-semibold text-red-600">
                    {formatCurrencyVND(user.totalUsed)}
                  </dd>
                </div>
              </dl>
            </section>

            {/* Tài khoản */}
            <section className="rounded-2xl border border-gray-200 bg-white p-6">
              <h3 className="mb-4 text-lg font-semibold text-gray-900">Tài khoản</h3>
              <div className="space-y-3">
                <AppButton
                  variant="secondary"
                  icon={<SafetyOutlined className="text-base" />}
                  onClick={() => setIsPasswordOpen(true)}
                  className="w-full"
                >
                  Đổi mật khẩu
                </AppButton>
                <AppButton
                  variant="ghost"
                  icon={<LogoutOutlined className="text-base" />}
                  onClick={async () => {
                    await signOut({ redirect: false });
                    window.location.href = "/login";
                  }}
                  className="w-full"
                >
                  Đăng xuất
                </AppButton>
              </div>
            </section>
          </div>
        </div>
      </div>

      <ChangePasswordModal
        open={isPasswordOpen}
        onClose={() => setIsPasswordOpen(false)}
      />
    </>
  );
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value?: string;
}) {
  return (
    <div className="flex items-start gap-4 py-4 first:pt-0 last:pb-0">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-orange-50 text-[#F25C05]">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-sm text-gray-500">{label}</p>
        <p
          className={`mt-0.5 break-words font-medium ${value ? "text-gray-900" : "text-gray-400"
            }`}
        >
          {value || "Chưa cập nhật"}
        </p>
      </div>
    </div>
  );
}

interface EditProfileFormProps {
  user: UserProfile;
  onSaved: (user: UserProfile) => void;
  onCancel: () => void;
}

function EditProfileForm({ user, onSaved, onCancel }: EditProfileFormProps) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);

  const handleFinish = async (values: Record<string, string | undefined>) => {
    if (saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: values.name,
          phone: values.phone,
          dob: values.dob,
          address: values.address,
        }),
        credentials: "include",
      });
      const data = await res.json();

      if (res.ok) {
        message.success(data.message);
        onSaved(data.user);
      } else {
        message.error(data.message || "Không thể cập nhật thông tin.");
      }
    } catch (err) {
      console.error("Lỗi cập nhật profile:", err);
      message.error("Không thể cập nhật thông tin. Vui lòng thử lại.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Form
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={{
        name: user.name || "",
        email: user.email || "",
        phone: user.phone || "",
        dob: user.dob ? user.dob.split("T")[0] : "",
        address: user.address || "",
      }}
      onFinish={handleFinish}
    >
      <div className="grid gap-x-4 md:grid-cols-2">
        <Form.Item
          label="Họ tên"
          name="name"
          rules={[{ required: true, message: "Vui lòng nhập họ tên" }]}
        >
          <Input placeholder="Họ và tên" className="!h-10" autoComplete="name" />
        </Form.Item>

        {/* <Form.Item
          label="Email"
          name="email"
          rules={[{ type: "email", message: "Email không đúng định dạng" }]}
        >
          <Input placeholder="Email" className="!h-10" autoComplete="email" />
        </Form.Item> */}

        <Form.Item
          label="Số điện thoại"
          name="phone"
          rules={[{ pattern: /^[0-9]+$/, message: "Số điện thoại không hợp lệ" }]}
        >
          <Input placeholder="Số điện thoại" className="!h-10" autoComplete="tel" />
        </Form.Item>

        <Form.Item label="Ngày sinh" name="dob">
          <Input type="date" className="!h-10" autoComplete="bday" />
        </Form.Item>

        <Form.Item label="Địa chỉ" name="address" className="md:col-span-2">
          <Input
            placeholder="Địa chỉ liên hệ"
            className="!h-10"
            autoComplete="street-address"
          />
        </Form.Item>
      </div>

      <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
        <AppButton variant="ghost" onClick={onCancel}>
          Hủy
        </AppButton>
        <AppButton variant="primary" onClick={() => form.submit()}>
          Lưu thay đổi
        </AppButton>
      </div>
    </Form>
  );
}

function ChangePasswordModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);

  const handleClose = () => {
    form.resetFields();
    onClose();
  };

  const handleFinish = async (values: {
    currentPassword: string;
    newPassword: string;
  }) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword: values.currentPassword,
          newPassword: values.newPassword,
        }),
        credentials: "include",
      });
      const data = await res.json();

      if (res.ok) {
        message.success(data.message);
        handleClose();
        await signOut({ redirect: false });
        window.location.href = "/login";
      } else {
        // Giữ modal mở để người dùng sửa lại
        message.error(data.message || "Không thể đổi mật khẩu.");
      }
    } catch (err) {
      console.error("Lỗi đổi mật khẩu:", err);
      message.error("Không thể đổi mật khẩu. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={handleClose}
      footer={null}
      title="Đổi mật khẩu"
      width={440}
      centered
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        onFinish={handleFinish}
        className="pt-2"
      >
        <Form.Item
          label="Mật khẩu hiện tại"
          name="currentPassword"
          rules={[{ required: true, message: "Vui lòng nhập mật khẩu hiện tại" }]}
        >
          <Input.Password
            placeholder="••••••••"
            className="!h-10"
            autoComplete="current-password"
          />
        </Form.Item>

        <Form.Item
          label="Mật khẩu mới"
          name="newPassword"
          rules={[
            { required: true, message: "Vui lòng nhập mật khẩu mới" },
            { min: 8, message: "Mật khẩu mới phải có ít nhất 8 ký tự" },
          ]}
        >
          <Input.Password
            placeholder="Tối thiểu 8 ký tự"
            className="!h-10"
            autoComplete="new-password"
          />
        </Form.Item>

        <Form.Item
          label="Xác nhận mật khẩu mới"
          name="confirmPassword"
          dependencies={["newPassword"]}
          rules={[
            { required: true, message: "Vui lòng xác nhận mật khẩu mới" },
            ({ getFieldValue }) => ({
              validator(_, value) {
                if (!value || getFieldValue("newPassword") === value) {
                  return Promise.resolve();
                }
                return Promise.reject(new Error("Mật khẩu xác nhận không khớp"));
              },
            }),
          ]}
        >
          <Input.Password
            placeholder="Nhập lại mật khẩu mới"
            className="!h-10"
            autoComplete="new-password"
          />
        </Form.Item>

        <div className="flex justify-end gap-2 pt-2">
          <AppButton variant="ghost" onClick={handleClose}>
            Hủy
          </AppButton>
          <AppButton variant="primary" onClick={() => form.submit()}>
            Đổi mật khẩu
          </AppButton>
        </div>
      </Form>
    </Modal>
  );
}
