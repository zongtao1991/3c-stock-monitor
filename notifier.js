const fetch = require('node-fetch');

/**
 * Telegram 推送模块
 *
 * 配置方式（二选一）：
 * 1. 环境变量: TG_BOT_TOKEN + TG_CHAT_ID
 * 2. 代码内直接填写下方常量
 *
 * 获取方式:
 * - Bot Token: @BotFather 创建 bot 后获取
 * - Chat ID: 给 bot 发消息后访问 https://api.telegram.org/bot<TOKEN>/getUpdates 查看
 */

const TG_BOT_TOKEN = process.env.TG_BOT_TOKEN || '';
const TG_CHAT_ID = process.env.TG_CHAT_ID || '';

function isConfigured() {
  return !!(TG_BOT_TOKEN && TG_CHAT_ID);
}

/**
 * 发送 Telegram 消息（支持 Markdown）
 */
async function send(text, opts = {}) {
  if (!isConfigured()) {
    console.log('[TG] Not configured, skip:', text.slice(0, 80));
    return false;
  }
  const url = `https://api.telegram.org/bot${TG_BOT_TOKEN}/sendMessage`;
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: TG_CHAT_ID,
        text,
        parse_mode: opts.parseMode || 'Markdown',
        disable_web_page_preview: opts.disablePreview !== false,
      }),
      timeout: 10000,
    });
    const data = await res.json();
    if (!data.ok) {
      console.error('[TG] Send failed:', data.description);
      return false;
    }
    return true;
  } catch (err) {
    console.error('[TG] Error:', err.message);
    return false;
  }
}

/**
 * 价格告警推送
 */
async function notifyPriceAlert({ keyword, title, price, maxPrice, platform, storeName, itemUrl }) {
  const text = [
    `🔔 *Price Alert Triggered*`,
    ``,
    `📦 ${title}`,
    `💰 *$${price.toFixed(2)}* (threshold: $${maxPrice.toFixed(2)})`,
    `🏪 ${storeName} (${platform.toUpperCase()})`,
    `🔑 Keyword: \`${keyword}\``,
    itemUrl ? `🔗 [View Item](${itemUrl})` : '',
  ].filter(Boolean).join('\n');
  return send(text);
}

/**
 * 库存变化推送（新增商品）
 */
async function notifyNewProducts({ storeName, platform, products }) {
  if (!products.length) return false;
  const lines = products.slice(0, 10).map(p =>
    `  • ${p.title} — $${p.price.toFixed(2)}`
  );
  if (products.length > 10) lines.push(`  ... and ${products.length - 10} more`);
  const text = [
    `📡 *New Products Detected*`,
    ``,
    `🏪 ${storeName} (${platform.toUpperCase()})`,
    `📦 ${products.length} new item(s):`,
    ...lines,
  ].join('\n');
  return send(text);
}

/**
 * 商品下架推送
 */
async function notifyDelisted({ storeName, platform, count }) {
  if (!count) return false;
  const text = `📡 *Stock Change* — ${storeName} (${platform.toUpperCase()})\n\n🚫 ${count} item(s) delisted`;
  return send(text);
}

module.exports = { isConfigured, send, notifyPriceAlert, notifyNewProducts, notifyDelisted };
