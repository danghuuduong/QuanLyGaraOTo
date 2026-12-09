export interface CustomerItem {
  id: string;
  name: string;
  plate: string;
  companyName: string;
  repairCount: number;
  totalRevenue: number;
  createdAt: string;
}

export interface CustomerStats {
  totalCustomers: number;
  withCompanyCount: number;
  individualCount: number;
}

export interface CustomersListResponse {
  items: CustomerItem[];
  total: number;
  page: number;
  pageSize: number;
  stats: CustomerStats;
  companies: string[];
}
