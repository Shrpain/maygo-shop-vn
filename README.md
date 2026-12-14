# MâyGo

Cửa hàng tiếng Việt và bảng quản trị. Giao diện trong `public/`, hàm Vercel trong `api/`, dữ liệu và xác thực dùng Supabase. Đơn mẫu không thu tiền hoặc tự động giao hàng.

## Chạy và kiểm thử

Dùng Node.js 24 trên Linux. Chạy `npm ci`, sau đó `npm test`. Bộ kiểm thử giao diện dùng Chromium tại `/usr/bin/chromium` với dữ liệu giả lập. Lệnh `npm run build` sao chép thư viện Supabase vào thư mục tĩnh.

## Triển khai

- Dùng Vercel với Framework Preset Other, Build Command `npm run build` và Output Directory `public`.
- Khai báo biến theo `.env.example` trên Vercel. Chỉ dùng publishable key cho trình duyệt. Khóa FreeSDM tùy chọn, chỉ lưu trong môi trường máy chủ.
- Khi tạo cơ sở dữ liệu mới, áp dụng các tệp SQL trong `supabase/migrations` theo thứ tự. Dự án MâyGo hiện tại đã áp dụng các bảng và hàm này.
- Với dự án mới, tạo người dùng qua Supabase Auth. Gán UUID đã xác minh vào `maygo_private.managers(id, alias)` bằng kết nối quản trị và cấu hình cùng UUID trong `MAYGO_ADMIN_ID` hoặc `MAYGO_SECOND_ADMIN_ID`. Không cấp quyền quản trị dựa trên tên hiển thị.
- Khi đổi tên miền, cập nhật Site URL, Redirect URLs của Supabase và `redirectTo` trong `public/account.js`. Khi đổi tài khoản nội bộ, đồng bộ ánh xạ tên đăng nhập trong `public/account.js` và `public/dashboard.js`.
- Các trang chính gồm `/`, `/login`, `/register`, `/account` và `/admin`. Kiểm tra quyền quản trị ở cả Supabase và API sau triển khai.

Biểu tượng dịch vụ được lấy từ Simple Icons v13. Tên và nhãn hiệu thuộc chủ sở hữu tương ứng.

## FreeSDM

Đặt MAYGO_CONFIG_KEY là chuỗi hex ngẫu nhiên 32 byte (64 ký tự) trong biến nhạy cảm của Vercel. Giữ ổn định khóa này giữa các lần triển khai. Admin nhập mã đại lý tại /admin#supplier. Khóa lưu trong cơ sở dữ liệu được ưu tiên hơn FREESDM_BUYER_KEY. Xóa khóa đã lưu không thu hồi mã tại nhà cung cấp.

## Đồng bộ danh mục

Áp dụng các migration theo số thứ tự. Tạo MAYGO_SYNC_KEY bằng chuỗi ngẫu nhiên 32 byte dạng hex, lưu ở Vercel và đặt sync_hash trong maygo_private.supplier_config bằng SHA-256 dạng hex của chuỗi đó. Không lưu khóa trong Git.

Cửa hàng và trang kho gọi /api/sync. Cơ sở dữ liệu giới hạn đồng bộ thành công mỗi 15 phút. Vercel Cron chạy bổ sung mỗi ngày lúc 00:00 UTC. Các mã nguồn bị thiếu được đánh dấu hết hàng. Giá và tên đã chỉnh thủ công được giữ nếu khác giá trị lần đồng bộ trước. Không tự đặt hàng.

## CRUD quản trị
- Sản phẩm: thêm, xem, sửa, ẩn/hiện, xóa. Xóa sản phẩm gỡ mục đó khỏi giỏ nhưng giữ nguyên ảnh chụp nội dung đơn mẫu cũ.
- Đơn mẫu: tạo cho khách đã có tài khoản, xem, chỉnh nội dung/trạng thái, xóa có xác nhận. Không gọi nhà cung cấp hay thu tiền.
- Khách hàng: xem và sửa tên. Thêm/gỡ tài khoản qua Supabase Auth Admin API; chạy qua Supabase Edge Function `maygo-customers`, sử dụng khóa quản trị do Supabase cấp sẵn trong môi trường hàm; Vercel chỉ chuyển JWT của người dùng. Giữ xác minh JWT ở gateway. Không được phép xóa quản trị viên hay khách còn đơn mẫu. Gỡ tài khoản là thao tác không thể khôi phục bằng giao diện.
- Tạo môi trường mới theo thứ tự file migration. Trên production, đối chiếu lịch sử theo tên `maygo_admin_crud`, `maygo_admin_categories` và `maygo_auto_catalog` trước khi triển khai; không chạy lại các migration đã áp dụng. Chạy `npm run test:admin` để kiểm tra CRUD, tài khoản không phải admin và chặn dữ liệu đã thay đổi.
