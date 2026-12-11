**Các bất cập tiềm ẩn cần sửa sau:**

1. **Số liệu lệch:** Khách hàng/Công ty tính doanh thu từ `RepairHistory`, Tổng quan đọc từ `Transaction`. Xóa phiếu hoặc khách thì hai bên lệch, kho không hoàn. → Dùng soft delete (`deletedAt`) hoặc bút toán đảo kèm hoàn kho.
2. **`Transaction` mồ côi:** Xóa phiếu/vật tư/nhân viên mà `sourceId` vẫn còn. → Quy định cascade hoặc chặn xóa khi đã có dữ liệu liên quan.
3. **`totalAdvanceAmount` cộng dồn:** Lẫn ứng các tháng khác khi lọc theo `month`, xóa lịch sử ứng thì lệch. → Tính tổng ứng từ `SalaryTransaction` theo tháng, không lưu số cộng dồn.
4. **Ngày thu bị cũ:** `PUT` ghi đè `Transaction` nên khách trả thêm sau vẫn mang ngày cũ. → Mỗi lần thanh toán 1 dòng riêng, hoặc thêm `paidAt`.
5. **Nhập kho sai không sửa được:** → Thêm thao tác hủy/điều chỉnh phiếu nhập (đảo `Transaction` chi).
6. **Tồn kho âm / race condition:** → `UPDATE ... SET stock = stock - ? WHERE stock >= ?` trong transaction.
7. **Nghỉ không lương:** Tính ở server, không tin số client gửi.
8. **`GET /api/transactions`:** Chưa có màn nào dùng.