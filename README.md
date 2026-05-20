# 3C Stock Monitor

海外二手 3C 数码库存检测平台，监控 eBay / Swappa 店铺商品库存变化和价格告警。

## 启动

```bash
npm install
node server.js
# → http://localhost:7861
```

## 功能

- **店铺监控**: 添加 eBay seller ID 或 Swappa 用户名，定时抓取商品列表
- **库存检测**: 自动检测新增/下架商品
- **价格告警**: 设置关键词 + 最高价，低于阈值自动触发告警
- **Web 面板**: Dashboard / 监控管理 / 告警规则 / 触发记录

## 数据存储

SQLite 文件 `data.db`，自动创建，无需配置。

## 抓取说明

当前内置 Mock 数据兜底（真实抓取失败时自动降级）。

### 接入真实数据

抓取逻辑在 `scrapers.js`：

- `fetchEbayStore(sellerId)` — 抓取 eBay seller 页面
- `fetchSwappaStore(userId)` — 抓取 Swappa 用户 profile

返回格式：
```js
{
  success: boolean,
  items: [{ platform_item_id, title, price, currency, image_url, item_url, condition }],
  storeName: string
}
```

如需关闭 Mock 降级，修改 `monitor.js` 中 `USE_MOCK_FALLBACK = false`。

### 添加新平台

1. 在 `scrapers.js` 新增 `fetchXxxStore(id)` 函数
2. `db.js` 的 `platform CHECK` 约束加上新值
3. `monitor.js` 的 `runCheck` 加分支
4. 前端 `index.html` 的 platform select 加选项

## 配置项

| 项目 | 位置 | 说明 |
|------|------|------|
| 端口 | `server.js` → `PORT` | 默认 7861 |
| Mock 降级 | `monitor.js` → `USE_MOCK_FALLBACK` | 默认 true |
| 检测间隔 | 添加监控时设置 | 默认 30 分钟 |
| 数据库 | 项目根目录 `data.db` | SQLite WAL 模式 |

## 技术栈

Node.js + Express + better-sqlite3 + cheerio + node-fetch，纯前端无框架。
