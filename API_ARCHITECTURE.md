# Tài Liệu Kiến Trúc API & Luồng Liên Kết Dữ Liệu

---

## PHẦN 1: Toàn bộ API đang sử dụng theo từng màn hình

### 1. API Thu Chi chung (`/api/transactions`)
- `GET /api/transactions?page=...&pageSize=...&type=...&source=...&from=...&to=...`
  - Lấy danh sách giao dịch thu/chi và tổng hợp (`totalThu`, `totalChi`, `net`).
- `POST /api/transactions`
  - Upsert theo cặp unique `(source, sourceId)` với `type: "thu" | "chi"`.
  - Các nguồn đang ghi vào đây:
    - `source: "repair"` (`type: "thu"`): Tiền khách trả từ Nhật ký sửa chữa.
    - `source: "salary"` (`type: "chi"`): Tiền thực trả lương nhân viên (đã trừ ứng & nghỉ phép).
    - `source: "advance"` (`type: "chi"`): Tiền tạm ứng lương nhân viên.
    - `source: "import_stock"` (`type: "chi"`): Tiền nhập kho vật tư (`quantity * importPrice`).

---

### 2. Màn hình Lịch sử sửa chữa / Nhật ký giao dịch (`/lich-su-sua-chua`)
- **`RepairHistoryPageClient.tsx`**
  - `GET /api/repair-history?page=...&pageSize=...&status=...&search=...&company=...&staff=...&from=...&to=...`
    - Lấy danh sách phiếu sửa chữa, thống kê (`totalCount`: tổng số phiếu sửa, `doingCount`: số xe đang sửa, `totalPartsUsed`: tổng số lượng phụ tùng đã dùng), và dữ liệu cho bộ lọc (`companies`: danh sách tên công ty, `staffs`: danh sách tên nhân viên).
  - `DELETE /api/repair-history/[id]`
    - Chỉ xóa bản ghi nhật ký sửa chữa. **KHÔNG** hoàn lại tồn kho, **KHÔNG** xóa dòng thu chi (`Transaction`), **KHÔNG** xóa lịch sử xuất kho (`StockExportHistory`).
- **`RepairHistoryModal.tsx`** (Modal Tạo / Sửa phiếu sửa xe)
  - `GET /api/customers` — Lấy danh sách khách hàng cũ và gợi ý tên công ty.
  - `GET /api/materials?page=1&pageSize=100` — Lấy danh sách vật tư trong kho (kèm tồn kho `stock`).
  - `GET /api/employees?page=1&pageSize=100` — Lấy danh sách nhân viên phụ trách.
  - `POST /api/customers` — Khi chọn tab **"Khách hàng mới"**, modal gọi tạo khách hàng trước khi tạo phiếu sửa.
  - `POST /api/repair-history` — Tạo phiếu sửa chữa mới trong `withTransaction`: trừ `Material.stock`, ghi `Transaction` (`type: "thu"`, `source: "repair"`), và ghi `StockExportHistory`.
  - `PUT /api/repair-history/[id]` — Cập nhật phiếu sửa chữa trong `withTransaction`: điều chỉnh chênh lệch `Material.stock`, ghi đè `Transaction` (`source: "repair"`), và ghi đè `StockExportHistory`.

---

### 3. Màn hình Khách hàng & Công ty (`/khach-hang`)
- **`CustomerPageClient.tsx`**
  - Tab **Khách hàng**:
    - `GET /api/customers?page=...&pageSize=...&company=...&search=...` — Lấy danh sách khách hàng, tổng lượt sửa (`repairCount`) và tổng doanh thu (`totalRevenue` từ `RepairHistory.paidAmount`).
    - `DELETE /api/customers/[id]` — Xóa khách hàng và xóa `RepairHistory` liên quan.
  - Tab **Công ty**:
    - `GET /api/companies` — Lấy danh sách công ty, số lượng tài xế (`Customer`), và tổng doanh thu (`totalRevenue` từ `RepairHistory.paidAmount`).
    - `DELETE /api/companies` — Xóa công ty và gỡ `companyName` khỏi `Customer` / `RepairHistory`.
- **`CustomerModal.tsx`**: `POST /api/customers`, `PUT /api/customers/[id]` (đồng bộ tên, biển số, công ty sang `RepairHistory`).
- **`CompanyModal.tsx`**: `POST /api/companies`, `PUT /api/companies` (đổi tên công ty sẽ đồng bộ sang `Customer` và `RepairHistory`).

---

### 4. Màn hình Kho vật tư (`/kho`)
- **`KhoPageClient.tsx`** (gồm 2 tab: **Kho vật tư** và **Lịch sử xuất kho**)
  - Tab **Kho vật tư**:
    - `GET /api/materials?page=...&pageSize=...&tab=...&search=...` — Lấy danh sách vật tư (lọc theo trạng thái `in_stock`, `low_stock`, `out_of_stock`) và **Tiền đã mua** (`totalPurchased` = tổng `quantity * importPrice` từ `StockReceipt`).
    - `DELETE /api/materials/[id]` — Xóa vật tư khỏi kho.
  - Tab **Lịch sử xuất kho**:
    - `GET /api/kho/lich-su-xuat-kho?page=...&pageSize=...&search=...` — Lấy lịch sử xuất kho (ngày xuất, khách hàng, biển số, công ty, thợ sửa, danh sách vật tư đã xuất, ghi chú).
- **`ImportStockModal.tsx`** (Modal Nhập kho / Chỉnh sửa vật tư)
  - Khi tạo mới (2 tab):
    - Tab **Nhập thêm** (`POST /api/materials/import` với `mode: "restock"`): Chọn vật tư có sẵn, cộng `stock`, tạo 1 `StockReceipt` và 1 `Transaction` (`type: "chi"`, `source: "import_stock"`).
    - Tab **Tạo vật tư mới** (`POST /api/materials/import` với `mode: "create"`): Tạo vật tư mới, tạo 1 `StockReceipt` và 1 `Transaction` (`type: "chi"`, `source: "import_stock"`).
  - Khi chỉnh sửa (`PUT /api/materials/[id]`): Không cho sửa `stock`, không ghi đè `StockReceipt` hay `Transaction`.

---

### 5. Màn hình Nhân viên (`/nhan-vien`)
- **`EmployeePageClient.tsx`**
  - `GET /api/employees?page=...&pageSize=...&position=...&search=...&month=...` — Lấy danh sách nhân viên, tổng lương cơ bản, tổng đã thanh toán (`tiền thực trả + totalAdvanceAmount`), tổng đã tạm ứng (`totalAdvanceAmount`), còn phải trả.
  - `DELETE /api/employees/[id]` — Xóa nhân viên và xóa tài khoản `User` tương ứng.
- **`EmployeeModal.tsx`**: `POST /api/employees`, `PUT /api/employees/[id]` (đồng bộ sang `User`).
- **`SalaryHistoryModal.tsx`** (Modal Quản lý lương & ứng tiền 2 cột)
  - `GET /api/employees/[id]/salary-transactions` — Lấy toàn bộ lịch sử thanh toán (`payment`) và tạm ứng (`advance`).
  - `POST /api/employees/[id]/salary-transactions` — Trong `withTransaction`:
    - Nếu `type: "advance"`: tạo `SalaryTransaction`, cộng dồn `Employee.totalAdvanceAmount`, ghi `Transaction` (`type: "chi"`, `source: "advance"`).
    - Nếu `type: "payment"`: tạo `SalaryTransaction`, trừ `settledAmount` của các khoản ứng (nếu chọn trừ ứng), ghi `Transaction` (`type: "chi"`, `source: "salary"`, `amount = tiền thực trả`).
  - `DELETE /api/employees/[id]/salary-transactions/[txId]` — Xóa giao dịch ứng tiền trong lịch sử (không làm mất `Employee.totalAdvanceAmount`).
- `GET / POST /api/employees/[id]/leaves` — Quản lý ngày nghỉ của nhân viên.

---

### 6. Màn hình Tổng quan (`/tong-quan`)
- **`OverviewPageClient.tsx`**
  - `GET /api/overview?from=...&to=...` — Đọc doanh thu (`type: "thu"`) và chi phí (`type: "chi"`) trực tiếp từ `Transaction` (`thu - chi`), không phụ thuộc vào `RepairHistory`, `SalaryTransaction`, hay `StockReceipt`.

---

### 7. Xác thực (`/login`)
- `POST /api/auth/[...nextauth]` — Đăng nhập / đăng xuất / quản lý session (NextAuth).

---

## PHẦN 2: Sự liên kết & ảnh hưởng chéo giữa các API / Dữ liệu

1. **Tách biệt Nhật ký sửa chữa khỏi Thu Chi & Kho**:
   - Tạo/sửa phiếu sửa chữa tự động cập nhật `Transaction` (`thu`) và `StockExportHistory` + tồn kho `Material.stock`.
   - Xóa nhật ký sửa chữa (`DELETE /api/repair-history/[id]`) **không** làm thay đổi thu chi, **không** hoàn kho, **không** xóa lịch sử xuất kho.
2. **Thu Chi tập trung (`/api/transactions`)**:
   - Màn Tổng quan chỉ đọc từ `Transaction`. Mọi nguồn thu (`repair`) và chi (`salary`, `advance`, `import_stock`) đều ghi về đây trong cùng transaction DB.
3. **Lương & Tạm ứng**:
   - Tiền ứng ghi chi ngay lúc ứng (`source: "advance"`). Khi thanh toán lương (`source: "salary"`), chỉ ghi phần **tiền thực trả** (sau khi đã trừ ứng và trừ nghỉ không lương) để không tính trùng chi phí.
   - `Employee.totalAdvanceAmount` lưu tổng ứng cộng dồn độc lập với việc xóa lịch sử ứng.
4. **Kho vật tư**:
   - Mỗi lần nhập kho (nhập thêm hoặc tạo mới) tạo 1 `StockReceipt` và 1 dòng chi riêng biệt. Cột **Tiền đã mua** cộng dồn từ `StockReceipt`.
