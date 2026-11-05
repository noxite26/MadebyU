-- Migration: Add design_id column to community_posts table
-- Purpose: Link community posts to the original design for tracking and relationships

USE madebyu;

-- Check if design_id column already exists
-- If it doesn't exist, add it with constraint
ALTER TABLE community_posts
ADD COLUMN design_id INT NOT NULL AFTER id,
ADD CONSTRAINT fk_community_posts_design_id 
  FOREIGN KEY (design_id) REFERENCES designs(id) ON DELETE CASCADE;

-- Create indexes if they don't exist
CREATE INDEX idx_community_posts_user_id ON community_posts(user_id);
CREATE INDEX idx_community_posts_design_id ON community_posts(design_id);

-- Verify the migration
SELECT 
    COLUMN_NAME, 
    COLUMN_TYPE, 
    IS_NULLABLE, 
    COLUMN_KEY,
    REFERENCED_TABLE_NAME 
FROM INFORMATION_SCHEMA.COLUMNS 
WHERE TABLE_NAME = 'community_posts' AND TABLE_SCHEMA = 'madebyu'
ORDER BY ORDINAL_POSITION;

-- Show the table structure
DESCRIBE community_posts;
