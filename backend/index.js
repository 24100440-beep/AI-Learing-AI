require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');
const db = require('./db');
const { initDatabase } = require('./dbInit');
const documentsRouter = require('./routes/documents');

const app = express();

app.use(cors());
app.use(express.json({ limit: '2mb' }));

// Route kiểm tra trạng thái server
app.get('/', (_req, res) => {
  res.json({
    message: 'AI Learning App backend đang chạy!',
    module: 'Module 2 - Quản lý và tóm tắt tài liệu',
  });
});

// Route kiểm tra kết nối MySQL Aiven
app.get('/api/test-db', async (_req, res) => {
  try {
    const [rows] = await db.query('SELECT 1 + 1 AS result');
    res.json({ message: 'Kết nối MySQL thành công!', data: rows });
  } catch (err) {
    res.status(500).json({ error: 'Lỗi kết nối MySQL', detail: err.message });
  }
});

// Module 2: API quản lý tài liệu & tích hợp Gemini AI
app.use('/api/documents', documentsRouter);

// Xử lý 404 cho các route API không tồn tại
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Không tìm thấy đường dẫn API yêu cầu.' });
});

// Global error handler (luôn trả JSON rõ ràng, không lộ stack trace ra client)
app.use((err, _req, res, _next) => {
  const statusCode = Number(err.statusCode) || 500;
  if (statusCode >= 500) {
    console.error('[Server Error]', err.message);
  }
  res.status(statusCode).json({
    error: statusCode >= 500 ? err.message || 'Đã xảy ra lỗi hệ thống.' : err.message,
  });
});

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  try {
    await initDatabase();
    console.log('Đã khởi tạo / kiểm tra các bảng MySQL thành công.');
  } catch (err) {
    console.warn('Cảnh báo: Chưa thể tự khởi tạo bảng MySQL khi startup:', err.message);
  }

  app.listen(PORT, () => {
    console.log(`Server chạy tại http://localhost:${PORT}`);
  });
}

startServer();
