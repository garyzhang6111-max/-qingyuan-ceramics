// 运费与订单构建测试：node netlify/functions/lib/test-order.js
// 纯函数，无需 Stripe 密钥、无需网络。
const assert = require('assert');
const { buildOrder } = require('./order');
const { compute, zoneFor } = require('./shipping');

let pass = 0;
function t(name, fn) {
  try { fn(); pass++; console.log('  ok  ' + name); }
  catch (e) { console.error('  FAIL ' + name + ' → ' + e.message); process.exitCode = 1; }
}

const mug = [{ id: 'mug-lava', name: '马克杯', nameEn: 'Mug · Lava', price: 39, qty: 1 }];
const gaiwan = [{ id: 'tea-gaiwan-white', name: '盖碗', nameEn: 'Gaiwan · White', price: 88, qty: 2 }];

console.log('— 分档判定 —');
t('PT €39 → €5.90', () => {
  const r = compute('PT', 39); assert.strictEqual(r.zone, 'PT'); assert.strictEqual(r.charged, 5.9); assert.strictEqual(r.free, false);
});
t('PT €120 → 免运', () => {
  const r = compute('PT', 120); assert.strictEqual(r.free, true); assert.strictEqual(r.charged, 0);
});
t('PT €119.99 → 不免', () => {
  const r = compute('PT', 119.99); assert.strictEqual(r.free, false); assert.strictEqual(r.charged, 5.9);
});
t('ES €84 → €8.90', () => { assert.strictEqual(compute('ES', 84).charged, 8.9); });
t('DE（欧盟其他）€149 → €12.90', () => {
  const r = compute('DE', 149); assert.strictEqual(r.zone, 'EU'); assert.strictEqual(r.charged, 12.9);
});
t('DE €150 → 免运', () => { assert.strictEqual(compute('DE', 150).charged, 0); });
t('GB（非欧盟）€260 → €19.90 且不免', () => {
  const r = compute('GB', 260); assert.strictEqual(r.zone, 'NON_EU'); assert.strictEqual(r.charged, 19.9); assert.strictEqual(r.free, false);
});
t('小写 jp 也识别为非欧盟', () => { assert.strictEqual(zoneFor('jp'), 'NON_EU'); });
t('表外国家按非欧盟收费', () => { assert.strictEqual(compute('ZZ', 50).charged, 19.9); });

console.log('— 订单构建 —');
t('空购物车被拒', () => {
  const r = buildOrder([], 'PT'); assert.strictEqual(r.ok, false); assert.strictEqual(r.code, 'empty_cart');
});
t('缺国家被拒', () => {
  const r = buildOrder(mug, ''); assert.strictEqual(r.ok, false); assert.strictEqual(r.code, 'missing_country');
});
t('非法价格被拒', () => {
  const r = buildOrder([{ id: 'x', price: 0, qty: 1 }], 'PT'); assert.strictEqual(r.ok, false); assert.strictEqual(r.code, 'invalid_price');
});
t('PT 单件马克杯 → 两行，运费 €5.90(590分)', () => {
  const r = buildOrder(mug, 'PT');
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.line_items.length, 2);
  assert.strictEqual(r.line_items[0].price_data.unit_amount, 3900);
  assert.strictEqual(r.line_items[1].price_data.unit_amount, 590);
  assert.strictEqual(r.line_items[1].price_data.product_data.name, 'Shipping — Portugal');
  assert.strictEqual(r.subtotal, 39);
});
t('PT 盖碗×2 = €176 → 免运，只有一行', () => {
  const r = buildOrder(gaiwan, 'PT');
  assert.strictEqual(r.subtotal, 176);
  assert.strictEqual(r.line_items.length, 1);
  assert.strictEqual(r.ship.free, true);
});
t('非欧盟 €39 → 运费 €19.90(1990分)', () => {
  const r = buildOrder(mug, 'US');
  assert.strictEqual(r.line_items[1].price_data.unit_amount, 1990);
});
t('数量非法（0）按 1 件处理', () => {
  const r = buildOrder([{ id: 'a', price: 39, qty: 0 }], 'PT');
  assert.strictEqual(r.line_items[0].quantity, 1);
});
t('小计按 价格×数量 汇总', () => {
  const r = buildOrder([{ price: 39, qty: 2 }, { price: 45, qty: 3 }], 'ES');
  assert.strictEqual(r.subtotal, 39 * 2 + 45 * 3);
});

console.log('\n通过 ' + pass + ' 项');
