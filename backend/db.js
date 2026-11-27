const mysql = require("mysql2/promise");

function databaseConfig() {
  if (process.env.DATABASE_URL) {
    const url = new URL(process.env.DATABASE_URL);
    return {
      host: url.hostname,
      port: Number(url.port || 3306),
      user: decodeURIComponent(url.username),
      password: decodeURIComponent(url.password),
      database: decodeURIComponent(url.pathname.replace(/^\//, "")),
      waitForConnections: true,
      connectionLimit: Number(process.env.DB_CONNECTION_LIMIT) || 10,
      queueLimit: 0,
      timezone: "Z",
      ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: true } : undefined
    };
  }

  return {
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "computer_deposit_tracker",
    waitForConnections: true,
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT) || 10,
    queueLimit: 0,
    timezone: "Z",
    ssl: process.env.DB_SSL === "true" ? { rejectUnauthorized: true } : undefined
  };
}

const pool = mysql.createPool(databaseConfig());

async function initializeDatabase() {
  const statements = [
    `CREATE TABLE IF NOT EXISTS admins (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(254) NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_admins_email (email)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`,
    `CREATE TABLE IF NOT EXISTS setup_mutex (
      id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
      description VARCHAR(40) NOT NULL
    ) ENGINE=InnoDB`,
    `CREATE TABLE IF NOT EXISTS tracked_users (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      KEY idx_tracked_users_name (name)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`,
    `CREATE TABLE IF NOT EXISTS computer_records (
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`,
    `CREATE TABLE IF NOT EXISTS record_history (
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`
  ];

  for (const statement of statements) await pool.query(statement);
  await pool.query("INSERT IGNORE INTO setup_mutex (id, description) VALUES (1, 'first admin setup')");
}

module.exports = { pool, initializeDatabase };
