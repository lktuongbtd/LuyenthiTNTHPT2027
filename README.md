# Luyện Toán TN.THPT2027 — phiên bản 2 (GitHub Pages + Google Apps Script + AI)

Webapp luyện thi tốt nghiệp THPT môn Toán gồm:
- kho đề, luyện theo chuyên đề, đề tương đương, lời giải từng bước (KaTeX + hình SVG), theo dõi tiến bộ;
- khu vực giáo viên: ngân hàng câu hỏi, đề, chuyên đề, lớp, giao bài, báo cáo (xuất CSV mở bằng Excel);
- **AI**: sinh câu hỏi, **nhận dạng đề từ PDF/ảnh**, **sinh đề tương tự** và **lưu thành bộ đề mới**, kèm xác thực chéo.

**Kiến trúc**

| Thành phần | Chạy ở đâu | Ghi chú |
|---|---|---|
| Giao diện web (Next.js xuất tĩnh) | **GitHub Pages** (miễn phí) | tự build và đăng bằng GitHub Actions |
| Máy chủ API | **Google Apps Script** (miễn phí) | tệp `gas/dist/Code.gs`, dữ liệu lưu trong **Google Sheet** |
| AI | Google Gemini (mặc định) hoặc API tương thích OpenAI | khoá AI chỉ lưu trong Script Properties của Apps Script |

> **Lưu ý về cấu trúc đề:** đề mẫu theo định dạng đề minh hoạ 2025 (12 TN + 4 Đúng/Sai + 6 trả lời ngắn, 90 phút). Cấu trúc đề thi 2027 **chưa có văn bản chính thức**; giáo viên chỉnh được số câu, thời gian, thang điểm.

---

## A. Tạo máy chủ Google Apps Script (khoảng 10 phút)

1. Mở **https://sheets.new** để tạo một Google Sheet mới (đặt tên, ví dụ “Luyện Toán – Dữ liệu”). Sheet này sẽ chứa toàn bộ dữ liệu.
2. Trong Sheet: **Tiện ích mở rộng → Apps Script**.
3. Xoá hết nội dung tệp `Code.gs` có sẵn, rồi **dán toàn bộ nội dung tệp `gas/dist/Code.gs`** trong thư mục dự án. Bấm **Lưu**.
4. Chọn hàm **`setup`** trên thanh công cụ → **Chạy** → cấp quyền (Google sẽ cảnh báo “ứng dụng chưa được xác minh” vì đây là script của chính thầy/cô: chọn *Nâng cao → Đi tới…*).
   Mở **Nhật ký thực thi**: ghi lại **MÃ THIẾT LẬP** (dùng để tạo tài khoản quản trị đầu tiên).
5. **Triển khai → Tùy chọn triển khai mới → Loại: Ứng dụng web**
   - *Thực thi dưới dạng:* **Tôi**
   - *Người có quyền truy cập:* **Bất kỳ ai**
   Bấm **Triển khai**, sao chép **URL ứng dụng web** (dạng `https://script.google.com/macros/s/…/exec`).

Mở URL đó trên trình duyệt: thấy `{"ok":true, … "name":"Luyện Toán TN.THPT2027"}` là máy chủ đã chạy.

**Cập nhật máy chủ khi có phiên bản mới:** dán `Code.gs` mới → **Triển khai → Quản lý các bản triển khai → ✏️ → Phiên bản: Phiên bản mới → Triển khai**. URL giữ nguyên, dữ liệu giữ nguyên.

## B. Đưa web lên GitHub Pages

> **Hướng dẫn từng bước rất chi tiết (kèm xử lý lỗi): xem tệp `HUONG-DAN-TRIEN-KHAI.md`.**
> Nếu kéo thả lên GitHub mà **không thấy thư mục `.github`**: trên GitHub chọn *Add file → Create new file*, gõ tên `.github/workflows/deploy.yml`, dán nội dung tệp `HUONG-DAN-GITHUB/deploy.yml` rồi Commit.
> **Để không phải nhập máy chủ mỗi lần:** sửa tệp `public/config.json` trên GitHub, dán URL `/exec` vào `"apiUrl"` rồi Commit — mọi máy tự kết nối.


1. Tạo repository mới trên GitHub (ví dụ `luyen-toan`), tải toàn bộ nội dung thư mục dự án lên (kéo thả trên web GitHub, hoặc `git push`). Thư mục `.github/` phải có mặt (nếu kéo thả, hãy bật hiển thị tệp ẩn).
2. **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. (Khuyên dùng) **Settings → Secrets and variables → Actions → tab Variables → New repository variable**: tên `API_URL`, giá trị là URL `/exec` ở bước A5. Như vậy mọi học sinh mở web là dùng ngay máy chủ của trường.
4. Vào tab **Actions**, mở workflow “Triển khai GitHub Pages”, bấm **Run workflow** (hoặc đẩy mã lên nhánh `main`). Workflow sẽ:
   - chạy toàn bộ kiểm thử (ngân hàng mẫu câu hỏi, máy chủ Apps Script mô phỏng, API);
   - build web tĩnh và đăng lên `https://<tài-khoản>.github.io/<tên-repo>/`;
   - lưu sẵn tệp `Code.gs` mới nhất trong mục *Artifacts*.

## C. Bắt đầu sử dụng

1. Mở web → nếu chưa đặt `API_URL`, vào trang **Cài đặt máy chủ** (`/setup`) và dán URL `/exec`.
2. Tại `/setup`: nhập **mã thiết lập** + họ tên, email, mật khẩu → tạo **tài khoản quản trị đầu tiên**. (Mã chỉ dùng được khi hệ thống chưa có giáo viên nào.)
3. **Quản trị → Cài đặt AI**: dán **khoá Gemini API** (tạo miễn phí tại aistudio.google.com → *Get API key*), giữ tên mẫu mặc định hoặc đổi theo mẫu Gemini hiện hành → **Kiểm tra kết nối AI**.
4. Tạo lớp (mã lớp), cấp tài khoản hoặc cho học sinh tự đăng ký, giao bài.

10 đề mẫu và 8 chuyên đề được tạo tự động ở lần chạy đầu.

## D. Quy trình AI và xác thực câu hỏi

**Nhận dạng đề từ PDF → sinh đề tương tự → lưu bộ đề** (Quản trị → *Nhận dạng PDF*)
1. Chọn tệp PDF hoặc ảnh. Trình duyệt tự **tách PDF thành từng phần vài trang** (để mỗi lần gọi Apps Script không quá thời gian cho phép), AI đọc từng phần và trả về câu hỏi với công thức LaTeX. Nếu đề có **bảng đáp án**, hệ thống tự ghép đáp án theo phần/câu.
2. Giáo viên xem từng câu (công thức hiển thị như trên đề), sửa nhanh; *AI viết lời giải / điền đáp án thiếu*; *AI giải & đối chiếu*.
3. **Sinh câu tương tự**: mỗi câu gốc → 1 câu cùng dạng, cùng mức độ, đổi số liệu/ngữ cảnh. Câu mới **được AI giải lại độc lập** (không cho xem đáp án) để đối chiếu.
4. **Lưu thành bộ đề mới**: các câu vào ngân hàng, đề được tạo ở trạng thái **ẩn**.

**Sinh câu bằng AI** (Quản trị → *Sinh câu AI*): chọn chuyên đề, mức độ, loại câu, số câu, yêu cầu thêm → AI soạn → tự đối chiếu → lưu vào ngân hàng hoặc thành bộ đề. Phương án trắc nghiệm được xáo trộn tự động.

**Nguyên tắc xác thực (bắt buộc):**
- Mọi câu từ AI đi qua: chuẩn hoá cấu trúc, kiểm tra 4 phương án không trùng, đáp số trả lời ngắn ≤ 4 ký tự, cú pháp LaTeX (máy chủ) và **biên dịch KaTeX thật** (trình duyệt), rồi **AI giải độc lập để đối chiếu** đáp án.
- Câu AI luôn lưu ở trạng thái **chưa xác thực**. Câu chưa xác thực **không** vào được bài luyện, không công khai/giao được đề, học sinh không làm được. Máy chủ kiểm tra điều này, không chỉ giao diện.
- Giáo viên duyệt từng câu hoặc bấm *Duyệt các câu AI đối chiếu khớp*. Câu đối chiếu lệch được gắn cờ đỏ, cần giáo viên tự kiểm tra.
- Hình vẽ trong đề PDF **không được AI vẽ lại tự động**: AI ghi mô tả hình (“Đề gốc có hình”), giáo viên dán mã SVG hoặc chỉnh đề trước khi duyệt.

## E. Chạy trên máy tính (phát triển, thử nghiệm)

```bash
npm install
npm run dev          # máy chủ API dev (cổng 8787) + web (http://localhost:3000)
```
- Máy chủ dev dùng **cùng mã lõi** với bản Apps Script, lưu dữ liệu ở `data/dev-db.json`, tạo sẵn tài khoản demo `giaovien@demo.vn / giaovien123` và `hocsinh@demo.vn / hocsinh123`.
- Thử AI thật: tạo tệp `.env` (xem `.env.example`) với `GEMINI_API_KEY=...`. Thử giao diện không cần khoá: `AI_MOCK=1`.

| Lệnh | Tác dụng |
|---|---|
| `npm run verify` | Kiểm thử 47 mẫu câu tự sinh (mỗi mẫu 200 phiên bản, KaTeX thật, kiểm chứng độc lập) và 10 đề mẫu |
| `npm run test:gas` | Đóng gói `gas/dist/Code.gs` rồi chạy chính tệp đó trên Google Sheets **mô phỏng** qua toàn bộ luồng |
| `npm run test:api` | Chạy cùng kịch bản trên máy chủ dev |
| `npm test` | Cả ba lệnh trên |
| `npm run build:gas` | Chỉ tạo lại `gas/dist/Code.gs` |
| `npm run build` / `npm run preview` | Build web tĩnh vào `out/` và xem thử |

## F. Giới hạn cần biết

- **Apps Script** (tài khoản Gmail thường): mỗi lần chạy tối đa 6 phút, 20.000 lần gọi URL/ngày, khoảng 30 yêu cầu đồng thời. Phù hợp quy mô lớp/trường; mỗi thao tác mất khoảng 1–3 giây. Bài làm tự lưu cách nhau vài giây để giảm tải.
- **Gemini** miễn phí có hạn mức theo phút/ngày; khi báo “hết hạn mức” hãy đợi rồi thử lại, hoặc giảm số trang/câu mỗi lần.
- **AI có thể sai**, nên hệ thống bắt buộc giáo viên duyệt trước khi học sinh dùng. Đề PDF dạng ảnh mờ hoặc chữ viết tay sẽ nhận dạng kém hơn.
- Câu vắt qua hai phần PDF khi tách trang có thể bị cắt, cần sửa tay. Có thể tăng “số trang mỗi lần gửi”.
- Mật khẩu được băm (HMAC-SHA256 lặp nhiều vòng, có muối) và phiên đăng nhập có chữ ký. Nên dùng tài khoản Google riêng của trường để triển khai.
- Chưa có “quên mật khẩu qua email”: giáo viên đặt lại mật khẩu ở Quản trị → Tài khoản; người dùng tự đổi mật khẩu ở trang Tài khoản.

## G. Cấu trúc thư mục

```
src/app/            giao diện (trang dùng ?id=… để xuất tĩnh được)
  admin/pdf         nhận dạng PDF → sinh tương tự → lưu bộ đề
  admin/ai          sinh câu bằng AI
  admin/settings    khoá AI, mẫu AI
  setup             kết nối máy chủ, tạo quản trị đầu tiên
src/server/         mã lõi máy chủ (chạy trên Apps Script và Node): phân quyền, nghiệp vụ, AI
src/lib/math/       engine 47 mẫu câu tham số hoá, hình SVG, chấm điểm
gas/entry.ts        lớp Apps Script (Google Sheet, Script Properties, UrlFetch)
gas/dist/Code.gs    tệp dán vào Apps Script (đã đóng gói sẵn)
server-dev/         máy chủ dev Node
tests/              kịch bản kiểm thử + mô phỏng Google Sheets/Apps Script
.github/workflows/  tự động kiểm thử và đăng GitHub Pages
```

## Bản 3.0 – có gì mới

- **30 đề cấu trúc 2026** (12 trắc nghiệm + 4 Đúng/Sai + 6 trả lời ngắn, 90 phút), mỗi đề một màu.
- **Luyện tự do không cần đăng nhập**. Học sinh có thể điền email thầy/cô, nộp bài xong hệ thống tự gửi email báo điểm (email đó phải là tài khoản giáo viên).
- **Sinh đề mới** (Quản trị → Đề thi): đề được đánh số tiếp theo, Đề 31, 32…, để giao cho lớp.
- **Nhập học sinh từ Excel**: dùng file mẫu `public/mau-danh-sach-hoc-sinh.xlsx` (hoặc `.csv`). Hệ thống tự tạo tên đăng nhập và lớp, rồi cho tải danh sách tài khoản để in.
- **Nhạc thư giãn**: có 2 bản hòa tấu tự sinh bằng Web Audio. Giáo viên thêm bài bằng link YouTube/MP3 trong Cài đặt.
- `public/config.json` đã điền sẵn địa chỉ máy chủ Apps Script.

Cập nhật máy chủ đang chạy:

1. Dán `gas/dist/Code.gs` mới vào Apps Script.
2. Chạy lại `setup` để cấp quyền gửi email và bổ sung các đề 11–30.
3. Vào Triển khai → Quản lý các bản triển khai → Phiên bản mới.
