// 订单金额与运费构建（纯函数，便于测试：不碰网络、不碰 Stripe、不读环境变量）
const shippingFor = require('./shipping');

/**
 * @param {Array<{id?:string,name?:string,nameEn?:string,price:number,qty:number}>} items
 * @param {string} country ISO-3166 两位代码
 * @returns {{ok:boolean, error?:string, code?:string, line_items?:Array, subtotal?:number, ship?:object}}
 */
function buildOrder(items, country) {
  const list = Array.isArray(items) ? items : [];
  if (!list.length) return { ok: false, error: 'No items in order', code: 'empty_cart' };

  const c = String(country || '').trim().toUpperCase();
  if (!c) return { ok: false, error: 'Shipping country is required to calculate shipping', code: 'missing_country' };

  const line_items = [];
  for (const it of list) {
    const unitAmount = Math.round(Number(it.price) * 100);
    if (!Number.isFinite(unitAmount) || unitAmount <= 0) {
      return { ok: false, error: `Invalid price for item: ${it.name || it.id}`, code: 'invalid_price' };
    }
    line_items.push({
      quantity: Math.max(1, Math.round(it.qty || 1)),
      price_data: {
        currency: 'eur',
        unit_amount: unitAmount,
        product_data: { name: it.nameEn || it.name || it.id || 'Item' },
      },
    });
  }

  const subtotal = list.reduce((sum, it) => {
    return sum + Number(it.price) * Math.max(1, Math.round(it.qty || 1));
  }, 0);

  const ship = shippingFor.compute(c, subtotal);
  if (ship.pending) {
    return { ok: false, error: 'Unable to determine shipping zone for this country', code: 'unknown_country' };
  }

  if (ship.charged > 0) {
    line_items.push({
      quantity: 1,
      price_data: {
        currency: 'eur',
        unit_amount: Math.round(ship.charged * 100),
        product_data: { name: `Shipping — ${ship.label_en}` },
      },
    });
  }

  return { ok: true, line_items, subtotal, ship };
}

module.exports = { buildOrder };
