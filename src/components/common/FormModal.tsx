"use client";

import { Modal } from "antd";
import type { ReactNode, KeyboardEvent } from "react";
import { AppButton } from "./AppButton";

interface FormModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  submitLabel?: string;
  submitIcon?: ReactNode;
  cancelLabel?: string;
  loading?: boolean;
  width?: number;
  onSubmit: () => void | Promise<void>;
  onCancel: () => void;
  children: ReactNode;
}

export function FormModal({
  open,
  title,
  subtitle,
  submitLabel = "Lưu",
  submitIcon,
  cancelLabel = "Hủy",
  loading = false,
  width = 560,
  onSubmit,
  onCancel,
  children,
}: FormModalProps) {

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (
      e.key === "Enter" &&
      !e.shiftKey &&
      !loading &&
      !(e.target instanceof HTMLTextAreaElement)
    ) {
      e.preventDefault();
      onSubmit();
    }
  };

  return (
    <Modal
      open={open}
      onCancel={loading ? undefined : onCancel}
      mask={{ closable: !loading }}
      closable={!loading}
      width={width}
      centered
      destroyOnHidden
      title={
        <div className="pr-6">
          <h2 className="text-lg font-semibold leading-tight text-gray-900">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-1 text-sm font-normal text-gray-500">
              {subtitle}
            </p>
          ) : null}
        </div>
      }
      footer={
        <div className="mt-2 flex items-center justify-end gap-2.5 pt-2">
          <AppButton
            variant="secondary"
            onClick={onCancel}
            disabled={loading}
            className="!h-10 !px-4"
          >
            {cancelLabel}
          </AppButton>

          <AppButton
            variant="primary"
            icon={submitIcon}
            onClick={onSubmit}
            loading={loading}
            disabled={loading}
            className="!h-10 !px-5"
          >
            {submitLabel}
          </AppButton>
        </div>
      }
    >
      <div className="mt-4" onKeyDown={handleKeyDown}>
        {children}
      </div>
    </Modal>
  );
}