const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { saveDesign, getUserDesigns, getDesignById, deleteDesign } = require('../controllers/designController');

router.use(protect);

router.post('/',       saveDesign);     // POST   /api/designs      — save custom design
router.get('/',        getUserDesigns); // GET    /api/designs      — list user's designs
router.get('/:id',     getDesignById); // GET    /api/designs/:id  — single design
router.delete('/:id',  deleteDesign);  // DELETE /api/designs/:id  — delete own design

module.exports = router;

