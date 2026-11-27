CREATE DATABASE IF NOT EXISTS computer_deposit_tracker
  CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE computer_deposit_tracker;

CREATE TABLE IF NOT EXISTS admins (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(254) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_admins_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS setup_mutex (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  description VARCHAR(40) NOT NULL
) ENGINE=InnoDB;
INSERT IGNORE INTO setup_mutex (id, description) VALUES (1, 'first admin setup');

CREATE TABLE IF NOT EXISTS tracked_users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_tracked_users_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS computer_records (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  computer_name VARCHAR(120) NOT NULL,
  status ENUM('not_deposited', 'deposited', 'withdrawn') NOT NULL DEFAULT 'not_deposited',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_computer_records_status_updated (status, updated_at),
  KEY idx_computer_records_computer_name (computer_name),
  KEY idx_computer_records_user (user_id),
  CONSTRAINT fk_computer_records_user FOREIGN KEY (user_id) REFERENCES tracked_users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS record_history (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  record_id BIGINT UNSIGNED NOT NULL,
  status ENUM('not_deposited', 'deposited', 'withdrawn') NOT NULL,
  admin_id BIGINT UNSIGNED NULL,
  admin_name VARCHAR(100) NOT NULL,
  note VARCHAR(500) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_record_history_record_created (record_id, created_at),
  CONSTRAINT fk_record_history_record FOREIGN KEY (record_id) REFERENCES computer_records(id) ON DELETE CASCADE,
  CONSTRAINT fk_record_history_admin FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
