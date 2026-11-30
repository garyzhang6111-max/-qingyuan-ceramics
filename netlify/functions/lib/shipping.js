// 运费计算（纯函数，无副作用、无网络、无 Stripe 依赖）
// 价格表来自 data/shipping-rates.json —— 改价改表，不改这段代码。
const TABLE = require('../../../data/shipping-rates.json');

function zoneFor(country) {
  const c = String(country || '').trim().toUpperCase();
  if (!c) return null;
  for (const zone of Object.keys(TABLE.zone_countries)) {
    if (TABLE.zone_countries[zone].indexOf(c) > -1) return zone;
  }
  // 表里没列的国家一律按非欧盟处理（保守：收全额运费）
  return 'NON_EU';
}

/**
 * @param {string} country ISO-3166 两位代码（移动端可能传 OTHER）
 * @param {number} subtotal 商品小计（不含运费），单位欧元
 * @returns {{zone:string|null,label_en:string,label_zh:string,amount:number,
 *           free_threshold:number|null,free:boolean,charged:number,pending:boolean}}
 */
function compute(country, subtotal) {
  const zone = zoneFor(country);
  if (!zone) {
    return {
      zone: null, label_en: '', label_zh: '', amount: 0,
      free_threshold: null, free: false, charged: 0, pending: true,
    };
  }
  const z = TABLE.zones[zone];
  const sub = Number(subtotal) || 0;
  const threshold = (z.free_threshold === null || z.free_threshold === undefined) ? null : Number(z.free_threshold);
  const free = threshold !== null && sub >= threshold;
  const charged = free ? 0 : Number(z.amount);
  return {
    zone: zone,
    label_en: z.label_en,
    label_zh: z.label_zh,
    amount: Number(z.amount),
    free_threshold: threshold,
    free: free,
    charged: Number(charged.toFixed(2)),
    pending: false,
  };
}

module.exports = { compute, zoneFor, TABLE };
