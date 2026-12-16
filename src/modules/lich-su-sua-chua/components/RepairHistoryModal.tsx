"use client";

import {
  App,
  AutoComplete,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Segmented,
  Select,
} from "antd";
import {
  PlusOutlined,
  SaveOutlined,
  DeleteOutlined,
} from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import { useEffect, useState } from "react";
import { AppButton } from "@/components/common/AppButton";
import { FormModal } from "@/components/common/FormModal";
import type { RepairStatus } from "@/models/RepairHistory";
import type { EmployeesListResponse } from "@/types/employee";
import type { MaterialsListResponse } from "@/types/material";
import type {
  RepairHistoryItem,
  RepairMaterialOption,
} from "@/types/repair-history";

interface RepairHistoryModalProps {
  open: boolean;
  editingItem?: RepairHistoryItem | null;
  companySuggestions: string[];
  staffSuggestions: string[];
  initialMaterials: RepairMaterialOption[];
  onClose: () => void;
  onSuccess: () => void;
}

interface RepairPartField {
  materialId?: string;
  qty?: number;
}

interface RepairHistoryFormValues {
  customerId?: string;
  customerName: string;
  companyName?: string;
  plate: string;
  staffNames: string[];
  parts: RepairPartField[];
  status: RepairStatus;
  repairedAt: Dayjs;
  paidAmount?: number;
  note?: string;
}

interface CustomerOption {
  id: string;
  name: string;
  plate: string;
  companyName: string;
}

type CustomerTab = "old" | "new";
type CompanyChoice = "existing" | "create";

export function RepairHistoryModal({
  open,
  editingItem = null,
  companySuggestions,
  staffSuggestions,
  initialMaterials,
  onClose,
  onSuccess,
}: RepairHistoryModalProps) {
  const { message } = App.useApp();
  const [form] = Form.useForm<RepairHistoryFormValues>();
  const [submitting, setSubmitting] = useState(false);
  const [materials, setMaterials] =
    useState<RepairMaterialOption[]>(initialMaterials);
  const [staffOptions, setStaffOptions] = useState<string[]>(staffSuggestions);
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [companyOptions, setCompanyOptions] =
    useState<string[]>(companySuggestions);
  const [customerTab, setCustomerTab] = useState<CustomerTab>("new");
  const [companyChoice, setCompanyChoice] = useState<CompanyChoice>("create");

  const isEdit = Boolean(editingItem);
  const isOld = !isEdit && customerTab === "old";
  const isNew = !isEdit && customerTab === "new";

  useEffect(() => {
    if (!open) return;

    let active = true;
    setStaffOptions(staffSuggestions);
    setCustomerTab("new");
    setCompanyChoice("create");

    void fetch("/api/customers", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((payload) => {
        if (!active) return;
        setCustomers(payload?.items ?? []);
        setCompanyOptions(
          Array.from(
            new Set([...(payload?.companies ?? []), ...companySuggestions])
          ).sort((a, b) => a.localeCompare(b, "vi"))
        );
      });

    void Promise.all([
      fetch("/api/materials?page=1&pageSize=100", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
      fetch("/api/employees?page=1&pageSize=100", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
    ]).then(([materialsPayload, employeesPayload]) => {
      if (!active) return;

      const matData = materialsPayload as MaterialsListResponse | null;
      if (matData?.items) {
        setMaterials(
          matData.items.map((item) => ({
            id: item.id,
            code: item.code,
            name: item.name,
            unit: item.unit === "—" ? "" : item.unit,
            stock: item.stock,
          }))
        );
      }

      const empData = employeesPayload as EmployeesListResponse | null;
      if (empData?.items) {
        const merged = Array.from(
          new Set([
            ...empData.items.map((emp) => emp.name.trim()).filter(Boolean),
            ...staffSuggestions,
          ])
        ).sort((a, b) => a.localeCompare(b, "vi"));
        setStaffOptions(merged);
      }
    });

    form.resetFields();

    if (editingItem) {
      form.setFieldsValue({
        customerName: editingItem.customerName,
        companyName: editingItem.companyName,
        plate: editingItem.plate,
        staffNames: editingItem.staffNames,
        parts: editingItem.parts.map((part) => ({
          materialId: part.materialId,
          qty: part.qty,
        })),
        status: editingItem.status,
        repairedAt: dayjs(editingItem.repairedAt),
        paidAmount: editingItem.paidAmount ?? 0,
        note: editingItem.note ?? "",
      });
    } else {
      form.setFieldsValue({
        staffNames: [],
        parts: [],
        status: "doing",
        repairedAt: dayjs(),
        paidAmount: 0,
      });
    }

    return () => {
      active = false;
    };
  }, [open, editingItem, staffSuggestions, companySuggestions, form]);

  const clearCustomerFields = () => {
    form.setFieldsValue({
      customerId: undefined,
      customerName: "",
      plate: "",
      companyName: undefined,
    });
  };

  const handleTabChange = (value: CustomerTab) => {
    setCustomerTab(value);
    setCompanyChoice("create");
    clearCustomerFields();
  };

  const handleCompanyChoiceChange = (value: CompanyChoice) => {
    setCompanyChoice(value);
    form.setFieldValue("companyName", undefined);
  };

  const handleCustomerChange = (id?: string) => {
    const c = customers.find((x) => x.id === id);
    if (!c) {
      clearCustomerFields();
      return;
    }
    form.setFieldsValue({
      customerId: c.id,
      customerName: c.name,
      plate: c.plate,
      companyName: c.companyName,
    });
  };

  const handleSubmit = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      if (isNew) {
        const res = await fetch("/api/customers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: values.customerName.trim(),
            plate: values.plate.trim(),
            companyName: values.companyName?.trim() ?? "",
          }),
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as {
            message?: string;
          };
          message.error(err.message || "Không thể lưu khách hàng mới.");
          return;
        }
      }

      const cleanedParts = (values.parts ?? [])
        .filter((p) => p?.materialId && Number(p.qty ?? 0) > 0)
        .map((p) => ({
          materialId: p.materialId!,
          qty: Number(p.qty),
        }));

      const endpoint = isEdit
        ? `/api/repair-history/${editingItem!.id}`
        : "/api/repair-history";
      const method = isEdit ? "PUT" : "POST";

      const response = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: values.customerName.trim(),
          companyName: values.companyName?.trim() ?? "",
          plate: values.plate.trim(),
          staffNames: (values.staffNames ?? [])
            .map((s) => s.trim())
            .filter(Boolean),
          parts: cleanedParts,
          status: values.status,
          repairedAt: values.repairedAt.toISOString(),
          paidAmount: Number(values.paidAmount ?? 0),
          note: values.note?.trim() ?? "",
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        message?: string;
      };

      if (!response.ok) {
        message.error(
          payload.message ||
          (isEdit
            ? "Không thể cập nhật lần sửa chữa."
            : "Không thể thêm lần sửa chữa.")
        );
        return;
      }

      message.success(
        payload.message ||
        (isEdit
          ? "Cập nhật lần sửa chữa thành công"
          : "Thêm lần sửa chữa thành công")
      );
      onClose();
      onSuccess();
    } catch (error) {
      if (error && typeof error === "object" && "errorFields" in error) {
        return;
      }
      message.error("Đã xảy ra lỗi khi lưu thông tin sửa chữa.");
    } finally {
      setSubmitting(false);
    }
  };

  const materialSelectOptions = materials.map((mat) => ({
    value: mat.id,
    label: `${mat.name} (${mat.code}) — Tồn: ${mat.stock}${mat.unit ? ` ${mat.unit}` : ""
      }`,
  }));

  const customerSelectOptions = customers.map((c) => ({
    value: c.id,
    label: `${c.name} · ${c.plate}${c.companyName ? ` · ${c.companyName}` : ""}`,
  }));

  const customerLabel = (
    <div className="flex w-full items-center justify-between gap-2">
      <span className="text-[13px] font-medium text-gray-800">Tên Khách hàng</span>
      {isOld && (
        <span className="rounded bg-[#f25c05] px-1.5 py-0.5 text-[10px] font-semibold text-white">
          Khách cũ
        </span>
      )}
      {isNew && (
        <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
          New
        </span>
      )}
    </div>
  );

  const companyLabel = (
    <div className="flex w-full items-center justify-between gap-2">
      <span className="text-[13px] font-medium text-gray-800">Công ty</span>
      {isNew && (
        <Segmented
          size="small"
          value={companyChoice}
          onChange={(val) => handleCompanyChoiceChange(val as CompanyChoice)}
          options={[
            { label: "Mới", value: "create" },
            { label: "Đã có", value: "existing" },
          ]}
        />
      )}
    </div>
  );

  return (
    <FormModal
      open={open}
      title={isEdit ? "Chi tiết & chỉnh sửa lần sửa" : "Tạo sửa xe"}
      subtitle={
        isEdit
          ? "Xem và cập nhật thông tin sửa chữa, nhân viên và đồ đã thay"
          : "Ghi nhận lượt sửa chữa mới cho xe khách hàng"
      }
      submitLabel={isEdit ? "Lưu thay đổi" : "Tạo Ngay"}
      submitIcon={
        isEdit ? <SaveOutlined className="h-4 w-4" /> : <PlusOutlined className="h-4 w-4" />
      }
      loading={submitting}
      width={660}
      onSubmit={handleSubmit}
      onCancel={onClose}
    >
      <Form<RepairHistoryFormValues>
        form={form}
        layout="vertical"
        requiredMark={false}
        disabled={submitting}
        autoComplete="off"
      >
        {!isEdit && (
          <div className="mb-4">
            <Segmented
              block
              value={customerTab}
              onChange={(val) => handleTabChange(val as CustomerTab)}
              options={[
                { label: "Khách hàng mới", value: "new" },
                { label: "Khách cũ", value: "old" },
              ]}
            />
          </div>
        )}

        {isOld && (
          <Form.Item name="customerName" hidden>
            <Input />
          </Form.Item>
        )}

        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          {isOld ? (
            <Form.Item
              name="customerId"
              label={customerLabel}
              rules={[{ required: true, message: "Vui lòng chọn khách hàng" }]}
              className="!mb-4"
            >
              <Select
                showSearch
                allowClear
                placeholder="Chọn khách hàng (gõ tên hoặc biển số)"
                optionFilterProp="label"
                options={customerSelectOptions}
                onChange={(val) => handleCustomerChange(val)}
                notFoundContent="Chưa có khách nào, qua tab Khách hàng mới"
              />
            </Form.Item>
          ) : (
            <Form.Item
              name="customerName"
              label={customerLabel}
              rules={[
                { required: true, message: "Vui lòng nhập tên khách hàng" },
                { whitespace: true, message: "Tên khách hàng không hợp lệ" },
              ]}
              className="!mb-4"
            >
              <Input
                placeholder="VD: Nguyễn Văn Phương"
                disabled={isEdit}
              />
            </Form.Item>
          )}

          <Form.Item
            name="plate"
            label={
              <span className="text-[13px] font-medium text-gray-800">
                Biển số xe
              </span>
            }
            rules={[
              { required: true, message: "Vui lòng nhập biển số xe" },
              { whitespace: true, message: "Biển số không hợp lệ" },
            ]}
            className="!mb-4"
          >
            <Input
              placeholder="VD: 43A-12345"
              disabled={isOld || isEdit}
            />
          </Form.Item>
        </div>

        <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
          <Form.Item name="companyName" label={companyLabel} className="!mb-4">
            {isEdit ? (
              <Input disabled placeholder="Công ty" />
            ) : isOld ? (
              <Input placeholder="Tự điền theo khách" disabled />
            ) : isNew && companyChoice === "existing" ? (
              <Select
                allowClear
                showSearch
                placeholder="Chọn công ty (không bắt buộc)"
                options={companyOptions.map((c) => ({ value: c, label: c }))}
              />
            ) : isNew ? (
              <Input
                placeholder="Nhập tên công ty mới"
                maxLength={120}
                autoComplete="off"
              />
            ) : (
              <AutoComplete
                allowClear
                placeholder="VD: Công ty A (không bắt buộc)"
                options={companyOptions.map((c) => ({ value: c }))}
                filterOption={(input, option) =>
                  String(option?.value ?? "")
                    .toLowerCase()
                    .includes(input.toLowerCase())
                }
              />
            )}
          </Form.Item>

          <Form.Item
            name="repairedAt"
            label={
              <span className="text-[13px] font-medium text-gray-800">
                Ngày sửa
              </span>
            }
            rules={[{ required: true, message: "Vui lòng chọn ngày sửa" }]}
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
            name="staffNames"
            label={
              <span className="text-[13px] font-medium text-gray-800">
                Thợ sửa xe này
              </span>
            }
            className="!mb-4"
          >
            <Select
              mode="multiple"
              placeholder="Chọn hoặc nhập tên nhân viên"
              tokenSeparators={[","]}
              options={staffOptions.map((staff) => ({
                label: staff,
                value: staff,
              }))}
            />
          </Form.Item>

          <Form.Item
            name="status"
            label={
              <span className="text-[13px] font-medium text-gray-800">
                Trạng thái
              </span>
            }
            rules={[{ required: true, message: "Vui lòng chọn trạng thái" }]}
            className="!mb-4"
          >
            <Select
              options={[
                { label: "Đang sửa", value: "doing" },
                { label: "Hoàn tất", value: "done" },
              ]}
            />
          </Form.Item>
        </div>

        <div className="mb-4 rounded-[8px] border border-[#E5E7EB] bg-[#F9FAFB] p-3">
          <Form.List name="parts">
            {(fields, { add, remove }) => (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[13px] font-medium text-gray-800">
                    Linh kiện thay (Lấy từ kho)
                  </span>

                  <AppButton
                    variant="secondary"
                    icon={<PlusOutlined className="h-3.5 w-3.5" />}
                    onClick={() => add({ qty: 1 })}
                    disabled={submitting}
                    className="!h-8 !px-3 !text-xs"
                  >
                    Thêm vật tư
                  </AppButton>
                </div>

                <div className="space-y-2">
                  {fields.map(({ key, name, ...restField }) => (
                    <div
                      key={key}
                      className="flex flex-col gap-2 sm:flex-row sm:items-start"
                    >
                      <Form.Item
                        {...restField}
                        name={[name, "materialId"]}
                        rules={[
                          { required: true, message: "Chọn vật tư trong kho" },
                        ]}
                        className="!mb-0 flex-1"
                      >
                        <Select
                          showSearch
                          placeholder="Chọn vật tư từ kho..."
                          optionFilterProp="label"
                          options={materialSelectOptions}
                        />
                      </Form.Item>

                      <div className="flex items-start gap-2">
                        <Form.Item
                          {...restField}
                          name={[name, "qty"]}
                          rules={[
                            { required: true, message: "Nhập SL" },
                            {
                              type: "number",
                              min: 1,
                              message: "Tối thiểu 1",
                            },
                          ]}
                          className="!mb-0 w-24"
                        >
                          <InputNumber
                            min={1}
                            precision={0}
                            placeholder="SL"
                            className="!w-full"
                          />
                        </Form.Item>

                        <button
                          type="button"
                          aria-label="Xóa vật tư"
                          onClick={() => remove(name)}
                          disabled={submitting}
                          className="mt-1 inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[6px] text-gray-400 transition-colors hover:bg-[#FEE2E2] hover:text-[#B91C1C]"
                        >
                          <DeleteOutlined className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </Form.List>
        </div>


        <Form.Item
          name="paidAmount"
          label={
            <span className="text-[13px] font-medium text-gray-800">
              Doanh Thu
            </span>
          }
          className="!mb-4"
        >
          <InputNumber
            min={0}
            className="!w-full"
            placeholder="0"
            formatter={(value) =>
              `${value ?? 0}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
            }
            parser={(value) => Number((value ?? "0").replace(/,/g, "")) as 0}
            addonAfter="đ"
          />
        </Form.Item>

        <Form.Item
          name="note"
          label={
            <span className="text-[13px] font-medium text-gray-800">
              Ghi chú
            </span>
          }
          className="!mb-1"
        >
          <Input.TextArea
            rows={2}
            placeholder="Ghi chú thêm (không bắt buộc)"
            maxLength={500}
          />
        </Form.Item>
      </Form>
    </FormModal>
  );
}