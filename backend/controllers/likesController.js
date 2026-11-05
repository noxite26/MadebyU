const db = require('../config/db');

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/likes/toggle  →  like or un-like a post/design
// Body: { post_ref }   e.g. "ext_3" or "community_post_7"
// ─────────────────────────────────────────────────────────────────────────────
const toggleLike = async (req, res) => {
  const { post_ref } = req.body;
  const user_id = req.user.id;

  console.log(`[LIKES] POST /api/likes/toggle  user_id=${user_id}  post_ref=${post_ref}`);

  if (!post_ref || typeof post_ref !== 'string' || !post_ref.trim()) {
    return res.status(400).json({ message: 'post_ref is required' });
  }

  try {
    // Check if like already exists
    const [existing] = await db.query(
      'SELECT id FROM likes WHERE user_id = ? AND post_ref = ?',
      [user_id, post_ref.trim()]
    );

    let liked;
    if (existing.length > 0) {
      // Un-like: remove the row
      await db.query('DELETE FROM likes WHERE user_id = ? AND post_ref = ?', [user_id, post_ref]);
      liked = false;
      console.log(`[LIKES] Removed like  user_id=${user_id}  post_ref=${post_ref}`);
    } else {
      // Like: insert a row
      await db.query(
        'INSERT INTO likes (user_id, post_ref) VALUES (?, ?)',
        [user_id, post_ref]
      );
      liked = true;
      console.log(`[LIKES] Added like  user_id=${user_id}  post_ref=${post_ref}`);
    }

    // Return updated count
    const [countRows] = await db.query(
      'SELECT COUNT(*) AS total FROM likes WHERE post_ref = ?',
      [post_ref]
    );
    const count = countRows[0].total;
    console.log(`[LIKES] New count for post_ref=${post_ref}: ${count}`);

    res.json({ liked, count, post_ref });
  } catch (err) {
    console.error('[LIKES] toggleLike error:', err);
    res.status(500).json({ message: 'Server error toggling like', error: err.message });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/likes/:post_ref  →  get like count + whether current user liked it
// ─────────────────────────────────────────────────────────────────────────────
const getLikes = async (req, res) => {
  const post_ref = req.params.post_ref;
  const user_id = req.user.id;

  console.log(`[LIKES] GET /api/likes/${post_ref}  user_id=${user_id}`);

  try {
    const [countRows] = await db.query(
      'SELECT COUNT(*) AS total FROM likes WHERE post_ref = ?',
      [post_ref]
    );
    const [userRows] = await db.query(
      'SELECT id FROM likes WHERE user_id = ? AND post_ref = ?',
      [user_id, post_ref]
    );

    res.json({
      post_ref,
      count: countRows[0].total,
      liked: userRows.length > 0,
    });
  } catch (err) {
    console.error('[LIKES] getLikes error:', err);
    res.status(500).json({ message: 'Server error fetching likes', error: err.message });
  }
};

module.exports = { toggleLike, getLikes };
