const db = require('../config/db');

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/designs  →  save a custom design to the designs table
// Body: { title, image_url, description?, price? }
// Returns the created design_id so the frontend can add it to the cart
// ─────────────────────────────────────────────────────────────────────────────
const saveDesign = async (req, res) => {
  const user_id = req.user.id;
  const {
    title       = 'My Custom Design',
    image_url,
    description = '',
    price       = 699,
  } = req.body;

  console.log(`[DESIGNS] POST /api/designs  user_id=${user_id}  title="${title}"  image_url length=${image_url ? image_url.length : 0}`);

  if (!image_url) {
    console.warn('[DESIGNS] saveDesign: image_url is required');
    return res.status(400).json({ message: 'image_url is required' });
  }

  if (!title || typeof title !== 'string') {
    return res.status(400).json({ message: 'title is required' });
  }

  const parsedPrice = parseFloat(price);
  if (isNaN(parsedPrice) || parsedPrice < 0) {
    return res.status(400).json({ message: 'price must be a positive number' });
  }

  try {
    const [result] = await db.query(
      `INSERT INTO designs (creator_id, title, description, image_url, price)
       VALUES (?, ?, ?, ?, ?)`,
      [user_id, title.trim(), description || '', image_url, parsedPrice]
    );

    const design_id = result.insertId;
    console.log(`[DESIGNS] Design saved  design_id=${design_id}  user_id=${user_id}  title="${title}"`);

    res.status(201).json({
      message:   'Design saved successfully',
      design_id,
      title,
      image_url,
      price: parsedPrice,
    });
  } catch (err) {
    console.error('[DESIGNS] saveDesign error:', err.message);
    res.status(500).json({ message: 'Server error saving design', error: err.message });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/designs  →  get all designs created by the logged-in user
// ─────────────────────────────────────────────────────────────────────────────
const getUserDesigns = async (req, res) => {
  const user_id = req.user.id;
  console.log(`[DESIGNS] GET /api/designs  user_id=${user_id}`);

  try {
    const [rows] = await db.query(
      `SELECT id, title, description, image_url, price, is_public, created_at
       FROM designs
       WHERE creator_id = ?
       ORDER BY created_at DESC`,
      [user_id]
    );

    console.log(`[DESIGNS] Found ${rows.length} design(s) for user ${user_id}`);
    res.json(rows);
  } catch (err) {
    console.error('[DESIGNS] getUserDesigns error:', err.message);
    res.status(500).json({ message: 'Server error fetching designs', error: err.message });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/designs/:id  →  get a single design by id
// ─────────────────────────────────────────────────────────────────────────────
const getDesignById = async (req, res) => {
  const { id } = req.params;
  const user_id = req.user.id;
  console.log(`[DESIGNS] GET /api/designs/${id}  user_id=${user_id}`);

  try {
    const [rows] = await db.query(
      'SELECT id, creator_id, title, description, image_url, price, created_at FROM designs WHERE id = ?',
      [id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: `Design ${id} not found` });
    }
    res.json(rows[0]);
  } catch (err) {
    console.error('[DESIGNS] getDesignById error:', err.message);
    res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/designs/:id  →  permanently delete a design owned by the user
// ─────────────────────────────────────────────────────────────────────────────
const deleteDesign = async (req, res) => {
  const { id } = req.params;
  const user_id = req.user.id;
  console.log(`[DESIGNS] DELETE /api/designs/${id}  user_id=${user_id}`);

  try {
    // First verify the design exists and belongs to the requesting user
    const [rows] = await db.query(
      'SELECT id, creator_id FROM designs WHERE id = ?',
      [id]
    );

    if (rows.length === 0) {
      console.warn(`[DESIGNS] deleteDesign: design_id=${id} not found`);
      return res.status(404).json({ message: `Design ${id} not found` });
    }

    if (rows[0].creator_id !== user_id) {
      console.warn(`[DESIGNS] deleteDesign: user_id=${user_id} attempted to delete design owned by creator_id=${rows[0].creator_id}`);
      return res.status(403).json({ message: 'Not authorized to delete this design' });
    }

    const [orderItemRows] = await db.query(
      'SELECT id FROM order_items WHERE design_id = ? LIMIT 1',
      [id]
    );
    if (orderItemRows.length > 0) {
      console.warn(`[DESIGNS] deleteDesign: design_id=${id} is referenced by existing orders`);
      return res.status(409).json({
        message: 'This design has already been purchased and cannot be deleted because orders depend on it.',
      });
    }

    // Remove from cart rows referencing this design (avoid FK orphans)
    await db.query('DELETE FROM cart WHERE design_id = ?', [id]);

    // Delete the design itself
    await db.query('DELETE FROM designs WHERE id = ?', [id]);

    console.log(`[DESIGNS] Design deleted  design_id=${id}  user_id=${user_id}`);
    res.status(200).json({ message: 'Design deleted successfully', design_id: id });
  } catch (err) {
    console.error('[DESIGNS] deleteDesign error:', err.message);
    res.status(500).json({ message: 'Server error deleting design', error: err.message });
  }
};

module.exports = { saveDesign, getUserDesigns, getDesignById, deleteDesign };
