# Báo cáo Thành viên 2 – Module Quản lý và Tóm tắt Tài liệu

Tài liệu này tổng hợp phần phân tích chức năng, thiết kế dữ liệu, quy trình xử lý tài liệu và cơ chế tích hợp Gemini AI cho **Module 2**, giúp dễ trình bày báo cáo và bảo vệ đồ án.

---

## 1. Phân tích chức năng quản lý tài liệu

### 1.1 Mục tiêu
Cho phép sinh viên tải lên, lưu trữ, quản lý, đọc trực tiếp tài liệu học tập (PDF, DOCX, TXT) và sử dụng AI (Gemini API) để tóm tắt, giải thích khái niệm khó hiểu cũng như hỏi đáp bám sát nội dung tài liệu.

### 1.2 Các chức năng chính
| Nhóm | Chức năng | Mô tả |
|---|---|---|
| Quản lý tài liệu | Tải lên tài liệu | Kéo thả / chọn tệp PDF, DOCX, TXT (tối đa 50 MB), đặt tiêu đề tùy chọn |
| Quản lý tài liệu | Liệt kê, tìm kiếm, lọc, sắp xếp | Hiển thị tài liệu **chỉ của người dùng hiện tại**, tìm theo tên/tiêu đề, lọc theo định dạng, sắp xếp mới nhất / cũ nhất / tên / dung lượng |
| Quản lý tài liệu | Xem chi tiết & đọc nội dung | Đọc văn bản đã trích xuất, tìm kiếm và tô sáng từ khóa trong tài liệu, chỉnh cỡ chữ |
| Quản lý tài liệu | Đổi tên, tải gốc, xóa | Đổi tiêu đề trực tiếp, tải tệp gốc về máy, xóa đồng thời bản ghi DB và tệp vật lý |
| Bảo mật & phân quyền | Kiểm tra tệp & quyền truy cập | Kiểm tra đuôi tệp, MIME type, chữ ký byte (magic bytes), dung lượng; chặn truy cập tài liệu người khác (`403 Forbidden`) |
| Học tập với AI | Tóm tắt tài liệu | Hỗ trợ 3 mức: Ngắn gọn / Gạch đầu dòng / Chi tiết |
| Học tập với AI | Giải thích khái niệm | Bôi đen đoạn văn khó hiểu ở cột đọc để gửi sang AI giải thích (Dễ hiểu / Kèm ví dụ / Học thuật) |
| Học tập với AI | Hỏi đáp theo tài liệu | Đặt câu hỏi và nhận câu trả lời bám sát tài liệu (mini-RAG chọn đoạn liên quan) |
| Học tập với AI | Lưu lịch sử AI | Lưu lịch sử tóm tắt, giải thích, hỏi đáp theo từng tài liệu và cho phép xóa từng mục |

---

## 2. Thiết kế cơ sở dữ liệu (MySQL)

Tệp SQL đầy đủ: [`database/schema.sql`](../database/schema.sql) (backend cũng tự khởi tạo an toàn khi chạy thông qua `backend/dbInit.js`).

- **`users`**: lưu thông tin người dùng (tương thích để tích hợp với Module Xác thực JWT của Thành viên 1).
- **`documents`**: lưu metadata tệp (`title`, `original_name`, `stored_name`, `file_path`, `file_type`, `mime_type`, `file_size`), nội dung đã trích xuất (`extracted_text`, `char_count`, `word_count`, `page_count`), và bản tóm tắt mới nhất (`summary_text`, `summary_level`, `summary_updated_at`).
- **`document_ai_logs`**: lưu lịch sử các lần gọi AI (`interaction_type`: `summary | explain | qa`, `prompt_input`, `ai_response`, `was_truncated`, `source_chars_sent`, `masked_count`, `model_name`).

---

## 3. Quy trình xử lý tài liệu (Backend)

```mermaid
flowchart LR
  A["Người dùng chọn tệp\n(PDF / DOCX / TXT)"] --> B["Multer kiểm tra\nđịnh dạng, MIME, <= 50 MB"]
  B --> C["Lưu đĩa bằng tên UUID\n(chống ghi đè & path traversal)"]
  C --> D["Kiểm tra Magic Bytes\n(%PDF-, PK.. ZIP, TXT không NUL)"]
  D --> E["Trích xuất văn bản\n(pdf-parse / mammoth / fs)"]
  E --> F{"Văn bản >= 10 ký tự?"}
  F -- "Không" --> G["Xóa tệp tạm\nTrả lỗi 422"]
  F -- "Có" --> H["Làm sạch văn bản &\nLưu metadata + text vào MySQL"]
  H --> I["Trả JSON về React UI"]
```

### Danh sách API REST (`/api/documents`)
| Phương thức | Đường dẫn | Chức năng |
|---|---|---|
| `GET` | `/api/documents/meta/config` | Trả cấu hình giới hạn, trạng thái Gemini API (không lộ key) |
| `GET` | `/api/documents` | Liệt kê tài liệu của user (`?search=&type=&sort=`) |
| `POST` | `/api/documents/upload` | Tải tệp lên (`multipart/form-data`, field `file`, tùy chọn `title`) |
| `GET` | `/api/documents/:id` | Xem chi tiết nội dung & lịch sử AI |
| `GET` | `/api/documents/:id/download` | Tải tệp gốc (có kiểm tra quyền sở hữu) |
| `PATCH` | `/api/documents/:id` | Đổi tiêu đề tài liệu |
| `DELETE` | `/api/documents/:id` | Xóa bản ghi DB và tệp vật lý |
| `POST` | `/api/documents/:id/summarize` | Tóm tắt bằng Gemini AI (`short` / `bullets` / `detailed`) |
| `POST` | `/api/documents/:id/explain` | Giải thích khái niệm/đoạn văn (`simple` / `example` / `academic`) |
| `POST` | `/api/documents/:id/qa` | Hỏi đáp dựa trên nội dung tài liệu |
| `GET` | `/api/documents/:id/history` | Lấy lịch sử tương tác AI (`?type=`) |
| `DELETE` | `/api/documents/:id/history/:logId` | Xóa một mục lịch sử AI |

---

## 4. Quy trình tích hợp Gemini AI & bảo vệ dữ liệu

```mermaid
flowchart TD
  A["Nội dung tài liệu + Yêu cầu người dùng"] --> B{"Loại tác vụ"}
  B -- "Tóm tắt" --> C["limitContent()\nCắt ở ranh giới đoạn/câu <= 18.000 ký tự"]
  B -- "Giải thích" --> D["extractContextWindow()\nChỉ lấy vùng ngữ cảnh nhỏ quanh đoạn chọn"]
  B -- "Hỏi đáp" --> E["selectRelevantChunks()\nChia chunk 1200 ký tự, chấm điểm từ khóa\nchọn đoạn liên quan nhất (mini-RAG)"]
  C --> F["maskSensitiveData()\nẨn email, SĐT, CCCD, thẻ, API key/token"]
  D --> F
  E --> F
  F --> G["Bọc dữ liệu trong thẻ <tai_lieu>...\nChống prompt injection"]
  G --> H["Gọi Gemini API (gemini-3.5-flash-lite)"]
  H --> I["Lưu document_ai_logs &\nTrả kết quả kèm nhãn minh bạch"]
```

### 4 lớp bảo vệ & tối ưu khi gửi dữ liệu sang AI
1. **Giới hạn độ dài gửi AI (`MAX_AI_INPUT_CHARS = 18.000`)**: tránh vượt giới hạn token, giảm độ trễ và tiết kiệm chi phí. Khi tài liệu dài hơn giới hạn, hệ thống cắt ở ranh giới đoạn/câu và gắn cờ `wasTruncated = true` để thông báo rõ cho người dùng trên giao diện.
2. **Chọn đoạn liên quan cho Hỏi đáp (mini-RAG)**: với tài liệu dài, hệ thống chia thành các đoạn 1.200 ký tự (chồng lấp 200 ký tự), chấm điểm từ khóa có dấu và không dấu rồi gửi các đoạn liên quan nhất thay vì gửi bừa toàn bộ file.
3. **Ẩn dữ liệu nhạy cảm (`maskSensitiveData`)**: tự động thay email, số điện thoại VN, số CCCD/CMND (theo ngữ cảnh từ khóa), số thẻ ngân hàng và API key/token bằng nhãn `[..._ĐÃ_ẨN]` trước khi gọi Gemini.
4. **Chống Prompt Injection & bịa thông tin**: nội dung tài liệu được bọc trong thẻ `<tai_lieu>...</tai_lieu>`, `systemInstruction` buộc AI chỉ xem đó là dữ liệu tham chiếu và nói rõ nếu tài liệu không có thông tin cần trả lời.

---

## 5. Khả năng tích hợp với Thành viên 1 (Auth)

Middleware `backend/middleware/auth.js` hỗ trợ sẵn 2 chế độ:
- **Chế độ thực tế (JWT)**: khi nhận `Authorization: Bearer <token>`, hệ thống xác thực bằng `JWT_SECRET` và tra bảng `users`.
- **Chế độ demo độc lập (`DEMO_AUTH=true`)**: khi chưa ghép login, UI cho phép chuyển đổi giữa 2 tài khoản demo (A và B) qua header `x-user-id` để kiểm thử trực tiếp việc phân quyền (`403 Forbidden` khi user B truy cập tài liệu của user A). Khi ghép hoàn chỉnh, chỉ cần đặt `DEMO_AUTH=false` và điền `JWT_SECRET` trong `.env`.
