-- ==========================================
-- SMART-MATCH CAMPUS RECOVERY SYSTEM SCHEMA
-- ==========================================
-- Tables: Users, Categories, Locations, Items, Potential_Matches

DROP DATABASE IF EXISTS CampusLostFound;
CREATE DATABASE CampusLostFound;
USE CampusLostFound;

-- -----------------------------------------------------------------------------
-- 1. DDL Script (Table Creation with Strict Constraints)
-- -----------------------------------------------------------------------------

CREATE TABLE Users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    roll_no VARCHAR(20) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    phone VARCHAR(15),
    karma_points INT DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE Categories (
    cat_id INT AUTO_INCREMENT PRIMARY KEY,
    cat_name VARCHAR(50) UNIQUE NOT NULL,
    description VARCHAR(255)
);

CREATE TABLE Locations (
    loc_id INT AUTO_INCREMENT PRIMARY KEY,
    building_name VARCHAR(100) UNIQUE NOT NULL
);

CREATE TABLE Items (
    item_id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(150) NOT NULL,
    cat_id INT NOT NULL,
    status ENUM('Lost', 'Found', 'Resolved', 'Charity/Auction') NOT NULL DEFAULT 'Lost',
    description TEXT,
    image_url VARCHAR(255),
    reported_by INT NOT NULL,
    date_reported DATE NOT NULL,
    loc_id INT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (cat_id) REFERENCES Categories(cat_id) ON DELETE RESTRICT,
    FOREIGN KEY (reported_by) REFERENCES Users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (loc_id) REFERENCES Locations(loc_id) ON DELETE RESTRICT
);

CREATE TABLE Custody_Log (
    log_id INT AUTO_INCREMENT PRIMARY KEY,
    item_id INT NOT NULL,
    handled_by INT NOT NULL,
    building_loc VARCHAR(100) NOT NULL,
    action_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    notes VARCHAR(255),
    FOREIGN KEY (item_id) REFERENCES Items(item_id) ON DELETE CASCADE,
    FOREIGN KEY (handled_by) REFERENCES Users(user_id) ON DELETE RESTRICT
);

CREATE TABLE Bounties (
    bounty_id INT AUTO_INCREMENT PRIMARY KEY,
    item_id INT NOT NULL,
    reward_desc VARCHAR(255) NOT NULL,
    status ENUM('Active', 'Claimed', 'Expired') DEFAULT 'Active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (item_id) REFERENCES Items(item_id) ON DELETE CASCADE
);

CREATE TABLE Potential_Matches (
    match_id INT AUTO_INCREMENT PRIMARY KEY,
    lost_item_id INT NOT NULL,
    found_item_id INT NOT NULL,
    match_score INT DEFAULT 100,
    match_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status ENUM('Pending', 'Approved', 'Rejected') DEFAULT 'Pending',
    FOREIGN KEY (lost_item_id) REFERENCES Items(item_id) ON DELETE CASCADE,
    FOREIGN KEY (found_item_id) REFERENCES Items(item_id) ON DELETE CASCADE,
    UNIQUE (lost_item_id, found_item_id)
);

-- -----------------------------------------------------------------------------
-- 2. PL/SQL Elements (Triggers and Procedures)
-- -----------------------------------------------------------------------------
DELIMITER $$

-- TRIGGER: Auto_Match_Trigger
-- Fires after an item is inserted. Standard implementation matching Categories.
CREATE TRIGGER Auto_Match_Trigger
AFTER INSERT ON Items
FOR EACH ROW
BEGIN
    IF NEW.status = 'Lost' THEN
        INSERT IGNORE INTO Potential_Matches (lost_item_id, found_item_id, match_score, status)
        SELECT NEW.item_id, item_id, 100, 'Pending'
        FROM Items
        WHERE status = 'Found' AND cat_id = NEW.cat_id AND is_active = TRUE;
    ELSEIF NEW.status = 'Found' THEN
        INSERT IGNORE INTO Potential_Matches (lost_item_id, found_item_id, match_score, status)
        SELECT item_id, NEW.item_id, 100, 'Pending'
        FROM Items
        WHERE status = 'Lost' AND cat_id = NEW.cat_id AND is_active = TRUE;
    END IF;
END$$

-- PROCEDURE: Generate_Recovery_Report
CREATE PROCEDURE Generate_Recovery_Report(IN r_year INT, IN r_month INT)
BEGIN
    SELECT 
        status AS 'Item Status',
        COUNT(item_id) AS 'Total Items'
    FROM Items
    WHERE YEAR(date_reported) = r_year AND MONTH(date_reported) = r_month AND is_active = TRUE
    GROUP BY status;
END$$

-- EVENT: Automated_Charity_Migration
-- Runs daily to age out 90-day-old Found items
CREATE EVENT Automated_Charity_Migration
ON SCHEDULE EVERY 1 DAY
STARTS CURRENT_TIMESTAMP
DO
BEGIN
    UPDATE Items
    SET status = 'Charity/Auction'
    WHERE status = 'Found' 
      AND date_reported < DATE_SUB(CURDATE(), INTERVAL 90 DAY)
      AND is_active = TRUE;
END$$

DELIMITER ;

SET GLOBAL event_scheduler = ON;

-- -----------------------------------------------------------------------------
-- 3. DML Script (Sample Data Insertion)
-- -----------------------------------------------------------------------------

INSERT INTO Users (name, roll_no, email, phone, karma_points) VALUES
('Alice Johnson', 'CS2023001', 'alice.j@campus.edu', '555-0101', 10),
('Bob Smith',     'EE2023045', 'bob.s@campus.edu',   '555-0102', 0),
('Charlie Brown', 'ME2022099', 'charlie.b@campus.edu', '555-0103', 50),
('Diana Prince',  'CS2021005', 'diana.p@campus.edu', '555-0104', 150),
('Evan Wright',   'CE2024012', 'evan.w@campus.edu',  '555-0105', 0),
('Fiona Davis',   'CS2023089', 'fiona.d@campus.edu', '555-0106', 20),
('George Clark',  'EE2021067', 'george.c@campus.edu', '555-0107', 0),
('Hannah Abbott', 'ME2023101', 'hannah.a@campus.edu', '555-0108', 5),
('Ian Miller',    'CE2022099', 'ian.m@campus.edu',    '555-0109', 250),
('Julia Roberts', 'CS2024045', 'julia.r@campus.edu',  '555-0110', 0);

INSERT INTO Categories (cat_name, description) VALUES
('Electronics', 'Phones, laptops, chargers, headphones, etc.'),
('Stationery',  'Pens, notebooks, calculators, folders.'),
('IDs & Cards', 'Student ID cards, library cards, credit cards.'),
('Keys',        'Hostel keys, bike keys, car keys.'),
('Bags',        'Backpacks, handbags, laptop bags.'),
('Clothing',    'Jackets, sweaters, scarves, caps.'),
('Books',       'Textbooks, library books, novels.'),
('Watches',     'Wristwatches, smartwatches.'),
('Umbrellas',   'Rain umbrellas, parasols.'),
('Miscellaneous', 'Any items that do not fit into other categories.');

INSERT INTO Locations (building_name) VALUES
('Library'),
('Cafeteria'),
('Auditorium'),
('Room 304'),
('Playground'),
('Main Gate'),
('Hostel 1'),
('Hostel 2'),
('Gymnasium'),
('Admin Block');

INSERT INTO Items (title, cat_id, status, description, reported_by, date_reported, loc_id) VALUES
('iPhone 13 Black',         1, 'Lost',  'Black case, screen cracked at bottom.',   1, '2023-09-01', 1),
('Casio Calculator',        2, 'Lost',  'Scientific calculator fs-991ex.',         2, '2023-09-02', 4),
('Student ID - Alice',      3, 'Lost',  'Alice Johnson CS2023001 ID Card.',        1, '2023-09-03', 2),
('Hostel Room Key 202',     4, 'Found', 'Found a single key with blue keychain.',  5, '2023-09-04', 5),
('Dell Laptop Charger',     1, 'Found', 'Original Dell 65W charger.',              6, '2023-09-05', 1),
('Blue Backpack',           5, 'Lost',  'Nike backpack with a water bottle.',      8, '2023-09-06', 6),
('Found iPhone 13',         1, 'Found', 'Black iPhone 13 found near shelves.',     3, '2023-09-07', 1),
('Winter Jacket (L)',       6, 'Lost',  'Grey hoodie jacket size L.',              4, '2023-09-08', 3),
('Engineering Maths Book',  7, 'Found', 'BS Grewal 43rd Edition.',                 9, '2023-09-09', 4),
('Student ID Card',         3, 'Found', 'Card for CS2023001.',                     10, '2023-09-10', 2);

-- Note: Potential_Matches will have rows added by the trigger, but we'll add some manually to reach 10 rows.
INSERT IGNORE INTO Potential_Matches (lost_item_id, found_item_id, status) VALUES
(1, 7, 'Pending'),
(3, 10, 'Approved'),
(2, 5, 'Rejected'),
(6, 4, 'Rejected'),
(2, 9, 'Rejected'),
(8, 4, 'Rejected'),
(1, 5, 'Rejected'),
(3, 4, 'Rejected'),
(8, 9, 'Rejected'),
(6, 9, 'Rejected');

INSERT INTO Bounties (item_id, reward_desc) VALUES
(1, '$50 Campus Cafe Card'),
(8, 'Free weekend pizza slice');

INSERT INTO Custody_Log (item_id, handled_by, building_loc, notes) VALUES
(4, 5, 'Hostel 1 Desk', 'Turned in by student'),
(5, 6, 'Library Front Desk', 'Found on table 4');

-- -----------------------------------------------------------------------------
-- 4. Sample Complex SQL Queries adjusted to new schema
-- -----------------------------------------------------------------------------

-- Item Details with Locations & Categories
SELECT i.title, c.cat_name, l.building_name as location, u.name as reported_by
FROM Items i
JOIN Categories c ON i.cat_id = c.cat_id
JOIN Locations l ON i.loc_id = l.loc_id
JOIN Users u ON i.reported_by = u.user_id
WHERE i.is_active = TRUE;

-- View of Approved items
CREATE OR REPLACE VIEW Approved_Matches_VW AS
SELECT u1.name AS 'Loser', u2.name AS 'Finder', i1.title AS 'Item', pm.match_date
FROM Potential_Matches pm
JOIN Items i1 ON pm.lost_item_id = i1.item_id
JOIN Items i2 ON pm.found_item_id = i2.item_id
JOIN Users u1 ON i1.reported_by = u1.user_id
JOIN Users u2 ON i2.reported_by = u2.user_id
WHERE pm.status = 'Approved';
