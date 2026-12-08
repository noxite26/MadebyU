-- ============================================================================
-- Validation Script: Community Design Fix Verification
-- ============================================================================
-- Run this script AFTER applying the migration scripts to verify everything
-- is working correctly.
-- ============================================================================

USE madebyu;

-- ──────────────────────────────────────────────────────────────────────────
-- SECTION 1: Verify Community Designs Exist
-- ──────────────────────────────────────────────────────────────────────────

SELECT '=== SECTION 1: Community Design Population ===' AS section;

-- Get community system user
SELECT @community_user_id := id FROM users WHERE username = 'community_system';
SELECT CONCAT('✓ Community system user ID: ', COALESCE(@community_user_id, 'NOT FOUND')) AS status;

-- Count community designs
SELECT 
  COUNT(*) as total_count,
  MIN(id) as first_id,
  MAX(id) as last_id,
  MIN(price) as min_price,
  MAX(price) as max_price
FROM designs
WHERE creator_id = @community_user_id
INTO @design_count, @min_id, @max_id, @min_price, @max_price;

SELECT CONCAT(
  '✓ Community designs: ', @design_count, ' total | IDs: ', @min_id, '-', @max_id, 
  ' | Prices: ₹', @min_price, '-₹', @max_price
) AS status;

-- Verify all 27 exist
SELECT
  IF(@design_count = 27, '✓ ALL 27 community designs exist', 'ⓘ Missing designs: ' || (27 - @design_count)) AS count_check;

-- Check price tier distribution
SELECT 
  'Tier 1 (₹699)' as tier,
  COUNT(*) as count,
  GROUP_CONCAT(DISTINCT title ORDER BY title LIMIT 3) as sample_titles
FROM designs
WHERE creator_id = @community_user_id AND price = 699
UNION ALL
SELECT 
  'Tier 2 (₹899)' as tier,
  COUNT(*) as count,
  GROUP_CONCAT(DISTINCT title ORDER BY title LIMIT 3) as sample_titles
FROM designs
WHERE creator_id = @community_user_id AND price = 899
UNION ALL
SELECT 
  'Tier 3 (₹1299)' as tier,
  COUNT(*) as count,
  GROUP_CONCAT(DISTINCT title ORDER BY title LIMIT 3) as sample_titles
FROM designs
WHERE creator_id = @community_user_id AND price = 1299;

-- ──────────────────────────────────────────────────────────────────────────
-- SECTION 2: Verify No NULL design_id in Cart/Orders
-- ──────────────────────────────────────────────────────────────────────────

SELECT '
=== SECTION 2: Verify No NULL design_id Records ===' AS section;

-- Check cart
SELECT 
  'cart' as table_name,
  COUNT(*) as total_records,
  COALESCE(SUM(CASE WHEN design_id IS NULL THEN 1 ELSE 0 END), 0) as null_design_id_count,
  COALESCE(SUM(CASE WHEN source_type = 'community' THEN 1 ELSE 0 END), 0) as community_items_count,
  COALESCE(SUM(CASE WHEN source_type = 'community' AND design_id IS NULL THEN 1 ELSE 0 END), 0) as community_null_count
FROM cart;

-- Check order_items
SELECT 
  'order_items' as table_name,
  COUNT(*) as total_records,
  COALESCE(SUM(CASE WHEN design_id IS NULL THEN 1 ELSE 0 END), 0) as null_design_id_count,
  COALESCE(SUM(CASE WHEN source_type = 'community' THEN 1 ELSE 0 END), 0) as community_items_count,
  COALESCE(SUM(CASE WHEN source_type = 'community' AND design_id IS NULL THEN 1 ELSE 0 END), 0) as community_null_count
FROM order_items;

-- Show any remaining problematic records
SELECT 
  '⚠ Problematic Cart Records' as warning,
  id,
  user_id,
  design_id,
  guest_design_ref,
  source_type,
  'Missing design_id' as issue
FROM cart
WHERE source_type = 'community' AND design_id IS NULL
LIMIT 10;

SELECT 
  '⚠ Problematic Order_Items Records' as warning,
  id,
  order_id,
  design_id,
  guest_design_ref,
  source_type,
  'Missing design_id' as issue
FROM order_items
WHERE source_type = 'community' AND design_id IS NULL
LIMIT 10;

-- ──────────────────────────────────────────────────────────────────────────
-- SECTION 3: Verify Reference Integrity
-- ──────────────────────────────────────────────────────────────────────────

SELECT '
=== SECTION 3: Reference Integrity Check ===' AS section;

-- Cart items with invalid design references
SELECT 
  'cart' as table_name,
  COUNT(*) as broken_references
FROM cart c
WHERE 
  c.design_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM designs d WHERE d.id = c.design_id);

-- Order items with invalid design references
SELECT 
  'order_items' as table_name,
  COUNT(*) as broken_references
FROM order_items oi
WHERE 
  oi.design_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM designs d WHERE d.id = oi.design_id);

-- ──────────────────────────────────────────────────────────────────────────
-- SECTION 4: Recent Community Items (Sample Check)
-- ──────────────────────────────────────────────────────────────────────────

SELECT '
=== SECTION 4: Recent Community Cart Items ===' AS section;

SELECT 
  c.id,
  c.user_id,
  u.username,
  c.design_id,
  c.guest_design_ref,
  c.source_type,
  c.title,
  c.size,
  c.quantity,
  c.unit_price,
  c.created_at
FROM cart c
LEFT JOIN users u ON u.id = c.user_id
WHERE c.source_type = 'community'
ORDER BY c.created_at DESC
LIMIT 10;

SELECT '
=== SECTION 5: Recent Community Orders ===' AS section;

SELECT 
  oi.id,
  o.id as order_id,
  u.username,
  oi.design_id,
  oi.guest_design_ref,
  oi.source_type,
  oi.title,
  oi.size,
  oi.quantity,
  oi.unit_price,
  o.created_at
FROM order_items oi
LEFT JOIN orders o ON o.id = oi.order_id
LEFT JOIN users u ON u.id = o.user_id
WHERE oi.source_type = 'community'
ORDER BY o.created_at DESC
LIMIT 10;

-- ──────────────────────────────────────────────────────────────────────────
-- SECTION 6: Summary
-- ──────────────────────────────────────────────────────────────────────────

SELECT '
=== SECTION 6: Fix Validation Summary ===' AS section;

-- Overall health check
SELECT 
  IF(
    (SELECT COUNT(*) FROM designs WHERE creator_id = @community_user_id) = 27
    AND (SELECT COUNT(*) FROM cart WHERE source_type = 'community' AND design_id IS NULL) = 0
    AND (SELECT COUNT(*) FROM order_items WHERE source_type = 'community' AND design_id IS NULL) = 0,
    '✅ ALL CHECKS PASSED - Fix is complete!',
    '❌ Some checks failed - See details above'
  ) AS overall_status;

-- Detailed summary table
SELECT 
  CASE 
    WHEN (SELECT COUNT(*) FROM designs WHERE creator_id = @community_user_id) = 27 THEN '✅'
    ELSE '❌'
  END as check_1,
  'Community designs populated' as check_1_description,
  (SELECT COUNT(*) FROM designs WHERE creator_id = @community_user_id) as check_1_value
UNION ALL
SELECT 
  CASE 
    WHEN (SELECT COUNT(*) FROM cart WHERE source_type = 'community' AND design_id IS NULL) = 0 THEN '✅'
    ELSE '❌'
  END as check,
  'Cart NULL design_id fixed' as description,
  (SELECT COUNT(*) FROM cart WHERE source_type = 'community' AND design_id IS NULL) as value
UNION ALL
SELECT 
  CASE 
    WHEN (SELECT COUNT(*) FROM order_items WHERE source_type = 'community' AND design_id IS NULL) = 0 THEN '✅'
    ELSE '❌'
  END as check,
  'Order_items NULL design_id fixed' as description,
  (SELECT COUNT(*) FROM order_items WHERE source_type = 'community' AND design_id IS NULL) as value;

SELECT '
=== END OF VALIDATION ===' AS end;
