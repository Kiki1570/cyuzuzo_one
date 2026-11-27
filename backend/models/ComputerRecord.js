const { pool } = require("../db");

const toRecord = (row, history) => ({
  _id: String(row.id),
  id: String(row.id),
  personName: row.personName,
  computerName: row.computerName,
  status: row.status,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
  history
});

async function historyFor(recordIds, executor = pool) {
  if (!recordIds.length) return new Map();
  const placeholders = recordIds.map(() => "?").join(",");
  const [rows] = await executor.query(
    `SELECT record_id, status, admin_id, admin_name, note, created_at
     FROM record_history WHERE record_id IN (${placeholders}) ORDER BY created_at ASC, id ASC`,
    recordIds
  );
  const histories = new Map();
  for (const row of rows) {
    const key = String(row.record_id);
    if (!histories.has(key)) histories.set(key, []);
    histories.get(key).push({
      status: row.status,
      adminId: row.admin_id === null ? null : String(row.admin_id),
      adminName: row.admin_name,
      note: row.note,
      timestamp: row.created_at
    });
  }
  return histories;
}

async function getById(id, executor = pool) {
  const [rows] = await executor.execute(
    `SELECT cr.id, u.name AS personName, cr.computer_name AS computerName,
            cr.status, cr.created_at AS createdAt, cr.updated_at AS updatedAt
     FROM computer_records cr JOIN tracked_users u ON u.id = cr.user_id
     WHERE cr.id = ? LIMIT 1`,
    [id]
  );
  if (!rows[0]) return null;
  const histories = await historyFor([rows[0].id], executor);
  return toRecord(rows[0], histories.get(String(rows[0].id)) || []);
}

async function summary() {
  const [rows] = await pool.query("SELECT status, COUNT(*) AS total FROM computer_records GROUP BY status");
  const result = { total: 0, not_deposited: 0, deposited: 0, withdrawn: 0 };
  for (const row of rows) {
    result[row.status] = Number(row.total);
    result.total += Number(row.total);
  }
  return result;
}

async function list({ search, status }) {
  const clauses = [];
  const values = [];
  if (search) {
    clauses.push("(u.name LIKE ? OR cr.computer_name LIKE ?)");
    const term = `%${search}%`;
    values.push(term, term);
  }
  if (status !== "all") {
    clauses.push("cr.status = ?");
    values.push(status);
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const [rows] = await pool.execute(
    `SELECT cr.id, u.name AS personName, cr.computer_name AS computerName,
            cr.status, cr.created_at AS createdAt, cr.updated_at AS updatedAt
     FROM computer_records cr JOIN tracked_users u ON u.id = cr.user_id
     ${where} ORDER BY cr.updated_at DESC, cr.id DESC LIMIT 500`,
    values
  );
  const histories = await historyFor(rows.map((row) => row.id));
  return rows.map((row) => toRecord(row, histories.get(String(row.id)) || []));
}

async function create({ personName, computerName, admin }) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [userResult] = await connection.execute(
      "INSERT INTO tracked_users (name) VALUES (?)",
      [personName]
    );
    const [recordResult] = await connection.execute(
      "INSERT INTO computer_records (user_id, computer_name, status) VALUES (?, ?, 'not_deposited')",
      [userResult.insertId, computerName]
    );
    await connection.execute(
      "INSERT INTO record_history (record_id, status, admin_id, admin_name, note) VALUES (?, 'not_deposited', ?, ?, 'Record created')",
      [recordResult.insertId, admin.id, admin.name]
    );
    await connection.commit();
    return await getById(recordResult.insertId);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function changeStatus({ id, status, note, admin }) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute(
      "SELECT status FROM computer_records WHERE id = ? FOR UPDATE",
      [id]
    );
    if (!rows[0]) {
      await connection.rollback();
      return { notFound: true };
    }
    if (rows[0].status === status) {
      await connection.rollback();
      return { unchanged: true };
    }
    await connection.execute("UPDATE computer_records SET status = ? WHERE id = ?", [status, id]);
    await connection.execute(
      "INSERT INTO record_history (record_id, status, admin_id, admin_name, note) VALUES (?, ?, ?, ?, ?)",
      [id, status, admin.id, admin.name, note]
    );
    await connection.commit();
    return { record: await getById(id) };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = { summary, list, create, changeStatus };
