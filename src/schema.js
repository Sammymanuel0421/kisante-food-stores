// Creates the tables on first use, so putting the website online needs no separate database step.
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS stores (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL, purok TEXT NOT NULL DEFAULT '', street TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL, hours TEXT NOT NULL DEFAULT '', lat REAL NOT NULL, lng REAL NOT NULL, items TEXT NOT NULL DEFAULT '[]',
  delivers INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'pending', code_hash TEXT, created INTEGER NOT NULL DEFAULT (unixepoch())
)`,
  'CREATE TABLE IF NOT EXISTS hits (k TEXT PRIMARY KEY, n INTEGER NOT NULL, t INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY)',
  // Public map listings (Overture Maps), added once. They stay hidden until the site admin has called and approved them.
  `INSERT OR IGNORE INTO stores (id,name,kind,purok,street,phone,lat,lng)
   SELECT * FROM (VALUES
    ('jyhz-store','Jyh''z Store','Sari-sari store','Purok 1A','','09513154530',6.923146,125.15618),
    ('sweet-crib','Pio & Ding''s Sweet Crib','Bakery or sweets','Purok 4B','PLDT Street','09093508846',6.913386,125.152631),
    ('silagan-minimart','Silagan''s Minimart and Flower Garden','Mini mart','','Davao-Cotabato Road','09124235708',6.907324,125.158063),
    ('le-reve','Le Reve Resort','Resort','','Digos - Sultan Kudarat Road','09076812530',6.930035,125.155191))
   WHERE NOT EXISTS (SELECT 1 FROM meta WHERE k='seeded')`,
  "INSERT OR IGNORE INTO meta (k) VALUES ('seeded')",
];
// Every step is safe to repeat. Requests must not share one pending promise on Workers, so only the result is remembered.
let done = false;
export async function setup(DB) {
  if (done) return;
  await DB.batch(SCHEMA.map(q => DB.prepare(q)));
  done = true;
}
