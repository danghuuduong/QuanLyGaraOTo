import type { EmployeePosition } from "@/lib/employee-positions";

export interface EmployeeItem {
  id: string;
  name: string;
  phone: string;
  position: EmployeePosition;
  joinedAt: string;
  baseSalary: number;
  address: string;
  avatar: string;
  username: string;
  isActive: boolean;
}

export interface EmployeeStats {
  totalEmployees: number;
  activeCount: number;
  managerCount: number;
}

export interface EmployeesListResponse {
  items: EmployeeItem[];
  total: number;
  page: number;
  pageSize: number;
  stats: EmployeeStats;
}
