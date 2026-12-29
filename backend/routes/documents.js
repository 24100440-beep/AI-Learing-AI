const express = require('express');
const fs = require('fs');
const path = require('path');
const db = require('../db');
const notebooks = require('../models/notebookModel');
const { authenticate, loadOwnedDocument } = require('../middleware/auth');
const {
  uploadSingleDocument,
  validateFileSignature,
  safeRemoveFile,
  getFileSizeErrorMessage,
} = require('../middleware/upload');
const { extractTextFromFile } = require('../services/textExtractor');
const {
  isGeminiConfigured,
  summarizeDocument,
  explainConcept,
  answerQuestionFromDocument,
} = require('../services/geminiService');
const {
  MAX_FILE_SIZE_MB,
  ALLOWED_EXTENSIONS,
  MAX_AI_INPUT_CHARS,
  MAX_EXPLAIN_INPUT_CHARS,
  MAX_QUESTION_CHARS,
  MAX_DOCUMENT_TITLE_CHARS,
  DEMO_AUTH_ENABLED,
  DEMO_USERS,
  GEMINI_MODEL,
  UPLOAD_DIR,
} = require('../config/constants');

const router = express.Router();

/**
 * Helper chuyển Multer error thành HTTP response rõ ràng bằng tiếng Việt.
 */
function handleUploadMiddleware(req, res, next) {
  uploadSingleDocument(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({ error: getFileSizeErrorMessage() });
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({ error: 'Chỉ được tải lên tối đa 1 tệp mỗi lần (field: file).' });
    }
    return res.status(err.statusCode || 400).json({ error: err.message || 'Lỗi tải tệp lên.' });
  });
}

/**
 * GET /api/documents/meta/config
 * Trả về cấu hình hiển thị cho Frontend (KHÔNG bao giờ trả API key hay thông tin mật).
 */
router.get('/meta/config', (_req, res) => {
  res.json({
    supportedExtensions: ALLOWED_EXTENSIONS,
    maxFileSizeMb: MAX_FILE_SIZE_MB,
    maxAiInputChars: MAX_AI_INPUT_CHARS,
    maxExplainInputChars: MAX_EXPLAIN_INPUT_CHARS,
    maxQuestionChars: MAX_QUESTION_CHARS,
    geminiConfigured: isGeminiConfigured(),
    geminiModel: GEMINI_MODEL,
    jwtConfigured: Boolean((process.env.JWT_SECRET || '').trim()),
    demoAuthEnabled: DEMO_AUTH_ENABLED,
    demoUsers: DEMO_AUTH_ENABLED ? DEMO_USERS : [],
  });
});

// Tất cả route phía dưới yêu cầu xác thực người dùng & kiểm tra quyền truy cập tài liệu
router.use(authenticate);
router.use('/quizzes', require('./quizzes'));

/**
 * GET /api/documents
 * Liệt kê tài liệu thuộc về người dùng hiện tại (hỗ trợ tìm kiếm, lọc loại tệp, sắp xếp).
 */
router.get('/', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const typeFilter = String(req.query.type || '').trim().toLowerCase();
    const sortKey = String(req.query.sort || 'newest').trim().toLowerCase();

    const conditions = ['user_id = ?'];
    const params = [req.user.id];

    if (search) {
      conditions.push('(title LIKE ? OR original_name LIKE ?)');
      const likeTerm = `%${search}%`;
      params.push(likeTerm, likeTerm);
    }

    if (['pdf', 'docx', 'txt'].includes(typeFilter)) {
      conditions.push('file_type = ?');
      params.push(typeFilter);
    }

    const orderByMap = {
      newest: 'created_at DESC',
      oldest: 'created_at ASC',
      name: 'title ASC',
      size: 'file_size DESC',
    };
    const orderBy = orderByMap[sortKey] || orderByMap.newest;

    const [rows] = await db.query(
      `SELECT id, notebook_id, title, original_name, file_type, mime_type, file_size,
              char_count, word_count, page_count,
              summary_level, summary_updated_at,
              (summary_text IS NOT NULL AND CHAR_LENGTH(summary_text) > 0) AS has_summary,
              LEFT(summary_text, 220) AS summary_preview,
              created_at, updated_at
       FROM documents
       WHERE ${conditions.join(' AND ')}
       ORDER BY ${orderBy}`,
      params
    );

    const [statsRows] = await db.query(
      `SELECT COUNT(*) AS total_documents,
              COALESCE(SUM(word_count), 0) AS total_words,
              COALESCE(SUM(file_size), 0) AS total_size,
              SUM(CASE WHEN summary_text IS NOT NULL AND CHAR_LENGTH(summary_text) > 0 THEN 1 ELSE 0 END) AS summarized_count
       FROM documents
       WHERE user_id = ?`,
      [req.user.id]
    );

    res.json({
      user: req.user,
      authMode: req.authMode,
      stats: {
        totalDocuments: Number(statsRows[0].total_documents || 0),
        totalWords: Number(statsRows[0].total_words || 0),
        totalSize: Number(statsRows[0].total_size || 0),
        summarizedCount: Number(statsRows[0].summarized_count || 0),
      },
      documents: rows.map((row) => ({
        ...row,
        has_summary: Boolean(row.has_summary),
      })),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/documents/upload
 * Tải tệp PDF/DOCX/TXT lên, kiểm tra hợp lệ + chữ ký tệp, trích xuất văn bản và lưu vào MySQL.
 */
router.post('/upload', handleUploadMiddleware, async (req, res, next) => {
  const uploadedFile = req.file;
  if (!uploadedFile) {
    return res.status(400).json({ error: 'Vui lòng chọn một tệp PDF, DOCX hoặc TXT để tải lên.' });
  }

  try {
    const notebookId = req.body.notebookId === undefined ? null : Number(req.body.notebookId);
    if (notebookId !== null) {
      if (!Number.isSafeInteger(notebookId) || notebookId <= 0) {
        throw Object.assign(new Error('Mã sổ không hợp lệ.'), { statusCode: 400 });
      }
      await notebooks.requireOwner(notebookId, req.user.id);
    }
    const fileType = uploadedFile.detectedFileType;
    const originalName = uploadedFile.decodedOriginalName || path.basename(uploadedFile.originalname);

    // Kiểm tra magic bytes chống giả mạo đuôi file
    await validateFileSignature(uploadedFile.path, fileType);

    // Trích xuất nội dung văn bản từ tệp
    const extracted = await extractTextFromFile(uploadedFile.path, fileType);

    // Xác định tiêu đề tài liệu (ưu tiên tiêu đề người dùng nhập, mặc định là tên tệp bỏ đuôi)
    const fallbackTitle = path.basename(originalName, path.extname(originalName)).trim() || originalName;
    const rawTitle = String(req.body.title || '').trim();
    const title = (rawTitle || fallbackTitle).slice(0, MAX_DOCUMENT_TITLE_CHARS);

    const [result] = await db.query(
      `INSERT INTO documents
        (user_id, title, original_name, stored_name, file_path, file_type, mime_type, file_size,
         extracted_text, char_count, word_count, page_count, notebook_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        title,
        originalName,
        uploadedFile.filename,
        uploadedFile.path,
        fileType,
        uploadedFile.mimetype || 'application/octet-stream',
        uploadedFile.size,
        extracted.text,
        extracted.charCount,
        extracted.wordCount,
        extracted.pageCount,
        notebookId,
      ]
    );

    res.status(201).json({
      message: 'Tải lên và trích xuất nội dung tài liệu thành công!',
      document: {
        id: result.insertId,
        notebook_id: notebookId,
        user_id: req.user.id,
        title,
        original_name: originalName,
        file_type: fileType,
        mime_type: uploadedFile.mimetype || 'application/octet-stream',
        file_size: uploadedFile.size,
        char_count: extracted.charCount,
        word_count: extracted.wordCount,
        page_count: extracted.pageCount,
        has_summary: false,
        summary_preview: null,
        created_at: new Date().toISOString(),
      },
    });
  } catch (err) {
    // Luôn dọn tệp trên đĩa nếu kiểm tra/trích xuất/lưu DB thất bại
    await safeRemoveFile(uploadedFile.path);
    next(err);
  }
});

/**
 * GET /api/documents/:id
 * Xem chi tiết tài liệu (nội dung trích xuất, bản tóm tắt hiện tại và lịch sử AI).
 */
router.get('/:id', async (req, res, next) => {
  try {
    const doc = await loadOwnedDocument(req.params.id, req.user.id, { includeText: true });

    const [logs] = await db.query(
      `SELECT id, interaction_type, prompt_input, ai_response,
              was_truncated, source_chars_sent, masked_count, model_name, created_at
       FROM document_ai_logs
       WHERE document_id = ? AND user_id = ?
       ORDER BY created_at DESC
       LIMIT 60`,
      [doc.id, req.user.id]
    );

    res.json({
      document: {
        id: doc.id,
        title: doc.title,
        original_name: doc.original_name,
        file_type: doc.file_type,
        mime_type: doc.mime_type,
        file_size: doc.file_size,
        extracted_text: doc.extracted_text,
        char_count: doc.char_count,
        word_count: doc.word_count,
        page_count: doc.page_count,
        summary_text: doc.summary_text,
        summary_level: doc.summary_level,
        summary_updated_at: doc.summary_updated_at,
        created_at: doc.created_at,
        updated_at: doc.updated_at,
      },
      history: logs.map((log) => ({
        ...log,
        was_truncated: Boolean(log.was_truncated),
      })),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/documents/:id/download
 * Tải tệp gốc về máy (có kiểm tra quyền sở hữu và chống path traversal).
 */
router.get('/:id/download', async (req, res, next) => {
  try {
    const doc = await loadOwnedDocument(req.params.id, req.user.id, { includeText: false });

    const resolvedUploadDir = path.resolve(UPLOAD_DIR);
    const resolvedFilePath = path.resolve(doc.file_path);

    if (
      !resolvedFilePath.startsWith(resolvedUploadDir + path.sep) ||
      !fs.existsSync(resolvedFilePath)
    ) {
      return res.status(404).json({ error: 'Không tìm thấy tệp gốc trên máy chủ.' });
    }

    res.download(resolvedFilePath, doc.original_name);
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /api/documents/:id
 * Đổi tiêu đề tài liệu.
 */
router.patch('/:id', async (req, res, next) => {
  try {
    const doc = await loadOwnedDocument(req.params.id, req.user.id, { includeText: false });
    const newTitle = String(req.body.title || '').trim();

    if (!newTitle) {
      return res.status(400).json({ error: 'Tiêu đề tài liệu không được để trống.' });
    }
    if (newTitle.length > MAX_DOCUMENT_TITLE_CHARS) {
      return res
        .status(400)
        .json({ error: `Tiêu đề tối đa ${MAX_DOCUMENT_TITLE_CHARS} ký tự.` });
    }

    await db.query('UPDATE documents SET title = ? WHERE id = ? AND user_id = ?', [
      newTitle,
      doc.id,
      req.user.id,
    ]);

    res.json({
      message: 'Cập nhật tiêu đề thành công.',
      document: { id: doc.id, title: newTitle },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/documents/:id
 * Xóa tài liệu khỏi CSDL và xóa tệp vật lý trên máy chủ.
 */
router.delete('/:id', async (req, res, next) => {
  try {
    const doc = await loadOwnedDocument(req.params.id, req.user.id, { includeText: false });

    await db.query('DELETE FROM documents WHERE id = ? AND user_id = ?', [doc.id, req.user.id]);
    await safeRemoveFile(doc.file_path);

    res.json({
      message: 'Đã xóa tài liệu thành công.',
      deletedId: doc.id,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/documents/:id/summarize
 * Gọi Gemini AI để tóm tắt nội dung tài liệu (short | bullets | detailed).
 */
router.post('/:id/summarize', async (req, res, next) => {
  try {
    const doc = await loadOwnedDocument(req.params.id, req.user.id, { includeText: true });
    const requestedLevel = String(req.body?.level || 'bullets').toLowerCase();
    const level = ['short', 'bullets', 'detailed'].includes(requestedLevel)
      ? requestedLevel
      : 'bullets';

    if (!doc.extracted_text || !doc.extracted_text.trim()) {
      return res.status(400).json({ error: 'Tài liệu chưa có nội dung văn bản để tóm tắt.' });
    }

    const aiResult = await summarizeDocument({
      title: doc.title,
      text: doc.extracted_text,
      level,
    });

    await db.query(
      `UPDATE documents
       SET summary_text = ?, summary_level = ?, summary_updated_at = NOW()
       WHERE id = ? AND user_id = ?`,
      [aiResult.summary, aiResult.level, doc.id, req.user.id]
    );

    const levelLabels = {
      short: 'Tóm tắt ngắn gọn',
      bullets: 'Tóm tắt gạch đầu dòng',
      detailed: 'Tóm tắt chi tiết',
    };

    const [logResult] = await db.query(
      `INSERT INTO document_ai_logs
        (document_id, user_id, interaction_type, prompt_input, ai_response,
         was_truncated, source_chars_sent, masked_count, model_name)
       VALUES (?, ?, 'summary', ?, ?, ?, ?, ?, ?)`,
      [
        doc.id,
        req.user.id,
        levelLabels[aiResult.level],
        aiResult.summary,
        aiResult.wasTruncated ? 1 : 0,
        aiResult.sourceCharsSent,
        aiResult.maskedCount,
        aiResult.model,
      ]
    );

    res.json({
      id: logResult.insertId,
      summary: aiResult.summary,
      level: aiResult.level,
      wasTruncated: aiResult.wasTruncated,
      sourceCharsSent: aiResult.sourceCharsSent,
      totalChars: aiResult.totalChars,
      maskedCount: aiResult.maskedCount,
      maskedTypes: aiResult.maskedTypes,
      model: aiResult.model,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/documents/:id/explain
 * Giải thích một khái niệm hoặc đoạn nội dung khó hiểu bằng Gemini AI.
 */
router.post('/:id/explain', async (req, res, next) => {
  try {
    const doc = await loadOwnedDocument(req.params.id, req.user.id, { includeText: true });
    const selectedText = String(req.body?.selectedText || '').trim();
    const requestedMode = String(req.body?.mode || 'simple').toLowerCase();
    const mode = ['simple', 'example', 'academic'].includes(requestedMode)
      ? requestedMode
      : 'simple';

    if (selectedText.length < 2) {
      return res
        .status(400)
        .json({ error: 'Vui lòng nhập hoặc bôi đen ít nhất 2 ký tự cần giải thích.' });
    }
    if (selectedText.length > MAX_EXPLAIN_INPUT_CHARS) {
      return res.status(400).json({
        error: `Đoạn cần giải thích tối đa ${MAX_EXPLAIN_INPUT_CHARS.toLocaleString('vi-VN')} ký tự.`,
      });
    }

    const aiResult = await explainConcept({
      title: doc.title,
      documentText: doc.extracted_text || '',
      selectedText,
      mode,
    });

    const [logResult] = await db.query(
      `INSERT INTO document_ai_logs
        (document_id, user_id, interaction_type, prompt_input, ai_response,
         was_truncated, source_chars_sent, masked_count, model_name)
       VALUES (?, ?, 'explain', ?, ?, ?, ?, ?, ?)`,
      [
        doc.id,
        req.user.id,
        selectedText,
        aiResult.explanation,
        aiResult.wasTruncated ? 1 : 0,
        aiResult.sourceCharsSent,
        aiResult.maskedCount,
        aiResult.model,
      ]
    );

    res.json({
      id: logResult.insertId,
      selectedText,
      explanation: aiResult.explanation,
      mode: aiResult.mode,
      wasTruncated: aiResult.wasTruncated,
      sourceCharsSent: aiResult.sourceCharsSent,
      totalChars: aiResult.totalChars,
      maskedCount: aiResult.maskedCount,
      maskedTypes: aiResult.maskedTypes,
      model: aiResult.model,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/documents/:id/qa
 * Hỏi đáp dựa strictly trên nội dung tài liệu người dùng tải lên.
 */
router.post('/:id/qa', async (req, res, next) => {
  try {
    const doc = await loadOwnedDocument(req.params.id, req.user.id, { includeText: true });
    const question = String(req.body?.question || '').trim();

    if (question.length < 3) {
      return res.status(400).json({ error: 'Câu hỏi cần có ít nhất 3 ký tự.' });
    }
    if (question.length > MAX_QUESTION_CHARS) {
      return res.status(400).json({
        error: `Câu hỏi tối đa ${MAX_QUESTION_CHARS.toLocaleString('vi-VN')} ký tự.`,
      });
    }
    if (!doc.extracted_text || !doc.extracted_text.trim()) {
      return res.status(400).json({ error: 'Tài liệu chưa có nội dung văn bản để hỏi đáp.' });
    }

    const aiResult = await answerQuestionFromDocument({
      title: doc.title,
      documentText: doc.extracted_text,
      question,
    });

    const [logResult] = await db.query(
      `INSERT INTO document_ai_logs
        (document_id, user_id, interaction_type, prompt_input, ai_response,
         was_truncated, source_chars_sent, masked_count, model_name)
       VALUES (?, ?, 'qa', ?, ?, ?, ?, ?, ?)`,
      [
        doc.id,
        req.user.id,
        question,
        aiResult.answer,
        aiResult.wasTruncated ? 1 : 0,
        aiResult.sourceCharsSent,
        aiResult.maskedCount,
        aiResult.model,
      ]
    );

    res.json({
      id: logResult.insertId,
      question,
      answer: aiResult.answer,
      selectedChunksCount: aiResult.selectedChunksCount,
      totalChunksCount: aiResult.totalChunksCount,
      wasTruncated: aiResult.wasTruncated,
      sourceCharsSent: aiResult.sourceCharsSent,
      totalChars: aiResult.totalChars,
      maskedCount: aiResult.maskedCount,
      maskedTypes: aiResult.maskedTypes,
      model: aiResult.model,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/documents/:id/history
 * Lấy lịch sử tương tác AI theo tài liệu (tùy chọn lọc ?type=summary|explain|qa).
 */
router.get('/:id/history', async (req, res, next) => {
  try {
    const doc = await loadOwnedDocument(req.params.id, req.user.id, { includeText: false });
    const typeFilter = String(req.query.type || '').trim().toLowerCase();

    const conditions = ['document_id = ?', 'user_id = ?'];
    const params = [doc.id, req.user.id];

    if (['summary', 'explain', 'qa'].includes(typeFilter)) {
      conditions.push('interaction_type = ?');
      params.push(typeFilter);
    }

    const [logs] = await db.query(
      `SELECT id, interaction_type, prompt_input, ai_response,
              was_truncated, source_chars_sent, masked_count, model_name, created_at
       FROM document_ai_logs
       WHERE ${conditions.join(' AND ')}
       ORDER BY created_at DESC
       LIMIT 100`,
      params
    );

    res.json({
      history: logs.map((log) => ({
        ...log,
        was_truncated: Boolean(log.was_truncated),
      })),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/documents/:id/history/:logId
 * Xóa một mục lịch sử AI thuộc về tài liệu của người dùng hiện tại.
 */
router.delete('/:id/history/:logId', async (req, res, next) => {
  try {
    const doc = await loadOwnedDocument(req.params.id, req.user.id, { includeText: false });
    const logId = Number(req.params.logId);
    if (!Number.isInteger(logId) || logId <= 0) {
      return res.status(400).json({ error: 'Mã lịch sử không hợp lệ.' });
    }

    const [result] = await db.query(
      'DELETE FROM document_ai_logs WHERE id = ? AND document_id = ? AND user_id = ?',
      [logId, doc.id, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Không tìm thấy mục lịch sử cần xóa.' });
    }

    res.json({ message: 'Đã xóa mục lịch sử.', deletedLogId: logId });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
