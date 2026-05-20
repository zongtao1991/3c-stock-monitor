const fetch = require('node-fetch');
const cheerio = require('cheerio');

/**
 * eBay 店铺抓取器
 * 抓取指定 seller 的在售商品
 */
async function fetchEbayStore(storeId) {
  const url = `https://www.ebay.com/sch/${encodeURIComponent(storeId)}/m.html?_nkw=&_armrs=1&_ipg=120&_from=R40&rt=nc&LH_BIN=1`;
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      timeout: 15000,
    });
    if (!res.ok) throw new Error(`eBay HTTP ${res.status}`);
    const html = await res.text();
    const $ = cheerio.load(html);
    const items = [];

    $('li.s-item').each((_, el) => {
      const $el = $(el);
      const title = $el.find('.s-item__title span').first().text().trim() || $el.find('.s-item__title').text().trim();
      if (!title || title === 'Shop on eBay') return;
      const priceText = $el.find('.s-item__price').first().text().replace(/[^0-9.]/g, '');
      const price = parseFloat(priceText) || 0;
      const link = $el.find('.s-item__link').attr('href') || '';
      const img = $el.find('.s-item__image-img').attr('src') || '';
      const condition = $el.find('.SECONDARY_INFO').text().trim();
      // 从链接提取 item ID
      const idMatch = link.match(/\/itm\/(\d+)/);
      const itemId = idMatch ? idMatch[1] : `ebay_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      items.push({ platform_item_id: itemId, title, price, currency: 'USD', image_url: img, item_url: link, condition });
    });

    return { success: true, items, storeName: $('h1.srp-controls__count-heading, .str-seller-card__store-name').first().text().trim() || storeId };
  } catch (err) {
    console.error(`[eBay] Fetch error for ${storeId}:`, err.message);
    return { success: false, items: [], error: err.message };
  }
}

/**
 * Swappa 用户商品抓取器
 */
async function fetchSwappaStore(userId) {
  const url = `https://swappa.com/user/${encodeURIComponent(userId)}/profile`;
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
      timeout: 15000,
    });
    if (!res.ok) throw new Error(`Swappa HTTP ${res.status}`);
    const html = await res.text();
    const $ = cheerio.load(html);
    const items = [];

    $('.listing_row, .listing-card, [data-listing-id]').each((_, el) => {
      const $el = $(el);
      const title = $el.find('.listing_title, .listing-card-title, h3').first().text().trim();
      if (!title) return;
      const priceText = $el.find('.listing_price, .price').first().text().replace(/[^0-9.]/g, '');
      const price = parseFloat(priceText) || 0;
      const link = $el.find('a').first().attr('href') || '';
      const fullLink = link.startsWith('http') ? link : `https://swappa.com${link}`;
      const img = $el.find('img').first().attr('src') || '';
      const itemId = $el.attr('data-listing-id') || `swp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const condition = $el.find('.listing_condition, .condition').first().text().trim();

      items.push({ platform_item_id: itemId, title, price, currency: 'USD', image_url: img, item_url: fullLink, condition });
    });

    return { success: true, items, storeName: $('h1, .username').first().text().trim() || userId };
  } catch (err) {
    console.error(`[Swappa] Fetch error for ${userId}:`, err.message);
    return { success: false, items: [], error: err.message };
  }
}

module.exports = { fetchEbayStore, fetchSwappaStore };
