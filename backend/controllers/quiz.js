const db = require('../db');
const { loadOwnedDocument } = require('../middleware/auth');
const { generateQuiz, grade, levels } = require('../services/quiz');

const decode = value => typeof value === 'string' ? JSON.parse(value) : value;
const hideAnswers = questions => questions.map(({ question, options }) => ({ question, options }));
const missing = res => res.status(404).json({ error: 'Không tìm thấy bài.' });

exports.create = async (req, res) => {
  const { count = 5, difficulty = 'medium', documentId, topic } = req.body || {};
  if (![3, 5, 10].includes(count) || !levels.has(difficulty)) {
    return res.status(400).json({ error: 'Số câu hoặc độ khó không hợp lệ.' });
  }
  const subject = typeof topic === 'string' ? topic.trim() : '';
  if (documentId != null ? (topic != null || !Number.isSafeInteger(documentId)) :
    (subject.length < 2 || subject.length > 200)) {
    return res.status(400).json({ error: 'Chọn một tài liệu hoặc nhập chủ đề từ 2 đến 200 ký tự.' });
  }
  const doc = documentId == null ? null :
    await loadOwnedDocument(documentId, req.user.id, { includeText: true });
  const text = doc ? doc.extracted_text : subject;
  if (!text?.trim()) return res.status(400).json({ error: 'Tài liệu chưa có văn bản.' });
  const { questions, truncated } = await generateQuiz(text, count, difficulty, !doc);
  const [result] = await db.query(
    'INSERT INTO document_quizzes (user_id, document_id, topic, difficulty, questions) VALUES (?, ?, ?, ?, ?)',
    [req.user.id, doc?.id ?? null, subject || null, difficulty, JSON.stringify(questions)]);
  res.status(201).json({ id: result.insertId, truncated, questions: hideAnswers(questions) });
};

exports.list = async (req, res) => {
  const [rows] = await db.query(
    `SELECT q.id, q.created_at, q.submitted_at, q.score, q.difficulty,
      COALESCE(q.topic, d.title) AS title, JSON_LENGTH(q.questions) AS total
     FROM document_quizzes q LEFT JOIN documents d ON d.id=q.document_id
     WHERE q.user_id=? ORDER BY COALESCE(q.submitted_at,q.created_at) DESC, q.id DESC`,
    [req.user.id]);
  res.json(rows);
};

exports.stats = async (req, res) => {
  const [[stats]] = await db.query(
    `SELECT COUNT(*) AS total, COUNT(score) AS completed,
      COALESCE(SUM(score),0) AS correct,
      COALESCE(SUM(IF(score IS NULL,0,JSON_LENGTH(questions))),0) AS answered
     FROM document_quizzes WHERE user_id=?`, [req.user.id]);
  res.json(stats);
};

async function findQuiz(req) {
  if (!/^[1-9]\d*$/.test(req.params.quizId)) return null;
  const [[quiz]] = await db.query(
    'SELECT id, questions, answers, score FROM document_quizzes WHERE id=? AND user_id=?',
    [req.params.quizId, req.user.id]);
  return quiz;
}

exports.get = async (req, res) => {
  const quiz = await findQuiz(req);
  if (!quiz) return missing(res);
  const questions = decode(quiz.questions);
  res.json(quiz.score == null ? { id: quiz.id, questions: hideAnswers(questions) } :
    { ...quiz, questions, answers: decode(quiz.answers) });
};

exports.remove = async (req, res) => {
  if (!/^[1-9]\d*$/.test(req.params.quizId)) return missing(res);
  const [result] = await db.query('DELETE FROM document_quizzes WHERE id=? AND user_id=?',
    [req.params.quizId, req.user.id]);
  if (!result.affectedRows) return missing(res);
  res.json({ deleted: true });
};

exports.submit = async (req, res) => {
  const quiz = await findQuiz(req);
  if (!quiz) return missing(res);
  const answers = req.body?.answers;
  const questions = decode(quiz.questions);
  const score = grade(questions, answers);
  const [result] = await db.query(
    `UPDATE document_quizzes SET score=?, answers=?, submitted_at=NOW()
     WHERE id=? AND user_id=? AND score IS NULL`,
    [score, JSON.stringify(answers), quiz.id, req.user.id]);
  if (!result.affectedRows) return res.status(409).json({ error: 'Bài đã được chấm.' });
  res.json({ score, questions, answers });
};
