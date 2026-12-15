import type { EmployeePosition } from "@/lib/employee-positions";

export interface EmployeeItem {
  id: string;
  name: string;
  phone: string;
  position: EmployeePosition;
  baseSalary: number;
  paidAmount?: number;
  advanceAmount?: number;
  remainingSalary?: number;
  address: string;
  avatar: string;
  username: string;
  permissions?: string[];
  isActive: boolean;
  dob?: Date;
  debtAmount?: number;
  leaveDates?: string[];
  monthPaid?: boolean;
}

export type SalaryTransactionType = "payment" | "advance";

export interface SalaryTransactionItem {
  id: string;
  employeeId: string;
  type: SalaryTransactionType;
  amount: number;
  month: string;
  transactionDate: string;
  settledAmount?: number;
  deductedAdvanceAmount?: number;
  note: string;
  createdAt: string;
}

export interface EmployeeStats {
  totalEmployees: number;
  activeCount: number;
  managerCount: number;
  totalBaseSalary: number;
  totalPaidAmount: number;
  totalAdvanceAmount: number;
  totalRemainingSalary: number;
}

export interface EmployeesListResponse {
  items: EmployeeItem[];
  total: number;
  page: number;
  pageSize: number;
  stats: EmployeeStats;
}
