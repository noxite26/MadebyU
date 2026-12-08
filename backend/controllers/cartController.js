const db = require('../config/db');
const {
  isCommunityRef,
  normalizeOptionalString,
  resolveCommunityDesignLink,
  resolveCustomDesignLink,
} = require('../utils/designLinking');

function inferRequestedSourceType(sourceType, guestDesignRef) {
  if (sourceType === 'community' || sourceType === 'custom') {
    return sourceType;
  }
  return isCommunityRef(guestDesignRef) ? 'community' : 'custom';
}

function parseCartQuantity(quantity) {
  const isWholeQuantity =
    (typeof quantity === 'number' && Number.isSafeInteger(quantity)) ||
    (typeof quantity === 'string' && /^\d+$/.test(quantity));
  const parsedQty = isWholeQuantity ? Number(quantity) : NaN;

  if (!Number.isSafeInteger(parsedQty) || parsedQty < 0) {
    return null;
  }
  return parsedQty;
}

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/cart  →  all cart rows for the logged-in user
// ─────────────────────────────────────────────────────────────────────────────
const getCartItems = async (req, res) => {
  const user_id = req.user.id;
  console.log(`[CART] GET /api/cart  user_id=${user_id}`);
  try {
    const [rows] = await db.query(
      `SELECT
         c.id,
         c.design_id,
         c.guest_design_ref,
         c.source_type,
         c.title,
         c.image_url,
         c.size,
         c.quantity,
         c.unit_price,
         c.created_at
       FROM cart c
       WHERE c.user_id = ?
       ORDER BY c.created_at DESC`,
      [user_id]
    );

    for (const row of rows) {
      const sourceType = inferRequestedSourceType(row.source_type, row.guest_design_ref);
      if (sourceType !== 'community' || row.design_id) {
        continue;
      }

      const resolvedDesign = await resolveCommunityDesignLink({
        designId: row.design_id,
        guestDesignRef: row.guest_design_ref,
        title: row.title,
        imageUrl: row.image_url,
        unitPrice: row.unit_price,
      });

      if (!resolvedDesign.ok) {
        continue;
      }

      await db.query(
        'UPDATE cart SET design_id = ?, guest_design_ref = ?, source_type = ? WHERE id = ?',
        [resolvedDesign.designId, resolvedDesign.guestDesignRef, 'community', row.id]
      );

      row.design_id = resolvedDesign.designId;
      row.guest_design_ref = resolvedDesign.guestDesignRef;
      row.source_type = 'community';
    }

    console.log(`[CART] Fetched ${rows.length} rows for user ${user_id}`);
    res.json(rows);
  } catch (err) {
    console.error('[CART] getCartItems error:', err);
    res.status(500).json({ message: 'Server error fetching cart', error: err.message });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/cart  →  add or upsert a cart item
// Body (real DB design): { design_id, title, image_url, size, quantity, unit_price }
// Body (community item): { guest_design_ref, title, image_url, size, quantity, unit_price }
// ─────────────────────────────────────────────────────────────────────────────
const addCartItem = async (req, res) => {
  const {
    design_id: rawDesignId = null,
    title = 'Design',
    image_url = null,
    size = 'M',
    quantity = 1,
    unit_price = 699,
  } = req.body;

  // guest_design_ref: frontend may pass it (e.g. "ext_3" for community items).
  // For custom designs, this is metadata only; the canonical identity is designs.id.
  const requestedGuestDesignRef = normalizeOptionalString(req.body.guest_design_ref);
  const requestedSourceType = inferRequestedSourceType(req.body.source_type, requestedGuestDesignRef);

  const user_id = req.user.id;

  console.log('[CART] POST /api/cart  body:', {
    user_id,
    design_id: rawDesignId,
    guest_design_ref: requestedGuestDesignRef,
    title,
    size,
    quantity,
    unit_price,
  });

  // Must supply either design_id or guest_design_ref
  if (!rawDesignId && !requestedGuestDesignRef) {
    console.warn('[CART] addCartItem: neither design_id nor guest_design_ref supplied');
    return res.status(400).json({ message: 'Either design_id or guest_design_ref is required' });
  }

  const parsedQty = parseInt(quantity, 10);
  if (isNaN(parsedQty) || parsedQty < 1) {
    return res.status(400).json({ message: 'quantity must be a positive integer' });
  }
  const parsedPrice = parseFloat(unit_price);
  if (isNaN(parsedPrice) || parsedPrice < 0) {
    return res.status(400).json({ message: 'unit_price must be a positive number' });
  }

  try {
    let design_id = null;
    let guest_design_ref = requestedGuestDesignRef;
    const source_type = requestedSourceType;

    if (source_type === 'community') {
      const resolvedDesign = await resolveCommunityDesignLink({
        designId: rawDesignId,
        guestDesignRef: requestedGuestDesignRef,
        title,
        imageUrl: image_url,
        unitPrice: parsedPrice,
      });

      if (!resolvedDesign.ok) {
        const status = resolvedDesign.reason === 'not_found' ? 404 : 400;
        console.warn(`[CART] addCartItem: community design resolution failed (${resolvedDesign.reason})`);
        return res.status(status).json({ message: resolvedDesign.message });
      }

      design_id = resolvedDesign.designId;
      guest_design_ref = resolvedDesign.guestDesignRef;
      console.log(`[CART] Community design resolved from DB: design_id=${design_id}`);
    } else {
      const resolvedDesign = await resolveCustomDesignLink({
        requestUserId: user_id,
        designId: rawDesignId,
        guestDesignRef: requestedGuestDesignRef,
        title,
        imageUrl: image_url,
      });

      if (!resolvedDesign.ok) {
        const status =
          resolvedDesign.reason === 'not_found' ? 404 :
          resolvedDesign.reason === 'forbidden' ? 403 :
          400;
        console.warn(`[CART] addCartItem: custom design resolution failed (${resolvedDesign.reason})`);
        return res.status(status).json({ message: resolvedDesign.message });
      }

      design_id = resolvedDesign.designId;
      guest_design_ref = resolvedDesign.creatorUsername;

      if (resolvedDesign.recovered) {
        console.log(`[CART] Recovered custom design_id=${design_id} from saved design metadata`);
      }
    }

    console.log(`[CART] source_type='${source_type}'  design_id=${design_id}  guest_design_ref='${guest_design_ref}'`);

    let existingRow = null;
    if (design_id) {
      const [rows] = await db.query(
        'SELECT id, quantity FROM cart WHERE user_id = ? AND design_id = ? AND size = ?',
        [user_id, design_id, size]
      );
      existingRow = rows[0] || null;

      // Repair pre-fix rows that were keyed only by guest_design_ref and size.
      if (!existingRow && guest_design_ref) {
        const [legacyRows] = await db.query(
          'SELECT id, quantity FROM cart WHERE user_id = ? AND guest_design_ref = ? AND size = ?',
          [user_id, guest_design_ref, size]
        );
        existingRow = legacyRows[0] || null;
      }
    } else {
      const [rows] = await db.query(
        'SELECT id, quantity FROM cart WHERE user_id = ? AND guest_design_ref = ? AND size = ?',
        [user_id, guest_design_ref, size]
      );
      existingRow = rows[0] || null;
    }

    if (existingRow) {
      // Increment existing quantity
      const newQty = existingRow.quantity + parsedQty;
      console.log(`[CART] Incrementing row id=${existingRow.id}  newQty=${newQty}`);
      await db.query(
        'UPDATE cart SET design_id = ?, quantity = ?, title = ?, image_url = ?, unit_price = ?, guest_design_ref = ?, source_type = ? WHERE id = ?',
        [design_id, newQty, title, image_url, parsedPrice, guest_design_ref, source_type, existingRow.id]
      );
      const [updated] = await db.query('SELECT * FROM cart WHERE id = ?', [existingRow.id]);
      return res.status(200).json({ message: 'Cart item updated', item: updated[0] });
    }

    // Insert new row
    console.log(`[CART] Inserting new row  user_id=${user_id}  design_id=${design_id}  guest_design_ref=${guest_design_ref}  source_type=${source_type}  size=${size}`);
    const [result] = await db.query(
      `INSERT INTO cart (user_id, design_id, guest_design_ref, source_type, title, image_url, size, quantity, unit_price)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [user_id, design_id, guest_design_ref, source_type, title, image_url, size, parsedQty, parsedPrice]
    );

    console.log(`[CART] INSERT insertId=${result.insertId}  guest_design_ref='${guest_design_ref}'  source_type='${source_type}'`);
    const [newRow] = await db.query('SELECT * FROM cart WHERE id = ?', [result.insertId]);
    res.status(201).json({ message: 'Item added to cart', item: newRow[0] });
  } catch (err) {
    console.error('[CART] addCartItem error:', err);
    res.status(500).json({ message: 'Server error adding to cart', error: err.message });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// PUT /api/cart/:id  →  set quantity for a specific cart row
// Body: { quantity }
// ─────────────────────────────────────────────────────────────────────────────
const updateCartItem = async (req, res) => {
  const { id } = req.params;
  const { quantity } = req.body;
  const user_id = req.user.id;

  console.log(`[CART] PUT /api/cart/${id}  body:`, { quantity, user_id });
  const parsedQty = parseCartQuantity(quantity);
  if (parsedQty === null) {
    return res.status(400).json({ message: 'quantity must be >= 0' });
  }

  try {
    if (parsedQty === 0) {
      await db.query('DELETE FROM cart WHERE id = ? AND user_id = ?', [id, user_id]);
      console.log(`[CART] Removed cart row id=${id} (qty=0)`);
      return res.json({ message: 'Item removed (qty = 0)' });
    }
    const [result] = await db.query(
      'UPDATE cart SET quantity = ? WHERE id = ? AND user_id = ?',
      [parsedQty, id, user_id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Cart item not found' });
    }
    console.log(`[CART] Updated row id=${id}  qty=${parsedQty}`);
    res.json({ message: 'Cart item updated', quantity: parsedQty });
  } catch (err) {
    console.error('[CART] updateCartItem error:', err);
    res.status(500).json({ message: 'Server error updating cart', error: err.message });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/cart/:id  →  remove single row
// ─────────────────────────────────────────────────────────────────────────────
const removeCartItem = async (req, res) => {
  const { id } = req.params;
  const user_id = req.user.id;
  console.log(`[CART] DELETE /api/cart/${id}  user_id=${user_id}`);
  try {
    const [result] = await db.query(
      'DELETE FROM cart WHERE id = ? AND user_id = ?', [id, user_id]
    );
    if (result.affectedRows === 0) return res.status(404).json({ message: 'Cart item not found' });
    console.log(`[CART] Deleted row id=${id}`);
    res.json({ message: 'Item removed from cart' });
  } catch (err) {
    console.error('[CART] removeCartItem error:', err);
    res.status(500).json({ message: 'Server error removing cart item', error: err.message });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/cart  →  clear entire cart for this user
// ─────────────────────────────────────────────────────────────────────────────
const clearCart = async (req, res) => {
  const user_id = req.user.id;
  console.log(`[CART] DELETE /api/cart (clear all)  user_id=${user_id}`);
  try {
    await db.query('DELETE FROM cart WHERE user_id = ?', [user_id]);
    res.json({ message: 'Cart cleared' });
  } catch (err) {
    console.error('[CART] clearCart error:', err);
    res.status(500).json({ message: 'Server error clearing cart', error: err.message });
  }
};

module.exports = { getCartItems, addCartItem, updateCartItem, removeCartItem, clearCart };
