const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const db = new DatabaseSync(path.join(process.env.KUDOS_DATA_DIR || path.join(__dirname, 'data'), 'kudos.sqlite'), { readOnly: true });
const email = process.argv[2]?.trim().toLowerCase();
const query = `SELECT o.id, o.created_at, o.status, c.name, c.email, c.phone, o.delivery_address, o.items, o.total
  FROM orders o JOIN customers c ON c.id = o.customer_id`;
const rows = email ? db.prepare(query + ' WHERE c.email = ? ORDER BY o.created_at DESC').all(email)
  : db.prepare(query + ' ORDER BY o.created_at DESC').all();
console.log(JSON.stringify(rows.map(row => ({ ...row, items: JSON.parse(row.items) })), null, 2));
db.close();
