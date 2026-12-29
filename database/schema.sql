-- StudyMate AI | TiDB Cloud và MySQL 8+
-- Chọn database trước khi chạy thủ công. Backend chọn DB_NAME trong .env.
-- Chỉ tạo bảng còn thiếu, theo thứ tự bảng cha trước bảng con.

-- 01. Tài khoản
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(191) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NULL,
  role ENUM('student', 'teacher', 'admin') NOT NULL DEFAULT 'student',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 02. Sổ học tập
CREATE TABLE IF NOT EXISTS notebooks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  owner_id INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  visibility ENUM('private', 'shared', 'public') NOT NULL DEFAULT 'private',
  deleted_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_notebooks_owner (owner_id, deleted_at),
  CONSTRAINT fk_notebooks_owner FOREIGN KEY (owner_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 03. Thành viên của sổ
CREATE TABLE IF NOT EXISTS notebook_members (
  notebook_id INT NOT NULL,
  user_id INT NOT NULL,
  permission ENUM('viewer', 'editor') NOT NULL DEFAULT 'viewer',
  last_opened_at DATETIME NULL,
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  PRIMARY KEY (notebook_id, user_id),
  INDEX idx_members_user (user_id, last_opened_at),
  CONSTRAINT fk_members_notebook FOREIGN KEY (notebook_id) REFERENCES notebooks(id) ON DELETE CASCADE,
  CONSTRAINT fk_members_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 04. Tài liệu cá nhân hoặc tài liệu đã gán vào sổ
CREATE TABLE IF NOT EXISTS documents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  notebook_id INT NULL,
  title VARCHAR(255) NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(255) NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  file_type ENUM('pdf', 'docx', 'txt') NOT NULL,
  mime_type VARCHAR(150) NOT NULL,
  file_size INT UNSIGNED NOT NULL,
  extracted_text LONGTEXT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'ready',
  char_count INT UNSIGNED NOT NULL DEFAULT 0,
  word_count INT UNSIGNED NOT NULL DEFAULT 0,
  page_count INT UNSIGNED NULL,
  summary_text LONGTEXT NULL,
  summary_level VARCHAR(30) NULL,
  summary_updated_at DATETIME NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_documents_user_created (user_id, created_at),
  INDEX idx_documents_user_type (user_id, file_type),
  INDEX idx_documents_notebook (notebook_id, created_at),
  CONSTRAINT fk_documents_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_documents_notebook FOREIGN KEY (notebook_id) REFERENCES notebooks(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 05. Nhật ký xử lý tài liệu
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
  status VARCHAR(30) NOT NULL DEFAULT 'success',
  input_tokens INT UNSIGNED NULL,
  output_tokens INT UNSIGNED NULL,
  duration_ms INT UNSIGNED NULL,
  error_message TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_ai_logs_doc_type (document_id, interaction_type, created_at),
  INDEX idx_ai_logs_user (user_id),
  CONSTRAINT fk_ai_logs_document FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
  CONSTRAINT fk_ai_logs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 06. Hội thoại trong sổ
CREATE TABLE IF NOT EXISTS chat_sessions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  notebook_id INT NOT NULL,
  user_id INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_chat_notebook (notebook_id, user_id, updated_at),
  INDEX idx_chat_user (user_id),
  CONSTRAINT fk_chat_notebook FOREIGN KEY (notebook_id) REFERENCES notebooks(id) ON DELETE CASCADE,
  CONSTRAINT fk_chat_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 07. Tin nhắn
CREATE TABLE IF NOT EXISTS messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  session_id INT NOT NULL,
  role ENUM('user', 'assistant', 'system') NOT NULL,
  content LONGTEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_messages_session (session_id, created_at, id),
  CONSTRAINT fk_messages_session FOREIGN KEY (session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 08. Các nguồn được trích dẫn trong một tin nhắn
CREATE TABLE IF NOT EXISTS message_sources (
  id INT AUTO_INCREMENT PRIMARY KEY,
  message_id INT NOT NULL,
  document_id INT NOT NULL,
  citation_index INT UNSIGNED NOT NULL,
  page_number INT UNSIGNED NULL,
  start_seconds INT UNSIGNED NULL,
  UNIQUE KEY uq_message_citation (message_id, citation_index),
  INDEX idx_sources_document (document_id),
  CONSTRAINT fk_sources_message FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE,
  CONSTRAINT fk_sources_document FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 09. Ghi chú vẫn giữ nội dung nếu tin nhắn gốc bị xóa
CREATE TABLE IF NOT EXISTS notes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  notebook_id INT NOT NULL,
  user_id INT NOT NULL,
  message_id INT NULL,
  title VARCHAR(255) NOT NULL,
  content LONGTEXT NOT NULL,
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_notes_notebook (notebook_id, is_pinned, updated_at),
  INDEX idx_notes_user (user_id),
  INDEX idx_notes_message (message_id),
  CONSTRAINT fk_notes_notebook FOREIGN KEY (notebook_id) REFERENCES notebooks(id) ON DELETE CASCADE,
  CONSTRAINT fk_notes_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_notes_message FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Nội dung do AI tạo
CREATE TABLE IF NOT EXISTS ai_contents (
  id INT AUTO_INCREMENT PRIMARY KEY,
  notebook_id INT NOT NULL,
  created_by INT NOT NULL,
  content_type VARCHAR(50) NOT NULL,
  content LONGTEXT NULL,
  data_json JSON NULL,
  file_url VARCHAR(2048) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_contents_notebook (notebook_id, content_type),
  INDEX idx_contents_creator (created_by),
  CONSTRAINT fk_contents_notebook FOREIGN KEY (notebook_id) REFERENCES notebooks(id) ON DELETE CASCADE,
  CONSTRAINT fk_contents_creator FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Bộ thẻ
CREATE TABLE IF NOT EXISTS flashcard_sets (
  id INT AUTO_INCREMENT PRIMARY KEY,
  notebook_id INT NOT NULL,
  created_by INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_sets_notebook (notebook_id),
  INDEX idx_sets_creator (created_by),
  CONSTRAINT fk_sets_notebook FOREIGN KEY (notebook_id) REFERENCES notebooks(id) ON DELETE CASCADE,
  CONSTRAINT fk_sets_creator FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Thẻ học
CREATE TABLE IF NOT EXISTS flashcards (
  id INT AUTO_INCREMENT PRIMARY KEY,
  set_id INT NOT NULL,
  front_content TEXT NOT NULL,
  back_content TEXT NOT NULL,
  difficulty ENUM('easy', 'medium', 'hard') NOT NULL DEFAULT 'medium',
  INDEX idx_flashcards_set (set_id),
  CONSTRAINT fk_flashcards_set FOREIGN KEY (set_id) REFERENCES flashcard_sets(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Tiến độ ôn tập của từng người
CREATE TABLE IF NOT EXISTS flashcard_progress (
  user_id INT NOT NULL,
  flashcard_id INT NOT NULL,
  status VARCHAR(30) NOT NULL DEFAULT 'new',
  review_count INT UNSIGNED NOT NULL DEFAULT 0,
  correct_count INT UNSIGNED NOT NULL DEFAULT 0,
  next_review_at DATETIME NULL,
  PRIMARY KEY (user_id, flashcard_id),
  INDEX idx_progress_card (flashcard_id),
  INDEX idx_progress_review (user_id, next_review_at),
  CONSTRAINT fk_progress_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_progress_card FOREIGN KEY (flashcard_id) REFERENCES flashcards(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 14. Đề kiểm tra
CREATE TABLE IF NOT EXISTS quizzes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  notebook_id INT NOT NULL,
  created_by INT NOT NULL,
  title VARCHAR(255) NOT NULL,
  difficulty ENUM('easy', 'medium', 'hard') NOT NULL DEFAULT 'medium',
  time_limit_seconds INT UNSIGNED NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_quizzes_notebook (notebook_id),
  INDEX idx_quizzes_creator (created_by),
  CONSTRAINT fk_quizzes_notebook FOREIGN KEY (notebook_id) REFERENCES notebooks(id) ON DELETE CASCADE,
  CONSTRAINT fk_quizzes_creator FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. Câu hỏi
CREATE TABLE IF NOT EXISTS questions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  quiz_id INT NOT NULL,
  question_text TEXT NOT NULL,
  question_type ENUM('single_choice', 'multiple_choice') NOT NULL DEFAULT 'single_choice',
  points DECIMAL(8,2) NOT NULL DEFAULT 1,
  `position` INT UNSIGNED NOT NULL,
  explanation TEXT NULL,
  UNIQUE KEY uq_question_quiz (quiz_id, id),
  UNIQUE KEY uq_question_position (quiz_id, `position`),
  CONSTRAINT fk_questions_quiz FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 16. Phương án của câu hỏi
CREATE TABLE IF NOT EXISTS question_options (
  id INT AUTO_INCREMENT PRIMARY KEY,
  question_id INT NOT NULL,
  option_text TEXT NOT NULL,
  is_correct BOOLEAN NOT NULL DEFAULT FALSE,
  `position` INT UNSIGNED NOT NULL,
  UNIQUE KEY uq_option_question (question_id, id),
  UNIQUE KEY uq_option_position (question_id, `position`),
  CONSTRAINT fk_options_question FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 17. Lượt làm bài
CREATE TABLE IF NOT EXISTS quiz_attempts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  quiz_id INT NOT NULL,
  user_id INT NOT NULL,
  score DECIMAL(10,2) NULL,
  total_points DECIMAL(10,2) NULL,
  started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at DATETIME NULL,
  UNIQUE KEY uq_attempt_quiz (quiz_id, id),
  INDEX idx_attempts_user (user_id, quiz_id, started_at),
  CONSTRAINT fk_attempts_quiz FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE,
  CONSTRAINT fk_attempts_user FOREIGN KEY (user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 18. Mỗi phương án đã chọn là một dòng. Ba khóa ghép giữ đúng đề và câu hỏi.
CREATE TABLE IF NOT EXISTS quiz_answers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  quiz_id INT NOT NULL,
  attempt_id INT NOT NULL,
  question_id INT NOT NULL,
  option_id INT NOT NULL,
  is_correct BOOLEAN NULL,
  UNIQUE KEY uq_selected_option (attempt_id, question_id, option_id),
  INDEX idx_answers_attempt (quiz_id, attempt_id),
  INDEX idx_answers_question (quiz_id, question_id),
  INDEX idx_answers_option (question_id, option_id),
  CONSTRAINT fk_answers_attempt FOREIGN KEY (quiz_id, attempt_id) REFERENCES quiz_attempts(quiz_id, id) ON DELETE CASCADE,
  CONSTRAINT fk_answers_question FOREIGN KEY (quiz_id, question_id) REFERENCES questions(quiz_id, id) ON DELETE CASCADE,
  CONSTRAINT fk_answers_option FOREIGN KEY (question_id, option_id) REFERENCES question_options(question_id, id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 19. Phiên học chưa kết thúc có thời lượng NULL
CREATE TABLE IF NOT EXISTS study_sessions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  notebook_id INT NOT NULL,
  activity_type VARCHAR(50) NOT NULL,
  started_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ended_at DATETIME NULL,
  duration_seconds BIGINT GENERATED ALWAYS AS (TIMESTAMPDIFF(SECOND, started_at, ended_at)) STORED,
  INDEX idx_study_user (user_id, started_at),
  INDEX idx_study_notebook (notebook_id, started_at),
  CONSTRAINT fk_study_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_study_notebook FOREIGN KEY (notebook_id) REFERENCES notebooks(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 20. Bài trắc nghiệm cá nhân từ tài liệu hoặc chủ đề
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
