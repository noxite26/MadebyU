-- Safe seed for the built-in community catalogue (ext_1 through ext_27).
-- ext_N is a stable catalogue reference, never an assumed designs.id value.

USE madebyu;

INSERT IGNORE INTO users (username, email, password, profile_image)
VALUES (
  'community_system',
  'system@madebyu.internal',
  '$2b$10$qsN5oLjRDWF5qz2QVL1Zx.Zr8kMtSqBLnD0vJ5L5v5L5v5L5v5L5v',
  'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iODAiIGhlaWdodD0iODAiIHZpZXdCb3g9IjAgMCA4MCA4MCIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjMmM4ZTkxIiBzdHJva2Utd2lkdGg9IjIiPjxyZWN0IHg9IjQiIHk9IjQiIHdpZHRoPSI3MiIgaGVpZ2h0PSI3MiIgcng9IjgiPjwvcmVjdD48L3N2Zz4='
);

SELECT @community_user_id := id
FROM users
WHERE username = 'community_system'
LIMIT 1;

CREATE TEMPORARY TABLE community_catalog_seed (
  ref VARCHAR(16) PRIMARY KEY,
  title VARCHAR(100) NOT NULL,
  image_url VARCHAR(255) NOT NULL,
  price DECIMAL(10,2) NOT NULL
);

INSERT INTO community_catalog_seed (ref, title, image_url, price) VALUES
  ('ext_1', 'Midnight Bloom', 'GRT-shirt/1.jpg', 699.00),
  ('ext_2', 'Urban Pulse', 'GRT-shirt/2.png', 699.00),
  ('ext_3', 'Neon Drift', 'GRT-shirt/3.png', 699.00),
  ('ext_4', 'Quiet Chaos', 'GRT-shirt/4.png', 699.00),
  ('ext_5', 'Cosmic Chaos', 'GRT-shirt/5.png', 699.00),
  ('ext_6', 'Static Rose', 'GRT-shirt/6.png', 699.00),
  ('ext_7', 'Concrete Wave', 'GRT-shirt/7.png', 699.00),
  ('ext_8', 'Electric Echo', 'GRT-shirt/8.png', 699.00),
  ('ext_9', 'Silent Storm', 'GRT-shirt/9.jpg', 699.00),
  ('ext_10', 'Cosmic Flame', 'GRT-shirt/10.png', 899.00),
  ('ext_11', 'Digital Mist', 'GRT-shirt/11.jpg', 899.00),
  ('ext_12', 'Vintage Void', 'GRT-shirt/12.jpg', 899.00),
  ('ext_13', 'Abstract Light', 'GRT-shirt/13.jpg', 899.00),
  ('ext_14', 'Retro Shadow', 'GRT-shirt/14.jpg', 899.00),
  ('ext_15', 'Modern Dream', 'GRT-shirt/15.jpg', 899.00),
  ('ext_16', 'Static Chaos', 'GRT-shirt/16.jpg', 899.00),
  ('ext_17', 'Electric Dreams', 'GRT-shirt/17.png', 899.00),
  ('ext_18', 'Retro Flame', 'GRT-shirt/18.jpg', 899.00),
  ('ext_19', 'Midnight Light', 'GRT-shirt/19.jpg', 1299.00),
  ('ext_20', 'Urban Dream', 'GRT-shirt/20.png', 1299.00),
  ('ext_21', 'Neon Shadow', 'GRT-shirt/21.jpg', 1299.00),
  ('ext_22', 'Quiet Echo', 'GRT-shirt/22.jpg', 1299.00),
  ('ext_23', 'After Midnight', 'GRT-shirt/23.png', 1299.00),
  ('ext_24', 'Static Dream', 'GRT-shirt/24.png', 1299.00),
  ('ext_25', 'Concrete Bloom', 'GRT-shirt/25.png', 1299.00),
  ('ext_26', 'Electric Soul', 'GRT-shirt/26.png', 1299.00),
  ('ext_27', 'Silent Echo', 'GRT-shirt/27.png', 1299.00);

-- Re-running this only inserts missing system-owned catalogue records.
INSERT INTO designs (creator_id, title, description, image_url, price, is_public)
SELECT
  @community_user_id,
  seed.title,
  CONCAT('Built-in community catalogue record for ', seed.ref),
  seed.image_url,
  seed.price,
  1
FROM community_catalog_seed seed
LEFT JOIN designs existing
  ON existing.creator_id = @community_user_id
 AND existing.image_url = seed.image_url
WHERE existing.id IS NULL;

SELECT COUNT(*) AS total_community_designs
FROM designs
WHERE creator_id = @community_user_id;
