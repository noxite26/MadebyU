-- ============================================================================
-- Migration: repair custom design relationships across designs, cart, orders
-- Run this script once against the live madebyu database.
-- It is designed to be safe to re-run.
-- ============================================================================

USE madebyu;

-- ── 1. Ensure source_type columns exist ─────────────────────────────────────
SET @cart_source_exists = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = 'madebyu'
    AND TABLE_NAME = 'cart'
    AND COLUMN_NAME = 'source_type'
);

SET @cart_source_sql = IF(
  @cart_source_exists = 0,
  "ALTER TABLE cart ADD COLUMN source_type ENUM('community','custom') NOT NULL DEFAULT 'community' AFTER guest_design_ref",
  "SELECT 'cart.source_type already exists' AS info"
);
PREPARE stmt FROM @cart_source_sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @order_source_exists = (
  SELECT COUNT(*)
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = 'madebyu'
    AND TABLE_NAME = 'order_items'
    AND COLUMN_NAME = 'source_type'
);

SET @order_source_sql = IF(
  @order_source_exists = 0,
  "ALTER TABLE order_items ADD COLUMN source_type ENUM('community','custom') NOT NULL DEFAULT 'community' AFTER guest_design_ref",
  "SELECT 'order_items.source_type already exists' AS info"
);
PREPARE stmt FROM @order_source_sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ── 2. Add supporting indexes for custom design lookups ─────────────────────
SET @idx_designs_exists = (
  SELECT COUNT(*)
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = 'madebyu'
    AND TABLE_NAME = 'designs'
    AND INDEX_NAME = 'idx_designs_creator_title'
);

SET @idx_designs_sql = IF(
  @idx_designs_exists = 0,
  "ALTER TABLE designs ADD INDEX idx_designs_creator_title (creator_id, title)",
  "SELECT 'idx_designs_creator_title already exists' AS info"
);
PREPARE stmt FROM @idx_designs_sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx_cart_design_exists = (
  SELECT COUNT(*)
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = 'madebyu'
    AND TABLE_NAME = 'cart'
    AND INDEX_NAME = 'idx_cart_user_design_size'
);

SET @idx_cart_design_sql = IF(
  @idx_cart_design_exists = 0,
  "ALTER TABLE cart ADD INDEX idx_cart_user_design_size (user_id, design_id, size)",
  "SELECT 'idx_cart_user_design_size already exists' AS info"
);
PREPARE stmt FROM @idx_cart_design_sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx_cart_ref_exists = (
  SELECT COUNT(*)
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = 'madebyu'
    AND TABLE_NAME = 'cart'
    AND INDEX_NAME = 'idx_cart_user_ref_size'
);

SET @idx_cart_ref_sql = IF(
  @idx_cart_ref_exists = 0,
  "ALTER TABLE cart ADD INDEX idx_cart_user_ref_size (user_id, guest_design_ref, size)",
  "SELECT 'idx_cart_user_ref_size already exists' AS info"
);
PREPARE stmt FROM @idx_cart_ref_sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx_order_design_exists = (
  SELECT COUNT(*)
  FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = 'madebyu'
    AND TABLE_NAME = 'order_items'
    AND INDEX_NAME = 'idx_order_items_order_design'
);

SET @idx_order_design_sql = IF(
  @idx_order_design_exists = 0,
  "ALTER TABLE order_items ADD INDEX idx_order_items_order_design (order_id, design_id)",
  "SELECT 'idx_order_items_order_design already exists' AS info"
);
PREPARE stmt FROM @idx_order_design_sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ── 3. Normalize source_type for current cart/order rows ────────────────────
UPDATE cart
SET source_type = CASE
  WHEN design_id IS NOT NULL THEN 'custom'
  WHEN guest_design_ref LIKE 'ext_%' THEN 'community'
  ELSE 'custom'
END;

UPDATE order_items
SET source_type = CASE
  WHEN design_id IS NOT NULL THEN 'custom'
  WHEN guest_design_ref LIKE 'ext_%' THEN 'community'
  ELSE 'custom'
END;

-- ── 4. Repair guest_design_ref from the authoritative design creator ────────
UPDATE cart c
JOIN designs d ON d.id = c.design_id
JOIN users u ON u.id = d.creator_id
SET c.guest_design_ref = u.username,
    c.source_type = 'custom'
WHERE c.design_id IS NOT NULL
  AND (c.guest_design_ref IS NULL OR c.guest_design_ref <> u.username OR c.source_type <> 'custom');

UPDATE order_items oi
JOIN designs d ON d.id = oi.design_id
JOIN users u ON u.id = d.creator_id
SET oi.guest_design_ref = u.username,
    oi.source_type = 'custom'
WHERE oi.design_id IS NOT NULL
  AND (oi.guest_design_ref IS NULL OR oi.guest_design_ref <> u.username OR oi.source_type <> 'custom');

-- ── 5. Recover missing design_id for community rows using ext_<designId> ────
UPDATE cart c
JOIN designs d
  ON d.id = CAST(SUBSTRING_INDEX(c.guest_design_ref, '_', -1) AS UNSIGNED)
SET c.design_id = d.id,
    c.guest_design_ref = CONCAT('ext_', d.id),
    c.source_type = 'community'
WHERE c.source_type = 'community'
  AND c.design_id IS NULL
  AND c.guest_design_ref LIKE 'ext_%';

UPDATE order_items oi
JOIN designs d
  ON d.id = CAST(SUBSTRING_INDEX(oi.guest_design_ref, '_', -1) AS UNSIGNED)
SET oi.design_id = d.id,
    oi.guest_design_ref = CONCAT('ext_', d.id),
    oi.source_type = 'community'
WHERE oi.source_type = 'community'
  AND oi.design_id IS NULL
  AND oi.guest_design_ref LIKE 'ext_%';

UPDATE cart c
SET c.guest_design_ref = CONCAT('ext_', c.design_id)
WHERE c.source_type = 'community'
  AND c.design_id IS NOT NULL
  AND (c.guest_design_ref IS NULL OR c.guest_design_ref <> CONCAT('ext_', c.design_id));

UPDATE order_items oi
SET oi.guest_design_ref = CONCAT('ext_', oi.design_id)
WHERE oi.source_type = 'community'
  AND oi.design_id IS NOT NULL
  AND (oi.guest_design_ref IS NULL OR oi.guest_design_ref <> CONCAT('ext_', oi.design_id));

-- ── 6. Recover missing cart.design_id for custom rows ───────────────────────
-- Match by creator username + title first, then prefer exact image match.
UPDATE cart c
JOIN users u ON u.username = c.guest_design_ref
SET c.design_id = (
  SELECT d.id
  FROM designs d
  WHERE d.creator_id = u.id
    AND d.title = c.title
  ORDER BY
    CASE WHEN c.image_url IS NOT NULL AND d.image_url = c.image_url THEN 0 ELSE 1 END,
    ABS(TIMESTAMPDIFF(SECOND, d.created_at, c.created_at)),
    d.id DESC
  LIMIT 1
)
WHERE c.source_type = 'custom'
  AND c.design_id IS NULL
  AND c.guest_design_ref IS NOT NULL;

UPDATE cart c
JOIN designs d ON d.id = c.design_id
JOIN users u ON u.id = d.creator_id
SET c.guest_design_ref = u.username
WHERE c.source_type = 'custom'
  AND c.design_id IS NOT NULL
  AND (c.guest_design_ref IS NULL OR c.guest_design_ref <> u.username);

-- ── 7. Recover missing order_items.design_id for custom rows ────────────────
-- Use the order owner plus title/image/timing as the best available checkout data.
UPDATE order_items oi
JOIN orders o ON o.id = oi.order_id
JOIN users u ON u.id = o.user_id
SET oi.guest_design_ref = COALESCE(oi.guest_design_ref, u.username),
    oi.design_id = (
      SELECT d.id
      FROM designs d
      WHERE d.creator_id = u.id
        AND d.title = oi.title
      ORDER BY
        CASE WHEN oi.image_url IS NOT NULL AND d.image_url = oi.image_url THEN 0 ELSE 1 END,
        ABS(TIMESTAMPDIFF(SECOND, d.created_at, o.created_at)),
        d.id DESC
      LIMIT 1
    )
WHERE oi.source_type = 'custom'
  AND oi.design_id IS NULL;

UPDATE order_items oi
JOIN designs d ON d.id = oi.design_id
JOIN users u ON u.id = d.creator_id
SET oi.guest_design_ref = u.username,
    oi.source_type = 'custom'
WHERE oi.design_id IS NOT NULL
  AND (oi.guest_design_ref IS NULL OR oi.guest_design_ref <> u.username OR oi.source_type <> 'custom');

-- ── 8. Replace ON DELETE SET NULL with ON DELETE RESTRICT on order_items ────
SET @order_design_fk_name = (
  SELECT kcu.CONSTRAINT_NAME
  FROM information_schema.KEY_COLUMN_USAGE kcu
  WHERE kcu.TABLE_SCHEMA = 'madebyu'
    AND kcu.TABLE_NAME = 'order_items'
    AND kcu.COLUMN_NAME = 'design_id'
    AND kcu.REFERENCED_TABLE_NAME = 'designs'
  LIMIT 1
);

SET @order_design_delete_rule = (
  SELECT rc.DELETE_RULE
  FROM information_schema.REFERENTIAL_CONSTRAINTS rc
  WHERE rc.CONSTRAINT_SCHEMA = 'madebyu'
    AND rc.TABLE_NAME = 'order_items'
    AND rc.CONSTRAINT_NAME = @order_design_fk_name
  LIMIT 1
);

SET @drop_order_design_fk_sql = IF(
  @order_design_fk_name IS NOT NULL AND @order_design_delete_rule <> 'RESTRICT',
  CONCAT('ALTER TABLE order_items DROP FOREIGN KEY ', @order_design_fk_name),
  "SELECT 'order_items.design_id FK already RESTRICT or missing' AS info"
);
PREPARE stmt FROM @drop_order_design_fk_sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @any_order_design_fk_exists = (
  SELECT COUNT(*)
  FROM information_schema.KEY_COLUMN_USAGE
  WHERE TABLE_SCHEMA = 'madebyu'
    AND TABLE_NAME = 'order_items'
    AND COLUMN_NAME = 'design_id'
    AND REFERENCED_TABLE_NAME = 'designs'
);

SET @add_order_design_fk_sql = IF(
  @any_order_design_fk_exists = 0,
  "ALTER TABLE order_items ADD CONSTRAINT fk_order_items_design_id FOREIGN KEY (design_id) REFERENCES designs(id) ON DELETE RESTRICT",
  "SELECT 'order_items.design_id already has a foreign key' AS info"
);
PREPARE stmt FROM @add_order_design_fk_sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ── 9. Verification report ───────────────────────────────────────────────────
SELECT
  'cart' AS table_name,
  COUNT(*) AS total_rows,
  SUM(CASE WHEN source_type = 'community' AND design_id IS NULL THEN 1 ELSE 0 END) AS community_missing_design_id,
  SUM(CASE WHEN source_type = 'custom' AND design_id IS NULL THEN 1 ELSE 0 END) AS custom_missing_design_id,
  SUM(CASE WHEN source_type = 'community' AND (guest_design_ref IS NULL OR guest_design_ref = '') THEN 1 ELSE 0 END) AS community_missing_ref,
  SUM(CASE WHEN source_type = 'custom' AND (guest_design_ref IS NULL OR guest_design_ref = '') THEN 1 ELSE 0 END) AS custom_missing_ref
FROM cart
UNION ALL
SELECT
  'order_items' AS table_name,
  COUNT(*) AS total_rows,
  SUM(CASE WHEN source_type = 'community' AND design_id IS NULL THEN 1 ELSE 0 END) AS community_missing_design_id,
  SUM(CASE WHEN source_type = 'custom' AND design_id IS NULL THEN 1 ELSE 0 END) AS custom_missing_design_id,
  SUM(CASE WHEN source_type = 'community' AND (guest_design_ref IS NULL OR guest_design_ref = '') THEN 1 ELSE 0 END) AS community_missing_ref,
  SUM(CASE WHEN source_type = 'custom' AND (guest_design_ref IS NULL OR guest_design_ref = '') THEN 1 ELSE 0 END) AS custom_missing_ref
FROM order_items;

SELECT
  'cart' AS table_name,
  c.id,
  NULL AS order_id,
  c.design_id,
  c.guest_design_ref,
  c.source_type,
  c.title
FROM cart c
WHERE c.design_id IS NULL
UNION ALL
SELECT
  'order_items' AS table_name,
  oi.id,
  oi.order_id,
  oi.design_id,
  oi.guest_design_ref,
  oi.source_type,
  oi.title
FROM order_items oi
WHERE oi.design_id IS NULL
ORDER BY table_name, id;
