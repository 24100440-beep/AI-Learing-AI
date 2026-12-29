const router = require('express').Router();
const { authenticate } = require('../middleware/auth');
const notebooks = require('../models/notebookModel');

function field(value, max) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw Object.assign(new Error('Tiêu đề hoặc nội dung không hợp lệ.'), { statusCode: 400 });
  }
  return value.trim();
}

router.use(authenticate);

router.get('/', async (req, res) => {
  res.json({ notebooks: await notebooks.list(req.user.id) });
});

router.post('/', async (req, res) => {
  const title = field(req.body?.title, 200);
  const id = await notebooks.create(req.user.id, title);
  res.status(201).json({ id, title });
});

router.use('/:id', async (req, res, next) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) return res.status(400).json({ error: 'Mã sổ không hợp lệ.' });
  await notebooks.requireOwner(id, req.user.id);
  req.notebookId = id;
  next();
});

router.patch('/:id', async (req, res) => {
  const title = field(req.body?.title, 200);
  await notebooks.rename(req.notebookId, req.user.id, title);
  res.json({ id: req.notebookId, title });
});

router.get('/:id/notes', async (req, res) => {
  res.json({ notes: await notebooks.listNotes(req.notebookId, req.user.id) });
});

router.post('/:id/notes', async (req, res) => {
  const title = field(req.body?.title, 200);
  const content = field(req.body?.content, 20000);
  const id = await notebooks.createNote(req.notebookId, req.user.id, title, content);
  res.status(201).json({ id, title, content });
});

module.exports = router;
