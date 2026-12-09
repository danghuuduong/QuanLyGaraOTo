"use client";

import { Modal } from "antd";
import type { ReactNode } from "react";
import { AppButton } from "./AppButton";

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = "Xác nhận",
  cancelLabel = "Hủy",
  danger = true,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  return (
    <Modal
      open={open}
      title={<span className="text-base font-semibold text-gray-900">{title}</span>}
      onCancel={loading ? undefined : onCancel}
      maskClosable={!loading}
      closable={!loading}
      footer={
        <div className="mt-4 flex justify-end gap-2">
          <AppButton variant="secondary" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </AppButton>
          <AppButton
            variant={danger ? "danger" : "primary"}
            onClick={onConfirm}
            loading={loading}
            disabled={loading}
          >
            {confirmLabel}
          </AppButton>
        </div>
      }
      centered
      width={440}
    >
      <div className="mt-2 text-sm text-gray-600">{description}</div>
    </Modal>
  );
}
