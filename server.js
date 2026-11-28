// Tiny Shop: static files + a fake JSON API with realistic, random latency. No dependencies.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

const PRODUCTS = [
  { id: 1, name: 'Ceramic Mug', price: 12 },
  { id: 2, name: 'Coffee Beans 1kg', price: 24.5 },
  { id: 3, name: 'Pour-over Kettle', price: 49 },
  { id: 4, name: 'Paper Filters', price: 6 },
  { id: 5, name: 'Hand Grinder', price: 65 },
  { id: 6, name: 'Travel Mug', price: 18 },
  { id: 7, name: 'Milk Frother', price: 29 },
  { id: 8, name: 'Tea Sampler', price: 15 },
];

// One cart per browser (the client sends a random id it keeps in localStorage).
const carts = new Map();
let nextOrder = 1000;

const between = (min, max) => min + Math.random() * (max - min);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function send(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  try { return JSON.parse(raw || '{}'); } catch { return {}; }
}

async function api(req, res, url) {
  const cart = carts.get(req.headers['x-client-id']) ?? [];
  carts.set(req.headers['x-client-id'], cart);

  if (req.method === 'GET' && url.pathname === '/api/products') {
    await sleep(between(150, 650)); // search backend: 150–650 ms
    const q = (url.searchParams.get('q') ?? '').toLowerCase();
    return send(res, 200, PRODUCTS.filter((p) => p.name.toLowerCase().includes(q)));
  }
  if (req.method === 'GET' && url.pathname === '/api/cart') {
    await sleep(between(20, 200));
    return send(res, 200, cart);
  }
  if (req.method === 'POST' && url.pathname === '/api/cart') {
    const { productId } = await readJson(req);
    const product = PRODUCTS.find((p) => p.id === productId);
    if (!product) return send(res, 400, { error: 'unknown product' });
    // Long tail: most writes are fast, about 1 in 4 is slow.
    await sleep(Math.random() < 0.25 ? between(600, 1200) : between(10, 60));
    cart.push(product);
    return send(res, 201, cart);
  }
  if (req.method === 'POST' && url.pathname === '/api/checkout') {
    await sleep(between(200, 900));
    const order = { id: nextOrder++, items: cart.splice(0), placedAt: new Date().toISOString() };
    return send(res, 201, order);
  }
  send(res, 404, { error: 'not found' });
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname.startsWith('/api/')) return api(req, res, url);
    const file = path.join(PUBLIC, url.pathname === '/' ? 'index.html' : path.normalize(url.pathname));
    if (!file.startsWith(PUBLIC)) return send(res, 403, { error: 'forbidden' });
    fs.readFile(file, (err, data) => {
      if (err) return send(res, 404, { error: 'not found' });
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
      res.end(data);
    });
  })
  .listen(PORT, () => console.log(`Tiny Shop on http://localhost:${PORT}`));
