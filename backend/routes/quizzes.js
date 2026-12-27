const router = require('express').Router();
const controller = require('../controllers/quiz');

router.post('/', controller.create);
router.get('/', controller.list);
router.get('/stats', controller.stats);
router.get('/:quizId', controller.get);
router.delete('/:quizId', controller.remove);
router.post('/:quizId/submit', controller.submit);

module.exports = router;
