-- =====================================================================
-- AI Learning App - Database Schema (MySQL 8+)
-- Lưu ý:
-- - Trên máy local: bỏ comment 2 dòng USE bên dưới nếu muốn dùng ai_learning_db
-- - Trên Aiven MySQL: chọn sẵn database `defaultdb` (không cần tạo mới DB)
-- =====================================================================

-- CREATE DATABASE IF NOT EXISTS ai_learning_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- USE ai_learning_db;

-- 1. Bảng người dùng (tương thích để tích hợp với Module Xác thực của Thành viên 1)
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(191) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NULL,
  role ENUM('student', 'teacher', 'admin') NOT NULL DEFAULT 'student',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Bảng tài liệu cá nhân (Module Thành viên 2)
CREATE TABLE IF NOT EXISTS documents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(255) NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  file_type ENUM('pdf', 'docx', 'txt') NOT NULL,
  mime_type VARCHAR(150) NOT NULL,
  file_size INT UNSIGNED NOT NULL,
  extracted_text LONGTEXT NULL,
  char_count INT UNSIGNED NOT NULL DEFAULT 0,
  word_count INT UNSIGNED NOT NULL DEFAULT 0,
  page_count INT UNSIGNED NULL,
  summary_text LONGTEXT NULL,
  summary_level VARCHAR(30) NULL,
  summary_updated_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_documents_user_created (user_id, created_at DESC),
  INDEX idx_documents_user_type (user_id, file_type),
  CONSTRAINT fk_documents_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Bảng lịch sử tương tác AI theo tài liệu (Tóm tắt / Giải thích / Hỏi đáp)
CREATE TABLE IF NOT EXISTS document_ai_logs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  document_id INT NOT NULL,
  user_id INT NOT NULL,
  interaction_type ENUM('summary', 'explain', 'qa') NOT NULL,
  prompt_input TEXT NOT NULL,
  ai_response LONGTEXT NOT NULL,
  was_truncated TINYINT(1) NOT NULL DEFAULT 0,
  source_chars_sent INT UNSIGNED NOT NULL DEFAULT 0,
  masked_count INT UNSIGNED NOT NULL DEFAULT 0,
  model_name VARCHAR(80) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_ai_logs_doc_type (document_id, interaction_type, created_at DESC),
  INDEX idx_ai_logs_user (user_id),
  CONSTRAINT fk_ai_logs_document
    FOREIGN KEY (document_id) REFERENCES documents(id)
    ON DELETE CASCADE,
  CONSTRAINT fk_ai_logs_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS document_quizzes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  document_id INT NULL,
  topic VARCHAR(200),
  difficulty VARCHAR(20) NOT NULL,
  submitted_at DATETIME NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  questions JSON NOT NULL,
  answers JSON NULL,
  score INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
