# HƯỚNG DẪN TRIỂN KHAI ĐẦY ĐỦ
**Luyện Toán TN.THPT2027 (bản 3.0) trên GitHub Pages + Google Apps Script**

_Tác giả phần mềm: Lương Khánh Tường · ĐT/Zalo: 0916 780 807 · lktuong@gmail.com_


## BẢN 3.0 — CÓ GÌ MỚI VÀ CÁCH CẬP NHẬT


| Tính năng mới | Cách dùng |
|---|---|
| 30 đề cấu trúc 2026, mỗi đề một màu | Kho đề → tab “30 đề luyện”. Cấu trúc 12 câu trắc nghiệm + 4 câu Đúng/Sai + 6 câu trả lời ngắn, 90 phút. |
| Luyện tự do không cần đăng nhập | Học sinh mở web → bấm “Luyện ngay” → chọn đề → nhập tên, lớp, email thầy/cô (không bắt buộc) → làm bài. Bật/tắt ở Quản trị → Cài đặt AI. |
| Tự gửi điểm qua email | Học sinh điền email thầy/cô; nộp bài xong hệ thống gửi email báo điểm từng phần. Email phải là tài khoản GIÁO VIÊN đã có trong hệ thống (chống gửi thư rác). |
| Sinh đề mới Đề 31, 32… | Quản trị → Đề thi → “✨ Sinh đề mới”. Chọn số đề (1–10), công khai hay chỉ để giao lớp, có cho luyện tự do không. |
| Nhập học sinh từ Excel | Quản trị → Tài khoản → tải file mẫu mau-danh-sach-hoc-sinh.xlsx → điền Họ tên, Lớp → chọn file → Tạo tài khoản → tải danh sách tài khoản (CSV) để in phát. Lớp chưa có sẽ tự được tạo. |
| Đăng nhập bằng tên đăng nhập | Học sinh nhập tên đăng nhập (VD 12a1.nguyenvanan) hoặc email. |
| Nhạc thư giãn | Nút 🎵 góc màn hình: 2 bản hòa tấu tự sinh (không bản quyền). Thầy/cô thêm bài bằng link YouTube/MP3 ở Cài đặt AI (mỗi dòng: Tên bài | link). |


### Cập nhật máy chủ đang chạy (giữ nguyên đường link /exec)

1. Mở Google Sheet dữ liệu → Tiện ích mở rộng → Apps Script → mở Code.gs → Ctrl+A, xoá.
2. Mở tệp gas/dist/Code.gs của bản 3.0 bằng Notepad → Ctrl+A → Ctrl+C → dán vào Apps Script → Lưu.
3. Chọn hàm setup → Chạy. Google sẽ hỏi thêm quyền GỬI EMAIL (để gửi điểm cho thầy/cô): Xem xét quyền → Nâng cao → Cho phép. Lần chạy này cũng tự bổ sung Đề 11–30 vào dữ liệu cũ, không mất bài làm cũ.
4. Triển khai → Quản lý các bản triển khai → bấm bút chì → Phiên bản: Phiên bản mới → Triển khai. Đường link /exec giữ nguyên.

### Cập nhật giao diện trên GitHub

1. Vào repo trên GitHub → Add file → Upload files → kéo thả toàn bộ nội dung thư mục phần mềm bản 3.0 (trừ node_modules) → Commit changes. Ghi đè tệp cũ là bình thường.
2. Tệp public/config.json trong gói đã điền sẵn máy chủ của thầy: https://script.google.com/macros/s/AKfycbwrpqZln_3kxqE_FqJGm91TJKJmGSzjRQIiNkgPUQ-lWVYJ7SjZ2gz-iF3TSgufpakN/exec — học sinh mở web là dùng được ngay, không phải nhập máy chủ.
3. Nếu repo chưa có tệp .github/workflows/deploy.yml: làm theo Phần C (tạo tệp bằng Add file → Create new file, dán nội dung từ HUONG-DAN-GITHUB/deploy.yml). Chờ tab Actions chạy xong (dấu tích xanh) rồi mở web, nhấn Ctrl+F5.

> **Lưu ý:** Gmail cá nhân gửi được khoảng 100 email/ngày qua Apps Script (tài khoản Google Workspace của trường cao hơn). Số email còn lại trong ngày hiện ở trang Cài đặt AI. Khi hết hạn mức, học sinh vẫn được chấm điểm bình thường và có thể bấm “Gửi điểm cho thầy/cô” lại vào hôm sau.


> **Lưu ý:** Bài “Lòng mẹ” (nhạc sĩ Y Vân) còn bản quyền nên không đóng gói sẵn vào phần mềm. Thầy/cô có thể dán link một bản hòa tấu được phát công khai hợp pháp (ví dụ video chính thức trên YouTube) vào mục nhạc ở Cài đặt AI.


## 1. Hệ thống gồm những gì?


| Thành phần | Đặt ở đâu | Vai trò |
|---|---|---|
| Giao diện web | GitHub Pages (miễn phí) | Học sinh, giáo viên mở bằng đường link https://<tài-khoản>.github.io/<tên-repo>/ |
| Máy chủ | Google Apps Script (miễn phí) | Đăng nhập, chấm điểm, lưu bài, gọi AI. Tệp mã: gas/dist/Code.gs |
| Dữ liệu (data) | Google Sheet của thầy/cô | Toàn bộ tài khoản, đề, câu hỏi, bài làm, lớp, báo cáo |


> **Lưu ý:** Về thư mục “data”: dữ liệu thật của trường KHÔNG nằm trên GitHub mà nằm trong Google Sheet gắn với Apps Script. Thư mục data chỉ dùng khi chạy thử trên máy tính nên đã được bỏ khỏi gói; KHÔNG cần tạo hay tải thư mục data lên GitHub.


## 2. Phần A — Tạo máy chủ Google Apps Script (làm 1 lần)

1. Mở trang https://sheets.new (đăng nhập Gmail của trường hoặc của thầy/cô) để tạo Google Sheet mới. Đặt tên, ví dụ: “Luyện Toán – Dữ liệu”. Đây chính là nơi chứa data.
2. Trên Sheet vừa tạo: menu Tiện ích mở rộng → Apps Script.
3. Trong trình soạn thảo Apps Script: chọn tệp Code.gs, xoá hết nội dung có sẵn.
4. Trên máy tính, mở tệp gas/dist/Code.gs trong gói phần mềm bằng Notepad → Ctrl+A → Ctrl+C. Quay lại Apps Script → Ctrl+V → bấm biểu tượng Lưu (đĩa mềm).
5. Trên thanh công cụ, ở ô chọn hàm, chọn setup → bấm Chạy. Google hỏi quyền: Xem xét quyền → chọn tài khoản → Nâng cao → Đi tới … (không an toàn) → Cho phép. (Cảnh báo này xuất hiện vì đây là mã của chính thầy/cô, chưa nộp Google duyệt.)
6. Xem Nhật ký thực thi ở dưới: ghi lại dòng MÃ THIẾT LẬP (8 ký tự). Mã này dùng để tạo tài khoản quản trị đầu tiên. Lúc này Sheet đã có các trang tính users, exams, topics…
7. Bấm Triển khai → Tùy chọn triển khai mới → bấm bánh răng chọn loại Ứng dụng web. Mô tả: “Luyện Toán”. Thực thi dưới dạng: Tôi. Người có quyền truy cập: Bất kỳ ai. Bấm Triển khai.
8. Sao chép URL ứng dụng web, có dạng https://script.google.com/macros/s/AKfycb…/exec (phải kết thúc bằng /exec, không phải /dev). Dán thử URL vào trình duyệt: thấy dòng {"ok":true,…"name":"Luyện Toán TN.THPT2027"} là máy chủ đã chạy.

## 3. Phần B — Đưa web lên GitHub


### B1. Tạo repository

1. Đăng nhập github.com → nút + (góc trên phải) → New repository.
2. Repository name: luyen-toan (chữ thường, không dấu, không khoảng trắng). Chọn Public (GitHub Pages miễn phí yêu cầu Public). Không tích các ô thêm README. Bấm Create repository.

### B2. Tải mã nguồn lên

1. Giải nén tệp ZIP phần mềm. Mở thư mục luyen-toan-tnthpt2027: bên trong có src, gas, public, scripts, tests, server-dev, HUONG-DAN-GITHUB, package.json…
2. Trên trang repo vừa tạo: bấm liên kết uploading an existing file (hoặc Add file → Upload files).
3. Chọn TẤT CẢ thư mục và tệp BÊN TRONG luyen-toan-tnthpt2027 (Ctrl+A) rồi kéo thả vào trang GitHub. Không kéo cả thư mục cha. Chờ hiện đủ danh sách tệp (khoảng 75 tệp; GitHub cho tối đa 100 tệp mỗi lần) → bấm Commit changes.

> **Lưu ý:** GitHub và Windows thường bỏ qua thư mục bắt đầu bằng dấu chấm (.github) khi kéo thả — đó là lý do repo không có .github. Bước B3 tạo thư mục này trực tiếp trên GitHub nên chắc chắn thành công.


### B3. Tạo tệp tự động triển khai (.github/workflows/deploy.yml)

1. Trong repo: Add file → Create new file.
2. Ô tên tệp, gõ chính xác: .github/workflows/deploy.yml — khi gõ dấu / GitHub tự tạo thư mục, ô tên sẽ hiện .github / workflows / deploy.yml.
3. Trên máy tính, mở tệp HUONG-DAN-GITHUB/deploy.yml bằng Notepad → Ctrl+A → Ctrl+C → dán vào khung soạn thảo trên GitHub (Ctrl+V). Giữ nguyên thụt lề.
4. Bấm Commit changes… → Commit changes. Quay lại trang chính repo: phải thấy thư mục .github.

### B4. Bật GitHub Pages

1. Repo → Settings → (cột trái) Pages.
2. Mục Build and deployment → Source: chọn GitHub Actions (KHÔNG chọn Deploy from a branch).

### B5. Nhập địa chỉ máy chủ MỘT LẦN cho mọi người (hết phải nhập lại)

1. Trong repo, mở thư mục public → bấm tệp config.json → bấm biểu tượng bút chì ✏️ (Edit this file).
2. Dán URL /exec ở bước A8 vào giữa hai dấu ngoặc kép sau "apiUrl": như ví dụ dưới, giữ nguyên các dấu ngoặc kép và dấu phẩy:

```json
{
  "apiUrl": "https://script.google.com/macros/s/AKfycb.../exec",
  "huongDan": "..."
}
```

3. Bấm Commit changes. Từ nay mọi máy tính, điện thoại mở web đều tự kết nối máy chủ, không phải nhập lại. Mỗi lần commit, web tự build lại.

### B6. Kiểm tra tiến trình triển khai

1. Repo → tab Actions → mở lượt chạy “Triển khai GitHub Pages” mới nhất. Lượt đầu mất khoảng 3–5 phút (cài thư viện, chạy kiểm thử, build).
2. Khi có dấu ✓ xanh: bấm vào bước deploy để thấy đường link web, dạng https://<tài-khoản>.github.io/luyen-toan/. Link này cũng hiện ở Settings → Pages.
3. Nếu lượt chạy đầu báo đỏ do chưa bật Pages: làm bước B4 rồi vào Actions → chọn workflow → Run workflow (hoặc bấm Re-run all jobs).

## 4. Phần C — Lần đầu sử dụng

1. Mở link web → Đăng nhập → bấm “Cài đặt máy chủ & tạo tài khoản quản trị” (hoặc vào địa chỉ …/luyen-toan/setup/). Trang sẽ báo Kết nối thành công.
2. Nhập MÃ THIẾT LẬP (bước A6), họ tên, email, mật khẩu (≥ 8 ký tự) → Tạo tài khoản quản trị. Mã chỉ dùng được khi hệ thống chưa có giáo viên nào.
3. Vào Quản trị → Cài đặt AI: dán khoá Gemini API (tạo miễn phí tại aistudio.google.com → Get API key) → Lưu cài đặt → Kiểm tra kết nối AI.
4. Quản trị → Lớp & giao bài: tạo lớp, đưa mã lớp cho học sinh; hoặc Quản trị → Tài khoản để cấp tài khoản hàng loạt.

## 5. Phần D — Cập nhật phiên bản mới

- Cập nhật web: trong repo, Add file → Upload files → kéo thả các tệp mới (GitHub tự ghi đè tệp trùng tên) → Commit. Web tự build lại sau vài phút.
- Cập nhật máy chủ: mở Apps Script → dán đè Code.gs mới → Lưu → Triển khai → Quản lý các bản triển khai → bút chì ✏️ → Phiên bản: Phiên bản mới → Triển khai. URL /exec GIỮ NGUYÊN, dữ liệu giữ nguyên, không phải sửa config.json.
- Tệp Code.gs mới nhất cũng có sẵn trong Actions → lượt chạy → Artifacts → apps-script-Code.gs.

## 6. Dữ liệu (data) — xem, sao lưu, khôi phục

- Mở Google Sheet ở bước A1 để xem dữ liệu: mỗi trang tính là một loại dữ liệu (users: tài khoản; exams: đề; questions: ngân hàng câu hỏi; attempts: bài làm; topics: chuyên đề; classes: lớp; assignments: bài giao). Cột D trở đi chứa dữ liệu dạng mã hoá JSON — KHÔNG sửa tay.
- Sao lưu: trong Sheet chọn Tệp → Tạo bản sao (nên làm hằng tuần hoặc trước mỗi kỳ thi).
- Khôi phục: mở Apps Script → Cài đặt dự án (bánh răng) → Thuộc tính tập lệnh → sửa SHEET_ID thành ID của bản sao (chuỗi giữa /d/ và /edit trong địa chỉ Sheet).
- Khoá AI, mã thiết lập, khoá ký phiên cũng nằm trong Thuộc tính tập lệnh (Script Properties) — không nằm trên GitHub, an toàn kể cả khi repo để Public.

## 7. Lỗi thường gặp


| Hiện tượng | Cách xử lý |
|---|---|
| Repo không có thư mục .github, tab Actions trống | Làm lại bước B3 (tạo tệp .github/workflows/deploy.yml trực tiếp trên GitHub). |
| Actions báo đỏ ở bước “Cấu hình Pages” | Chưa bật Pages: làm bước B4, rồi Re-run all jobs. |
| Actions báo đỏ ở bước “Cài thư viện” | Thiếu tệp package-lock.json hoặc package.json: tải lại đủ các tệp ở gốc thư mục. |
| Mở web vẫn bắt nhập máy chủ | config.json chưa đúng: kiểm tra URL kết thúc /exec, nằm trong dấu ngoặc kép, có dấu phẩy sau. Chờ Actions chạy xong rồi tải lại trang (Ctrl+F5). Nếu trình duyệt từng nhập địa chỉ khác: vào /setup → Dùng địa chỉ mặc định. |
| “Máy chủ trả về dữ liệu không hợp lệ” | Apps Script chưa đặt quyền “Bất kỳ ai”, hoặc dán nhầm URL /dev. Triển khai lại theo bước A7–A8. |
| Sửa Code.gs nhưng web không thay đổi | Phải tạo Phiên bản mới trong Quản lý các bản triển khai (Phần D). |
| “Mã thiết lập không đúng” | Chạy lại hàm setup để xem mã trong Nhật ký thực thi (mã không đổi giữa các lần chạy). |
| AI báo hết hạn mức | Gemini miễn phí giới hạn theo phút/ngày: đợi vài phút, giảm số trang mỗi lần gửi. |
| Link web báo 404 | Dùng đúng link ở Settings → Pages, có dấu / ở cuối; repo phải Public. |


## 8. Chạy thử trên máy tính (không bắt buộc)

- Cài Node.js 20 (nodejs.org). Mở thư mục phần mềm trong Command Prompt: npm install, rồi npm run dev → mở http://localhost:3000. Máy chủ thử nghiệm tự tạo tài khoản giaovien@demo.vn / giaovien123 và hocsinh@demo.vn / hocsinh123; dữ liệu thử nằm trong thư mục data tự sinh (không đưa lên GitHub).
