/* ============================================================
   清原 QINGYUAN · 手机端应用逻辑（改版）
   单页路由：#home / #shop / #craft / #about / #p/<slug>
   数据：js/mobile-data.js（由 gen-mobile-data.py 生成）
   ============================================================ */
(function () {
  'use strict';

  var P = (window.QY_PRODUCTS || []).slice();
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var LANG_KEY = 'qingyuan-lang';
  var CART_KEY = 'qy-cart';
  var ADDR_KEY = 'qy-addr';

  var lang = localStorage.getItem(LANG_KEY) === 'en' ? 'en' : 'zh';
  var cart = readJSON(CART_KEY, []);
  var addrs = readJSON(ADDR_KEY, []);

  var FILTERS = [
    { id: 'all', zh: '全部', en: 'All' },
    { id: 'lamp', zh: '守光灯具', en: 'Lamps' },
    { id: 'tea', zh: '茶器', en: 'Tea' },
    { id: 'vase', zh: '花器', en: 'Vessels' },
    { id: 'mug', zh: '马克杯', en: 'Mugs' },
    { id: 'incense', zh: '香炉', en: 'Incense' },
    { id: 'plate', zh: '茶盘', en: 'Trays' },
    { id: 'sculpture', zh: '摆件', en: 'Sculpture' }
  ];

  var activeFilter = 'all';
  var pendingCat = null;
  var view = $('#view');
  var tabbar = $('#tabbar');

  /* ---------------- 工具 ---------------- */
  function readJSON(k, d) {
    try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; }
  }
  function saveJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function euro(n) {
    n = Number(n) || 0;
    return '€' + (n % 1 === 0 ? n : n.toFixed(2));
  }
  function nameOf(p) { return lang === 'en' ? (p.en || p.zh) : (p.zh || p.en); }
  function catOf(p) { return lang === 'en' ? (p.catEn || p.cat) : p.cat; }
  function byId(id) { for (var i = 0; i < P.length; i++) if (P[i].id === id) return P[i]; return null; }
  function t(zh, en) { return lang === 'en' ? en : zh; }

  var toastEl = $('#toast'), toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('on'); }, 2200);
  }

  /* ---------------- 购物袋 ---------------- */
  function cartCount() {
    return cart.reduce(function (n, l) { return n + l.qty; }, 0);
  }
  function cartTotal() {
    return cart.reduce(function (n, l) {
      var p = byId(l.id);
      return n + (p ? p.price * l.qty : 0);
    }, 0);
  }
  function addToCart(id, qty) {
    var line = null;
    for (var i = 0; i < cart.length; i++) if (cart[i].id === id) line = cart[i];
    if (line) { line.qty = Math.min(9, line.qty + (qty || 1)); }
    else { cart.push({ id: id, qty: Math.min(9, qty || 1) }); }
    saveJSON(CART_KEY, cart);
    syncCartUI();
  }
  function setQty(id, qty) {
    cart = cart.filter(function (l) { return l.id !== id || qty > 0; });
    cart.forEach(function (l) { if (l.id === id) l.qty = Math.max(0, Math.min(9, qty)); });
    cart = cart.filter(function (l) { return l.qty > 0; });
    saveJSON(CART_KEY, cart);
    syncCartUI();
  }
  function syncCartUI() {
    var n = cartCount(), badge = $('#cart-badge');
    badge.textContent = n;
    badge.hidden = n === 0;
    $('#cart-total').textContent = euro(cartTotal());
    $('#pay-total').textContent = euro(cartTotal());
    renderCart();
  }

  function renderCart() {
    var box = $('#cart-body');
    if (!cart.length) {
      box.innerHTML = '<div class="empty">' + t('购物袋还是空的。', 'Your bag is empty.') + '</div>';
      $('#btn-checkout').disabled = true;
      return;
    }
    $('#btn-checkout').disabled = false;
    box.innerHTML = cart.map(function (l) {
      var p = byId(l.id);
      if (!p) return '';
      return '<div class="crow">' +
        '<img src="' + esc(p.thumb) + '" alt="' + esc(nameOf(p)) + '" loading="lazy">' +
        '<div class="mid"><h3>' + esc(nameOf(p)) + '</h3>' +
        '<div class="p">' + euro(p.price * l.qty) + '</div>' +
        '<div class="ops">' +
        '<div class="stepper"><button data-qty="' + esc(l.id) + '" data-d="-1" aria-label="−">−</button>' +
        '<span>' + l.qty + '</span>' +
        '<button data-qty="' + esc(l.id) + '" data-d="1" aria-label="+">+</button></div>' +
        '<button class="rm" data-rm="' + esc(l.id) + '">' + t('移除', 'Remove') + '</button>' +
        '</div></div></div>';
    }).join('');
  }

  /* ---------------- 卡片 ---------------- */
  function cardHTML(p) {
    var sold = !!p.sold;
    return '<a class="card" href="#p/' + esc(p.slug) + '">' +
      '<div class="ph"><img src="' + esc(p.thumb) + '" alt="' + esc(t(p.zh, p.en)) + '" loading="lazy">' +
      (sold ? '<span class="sold">' + t('已售出', 'SOLD') + '</span>' : '') + '</div>' +
      '<div class="meta"><h3>' + esc(nameOf(p)) + '</h3>' +
      '<div class="en">' + esc(lang === 'en' ? p.zh : p.en) + '</div>' +
      '<div class="price">' + euro(p.price) + '</div></div></a>';
  }

  function gridHTML(list) {
    if (!list.length) return '<div class="empty">' + t('没有找到器物。', 'Nothing found.') + '</div>';
    return '<div class="grid">' + list.map(cardHTML).join('') + '</div>';
  }

  function chipsHTML() {
    return '<div class="chips">' + FILTERS.map(function (f) {
      return '<button class="chip' + (f.id === activeFilter ? ' on' : '') + '" data-filter="' + f.id + '">' +
        esc(lang === 'en' ? f.en : f.zh) + '</button>';
    }).join('') + '</div>';
  }

  /* ---------------- 页面 ---------------- */
  function renderHome() {
    var featured = ['vase-moon-jar', 'lamp-jar-speckle', 'master-cup-olive']
      .map(bySlug).filter(Boolean);
    var entry = ['mug-crackle-white', 'tea-matcha-bowl-crackle', 'master-cup-cream']
      .map(bySlug).filter(Boolean);
    var latest = interleave(9);

    view.innerHTML =
      '<section class="hero">' +
      '<img src="assets/photos/featured/home-221.webp" alt="' + t('柴烧陶器 · 暗调侘寂', 'Wood-fired ceramics') + '">' +
      '<div class="hero-in">' +
      '<div class="kicker">Wood-fired · Wabi-sabi</div>' +
      '<h1>' + t('木火之器', 'Fire &amp; Earth') + '</h1>' +
      '<p>' + t('柴窑一次烧成，落灰成釉，火痕为印。每一件只有一件。',
        'One firing, one piece. Ash becomes glaze; the flame leaves its mark.') + '</p>' +
      '<a class="btn solid" href="#shop">' + t('进入窑口', 'Enter the Kiln') + '</a>' +
      '</div></section>' +

      '<section class="sec"><div class="sec-head"><h2>' + t('按器类逛', 'Shop by Kind') + '</h2>' +
      '<span class="count">' + P.length + t(' 件孤品', ' pieces') + '</span></div>' +
      catsHTML() + '</section>' +

      '<section class="sec"><div class="sec-head"><h2>' + t('本期精选', 'This Firing') + '</h2>' +
      '<a class="more" href="#shop">' + t('全部器物 →', 'All works →') + '</a></div>' +
      mosaicHTML(featured) + '</section>' +

      '<section class="sec"><div class="sec-head"><h2>' + t('入门之选', 'Start Here') + '</h2>' +
      '<span class="count">' + t('€38 起', 'from €38') + '</span></div>' +
      entryHTML(entry) + '</section>' +

      '<section class="sec"><div class="sec-head"><h2>' + t('新入窑', 'New from the Kiln') + '</h2>' +
      '<a class="more" href="#shop">' + t('查看全部 →', 'View all →') + '</a></div>' +
      gridHTML(latest) + '</section>' +

      '<section class="why">' +
      '<div class="kicker">Wabi-sabi</div>' +
      '<h2>' + t('为何无法复制', 'Why it cannot be repeated') + '</h2>' +
      reason('壹', t('名师手作', 'Handmade by masters'), t('每件带签名编号，附手写证书。', 'Signed, numbered, with a handwritten certificate.')) +
      reason('贰', t('自然落灰釉', 'Natural ash glaze'), t('木灰落于坯体，1280°C 熔成不可复制的釉面。', 'Wood ash settles on the clay and melts at 1280°C into a glaze that never repeats.')) +
      reason('叁', t('孤品唯一', 'One of a kind'), t('窑位、火势、落灰偶然相遇，世上没有第二件。', 'Kiln position, flame and ash meet by chance — no second piece exists.')) +
      '</section>' +

      '<footer class="foot">' +
      '<div class="b">清原 · QINGYUAN</div>' +
      '<div>' + t('柴烧孤品 · 中国景德镇', 'Wood-fired works · Jingdezhen, China') + '</div>' +
      '<div class="links"><a href="#craft">' + t('工艺', 'Craft') + '</a>' +
      '<a href="#about">' + t('关于', 'About') + '</a>' +
      '<a href="mailto:hello@qingyunchai.com">hello@qingyunchai.com</a>' +
      '<a href="#" id="to-desktop">' + t('桌面版', 'Desktop site') + '</a></div>' +
      '<div style="margin-top:10px;opacity:.7">© ' + new Date().getFullYear() + ' QINGYUAN</div>' +
      '</footer>';

    bindToDesktop();
  }

  /* ---------------- 首页分区数据 ---------------- */
  var CATS = [
    { id: 'lamp', zh: '守光灯具', en: 'Lamps', cover: 'assets/photos/featured/lamp-sphere-vermillion.webp' },
    { id: 'tea', zh: '茶器', en: 'Tea', cover: 'assets/photos/featured/tea-gaiwan-brown.webp' },
    { id: 'vase', zh: '花器', en: 'Vessels', cover: 'assets/photos/featured/vase-olive-crackle.webp' },
    { id: 'mug', zh: '马克杯', en: 'Mugs', cover: 'assets/photos/featured/mug-lava.webp' },
    { id: 'incense', zh: '香器', en: 'Incense', cover: 'assets/photos/featured/incense-tall-brown.webp' },
    { id: 'plate', zh: '茶盘', en: 'Trays', cover: 'assets/photos/product/plate-fire-crackle/plate-fire-crackle-1.jpg' }
  ];

  function bySlug(s) {
    for (var i = 0; i < P.length; i++) if (P[i].slug === s) return P[i];
    return null;
  }

  function countOf(id) {
    return P.filter(function (p) { return p.filter === id; }).length;
  }

  /* 跨品类交错取货：相邻两张不会是同一类，网格一眼看出品类多 */
  function interleave(n) {
    var buckets = {}, order = [];
    P.forEach(function (p) {
      if (!buckets[p.filter]) { buckets[p.filter] = []; order.push(p.filter); }
      buckets[p.filter].push(p);
    });
    var out = [], i = 0;
    while (out.length < n) {
      var added = false;
      for (var k = 0; k < order.length && out.length < n; k++) {
        var b = buckets[order[(k + i) % order.length]];
        if (b && b.length) { out.push(b.shift()); added = true; }
      }
      i++;
      if (!added) break;
    }
    return out;
  }

  function catsHTML() {
    return '<div class="cats">' + CATS.map(function (c) {
      return '<a class="cat" href="#shop" data-cat="' + c.id + '">' +
        '<img src="' + esc(c.cover) + '" alt="' + esc(lang === 'en' ? c.en : c.zh) + '" loading="lazy">' +
        '<span class="lbl"><b>' + esc(lang === 'en' ? c.en : c.zh) + '</b>' +
        '<i>' + countOf(c.id) + '</i></span></a>';
    }).join('') + '</div>';
  }

  function entryHTML(list) {
    if (!list.length) return '';
    return '<div class="entry">' + list.map(function (p) {
      return '<a href="#p/' + esc(p.slug) + '">' +
        '<div class="ph"><img src="' + esc(p.thumb) + '" alt="' + esc(nameOf(p)) + '" loading="lazy"></div>' +
        '<h3>' + esc(nameOf(p)) + '</h3>' +
        '<div class="price">' + euro(p.price) + '</div></a>';
    }).join('') + '</div>';
  }

  /* 首页精选：一大两小的编辑式排版，替代原先的横滑 */
  function mosaicHTML(list) {
    if (!list.length) return '';
    var big = list[0], rest = list.slice(1, 3);
    var html = '<div class="mosaic"><a class="mfeat" href="#p/' + esc(big.slug) + '">' +
      '<img src="' + esc(big.imgs && big.imgs[1] ? big.imgs[1] : big.thumb) + '" alt="' + esc(nameOf(big)) + '">' +
      '<div class="txt"><div class="no">NO. 壹 · ' + esc(catOf(big)) + '</div>' +
      '<h3>' + esc(nameOf(big)) + '</h3>' +
      '<div class="en">' + esc(lang === 'en' ? big.zh : big.en) + '</div>' +
      '<div class="row"><span class="price">' + euro(big.price) + '</span>' +
      '<span class="cta">' + t('观看细节', 'View piece') + '</span></div></div></a>';
    html += rest.map(function (p) {
      return '<a class="mcard" href="#p/' + esc(p.slug) + '">' +
        '<img src="' + esc(p.thumb) + '" alt="' + esc(nameOf(p)) + '" loading="lazy">' +
        '<div class="txt"><h3>' + esc(nameOf(p)) + '</h3>' +
        '<div class="price">' + euro(p.price) + '</div></div></a>';
    }).join('');
    return html + '</div>';
  }

  function reason(num, h, p) {
    return '<div class="reason"><div class="num">' + num + '</div>' +
      '<div><h3>' + esc(h) + '</h3><p>' + esc(p) + '</p></div></div>';
  }

  function renderShop() {
    var list = activeFilter === 'all' ? P : P.filter(function (p) { return p.filter === activeFilter; });
    var f = FILTERS.filter(function (x) { return x.id === activeFilter; })[0];
    view.innerHTML =
      '<section class="pg-hero"><div class="kicker">' + t('全部器物', 'The Collection') + '</div>' +
      '<h1>' + esc(lang === 'en' ? f.en : f.zh) + '</h1>' +
      '<p style="color:#cfc3ad;font-size:.8rem;margin-top:6px">' +
      t('共 ' + list.length + ' 件，售出即无。', list.length + ' pieces · once sold, gone forever.') + '</p></section>' +
      chipsHTML() +
      '<section class="sec" style="padding-top:18px">' + gridHTML(list) + '</section>' +
      '<div class="pad-tab"></div>';
  }

  function renderCraft() {
    view.innerHTML =
      '<section class="pg-hero"><div class="kicker">Craft</div><h1>' + t('柴烧', 'Wood Firing') + '</h1></section>' +
      '<article class="body-txt">' +
      '<h2>' + t('一窑三日', 'Three days, one kiln') + '</h2>' +
      '<p>' + t('柴窑以松柴为燃料，升温三日，投柴量间隔全凭经验。窑内温差可达数百度，同批器物各得其所。',
        'A wood kiln burns pine for three days. Temperature varies by hundreds of degrees inside, so no two positions fire alike.') + '</p>' +
      '<h2>' + t('落灰成釉', 'Ash becomes glaze') + '</h2>' +
      '<p>' + t('木灰随气流落在坯体上，高温熔融，形成玻璃质釉面。厚薄、流向、结晶，皆不可控，也不可复制。',
        'Wood ash lands on the clay and melts into a glassy glaze. Its thickness, flow and crystals cannot be controlled or repeated.') + '</p>' +
      '<h2>' + t('火痕为印', 'The fire line') + '</h2>' +
      '<p>' + t('火焰掠过的一侧留下火痕与色阶，是柴烧特有的记认，也是每件作品的身世。',
        'Where flame passed, it leaves a fire line and a gradient of colour — the signature of wood firing, and each piece\'s own record.') + '</p>' +
      '<a class="btn dark" href="#shop" style="margin-top:8px">' + t('看看这一窑', 'See this firing') + '</a>' +
      '</article><div class="pad-tab"></div>';
  }

  function renderAbout() {
    view.innerHTML =
      '<section class="pg-hero"><div class="kicker">About</div><h1>' + t('关于清原', 'About QINGYUAN') + '</h1></section>' +
      '<article class="body-txt">' +
      '<p>' + t('清原是一个柴烧陶瓷工作室，主理人长年在景德镇做器。不做量产，只做孤品：一窑出多少就多少，卖完即止。',
        'QINGYUAN is a wood-firing studio in Jingdezhen. No mass production — only one-off pieces, as many as a firing yields.') + '</p>' +
      '<h2>' + t('我们相信', 'What we believe') + '</h2>' +
      '<p>' + t('器物的价值不在完美，而在不可重复。手痕、歪斜、火痕，都是它活过的证据。',
        'A piece is valuable not for being perfect but for being unrepeatable. Hand marks, slight lean, fire lines — evidence that it lived through fire.') + '</p>' +
      '<h2>' + t('购买与配送', 'Orders & shipping') + '</h2>' +
      '<p>' + t('下单后由 Stripe 安全支付，通常 3–5 个工作日内发出。孤品售出后不再补货。',
        'Payment is handled by Stripe. Orders ship within 3–5 business days. Sold pieces are never re-listed.') + '</p>' +
      '<p>' + t('任何问题：', 'Anything at all: ') + '<a href="mailto:hello@qingyunchai.com" style="color:var(--accent)">hello@qingyunchai.com</a></p>' +
      '</article><div class="pad-tab"></div>';
  }

  function renderDetail(p) {
    var imgs = (p.imgs && p.imgs.length ? p.imgs : [p.thumb]);
    var related = P.filter(function (x) { return x.filter === p.filter && x.id !== p.id; }).slice(0, 4);
    view.innerHTML =
      '<section class="gallery"><div class="gtrack" id="gtrack">' +
      imgs.map(function (src, i) {
        return '<img src="' + esc(src) + '" alt="' + esc(t(p.zh, p.en)) + ' ' + (i + 1) + '" loading="' + (i ? 'lazy' : 'eager') + '">';
      }).join('') + '</div>' +
      (imgs.length > 1 ? '<div class="dots" id="dots">' + imgs.map(function (_, i) {
        return '<i' + (i === 0 ? ' class="on"' : '') + '></i>';
      }).join('') + '</div>' : '') + '</section>' +

      '<section class="det">' +
      '<div class="cat">' + esc(catOf(p)) + '</div>' +
      '<h1>' + esc(nameOf(p)) + '</h1>' +
      '<div class="en">' + esc(lang === 'en' ? p.zh : p.en) + '</div>' +
      '<div class="price">' + euro(p.price) + '</div>' +
      '<div class="stock">' + esc(p.avail || t('孤品一件', 'One of a kind')) + '</div>' +
      '<p class="desc">' + esc(lang === 'en' ? p.descEn : p.descZh) + '</p>' +
      '<dl class="spec">' +
      '<div><dt>' + t('工艺', 'Technique') + '</dt><dd>' + t('柴烧 · 落灰釉', 'Wood-fired · ash glaze') + '</dd></div>' +
      '<div><dt>' + t('产地', 'Origin') + '</dt><dd>' + t('景德镇', 'Jingdezhen, CN') + '</dd></div>' +
      '<div><dt>' + t('数量', 'Quantity') + '</dt><dd>' + t('孤品一件', 'One only') + '</dd></div>' +
      '<div><dt>' + t('证书', 'Certificate') + '</dt><dd>' + t('手写编号', 'Handwritten, numbered') + '</dd></div>' +
      '</dl></section>' +

      (related.length ? '<section class="xref"><h2>' + t('同类器物', 'More like this') + '</h2>' +
        gridHTML(related) + '</section>' : '') +
      '<div class="det-tail"></div>' +

      '<div class="actionbar">' +
      '<button class="btn dark" id="btn-add">' + t('加入购物袋', 'Add to bag') + '</button>' +
      '<button class="btn solid" id="btn-buy">' + t('立即购买', 'Buy now') + '</button>' +
      '</div>';

    $('#btn-add').addEventListener('click', function () {
      addToCart(p.id, 1);
      toast(t('已加入购物袋', 'Added to your bag'));
    });
    $('#btn-buy').addEventListener('click', function () {
      addToCart(p.id, 1);
      openCheckout();
    });

    var track = $('#gtrack'), dots = $('#dots');
    if (track && dots) {
      track.addEventListener('scroll', function () {
        var i = Math.round(track.scrollLeft / track.clientWidth);
        $$('i', dots).forEach(function (d, n) { d.classList.toggle('on', n === i); });
      }, { passive: true });
    }
  }

  function renderSearch(q) {
    var res = $('#search-res');
    q = (q || '').trim().toLowerCase();
    if (!q) { res.innerHTML = '<div class="empty">' + t('输入关键词，例如「台灯」或「gaiwan」。', 'Type a keyword, e.g. “lamp” or “gaiwan”.') + '</div>'; return; }
    var list = P.filter(function (p) {
      return (p.zh + ' ' + p.en + ' ' + p.cat + ' ' + p.catEn + ' ' + p.filter).toLowerCase().indexOf(q) > -1;
    });
    res.innerHTML = list.length ? gridHTML(list) : '<div class="empty">' + t('没有找到，换个词试试。', 'Nothing found — try another word.') + '</div>';
  }

  /* ---------------- 路由 ---------------- */
  function route() {
    var h = (location.hash || '#home').replace(/^#/, '');
    closeSheets();
    // 非首页显示返回箭头（回到上一屏）
    var backBtn = $('#btn-back');
    backBtn.hidden = h === 'home' || h === '';
    backBtn.onclick = function () {
      if (history.length > 1) history.back();
      else location.hash = '#shop';
    };
    var m = /^p\/(.+)$/.exec(h);
    tabbar.hidden = false;

    if (m) {
      var p = null;
      for (var i = 0; i < P.length; i++) if (P[i].slug === m[1] || P[i].id === m[1]) p = P[i];
      if (p) { renderDetail(p); tabbar.hidden = true; window.scrollTo(0, 0); return; }
      location.replace('#shop'); return;
    }
    if (h === 'shop') {
      if (pendingCat) { activeFilter = pendingCat; pendingCat = null; }
      else { activeFilter = 'all'; }
      renderShop();
    } else if (h === 'craft') {
      renderCraft();
    } else if (h === 'about') {
      renderAbout();
    } else {
      renderHome();
    }
    setTab(h === 'craft' ? 'craft' : h === 'about' ? 'about' : h === 'shop' ? 'shop' : 'home');
    window.scrollTo(0, 0);
  }

  function setTab(name) {
    $$('a', tabbar).forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-go') === name); });
  }

  /* ---------------- 抽屉 ---------------- */
  function openSheet(id) {
    closeSheets();
    $('#mask').classList.add('on');
    var s = $(id);
    s.classList.add('on');
    s.setAttribute('aria-hidden', 'false');
  }
  function closeSheets() {
    $('#mask').classList.remove('on');
    $$('.sheet').forEach(function (s) { s.classList.remove('on'); s.setAttribute('aria-hidden', 'true'); });
  }

  function openCheckout() {
    if (!cart.length) { toast(t('购物袋是空的', 'Your bag is empty')); return; }
    renderAddrList();
    $('#pay-total').textContent = euro(cartTotal());
    openSheet('#sheet-checkout');
  }

  function renderAddrList() {
    var box = $('#addr-list');
    if (!addrs.length) { box.hidden = true; box.innerHTML = ''; return; }
    box.hidden = false;
    box.innerHTML = addrs.map(function (a, i) {
      return '<button class="addr-pick" data-addr="' + i + '">' +
        esc(a.name) + ' · ' + esc(a.city) + '<br><span style="opacity:.7">' + esc(a.addr) + '</span></button>';
    }).join('');
  }

  function fillAddr(a) {
    $('#f-name').value = a.name || '';
    $('#f-email').value = a.email || '';
    $('#f-phone').value = a.phone || '';
    $('#f-addr').value = a.addr || '';
    $('#f-city').value = a.city || '';
    $('#f-postal').value = a.postal || '';
    $('#f-country').value = a.country || 'FR';
  }

  function readForm() {
    return {
      name: $('#f-name').value.trim(),
      email: $('#f-email').value.trim(),
      phone: $('#f-phone').value.trim(),
      addr: $('#f-addr').value.trim(),
      city: $('#f-city').value.trim(),
      postal: $('#f-postal').value.trim(),
      country: $('#f-country').value
    };
  }

  /* ---------------- 支付 ---------------- */
  function pay() {
    var f = readForm();
    if (!f.name || !f.addr || !f.city) { toast(t('请填写收货人、地址和城市', 'Name, address and city are required')); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email)) { toast(t('请填写有效邮箱', 'Please enter a valid email')); return; }
    if ($('#f-save').checked) {
      addrs = addrs.filter(function (a) { return !(a.name === f.name && a.addr === f.addr); });
      addrs.unshift(f);
      addrs = addrs.slice(0, 5);
      saveJSON(ADDR_KEY, addrs);
    }
    var btn = $('#btn-pay');
    btn.disabled = true;
    btn.textContent = t('正在跳转…', 'Redirecting…');

    var payload = {
      items: cart.map(function (l) {
        var p = byId(l.id);
        return { id: l.id, name: p ? p.zh : l.id, nameEn: p ? p.en : l.id, price: p ? p.price : 0, qty: l.qty };
      }),
      // 服务端要靠国家算运费，缺国家会被拒（400 missing_country）
      email: f.email,
      shipping: {
        name: f.name,
        phone: f.phone,
        country: f.country,
        line1: f.addr,
        line2: '',
        city: f.city,
        postal: f.postal
      },
      origin: location.origin,
      returnPath: '/mobile.html'
    };

    fetch('/.netlify/functions/create-checkout-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.url) { location.href = d.url; return; }
      throw new Error((d && d.error) || 'checkout failed');
    }).catch(function (err) {
      btn.disabled = false;
      btn.textContent = t('前往支付', 'Pay with Stripe');
      toast(t('下单失败：', 'Checkout failed: ') + (err && err.message ? err.message : ''));
    });
  }

  /* ---------------- 语言 ---------------- */
  function applyLang() {
    document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
    $$('[data-zh]').forEach(function (el) {
      var v = lang === 'en' ? el.getAttribute('data-en') : el.getAttribute('data-zh');
      if (v != null) el.textContent = v;
    });
    $$('[data-ph-zh]').forEach(function (el) {
      el.setAttribute('placeholder', lang === 'en' ? el.getAttribute('data-ph-en') : el.getAttribute('data-ph-zh'));
    });
    $('#btn-lang').textContent = lang === 'en' ? '中' : 'EN';
    document.title = lang === 'en' ? 'QINGYUAN · Wood-Fired Ceramics' : '清原 · 柴烧孤品';
    localStorage.setItem(LANG_KEY, lang);
  }

  /* ---------------- 事件 ---------------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-go],[data-filter],[data-cat],[data-qty],[data-rm],[data-addr],[data-close]') : null;
    if (!el) return;

    if (el.hasAttribute('data-close')) { closeSheets(); return; }
    if (el.hasAttribute('data-cat')) {
      pendingCat = el.getAttribute('data-cat');
      if (location.hash === '#shop') { route(); }
      return;
    }
    if (el.hasAttribute('data-filter')) {
      activeFilter = el.getAttribute('data-filter');
      renderShop();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (el.hasAttribute('data-qty')) {
      var id = el.getAttribute('data-qty'), d = Number(el.getAttribute('data-d'));
      var cur = 0;
      cart.forEach(function (l) { if (l.id === id) cur = l.qty; });
      setQty(id, cur + d);
      return;
    }
    if (el.hasAttribute('data-rm')) {
      setQty(el.getAttribute('data-rm'), 0);
      toast(t('已移除', 'Removed'));
      return;
    }
    if (el.hasAttribute('data-addr')) {
      var a = addrs[Number(el.getAttribute('data-addr'))];
      if (a) { fillAddr(a); toast(t('已填入常用地址', 'Address filled in')); }
      return;
    }
  });

  $('#mask').addEventListener('click', closeSheets);
  $('#btn-cart').addEventListener('click', function () { syncCartUI(); openSheet('#sheet-cart'); });
  $('#btn-checkout').addEventListener('click', openCheckout);
  $('#btn-pay').addEventListener('click', pay);

  $('#btn-search').addEventListener('click', function () {
    openSheet('#sheet-search');
    renderSearch('');
    setTimeout(function () { $('#q').focus(); }, 260);
  });
  $('#q').addEventListener('input', function (e) { renderSearch(e.target.value); });

  $('#btn-lang').addEventListener('click', function () {
    lang = lang === 'en' ? 'zh' : 'en';
    applyLang();
    route();
  });

  window.addEventListener('hashchange', route);

  function bindToDesktop() {
    var el = $('#to-desktop');
    if (!el) return;
    el.addEventListener('click', function (ev) {
      ev.preventDefault();
      try { localStorage.setItem('qy-desktop', '1'); } catch (e) {}
      location.href = '/index.html';
    });
  }

  /* ---------------- 启动 ---------------- */
  applyLang();
  syncCartUI();
  route();

  // Stripe 返回
  if (/[?&]payment=success/.test(location.search)) {
    cart = [];
    saveJSON(CART_KEY, cart);
    syncCartUI();
    setTimeout(function () { toast(t('支付成功，感谢收藏。', 'Payment received — thank you.')); }, 400);
    history.replaceState(null, '', location.pathname + '#home');
  }
})();
