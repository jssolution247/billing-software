-- billing_system schema + common columns
-- status: 1 = active (create), 2 = deleted (soft delete)
-- created_at / updated_at: current timestamps
--
-- Fresh DB: run Section 1 then Section 3
-- Existing DB: run Section 2 then Section 3

CREATE DATABASE IF NOT EXISTS billing_system;
USE billing_system;

-- =============================================================================
-- Section 1: CREATE TABLE (fresh install)
-- =============================================================================

CREATE TABLE IF NOT EXISTS roles (
    role_id INT NOT NULL AUTO_INCREMENT,
    role_code VARCHAR(50) NULL,
    role_name VARCHAR(100) NULL,
    description TEXT NULL,
    role_status VARCHAR(20) NULL DEFAULT 'Active',
    landing_page VARCHAR(100) NULL,
    status TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (role_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS users (
    user_id INT NOT NULL AUTO_INCREMENT,
    username VARCHAR(100) NULL,
    email VARCHAR(150) NULL,
    password_hash VARCHAR(255) NULL,
    role_id INT NULL,
    status TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id),
    KEY idx_users_role_id (role_id),
    CONSTRAINT users_ibfk_1 FOREIGN KEY (role_id) REFERENCES roles (role_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS role_permissions (
    id INT NOT NULL AUTO_INCREMENT,
    role_id INT NOT NULL,
    module_name VARCHAR(100) NULL,
    menu_item VARCHAR(100) NULL,
    status TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_role_permissions_role_id (role_id),
    CONSTRAINT role_permissions_ibfk_1 FOREIGN KEY (role_id) REFERENCES roles (role_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS customer (
    customer_id INT NOT NULL AUTO_INCREMENT,
    customer_name VARCHAR(150) NULL,
    company_name VARCHAR(150) NULL,
    customer_code VARCHAR(50) NULL,
    status TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (customer_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS customer_contact_details (
    id INT NOT NULL AUTO_INCREMENT,
    customer_id INT NOT NULL,
    email VARCHAR(150) NULL,
    phone VARCHAR(50) NULL,
    alternate_phone VARCHAR(50) NULL,
    address TEXT NULL,
    city VARCHAR(100) NULL,
    state VARCHAR(100) NULL,
    service_start_date DATE NULL,
    status TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_contact_customer_id (customer_id),
    CONSTRAINT customer_contact_details_ibfk_1 FOREIGN KEY (customer_id) REFERENCES customer (customer_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS item_master (
    item_id INT NOT NULL AUTO_INCREMENT,
    item_code VARCHAR(50) NULL,
    item_name VARCHAR(150) NULL,
    description TEXT NULL,
    status TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (item_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS item_master_price (
    id INT NOT NULL AUTO_INCREMENT,
    item_id INT NOT NULL,
    min_qty INT NULL,
    max_qty INT NULL,
    total_price DECIMAL(12,2) NULL,
    net_amount DECIMAL(12,2) NULL,
    gst_amount DECIMAL(12,2) NULL,
    status TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_item_price_item_id (item_id),
    CONSTRAINT item_master_price_ibfk_1 FOREIGN KEY (item_id) REFERENCES item_master (item_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS billing (
    bill_id INT NOT NULL AUTO_INCREMENT,
    customer_id INT NULL,
    bill_date DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    sub_total DECIMAL(12,2) NULL,
    cgst_total DECIMAL(12,2) NULL,
    sgst_total DECIMAL(12,2) NULL,
    local_loading_charges DECIMAL(10,2) NOT NULL DEFAULT 0,
    discount DECIMAL(10,2) NOT NULL DEFAULT 0,
    invoice_number VARCHAR(50) NULL,
    grand_total DECIMAL(12,2) NULL,
    bill_type VARCHAR(50) NULL,
    payment_status VARCHAR(50) NULL,
    status TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (bill_id),
    KEY idx_billing_customer_id (customer_id),
    CONSTRAINT billing_ibfk_1 FOREIGN KEY (customer_id) REFERENCES customer (customer_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS billing_details (
    bill_detail_id INT NOT NULL AUTO_INCREMENT,
    bill_id INT NOT NULL,
    item_id INT NULL,
    quantity INT NULL,
    unit_price DECIMAL(12,2) NULL,
    net_amount DECIMAL(12,2) NULL,
    cgst_amount DECIMAL(12,2) NULL,
    sgst_amount DECIMAL(12,2) NULL,
    total_amount DECIMAL(12,2) NULL,
    status TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (bill_detail_id),
    KEY idx_billing_details_bill_id (bill_id),
    KEY idx_billing_details_item_id (item_id),
    CONSTRAINT billing_details_ibfk_1 FOREIGN KEY (bill_id) REFERENCES billing (bill_id),
    CONSTRAINT billing_details_ibfk_2 FOREIGN KEY (item_id) REFERENCES item_master (item_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS billing_payment (
    payment_id INT NOT NULL AUTO_INCREMENT,
    bill_id INT NOT NULL,
    amount_paid DECIMAL(12,2) NULL,
    payment_method VARCHAR(50) NULL,
    payment_date DATETIME NULL,
    transaction_reference VARCHAR(100) NULL,
    note VARCHAR(500) NULL,
    status TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (payment_id),
    KEY idx_billing_payment_bill_id (bill_id),
    CONSTRAINT billing_payment_ibfk_1 FOREIGN KEY (bill_id) REFERENCES billing (bill_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS employees (
    employee_id INT NOT NULL AUTO_INCREMENT,
    title VARCHAR(10) NULL,
    employee_name VARCHAR(150) NOT NULL,
    date_of_birth DATE NULL,
    mobile_number VARCHAR(20) NULL,
    blood_group VARCHAR(10) NULL,
    licence VARCHAR(100) NULL,
    id_proof VARCHAR(100) NULL,
    role_name VARCHAR(100) NULL,
    salary DECIMAL(12,2) NOT NULL DEFAULT 0,
    password_hash VARCHAR(255) NULL,
    status TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (employee_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS user_salary (
    salary_id INT NOT NULL AUTO_INCREMENT,
    salary_date DATE NOT NULL,
    user_id INT NULL,
    employee_id INT NULL,
    employee_name VARCHAR(150) NOT NULL,
    salary_type VARCHAR(30) NOT NULL DEFAULT 'Month wise',
    advance_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    place VARCHAR(150) NULL,
    wages DECIMAL(12,2) NOT NULL DEFAULT 0,
    over_time DECIMAL(12,2) NOT NULL DEFAULT 0,
    salary DECIMAL(12,2) NOT NULL DEFAULT 0,
    sub_total DECIMAL(12,2) NOT NULL DEFAULT 0,
    status TINYINT NOT NULL DEFAULT 1,
    created_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (salary_id),
    KEY idx_user_salary_user_id (user_id),
    CONSTRAINT user_salary_ibfk_1 FOREIGN KEY (user_id) REFERENCES users (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =============================================================================
-- Section 2: UPDATE / ALTER existing tables (add status, created_at, updated_at)
-- Run this on the current billing_system database.
-- =============================================================================

DELIMITER $$

DROP PROCEDURE IF EXISTS add_column_if_missing $$
CREATE PROCEDURE add_column_if_missing(
    IN p_table VARCHAR(64),
    IN p_column VARCHAR(64),
    IN p_definition VARCHAR(255)
)
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = p_table
          AND COLUMN_NAME = p_column
    ) THEN
        SET @ddl = CONCAT('ALTER TABLE `', p_table, '` ADD COLUMN `', p_column, '` ', p_definition);
        PREPARE stmt FROM @ddl;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END $$

DROP PROCEDURE IF EXISTS rename_roles_status_if_needed $$
CREATE PROCEDURE rename_roles_status_if_needed()
BEGIN
    DECLARE v_type VARCHAR(64) DEFAULT NULL;

    SELECT DATA_TYPE INTO v_type
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'roles'
      AND COLUMN_NAME = 'status'
    LIMIT 1;

    IF v_type IN ('varchar', 'char', 'text', 'tinytext', 'mediumtext') THEN
        SET @ddl = 'ALTER TABLE `roles` CHANGE COLUMN `status` `role_status` VARCHAR(20) NULL DEFAULT ''Active''';
        PREPARE stmt FROM @ddl;
        EXECUTE stmt;
        DEALLOCATE PREPARE stmt;
    END IF;
END $$

DELIMITER ;

CALL rename_roles_status_if_needed();
CALL add_column_if_missing('roles', 'role_status', 'VARCHAR(20) NULL DEFAULT ''Active''');

CALL add_column_if_missing('roles', 'status', 'TINYINT NOT NULL DEFAULT 1');
CALL add_column_if_missing('roles', 'created_at', 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP');
CALL add_column_if_missing('roles', 'updated_at', 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

CALL add_column_if_missing('users', 'status', 'TINYINT NOT NULL DEFAULT 1');
CALL add_column_if_missing('users', 'created_at', 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP');
CALL add_column_if_missing('users', 'updated_at', 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

CALL add_column_if_missing('role_permissions', 'status', 'TINYINT NOT NULL DEFAULT 1');
CALL add_column_if_missing('role_permissions', 'created_at', 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP');
CALL add_column_if_missing('role_permissions', 'updated_at', 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

CALL add_column_if_missing('customer', 'status', 'TINYINT NOT NULL DEFAULT 1');
CALL add_column_if_missing('customer', 'created_at', 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP');
CALL add_column_if_missing('customer', 'updated_at', 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

CALL add_column_if_missing('customer_contact_details', 'status', 'TINYINT NOT NULL DEFAULT 1');
CALL add_column_if_missing('customer_contact_details', 'created_at', 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP');
CALL add_column_if_missing('customer_contact_details', 'updated_at', 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

CALL add_column_if_missing('item_master', 'status', 'TINYINT NOT NULL DEFAULT 1');
CALL add_column_if_missing('item_master', 'created_at', 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP');
CALL add_column_if_missing('item_master', 'updated_at', 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

CALL add_column_if_missing('item_master_price', 'status', 'TINYINT NOT NULL DEFAULT 1');
CALL add_column_if_missing('item_master_price', 'created_at', 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP');
CALL add_column_if_missing('item_master_price', 'updated_at', 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

CALL add_column_if_missing('billing', 'status', 'TINYINT NOT NULL DEFAULT 1');
CALL add_column_if_missing('billing', 'created_at', 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP');
CALL add_column_if_missing('billing', 'updated_at', 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

CALL add_column_if_missing('billing_details', 'status', 'TINYINT NOT NULL DEFAULT 1');
CALL add_column_if_missing('billing_details', 'created_at', 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP');
CALL add_column_if_missing('billing_details', 'updated_at', 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

CALL add_column_if_missing('billing_payment', 'status', 'TINYINT NOT NULL DEFAULT 1');
CALL add_column_if_missing('billing_payment', 'created_at', 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP');
CALL add_column_if_missing('billing_payment', 'updated_at', 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP');

DROP PROCEDURE IF EXISTS add_column_if_missing;
DROP PROCEDURE IF EXISTS rename_roles_status_if_needed;

-- =============================================================================
-- Section 3: Backfill existing rows as active
-- =============================================================================

UPDATE roles SET status = 1 WHERE status IS NULL OR status = 0;
UPDATE users SET status = 1 WHERE status IS NULL OR status = 0;
UPDATE role_permissions SET status = 1 WHERE status IS NULL OR status = 0;
UPDATE customer SET status = 1 WHERE status IS NULL OR status = 0;
UPDATE customer_contact_details SET status = 1 WHERE status IS NULL OR status = 0;
UPDATE item_master SET status = 1 WHERE status IS NULL OR status = 0;
UPDATE item_master_price SET status = 1 WHERE status IS NULL OR status = 0;
UPDATE billing SET status = 1 WHERE status IS NULL OR status = 0;
UPDATE billing_details SET status = 1 WHERE status IS NULL OR status = 0;
UPDATE billing_payment SET status = 1 WHERE status IS NULL OR status = 0;

UPDATE roles SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL;
UPDATE users SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL;
UPDATE role_permissions SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL;
UPDATE customer SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL;
UPDATE customer_contact_details SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL;
UPDATE item_master SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL;
UPDATE item_master_price SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL;
UPDATE billing SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL;
UPDATE billing_details SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL;
UPDATE billing_payment SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL;

UPDATE roles SET updated_at = CURRENT_TIMESTAMP WHERE updated_at IS NULL;
UPDATE users SET updated_at = CURRENT_TIMESTAMP WHERE updated_at IS NULL;
UPDATE role_permissions SET updated_at = CURRENT_TIMESTAMP WHERE updated_at IS NULL;
UPDATE customer SET updated_at = CURRENT_TIMESTAMP WHERE updated_at IS NULL;
UPDATE customer_contact_details SET updated_at = CURRENT_TIMESTAMP WHERE updated_at IS NULL;
UPDATE item_master SET updated_at = CURRENT_TIMESTAMP WHERE updated_at IS NULL;
UPDATE item_master_price SET updated_at = CURRENT_TIMESTAMP WHERE updated_at IS NULL;
UPDATE billing SET updated_at = CURRENT_TIMESTAMP WHERE updated_at IS NULL;
UPDATE billing_details SET updated_at = CURRENT_TIMESTAMP WHERE updated_at IS NULL;
UPDATE billing_payment SET updated_at = CURRENT_TIMESTAMP WHERE updated_at IS NULL;
