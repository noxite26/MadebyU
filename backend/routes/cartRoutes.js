const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  getCartItems,
  addCartItem,
  updateCartItem,
  removeCartItem,
  clearCart,
} = require('../controllers/cartController');

// All cart routes require a logged-in user
router.use(protect);

router.get('/', getCartItems);           // GET  /api/cart
router.post('/', addCartItem);           // POST /api/cart
router.put('/:id', updateCartItem);      // PUT  /api/cart/:id
router.delete('/:id', removeCartItem);   // DELETE /api/cart/:id
router.delete('/', clearCart);           // DELETE /api/cart  (clear whole cart)

module.exports = router;
