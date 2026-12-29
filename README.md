# Ứng dụng học tập với AI

## Công nghệ
- Frontend: React 19 (Vite) → thư mục `frontend`
- Backend: Express 5 (Node.js) → thư mục `backend`
- Database: TiDB Cloud hoặc MySQL local → thư mục `database`
- AI: Google Gemini API (`@google/genai`)

## Cấu hình `.env`
Nếu chưa có `.env`, sao chép `.env.example` thành `.env` ở thư mục gốc, cùng cấp với `backend/`.

- Trong TiDB Cloud, mở **Connect** và điền `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` vào `.env`. Giữ cả tiền tố trong tên người dùng. Dự án dùng `DB_NAME=ai_learning_db`, `DB_PORT=4000` và `DB_SSL=true`. Không đưa `.env` lên Git.
- Giữ `DEMO_AUTH=false` khi dùng đăng nhập thật. Backend yêu cầu `JWT_SECRET` ở chế độ này. Tạo khóa riêng bằng lệnh bên dưới và chỉ lưu kết quả trong `.env`. Thời hạn token mặc định là `JWT_EXPIRES_IN=1h`.
- Chỉ đặt `DEMO_AUTH=true` khi thử API tài liệu với dữ liệu demo. Nếu ID của tài khoản demo thuộc về người dùng thật, API tài liệu sẽ từ chối truy cập bằng ID demo đó. `GET /api/auth/me` luôn yêu cầu JWT.
- Điền `GEMINI_API_KEY` để bật tóm tắt, giải thích và hỏi đáp AI. Có thể tùy chỉnh `GEMINI_MODEL`, `MAX_FILE_SIZE_MB` và `MAX_AI_INPUT_CHARS`.

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

## Khởi tạo cơ sở dữ liệu

Khi dùng chung cụm TiDB của nhóm, chọn `ai_learning_db`. Nếu dùng máy chủ mới, hãy tạo database một lần bằng `CREATE DATABASE IF NOT EXISTS ai_learning_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;` trước khi khởi động backend.

Trong `backend/`, sau khi cài các gói, chạy `npm run db:init` để khởi tạo riêng hoặc `npm run dev` để khởi tạo khi mở server. Cả hai đều dùng [database/schema.sql](database/schema.sql) cho 20 bảng và 35 khóa ngoại. Backend cũng bổ sung các cột và liên kết mới cho bản cũ chỉ có `users`, `documents` và `document_ai_logs`.

Để chạy MySQL trên máy cá nhân, đặt `DB_HOST=127.0.0.1`, cổng và tài khoản local. Chỉ dùng `DB_SSL=false` khi máy chủ local cho phép kết nối không qua TLS. Lệnh khởi tạo chỉ dựng cấu trúc bảng. Nếu cần dữ liệu và tệp đã tải lên để trình bày ngoại tuyến, hãy sao lưu và khôi phục chúng riêng.

## Đăng nhập

Gửi JSON gồm `email` và `password` tới `POST /api/auth/login`. Tài khoản cần có `password_hash` được tạo bằng Argon2. Hai tài khoản demo mặc định chưa có mật khẩu.

Sau khi đăng nhập thành công, gửi `Authorization: Bearer <token>` khi gọi `GET /api/auth/me` hoặc các API tài liệu cần xác thực. Token hết hạn trả về `401`. Lỗi truy vấn cơ sở dữ liệu trả về `500`.

Chạy `npm test` trong `backend/` để kiểm thử đăng nhập với dữ liệu giả lập.

## Cách chạy
### Backend
```bash
cd backend
npm install
npm run dev
```

Khi backend dừng bất ngờ, `npm run dev` thử khởi động lại sau 2 giây. Nếu backend tiếp tục dừng trong vòng 60 giây, hãy kiểm tra terminal backend rồi sửa mã nguồn hoặc nhập `rs`. Lỗi JavaScript chưa được xử lý được ghi vào `backend/crash.log` với thời điểm, loại lỗi và vị trí trong mã nguồn. Sau khi kết nối lại, hãy xem kho đề trước khi tạo lại để tránh trùng bài.

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## Module đã hoàn thành
- **Thành viên 2 – Module quản lý và tóm tắt tài liệu**: xem chi tiết phân tích, sơ đồ quy trình và API trong [docs/bao-cao-thanh-vien-2.md](docs/bao-cao-thanh-vien-2.md).
- **Thành viên 3 – Trắc nghiệm từ tài liệu** xem [quy trình, API và kiểm thử](docs/bao-cao-thanh-vien-3.md). Backend tự tạo bảng `document_quizzes` khi khởi động.
