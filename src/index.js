import { setup } from './schema.js';

const KINDS = ['Eatery or carinderia', 'Sari-sari store', 'Mini mart', 'Bakery or sweets', 'Fruits and vegetables', 'Meat and fish', 'Cafe and snacks', 'Resort', 'Home kitchen', 'Other'];
const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
class Bad extends Error { constructor(message, status = 400) { super(message); this.status = status; } }

const hash = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
// Comparing hashes keeps the comparison time independent of how much of a guess is right.
const same = async (a, b) => (await hash(a)) === (await hash(b));
const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const newCode = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');

// Counters are kept by a hash of the visitor's address, never the address itself.
async function key(req, what, secs) {
  const now = Math.floor(Date.now() / 1000);
  return [await hash([req.headers.get('cf-connecting-ip') || 'local', what, Math.floor(now / secs)].join('|')), now];
}
async function count(env, req, what, secs) {
  const [k, now] = await key(req, what, secs);
  await env.DB.prepare('DELETE FROM hits WHERE t < ?').bind(now - 172800).run();
  return (await env.DB.prepare('INSERT INTO hits (k,n,t) VALUES (?,1,?) ON CONFLICT(k) DO UPDATE SET n=n+1 RETURNING n').bind(k, now).first()).n;
}
async function blocked(env, req) {
  const [k] = await key(req, 'fail', 900);
  return ((await env.DB.prepare('SELECT n FROM hits WHERE k=?').bind(k).first())?.n || 0) >= 10;
}
async function isAdmin(env, req) {
  const given = req.headers.get('x-admin');
  if (!given) return false;
  const real = env.ADMIN_PASSWORD || '';
  if (real.length < 12) throw new Bad('Set an ADMIN_PASSWORD of at least 12 characters in Cloudflare first.', 403);
  if (await blocked(env, req)) throw new Bad('Too many wrong tries. Wait 15 minutes.', 429);
  let pass = ''; try { pass = decodeURIComponent(given); } catch {}
  if (await same(pass, real)) return true;
  await count(env, req, 'fail', 900);
  throw new Bad('Wrong password.', 403);
}

function check(b) {
  const text = (k, max) => String(b[k] ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
  const s = { name: text('name', 80), kind: text('kind', 40), purok: text('purok', 60), street: text('street', 120), hours: text('hours', 80), delivers: b.delivers ? 1 : 0 };
  let p = String(b.phone ?? '').replace(/[^\d+]/g, '').replace(/^\+?63/, '0').replace(/\+/g, '');
  if (/^9\d{9}$/.test(p)) p = '0' + p;
  if (!s.name) throw new Bad('Enter the store name.');
  if (!KINDS.includes(s.kind)) throw new Bad('Choose the kind of store.');
  if (!s.purok && !s.street) throw new Bad('Enter the purok, or the street and landmark.');
  if (!/^09\d{9}$|^0[2-8]\d{7,9}$/.test(p)) throw new Bad('Enter a Philippine contact number.');
  s.phone = p; s.lat = Number(b.lat); s.lng = Number(b.lng);
  if (!(s.lat > 6.885 && s.lat < 6.955 && s.lng > 125.13 && s.lng < 125.19)) throw new Bad('Place the pin in or near Kisante.');
  if (!Array.isArray(b.items) || b.items.length > 100) throw new Bad('List up to 100 foods.');
  const seen = new Set();
  s.items = JSON.stringify(b.items.map(i => {
    const name = String(i?.name ?? '').trim().slice(0, 60), price = i?.price == null ? null : Number(i.price);
    if (!name || seen.has(name)) throw new Bad('Each food needs its own name.');
    if (price !== null && !(price >= 0 && price < 1e6)) throw new Bad('Check the price of ' + name + '.');
    seen.add(name); return { name, price };
  }));
  return s;
}
const show = r => { const { code_hash, created, ...s } = r; let items = []; try { items = JSON.parse(s.items); } catch {} return { ...s, items, delivers: !!s.delivers }; };
async function body(req) {
  const t = await req.text();
  if (t.length > 30000) throw new Bad('That is too much text.', 413);
  try { const b = JSON.parse(t); if (b && typeof b === 'object') return b; } catch {}
  throw new Bad('Bad request.');
}
const COLS = ['name', 'kind', 'purok', 'street', 'phone', 'hours', 'lat', 'lng', 'items', 'delivers'];

async function api(req, env) {
  const path = new URL(req.url).pathname, DB = env.DB, m = req.method;
  if (path === '/api/stores' && m === 'GET') {
    const admin = await isAdmin(env, req);
    const { results } = await DB.prepare(admin ? 'SELECT * FROM stores' : "SELECT * FROM stores WHERE status='live'").all();
    return json({ admin, stores: results.map(show) });
  }
  if (path === '/api/mine' && m === 'POST') {
    const out = [];
    if (await blocked(env, req)) throw new Bad('Too many wrong tries. Wait 15 minutes.', 429);
    for (const [id, code] of Object.entries(await body(req)).slice(0, 20)) {
      const r = await DB.prepare('SELECT * FROM stores WHERE id=?').bind(id).first();
      if (!r) continue;
      if (r.code_hash && r.code_hash === await hash(cleanCode(code))) out.push(show(r)); else await count(env, req, 'fail', 900);
    }
    return json({ stores: out });
  }
  if (path === '/api/stores' && m === 'POST') {
    const b = await body(req), s = check(b), admin = await isAdmin(env, req);
    if (b.website) throw new Bad('Bad request.'); // hidden field that only spam bots fill in
    if (!b.agreed) throw new Bad('The store owner must agree to be listed.');
    if (!admin && await count(env, req, 'new', 86400) > 5) throw new Bad('Only 5 new stores a day from one connection. Try again tomorrow.', 429);
    const id = crypto.randomUUID(), code = newCode(), status = admin ? 'live' : 'pending';
    await DB.prepare(`INSERT INTO stores (id,status,code_hash,${COLS}) VALUES (?,?,?,${COLS.map(() => '?')})`).bind(id, status, await hash(code), ...COLS.map(c => s[c])).run();
    return json({ id, code, status }, 201);
  }
  const id = path.match(/^\/api\/stores\/([\w-]{1,60})$/)?.[1];
  if (id && (m === 'PUT' || m === 'DELETE')) {
    const admin = await isAdmin(env, req);
    if (!admin && await blocked(env, req)) throw new Bad('Too many wrong tries. Wait 15 minutes.', 429);
    const old = await DB.prepare('SELECT * FROM stores WHERE id=?').bind(id).first();
    if (!old) throw new Bad('That store is no longer listed.', 404);
    if (!admin && !(old.code_hash && old.code_hash === await hash(cleanCode(req.headers.get('x-code'))))) { await count(env, req, 'fail', 900); throw new Bad('Wrong store code.', 403); }
    if (m === 'DELETE') { await DB.prepare('DELETE FROM stores WHERE id=?').bind(id).run(); return json({ ok: true }); }
    const b = await body(req), s = check(b);
    // A changed identity, number or place needs approval again; food, prices and hours go live at once.
    const moved = ['name', 'phone', 'purok', 'street', 'lat', 'lng'].some(c => s[c] !== old[c]);
    const status = admin ? (['live', 'pending'].includes(b.status) ? b.status : old.status) : moved ? 'pending' : old.status;
    await DB.prepare(`UPDATE stores SET ${COLS.map(c => c + '=?')},status=? WHERE id=?`).bind(...COLS.map(c => s[c]), status, id).run();
    return json({ id, status });
  }
  throw new Bad('Not found.', 404);
}

export default {
  async fetch(req, env) {
    try { await setup(env.DB); return await api(req, env); }
    catch (e) { if (e instanceof Bad) return json({ error: e.message }, e.status); console.error(e); return json({ error: 'Something went wrong. Try again.' }, 500); }
  },
};
