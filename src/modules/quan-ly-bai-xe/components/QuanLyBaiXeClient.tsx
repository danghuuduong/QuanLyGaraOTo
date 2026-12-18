"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  App,
  Button,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Segmented,
  Space,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  CheckCircleOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  PlusOutlined,
  SaveOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import { AppButton } from "@/components/common/AppButton";
import { DataTable } from "@/components/common/DataTable";
import {
  ExportPreviewModal,
  type ExportColumn,
} from "@/components/common/ExportPreviewModal";
import { FormModal } from "@/components/common/FormModal";
import type { ParkingStatus } from "@/models/ParkingRecord";
import type {
  ParkingListResponse,
  ParkingRecordItem,
} from "../services/parking.service";
import { ParkingStatsCards } from "./ParkingStatsCards";

const { Text } = Typography;

type StatusFilter = "all" | ParkingStatus;

interface AddVehicleFormValues {
  senderName: string;
  licensePlate: string;
  dailyPrice: number;
  checkInAt: Dayjs;
  note?: string;
}

interface QuanLyBaiXeClientProps {
  initialData: ParkingListResponse;
}

function calcDays(startIso: string, endIso: string): number {
  const startMs = new Date(startIso).getTime();
  const endMs = new Date(endIso).getTime();
  const hours = Math.max(0, (endMs - startMs) / (1000 * 60 * 60));
  return Math.max(1, Math.floor(hours / 24));
}

function formatCurrency(amount: number): string {
  return `${Math.round(amount).toLocaleString("vi-VN")} đ`;
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function QuanLyBaiXeClient({ initialData }: QuanLyBaiXeClientProps) {
  const { message } = App.useApp();
  const [form] = Form.useForm<AddVehicleFormValues>();

  const [data, setData] = useState<ParkingListResponse>(initialData);
  const [nowIso, setNowIso] = useState<string>(() => new Date().toISOString());
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchText, setSearchText] = useState("");
  const [page, setPage] = useState(initialData.page);
  const [pageSize, setPageSize] = useState(initialData.pageSize);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ParkingRecordItem | null>(null);
  const [checkoutTarget, setCheckoutTarget] = useState<ParkingRecordItem | null>(null);
  const [checkoutAmount, setCheckoutAmount] = useState<number>(0);
  const [exportOpen, setExportOpen] = useState(false);
  const [selectedRowKeys, setSelectedRowKeys] = useState<React.Key[]>([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const prevQueryRef = useRef({
    page: initialData.page,
    pageSize: initialData.pageSize,
    statusFilter: "all" as StatusFilter,
    searchText: "",
  });

  const fetchRecords = useCallback(
    async (params: {
      nextPage: number;
      nextPageSize: number;
      nextStatus: StatusFilter;
      nextSearch: string;
    }) => {
      try {
        setLoading(true);
        const query = new URLSearchParams({
          page: String(params.nextPage),
          pageSize: String(params.nextPageSize),
          status: params.nextStatus,
          search: params.nextSearch,
        });
        const res = await fetch(`/api/parking?${query.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          throw new Error("Không thể tải danh sách bãi xe.");
        }
        const payload = (await res.json()) as ParkingListResponse;
        setData(payload);
      } catch (err) {
        message.error(
          err instanceof Error ? err.message : "Không thể tải danh sách bãi xe."
        );
      } finally {
        setLoading(false);
      }
    },
    [message]
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setNowIso(new Date().toISOString());
    }, 60_000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const prev = prevQueryRef.current;
    if (
      prev.page === page &&
      prev.pageSize === pageSize &&
      prev.statusFilter === statusFilter &&
      prev.searchText === searchText
    ) {
      return;
    }
    prevQueryRef.current = { page, pageSize, statusFilter, searchText };

    const timer = setTimeout(() => {
      void fetchRecords({
        nextPage: page,
        nextPageSize: pageSize,
        nextStatus: statusFilter,
        nextSearch: searchText,
      });
    }, 250);
    return () => clearTimeout(timer);
  }, [page, pageSize, statusFilter, searchText, fetchRecords]);

  useEffect(() => {
    if (!modalOpen) return;
    form.resetFields();
    if (editingItem) {
      form.setFieldsValue({
        senderName: editingItem.senderName,
        licensePlate: editingItem.licensePlate,
        dailyPrice: editingItem.dailyPrice,
        checkInAt: dayjs(editingItem.checkInAt),
        note: editingItem.note,
      });
    } else {
      form.setFieldsValue({
        checkInAt: dayjs(),
      });
    }
  }, [modalOpen, editingItem, form]);

  const reloadCurrent = () =>
    fetchRecords({
      nextPage: page,
      nextPageSize: pageSize,
      nextStatus: statusFilter,
      nextSearch: searchText,
    });

  const handleSaveVehicle = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);

      const checkInIso = values.checkInAt
        ? values.checkInAt.toISOString()
        : new Date().toISOString();

      const endpoint = editingItem
        ? `/api/parking/${editingItem.id}`
        : "/api/parking";

      const res = await fetch(endpoint, {
        method: editingItem ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: editingItem ? "update" : undefined,
          senderName: values.senderName.trim(),
          licensePlate: values.licensePlate.trim().toUpperCase(),
          dailyPrice: values.dailyPrice,
          checkInAt: checkInIso,
          note: values.note?.trim() ?? "",
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        message?: string;
      };
      if (!res.ok) {
        throw new Error(payload.message ?? "Không thể lưu thông tin xe.");
      }

      message.success(
        editingItem
          ? "Đã cập nhật thông tin xe."
          : `Đã thêm xe ${values.licensePlate.trim().toUpperCase()} vào bãi.`
      );
      setModalOpen(false);
      setEditingItem(null);
      await reloadCurrent();
    } catch (err) {
      if (err instanceof Error && err.message) {
        message.error(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const openCheckoutModal = (record: ParkingRecordItem) => {
    const days = calcDays(record.checkInAt, new Date().toISOString());
    const estimated = Math.round(days * record.dailyPrice);
    setCheckoutTarget(record);
    setCheckoutAmount(estimated);
  };

  const handleConfirmCheckout = async () => {
    if (!checkoutTarget) return;
    try {
      setSubmitting(true);
      const res = await fetch(`/api/parking/${checkoutTarget.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "checkout",
          finalAmount: checkoutAmount,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as ParkingRecordItem & {
        message?: string;
      };
      if (!res.ok) {
        throw new Error(payload.message ?? "Không thể thanh toán lấy xe.");
      }

      message.success(
        `Đã thanh toán xe ${payload.licensePlate} (${formatCurrency(payload.finalAmount ?? checkoutAmount)}).`
      );
      setCheckoutTarget(null);
      await reloadCurrent();
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Không thể thanh toán lấy xe."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkDelete = async (ids: string[]) => {
    try {
      setBulkDeleting(true);
      const res = await fetch("/api/parking", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        message?: string;
      };
      if (!res.ok) {
        throw new Error(payload.message ?? "Không thể xoá danh sách xe.");
      }
      message.success(payload.message ?? `Đã xoá ${ids.length} xe.`);
      setSelectedRowKeys([]);
      await reloadCurrent();
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Không thể xoá danh sách xe."
      );
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      setLoading(true);
      const res = await fetch(`/api/parking/${id}`, {
        method: "DELETE",
      });
      const payload = (await res.json().catch(() => ({}))) as {
        message?: string;
      };
      if (!res.ok) {
        throw new Error(payload.message ?? "Không thể xoá thông tin xe.");
      }
      message.success("Đã xoá thông tin xe.");
      await reloadCurrent();
    } catch (err) {
      message.error(
        err instanceof Error ? err.message : "Không thể xoá thông tin xe."
      );
    } finally {
      setLoading(false);
    }
  };

  const columns: ColumnsType<ParkingRecordItem> = [
    {
      title: "Tên người gửi",
      dataIndex: "senderName",
      key: "senderName",
      render: (value: string) => <Text strong>{value}</Text>,
    },
    {
      title: "Biển số",
      dataIndex: "licensePlate",
      key: "licensePlate",
      render: (value: string) => <Tag color="geekblue">{value}</Tag>,
    },
    {
      title: "Giờ gửi",
      dataIndex: "checkInAt",
      key: "checkInAt",
      render: (value: string) => formatDateTime(value),
    },
    {
      title: "Giá/Ngày",
      dataIndex: "dailyPrice",
      key: "dailyPrice",
      align: "right",
      render: (value: number) => formatCurrency(value),
    },
    {
      title: "Số ngày",
      key: "days",
      align: "right",
      render: (_, record) => {
        const endIso =
          record.status === "đã lấy" && record.checkOutAt
            ? record.checkOutAt
            : nowIso;
        const totalHours = Math.floor(
          Math.max(
            0,
            (new Date(endIso).getTime() - new Date(record.checkInAt).getTime()) /
            (1000 * 60 * 60)
          )
        );
        const days = Math.floor(totalHours / 24);
        const hours = totalHours % 24;
        return `${days} Ngày, ${hours} Tiếng`;
      },
    },
    {
      title: "Tiếng",
      key: "hours",
      align: "right",
      render: (_, record) => {
        const endIso =
          record.status === "đã lấy" && record.checkOutAt
            ? record.checkOutAt
            : nowIso;
        const hours = Math.round(
          Math.max(
            0,
            (new Date(endIso).getTime() - new Date(record.checkInAt).getTime()) /
            (1000 * 60 * 60)
          )
        );
        return `${hours}H`;
      },
    },
    {
      title: "Ước tính",
      key: "estimated",
      align: "right",
      render: (_, record) => {
        const amount =
          record.status === "đã lấy" && record.finalAmount !== undefined
            ? record.finalAmount
            : Math.round(calcDays(record.checkInAt, nowIso) * record.dailyPrice);
        return (
          <Text strong type={record.status === "đã lấy" ? "success" : undefined}>
            {formatCurrency(amount)}
          </Text>
        );
      },
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      key: "status",
      align: "center",
      render: (status: ParkingStatus) => (
        <Tag color={status === "đã lấy" ? "green" : "orange"}>
          {status === "đã lấy" ? "Đã lấy" : "Đang gửi"}
        </Tag>
      ),
    },
    {
      title: "Ghi chú",
      dataIndex: "note",
      key: "note",
      width: 240,
      render: (value: string) =>
        value ? (
          <div className="max-w-[240px] whitespace-normal break-words text-gray-500">
            {value}
          </div>
        ) : (
          <Text type="secondary">-</Text>
        ),
    },
    {
      title: "Thao tác",
      key: "actions",
      align: "center",
      render: (_, record) => (
        <Space size="small">
          <Button
            size="small"
            icon={<CheckCircleOutlined />}
            onClick={() => openCheckoutModal(record)}
            className={`!bg-green-500 !text-white !border-none ${record.status !== "đang gửi" ? "invisible" : ""
              }`}
          >
            Thanh toán
          </Button>
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => {
              setEditingItem(record);
              setModalOpen(true);
            }}
          >
            Sửa
          </Button>
          <Popconfirm
            title="Xoá xe khỏi danh sách?"
            description="Hành động này không thể hoàn tác."
            onConfirm={() => void handleDelete(record.id)}
            okText="Xoá"
            cancelText="Huỷ"
            okButtonProps={{ danger: true }}
          >
            <Button danger size="small" icon={<DeleteOutlined />}>
              Xoá
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const exportColumns: ExportColumn<ParkingRecordItem>[] = [
    { title: "Tên người gửi", key: "senderName" },
    { title: "Biển số", key: "licensePlate" },
    {
      title: "Giờ gửi",
      key: "checkInAt",
      render: (r) => formatDateTime(r.checkInAt),
    },
    {
      title: "Giá/Ngày",
      key: "dailyPrice",
      render: (r) => formatCurrency(r.dailyPrice),
    },
    {
      title: "Số ngày",
      key: "days",
      render: (r) => {
        const days =
          r.status === "đã lấy" && r.finalDays !== undefined
            ? r.finalDays
            : calcDays(r.checkInAt, nowIso);
        return `${days} ngày`;
      },
    },
    {
      title: "Ước tính / Thành tiền",
      key: "estimated",
      render: (r) => {
        const amount =
          r.status === "đã lấy" && r.finalAmount !== undefined
            ? r.finalAmount
            : Math.round(calcDays(r.checkInAt, nowIso) * r.dailyPrice);
        return formatCurrency(amount);
      },
    },
    { title: "Trạng thái", key: "status" },
    { title: "Ghi chú", key: "note" },
  ];

  return (
    <div className="space-y-4">
      <ParkingStatsCards
        parkingCount={data.stats.parkingCount}
        pickedUpCount={data.stats.pickedUpCount}
        totalRevenue={data.stats.totalRevenue}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="overflow-x-auto">
          <Segmented
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val as StatusFilter);
              setPage(1);
            }}
            options={[
              { label: "Tất cả", value: "all" },
              { label: "Đang gửi", value: "đang gửi" },
              { label: "Đã lấy", value: "đã lấy" },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedRowKeys.length > 0 && (
            <Popconfirm
              title={`Xoá ${selectedRowKeys.length} xe đã chọn?`}
              description="Hành động này không thể hoàn tác."
              okText="Xoá"
              okType="danger"
              cancelText="Huỷ"
              onConfirm={() => void handleBulkDelete(selectedRowKeys.map(String))}
            >
              <AppButton
                variant="danger"
                icon={<DeleteOutlined />}
                loading={bulkDeleting}
              >
                Xoá đã chọn ({selectedRowKeys.length})
              </AppButton>
            </Popconfirm>
          )}

          <AppButton
            icon={<DownloadOutlined />}
            className="!bg-green-500 !text-white"
            onClick={() => setExportOpen(true)}
          >
            Xuất file
          </AppButton>

          <AppButton
            variant="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              setEditingItem(null);
              setModalOpen(true);
            }}
          >
            Thêm xe
          </AppButton>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:flex lg:items-center">
        <div className="sm:col-span-2 lg:flex-1">
          <Input
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value);
              setPage(1);
            }}
            placeholder="Tìm tên người gửi, biển số..."
            allowClear
            prefix={<SearchOutlined className="mr-1 text-gray-400" />}
            className="!h-[38px] !rounded-[8px] !border-[#E5E7EB] !bg-white"
          />
        </div>
      </div>

      <DataTable<ParkingRecordItem>
        rowKey="id"
        columns={columns}
        dataSource={data.items}
        loading={loading}
        page={data.page}
        pageSize={data.pageSize}
        total={data.total}
        onPageChange={(nextPage, nextPageSize) => {
          setPage(nextPage);
          setPageSize(nextPageSize);
        }}
        rowSelection={{
          selectedRowKeys,
          onChange: (keys) => setSelectedRowKeys(keys),
        }}
      />

      <FormModal
        open={modalOpen}
        title={editingItem ? "Chỉnh sửa thông tin xe" : "Thêm xe vào bãi"}
        subtitle={
          editingItem
            ? "Cập nhật thông tin xe gửi bãi"
            : "Nhập thông tin xe gửi bãi mới"
        }
        submitLabel={editingItem ? "Lưu thay đổi" : "Thêm Mới"}
        submitIcon={editingItem ? <SaveOutlined /> : <PlusOutlined />}
        loading={submitting}
        width={480}
        onSubmit={handleSaveVehicle}
        onCancel={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
      >
        <Form<AddVehicleFormValues>
          form={form}
          layout="vertical"
          requiredMark={false}
          disabled={submitting}
        >
          <Form.Item
            name="senderName"
            label="Tên người gửi"
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Vui lòng nhập tên người gửi",
              },
            ]}
          >
            <Input placeholder="Nguyễn Văn A" />
          </Form.Item>

          <Form.Item
            name="licensePlate"
            label="Biển số"
            rules={[
              {
                required: true,
                whitespace: true,
                message: "Vui lòng nhập biển số",
              },
            ]}
          >
            <Input placeholder="30A-123.45" />
          </Form.Item>

          <Form.Item
            name="dailyPrice"
            label="Giá/Ngày (VNĐ)"
            rules={[
              { required: true, message: "Vui lòng nhập giá/ngày" },
              { type: "number", min: 1, message: "Giá/ngày phải lớn hơn 0" },
            ]}
          >
            <InputNumber<number>
              min={1}
              step={10000}
              placeholder="50000"
              className="!w-full"
              formatter={(value) =>
                `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
              }
              parser={(value) => Number((value || "").replace(/,/g, ""))}
            />
          </Form.Item>

          <Form.Item
            name="checkInAt"
            label="Ngày giờ gửi"
            rules={[{ required: true, message: "Vui lòng chọn ngày giờ gửi" }]}
          >
            <DatePicker
              showTime={{ format: "HH:mm" }}
              format="DD/MM/YYYY HH:mm"
              className="!w-full"
              placeholder="Chọn ngày giờ gửi"
            />
          </Form.Item>

          <Form.Item name="note" label="Ghi chú">
            <Input.TextArea
              rows={3}
              placeholder="Nhập ghi chú (nếu có)..."
              maxLength={500}
            />
          </Form.Item>
        </Form>
      </FormModal>

      <Modal
        open={Boolean(checkoutTarget)}
        title="Xác nhận thanh toán lấy xe"
        okText="Xác nhận thanh toán"
        cancelText="Huỷ"
        confirmLoading={submitting}
        onOk={() => void handleConfirmCheckout()}
        onCancel={() => setCheckoutTarget(null)}
      >
        {checkoutTarget && (
              <div className="space-y-4 pt-4">
                <div className="space-y-2.5 text-sm">
                  <div>
                    <Text strong>Người gửi:</Text> {checkoutTarget.senderName}
                  </div>
                  <div>
                    <Text strong>Biển số:</Text> {checkoutTarget.licensePlate}
                  </div>
                  <div>
                    <Text strong>Giờ gửi:</Text>{" "}
                    {formatDateTime(checkoutTarget.checkInAt)}
                  </div>
                  <div>
                    <Text strong>Giá/Ngày:</Text>{" "}
                    {formatCurrency(checkoutTarget.dailyPrice)}
                  </div>
                  <div>
                    <Text strong>Số ngày tính tiền:</Text>{" "}
                    {calcDays(checkoutTarget.checkInAt, new Date().toISOString())}{" "}
                    ngày
                  </div>
                </div>

                <div>
                  <Text strong className="mb-1 block">
                    Tổng tiền thanh toán (VNĐ)
                  </Text>
                  <InputNumber<number>
                    min={0}
                    step={10000}
                    value={checkoutAmount}
                    onChange={(val) => setCheckoutAmount(Number(val ?? 0))}
                    className="!w-full"
                    formatter={(value) =>
                      `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, ",")
                    }
                    parser={(value) => Number((value || "").replace(/,/g, ""))}
                  />
                </div>
              </div>
        )}
            </Modal>

            <ExportPreviewModal<ParkingRecordItem>
              open={exportOpen}
              title="Xuất danh sách bãi xe"
              fileName="quan-ly-bai-xe"
              columns={exportColumns}
              dataSource={data.items}
              onClose={() => setExportOpen(false)}
            />
          </div>
        );
}
