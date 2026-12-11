import type { MaterialStatus } from "@/lib/material-status";

export type KhoTab = "all" | "in_stock" | "low_stock" | "out_of_stock";

export interface MaterialItem {
  id: string;
  code: string;
  name: string;
  unit: string;
  stock: number;
  importPrice: number;
  totalPurchased?: number;
  minStock: number;
  lastImportedAt: string;
  note: string;
  status: MaterialStatus;
}

export interface MaterialStats {
  totalMaterials: number;
  lowStockCount: number;
  outOfStockCount: number;
}

export interface MaterialsListResponse {
  items: MaterialItem[];
  total: number;
  page: number;
  pageSize: number;
  stats: MaterialStats;
}
