
"use client";

import { App, Card, Checkbox, Spin } from "antd";
import {
  SaveOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import { useEffect, useState } from "react";
import { AppButton } from "@/components/common/AppButton";
import { PERMISSION_MODULES, type PermissionAction } from "@/lib/permissions";

type EditableRole = "moderator" | "staff";

export function SettingPageClient() {
  const { message } = App.useApp();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rolePermissions, setRolePermissions] = useState<
    Record<EditableRole, string[]>
  >({
    moderator: [],
    staff: [],
  });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/settings", { cache: "no-store" });
        const payload = (await res.json().catch(() => ({}))) as {
          moderator?: string[];
          staff?: string[];
          message?: string;
        };
        if (!res.ok) {
          if (active) message.error(payload.message || "Không thể tải cài đặt.");
          return;
        }
        if (active) {
          setRolePermissions({
            moderator: payload.moderator ?? [],
            staff: payload.staff ?? [],
          });
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [message]);

  const togglePermission = (
    role: EditableRole,
    modKey: string,
    actions: PermissionAction[],
    action: PermissionAction,
    checked: boolean
  ) => {
    const key = `${modKey}:${action}`;
    setRolePermissions((prev) => {
      const next = new Set(prev[role]);
      if (checked) {
        next.add(key);
        if (action !== "view") {
          next.add(`${modKey}:view`);
        }
      } else {
        next.delete(key);
        if (action === "view") {
          for (const act of actions) {
            next.delete(`${modKey}:${act}`);
          }
        }
      }
      return { ...prev, [role]: Array.from(next) };
    });
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const [modRes, staffRes] = await Promise.all([
        fetch("/api/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            role: "moderator",
            permissions: rolePermissions.moderator,
          }),
        }),
        fetch("/api/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            role: "staff",
            permissions: rolePermissions.staff,
          }),
        }),
      ]);

      if (!modRes.ok || !staffRes.ok) {
        message.error("Không thể lưu cài đặt phân quyền.");
        return;
      }
      message.success("Đã lưu cài đặt phân quyền.");
    } finally {
      setSaving(false);
    }
  };

  const renderRoleTable = (role: EditableRole, title: string) => (
    <div className="rounded-lg border border-gray-200 bg-white p-4">
      <h3 className="mb-3 text-sm font-semibold text-gray-800">{title}</h3>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-xs text-gray-500">
              <th className="py-2 pr-4 font-medium">Chức năng</th>
              <th className="px-3 py-2 text-center font-medium">Xem</th>
              <th className="px-3 py-2 text-center font-medium">Tạo</th>
              <th className="px-3 py-2 text-center font-medium">Sửa</th>
              <th className="px-3 py-2 text-center font-medium">Xoá</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200/70">
            {PERMISSION_MODULES.map((mod) => (
              <tr key={`${role}-${mod.key}`}>
                <td className="py-2.5 pr-4 font-medium text-gray-800">
                  {mod.label}
                </td>
                {(["view", "create", "edit", "delete"] as PermissionAction[]).map(
                  (act) => (
                    <td key={act} className="px-3 py-2.5 text-center">
                      {mod.actions.includes(act) ? (
                        <Checkbox
                          checked={rolePermissions[role].includes(
                            `${mod.key}:${act}`
                          )}
                          onChange={(e) =>
                            togglePermission(
                              role,
                              mod.key,
                              mod.actions,
                              act,
                              e.target.checked
                            )
                          }
                        />
                      ) : (
                        <span className="text-gray-300">—</span>
                      )}
                    </td>
                  )
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <Card className="shadow-lg">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-orange-50 text-[#F25C05]">
              <SafetyCertificateOutlined className="text-xl" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-gray-900">
                Cài đặt phân quyền
              </h2>
              <p className="text-xs text-gray-500">
                Cấp 1 (Chủ): Toàn quyền · Tuỳ chỉnh quyền cho Cấp 2 (Quản lý) và
                Cấp 3 (Nhân viên) bên dưới
              </p>
            </div>
          </div>

          <AppButton
            variant="primary"
            icon={<SaveOutlined />}
            loading={saving}
            onClick={handleSave}
          >
            Lưu phân quyền
          </AppButton>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Spin />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {renderRoleTable("moderator", "Cấp 2 — Quản lý")}
            {renderRoleTable("staff", "Cấp 3 — Nhân viên")}
          </div>
        )}
      </div>
    </Card>
  );
}
