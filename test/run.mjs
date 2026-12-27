// Run "npm run dev" with ADMIN_PASSWORD=test-password-123 in .dev.vars, then "npm test".
import assert from 'node:assert/strict';
const U = process.env.URL || 'http://localhost:8787', A = { 'x-admin': 'test-password-123' };
const call = async (m, p, b, h = {}) => { const r = await fetch(U + '/api/' + p, { method: m, headers: { ...h, 'content-type': 'application/json' }, body: b && JSON.stringify(b) }); return { s: r.status, ...(await r.json()) }; };
const store = { name: 'Test Eatery', kind: 'Eatery or carinderia', purok: 'Purok 2', phone: '+63 917 555 0123', lat: 6.923, lng: 125.156, agreed: true, items: [{ name: 'Adobo', price: 60 }] };
const pub = async id => (await call('GET', 'stores')).stores.find(s => s.id === id);

const n = await call('POST', 'stores', store); assert.equal(n.s, 201); assert.equal(n.status, 'pending');
const C = { 'x-code': n.code };
assert.equal(await pub(n.id), undefined, 'pending stores are hidden');
assert.equal((await call('PUT', 'stores/' + n.id, { ...store, status: 'live' }, C)).status, 'pending', 'an owner cannot approve');
assert.equal((await call('PUT', 'stores/' + n.id, { ...store, status: 'live' }, A)).status, 'live');
assert.equal((await pub(n.id)).phone, '09175550123'); assert.equal((await pub(n.id)).code_hash, undefined, 'no code hash leaks');
assert.equal((await call('PUT', 'stores/' + n.id, { ...store, items: [{ name: 'Adobo', price: 65 }] }, C)).status, 'live', 'prices update at once');
assert.equal((await call('PUT', 'stores/' + n.id, { ...store, phone: '09175550199' }, C)).status, 'pending', 'a new number needs approval');
assert.equal((await call('PUT', 'stores/' + n.id, store, { 'x-code': 'WRONG' })).s, 403);
assert.equal((await call('DELETE', 'stores/jyhz-store')).s, 403, 'seed stores need the admin');
assert.equal((await call('POST', 'mine', { [n.id]: n.code })).stores.length, 1);
for (const bad of [{ phone: '123' }, { lat: 14.6 }, { name: '' }, { agreed: false }, { items: [{ name: 'x', price: 'abc' }] }]) assert.equal((await call('POST', 'stores', { ...store, ...bad })).s, 400, JSON.stringify(bad));
assert.equal((await call('DELETE', 'stores/' + n.id, null, C)).s, 200);
let last; for (let i = 0; i < 6; i++) { last = await call('POST', 'stores', store); if (last.id) await call('DELETE', 'stores/' + last.id, null, { 'x-code': last.code }); }
assert.equal(last.s, 429, 'registrations are limited');
for (let i = 0; i < 12; i++) last = await call('GET', 'stores', null, { 'x-admin': 'nope' });
assert.equal(last.s, 429, 'password guessing is limited');
assert.equal((await call('GET', 'stores')).s, 200, 'customers are not affected');
console.log('all passed');
