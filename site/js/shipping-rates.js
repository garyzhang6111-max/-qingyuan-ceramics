/* 由 scripts/sync_shipping_rates.py 从 data/shipping-rates.json 生成，勿手改。
   改运费：改 data/shipping-rates.json 后重跑该脚本。 */
(function () {
  var TABLE = {
  "version": "v1",
  "updated": "2026-11-30",
  "approved_by": "Gary（经 ceramics-marketing-strategist 下发）",
  "note": "向顾客收取的运费价目表。改价只改这里，代码不用动。金额单位 EUR，null = 不设免运门槛。",
  "currency": "eur",
  "zones": {
    "PT": {
      "label_zh": "葡萄牙境内",
      "label_en": "Portugal",
      "amount": 5.9,
      "free_threshold": 120
    },
    "ES": {
      "label_zh": "西班牙",
      "label_en": "Spain",
      "amount": 8.9,
      "free_threshold": 120
    },
    "EU": {
      "label_zh": "欧盟其他国家",
      "label_en": "Rest of EU",
      "amount": 12.9,
      "free_threshold": 150
    },
    "NON_EU": {
      "label_zh": "非欧盟",
      "label_en": "Outside the EU",
      "amount": 19.9,
      "free_threshold": null
    }
  },
  "zone_countries": {
    "PT": [
      "PT"
    ],
    "ES": [
      "ES"
    ],
    "EU": [
      "AT",
      "BE",
      "BG",
      "HR",
      "CY",
      "CZ",
      "DK",
      "EE",
      "FI",
      "FR",
      "DE",
      "GR",
      "HU",
      "IE",
      "IT",
      "LV",
      "LT",
      "LU",
      "MT",
      "NL",
      "PL",
      "RO",
      "SK",
      "SI",
      "SE"
    ],
    "NON_EU": [
      "GB",
      "CH",
      "NO",
      "IS",
      "LI",
      "MC",
      "US",
      "CA",
      "CN",
      "JP",
      "KR",
      "AU",
      "NZ",
      "SG",
      "HK",
      "TW",
      "MO",
      "OTHER"
    ]
  }
};

  function zoneFor(country) {
    var c = String(country || '').trim().toUpperCase();
    if (!c) return null;
    var zones = Object.keys(TABLE.zone_countries);
    for (var i = 0; i < zones.length; i++) {
      if (TABLE.zone_countries[zones[i]].indexOf(c) > -1) return zones[i];
    }
    return 'NON_EU';
  }

  function compute(country, subtotal) {
    var zone = zoneFor(country);
    if (!zone) return { zone: null, label_en: '', label_zh: '', amount: 0, free_threshold: null, free: false, charged: 0, pending: true };
    var z = TABLE.zones[zone];
    var sub = Number(subtotal) || 0;
    var threshold = (z.free_threshold === null || z.free_threshold === undefined) ? null : Number(z.free_threshold);
    var free = threshold !== null && sub >= threshold;
    return {
      zone: zone, label_en: z.label_en, label_zh: z.label_zh, amount: Number(z.amount),
      free_threshold: threshold, free: free, charged: free ? 0 : Number(z.amount), pending: false
    };
  }

  window.QYShipping = { compute: compute, zoneFor: zoneFor, TABLE: TABLE };
})();
