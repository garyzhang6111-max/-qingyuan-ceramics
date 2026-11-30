// 结账函数集成测试（不联网、不读密钥）：用桩替换 stripe，检查真正发给 Stripe 的参数
// 运行：node netlify/functions/lib/test-checkout-fn.js
const assert = require('assert');
const path = require('path');

const FUNC = path.join(__dirname, '..', 'create-checkout-session.js');
let captured = null;

// 用桩替换 stripe 模块：create() 只记录参数并返回假 URL
const stripePath = require.resolve('stripe');
require.cache[stripePath] = {
  id: stripePath,
  filename: stripePath,
  loaded: true,
  exports: function () {
    return {
      checkout: {
        sessions: {
          create: async function (opts) {
            captured = opts;
            return { url: 'https://checkout.stripe.test/cs_test_stub' };
          },
        },
      },
    };
  },
};

delete require.cache[FUNC];
const handler = require(FUNC).handler;

function call(body) {
  captured = null;
  return handler({ httpMethod: 'POST', body: JSON.stringify(body) }).then(function (res) {
    return { res: res, json: JSON.parse(res.body || '{}'), opts: captured };
  });
}

let pass = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { console.error('  FAIL ' + name + (extra ? ' → ' + JSON.stringify(extra) : '')); process.exitCode = 1; }
}

const item = { id: 'mug-lava', name: '马克杯', nameEn: 'Mug · Lava', price: 39, qty: 1 };
const addr = { name: 'Ana', phone: '', country: 'PT', line1: 'Rua A 1', line2: '', city: 'Lisboa', postal: '1000-001' };

(async function () {
  console.log('— 拒绝路径 —');

  let r = await call({ items: [] });
  ok('空购物车 → 400 empty_cart', r.res.statusCode === 400 && r.json.code === 'empty_cart', r.json);

  r = await call({ items: [item], shipping: { ...addr, country: '' } });
  ok('缺国家 → 400 missing_country', r.res.statusCode === 400 && r.json.code === 'missing_country', r.json);

  r = await call({ items: [{ id: 'x', price: 0, qty: 1 }], shipping: addr });
  ok('价格 0 → 400 invalid_price', r.res.statusCode === 400 && r.json.code === 'invalid_price', r.json);

  console.log('— 计费路径 —');

  r = await call({ items: [item], shipping: addr, origin: 'https://qingyunchai.netlify.app', returnPath: '/checkout.html', orderNo: 'CS12345678' });
  ok('PT 单件 → 200 并返回 url', r.res.statusCode === 200 && /^https:\/\//.test(r.json.url), r.json);
  ok('PT：2 行（商品 3900 + 运费 590）',
    r.opts.line_items.length === 2 &&
    r.opts.line_items[0].price_data.unit_amount === 3900 &&
    r.opts.line_items[1].price_data.unit_amount === 590,
    r.opts.line_items.map(l => l.price_data.unit_amount));
  ok('PT：运费行名 Shipping — Portugal', r.opts.line_items[1].price_data.product_data.name === 'Shipping — Portugal');
  ok('PT：metadata 记录运费与依据小计',
    r.opts.metadata.shipping_zone === 'PT' && r.opts.metadata.shipping_amount === '5.9' && r.opts.metadata.shipping_basis_subtotal === '39',
    r.opts.metadata);
  ok('PT：地址随 PaymentIntent 带走', r.opts.payment_intent_data.shipping.address.country === 'PT');
  ok('PT：回跳地址用请求里的 origin', r.opts.success_url === 'https://qingyunchai.netlify.app/checkout.html?payment=success', r.opts.success_url);

  r = await call({ items: [{ id: 'g', nameEn: 'Gaiwan · White', price: 88, qty: 2 }], shipping: { ...addr, country: 'PT' } });
  ok('PT 盖碗×2 = €176 → 免运，只 1 行', r.opts.line_items.length === 1 && r.opts.metadata.shipping_amount === '0', r.opts.line_items.length);

  r = await call({ items: [item], shipping: { ...addr, country: 'DE' } });
  ok('DE → 运费 €12.90 (1290)', r.opts.line_items[1].price_data.unit_amount === 1290 && r.opts.metadata.shipping_zone === 'EU');

  r = await call({ items: [item], shipping: { ...addr, country: 'US' } });
  ok('US → 运费 €19.90 (1990)', r.opts.line_items[1].price_data.unit_amount === 1990 && r.opts.metadata.shipping_zone === 'NON_EU');

  r = await call({ items: [{ id: 'set-mug-teacup', nameEn: 'Mug · Lava + Tea Cup · Crackle', price: 84, qty: 1 }], shipping: { ...addr, country: 'ES' } });
  ok('组合件 €84 + ES 运费 €8.90 → 合计 9290',
    r.opts.line_items[0].price_data.unit_amount + r.opts.line_items[1].price_data.unit_amount === 9290,
    r.opts.line_items.map(l => l.price_data.unit_amount));

  r = await call({ items: [item], shipping: { ...addr, country: 'PT' }, returnPath: 'https://evil.example/x' });
  ok('非白名单 returnPath 被替换为 /checkout.html', r.opts.success_url === 'https://www.qingyuan-ceramics.com/checkout.html?payment=success', r.opts.success_url);

  console.log('\n通过 ' + pass + ' 项');
})();
