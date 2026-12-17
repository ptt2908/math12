# Math 12 – Trang web dạy Toán 12

*English version: [README.md](README.md)*

Trang web để giáo viên soạn ngân hàng câu hỏi, tạo đề theo cấu trúc đề thi tốt nghiệp THPT (Trắc nghiệm, Đúng/Sai, Trả lời ngắn), giao bài và chấm điểm tự động cho học sinh.

## Chạy trang web

1. Cài **Node.js** (bản LTS) từ https://nodejs.org nếu máy chưa có. Không cần cài thêm thư viện nào.
2. Nhấp đúp tệp **`start.bat`**. Hoặc mở Terminal trong VS Code tại thư mục này và gõ:
   ```
   node server.js
   ```
3. Mở trình duyệt vào **http://localhost:3000**.
4. Lần đầu mở trang, tạo tài khoản giáo viên. Đây là tài khoản quản trị duy nhất.
5. Vào mục **Học sinh** để tạo tài khoản cho từng em.

Muốn tắt máy chủ thì nhấn `Ctrl + C` trong cửa sổ đang chạy. Thông báo trong cửa sổ này bằng tiếng Anh.

### Học sinh vào trang từ máy khác

- **Cùng mạng Wi-Fi:** khi máy chủ chạy, cửa sổ sẽ in ra địa chỉ dạng `http://192.168.x.x:3000`. Học sinh mở địa chỉ đó. Lần đầu, Windows có thể hỏi cho phép Node.js qua tường lửa: chọn **Allow** cho mạng Private.
- **Học sinh ở nhà:** đưa trang lên Internet miễn phí (Render + Turso), làm theo tệp **`DEPLOY.vi.md`**.

## Tính năng

| Phần | Nội dung |
|---|---|
| Tài khoản | Một tài khoản giáo viên. Giáo viên tạo tài khoản học sinh, đặt lại mật khẩu, ghi chú riêng. Ai cũng tự đổi được mật khẩu. |
| Ngân hàng câu hỏi | 3 dạng câu, gõ công thức LaTeX giữa hai dấu `$`, xem trước ngay. Có thể chèn hình (chọn tệp hoặc dán bằng Ctrl+V), lời giải, gắn chương, bài và mức độ Biết/Hiểu/Vận dụng. Có lọc và tìm kiếm. |
| Tạo đề | Tạo theo ma trận (chương × dạng × mức độ, hệ thống bốc ngẫu nhiên) hoặc tự chọn từng câu. Tạo nhiều mã đề có trộn câu và trộn phương án. |
| Xuất đề | In / lưu PDF đúng mẫu đề (có hoặc không kèm lời giải), bảng đáp án mọi mã đề, xuất Word (.doc). |
| Giao bài | Chọn đề, chọn học sinh, đặt thời gian và hạn nộp, bật/tắt xem lời giải sau khi nộp. Có nút "Cho làm lại". |
| Làm bài | Đếm giờ, lưu tự động (tải lại trang không mất bài), tự nộp khi hết giờ, chấm điểm ngay. |
| Theo dõi | Điểm qua các bài, tỉ lệ điểm theo từng chương, xem lại chi tiết từng bài làm. |
| Song ngữ | Nút **VI / EN** ở thanh bên trái (và trang đăng nhập, trang in) để đổi toàn bộ giao diện, bản in và thông báo giữa tiếng Việt và tiếng Anh. Nội dung câu hỏi giữ nguyên như thầy/cô soạn. |

### Cách tính điểm

Theo cấu trúc đề thi tốt nghiệp THPT từ năm 2025:

- **Phần I:** 0,25 điểm mỗi câu.
- **Phần II:** tối đa 1 điểm mỗi câu. Đúng 1 ý được 0,1; đúng 2 ý được 0,25; đúng 3 ý được 0,5; đúng cả 4 ý được 1 điểm.
- **Phần III:** 0,5 điểm mỗi câu.

Điểm cuối được quy về thang 10. Ở phần trả lời ngắn, `0,16` và `0.16` được coi là như nhau.

## Gõ công thức

| Muốn hiển thị | Gõ |
|---|---|
| Phân số | `$\dfrac{a}{b}$` |
| Căn | `$\sqrt{x}$` |
| Tích phân | `$\displaystyle\int_0^1 x^2\,dx$` |
| Vectơ | `$\vec{u}$` |
| Hệ phương trình | `$\begin{cases} x = 1 + t \\ y = 2t \end{cases}$` |
| Bảng | Mỗi dòng dạng `\| ô 1 \| ô 2 \|`, ngăn dòng tiêu đề bằng `\|---\|---\|` |

Thanh công cụ phía trên ô nội dung có sẵn các mẫu thường dùng.

**Xuất Word:** công thức giữ ở dạng `$...$`. Nếu máy có MathType, dùng chức năng *Convert Equations* (chọn đầu vào là TeX) để đổi thành công thức thật.

## Dữ liệu và sao lưu

- Khi chạy trên máy, mọi dữ liệu nằm trong thư mục `data/`: tệp `db.json` và thư mục ảnh `uploads/`. Khi chạy trên Internet, dữ liệu nằm trong cơ sở dữ liệu Turso.
- Lần chạy đầu, trang tự nạp **29 câu hỏi mẫu** đủ 6 chương, gắn nhãn "mẫu". Thầy/cô có thể sửa hoặc xóa các câu này.
- Vào **Tài khoản → Tải bản sao lưu** để tải toàn bộ dữ liệu. Nên tải định kỳ.
- Để khôi phục, hoặc chuyển dữ liệu giữa máy và trang trên Internet: vào **Tài khoản → Khôi phục từ bản sao lưu**.

## Cấu trúc mã nguồn

```
server.js              Máy chủ Node.js: API, đăng nhập, chấm điểm
storage.js             Nơi lưu dữ liệu: tệp trên máy hoặc Turso
render.yaml            Cấu hình để Render tự tạo trang web
seed-questions.json    Câu hỏi mẫu (chỉ nạp khi chưa có dữ liệu)
public/index.html      Trang chính
public/app.js          Toàn bộ giao diện (giáo viên và học sinh)
public/style.css       Giao diện, gồm cả mẫu in đề
public/vendor/katex/   Thư viện hiển thị công thức (chạy được cả khi không có mạng)
data/                  Dữ liệu (tự tạo khi chạy lần đầu)
```

### Biến môi trường

| Biến | Ý nghĩa |
|---|---|
| `PORT` | Cổng chạy, mặc định 3000 |
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | Có cả hai thì lưu dữ liệu vào Turso thay vì thư mục `data/` |
| `SETUP_CODE` | Mã cần nhập khi tạo tài khoản giáo viên lần đầu (bắt buộc khi dùng Turso) |
| `TEACHER_RESET_PASSWORD` | Đặt lại mật khẩu giáo viên khi quên; xóa biến này sau khi đăng nhập |
| `DATA_DIR` | Đổi thư mục dữ liệu khi chạy trên máy |

## Hướng phát triển tiếp

- Thư viện bài giảng theo chương.
- Công cụ minh họa tương tác: đồ thị hàm số có tham số, diện tích tích phân, hình Oxyz.
- Nhập câu hỏi hàng loạt từ tệp Word.
- Sinh câu hỏi tương tự từ câu mẫu.
