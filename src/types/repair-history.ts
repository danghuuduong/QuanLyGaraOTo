import type { RepairStatus } from "@/models/RepairHistory";

export type RepairTab = "all" | RepairStatus;

export interface RepairPartItem {
  materialId: string;
  code: string;
  name: string;
  unit: string;
  qty: number;
}

export interface RepairHistoryItem {
  id: string;
  customerName: string;
  companyName: string;
  plate: string;
  staffNames: string[];
  parts: RepairPartItem[];
  status: RepairStatus;
  repairedAt: string;
  paidAmount: number;
  note: string;
}

export interface RepairHistoryStats {
  totalCount: number;
  doingCount: number;
  totalPartsUsed: number;
  totalRevenue?: number;
}

export interface RepairFilterOptions {
  companies: string[];
  staffs: string[];
}

export interface RepairMaterialOption {
  id: string;
  code: string;
  name: string;
  unit: string;
  stock: number;
}

export interface RepairHistoryListResponse {
  items: RepairHistoryItem[];
  total: number;
  page: number;
  pageSize: number;
  stats: RepairHistoryStats;
  filterOptions: RepairFilterOptions;
}
