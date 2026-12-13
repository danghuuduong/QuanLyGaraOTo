import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { User } from "@/models/User";
import { Employee } from "@/models/Employee";
import { SalaryTransaction } from "@/models/SalaryTransaction";

export async function GET(request: Request) {
  try {
    await connectDB();

    const session = await getCurrentSession();
    if (!session?.user) {
      return NextResponse.json(
        { message: "Bạn cần đăng nhập để xem profile." },
        { status: 401 }
      );
    }

    // 1. Lấy user từ session
    const user = await User.findById(session.user.id)
      .select("name email phone dob address role roleLabel")
      .lean();

    if (!user) {
      return NextResponse.json(
        { message: "Không tìm thấy người dùng." },
        { status: 404 }
      );
    }

    // 2. Tìm Employee qua userId để lấy lương, chức vụ
    const employee = await Employee.findOne({ userId: user._id }).lean();

    // 3. Query SalaryTransaction để tính tổng tiền đã nhận (payment) và đã ứng (advance)
    const totalReceived = employee?._id
      ? (await SalaryTransaction.find({ employeeId: employee._id, type: "payment" }).lean()).reduce((acc, curr) => acc + (curr.amount ?? 0), 0)
      : 0;
    const totalUsed = employee?._id
      ? (await SalaryTransaction.find({ employeeId: employee._id, type: "advance" }).lean()).reduce((acc, curr) => acc + (curr.amount ?? 0), 0)
      : 0;

    // 3. Trả về kết quả đầy đủ: thông tin User + lương/chức vụ từ Employee
    return NextResponse.json({
      user: {
        id: user._id,
        name: user.name || "",
        email: user.email || "",
        phone: user.phone || "",
        dob: user.dob ? user.dob.toISOString().split("T")[0] : "",
        address: user.address || "",
        role: user.role || "staff",
        roleLabel: user.roleLabel || "Nhân viên",
        // Thêm dữ liệu từ Employee
        salary: employee ? employee.baseSalary : 0,
        position: employee ? employee.position : "staff",
        totalReceived,  // THÊM: Tổng đã nhận (payment)
        totalUsed,      // THÊM: Tổng đã ứng (advance)
      },
    });
  } catch (error) {
    console.error("GET /api/profile error:", error);
    return NextResponse.json(
      { message: "Không thể tải profile. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    await connectDB();

    const session = await getCurrentSession();
    if (!session?.user) {
      return NextResponse.json(
        { message: "Bạn cần đăng nhập để đổi mật khẩu." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json(
        { message: "Dữ liệu rỗng." },
        { status: 400 }
      );
    }

    const { currentPassword, newPassword } = body;

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { message: "Vui lòng nhập mật khẩu hiện tại và mật khẩu mới." },
        { status: 400 }
      );
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        { message: "Mật khẩu mới phải có ít nhất 8 ký tự." },
        { status: 400 }
      );
    }

    const user = await User.findById(session.user.id).select("+passwordHash");

    if (!user) {
      return NextResponse.json(
        { message: "Không tìm thấy người dùng." },
        { status: 404 }
      );
    }

    const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.passwordHash);

    if (!isCurrentPasswordValid) {
      return NextResponse.json(
        { message: "Mật khẩu hiện tại không đúng." },
        { status: 400 }
      );
    }

    const saltRounds = 12;
    user.passwordHash = await bcrypt.hash(newPassword, saltRounds);
    await user.save();

    return NextResponse.json({
      message: "Đổi mật khẩu thành công.",
    });
  } catch (error) {
    console.error("POST /api/profile/change-password error:", error);
    return NextResponse.json(
      { message: "Không thể đổi mật khẩu. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    await connectDB();

    const session = await getCurrentSession();
    if (!session?.user) {
      return NextResponse.json(
        { message: "Bạn cần đăng nhập để cập nhật profile." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json(
        { message: "Dữ liệu rỗng." },
        { status: 400 }
      );
    }

    const { name, phone, dob, address } = body;

    const updateData: Record<string, unknown> = {};
    if (name !== undefined) updateData.name = name;
    if (phone !== undefined) updateData.phone = phone;
    if (dob !== undefined) updateData.dob = new Date(dob);
    if (address !== undefined) updateData.address = address;

    const updatedUser = await User.findByIdAndUpdate(
      session.user.id,
      { $set: updateData },
      { new: true, runValidators: true }
    ).select("name email phone dob address role roleLabel").lean();

    if (!updatedUser) {
      return NextResponse.json(
        { message: "Không tìm thấy người dùng." },
        { status: 404 }
      );
    }

    await Employee.findOneAndUpdate(
      { userId: session.user.id },
      { $set: updateData }
    );

    return NextResponse.json({
      user: {
        id: updatedUser._id,
        name: updatedUser.name || "",
        email: updatedUser.email || "",
        phone: updatedUser.phone || "",
        dob: updatedUser.dob ? updatedUser.dob.toISOString().split("T")[0] : "",
        address: updatedUser.address || "",
        role: updatedUser.role || "staff",
        roleLabel: updatedUser.roleLabel || "Nhân viên",
      },
    });
  } catch (error) {
    console.error("PUT /api/profile error:", error);
    return NextResponse.json(
      { message: "Không thể cập nhật profile. Vui lòng thử lại." },
      { status: 500 }
    );
  }
}