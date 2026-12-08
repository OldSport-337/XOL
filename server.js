// XOL shop server. No dependencies. Run: node server.js  (Node 18 or newer)
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PORT = process.env.PORT || 3000;
const FREE_SHIPPING_MIN = 75;  // subtotal (in dollars) from which shipping is free
const SHIPPING_FEE = 10;       // flat shipping fee below that
const FILE = path.join(__dirname, 'data.json');

// ---------- storage: one JSON file (swap for a real database when you grow) ----------
const seed = () => ({
  admin: null,
  orders: [],
  products: [
    ['Cloud Mug Set', 'Home', 28, '☕', 4.8, 'New', 24, 'Four stoneware mugs with a soft matte glaze. Dishwasher safe.'],
    ['Halo Desk Lamp', 'Home', 64, '💡', 4.6, '', 12, 'Dimmable LED lamp with a warm-to-cool dial and a weighted base.'],
    ['Pulse Earbuds', 'Tech', 89, '🎧', 4.5, 'Popular', 30, 'Wireless earbuds with noise cancelling and 28 hours of battery with the case.'],
    ['Orbit Watch', 'Tech', 149, '⌚', 4.4, '', 0, 'Tracks sleep, steps and workouts. Seven-day battery life.'],
    ['Drift Tote', 'Style', 52, '👜', 4.7, 'New', 18, 'Water-resistant canvas tote with an inside zip pocket.'],
    ['Field Sneakers', 'Style', 98, '👟', 4.9, '', 15, 'Lightweight everyday sneakers with a recycled mesh upper.'],
    ['Trail Bottle', 'Outdoors', 32, '🧴', 4.6, '', 40, 'Insulated steel bottle. Keeps drinks cold for 24 hours or hot for 12.'],
    ['Summit Pack', 'Outdoors', 120, '🎒', 4.8, 'Popular', 3, 'A 28-litre daypack with a padded laptop sleeve and a rain cover.'],
  ].map(([n, c, p, e, r, t, stock, d], i) => ({ id: 'p' + (i + 1), n, c, p, e, r, t, stock, sold: 0, d, ts: i + 1 })),
});
const db = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : seed();
const save = () => fs.writeFileSync(FILE, JSON.stringify(db, null, 2));
if (!fs.existsSync(FILE)) save();

// ---------- order statuses (older orders without a status start as "new") ----------
const STATUSES = ['new', 'paid', 'processing', 'shipped', 'delivered', 'cancelled'];
let migrated = false;
for (const o of db.orders) if (!o.status) {
  o.status = 'new';
  o.history = [{ ts: o.ts, from: null, to: 'new', by: 'system', note: 'Order placed' }];
  migrated = true;
}
if (migrated) save();

// ---------- helpers ----------
const str = (v, n) => String(v ?? '').trim().slice(0, n);
const num = v => Math.max(0, Number(v) || 0);
const cents = v => Math.round(v * 100) / 100;
const hash = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex');
const sessions = new Map();
const authed = req => {
  const t = (req.headers.authorization || '').replace('Bearer ', '');
  return (sessions.get(t) || 0) > Date.now();
};
const fails = {};
const recent = ip => (fails[ip] || []).filter(t => Date.now() - t < 60000);
const send = (res, code, obj) => {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(obj));
};
const body = req => new Promise((ok, no) => {
  let s = '';
  req.on('data', c => { s += c; if (s.length > 1e5) { req.destroy(); no(new Error('too big')); } });
  req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch (e) { no(e); } });
});

// ---------- customer: place an order (prices and stock are checked here, never trusted from the browser) ----------
function placeOrder(res, b) {
  const name = str(b.name, 100), email = str(b.email, 120), phone = str(b.phone, 30), addr = str(b.addr, 300);
  if (!name || !addr) return send(res, 400, { error: 'Please enter your name and address.' });
  if (!/^\S+@\S+$/.test(email)) return send(res, 400, { error: 'Please enter a valid email address.' });
  if (phone.length < 7) return send(res, 400, { error: 'Please enter a valid phone number.' });
  const want = Object.create(null);
  for (const l of Array.isArray(b.lines) ? b.lines : []) want[l.id] = (want[l.id] || 0) + Math.floor(num(l.q));
  const lines = [];
  for (const id in want) {
    const x = db.products.find(p => p.id === id);
    if (!x || want[id] < 1) return send(res, 400, { error: 'An item in your cart is no longer available.' });
    if (want[id] > x.stock) return send(res, 409, { error: x.stock ? `Only ${x.stock} of ${x.n} left.` : `${x.n} just sold out.` });
    lines.push({ id, n: x.n, q: want[id], p: x.p });
  }
  if (!lines.length) return send(res, 400, { error: 'Your cart is empty.' });
  for (const l of lines) { const x = db.products.find(p => p.id === l.id); x.stock -= l.q; x.sold += l.q; }
  const ts = Date.now(), no = 'XOL-' + ts.toString(36).toUpperCase();
  const subtotal = cents(lines.reduce((t, l) => t + l.q * l.p, 0));
  const shipping = subtotal < FREE_SHIPPING_MIN ? SHIPPING_FEE : 0;
  const total = cents(subtotal + shipping);
  db.orders.push({ no, ts, name, email, phone, addr, lines, subtotal, shipping, total,
    status: 'new', history: [{ ts, from: null, to: 'new', by: 'system', note: 'Order placed' }] });
  save();
  send(res, 201, { no, subtotal, shipping, total });
}

// ---------- customer: look up one order by its ID (only non-personal details are returned) ----------
const lookups = {};
function trackOrder(req, res, id) {
  const ip = req.socket.remoteAddress;
  const recentLookups = (lookups[ip] || []).filter(t => Date.now() - t < 60000);
  if (recentLookups.length >= 15) return send(res, 429, { error: 'Too many lookups. Wait a minute and try again.' });
  lookups[ip] = [...recentLookups, Date.now()];
  const o = db.orders.find(x => x.no === str(id, 40).toUpperCase());
  if (!o) return send(res, 404, { error: 'We couldn’t find an order with that ID. Check it and try again.' });
  send(res, 200, {
    no: o.no, ts: o.ts, status: o.status, total: o.total,
    subtotal: o.subtotal ?? o.total, shipping: o.shipping ?? 0,  // older orders had no shipping fee
    lines: o.lines.map(l => ({ n: l.n, q: l.q, p: l.p })),
    history: (o.history || []).map(h => ({ ts: h.ts, to: h.to })),
  });
}

// ---------- admin: change an order's status and keep a history of every change ----------
function setStatus(res, no, b) {
  const o = db.orders.find(x => x.no === no);
  if (!o) return send(res, 404, { error: 'No such order.' });
  const to = str(b.status, 20), note = str(b.note, 200);
  if (!STATUSES.includes(to)) return send(res, 400, { error: 'Unknown status.' });
  if (to === o.status) return send(res, 400, { error: 'The order already has this status. Pick a different one.' });
  const items = o.lines.map(l => ({ l, x: db.products.find(p => p.id === l.id) }));
  if (to === 'cancelled') {
    // cancelling returns the items to stock
    for (const { l, x } of items) if (x) { x.stock += l.q; x.sold = Math.max(0, x.sold - l.q); }
  } else if (o.status === 'cancelled') {
    // reopening a cancelled order takes the items out of stock again, if there are enough
    for (const { l, x } of items)
      if (!x || x.stock < l.q) return send(res, 409, { error: `Can’t reopen: not enough ${l.n} in stock.` });
    for (const { l, x } of items) { x.stock -= l.q; x.sold += l.q; }
  }
  o.history = Array.isArray(o.history) ? o.history : [];
  o.history.push({ ts: Date.now(), from: o.status, to, by: db.admin ? db.admin.u : 'admin', note });
  o.status = to;
  save();
  send(res, 200, o);
}

// ---------- admin: first call creates the login, later calls log in ----------
function adminAuth(req, res, isSetup, b) {
  const ip = req.socket.remoteAddress;
  if (recent(ip).length >= 5) return send(res, 429, { error: 'Too many attempts. Wait a minute and try again.' });
  const u = str(b.u, 60), pw = String(b.p || '');
  if (isSetup) {
    if (db.admin) return send(res, 409, { error: 'An admin login already exists.' });
    if (!u || pw.length < 8) return send(res, 400, { error: 'Use a username and a password of at least 8 characters.' });
    const salt = crypto.randomBytes(16).toString('hex');
    db.admin = { u, salt, h: hash(pw, salt) };
    save();
  } else {
    const a = db.admin;
    const ok = a && u === a.u && crypto.timingSafeEqual(Buffer.from(hash(pw, a.salt), 'hex'), Buffer.from(a.h, 'hex'));
    if (!ok) {
      fails[ip] = [...recent(ip), Date.now()];
      return send(res, 401, { error: 'That username or password isn’t right.' });
    }
  }
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, Date.now() + 12 * 3600 * 1000);
  send(res, 200, { token });
}

// ---------- routes ----------
http.createServer(async (req, res) => {
  try {
    const p = new URL(req.url, 'http://localhost').pathname, m = req.method;
    if (m === 'GET' && (p === '/' || p === '/index.html')) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(fs.readFileSync(path.join(__dirname, 'index.html')));
    }
    if (m === 'GET' && p === '/styles.css') {
      res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' });
      return res.end(fs.readFileSync(path.join(__dirname, 'styles.css')));
    }
    if (m === 'GET' && p === '/api/products') return send(res, 200, db.products);
    if (m === 'POST' && p === '/api/orders') return placeOrder(res, await body(req));
    if (m === 'GET' && p === '/api/orders/track')
      return trackOrder(req, res, new URL(req.url, 'http://localhost').searchParams.get('no'));
    if (m === 'GET' && p === '/api/admin/status') return send(res, 200, { setup: !!db.admin });
    if (m === 'POST' && (p === '/api/admin/setup' || p === '/api/admin/login'))
      return adminAuth(req, res, p.endsWith('setup'), await body(req));

    if (p.startsWith('/api/admin/')) {
      if (!authed(req)) return send(res, 401, { error: 'Please log in again.' });
      if (m === 'GET' && p === '/api/admin/orders') return send(res, 200, db.orders);
      if (m === 'POST' && p === '/api/admin/products') {
        const b = await body(req);
        const prod = { id: 'p' + Date.now(), n: str(b.n, 80), c: str(b.c, 40), e: str(b.e, 8), p: num(b.p), r: 0, t: 'New',
          stock: Math.floor(num(b.stock)), sold: 0, d: str(b.d, 200), ts: Date.now() };
        if (!prod.n || !prod.c || !prod.e) return send(res, 400, { error: 'Name, category and emoji are required.' });
        db.products.push(prod); save();
        return send(res, 201, prod);
      }
      const om = p.match(/^\/api\/admin\/orders\/([\w.~:@+-]+)$/);
      if (m === 'PATCH' && om) return setStatus(res, om[1], await body(req));
      const mm = p.match(/^\/api\/admin\/products\/([\w.~:@+-]+)$/);
      if (mm) {
        const x = db.products.find(q => q.id === mm[1]);
        if (!x) return send(res, 404, { error: 'No such product.' });
        if (m === 'PATCH') {
          const b = await body(req);
          if (b.stock !== undefined) x.stock = Math.floor(num(b.stock));
          if (b.p !== undefined) x.p = num(b.p);
          save();
          return send(res, 200, x);
        }
        if (m === 'DELETE') {
          db.products = db.products.filter(q => q !== x); save();
          return send(res, 200, { ok: true });
        }
      }
    }
    send(res, 404, { error: 'Not found' });
  } catch (e) {
    send(res, 400, { error: 'Bad request' });
  }
}).listen(PORT, () => console.log(`XOL is running at http://localhost:${PORT}`));
