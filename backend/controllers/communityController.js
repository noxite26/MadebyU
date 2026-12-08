const db = require("../config/db");

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/community/posts  →  create a community post from a design
// Body: { design_id, content }
// Returns: { message, post_id, community_post }
// ─────────────────────────────────────────────────────────────────────────────
const createCommunityPost = async (req, res) => {
  const user_id = req.user.id;
  const { design_id, content } = req.body;

  console.log(
    `[COMMUNITY] POST /api/community/posts  user_id=${user_id}  design_id=${design_id}  content="${content}"`,
  );

  if (!design_id || !Number.isInteger(design_id) || design_id <= 0) {
    return res
      .status(400)
      .json({
        message: "design_id is required and must be a positive integer",
      });
  }

  if (!content || typeof content !== "string" || content.trim() === "") {
    return res.status(400).json({ message: "content is required" });
  }

  try {
    // Step 1: Verify design exists and belongs to the user
    const [designRows] = await db.query(
      `SELECT id, title, image_url, creator_id FROM designs WHERE id = ?`,
      [design_id],
    );

    if (designRows.length === 0) {
      console.warn(`[COMMUNITY] Design not found: design_id=${design_id}`);
      return res.status(404).json({ message: "Design not found" });
    }

    const design = designRows[0];

    // Verify the design belongs to the current user
    if (design.creator_id !== user_id) {
      console.warn(
        `[COMMUNITY] Unauthorized: user_id=${user_id} tried to post design_id=${design_id} created by user_id=${design.creator_id}`,
      );
      return res
        .status(403)
        .json({ message: "You can only post your own designs" });
    }

    // Step 2: Check if this design has already been posted
    const [existingPost] = await db.query(
      `SELECT id FROM community_posts WHERE design_id = ? AND user_id = ?`,
      [design_id, user_id],
    );

    if (existingPost.length > 0) {
      console.warn(
        `[COMMUNITY] Design already posted: design_id=${design_id}  user_id=${user_id}`,
      );
      return res.status(409).json({
        message: "This design has already been posted to the community",
        already_posted: true,
        post_id: existingPost[0].id,
      });
    }

    // Step 3: Create the community post
    const [result] = await db.query(
      `INSERT INTO community_posts (design_id, user_id, content, image_url, created_at)
       VALUES (?, ?, ?, ?, NOW())`,
      [design_id, user_id, content.trim(), design.image_url],
    );

    const post_id = result.insertId;

    // Step 4: Fetch the created post with user info
    const [postRows] = await db.query(
      `SELECT 
        cp.id,
        cp.design_id,
        cp.user_id,
        cp.content,
        cp.image_url,
        cp.created_at,
        u.username,
        u.profile_image
       FROM community_posts cp
       JOIN users u ON cp.user_id = u.id
       WHERE cp.id = ?`,
      [post_id],
    );

    if (postRows.length === 0) {
      console.error("[COMMUNITY] Post created but failed to fetch");
      return res
        .status(500)
        .json({ message: "Post created but failed to fetch" });
    }

    const communityPost = postRows[0];
    console.log(
      `[COMMUNITY] ✅ Community post created  post_id=${post_id}  design_id=${design_id}  user_id=${user_id}`,
    );

    // Mark design as public
    await db.query('UPDATE designs SET is_public = 1 WHERE id = ?', [design_id]);

    res.status(201).json({
      message: "Design posted to community successfully",
      post_id,
      community_post: communityPost,
    });
  } catch (err) {
    console.error("[COMMUNITY] createCommunityPost error:", err.message);
    res
      .status(500)
      .json({
        message: "Server error creating community post",
        error: err.message,
      });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/community/posts  →  get all community posts (sorted by newest first)
// Returns: array of posts with user and design info
// ─────────────────────────────────────────────────────────────────────────────
const getCommunityPosts = async (req, res) => {
  console.log("[COMMUNITY] GET /api/community/posts");

  try {
    const [rows] = await db.query(
      `SELECT 
        cp.id,
        cp.design_id,
        cp.user_id,
        cp.content,
        cp.image_url,
        cp.created_at,
        u.id AS creator_id,
        u.username,
        u.profile_image,
        d.title,
        d.price
       FROM community_posts cp
       JOIN users u ON cp.user_id = u.id
       JOIN designs d ON cp.design_id = d.id
       ORDER BY cp.created_at DESC`,
      [],
    );

    console.log(`[COMMUNITY] Found ${rows.length} community post(s)`);
    res.json(rows);
  } catch (err) {
    console.error("[COMMUNITY] getCommunityPosts error:", err.message);
    res
      .status(500)
      .json({
        message: "Server error fetching community posts",
        error: err.message,
      });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/community/posts/:post_id  →  get a single community post
// Returns: single post with user info
// ─────────────────────────────────────────────────────────────────────────────
const getCommunityPost = async (req, res) => {
  const { post_id } = req.params;

  console.log(`[COMMUNITY] GET /api/community/posts/${post_id}`);

  if (
    !post_id ||
    !Number.isInteger(parseInt(post_id)) ||
    parseInt(post_id) <= 0
  ) {
    return res
      .status(400)
      .json({ message: "post_id must be a positive integer" });
  }

  try {
    const [rows] = await db.query(
      `SELECT 
        cp.id,
        cp.design_id,
        cp.user_id,
        cp.content,
        cp.image_url,
        cp.created_at,
        u.username,
        u.profile_image
       FROM community_posts cp
       JOIN users u ON cp.user_id = u.id
       WHERE cp.id = ?`,
      [post_id],
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "Community post not found" });
    }

    res.json(rows[0]);
  } catch (err) {
    console.error("[COMMUNITY] getCommunityPost error:", err.message);
    res
      .status(500)
      .json({
        message: "Server error fetching community post",
        error: err.message,
      });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/community/check-posted/:design_id  →  check if a design has been posted
// Returns: { is_posted: boolean, post_id?: number }
// ─────────────────────────────────────────────────────────────────────────────
const checkDesignPosted = async (req, res) => {
  const user_id = req.user.id;
  const { design_id } = req.params;

  console.log(
    `[COMMUNITY] GET /api/community/check-posted/${design_id}  user_id=${user_id}`,
  );

  if (
    !design_id ||
    !Number.isInteger(parseInt(design_id)) ||
    parseInt(design_id) <= 0
  ) {
    return res
      .status(400)
      .json({ message: "design_id must be a positive integer" });
  }

  try {
    const [rows] = await db.query(
      `SELECT id FROM community_posts WHERE design_id = ? AND user_id = ?`,
      [design_id, user_id],
    );

    const is_posted = rows.length > 0;
    const response = { is_posted };

    if (is_posted) {
      response.post_id = rows[0].id;
    }

    console.log(`[COMMUNITY] Design ${design_id} posted status: ${is_posted}`);
    res.json(response);
  } catch (err) {
    console.error("[COMMUNITY] checkDesignPosted error:", err.message);
    res
      .status(500)
      .json({
        message: "Server error checking design posted status",
        error: err.message,
      });
  }
};

// ─────────────────────────────────────────────────────────────────────────────
// DELETE /api/community/posts/design/:design_id  →  unpublish (make private)
// Deletes the community post and sets is_public=0 on the design
// ─────────────────────────────────────────────────────────────────────────────
const unpublishDesign = async (req, res) => {
  const user_id = req.user.id;
  const { design_id } = req.params;

  console.log(`[COMMUNITY] DELETE /api/community/posts/design/${design_id}  user_id=${user_id}`);

  const parsedId = parseInt(design_id);
  if (!parsedId || parsedId <= 0) {
    return res.status(400).json({ message: 'design_id must be a positive integer' });
  }

  try {
    // Verify post belongs to this user
    const [existing] = await db.query(
      'SELECT id FROM community_posts WHERE design_id = ? AND user_id = ?',
      [parsedId, user_id]
    );

    if (existing.length === 0) {
      return res.status(404).json({ message: 'No public post found for this design' });
    }

    // Delete the community post
    await db.query('DELETE FROM community_posts WHERE design_id = ? AND user_id = ?', [parsedId, user_id]);

    // Mark design as private
    await db.query('UPDATE designs SET is_public = 0 WHERE id = ? AND creator_id = ?', [parsedId, user_id]);

    console.log(`[COMMUNITY] ✅ Design ${design_id} unpublished by user_id=${user_id}`);
    res.json({ message: 'Design made private successfully', design_id: parsedId });
  } catch (err) {
    console.error('[COMMUNITY] unpublishDesign error:', err.message);
    res.status(500).json({ message: 'Server error unpublishing design', error: err.message });
  }
};

module.exports = {
  createCommunityPost,
  getCommunityPosts,
  getCommunityPost,
  checkDesignPosted,
  unpublishDesign,
};
