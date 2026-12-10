export const SQL = {
  totals: `
    SELECT COUNT(*) AS total_orders, COALESCE(SUM(amount), 0) AS total_revenue
    FROM orders`,
  topProducts: `
    SELECT product, COUNT(*) AS orders, SUM(amount) AS revenue
    FROM orders
    GROUP BY product
    ORDER BY revenue DESC
    LIMIT 5`,
  ordersPerDay: `
    SELECT created_at AS day, COUNT(*) AS orders, SUM(amount) AS revenue
    FROM orders
    WHERE created_at >= date('now', '-6 days')
    GROUP BY created_at
    ORDER BY created_at`,
  allOrders: `
    SELECT id, created_at, customer, product, amount
    FROM orders
    ORDER BY created_at DESC, id`,
};

export function getReportData(db) {
  const { total_orders, total_revenue } = db.prepare(SQL.totals).get();
  return {
    totalOrders: total_orders,
    totalRevenue: total_revenue,
    topProducts: db.prepare(SQL.topProducts).all(),
    ordersPerDay: db.prepare(SQL.ordersPerDay).all(),
  };
}

export const getAllOrders = (db) => db.prepare(SQL.allOrders).all();
