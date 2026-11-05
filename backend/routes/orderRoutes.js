const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const { createOrder, getOrders } = require('../controllers/orderController');

router.use(protect);

router.post('/', createOrder);   // POST /api/orders  — checkout
router.get('/', getOrders);      // GET  /api/orders  — order history

module.exports = router;
