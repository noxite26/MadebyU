const db = require('../config/db');
const {
  isCommunityRef,
  resolveCommunityDesignLink,
  resolveCustomDesignLink,
} = require('../utils/designLinking');

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/orders  →  create order from current cart snapshot, then clear cart
// ─────────────────────────────────────────────────────────────────────────────
const createOrder = async (req, res) => {
  const user_id = req.user.id;
  console.log(`[ORDERS] POST /api/orders  user_id=${user_id}`);

  let connection;

  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    const [cartItems] = await connection.query(
      'SELECT * FROM cart WHERE user_id = ? ORDER BY created_at ASC, id ASC',
      [user_id]
    );

    if (cartItems.length === 0) {
      await connection.rollback();
      console.warn(`[ORDERS] Cart is empty for user_id=${user_id}`);
      return res.status(400).json({ message: 'Cart is empty. Nothing to order.' });
    }

    const normalizedItems = [];

    for (const item of cartItems) {
      const source_type = (item.source_type === 'community' || isCommunityRef(item.guest_design_ref))
        ? 'community'
        : 'custom';

      if (source_type === 'community') {
        const resolvedDesign = await resolveCommunityDesignLink({
          executor: connection,
          designId: item.design_id,
          guestDesignRef: item.guest_design_ref,
          title: item.title,
          imageUrl: item.image_url,
          unitPrice: item.unit_price,
        });

        if (!resolvedDesign.ok) {
          await connection.rollback();
          console.warn(`[ORDERS] createOrder: community cart item ${item.id} lost design link (${resolvedDesign.reason})`);
          return res.status(400).json({
            message: `Community design "${item.title || 'Design'}" could not be linked to a database record.`,
          });
        }

        if (
          item.design_id !== resolvedDesign.designId ||
          item.guest_design_ref !== resolvedDesign.guestDesignRef ||
          item.source_type !== 'community'
        ) {
          await connection.query(
            'UPDATE cart SET design_id = ?, guest_design_ref = ?, source_type = ? WHERE id = ?',
            [resolvedDesign.designId, resolvedDesign.guestDesignRef, 'community', item.id]
          );
        }

        normalizedItems.push({
          ...item,
          design_id: resolvedDesign.designId,
          guest_design_ref: resolvedDesign.guestDesignRef,
          source_type: 'community',
        });
        continue;
      }

      const resolvedDesign = await resolveCustomDesignLink({
        executor: connection,
        requestUserId: user_id,
        designId: item.design_id,
        guestDesignRef: item.guest_design_ref,
        title: item.title,
        imageUrl: item.image_url,
      });

      if (!resolvedDesign.ok) {
        await connection.rollback();
        console.warn(`[ORDERS] createOrder: custom cart item ${item.id} lost design link (${resolvedDesign.reason})`);
        return res.status(400).json({
          message: `Custom design "${item.title || 'Design'}" must be saved again before checkout.`,
        });
      }

      if (
        item.design_id !== resolvedDesign.designId ||
        item.guest_design_ref !== resolvedDesign.creatorUsername ||
        item.source_type !== 'custom'
      ) {
        await connection.query(
          'UPDATE cart SET design_id = ?, guest_design_ref = ?, source_type = ? WHERE id = ?',
          [resolvedDesign.designId, resolvedDesign.creatorUsername, 'custom', item.id]
        );
      }

      normalizedItems.push({
        ...item,
        design_id: resolvedDesign.designId,
        guest_design_ref: resolvedDesign.creatorUsername,
        source_type: 'custom',
      });
    }

    const totalPrice = normalizedItems.reduce((sum, item) => {
      return sum + (parseFloat(item.unit_price) * parseInt(item.quantity, 10));
    }, 0);

    console.log(`[ORDERS] Creating order  items=${normalizedItems.length}  total=₹${totalPrice}`);

    const [orderResult] = await connection.query(
      'INSERT INTO orders (user_id, total_price, order_status) VALUES (?, ?, ?)',
      [user_id, totalPrice.toFixed(2), 'pending']
    );
    const order_id = orderResult.insertId;
    console.log(`[ORDERS] Order created  order_id=${order_id}`);

    for (const item of normalizedItems) {
      await connection.query(
        `INSERT INTO order_items
           (order_id, design_id, guest_design_ref, source_type, title, image_url, size, quantity, unit_price)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          order_id,
          item.design_id,
          item.guest_design_ref || null,
          item.source_type,
          item.title || 'Design',
          item.image_url || null,
          item.size || 'M',
          item.quantity,
          item.unit_price,
        ]
      );
    }
    console.log(`[ORDERS] Inserted ${normalizedItems.length} order_items`);

    await connection.query('DELETE FROM cart WHERE user_id = ?', [user_id]);
    await connection.commit();
    console.log(`[ORDERS] Cart cleared for user_id=${user_id}`);

    res.status(201).json({
      message: 'Order created successfully',
      order_id,
      total_price: totalPrice.toFixed(2),
      items: normalizedItems.length,
    });
  } catch (err) {
    if (connection) {
      await connection.rollback();
    }
    console.error('[ORDERS] createOrder error:', err);
    res.status(500).json({ message: 'Server error creating order', error: err.message });
  } finally {
    if (connection) {
      connection.release();
    }
  }
};


// ─────────────────────────────────────────────────────────────────────────────
// GET /api/orders  →  all orders for the logged-in user (newest first)
// ─────────────────────────────────────────────────────────────────────────────
const getOrders = async (req, res) => {
  const user_id = req.user.id;
  console.log(`[ORDERS] GET /api/orders  user_id=${user_id}`);

  try {
    const [orders] = await db.query(
      'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC',
      [user_id]
    );

    if (orders.length === 0) {
      return res.json([]);
    }

    const orderIds = orders.map(o => o.id);
    const [items] = await db.query(
      `SELECT * FROM order_items WHERE order_id IN (${orderIds.map(() => '?').join(',')})`,
      orderIds
    );

    const itemsByOrder = {};
    items.forEach(item => {
      if (!itemsByOrder[item.order_id]) itemsByOrder[item.order_id] = [];
      itemsByOrder[item.order_id].push(item);
    });

    const result = orders.map(order => ({
      ...order,
      items: itemsByOrder[order.id] || [],
    }));

    console.log(`[ORDERS] Returning ${result.length} orders for user ${user_id}`);
    res.json(result);
  } catch (err) {
    console.error('[ORDERS] getOrders error:', err);
    res.status(500).json({ message: 'Server error fetching orders', error: err.message });
  }
};

module.exports = { createOrder, getOrders };
