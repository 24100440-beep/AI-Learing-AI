const fs = require('node:fs');
const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');
const db = require('./db');
const { initDatabase } = require('./dbInit');
const { DEMO_AUTH_ENABLED } = require('./config/constants');
const documentsRouter = require('./routes/documents');
const authRouter = require('./routes/authRoute');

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

// Route kiểm tra kết nối TiDB hoặc MySQL
app.get('/api/test-db', async (_req, res) => {
  try {
    const [rows] = await db.query('SELECT 1 + 1 AS result');
    res.json({ message: 'Kết nối MySQL thành công!', data: rows });
  } catch (err) {
    console.error('[MySQL]', err.code);
    res.status(500).json({ error: 'Lỗi kết nối MySQL' });
  }
});

app.use('/api/auth', authRouter);
app.use('/api/notebooks', require('./routes/notebooks'));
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
    console.error(err.geminiCode ? '[Gemini ' + err.geminiCode + ']' : '[Server Error]', err.message);
  }
  res.status(statusCode).json({
    error: statusCode === 500 ? 'Đã xảy ra lỗi hệ thống.' : err.message,
  });
});

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  try {
    await initDatabase();
    console.log('Đã khởi tạo các bảng StudyMate.');
  } catch (err) {
    console.warn('Chưa thể khởi tạo bảng StudyMate khi khởi động.', err.code || err.message);
  }

  app.listen(PORT, () => {
    console.log(`Server chạy tại http://localhost:${PORT}`);
  });
}

if (require.main === module) {
  // Ghi vị trí lỗi mà không giữ tiến trình bị lỗi tiếp tục chạy.
  process.on('uncaughtExceptionMonitor', (err, origin) => {
    try {
      const frames = String(err?.stack || '').split('\n')
        .filter(line => /^\s+at /.test(line))
        .map(line => line.match(/([\w.-]+\.[cm]?js:\d+:\d+)\)?$/)?.[1])
        .filter(Boolean).slice(0, 6);
      const type = /^(Type|Range|Reference|Syntax|Aggregate)?Error$/.test(err?.name) ? err.name : 'Error';
      const entry = { time: new Date().toISOString(), origin, pid: process.pid, type, frames };
      fs.appendFileSync(path.join(__dirname, 'crash.log'), JSON.stringify(entry) + '\n');
    } catch {
      console.error('[Backend] Không thể ghi crash.log');
    }
  });

  if (!DEMO_AUTH_ENABLED && !process.env.JWT_SECRET?.trim()) {
    throw new Error('Cần cấu hình JWT_SECRET trong .env trước khi khởi động backend.');
  }
  startServer();
}

module.exports = app;
