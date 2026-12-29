const db = require('../db');

async function list(ownerId) {
  const [rows] = await db.query(
    'SELECT id, title, created_at FROM notebooks WHERE owner_id = ? AND deleted_at IS NULL ORDER BY created_at DESC',
    [ownerId]
  );
  return rows;
}

async function requireOwner(id, ownerId) {
  const [rows] = await db.query(
    'SELECT id FROM notebooks WHERE id = ? AND owner_id = ? AND deleted_at IS NULL',
    [id, ownerId]
  );
  if (!rows.length) {
    throw Object.assign(new Error('Không tìm thấy sổ ghi chú.'), { statusCode: 404 });
  }
}

async function create(ownerId, title) {
  const [result] = await db.query('INSERT INTO notebooks (owner_id, title) VALUES (?, ?)', [ownerId, title]);
  return result.insertId;
}

async function rename(id, ownerId, title) {
  await db.query('UPDATE notebooks SET title = ? WHERE id = ? AND owner_id = ?', [title, id, ownerId]);
}

async function listNotes(id, userId) {
  const [rows] = await db.query(
    'SELECT id, title, content FROM notes WHERE notebook_id = ? AND user_id = ? ORDER BY id DESC', [id, userId]
  );
  return rows;
}

async function createNote(id, userId, title, content) {
  const [result] = await db.query(
    'INSERT INTO notes (notebook_id, user_id, title, content) VALUES (?, ?, ?, ?)', [id, userId, title, content]
  );
  return result.insertId;
}

module.exports = { list, requireOwner, create, rename, listNotes, createNote };
