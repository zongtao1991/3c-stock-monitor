// === Navigation ===
document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    item.classList.add('active');
    document.getElementById('page-' + item.dataset.page).classList.add('active');
    loadPage(item.dataset.page);
  });
});

function loadPage(page) {
  if (page === 'dashboard') loadDashboard();
  else if (page === 'monitors') loadMonitors();
  else if (page === 'alerts') loadAlerts();
  else if (page === 'logs') loadLogs();
  else if (page === 'settings') loadSettings();
}

// === API helpers ===
async function api(url, opts = {}) {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opts });
  return res.json();
}

// === Dashboard ===
async function loadDashboard() {
  const data = await api('/api/dashboard/stats');
  document.getElementById('stats-grid').innerHTML = `
    <div class="stat-card blue"><div class="stat-value">${data.monitors}</div><div class="stat-label">Monitors</div></div>
    <div class="stat-card green"><div class="stat-value">${data.products}</div><div class="stat-label">Active Products</div></div>
    <div class="stat-card orange"><div class="stat-value">${data.alerts}</div><div class="stat-label">Alert Rules</div></div>
    <div class="stat-card purple"><div class="stat-value">${data.recentTriggers}</div><div class="stat-label">Triggers (24h)</div></div>
  `;
  const el = document.getElementById('recent-triggers');
  if (!data.recentLogs.length) {
    el.innerHTML = '<div class="empty">No recent triggers</div>';
    return;
  }
  el.innerHTML = data.recentLogs.map(l => `
    <div class="log-item">
      <div class="log-header">
        <span class="log-title">${esc(l.title)}</span>
        <span class="log-time">${fmtTime(l.triggered_at)}</span>
      </div>
      <div class="log-detail">
        <span class="badge badge-${l.platform}">${l.platform}</span>
        Keyword: <strong>${esc(l.keyword)}</strong> — Price: <span class="log-price">$${l.triggered_price.toFixed(2)}</span>
      </div>
    </div>
  `).join('');
}

// === Monitors ===
async function loadMonitors() {
  const monitors = await api('/api/monitors');
  const el = document.getElementById('monitor-list');
  if (!monitors.length) { el.innerHTML = '<div class="empty">No monitors yet. Add a store to start tracking.</div>'; return; }
  el.innerHTML = monitors.map(m => `
    <div class="monitor-card">
      <div class="monitor-info">
        <div class="monitor-name">
          <span class="badge badge-${m.platform}">${m.platform}</span>
          ${esc(m.store_name || m.store_id)}
        </div>
        <div class="monitor-meta">
          <span>ID: ${esc(m.store_id)}</span>
          <span>Interval: ${m.check_interval_min}min</span>
          <span>Products: ${m.active_count || 0}/${m.product_count || 0}</span>
          <span>Last: ${m.last_check ? fmtTime(m.last_check) : 'Never'}</span>
          <span class="badge badge-${m.status === 'active' ? 'active' : 'error'}">${m.status}</span>
        </div>
      </div>
      <div class="monitor-actions">
        <button class="btn btn-sm btn-primary" onclick="checkNow(${m.id})">Check Now</button>
        <button class="btn btn-sm" onclick="viewProducts(${m.id},'${esc(m.store_name || m.store_id)}')">Products</button>
        <button class="btn btn-sm btn-danger" onclick="deleteMonitor(${m.id})">Delete</button>
      </div>
    </div>
  `).join('');
}

function showAddMonitor() { document.getElementById('modal-monitor').classList.add('show'); }

async function addMonitor(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  await api('/api/monitors', { method: 'POST', body: JSON.stringify(Object.fromEntries(fd)) });
  closeModal('modal-monitor');
  e.target.reset();
  loadMonitors();
}

async function deleteMonitor(id) {
  if (!confirm('Delete this monitor and all its products?')) return;
  await api('/api/monitors/' + id, { method: 'DELETE' });
  loadMonitors();
}

async function checkNow(id) {
  const btn = event.target;
  btn.disabled = true; btn.textContent = 'Checking...';
  try {
    const r = await api('/api/monitors/' + id + '/check', { method: 'POST' });
    btn.textContent = r.success ? `✓ ${r.activeCount} items` : '✗ Failed';
    setTimeout(() => { btn.disabled = false; btn.textContent = 'Check Now'; loadMonitors(); }, 2000);
  } catch { btn.disabled = false; btn.textContent = 'Check Now'; }
}

async function viewProducts(monitorId, name) {
  document.getElementById('products-title').textContent = 'Products — ' + name;
  const products = await api('/api/monitors/' + monitorId + '/products?active=1');
  const el = document.getElementById('products-list');
  if (!products.length) { el.innerHTML = '<div class="empty">No products found. Run a check first.</div>'; }
  else {
    el.innerHTML = `<table><thead><tr><th>Title</th><th>Price</th><th>Condition</th><th>Last Seen</th><th>Link</th></tr></thead><tbody>` +
      products.map(p => `<tr>
        <td>${esc(p.title)}</td>
        <td>$${p.price.toFixed(2)}</td>
        <td>${esc(p.condition || '-')}</td>
        <td>${fmtTime(p.last_seen)}</td>
        <td>${p.item_url ? `<a href="${p.item_url}" target="_blank">View</a>` : '-'}</td>
      </tr>`).join('') + '</tbody></table>';
  }
  document.getElementById('modal-products').classList.add('show');
}

// === Alerts ===
async function loadAlerts() {
  const alerts = await api('/api/alerts');
  const el = document.getElementById('alert-list');
  if (!alerts.length) { el.innerHTML = '<div class="empty">No price alerts. Add a rule to get notified when prices drop.</div>'; return; }
  el.innerHTML = alerts.map(a => `
    <div class="alert-card">
      <div class="alert-info">
        <div class="alert-keyword">${esc(a.keyword)}</div>
        <div class="alert-meta">
          Platform: <span class="badge badge-${a.platform === 'all' ? 'active' : a.platform}">${a.platform}</span>
          Max: <strong>$${a.max_price.toFixed(2)}</strong>
          — Triggered ${a.trigger_count} time(s)
        </div>
      </div>
      <button class="btn btn-sm btn-danger" onclick="deleteAlert(${a.id})">Delete</button>
    </div>
  `).join('');
}

function showAddAlert() { document.getElementById('modal-alert').classList.add('show'); }

async function addAlert(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  await api('/api/alerts', { method: 'POST', body: JSON.stringify(Object.fromEntries(fd)) });
  closeModal('modal-alert');
  e.target.reset();
  loadAlerts();
}

async function deleteAlert(id) {
  if (!confirm('Delete this alert rule?')) return;
  await api('/api/alerts/' + id, { method: 'DELETE' });
  loadAlerts();
}

// === Logs ===
async function loadLogs() {
  const logs = await api('/api/alert-logs');
  const el = document.getElementById('log-list');
  if (!logs.length) { el.innerHTML = '<div class="empty">No alert triggers yet.</div>'; return; }
  el.innerHTML = logs.map(l => `
    <div class="log-item">
      <div class="log-header">
        <span class="log-title">${esc(l.title)}</span>
        <span class="log-time">${fmtTime(l.triggered_at)}</span>
      </div>
      <div class="log-detail">
        <span class="badge badge-${l.platform}">${l.platform}</span>
        Store: ${esc(l.store_name)} — Keyword: <strong>${esc(l.keyword)}</strong> —
        Price: <span class="log-price">$${l.triggered_price.toFixed(2)}</span> (max $${l.max_price.toFixed(2)})
        ${l.item_url ? `— <a href="${l.item_url}" target="_blank">View</a>` : ''}
      </div>
    </div>
  `).join('');
}

// === Settings ===
async function loadSettings() {
  const s = await api('/api/notify/status');
  document.getElementById('tg-status').innerHTML = s.telegram
    ? '<span class="badge badge-active">Connected</span> Telegram bot is configured'
    : '<span class="badge badge-error">Not Configured</span> Set TG_BOT_TOKEN and TG_CHAT_ID to enable';
}

async function testTg() {
  const el = document.getElementById('tg-test-result');
  el.textContent = 'Sending...';
  const r = await api('/api/notify/test', { method: 'POST' });
  el.textContent = r.ok ? '\u2705 Sent!' : '\u274c ' + (r.error || 'Failed');
  setTimeout(() => el.textContent = '', 5000);
}

// === Utils ===
function closeModal(id) { document.getElementById(id).classList.remove('show'); }
function esc(s) { const d = document.createElement('div'); d.textContent = s || ''; return d.innerHTML; }
function fmtTime(t) { if (!t) return '-'; const d = new Date(t + 'Z'); return d.toLocaleString(); }

// Close modals on backdrop click
document.querySelectorAll('.modal').forEach(m => {
  m.addEventListener('click', e => { if (e.target === m) m.classList.remove('show'); });
});

// Init
loadDashboard();
