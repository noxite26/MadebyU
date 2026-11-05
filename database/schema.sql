CREATE DATABASE IF NOT EXISTS madebyu;
USE madebyu;

-- Drop in reverse dependency order
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS likes;
DROP TABLE IF EXISTS cart;
DROP TABLE IF EXISTS comments;
DROP TABLE IF EXISTS community_posts;
DROP TABLE IF EXISTS designs;
DROP TABLE IF EXISTS users;

-- 1. users
CREATE TABLE users (
    id            INT AUTO_INCREMENT PRIMARY KEY,
    username      VARCHAR(50)  NOT NULL UNIQUE,
    email         VARCHAR(100) NOT NULL UNIQUE,
    password      VARCHAR(255) NOT NULL,
    profile_image VARCHAR(255) DEFAULT NULL,
    created_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. designs  (authoritative design records used by both custom and community flows)
CREATE TABLE designs (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    creator_id  INT          NOT NULL,
    title       VARCHAR(100) NOT NULL,
    description TEXT,
    image_url   MEDIUMTEXT   NOT NULL,
    price       DECIMAL(10,2) NOT NULL DEFAULT 699.00,
    is_public   TINYINT(1)   NOT NULL DEFAULT 0,
    created_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_designs_creator_title (creator_id, title),
    FOREIGN KEY (creator_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3. community_posts
CREATE TABLE community_posts (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    design_id  INT          NOT NULL,
    user_id    INT          NOT NULL,
    content    TEXT         NOT NULL,
    image_url  MEDIUMTEXT   DEFAULT NULL,
    created_at TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_community_posts_user_id (user_id),
    INDEX idx_community_posts_design_id (design_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (design_id) REFERENCES designs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 4. comments
CREATE TABLE comments (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    user_id      INT  NOT NULL,
    post_id      INT  NOT NULL,
    comment_text TEXT NOT NULL,
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5. cart
--    design_id should be populated for both custom and community items.
--    guest_design_ref remains metadata: creator username for custom, "ext_<design_id>" for community.
--    source_type: 'custom' for user-created designs, 'community' for marketplace/community items.
CREATE TABLE cart (
    id               INT AUTO_INCREMENT PRIMARY KEY,
    user_id          INT          NOT NULL,
    design_id        INT          DEFAULT NULL,                      -- FK to designs (required by app for both source types)
    guest_design_ref VARCHAR(64)  DEFAULT NULL,                      -- creator username (custom) or "ext_N" (community)
    source_type      ENUM('community','custom') NOT NULL DEFAULT 'community',
    title            VARCHAR(100) DEFAULT 'Design',
    image_url        MEDIUMTEXT   DEFAULT NULL,
    size             VARCHAR(10)  DEFAULT 'M',
    quantity         INT          DEFAULT 1,
    unit_price       DECIMAL(10,2) DEFAULT 699.00,
    created_at       TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_cart_user_design_size (user_id, design_id, size),
    INDEX idx_cart_user_ref_size (user_id, guest_design_ref, size),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (design_id) REFERENCES designs(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 6. orders
CREATE TABLE orders (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    user_id      INT           NOT NULL,
    total_price  DECIMAL(10,2) NOT NULL,
    order_status ENUM('pending','processing','completed','cancelled') DEFAULT 'pending',
    created_at   TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 7. order_items  (snapshot of cart at checkout time)
--    source_type: 'custom' for user-created designs, 'community' for marketplace/community items.
--    guest_design_ref: creator's username for custom designs, "ext_<design_id>" for community designs.
CREATE TABLE order_items (
    id               INT AUTO_INCREMENT PRIMARY KEY,
    order_id         INT           NOT NULL,
    design_id        INT           DEFAULT NULL,                      -- FK to designs (required by app for both source types)
    guest_design_ref VARCHAR(64)   DEFAULT NULL,                      -- creator username (custom) or "ext_N" (community)
    source_type      ENUM('community','custom') NOT NULL DEFAULT 'community',
    title            VARCHAR(100)  DEFAULT 'Design',
    image_url        MEDIUMTEXT   DEFAULT NULL,
    size             VARCHAR(10)   DEFAULT 'M',
    quantity         INT           DEFAULT 1,
    unit_price       DECIMAL(10,2) DEFAULT 699.00,
    INDEX idx_order_items_order_design (order_id, design_id),
    FOREIGN KEY (order_id)  REFERENCES orders(id)  ON DELETE CASCADE,
    FOREIGN KEY (design_id) REFERENCES designs(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 8. likes  (per-user likes; supports both DB designs and community post refs)
CREATE TABLE likes (
    id       INT AUTO_INCREMENT PRIMARY KEY,
    user_id  INT         NOT NULL,
    post_ref VARCHAR(64) NOT NULL,           -- e.g. "ext_3" or "post_5"
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    UNIQUE KEY unique_user_post (user_id, post_ref)
) ENGINE=InnoDB;
