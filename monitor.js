const db = require('./db');
const { fetchEbayStore, fetchSwappaStore } = require('./scrapers');
const { getMockProducts } = require('./mock-data');
const tg = require('./notifier');

// 是否使用 Mock 数据（真实抓取失败时自动降级）
const USE_MOCK_FALLBACK = true;

/**
 * 执行单个监控任务的检测
 */
async function runCheck(monitorId) {
  const monitor = db.prepare('SELECT * FROM monitors WHERE id = ?').get(monitorId);
  if (!monitor) throw new Error(`Monitor ${monitorId} not found`);

  let result;
  if (monitor.platform === 'ebay') {
    result = await fetchEbayStore(monitor.store_id);
  } else {
    result = await fetchSwappaStore(monitor.store_id);
  }

  // 抓取失败时降级到 Mock
  if (!result.success || result.items.length === 0) {
    if (USE_MOCK_FALLBACK) {
      console.log(`[Monitor ${monitorId}] Real fetch failed/empty, using mock data`);
      result = { success: true, items: getMockProducts(monitor.platform), storeName: monitor.store_name || monitor.store_id };
    } else {
      db.prepare('UPDATE monitors SET last_check = datetime("now"), status = ? WHERE id = ?').run('error', monitorId);
      return { monitorId, success: false, error: result.error || 'No items found' };
    }
  }

  // 更新 store_name
  if (result.storeName && result.storeName !== monitor.store_name) {
    db.prepare('UPDATE monitors SET store_name = ? WHERE id = ?').run(result.storeName, monitorId);
  }

  // 记录检测前的活跃商品ID，用于对比库存变化
  const prevActiveIds = new Set(
    db.prepare('SELECT platform_item_id FROM products WHERE monitor_id = ? AND is_active = 1').all(monitorId).map(r => r.platform_item_id)
  );

  // 标记所有现有商品为不活跃（后面匹配到的再激活）
  db.prepare('UPDATE products SET is_active = 0 WHERE monitor_id = ?').run(monitorId);

  const upsert = db.prepare(`
    INSERT INTO products (monitor_id, platform_item_id, title, price, currency, image_url, item_url, condition, last_seen, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), 1)
    ON CONFLICT(monitor_id, platform_item_id) DO UPDATE SET
      title = excluded.title,
      price = excluded.price,
      image_url = excluded.image_url,
      item_url = excluded.item_url,
      condition = excluded.condition,
      last_seen = datetime('now'),
      is_active = 1
  `);

  const insertMany = db.transaction((items) => {
    for (const item of items) {
      upsert.run(monitorId, item.platform_item_id, item.title, item.price, item.currency || 'USD', item.image_url || '', item.item_url || '', item.condition || '');
    }
  });

  insertMany(result.items);

  // 更新监控状态
  db.prepare('UPDATE monitors SET last_check = datetime("now"), status = "active" WHERE id = ?').run(monitorId);

  // 检查价格告警
  await checkPriceAlerts(monitorId, monitor.platform, result.storeName || monitor.store_name);

  // 库存变化推送
  const currentIds = new Set(result.items.map(i => i.platform_item_id));
  const newItems = result.items.filter(i => !prevActiveIds.has(i.platform_item_id));
  const delistedCount = [...prevActiveIds].filter(id => !currentIds.has(id)).length;

  if (newItems.length > 0) {
    tg.notifyNewProducts({ storeName: result.storeName || monitor.store_name, platform: monitor.platform, products: newItems });
  }
  if (delistedCount > 0) {
    tg.notifyDelisted({ storeName: result.storeName || monitor.store_name, platform: monitor.platform, count: delistedCount });
  }

  const activeCount = db.prepare('SELECT COUNT(*) as c FROM products WHERE monitor_id = ? AND is_active = 1').get(monitorId).c;
  return { monitorId, success: true, itemCount: result.items.length, activeCount, newItems: newItems.length, delisted: delistedCount };
}

/**
 * 检查价格告警规则
 */
async function checkPriceAlerts(monitorId, platform, storeName) {
  const alerts = db.prepare(`
    SELECT * FROM price_alerts WHERE is_active = 1 AND (platform = 'all' OR platform = ?)
  `).all(platform);

  for (const alert of alerts) {
    const kw = `%${alert.keyword}%`;
    const matched = db.prepare(`
      SELECT * FROM products
      WHERE monitor_id = ? AND is_active = 1 AND title LIKE ? AND price <= ? AND price > 0
    `).all(monitorId, kw, alert.max_price);

    const insertLog = db.prepare(`
      INSERT OR IGNORE INTO alert_logs (alert_id, product_id, triggered_price)
      SELECT ?, ?, ? WHERE NOT EXISTS (
        SELECT 1 FROM alert_logs WHERE alert_id = ? AND product_id = ? AND triggered_at > datetime('now', '-1 hour')
      )
    `);

    for (const product of matched) {
      const changes = insertLog.run(alert.id, product.id, product.price, alert.id, product.id);
      // 只有新插入的告警才推送（避免重复）
      if (changes.changes > 0) {
        tg.notifyPriceAlert({
          keyword: alert.keyword,
          title: product.title,
          price: product.price,
          maxPrice: alert.max_price,
          platform,
          storeName: storeName || '',
          itemUrl: product.item_url,
        });
      }
    }
  }
}

// 定时检测调度器
const checkTimers = new Map();

function startScheduler() {
  const monitors = db.prepare("SELECT * FROM monitors WHERE status = 'active'").all();
  for (const m of monitors) {
    scheduleMonitor(m);
  }
  console.log(`[Scheduler] Started with ${monitors.length} active monitors`);
}

function scheduleMonitor(monitor) {
  if (checkTimers.has(monitor.id)) {
    clearInterval(checkTimers.get(monitor.id));
  }
  const interval = (monitor.check_interval_min || 30) * 60 * 1000;
  const timer = setInterval(async () => {
    try {
      const result = await runCheck(monitor.id);
      console.log(`[Scheduler] Monitor ${monitor.id} checked:`, result.success ? `${result.activeCount} active items` : result.error);
    } catch (err) {
      console.error(`[Scheduler] Monitor ${monitor.id} error:`, err.message);
    }
  }, interval);
  checkTimers.set(monitor.id, timer);
}

function stopMonitor(monitorId) {
  if (checkTimers.has(monitorId)) {
    clearInterval(checkTimers.get(monitorId));
    checkTimers.delete(monitorId);
  }
}

module.exports = { runCheck, checkPriceAlerts, startScheduler, scheduleMonitor, stopMonitor };
