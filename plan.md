# PLAN: WEB QUẢN LÝ XƯỞNG XE

## 1. TỔNG QUAN DỰ ÁN

**Công nghệ:**
- Next.js App Router + TypeScript.
- MongoDB + Mongoose.
- Ant Design + Tailwind CSS.
- NextAuth Credentials.

**Theme:**
- Primary: `#F25C05`
- Primary Soft: `#FEEFE6`
- Info: `#3B82F6`
- Success: `#15803D`
- Danger: `#B91C1C`
- Background: `#F5F5F7`
- Font Inter, Card bo góc 8px, shadow nhẹ.

## 2. KHUNG ỨNG DỤNG

Xây dựng nền tảng chung cho toàn bộ website:

- Cấu hình project, database và authentication.
- AppLayout gồm Sidebar và Header.
- Sidebar có các menu: Tổng quan, Xe nhà, Mua bán xe, Kho, Khách hàng, Thu chi, Lịch sử sửa chữa, Tài khoản.
- Header có tiêu đề trang, tìm kiếm, Chia sẻ, Xuất file, avatar.
- Component dùng chung: AppButton, DataTable, PageHeader, StatusTag, ConfirmModal, FormModal.
- Phân chia thư mục riêng cho từng module/page.
- Responsive desktop, tablet và mobile.
- Hiệu ứng sử dụng Tailwind CSS, không dùng React Bits.
- Các trang chưa triển khai chỉ tạo menu/đường dẫn, chưa làm nghiệp vụ.

## 3. DANH SÁCH TRIỂN KHAI

Thực hiện lần lượt theo thứ tự. Hoàn thành page hiện tại mới chuyển sang page tiếp theo.

### 1. Trang Đăng nhập
- Giao diện đăng nhập.
- Email/SĐT và mật khẩu.
- Hiện/ẩn mật khẩu.
- Ghi nhớ đăng nhập.
- Tích hợp NextAuth.
- Bảo vệ các trang yêu cầu đăng nhập.
- Triển khai theo thiết kế :C:\Users\ADMIN\Desktop\New folder\UIDesign\Đăng nhập@2x.png

### 2. Trang Kho
- Triển khai ngay theo thiết kế có sẵn trong C:\Users\ADMIN\Desktop\New C:\Users\ADMIN\Desktop\New folder\UIDesign\Kho
- Bao gồm đầy đủ giao diện, chức năng và Modal Nhập kho.

### 3. Các trang tiếp theo
- Chủ dự án sẽ bổ sung sau.

## 4. QUY ĐỊNH TRIỂN KHAI

- Đọc UI thiết kế trước khi code.
- Làm đúng thứ tự trong danh sách triển khai.
- Không tự ý làm trước các page chưa được giao.
- Mỗi page có thư mục riêng, chứa các component liên quan đến page đó.
- Tái sử dụng component chung, tránh code trùng lặp.
- API phân trang phía server.
- Validate dữ liệu tại server.
- Các nút thao tác phải có loading và disabled.
- Có xử lý lỗi và thông báo thành công/thất bại.
- Kiểm tra TypeScript, Lint, Build sau khi hoàn thành.
- Báo cáo file đã tạo/sửa và kết quả kiểm tra sau mỗi page.

**NGUYÊN TẮC: Chỉ làm page đang được giao, không tự suy diễn hoặc triển khai page tiếp theo.**