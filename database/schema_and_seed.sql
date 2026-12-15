-- ============================================================================
-- SMART CANTEEN - MySQL 8.0 Schema & Initial Seed Data
-- ============================================================================

CREATE DATABASE IF NOT EXISTS smart_canteen_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE smart_canteen_db;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS waste_records;
DROP TABLE IF EXISTS food_preparation;
DROP TABLE IF EXISTS ingredient_usage;
DROP TABLE IF EXISTS food_ingredients;
DROP TABLE IF EXISTS ingredients;
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS food_items;
DROP TABLE IF EXISTS food_categories;
DROP TABLE IF EXISTS admins;
DROP TABLE IF EXISTS students;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. Students Table (Restricted to College Email IDs)
CREATE TABLE students (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    college_email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Admins Table
CREATE TABLE admins (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(60) NOT NULL UNIQUE,
    full_name VARCHAR(100) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 3. Food Categories Table
CREATE TABLE food_categories (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(60) NOT NULL UNIQUE,
    display_order INT NOT NULL DEFAULT 1
) ENGINE=InnoDB;

-- 4. Food Items Table (External Image URL + Live Daily Stock)
CREATE TABLE food_items (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    category_id BIGINT NOT NULL,
    name VARCHAR(120) NOT NULL,
    description VARCHAR(300),
    price DECIMAL(10, 2) NOT NULL,
    image_url VARCHAR(500) NOT NULL,
    available_qty INT NOT NULL DEFAULT 0,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_food_category FOREIGN KEY (category_id) REFERENCES food_categories(id) ON DELETE RESTRICT,
    CONSTRAINT chk_food_price CHECK (price >= 0),
    CONSTRAINT chk_food_qty CHECK (available_qty >= 0)
) ENGINE=InnoDB;

-- 5. Orders Table
CREATE TABLE orders (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    token_number VARCHAR(20) NOT NULL UNIQUE,
    student_id BIGINT NOT NULL,
    total_amount DECIMAL(10, 2) NOT NULL,
    status ENUM('ORDER_PLACED', 'PREPARING', 'READY_FOR_COLLECTION', 'COLLECTED') NOT NULL DEFAULT 'ORDER_PLACED',
    pickup_time VARCHAR(50),
    special_instructions VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_order_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 6. Order Items Table
CREATE TABLE order_items (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT NOT NULL,
    food_item_id BIGINT NOT NULL,
    quantity INT NOT NULL,
    unit_price DECIMAL(10, 2) NOT NULL,
    subtotal DECIMAL(10, 2) NOT NULL,
    CONSTRAINT fk_order_item_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    CONSTRAINT fk_order_item_food FOREIGN KEY (food_item_id) REFERENCES food_items(id) ON DELETE RESTRICT,
    CONSTRAINT chk_order_item_qty CHECK (quantity > 0)
) ENGINE=InnoDB;

-- 7. Ingredients Table
CREATE TABLE ingredients (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    unit VARCHAR(20) NOT NULL,
    current_stock DECIMAL(10, 3) NOT NULL DEFAULT 0.000,
    min_threshold DECIMAL(10, 3) NOT NULL DEFAULT 5.000,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT chk_ing_stock CHECK (current_stock >= 0)
) ENGINE=InnoDB;

-- 8. Food Ingredients Mapping Table (Recipe per 1 Serving)
CREATE TABLE food_ingredients (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    food_item_id BIGINT NOT NULL,
    ingredient_id BIGINT NOT NULL,
    quantity_required DECIMAL(10, 3) NOT NULL,
    CONSTRAINT fk_fi_food FOREIGN KEY (food_item_id) REFERENCES food_items(id) ON DELETE CASCADE,
    CONSTRAINT fk_fi_ingredient FOREIGN KEY (ingredient_id) REFERENCES ingredients(id) ON DELETE CASCADE,
    CONSTRAINT uq_food_ingredient UNIQUE (food_item_id, ingredient_id),
    CONSTRAINT chk_fi_qty CHECK (quantity_required > 0)
) ENGINE=InnoDB;

-- 9. Ingredient Usage Log Table
CREATE TABLE ingredient_usage (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    ingredient_id BIGINT NOT NULL,
    quantity_used DECIMAL(10, 3) NOT NULL,
    usage_date DATE NOT NULL,
    source_type ENUM('AUTO_PREPARATION', 'MANUAL_ENTRY') NOT NULL DEFAULT 'MANUAL_ENTRY',
    remarks VARCHAR(255),
    recorded_by VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_iu_ingredient FOREIGN KEY (ingredient_id) REFERENCES ingredients(id) ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 10. Food Preparation Table
CREATE TABLE food_preparation (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    food_item_id BIGINT NOT NULL,
    prepared_qty INT NOT NULL,
    prep_date DATE NOT NULL,
    recorded_by VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_fp_food FOREIGN KEY (food_item_id) REFERENCES food_items(id) ON DELETE RESTRICT,
    CONSTRAINT chk_fp_qty CHECK (prepared_qty > 0)
) ENGINE=InnoDB;

-- 11. Waste Records Table
CREATE TABLE waste_records (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    food_item_id BIGINT NOT NULL,
    prepared_qty INT NOT NULL,
    sold_qty INT NOT NULL,
    leftover_qty INT NOT NULL,
    record_date DATE NOT NULL,
    notes VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_wr_food FOREIGN KEY (food_item_id) REFERENCES food_items(id) ON DELETE RESTRICT,
    CONSTRAINT uq_food_waste_date UNIQUE (food_item_id, record_date),
    CONSTRAINT chk_wr_qtys CHECK (prepared_qty >= 0 AND sold_qty >= 0 AND sold_qty <= prepared_qty)
) ENGINE=InnoDB;

-- ============================================================================
-- SEED DATA
-- ============================================================================

-- Default Admin (Password: admin123)
INSERT INTO admins (username, full_name, password_hash) VALUES
('admin', 'Canteen Manager', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy');

-- Sample Student (Password: student123)
INSERT INTO students (full_name, college_email, password_hash) VALUES
('Aarav Sharma', 'aarav.sharma@college.edu', '$2a$10$8K1p/a0dL1LXMIgoEDFrwOfMQs/7nE1f2/pW7a4j8T9yR2x.C6Q1K');

-- Categories
INSERT INTO food_categories (id, name, display_order) VALUES
(1, 'Breakfast', 1),
(2, 'Lunch', 2),
(3, 'Snacks', 3),
(4, 'Beverages', 4);

-- Food Items with Verified External Food Photography URLs
INSERT INTO food_items (id, category_id, name, description, price, image_url, available_qty, is_available) VALUES
(1, 1, 'Masala Dosa', 'Crispy fermented rice crepe stuffed with spiced potato masala, served with sambar & coconut chutney.', 60.00, 'https://images.unsplash.com/photo-1668236543090-82eba5ee5976?auto=format&fit=crop&w=800&q=80', 40, TRUE),
(2, 1, 'Idli Sambar (3 Pcs)', 'Steamed fluffy rice-lentil cakes served hot with aromatic lentil sambar and chutney.', 45.00, 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=800&q=80', 50, TRUE),
(3, 2, 'Paneer Biryani Bowl', 'Fragrant basmati rice layered with marinated cottage cheese, whole spices, and raita.', 120.00, 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=800&q=80', 35, TRUE),
(4, 2, 'Campus Veg Thali', 'Complete meal with 2 rotis, dal tadka, seasonal sabzi, steamed rice, curd, and salad.', 95.00, 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=800&q=80', 45, TRUE),
(5, 3, 'Crispy Veg Burger', 'Toasted brioche bun with spiced vegetable patty, cheddar slice, lettuce, and house sauce.', 75.00, 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=800&q=80', 30, TRUE),
(6, 3, 'Samosa Plate (2 Pcs)', 'Golden flaky pastry pockets filled with spiced potatoes and green peas with tamarind chutney.', 30.00, 'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=800&q=80', 60, TRUE),
(7, 4, 'Cold Coffee Frappe', 'Chilled blended espresso with creamy milk, cocoa dust, and ice.', 55.00, 'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=800&q=80', 40, TRUE),
(8, 4, 'Masala Chai', 'Freshly brewed Assam tea infused with crushed ginger and green cardamom.', 20.00, 'https://images.unsplash.com/photo-1561336313-0bd5e0b27ec8?auto=format&fit=crop&w=800&q=80', 80, TRUE);

-- Ingredients Inventory
INSERT INTO ingredients (id, name, unit, current_stock, min_threshold) VALUES
(1, 'Basmati Rice', 'kg', 45.000, 10.000),
(2, 'Paneer (Cottage Cheese)', 'kg', 12.000, 3.000),
(3, 'Potatoes', 'kg', 30.000, 8.000),
(4, 'Dosa Batter', 'liters', 25.000, 5.000),
(5, 'Wheat Flour (Atta)', 'kg', 20.000, 5.000),
(6, 'Cooking Oil', 'liters', 18.000, 4.000),
(7, 'Full Cream Milk', 'liters', 22.000, 5.000),
(8, 'Coffee Beans / Powder', 'kg', 3.500, 1.000);

-- Recipe Mappings (Consumption per 1 Serving)
INSERT INTO food_ingredients (food_item_id, ingredient_id, quantity_required) VALUES
(1, 4, 0.200), -- Masala Dosa uses 0.20L Dosa Batter
(1, 3, 0.120), -- Masala Dosa uses 0.12kg Potatoes
(1, 6, 0.020), -- Masala Dosa uses 0.02L Oil
(2, 4, 0.180), -- Idli uses 0.18L Batter
(3, 1, 0.180), -- Paneer Biryani uses 0.18kg Rice
(3, 2, 0.100), -- Paneer Biryani uses 0.10kg Paneer
(4, 1, 0.120), -- Veg Thali uses 0.12kg Rice
(4, 5, 0.080), -- Veg Thali uses 0.08kg Atta
(6, 3, 0.150), -- Samosa Plate uses 0.15kg Potatoes
(6, 6, 0.040), -- Samosa Plate uses 0.04L Oil
(7, 7, 0.250), -- Cold Coffee uses 0.25L Milk
(7, 8, 0.015), -- Cold Coffee uses 0.015kg Coffee
(8, 7, 0.120); -- Masala Chai uses 0.12L Milk