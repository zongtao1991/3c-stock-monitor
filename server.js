const express = require('express');
const path = require('path');
const db = require('./db');
const { runCheck, startScheduler, scheduleMonitor, stopMonitor } = require('./monitor');
const tg = require('./notifier');

const app = express();
const PORT = 7861;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// === Monitors CRUD ===
app.get('/api/monitors', (req, res) => {
  const rows = db.prepare(`
    SELECT m.*, COUNT(p.id) as product_count,
      SUM(CASE WHEN p.is_active = 1 THEN 1 ELSE 0 END) as active_count
    FROM monitors m LEFT JOIN products p ON p.monitor_id = m.id
    GROUP BY m.id ORDER BY m.created_at DESC
  `).all();
  res.json(rows);
});

app.post('/api/monitors', (req, res) => {
  const { platform, store_id, store_name, check_interval_min } = req.body;
  if (!platform || !store_id) return res.status(400).json({ error: 'platform and store_id required' });
  if (!['ebay', 'swappa'].includes(platform)) return res.status(400).json({ error: 'platform must be ebay or swappa' });
  try {
    const info = db.prepare('INSERT INTO monitors (platform, store_id, store_name, check_interval_min) VALUES (?,?,?,?)').run(platform, store_id, store_name || store_id, check_interval_min || 30);
    const monitor = db.prepare('SELECT * FROM monitors WHERE id = ?').get(info.lastInsertRowid);
    scheduleMonitor(monitor);
    res.json(monitor);
  } catch (err) {
    if (err.message.includes('UNIQUE')) return res.status(409).json({ error: 'Monitor already exists' });
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/monitors/:id', (req, res) => {
  stopMonitor(+req.params.id);
  db.prepare('DELETE FROM monitors WHERE id = ?').run(+req.params.id);
  res.json({ ok: true });
});

app.post('/api/monitors/:id/check', async (req, res) => {
  try {
    const result = await runCheck(+req.params.id);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/monitors/:id/products', (req, res) => {
  const { active } = req.query;
  let sql = 'SELECT * FROM products WHERE monitor_id = ?';
  if (active === '1') sql += ' AND is_active = 1';
  sql += ' ORDER BY price ASC';
  res.json(db.prepare(sql).all(+req.params.id));
});

// === Price Alerts CRUD ===
app.get('/api/alerts', (req, res) => {
  const rows = db.prepare(`
    SELECT a.*, (SELECT COUNT(*) FROM alert_logs WHERE alert_id = a.id) as trigger_count
    FROM price_alerts a ORDER BY a.created_at DESC
  `).all();
  res.json(rows);
});

app.post('/api/alerts', (req, res) => {
  const { keyword, platform, max_price } = req.body;
  if (!keyword || !max_price) return res.status(400).json({ error: 'keyword and max_price required' });
  const info = db.prepare('INSERT INTO price_alerts (keyword, platform, max_price) VALUES (?,?,?)').run(keyword, platform || 'all', max_price);
  res.json(db.prepare('SELECT * FROM price_alerts WHERE id = ?').get(info.lastInsertRowid));
});

app.delete('/api/alerts/:id', (req, res) => {
  db.prepare('DELETE FROM price_alerts WHERE id = ?').run(+req.params.id);
  res.json({ ok: true });
});

// === Alert Logs ===
app.get('/api/alert-logs', (req, res) => {
  const limit = Math.min(+req.query.limit || 50, 200);
  const rows = db.prepare(`
    SELECT al.*, pa.keyword, pa.max_price, p.title, p.item_url, p.platform_item_id,
      m.platform, m.store_name
    FROM alert_logs al
    JOIN price_alerts pa ON pa.id = al.alert_id
    JOIN products p ON p.id = al.product_id
    JOIN monitors m ON m.id = p.monitor_id
    ORDER BY al.triggered_at DESC LIMIT ?
  `).all(limit);
  res.json(rows);
});

// === Dashboard Stats ===
app.get('/api/dashboard/stats', (req, res) => {
  const monitors = db.prepare('SELECT COUNT(*) as c FROM monitors').get().c;
  const products = db.prepare('SELECT COUNT(*) as c FROM products WHERE is_active = 1').get().c;
  const alerts = db.prepare('SELECT COUNT(*) as c FROM price_alerts WHERE is_active = 1').get().c;
  const recentTriggers = db.prepare('SELECT COUNT(*) as c FROM alert_logs WHERE triggered_at > datetime("now","-24 hours")').get().c;
  const platforms = db.prepare('SELECT platform, COUNT(*) as c FROM monitors GROUP BY platform').all();
  const recentLogs = db.prepare(`
    SELECT al.triggered_at, pa.keyword, p.title, al.triggered_price, m.platform
    FROM alert_logs al JOIN price_alerts pa ON pa.id = al.alert_id
    JOIN products p ON p.id = al.product_id JOIN monitors m ON m.id = p.monitor_id
    ORDER BY al.triggered_at DESC LIMIT 10
  `).all();
  res.json({ monitors, products, alerts, recentTriggers, platforms, recentLogs });
});

// === Notification Status ===
app.get('/api/notify/status', (req, res) => {
  res.json({ telegram: tg.isConfigured() });
});

app.post('/api/notify/test', async (req, res) => {
  if (!tg.isConfigured()) return res.json({ ok: false, error: 'Telegram not configured. Set TG_BOT_TOKEN and TG_CHAT_ID env vars.' });
  const ok = await tg.send('✅ *3C Stock Monitor* — Test notification works!');
  res.json({ ok });
});

// SPA fallback
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

app.listen(PORT, () => {
  console.log(`\n  3C Stock Monitor running at http://localhost:${PORT}\n`);
  startScheduler();
});
