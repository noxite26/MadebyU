-- ============================================================================
-- Migration: Backfill NULL design_id for Existing Community Items
-- ============================================================================
-- Fixes existing cart and order_items records that have:
--   source_type = 'community'
--   design_id IS NULL
--   guest_design_ref LIKE 'ext_%'
--
-- This script:
-- 1. Extracts the design ID from guest_design_ref (ext_18 → 18)
-- 2. Verifies the design exists in the designs table
-- 3. Updates the cart/order_items record with the correct design_id
--
-- Run AFTER populate_community_designs.sql
-- Safe to re-run (idempotent)
--
-- ============================================================================

USE madebyu;

-- ── Step 1: Report Before Backfill ────────────────────────────────────────

SELECT
  'BEFORE BACKFILL - cart table' as phase,
  source_type,
  design_id IS NULL as design_id_is_null,
  COUNT(*) as record_count
FROM cart
WHERE source_type = 'community'
GROUP BY source_type, design_id IS NULL
ORDER BY design_id_is_null DESC;

SELECT
  'BEFORE BACKFILL - order_items table' as phase,
  source_type,
  design_id IS NULL as design_id_is_null,
  COUNT(*) as record_count
FROM order_items
WHERE source_type = 'community'
GROUP BY source_type, design_id IS NULL
ORDER BY design_id_is_null DESC;

-- ── Step 2: Backfill cart table ───────────────────────────────────────────

UPDATE cart
SET design_id = CAST(SUBSTRING(guest_design_ref, 5) AS UNSIGNED)
WHERE 
  source_type = 'community'
  AND design_id IS NULL
  AND guest_design_ref LIKE 'ext_%'
  AND CAST(SUBSTRING(guest_design_ref, 5) AS UNSIGNED) > 0
  AND EXISTS (
    SELECT 1 FROM designs d
    WHERE d.id = CAST(SUBSTRING(cart.guest_design_ref, 5) AS UNSIGNED)
  );

SELECT 
  ROW_COUNT() as cart_rows_updated,
  'Cart records backfilled with design_id' as status;

-- ── Step 3: Backfill order_items table ────────────────────────────────────

UPDATE order_items
SET design_id = CAST(SUBSTRING(guest_design_ref, 5) AS UNSIGNED)
WHERE 
  source_type = 'community'
  AND design_id IS NULL
  AND guest_design_ref LIKE 'ext_%'
  AND CAST(SUBSTRING(guest_design_ref, 5) AS UNSIGNED) > 0
  AND EXISTS (
    SELECT 1 FROM designs d
    WHERE d.id = CAST(SUBSTRING(order_items.guest_design_ref, 5) AS UNSIGNED)
  );

SELECT 
  ROW_COUNT() as order_items_rows_updated,
  'Order_items records backfilled with design_id' as status;

-- ── Step 4: Report Remaining Issues ───────────────────────────────────────

SELECT
  'AFTER BACKFILL - cart table' as phase,
  source_type,
  COUNT(*) as total_records,
  COALESCE(SUM(CASE WHEN design_id IS NULL THEN 1 ELSE 0 END), 0) as null_design_id_count,
  COALESCE(SUM(CASE WHEN design_id IS NOT NULL THEN 1 ELSE 0 END), 0) as valid_design_id_count
FROM cart
WHERE source_type = 'community'
GROUP BY source_type;

SELECT
  'AFTER BACKFILL - order_items table' as phase,
  source_type,
  COUNT(*) as total_records,
  COALESCE(SUM(CASE WHEN design_id IS NULL THEN 1 ELSE 0 END), 0) as null_design_id_count,
  COALESCE(SUM(CASE WHEN design_id IS NOT NULL THEN 1 ELSE 0 END), 0) as valid_design_id_count
FROM order_items
WHERE source_type = 'community'
GROUP BY source_type;

-- ── Step 5: Show Records with Invalid References (if any) ────────────────

SELECT
  'cart' as table_name,
  id,
  user_id,
  design_id,
  guest_design_ref,
  source_type,
  'Missing design record' as issue
FROM cart
WHERE 
  source_type = 'community'
  AND guest_design_ref LIKE 'ext_%'
  AND NOT EXISTS (
    SELECT 1 FROM designs d
    WHERE d.id = CAST(SUBSTRING(cart.guest_design_ref, 5) AS UNSIGNED)
  )
UNION ALL
SELECT
  'order_items' as table_name,
  id,
  order_id,
  design_id,
  guest_design_ref,
  source_type,
  'Missing design record' as issue
FROM order_items
WHERE 
  source_type = 'community'
  AND guest_design_ref LIKE 'ext_%'
  AND NOT EXISTS (
    SELECT 1 FROM designs d
    WHERE d.id = CAST(SUBSTRING(order_items.guest_design_ref, 5) AS UNSIGNED)
  );

SELECT '✅ Community design_id backfill complete' AS final_status;
