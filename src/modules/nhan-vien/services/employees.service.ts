import { z } from "zod";
import { connectDB } from "@/lib/db";
import {
  EMPLOYEE_POSITIONS,
  type EmployeePosition,
} from "@/lib/employee-positions";
import { Employee } from "@/models/Employee";
import { EmployeeLeave } from "@/models/EmployeeLeave";
import { SalaryTransaction } from "@/models/SalaryTransaction";
import { User } from "@/models/User";
import type { EmployeeItem, EmployeesListResponse } from "@/types/employee";

const positionValues = EMPLOYEE_POSITIONS.map((p) => p.value) as [
  EmployeePosition,
  ...EmployeePosition[],
];

export const employeeBaseSchema = z.object({
  name: z
    .string({ required_error: "Vui lòng nhập tên nhân viên" })
    .trim()
    .min(1, "Vui lòng nhập tên nhân viên")
    .max(120, "Tên nhân viên tối đa 120 ký tự"),
  phone: z
    .string()
    .trim()
    .max(20, "Số điện thoại tối đa 20 ký tự")
    .optional(),
  position: z.enum(positionValues).optional(),
  joinedAt: z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), "Ngày vào làm không hợp lệ")
    .optional(),
  baseSalary: z.coerce
    .number()
    .finite("Lương cơ bản không hợp lệ")
    .optional(),
  address: z.string().trim().max(250, "Địa chỉ tối đa 250 ký tự").optional().default(""),
  avatar: z.string().trim().max(2_000_000, "Ảnh đại diện quá lớn").optional().default(""),
  username: z
    .string()
    .trim()
    .min(3, "Tài khoản đăng nhập tối thiểu 3 ký tự")
    .max(80, "Tài khoản đăng nhập tối đa 80 ký tự")
    .refine((val) => !/\s/.test(val), "Tài khoản đăng nhập không được chứa khoảng trắng")
    .optional(),
});

export const createEmployeeSchema = employeeBaseSchema.extend({
  password: z.string().optional(),
  dob: z.string().refine((val) => !Number.isNaN(Date.parse(val)), "Ngày sinh không hợp lệ").optional(),
});

export const updateEmployeeSchema = employeeBaseSchema.extend({
  password: z.string().optional().default(""),
  dob: z.string().refine((val) => !Number.isNaN(Date.parse(val)), "Ngày sinh không hợp lệ").optional(),
});

export interface EmployeesQueryInput {
  page?: number;
  pageSize?: number;
  position?: string;
  search?: string;
}

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function serializeEmployee(doc: {
  _id: { toString(): string };
  name: string;
  phone: string;
  position: EmployeePosition;
  baseSalary: number;
  address?: string;
  avatar?: string;
  username: string;
  isActive: boolean;
  dob?: Date;
}): EmployeeItem {
  return {
    id: doc._id.toString(),
    name: doc.name,
    phone: doc.phone,
    position: doc.position,
    baseSalary: doc.baseSalary ?? 0,
    address: doc.address ?? "",
    avatar: doc.avatar ?? "",
    username: doc.username,
    isActive: doc.isActive,
    dob: doc.dob,
  };
}

export async function findEmployeeConflict(params: {
  phone: string;
  username: string;
  excludeEmployeeId?: string;
  excludeUserId?: string;
}): Promise<{ message: string; field: "phone" | "username" } | null> {
  const usernameNormalized = params.username?.toLowerCase() || "";

  const employeeFilter: Record<string, unknown> = {
    $or: [{ phone: params.phone }, { usernameNormalized }],
  };
  if (params.excludeEmployeeId) {
    employeeFilter._id = { $ne: params.excludeEmployeeId };
  }

  const existingEmployee = await Employee.findOne(employeeFilter).lean();
  if (existingEmployee) {
    if (existingEmployee.phone === params.phone) {
      return {
        message: `Số điện thoại "${params.phone}" đã được sử dụng.`,
        field: "phone",
      };
    }
    return {
      message: `Tài khoản "${params.username}" đã tồn tại.`,
      field: "username",
    };
  }

  const userFilter: Record<string, unknown> = {
    $or: [{ phone: params.phone }, { email: usernameNormalized }],
  };
  if (params.excludeUserId) {
    userFilter._id = { $ne: params.excludeUserId };
  }

  const existingUser = await User.findOne(userFilter).lean();
  if (existingUser) {
    if (existingUser.phone === params.phone) {
      return {
        message: `Số điện thoại "${params.phone}" đã thuộc tài khoản khác.`,
        field: "phone",
      };
    }
    return {
      message: `Tài khoản "${params.username}" đã tồn tại trong hệ thống.`,
      field: "username",
    };
  }

  return null;
}

function getCurrentMonth(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export async function queryEmployees({
  page = 1,
  pageSize = 10,
  position = "all",
  search = "",
  month,
}: {
  page?: number;
  pageSize?: number;
  position?: string;
  search?: string;
  month?: string;
}): Promise<EmployeesListResponse> {
  await connectDB();

  const targetMonth =
    month && /^\d{4}-\d{2}$/.test(month) ? month : getCurrentMonth();

  const filter: Record<string, unknown> = {};

  if (position && position !== "all") {
    filter.position = position;
  }

  const trimmedSearch = search.trim();
  if (trimmedSearch) {
    const regex = new RegExp(escapeRegex(trimmedSearch), "i");
    filter.$or = [
      { name: regex },
      { phone: regex },
      { username: regex },
    ];
  }

  const skip = (page - 1) * pageSize;

  const [
    docs,
    total,
    totalEmployees,
    activeCount,
    managerCount,
    salaryAgg,
    allEmployeesSalary,
  ] = await Promise.all([
    Employee.find(filter)
      .sort({ joinedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(pageSize)
      .lean(),
    Employee.countDocuments(filter),
    Employee.countDocuments({}),
    Employee.countDocuments({ isActive: true }),
    Employee.countDocuments({ position: "quan_ly" }),
    SalaryTransaction.aggregate<{
      _id: { employeeId: unknown; type: "payment" | "advance" };
      total: number;
    }>([
      {
        $group: {
          _id: { employeeId: "$employeeId", type: "$type" },
          total: {
            $sum: {
              $cond: [
                { $eq: ["$type", "payment"] },
                {
                  $max: [
                    0,
                    {
                      $subtract: [
                        "$amount",
                        { $ifNull: ["$deductedAdvanceAmount", 0] },
                      ],
                    },
                  ],
                },
                "$amount",
              ],
            },
          },
        },
      },
    ]),
    Employee.find({}, { baseSalary: 1, totalAdvanceAmount: 1 }).lean(),
  ]);

  const paidMap = new Map<string, number>();
  const advanceMap = new Map<string, number>();

  for (const row of salaryAgg) {
    const empId = String(row._id.employeeId);
    if (row._id.type === "payment") {
      paidMap.set(empId, row.total);
    } else if (row._id.type === "advance") {
      advanceMap.set(empId, row.total);
    }
  }

  let totalBaseSalary = 0;
  let totalPaidAmount = 0;
  let totalAdvanceAmount = 0;
  let totalRemainingSalary = 0;

  for (const emp of allEmployeesSalary) {
    const empId = emp._id.toString();
    const base = emp.baseSalary ?? 0;
    const debt = emp.totalAdvanceAmount ?? 0; // nợ ứng còn lại
    // Tổng đã nhận = lương trả ròng + TỔNG ứng (không phải nợ còn lại)
    const paid = (paidMap.get(empId) ?? 0) + (advanceMap.get(empId) ?? 0);
    totalBaseSalary += base;
    totalPaidAmount += paid;
    totalAdvanceAmount += debt;
    totalRemainingSalary += base - paid;
  }

  const pageIds = docs.map((doc) => doc._id);
  const [pageLeaves, pagePaidTxs] =
    pageIds.length > 0
      ? await Promise.all([
          EmployeeLeave.find({
            employeeId: { $in: pageIds },
            month: targetMonth,
          })
            .select("employeeId date")
            .lean(),
          SalaryTransaction.find({
            employeeId: { $in: pageIds },
            type: "payment",
            month: targetMonth,
          })
            .select("employeeId")
            .lean(),
        ])
      : [[], []];

  const leaveMap = new Map<string, string[]>();
  for (const lv of pageLeaves) {
    const empId = String(lv.employeeId);
    const list = leaveMap.get(empId) ?? [];
    list.push(lv.date);
    leaveMap.set(empId, list);
  }

  const paidMonthSet = new Set<string>(
    pagePaidTxs.map((tx) => String(tx.employeeId))
  );

  const items = docs.map((doc) => {
    const serialized = serializeEmployee(doc);
    const advanceAmount = advanceMap.get(serialized.id) ?? 0; // tổng đã ứng
    const paidAmount = (paidMap.get(serialized.id) ?? 0) + advanceAmount;
    const remainingSalary = serialized.baseSalary - paidAmount;
    return {
      ...serialized,
      paidAmount,
      advanceAmount,
      debtAmount: doc.totalAdvanceAmount ?? 0, // nợ ứng còn lại
      remainingSalary,
      leaveDates: leaveMap.get(serialized.id) ?? [],
      monthPaid: paidMonthSet.has(serialized.id),
    };
  });

  return {
    items,
    total,
    page,
    pageSize,
    stats: {
      totalEmployees,
      activeCount,
      managerCount,
      totalBaseSalary,
      totalPaidAmount,
      totalAdvanceAmount,
      totalRemainingSalary,
    },
  };
}