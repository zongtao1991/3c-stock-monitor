/**
 * Mock 数据生成器 — 当真实抓取失败或未配置时使用
 */

const MOCK_EBAY_PRODUCTS = [
  { platform_item_id: 'eb_001', title: 'Apple iPhone 14 Pro Max 256GB Space Black Unlocked', price: 689.99, currency: 'USD', image_url: '', item_url: 'https://www.ebay.com/itm/eb_001', condition: 'Pre-Owned' },
  { platform_item_id: 'eb_002', title: 'Samsung Galaxy S24 Ultra 512GB Titanium Black', price: 799.00, currency: 'USD', image_url: '', item_url: 'https://www.ebay.com/itm/eb_002', condition: 'Open Box' },
  { platform_item_id: 'eb_003', title: 'Apple MacBook Pro 14" M3 Pro 18GB 512GB', price: 1349.00, currency: 'USD', image_url: '', item_url: 'https://www.ebay.com/itm/eb_003', condition: 'Refurbished' },
  { platform_item_id: 'eb_004', title: 'iPad Air 5th Gen 256GB WiFi Space Gray', price: 429.99, currency: 'USD', image_url: '', item_url: 'https://www.ebay.com/itm/eb_004', condition: 'Pre-Owned' },
  { platform_item_id: 'eb_005', title: 'Sony WH-1000XM5 Wireless Noise Canceling Headphones', price: 228.00, currency: 'USD', image_url: '', item_url: 'https://www.ebay.com/itm/eb_005', condition: 'New' },
  { platform_item_id: 'eb_006', title: 'Apple Watch Ultra 2 49mm Titanium GPS+Cellular', price: 599.00, currency: 'USD', image_url: '', item_url: 'https://www.ebay.com/itm/eb_006', condition: 'Open Box' },
  { platform_item_id: 'eb_007', title: 'Google Pixel 8 Pro 256GB Obsidian Unlocked', price: 549.99, currency: 'USD', image_url: '', item_url: 'https://www.ebay.com/itm/eb_007', condition: 'Pre-Owned' },
  { platform_item_id: 'eb_008', title: 'DJI Mini 4 Pro Fly More Combo RC 2', price: 899.00, currency: 'USD', image_url: '', item_url: 'https://www.ebay.com/itm/eb_008', condition: 'New' },
  { platform_item_id: 'eb_009', title: 'Nintendo Switch OLED Model White', price: 279.99, currency: 'USD', image_url: '', item_url: 'https://www.ebay.com/itm/eb_009', condition: 'Pre-Owned' },
  { platform_item_id: 'eb_010', title: 'Apple AirPods Pro 2nd Gen USB-C MagSafe', price: 169.00, currency: 'USD', image_url: '', item_url: 'https://www.ebay.com/itm/eb_010', condition: 'Refurbished' },
];

const MOCK_SWAPPA_PRODUCTS = [
  { platform_item_id: 'sw_001', title: 'iPhone 15 Pro 128GB Natural Titanium', price: 749.00, currency: 'USD', image_url: '', item_url: 'https://swappa.com/listing/sw_001', condition: 'Mint' },
  { platform_item_id: 'sw_002', title: 'Samsung Galaxy Z Fold5 256GB Phantom Black', price: 899.00, currency: 'USD', image_url: '', item_url: 'https://swappa.com/listing/sw_002', condition: 'Good' },
  { platform_item_id: 'sw_003', title: 'MacBook Air 15" M2 16GB 512GB Midnight', price: 1049.00, currency: 'USD', image_url: '', item_url: 'https://swappa.com/listing/sw_003', condition: 'Mint' },
  { platform_item_id: 'sw_004', title: 'iPad Pro 12.9" M2 256GB WiFi Silver', price: 799.00, currency: 'USD', image_url: '', item_url: 'https://swappa.com/listing/sw_004', condition: 'Good' },
  { platform_item_id: 'sw_005', title: 'Google Pixel Watch 2 LTE Polished Silver', price: 249.00, currency: 'USD', image_url: '', item_url: 'https://swappa.com/listing/sw_005', condition: 'New' },
  { platform_item_id: 'sw_006', title: 'OnePlus 12 256GB Flowy Emerald', price: 549.00, currency: 'USD', image_url: '', item_url: 'https://swappa.com/listing/sw_006', condition: 'Mint' },
  { platform_item_id: 'sw_007', title: 'Apple iPhone 13 128GB Midnight Unlocked', price: 359.00, currency: 'USD', image_url: '', item_url: 'https://swappa.com/listing/sw_007', condition: 'Fair' },
  { platform_item_id: 'sw_008', title: 'Samsung Galaxy Tab S9+ 256GB WiFi', price: 649.00, currency: 'USD', image_url: '', item_url: 'https://swappa.com/listing/sw_008', condition: 'Good' },
];

function getMockProducts(platform) {
  const base = platform === 'ebay' ? MOCK_EBAY_PRODUCTS : MOCK_SWAPPA_PRODUCTS;
  // 随机波动价格 ±5%，模拟真实变化
  return base.map(p => ({
    ...p,
    price: Math.round(p.price * (0.95 + Math.random() * 0.1) * 100) / 100,
  }));
}

module.exports = { getMockProducts, MOCK_EBAY_PRODUCTS, MOCK_SWAPPA_PRODUCTS };
