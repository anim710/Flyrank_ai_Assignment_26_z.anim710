import { openDb } from './db.js';

const PRODUCTS = ['Coffee beans', 'Tea sampler', 'Mug', 'French press', 'Grinder', 'Gift card'];
const CUSTOMERS = ['Ava', 'Ben', 'Chloe', 'Dan', 'Ella', 'Finn', 'Grace', 'Hugo', 'Isla', 'Jack'];
const ORDER_COUNT = 200;
const DAYS_BACK = 30;

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const randInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

function daysAgo(n) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

export function seed(db, count = ORDER_COUNT) {
  const insert = db.prepare('INSERT INTO orders (customer, product, amount, created_at) VALUES (?, ?, ?, ?)');
  db.exec('BEGIN');
  try {
    db.exec('DELETE FROM orders'); // start clean so running twice never doubles the data
    for (let i = 0; i < count; i++) {
      insert.run(pick(CUSTOMERS), pick(PRODUCTS), randInt(5, 200), daysAgo(randInt(0, DAYS_BACK - 1)));
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

if (import.meta.main) {
  const db = openDb();
  seed(db, Number(process.argv[2] ?? ORDER_COUNT));
  console.log(db.prepare('SELECT COUNT(*) AS count FROM orders').get());
}
