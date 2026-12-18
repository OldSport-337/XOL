const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const FREE_SHIPPING_MIN = 75;
const SHIPPING_FEE = 10;

const FILE = path.join(__dirname, 'data.json');
const UPLOAD_DIR = path.join(__dirname, 'uploads');
const UTILS_DIR = path.join(__dirname, 'utils');

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, {
    recursive: true
  });
}

const seed = () => ({
  admin: null,
  orders: [],
  products: []
});

const db = fs.existsSync(FILE) ?
  JSON.parse(fs.readFileSync(FILE, 'utf8')) :
  seed();

const save = () => fs.writeFileSync(FILE, JSON.stringify(db, null, 2));

if (!fs.existsSync(FILE)) save();

// ---------- catalog.js -> sklep ----------
// Każdy produkt z catalog.js trafia do sklepu raz.
const CATALOG = require('./catalog');
db.seeded = Array.isArray(db.seeded) ? db.seeded : [];
let catChanged = false;

CATALOG.forEach((c, i) => {
  const photo = c.photo ? path.basename(c.photo) : '';
  const image = photo && fs.existsSync(path.join(UTILS_DIR, photo)) ? '/utils/' + photo : '';
  const existing = db.products.find(p => p.id === c.id);

  if (existing) {
    if (!existing.image && image) { existing.image = image; catChanged = true; }
    if (!db.seeded.includes(c.id)) { db.seeded.push(c.id); catChanged = true; }
    return;
  }

  if (db.seeded.includes(c.id)) return;

  db.products.push({
    id: String(c.id),
    n: String(c.name || '').slice(0, 80),
    c: String(c.category || 'Other').slice(0, 40),
    e: String(c.emoji || '📦').slice(0, 8),
    p: Math.max(0, Number(c.price) || 0),
    r: Number(c.rating) || 0,
    t: String(c.tag || '').slice(0, 20),
    stock: Math.max(0, Math.floor(Number(c.stock) || 0)),
    sold: 0,
    d: String(c.description || '').slice(0, 200),
    image,
    ts: Date.now() + i
  });
  db.seeded.push(c.id);
  catChanged = true;
});

if (catChanged) save();

const STATUSES = ['new', 'paid', 'processing', 'shipped', 'delivered', 'cancelled'];

let migrated = false;

for (const o of db.orders) {
  if (!o.status) {
    o.status = 'new';
    o.history = [{
      ts: o.ts,
      from: null,
      to: 'new',
      by: 'system',
      note: 'Order placed'
    }];
    migrated = true;
  }
}

if (migrated) save();

const str = (v, n) => String(v ?? '').trim().slice(0, n);
const num = v => Math.max(0, Number(v) || 0);
const cents = v => Math.round(v * 100) / 100;

const hash = (pw, salt) =>
  crypto.scryptSync(pw, salt, 32).toString('hex');

const sessions = new Map();
const fails = {};
const lookups = {};

const authed = req => {
  const t = (req.headers.authorization || '').replace('Bearer ', '');
  return (sessions.get(t) || 0) > Date.now();
};

const recent = ip =>
  (fails[ip] || []).filter(t => Date.now() - t < 60000);

const send = (res, code, obj) => {
  res.writeHead(code, {
    'Content-Type': 'application/json'
  });
  res.end(JSON.stringify(obj));
};

const body = req => new Promise((ok, no) => {
  let s = '';

  req.on('data', c => {
    s += c;
    if (s.length > 1e5) {
      req.destroy();
      no(new Error('too big'));
    }
  });

  req.on('end', () => {
    try {
      ok(s ? JSON.parse(s) : {});
    } catch (e) {
      no(e);
    }
  });
});

// ---------- multipart image upload ----------

const multipartBody = req => new Promise((resolve, reject) => {
  const chunks = [];
  let size = 0;
  const maxSize = 5 * 1024 * 1024;

  req.on('data', chunk => {
    size += chunk.length;

    if (size > maxSize + 100000) {
      reject(new Error('File too large'));
      req.destroy();
      return;
    }

    chunks.push(chunk);
  });

  req.on('end', () => {
    try {
      const contentType = req.headers['content-type'] || '';
      const match = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/);

      if (!match) throw new Error('Missing boundary');

      const boundary = '--' + (match[1] || match[2]);
      const raw = Buffer.concat(chunks).toString('latin1');
      const parts = raw.split(boundary);
      const fields = {};
      let file = null;

      for (let part of parts) {
        part = part.replace(/^\r\n/, '').replace(/\r\n$/, '');

        if (!part || part === '--') continue;

        const index = part.indexOf('\r\n\r\n');
        if (index < 0) continue;

        const headers = part.slice(0, index);
        const value = part.slice(index + 4).replace(/\r\n$/, '');

        const nameMatch = headers.match(/name="([^"]+)"/);
        if (!nameMatch) continue;

        const name = nameMatch[1];
        const filenameMatch = headers.match(/filename="([^"]*)"/);

        if (filenameMatch && filenameMatch[1]) {
          const typeMatch = headers.match(/Content-Type:\s*([^\r\n]+)/i);
          const type = typeMatch ? typeMatch[1].trim().toLowerCase() : '';

          const allowed = {
            'image/jpeg': 'jpg',
            'image/png': 'png',
            'image/webp': 'webp'
          };

          if (!allowed[type]) throw new Error('Unsupported image type');

          const data = Buffer.from(value, 'latin1');

          if (!data.length || data.length > maxSize) {
            throw new Error('Image must be under 5 MB');
          }

          const signatures = {
            jpg: data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff,
            png: data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
            webp: data.length >= 12 && data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP'
          };

          if (!signatures[allowed[type]]) {
            throw new Error('Invalid image file');
          }

          file = {
            data,
            ext: allowed[type]
          };
        } else {
          fields[name] = Buffer.from(value, 'latin1').toString('utf8');
        }
      }

      resolve({
        fields,
        file
      });
    } catch (e) {
      reject(e);
    }
  });

  req.on('error', reject);
});

function saveImage(file) {
  if (!file) return null;

  const filename = crypto.randomBytes(16).toString('hex') + '.' + file.ext;
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), file.data);

  return '/uploads/' + filename;
}

// ---------- orders ----------

function placeOrder(res, b) {
  const name = str(b.name, 100);
  const email = str(b.email, 120);
  const phone = str(b.phone, 30);
  const addr = str(b.addr, 300);

  if (!name || !addr)
    return send(res, 400, {
      error: 'Please enter your name and address.'
    });

  if (!/^\S+@\S+$/.test(email))
    return send(res, 400, {
      error: 'Please enter a valid email address.'
    });

  if (phone.length < 7)
    return send(res, 400, {
      error: 'Please enter a valid phone number.'
    });

  const want = Object.create(null);

  for (const l of Array.isArray(b.lines) ? b.lines : []) {
    if (!l || typeof l.id !== 'string') continue;
    want[l.id] = (want[l.id] || 0) + Math.floor(num(l.q));
  }

  const lines = [];

  for (const id in want) {
    const x = db.products.find(p => p.id === id);

    if (!x || want[id] < 1)
      return send(res, 400, {
        error: 'An item in your cart is no longer available.'
      });

    if (want[id] > x.stock)
      return send(res, 409, {
        error: x.stock ?
          `Only ${x.stock} of ${x.n} left.` :
          `${x.n} just sold out.`
      });

    lines.push({
      id,
      n: x.n,
      q: want[id],
      p: x.p
    });
  }

  if (!lines.length)
    return send(res, 400, {
      error: 'Your cart is empty.'
    });

  for (const l of lines) {
    const x = db.products.find(p => p.id === l.id);
    x.stock -= l.q;
    x.sold += l.q;
  }

  const ts = Date.now();
  const no = 'XOL-' + ts.toString(36).toUpperCase();

  const subtotal = cents(lines.reduce((t, l) => t + l.q * l.p, 0));
  const shipping = subtotal < FREE_SHIPPING_MIN ? SHIPPING_FEE : 0;
  const total = cents(subtotal + shipping);

  db.orders.push({
    no,
    ts,
    name,
    email,
    phone,
    addr,
    lines,
    subtotal,
    shipping,
    total,
    status: 'new',
    history: [{
      ts,
      from: null,
      to: 'new',
      by: 'system',
      note: 'Order placed'
    }]
  });

  save();

  send(res, 201, {
    no,
    subtotal,
    shipping,
    total
  });
}

// ---------- order tracking ----------

function trackOrder(req, res, id) {
  const ip = req.socket.remoteAddress;
  const recentLookups = (lookups[ip] || []).filter(t => Date.now() - t < 60000);

  if (recentLookups.length >= 15)
    return send(res, 429, {
      error: 'Too many lookups. Wait a minute and try again.'
    });

  lookups[ip] = [...recentLookups, Date.now()];

  const o = db.orders.find(x => x.no === str(id, 40).toUpperCase());

  if (!o)
    return send(res, 404, {
      error: 'We couldn’t find an order with that ID. Check it and try again.'
    });

  send(res, 200, {
    no: o.no,
    ts: o.ts,
    status: o.status,
    total: o.total,
    subtotal: o.subtotal ?? o.total,
    shipping: o.shipping ?? 0,
    lines: o.lines.map(l => ({
      n: l.n,
      q: l.q,
      p: l.p
    })),
    history: (o.history || []).map(h => ({
      ts: h.ts,
      to: h.to
    }))
  });
}

// ---------- order status ----------

function setStatus(res, no, b) {
  const o = db.orders.find(x => x.no === no);

  if (!o) return send(res, 404, {
    error: 'No such order.'
  });

  const to = str(b.status, 20);
  const note = str(b.note, 200);

  if (!STATUSES.includes(to))
    return send(res, 400, {
      error: 'Unknown status.'
    });

  if (to === o.status)
    return send(res, 400, {
      error: 'The order already has this status.'
    });

  const items = o.lines.map(l => ({
    l,
    x: db.products.find(p => p.id === l.id)
  }));

  if (to === 'cancelled') {
    for (const {
        l,
        x
      }
      of items) {
      if (x) {
        x.stock += l.q;
        x.sold = Math.max(0, x.sold - l.q);
      }
    }
  } else if (o.status === 'cancelled') {
    for (const {
        l,
        x
      }
      of items) {
      if (!x || x.stock < l.q)
        return send(res, 409, {
          error: `Can't reopen: not enough ${l.n} in stock.`
        });
    }

    for (const {
        l,
        x
      }
      of items) {
      x.stock -= l.q;
      x.sold += l.q;
    }
  }

  o.history = Array.isArray(o.history) ? o.history : [];

  o.history.push({
    ts: Date.now(),
    from: o.status,
    to,
    by: db.admin ? db.admin.u : 'admin',
    note
  });

  o.status = to;
  save();

  send(res, 200, o);
}

// ---------- admin authentication ----------

function adminAuth(req, res, isSetup, b) {
  const ip = req.socket.remoteAddress;

  if (recent(ip).length >= 5)
    return send(res, 429, {
      error: 'Too many attempts. Wait a minute and try again.'
    });

  const u = str(b.u, 60);
  const pw = String(b.p || '');

  if (isSetup) {
    if (db.admin)
      return send(res, 409, {
        error: 'An admin login already exists.'
      });

    if (!u || pw.length < 8)
      return send(res, 400, {
        error: 'Use a username and a password of at least 8 characters.'
      });

    const salt = crypto.randomBytes(16).toString('hex');
    db.admin = {
      u,
      salt,
      h: hash(pw, salt)
    };
    save();
  } else {
    const a = db.admin;

    const ok = a && u === a.u &&
      crypto.timingSafeEqual(
        Buffer.from(hash(pw, a.salt), 'hex'),
        Buffer.from(a.h, 'hex')
      );

    if (!ok) {
      fails[ip] = [...recent(ip), Date.now()];
      return send(res, 401, {
        error: 'That username or password isn’t right.'
      });
    }
  }

  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, Date.now() + 12 * 3600 * 1000);

  send(res, 200, {
    token
  });
}

// ---------- HTTP server ----------

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const p = url.pathname;
    const m = req.method;

    if (m === 'GET' && (p === '/' || p === '/index.html')) {
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8'
      });
      return res.end(fs.readFileSync(path.join(__dirname, 'index.html')));
    }

    if (m === 'GET' && p === '/styles.css') {
      res.writeHead(200, {
        'Content-Type': 'text/css; charset=utf-8'
      });
      return res.end(fs.readFileSync(path.join(__dirname, 'styles.css')));
    }

    // Serve images from /utils (logo and catalog photos)
    if (m === 'GET' && p.startsWith('/utils/')) {
      const filename = path.basename(p);
      const filePath = path.join(UTILS_DIR, filename);
      const types = {
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.webp': 'image/webp'
      };
      const type = types[path.extname(filename).toLowerCase()];

      if (!type || !fs.existsSync(filePath)) {
        res.writeHead(404);
        return res.end('Not found');
      }

      res.writeHead(200, {
        'Content-Type': type,
        'Cache-Control': 'public, max-age=86400',
        'X-Content-Type-Options': 'nosniff'
      });

      return res.end(fs.readFileSync(filePath));
    }
    // Serve uploaded product images
    if (m === 'GET' && p.startsWith('/uploads/')) {
      const filename = path.basename(p);
      const imagePath = path.join(UPLOAD_DIR, filename);

      if (!fs.existsSync(imagePath)) {
        res.writeHead(404);
        return res.end('Image not found');
      }

      const ext = path.extname(filename).toLowerCase();
      const types = {
        '.jpg': 'image/jpeg',
        '.png': 'image/png',
        '.webp': 'image/webp'
      };

      res.writeHead(200, {
        'Content-Type': types[ext] || 'application/octet-stream',
        'Cache-Control': 'public, max-age=86400',
        'X-Content-Type-Options': 'nosniff'
      });

      return res.end(fs.readFileSync(imagePath));
    }

    if (m === 'GET' && p === '/api/products')
      return send(res, 200, db.products);

    if (m === 'POST' && p === '/api/orders')
      return placeOrder(res, await body(req));

    if (m === 'GET' && p === '/api/orders/track')
      return trackOrder(req, res, url.searchParams.get('no'));

    if (m === 'GET' && p === '/api/admin/status')
      return send(res, 200, {
        setup: !!db.admin
      });

    if (m === 'POST' && (p === '/api/admin/setup' || p === '/api/admin/login'))
      return adminAuth(req, res, p.endsWith('setup'), await body(req));

    if (p.startsWith('/api/admin/')) {
      if (!authed(req))
        return send(res, 401, {
          error: 'Please log in again.'
        });

      if (m === 'GET' && p === '/api/admin/orders')
        return send(res, 200, db.orders);

      // Add product, including optional image
      if (m === 'POST' && p === '/api/admin/products') {
        let b;
        let file = null;

        if ((req.headers['content-type'] || '').includes('multipart/form-data')) {
          const result = await multipartBody(req);
          b = result.fields;
          file = result.file;
        } else {
          b = await body(req);
        }

        const image = saveImage(file);

        const prod = {
          id: 'p' + Date.now(),
          n: str(b.n, 80),
          c: str(b.c, 40),
          e: str(b.e || '📦', 8),
          p: num(b.p),
          r: 0,
          t: 'New',
          stock: Math.floor(num(b.stock)),
          sold: 0,
          d: str(b.d, 200),
          image,
          ts: Date.now()
        };

        if (!prod.n || !prod.c) {
          if (image) {
            const filePath = path.join(UPLOAD_DIR, path.basename(image));
            if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
          }
          return send(res, 400, {
            error: 'Name and category are required.'
          });
        }

        db.products.push(prod);
        save();

        return send(res, 201, prod);
      }

      const om = p.match(/^\/api\/admin\/orders\/([\w.~:@+-]+)$/);

      if (m === 'PATCH' && om)
        return setStatus(res, om[1], await body(req));

      const mm = p.match(/^\/api\/admin\/products\/([\w.~:@+-]+)$/);

      if (mm) {
        const x = db.products.find(q => q.id === mm[1]);

        if (!x)
          return send(res, 404, {
            error: 'No such product.'
          });

        if (m === 'PATCH') {
          let b;
          let file = null;

          if ((req.headers['content-type'] || '').includes('multipart/form-data')) {
            const result = await multipartBody(req);
            b = result.fields;
            file = result.file;
          } else {
            b = await body(req);
          }

          // Najpierw walidacja, żeby przy błędnych danych nic się nie zapisało
          const n = b.n !== undefined ? str(b.n, 80) : x.n;
          const c = b.c !== undefined ? str(b.c, 40) : x.c;

          if (!n || !c)
            return send(res, 400, {
              error: 'Name and category are required.'
            });

          x.n = n;
          x.c = c;
          if (b.e !== undefined) x.e = str(b.e, 8) || '📦';
          if (b.d !== undefined) x.d = str(b.d, 200);
          if (b.t !== undefined) x.t = str(b.t, 20);
          if (b.p !== undefined) x.p = num(b.p);
          if (b.stock !== undefined) x.stock = Math.floor(num(b.stock));

          // Zdjęcie: nowy plik podmienia stare, removeImage=1 wraca do emoji
          const oldImage = x.image || '';
          let newImage = null;

          if (file) newImage = saveImage(file);
          else if (b.removeImage === '1') newImage = '';

          if (newImage !== null) {
            x.image = newImage;

            // kasujemy tylko pliki wgrane przez admina, nie zdjęcia z /utils
            if (oldImage.startsWith('/uploads/')) {
              const oldPath = path.join(UPLOAD_DIR, path.basename(oldImage));
              if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
            }
          }

          save();
          return send(res, 200, x);
        }

                if (m === 'DELETE') {
          if ((x.image || '').startsWith('/uploads/')) {
            const imgPath = path.join(UPLOAD_DIR, path.basename(x.image));
            if (fs.existsSync(imgPath)) fs.unlinkSync(imgPath);
          }
          db.products = db.products.filter(q => q !== x);
          save();
          return send(res, 200, {
            ok: true
          });
        }
      }
    }

    send(res, 404, {
      error: 'Not found'
    });

  } catch (e) {
    console.error(e);

    if (!res.headersSent) {
      send(res, 400, {
        error: e.message === 'File too large' ?
          'Image is too large. Maximum size is 5 MB.' :
          e.message === 'Unsupported image type' ?
          'Only JPG, PNG and WEBP images are allowed.' :
          'Bad request'
      });
    }
  }
}).listen(PORT, () => {
  console.log(`XOL is running at http://localhost:${PORT}`);
});