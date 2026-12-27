# StudyMate AI – Thành viên 3 – Kiểm tra và Quiz AI

## Chương 2 – Công nghệ sử dụng

React quản lý lựa chọn nguồn, độ khó, số câu và đáp án trong khi làm bài. Express xác thực người dùng và xử lý các yêu cầu qua ba lớp định tuyến, điều khiển và dịch vụ. Gemini tạo nội dung câu hỏi. MySQL lưu đề và kết quả để máy chủ có thể chấm bài bằng cách so sánh chỉ số đáp án mà không cần gọi lại mô hình.

## Chương 4 – Xây dựng và tích hợp Quiz AI

### Quy trình sử dụng

1. Mở **Trắc nghiệm** trên trang chủ hoặc trong không gian tài liệu. Chọn tài liệu từ danh sách hoặc nhập chủ đề dài 2–200 ký tự.
2. Chọn 3, 5 hoặc 10 câu và mức cơ bản (nhận biết), trung bình (vận dụng) hoặc nâng cao (phân tích tình huống). Nhấn **Tạo đề**.
3. Chọn một trong bốn phương án mỗi câu. Nút nộp chỉ khả dụng khi đã trả lời đủ. Đóng hộp thoại giữ lựa chọn trong phiên hiện tại. Quay về kho đề hoặc tải lại trang giữ đề nhưng mất lựa chọn chưa nộp.
4. Sau khi nộp, xem tổng số câu đúng, lựa chọn đã đánh dấu, đáp án và giải thích từng câu. Mỗi đề chỉ chấm một lần.
5. Mở **Kho đề** để làm đề chưa nộp, xem bài đã chấm hoặc xóa đề. Thống kê tính trên các đề còn lưu của tài khoản. Ví dụ, hai bài đúng 2/3 và 4/5 cho tỷ lệ đúng 6/8 = 75%. Đề chưa nộp chỉ tính vào tổng số đề.

### Xử lý dữ liệu

Máy chủ kiểm tra quyền sở hữu tài liệu, che thông tin nhạy cảm và giới hạn độ dài trước khi gửi văn bản đến Gemini. Với chủ đề tự nhập, mô hình dùng kiến thức về chủ đề. Với tài liệu, chỉ dẫn yêu cầu bám sát văn bản. Nếu cắt bớt nội dung, giao diện thông báo khi tạo đề.

Dịch vụ kiểm tra số câu, câu trùng, bốn lựa chọn khác nhau, chỉ số đáp án từ 0 đến 3 và lời giải. Máy chủ chỉ trả câu hỏi và lựa chọn trước khi nộp. Bảng document_quizzes liên kết người dùng qua user_id và có document_id khi dùng tài liệu. Trường score bằng NULL thể hiện đề chưa nộp. Khi chấm, câu lệnh cập nhật kiểm tra cả chủ sở hữu và điều kiện score IS NULL để ngăn nộp trùng. Xóa tài liệu cũng xóa đề và điểm liên quan.

### API

Tiền tố `/api/documents/quizzes` dùng chung cơ chế xác thực với module tài liệu.

| Phương thức | Đường dẫn tương đối | Dữ liệu và kết quả |
| --- | --- | --- |
| POST | / | `{"topic":"Quang hợp","count":5,"difficulty":"medium"}` hoặc thay topic bằng documentId dạng số. Độ khó nhận basic, medium, advanced. |
| GET | / | Danh sách đề, thời gian, độ khó và điểm |
| GET | /stats | Tổng đề, số bài đã nộp, số câu đúng và tổng câu đã chấm |
| GET | /:quizId | Mở đề hoặc xem lại lời giải sau khi nộp |
| POST | /:quizId/submit | Ví dụ `{"answers":[0,1,3]}` tương ứng A, B, D |
| DELETE | /:quizId | Xóa đề thuộc tài khoản hiện tại |

## Chương 5 – Kiểm thử và đánh giá

Môi trường Windows, Node.js 24.15.0. Chạy `node --test backend/quiz.test.js` tại thư mục gốc. Ba nhóm kiểm thử đạt. Kiểm thử HTTP dùng Express thực, giả lập người dùng, truy vấn MySQL và hàm sinh đề Gemini.

| Nhóm | Tình huống và kết quả quan sát |
| --- | --- |
| Cấu trúc | Chấp nhận đề hợp lệ, từ chối JSON lỗi, thiếu câu, câu trùng, đáp án ngoài phạm vi, lựa chọn trùng và lời giải rỗng. |
| Chấm điểm | Bài sai toàn bộ được 0. Đáp án thiếu, null hoặc vượt giới hạn bị từ chối. |
| API | Truyền đúng ba mức độ cho chủ đề, tạo đề tài liệu, ẩn đáp án trước nộp, chấm 2/3, trả 409 khi nộp lại. Tài khoản khác không đọc, nộp hoặc xóa được đề. Kiểm tra phản hồi lịch sử và thống kê với dữ liệu giả lập. |
| Frontend | `npm.cmd --prefix frontend run build` và `npm.cmd --prefix frontend run lint` thành công. Chưa kiểm thử thao tác trình duyệt. |

### Các bước nghiệm thu còn lại

- Cấu hình MySQL và GEMINI_API_KEY theo README. Khởi động backend, kiểm tra bảng document_quizzes và dữ liệu cũ nếu có. Khởi động frontend, tạo đề theo cả hai nguồn ở ba mức độ. Đối chiếu từng lời giải với tài liệu hoặc nguồn kiến thức đã kiểm chứng. Bộ kiểm tra cấu trúc không xác minh tính đúng đắn của kiến thức hay độ khó thực tế.
- Nộp hai bài có số câu khác nhau, tải lại trang và tính lại tỷ lệ đúng. Dùng tài khoản thứ hai kiểm tra cách ly dữ liệu. Xóa một đề thử nghiệm rồi kiểm tra thống kê.
- Thành viên 1 và 2 chưa cung cấp kết quả kiểm thử người dùng, Chat AI và tài liệu. Khi tổng hợp, ghi phiên bản, đầu vào, kết quả mong đợi, kết quả thực tế, trạng thái và minh chứng cho từng trường hợp.
