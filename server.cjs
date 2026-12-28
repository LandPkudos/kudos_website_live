const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { randomUUID } = require('node:crypto');

const dataDir = process.env.KUDOS_DATA_DIR || path.join(__dirname, 'data');
fs.mkdirSync(dataDir, { recursive: true });
const db = new DatabaseSync(path.join(dataDir, 'kudos.sqlite'));
db.exec(`PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS customers (
    id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL, address TEXT NOT NULL, updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY, customer_id INTEGER NOT NULL REFERENCES customers(id),
    created_at TEXT NOT NULL, items TEXT NOT NULL, total INTEGER NOT NULL,
    delivery_address TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'requested'
  );`);
const saveOrder = db.prepare('INSERT INTO orders (id, customer_id, created_at, items, total, delivery_address) VALUES (?, ?, ?, ?, ?, ?)');
const saveCustomer = db.prepare(`INSERT INTO customers (name, email, phone, address, updated_at) VALUES (?, ?, ?, ?, ?)
  ON CONFLICT(email) DO UPDATE SET name=excluded.name, phone=excluded.phone, address=excluded.address, updated_at=excluded.updated_at`);
const findCustomer = db.prepare('SELECT id FROM customers WHERE email = ?');
const downloads = new Set(["KUDOS Price List WEF 01.09.2026.pdf", "Kudos-products-by-category.csv"]);
const mime = { '.csv': 'text/csv; charset=utf-8', '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.gif': 'image/gif', '.pdf': 'application/pdf', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };

function reply(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; if (body.length > 100000) { reject(new Error('Request too large')); req.destroy(); } });
    req.on('end', () => { try { resolve(JSON.parse(body)); } catch { reject(new Error('Invalid request')); } });
    req.on('error', reject);
  });
}
function recordOrder(body) {
  const customer = body?.customer || {};
  const name = String(customer.name || '').trim();
  const email = String(customer.email || '').trim().toLowerCase();
  const phone = String(customer.phone || '').trim();
  const address = String(customer.address || '').trim();
  if (!name || !phone || !address || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !Array.isArray(body.items) || !body.items.length || body.items.length > 200) throw new Error('Complete the customer details and cart.');
  const items = body.items.map(item => {
    if (!item || typeof item.name !== 'string' || !Number.isSafeInteger(item.qty) || item.qty < 1 || !Number.isSafeInteger(item.price) || item.price < 0) throw new Error('Invalid order item.');
    return { code: String(item.code || ''), name: item.name, size: String(item.size || ''), color: String(item.color || ''), price: item.price, qty: item.qty };
  });
  const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);
  if (!Number.isSafeInteger(total)) throw new Error('Invalid order total.');
  const id = 'KB-' + randomUUID();
  const date = new Date().toISOString();
  db.exec('BEGIN');
  try {
    saveCustomer.run(name, email, phone, address, date);
    saveOrder.run(id, findCustomer.get(email).id, date, JSON.stringify(items), total, address);
    db.exec('COMMIT');
  } catch (error) { db.exec('ROLLBACK'); throw error; }
  return { id, total };
}

if (require.main === module) http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/api/orders' && req.method === 'POST') {
      const body = await readBody(req);
      return reply(res, 201, recordOrder(body));
    }
    if (req.method !== 'GET') return reply(res, 405, { error: 'Method not allowed' });
    const relative = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
    const file = path.resolve(__dirname, relative);
    const rootFile = path.dirname(file) === __dirname && ['.html', '.css', '.js'].includes(path.extname(file));
    const assetFile = file.startsWith(path.join(__dirname, 'assets') + path.sep);
    if ((!rootFile && !assetFile && !downloads.has(relative)) || !mime[path.extname(file).toLowerCase()] || !fs.existsSync(file) || !fs.statSync(file).isFile()) return reply(res, 404, { error: 'Not found' });
    res.writeHead(200, { 'Content-Type': mime[path.extname(file).toLowerCase()] });
    fs.createReadStream(file).pipe(res);
  } catch (error) { if (!res.headersSent) reply(res, 400, { error: error.message || 'Unable to save order' }); }
}).listen(Number(process.env.PORT || 3000), '127.0.0.1', () => console.log(`Kudos running at http://127.0.0.1:${process.env.PORT || 3000}`));

module.exports = { recordOrder, db };
