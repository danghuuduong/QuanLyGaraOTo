"use client"
import { CarOutlined, CheckSquareOutlined } from "@ant-design/icons";

const HIGHLIGHTS = [
  "Theo dõi đăng kiểm và doanh thu xe nhà",
  "Quản lý kho, nhập xuất vật tư",
  "Lịch sử sửa chữa từng khách hàng",
  "Thu chi rõ ràng, phân quyền theo vai trò",
];

export function LoginBrandingPanel() {
  return (
    <div className="hidden flex-col justify-between bg-[#F25C05] p-10 text-white lg:flex xl:p-14">
      <div className="flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-white text-[#F25C05] shadow-xs">
          <CarOutlined className="text-[20px]" />
        </div>
        <span className="text-[16px] font-semibold tracking-tight">
          Quản lý xe
        </span>
      </div>

      <div className="my-auto max-w-md py-10">
        <h1 className="text-[32px] font-bold leading-[1.25] tracking-tight xl:text-[36px]">
          Quản lý xe, kho và khách hàng trong một nơi
        </h1>

        <ul className="mt-7 space-y-3.5">
          {HIGHLIGHTS.map((item) => (
            <li
              key={item}
              className="flex items-center gap-3 text-[15px] text-white/95"
            >
              <CheckSquareOutlined className="shrink-0 text-[18px] text-white/90" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <p className="text-xs text-white/80">© [Tên xưởng]</p>
    </div>
  );
}