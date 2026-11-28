// Tiny Shop front end. Plain DOM, no framework.
const $ = (sel) => document.querySelector(sel);
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

// A random id per browser profile, so every test context gets its own server-side cart.
let clientId = localStorage.getItem('clientId');
if (!clientId) localStorage.setItem('clientId', (clientId = crypto.randomUUID()));

const api = (path, init = {}) =>
  fetch(path, { ...init, headers: { 'content-type': 'application/json', 'x-client-id': clientId } }).then((r) => r.json());

// Theme, remembered in localStorage.
function applyTheme(theme) {
  document.body.classList.toggle('dark', theme === 'dark');
  $('#theme-toggle').textContent = theme === 'dark' ? 'Light mode' : 'Dark mode';
}
applyTheme(localStorage.getItem('theme') ?? 'light');
$('#theme-toggle').addEventListener('click', () => {
  const theme = document.body.classList.contains('dark') ? 'light' : 'dark';
  localStorage.setItem('theme', theme);
  applyTheme(theme);
});

// Products and search (debounced; only the latest response is rendered).
let searchSeq = 0;
async function loadProducts(q = '') {
  const seq = ++searchSeq;
  const products = await api(`/api/products?q=${encodeURIComponent(q)}`);
  if (seq !== searchSeq) return;
  $('#products').replaceChildren(
    ...products.map((p) => {
      const li = document.createElement('li');
      li.className = 'product';
      li.dataset.testid = 'product';
      li.innerHTML = `<strong></strong><span>${money.format(p.price)}</span><button type="button">Add to cart</button>`;
      li.querySelector('strong').textContent = p.name;
      li.querySelector('button').setAttribute('aria-label', `Add ${p.name} to cart`);
      li.querySelector('button').addEventListener('click', () => addToCart(p.id));
      return li;
    }),
  );
  $('#result-count').textContent = `${products.length} product${products.length === 1 ? '' : 's'}`;
}
let debounce;
$('#search').addEventListener('input', (e) => {
  clearTimeout(debounce);
  debounce = setTimeout(() => loadProducts(e.target.value.trim()), 200);
});

// Cart: the badge updates optimistically, the server write finishes in the background.
let count = 0;
const setCount = (n) => ($('#cart-count').textContent = String((count = n)));
function addToCart(productId) {
  setCount(count + 1);
  api('/api/cart', { method: 'POST', body: JSON.stringify({ productId }) });
}

async function openCart() {
  const items = await api('/api/cart');
  $('#cart-items').replaceChildren(
    ...items.map((p) => {
      const li = document.createElement('li');
      li.dataset.testid = 'cart-item';
      li.textContent = `${p.name} — ${money.format(p.price)}`;
      return li;
    }),
  );
  $('#cart-total').textContent = money.format(items.reduce((s, p) => s + p.price, 0));
  $('#cart-drawer').classList.add('open');
}
$('#cart-button').addEventListener('click', openCart);
$('#close-cart').addEventListener('click', () => $('#cart-drawer').classList.remove('open'));

// Checkout, then build the receipt (a deliberately CPU-heavy step, like a real PDF/barcode render).
function receiptCode(order) {
  let h = 2166136261;
  for (let i = 0; i < 400_000_000; i++) h = Math.imul(h ^ (i + order.id), 16777619) >>> 0;
  return h.toString(16).toUpperCase();
}
$('#checkout').addEventListener('click', async () => {
  const order = await api('/api/checkout', { method: 'POST' });
  const code = receiptCode(order);
  $('#cart-drawer').classList.remove('open');
  setCount(0);
  $('#order-title').textContent = `Order #${order.id} confirmed`;
  $('#order-receipt').textContent = `${order.items.length} item(s), receipt ${code}`;
  $('#order-confirmation').hidden = false;
});

// Badge first, then products, so an early "Add to cart" can't be overwritten by the initial count.
api('/api/cart').then((items) => setCount(items.length)).then(() => loadProducts());
