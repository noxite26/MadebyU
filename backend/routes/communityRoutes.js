const express = require("express");
const router = express.Router();
const communityController = require("../controllers/communityController");
const { protect } = require("../middleware/authMiddleware");

// ─────────────────────────────────────────────────────────────────────────────
// Public routes (no auth required)
// ─────────────────────────────────────────────────────────────────────────────

// GET all community posts
router.get("/posts", communityController.getCommunityPosts);

// GET a specific community post
router.get("/posts/:post_id", communityController.getCommunityPost);

// ─────────────────────────────────────────────────────────────────────────────
// Protected routes (auth required)
// ─────────────────────────────────────────────────────────────────────────────

// POST create a new community post (from a design)
router.post("/posts", protect, communityController.createCommunityPost);

// GET check if a design has been posted by current user
router.get(
  "/check-posted/:design_id",
  protect,
  communityController.checkDesignPosted,
);

// DELETE unpublish a design (make private) — removes community post + sets is_public=0
router.delete(
  "/posts/design/:design_id",
  protect,
  communityController.unpublishDesign,
);

module.exports = router;
