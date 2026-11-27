const { pool } = require("../db");

const asAdmin = (row) => row && ({
  id: String(row.id),
  name: row.name,
  email: row.email,
  passwordHash: row.password_hash
});

async function count() {
  const [[row]] = await pool.query("SELECT COUNT(*) AS total FROM admins");
  return Number(row.total);
}

async function createFirst({ name, email, passwordHash }) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.query("SELECT id FROM setup_mutex WHERE id = 1 FOR UPDATE");
    const [[row]] = await connection.query("SELECT COUNT(*) AS total FROM admins");
    if (Number(row.total) > 0) {
      await connection.rollback();
      return null;
    }
    const [result] = await connection.execute(
      "INSERT INTO admins (name, email, password_hash) VALUES (?, ?, ?)",
      [name, email, passwordHash]
    );
    const [rows] = await connection.execute(
      "SELECT id, name, email, password_hash FROM admins WHERE id = ?",
      [result.insertId]
    );
    await connection.commit();
    return asAdmin(rows[0]);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function findByEmail(email) {
  const [rows] = await pool.execute(
    "SELECT id, name, email, password_hash FROM admins WHERE email = ? LIMIT 1",
    [email]
  );
  return asAdmin(rows[0]);
}

async function findById(id) {
  const [rows] = await pool.execute(
    "SELECT id, name, email FROM admins WHERE id = ? LIMIT 1",
    [id]
  );
  return rows[0] && { id: String(rows[0].id), name: rows[0].name, email: rows[0].email };
}

module.exports = { count, createFirst, findByEmail, findById };
