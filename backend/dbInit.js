const fs = require('fs');
const path = require('path');
const db = require('./db');
const { UPLOAD_DIR, DEMO_AUTH_ENABLED, DEMO_USERS } = require('./config/constants');

// schema.sql chỉ chứa CREATE TABLE, mỗi lệnh kết thúc bằng dấu ; ở cuối dòng.
// Gửi từng lệnh riêng để không phải bật multipleStatements cho các API.
function readSchema() {
  const sql = fs.readFileSync(path.resolve(__dirname, '../database/schema.sql'), 'utf8');
  return sql.replace(/^\s*--.*$/gm, '').split(/;\s*$/m).filter(s => s.trim()).map(statement => {
    const match = statement.trim().match(/^CREATE TABLE IF NOT EXISTS (\w+)\s*\(/i);
    if (!match) throw new Error('Lệnh không hợp lệ trong database/schema.sql');
    return { table: match[1], statement };
  });
}

// CREATE TABLE IF NOT EXISTS không tự bổ sung cột cho ba bảng của bản cũ.
async function upgradeLegacyTables(columns) {
  const additions = {
    users: {
      is_active: 'BOOLEAN NOT NULL DEFAULT TRUE',
      token_version: 'INT UNSIGNED NOT NULL DEFAULT 0',
    },
    documents: { notebook_id: 'INT NULL', status: "VARCHAR(30) NOT NULL DEFAULT 'ready'" },
    document_ai_logs: {
      status: "VARCHAR(30) NOT NULL DEFAULT 'success'",
      input_tokens: 'INT UNSIGNED NULL',
      output_tokens: 'INT UNSIGNED NULL',
      duration_ms: 'INT UNSIGNED NULL',
      error_message: 'TEXT NULL',
    },
  };
  for (const [table, fields] of Object.entries(additions)) {
    if (!columns.has(table)) continue;
    for (const [name, type] of Object.entries(fields)) {
      if (!columns.get(table).has(name)) {
        await db.query(`ALTER TABLE ?? ADD COLUMN ?? ${type}`, [table, name]);
      }
    }
  }
  if (!columns.has('documents')) return;
  const [keys] = await db.query(`
    SELECT 1 FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'documents'
      AND COLUMN_NAME = 'notebook_id' AND REFERENCED_TABLE_NAME = 'notebooks'
      AND REFERENCED_COLUMN_NAME = 'id'
  `);
  if (!keys.length) {
    await db.query(`ALTER TABLE documents ADD CONSTRAINT fk_documents_notebook
      FOREIGN KEY (notebook_id) REFERENCES notebooks(id) ON DELETE SET NULL`);
  }
}

async function initDatabase() {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const { DB_HOST, DB_USER, DB_NAME } = process.env;
  if (!DB_HOST || !DB_USER || !DB_NAME || /^(mysql|sys|information_schema|performance_schema)$/i.test(DB_NAME)) {
    throw new Error('Kiểm tra DB_HOST, DB_USER và DB_NAME của ứng dụng trong .env');
  }

  const schema = readSchema();
  const [rows] = await db.query(`
    SELECT TABLE_NAME AS tbl, COLUMN_NAME AS col FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN (?)
  `, [schema.map(item => item.table)]);
  const columns = new Map();
  for (const { tbl, col } of rows) {
    if (!columns.has(tbl)) columns.set(tbl, new Set());
    columns.get(tbl).add(col);
  }

  for (const { table, statement } of schema) {
    if (!columns.has(table)) await db.query(statement);
  }
  await upgradeLegacyTables(columns);

  // Seed 2 tài khoản demo để kiểm thử phân quyền truy cập tài liệu (chỉ khi bật DEMO_AUTH)
  if (DEMO_AUTH_ENABLED) {
    for (const demo of DEMO_USERS) {
      await db.query(
        `INSERT INTO users (id, full_name, email, role)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE id = id`,
        [demo.id, demo.fullName, demo.email, demo.role]
      );
    }
  }
}

if (require.main === module) {
  initDatabase()
    .then(() => console.log('Đã khởi tạo các bảng StudyMate.'))
    .catch(err => {
      console.error('Không thể khởi tạo cơ sở dữ liệu.', err.code || err.message);
      process.exitCode = 1;
    })
    .finally(() => db.end());
}

module.exports = { initDatabase };
