// Netlify Function：创建 Stripe Checkout Session
// 环境变量 STRIPE_SECRET_KEY 在 Netlify 后台配置
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

// 运费与金额：价格表外置在 data/shipping-rates.json，计算逻辑在 lib/order.js + lib/shipping.js
// 改数字只改价格表，不改代码。

// 欧洲常用支付方式（需在 Stripe Dashboard 激活；商户账号须欧洲注册）
// 默认只开 card（信用卡，始终可用）；其他方式需在 Stripe 后台逐个激活后，
// 通过环境变量 STRIPE_PAYMENT_METHODS（逗号分隔）追加，例如：
//   STRIPE_PAYMENT_METHODS=card,ideal,bancontact,klarna,sepa_debit
const DEFAULT_METHODS = ['card'];
const EXTRA_METHODS = (process.env.STRIPE_PAYMENT_METHODS || '')
  .split(',')
  .map(function (s) { return s.trim(); })
  .filter(Boolean);
const PAYMENT_METHODS = Array.from(new Set(DEFAULT_METHODS.concat(EXTRA_METHODS)));

exports.handler = async (event) => {
  // 只接受 POST
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method Not Allowed' }) };
  }

  // CORS（本地调试 / 跨域）
  const headers = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  try {
    const body = JSON.parse(event.body || '{}');
    const items = body.items || [];
    const origin = body.origin || 'https://www.qingyuan-ceramics.com';

    // 回跳路径白名单（只允许本站两个结账相关页，防止开放重定向）
    const ALLOWED_RETURN_PATHS = ['/checkout.html', '/mobile.html'];
    const returnPath = ALLOWED_RETURN_PATHS.indexOf(body.returnPath) > -1 ? body.returnPath : '/checkout.html';

    if (!items.length) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: 'No items in order', code: 'empty_cart' }) };
    }

    // 收货信息（站内表单已收集）：运费需要国家才能算
    const shipping = body.shipping || null;
    const hasFullShipping = shipping && shipping.name && shipping.line1 && shipping.city && shipping.country;
    const country = (shipping && shipping.country ? String(shipping.country) : '').trim().toUpperCase();

    // 金额与运费全部在服务端算：前端传来的 price 只作为单价来源，运费不由前端决定
    const order = require('./lib/order').buildOrder(items, country);
    if (!order.ok) {
      return { statusCode: 400, headers, body: JSON.stringify({ error: order.error, code: order.code }) };
    }
    const line_items = order.line_items;
    const subtotal = order.subtotal;
    const ship = order.ship;

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items,
      payment_method_types: PAYMENT_METHODS,
      payment_method_options: {
        wechat_pay: { client: 'web' },
      },
      // 地址已由站内表单收集：关闭 Stripe 页地址收集（客户只付款不重填）
      // 地址缺失时才退回 Stripe 收集，保证实体发货总有地址
      shipping_address_collection: hasFullShipping ? undefined : {
        allowed_countries: [
          'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR',
          'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK',
          'SI', 'ES', 'SE', 'GB', 'CH', 'NO', 'IS', 'LI', 'MC', 'US', 'CA', 'CN',
          'JP', 'KR', 'AU', 'NZ', 'SG', 'HK', 'TW', 'MO',
        ],
      },
      payment_intent_data: hasFullShipping ? {
        shipping: {
          name: shipping.name,
          phone: shipping.phone || undefined,
          address: {
            line1: shipping.line1,
            line2: shipping.line2 || undefined,
            city: shipping.city,
            postal_code: shipping.postal || undefined,
            country: shipping.country,
          },
        },
      } : undefined,
      // 同时要求客户填邮箱（用于发收据 + 联系）
      customer_email: body.email || undefined,
      success_url: `${origin}${returnPath}?payment=success`,
      cancel_url: `${origin}${returnPath}?payment=cancel`,
      metadata: {
        order: body.orderNo || '',
        shipping_zone: ship.zone || '',
        shipping_amount: String(ship.charged),
        shipping_basis_subtotal: String(subtotal),
        shipping_json: hasFullShipping ? JSON.stringify({
          name: shipping.name,
          phone: shipping.phone || '',
          line1: shipping.line1,
          line2: shipping.line2 || '',
          city: shipping.city,
          postal: shipping.postal || '',
          country: shipping.country,
        }) : '',
      },
    });

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ url: session.url }),
    };
  } catch (err) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ error: err.message }),
    };
  }
};
