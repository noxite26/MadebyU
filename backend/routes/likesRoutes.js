const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { toggleLike, getLikes } = require('../controllers/likesController');

router.use(protect);

router.post('/toggle', toggleLike);          // POST /api/likes/toggle
router.get('/:post_ref', getLikes);          // GET  /api/likes/:post_ref

module.exports = router;
