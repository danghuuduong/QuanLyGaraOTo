<!-- ## 2. TIÊU CHUẨN KỸ THUẬT

### 2.1. Next.js App Router và TypeScript

- Sử dụng Next.js App Router (`src/app/`) và TypeScript nghiêm ngặt.
- Không sử dụng `any`. Phải khai báo kiểu dữ liệu rõ ràng bằng `interface` hoặc `type` cho Model, API Payload và Query Params.
- Ưu tiên sử dụng Server Components.
- Chỉ sử dụng `"use client"` cho các component cần tương tác, Ant Design UI và quản lý trạng thái phía client.
- Tổ chức code rõ ràng, phân chia thư mục và chức năng hợp lý. ví dụ chức page "Thu chi" thì có riêng fodeler , tất cả cái gì liên quan page này đều viết trong folder

### 2.2. Giao diện, Theme và Responsive

- Cấu hình Ant Design (`ConfigProvider` và `@ant-design/nextjs-registry` khi sử dụng App Router) kết hợp Tailwind CSS, đảm bảo không xung đột CSS.
- Sử dụng đúng hệ thống màu sắc, font Inter, bo góc 8px, đường viền mảnh và hiệu ứng đổ bóng nhẹ theo thiết kế dự án.
- Xây dựng các component dùng chung như AppButton, DataTable, PageHeader, AppLayout để tránh viết code trùng lặp.
- Đảm bảo giao diện tương thích đầy đủ với máy tính, tablet và điện thoại:
  - Sidebar chuyển thành Drawer trên điện thoại.
  - Bộ lọc tự động điều chỉnh theo kích thước màn hình.
  - Bảng dữ liệu hỗ trợ cuộn ngang trên điện thoại.

### 2.3. Backend, Database và Đăng nhập

- Sử dụng kết nối Mongoose theo mô hình Singleton, có bộ nhớ đệm bằng `global` để tránh tạo nhiều kết nối khi Hot Reload.
- Đặt file kết nối database tại `src/lib/db.ts`.
- Schema Mongoose phải khai báo kiểu dữ liệu rõ ràng, sử dụng `timestamps: true` và tạo index cho các trường thường xuyên được truy vấn hoặc lọc.
- Kiểm tra và xác thực dữ liệu đầu vào tại Server trong Route Handlers (`src/app/api/**/route.ts`).
- API phải trả về cấu trúc JSON thống nhất, ví dụ: `{ items, total, page, pageSize }`.
- Sử dụng đúng HTTP Status Code:
  - `400`: Dữ liệu đầu vào không hợp lệ.
  - `401`: Chưa đăng nhập hoặc không có quyền xác thực.
  - `404`: Không tìm thấy dữ liệu.
  - `500`: Lỗi hệ thống.
- Bảo vệ các trang và API yêu cầu đăng nhập bằng NextAuth (getServerSession / middleware).
- Mật khẩu phải được mã hóa an toàn trước khi lưu vào database.
- Lưu thông tin bí mật trong `.env.local` và cung cấp file `.env.example` để hướng dẫn cấu hình.
- Script tạo dữ liệu mẫu (seed) phải đảm bảo chạy nhiều lần không tạo dữ liệu trùng lặp.
### 2.4. Hiệu ứng và chuyển động giao diện

- Sử dụng Tailwind CSS để tạo hiệu ứng, không sử dụng React Bits hoặc thư viện animation bên ngoài nếu không thực sự cần thiết.
- Ưu tiên các hiệu ứng nhẹ: hover, transition, fade, scale, shadow và transform.
- Các hiệu ứng phải mượt mà, tinh tế, không gây giật lag hoặc ảnh hưởng đến hiệu suất.
- Button, Card, Dropdown, Modal, Sidebar và các thành phần tương tác cần có hiệu ứng phù hợp.
- Không lạm dụng animation, không sử dụng hiệu ứng chuyển động liên tục không cần thiết.
- Ưu tiên sử dụng `transform` và `opacity` để tối ưu hiệu suất.
- Hỗ trợ `prefers-reduced-motion` để hạn chế chuyển động khi người dùng có nhu cầu.
- Đảm bảo hiệu ứng hoạt động tốt trên cả desktop và mobile. -->