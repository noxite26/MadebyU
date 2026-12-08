const assert = require('node:assert/strict');
const { afterEach, beforeEach, test } = require('node:test');

const db = require('../config/db');
const { updateCartItem } = require('../controllers/cartController');

let originalQuery;
let queryCalls;

function createResponse() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

async function updateQuantity(quantity) {
  const req = {
    params: { id: 'cart-item-1' },
    body: { quantity },
    user: { id: 'user-1' },
  };
  const res = createResponse();

  await updateCartItem(req, res);
  return res;
}

beforeEach(() => {
  originalQuery = db.query;
  queryCalls = [];
  db.query = async (sql, params) => {
    queryCalls.push({ sql, params });
    return [{ affectedRows: 1 }, []];
  };
});

afterEach(() => {
  db.query = originalQuery;
});

test('rejects decimal quantity with HTTP 400', async () => {
  const res = await updateQuantity(1.5);

  assert.equal(res.statusCode, 400);
  assert.deepEqual(res.body, { message: 'quantity must be >= 0' });
  assert.equal(queryCalls.length, 0);
});

test('rejects malformed quantity with HTTP 400', async () => {
  const res = await updateQuantity('2abc');

  assert.equal(res.statusCode, 400);
  assert.deepEqual(res.body, { message: 'quantity must be >= 0' });
  assert.equal(queryCalls.length, 0);
});

test('accepts a valid integer quantity', async () => {
  const res = await updateQuantity(2);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { message: 'Cart item updated', quantity: 2 });
  assert.deepEqual(queryCalls, [{
    sql: 'UPDATE cart SET quantity = ? WHERE id = ? AND user_id = ?',
    params: [2, 'cart-item-1', 'user-1'],
  }]);
});

test('deletes the cart item when quantity is zero', async () => {
  const res = await updateQuantity(0);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, { message: 'Item removed (qty = 0)' });
  assert.deepEqual(queryCalls, [{
    sql: 'DELETE FROM cart WHERE id = ? AND user_id = ?',
    params: ['cart-item-1', 'user-1'],
  }]);
});
