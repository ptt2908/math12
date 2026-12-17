# Đưa trang web Math 12 lên Internet (miễn phí)

*English version: [DEPLOY.md](DEPLOY.md)*

Sau khi làm xong, trang có địa chỉ dạng `https://math12.onrender.com`. Học sinh mở được ở bất cứ đâu, bằng máy tính hay điện thoại. Không cần thuê tên miền, cũng không cần thẻ ngân hàng.

| Dịch vụ | Dùng để | Gói miễn phí |
|---|---|---|
| **GitHub** | Cất mã nguồn để Render lấy về | Miễn phí |
| **Turso** | Lưu dữ liệu: câu hỏi, đề, tài khoản, bài làm, ảnh | 5 GB, không cần thẻ |
| **Render** | Chạy trang web | Trang "ngủ" khi 15 phút không ai vào; lần mở sau chờ khoảng 1 phút |

Cả ba đều đăng ký nhanh được bằng nút **Sign in with GitHub**. Nên tạo tài khoản GitHub trước.

---

## Bước 1. Tạo cơ sở dữ liệu trên Turso

1. Vào https://turso.tech, bấm **Sign up** rồi đăng nhập bằng GitHub.
2. Tạo cơ sở dữ liệu mới (**Create Database**), đặt tên `math12`. Chọn vùng gần Việt Nam nhất trong danh sách (khu vực châu Á).
3. Mở cơ sở dữ liệu vừa tạo và chép lại 2 thông tin:
   - **URL**, dạng `libsql://math12-tentaikhoan.turso.io` (có thể ở dạng `...aws-ap-...turso.io`).
   - **Token**: bấm **Create Token** (hoặc **Generate Token**), chọn quyền **Read & Write** và **không hết hạn**, rồi chép chuỗi rất dài vừa hiện ra.

> Giữ kín token này. Ai có nó đều đọc và sửa được dữ liệu của trang.

## Bước 2. Đưa mã nguồn lên GitHub (làm trong VS Code)

1. Trong VS Code, chọn **File → Open Folder…** và mở thư mục `D:\O_E\Day_D\Web\math12`.
2. Bấm biểu tượng **Source Control** ở thanh bên trái (hình nhánh cây, phím tắt `Ctrl+Shift+G`).
3. Bấm **Publish to GitHub**. Nếu VS Code hỏi thì đăng nhập GitHub, rồi chọn **Publish to GitHub private repository** (kho riêng tư).
4. Thư mục `data` (dữ liệu trên máy) **không** bị đưa lên, vì đã có trong `.gitignore`.

## Bước 3. Tạo trang web trên Render

1. Vào https://render.com, bấm **Get Started** rồi đăng nhập bằng GitHub.
2. Bấm **New → Blueprint**, cho Render truy cập kho vừa tạo rồi chọn kho này. Render đọc tệp `render.yaml` và tự điền gần hết.
3. Render hỏi 3 giá trị:
   - `TURSO_DATABASE_URL`: URL chép ở Bước 1.
   - `TURSO_AUTH_TOKEN`: token chép ở Bước 1.
   - `SETUP_CODE`: một mã bí mật do thầy/cô tự đặt, ví dụ `thaynam-2027-xyz`. Mã này chỉ dùng **một lần** khi tạo tài khoản giáo viên, để người lạ không tự tạo được.
4. Bấm **Apply** (hoặc **Deploy Blueprint**) và chờ vài phút. Khi trạng thái chuyển sang **Live**, địa chỉ trang hiện ở góc trên, dạng `https://math12.onrender.com`.

> Nếu không thấy mục Blueprint, chọn **New → Web Service**, chọn kho `math12` rồi điền: Runtime `Node`, Build Command `npm install`, Start Command `node server.js`, Instance Type **Free**. Sau đó thêm 3 biến ở mục **Environment**.

## Bước 4. Thiết lập trang trên Internet

1. Mở địa chỉ trang. Lần đầu sẽ hiện màn hình **Thiết lập lần đầu**: nhập mã `SETUP_CODE`, rồi tạo tài khoản giáo viên.
2. **Chuyển dữ liệu từ máy lên** (nếu đã soạn câu hỏi trên máy):
   - Trên máy: tắt máy chủ cũ, chạy lại `start.bat` (để dùng bản mới có sao lưu cả ảnh), vào **Tài khoản → Tải bản sao lưu**.
   - Trên trang Internet: vào **Tài khoản → Khôi phục từ bản sao lưu** và chọn tệp vừa tải. Sau đó đăng nhập lại bằng tài khoản giáo viên **trong bản sao lưu**.
3. Vào **Học sinh** để tạo tài khoản (hoặc đặt lại mật khẩu), rồi gửi cho 2 em địa chỉ trang, tên đăng nhập và mật khẩu.

---

## Cần biết khi dùng gói miễn phí

- **Trang ngủ sau 15 phút không ai vào.** Lần mở tiếp theo, Render hiện màn hình chờ khoảng 1 phút rồi trang tự mở. Dữ liệu không mất, vì đã nằm trên Turso.
  - Mẹo: trước giờ giao bài, thầy/cô mở trang trước một lần cho trang "thức".
  - Trong lúc học sinh làm bài, trang tự gửi bài làm lên vài phút một lần, nên máy chủ không ngủ giữa chừng.
- **Cập nhật trang:** sửa mã trong VS Code → **Source Control** → **Commit** → **Sync/Push**. Render tự cập nhật sau vài phút.
- **Sao lưu:** thỉnh thoảng vào **Tài khoản → Tải bản sao lưu** và cất tệp vào máy.
- **Gắn tên miền riêng** (không bắt buộc): nếu sau này mua tên miền, vào Render → dịch vụ `math12` → **Settings → Custom Domains** để gắn.

## Khi gặp sự cố

| Hiện tượng | Cách xử lý |
|---|---|
| Render báo deploy lỗi, nhật ký (Logs) có dòng "Could not read data… Turso returned HTTP 401" | Token sai hoặc đã hết hạn. Tạo token mới trên Turso rồi sửa `TURSO_AUTH_TOKEN` trong Render → **Environment**. |
| Màn hình "Chưa thể thiết lập" | Chưa đặt `SETUP_CODE`. Thêm biến này trong Render → **Environment** rồi chờ trang khởi động lại. |
| Báo "Mã thiết lập không đúng" | Nhập đúng giá trị `SETUP_CODE` đã đặt. Có phân biệt chữ hoa và chữ thường. |
| Quên mật khẩu giáo viên | Trong Render → **Environment**, thêm biến `TEACHER_RESET_PASSWORD` có giá trị là mật khẩu mới, rồi chờ trang khởi động lại. Đăng nhập bằng mật khẩu mới, sau đó **xóa biến này đi**. |
