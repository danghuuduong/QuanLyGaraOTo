"use client";

import { Alert, App, Checkbox, Form, Input } from "antd";
import { Car, Lock, Mail } from "lucide-react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { AppButton } from "@/components/common/AppButton";

interface LoginFormValues {
  identifier: string;
  password: string;
  remember: boolean;
}

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { message, modal } = App.useApp();
  const [form] = Form.useForm<LoginFormValues>();
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const callbackUrl = searchParams.get("callbackUrl") || "/kho";

  const handleSubmit = async (values: LoginFormValues) => {
    setSubmitting(true);
    setErrorMessage(null);

    try {
      const result = await signIn("credentials", {
        identifier: values.identifier.trim(),
        password: values.password,
        remember: values.remember ? "true" : "false",
        redirect: false,
      });

      if (!result || result.error) {
        const msg =
          result?.error && result.error !== "CredentialsSignin"
            ? result.error
            : "Email/SĐT hoặc mật khẩu không chính xác.";
        setErrorMessage(msg);
        message.error(msg);
        return;
      }

      message.success("Đăng nhập thành công");
      router.replace(callbackUrl);
      router.refresh();
    } catch {
      const fallback = "Không thể kết nối máy chủ. Vui lòng thử lại.";
      setErrorMessage(fallback);
      message.error(fallback);
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = () => {
    modal.info({
      title: "Quên mật khẩu",
      content:
        "Tài khoản được cấp nội bộ bởi quản trị viên. Vui lòng liên hệ chủ xưởng hoặc quản trị viên để được đặt lại mật khẩu.",
      okText: "Đã hiểu",
      centered: true,
    });
  };

  return (
    <div className="flex flex-1 flex-col justify-center bg-white px-6 py-10 sm:px-10">
      <div className="mx-auto w-full max-w-[400px]">
        <div className="mb-8 flex items-center gap-2.5 lg:hidden">
          <div className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-[#F25C05] text-white">
            <Car className="h-5 w-5" strokeWidth={2} />
          </div>
          <span className="text-base font-semibold text-gray-900">
            Quản lý xe
          </span>
        </div>

        <h2 className="text-[28px] font-bold tracking-tight text-gray-900">
          Đăng nhập
        </h2>
        <p className="mt-1 text-sm text-gray-500">
          Dùng tài khoản do quản trị viên cấp
        </p>

        {errorMessage ? (
          <Alert
            type="error"
            showIcon
            title={errorMessage}
            className="!mt-5 !rounded-[8px]"
          />
        ) : null}

        <Form<LoginFormValues>
          form={form}
          layout="vertical"
          requiredMark={false}
          initialValues={{ remember: true }}
          onFinish={handleSubmit}
          className="!mt-7"
        >
          <Form.Item
            name="identifier"
            label={
              <span className="text-[13px] font-medium text-gray-700">
                Email hoặc số điện thoại
              </span>
            }
            rules={[
              {
                required: true,
                message: "Vui lòng nhập email hoặc số điện thoại",
              },
            ]}
            className="!mb-4"
          >
            <Input
              prefix={<Mail className="mr-1.5 h-4 w-4 text-gray-400" />}
              placeholder="ten@xuong.vn"
              autoComplete="username"
              disabled={submitting}
              className="!h-11 !rounded-[8px]"
            />
          </Form.Item>

          <Form.Item
            name="password"
            label={
              <span className="text-[13px] font-medium text-gray-700">
                Mật khẩu
              </span>
            }
            rules={[
              {
                required: true,
                message: "Vui lòng nhập mật khẩu",
              },
            ]}
            className="!mb-3"
          >
            <Input.Password
              prefix={<Lock className="mr-1.5 h-4 w-4 text-gray-400" />}
              placeholder="••••••••"
              autoComplete="current-password"
              disabled={submitting}
              className="!h-11 !rounded-[8px]"
            />
          </Form.Item>

          <div className="mb-6 flex items-center justify-between gap-2">
            <Form.Item name="remember" valuePropName="checked" noStyle>
              <Checkbox disabled={submitting} className="text-sm text-gray-700">
                Ghi nhớ đăng nhập
              </Checkbox>
            </Form.Item>

            <button
              type="button"
              onClick={handleForgotPassword}
              disabled={submitting}
              className="text-sm font-medium text-[#F25C05] transition-colors hover:text-[#DC5203] hover:underline disabled:opacity-50"
            >
              Quên mật khẩu?
            </button>
          </div>

          <AppButton
            variant="primary"
            htmlType="submit"
            block
            loading={submitting}
            disabled={submitting}
            className="!h-11 !rounded-[8px] !text-[15px] !font-medium"
          >
            Đăng nhập
          </AppButton>
        </Form>

        <p className="mt-5 text-center text-xs text-gray-500">
          Chưa có tài khoản? Liên hệ quản trị viên để được tạo.
        </p>
      </div>
    </div>
  );
}
