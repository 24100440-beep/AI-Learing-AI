const path = require('path');

const maxFileSizeMb = Number(process.env.MAX_FILE_SIZE_MB) || 50;
const maxAiInputChars = Number(process.env.MAX_AI_INPUT_CHARS) || 18000;

module.exports = {
  UPLOAD_DIR: path.resolve(__dirname, '../uploads'),
  MAX_FILE_SIZE_MB: maxFileSizeMb,
  MAX_FILE_SIZE_BYTES: maxFileSizeMb * 1024 * 1024,

  ALLOWED_EXTENSIONS: ['.pdf', '.docx', '.txt'],
  EXTENSION_TO_TYPE: {
    '.pdf': 'pdf',
    '.docx': 'docx',
    '.txt': 'txt',
  },
  ALLOWED_MIME_TYPES: {
    pdf: ['application/pdf'],
    docx: [
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/octet-stream', // một số trình duyệt/OS gửi MIME này cho .docx, sẽ kiểm tra thêm magic bytes ZIP
    ],
    txt: ['text/plain', 'text/markdown', 'application/octet-stream'],
  },

  // Giới hạn nội dung gửi tới Gemini AI để đảm bảo hiệu năng, chi phí & bảo vệ dữ liệu
  MAX_AI_INPUT_CHARS: maxAiInputChars,
  MAX_EXPLAIN_INPUT_CHARS: 2000,
  MAX_EXPLAIN_CONTEXT_CHARS: 2400,
  MAX_QUESTION_CHARS: 1000,
  MAX_DOCUMENT_TITLE_CHARS: 200,
  MIN_EXTRACTED_TEXT_CHARS: 10,

  // Tham số chia nhỏ (chunking) cho chức năng Hỏi đáp (mini-RAG)
  CHUNK_SIZE: 1200,
  CHUNK_OVERLAP: 200,
  MAX_QA_CHUNKS: 8,

  // Model Gemini mặc định (có thể đổi trong file .env qua biến GEMINI_MODEL)
  GEMINI_MODEL: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',

  // Chế độ demo tạm thời khi Module Đăng nhập (Thành viên 1) chưa ghép vào
  DEMO_AUTH_ENABLED: process.env.DEMO_AUTH !== 'false',
  DEMO_USERS: [
    { id: 1, fullName: 'Nguyễn Minh An (Demo A)', email: 'an.demo@student.edu.vn', role: 'student' },
    { id: 2, fullName: 'Trần Bảo Châu (Demo B)', email: 'chau.demo@student.edu.vn', role: 'student' },
  ],
};
