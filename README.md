# Ứng dụng học tập với AI

## Công nghệ
- Frontend: React 19 (Vite) → thư mục `frontend`
- Backend: Express 5 (Node.js) → thư mục `backend`
- Database: MySQL (Local hoặc Aiven) → thư mục `database`
- AI: Google Gemini API (`@google/genai`)

## Cấu hình `.env`
Sao chép `.env.example` thành `.env` tại thư mục `ai-learning-app/` và điền:
- Thông tin kết nối MySQL (`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`)
- `GEMINI_API_KEY` (lấy tại Google AI Studio để bật tính năng Tóm tắt, Giải thích và Hỏi đáp AI)
- Tùy chọn: `GEMINI_MODEL`, `MAX_FILE_SIZE_MB`, `MAX_AI_INPUT_CHARS`, `DEMO_AUTH`, `JWT_SECRET`

> Lưu ý: Backend tự động tạo các bảng `users`, `documents`, `document_ai_logs` (bằng `CREATE TABLE IF NOT EXISTS`) khi khởi động, hoặc bạn có thể chạy thủ công tệp `database/schema.sql`.

## Cách chạy
### Backend
```bash
cd backend
npm install
npm run dev
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

## Module đã hoàn thành
- **Thành viên 2 – Module quản lý và tóm tắt tài liệu**: xem chi tiết phân tích, sơ đồ quy trình và API trong [docs/bao-cao-thanh-vien-2.md](docs/bao-cao-thanh-vien-2.md).
- **Thành viên 3 – Trắc nghiệm từ tài liệu** xem [quy trình, API và kiểm thử](docs/bao-cao-thanh-vien-3.md). Backend tự tạo bảng `document_quizzes` khi khởi động.
