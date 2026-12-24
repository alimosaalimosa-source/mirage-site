// app.js — كل الصفحات: القائمة، اللغة، الإعدادات والأسعار والصور القادمة من الشيت.
(function () {
  'use strict';
  var MS = window.MS, $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function session(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { return null; } }
  MS.session = session; MS.$ = $; MS.$$ = $$;

  MS.fill = function (s, o) { return String(s).replace(/\{(\w+)\}/g, function (m, k) { return o && o[k] != null ? o[k] : m; }); };
  MS.plural = function (forms, n) { return MS.fill(forms[new Intl.PluralRules(MS.lang).select(n)] || forms.other, { n: n }); };
  MS.money = function (n, cur) {
    var c = !cur || cur === 'EGP' ? MS.t.currency : cur;
    return Number(n).toLocaleString(MS.locale) + '\u00a0' + c;
  };
  MS.api = function (params, body, ms) {
    var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, ms || 25000);
    var url = window.MS_API + (body ? '' : '?' + new URLSearchParams(params));
    // text/plain يتجنب طلب preflight الذي لا يدعمه Apps Script
    return fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: ctl.signal } : { signal: ctl.signal })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .finally(function () { clearTimeout(timer); });
  };
  var KEY = 'ms_init', AGE = 5 * 60e3;
  /** بيانات الموقع. fresh=true يتخطى النسخة المحفوظة (صفحة الحجز). */
  MS.load = function (fresh) {
    if (!window.MS_API) return Promise.reject(new Error('no api'));
    var c = null; try { c = JSON.parse(session(KEY)); } catch (e) { c = null; }
    if (!fresh && c && Date.now() - c.at < AGE) return Promise.resolve(c.d);
    return MS.api({ action: 'init' }).then(function (d) {
      if (!d.ok) throw new Error(d.error);
      session(KEY, JSON.stringify({ at: Date.now(), d: d }));
      return d;
    });
  };
  MS.waLink = function (d, text) { var n = String(d.settings.WhatsApp_Number || '').replace(/\D/g, ''); return n ? 'https://wa.me/' + n + '?text=' + encodeURIComponent(text) : ''; };

  function show(el, href, text) { el.hidden = false; el.href = href; if (text) el.textContent = text; if (/^https/.test(href)) { el.target = '_blank'; el.rel = 'noopener'; } }
  function hideSoon(k) { $$('[data-soon="' + k + '"]').forEach(function (e) { e.hidden = true; }); }
  MS.apply = function (d) {
    var s = d.settings, wa = MS.waLink(d, MS.t.waHello);
    $('#demo').hidden = !d.demo; $('#closed').hidden = d.open;
    if (wa) { $$('[data-wa]').forEach(function (a) { show(a, wa); }); hideSoon('WhatsApp_Number'); }
    var tel = String(s.Contact_Phone || '').replace(/[^\d+]/g, '');
    if (tel) { $$('[data-phone]').forEach(function (a) { show(a, 'tel:' + tel, s.Contact_Phone); }); hideSoon('Contact_Phone'); }
    ['Facebook_URL', 'Instagram_URL'].forEach(function (k) {
      if (!/^https:\/\//.test(s[k] || '')) return;
      $$('[data-link="' + k + '"]').forEach(function (a) { show(a, s[k]); }); $$('[data-has="' + k + '"]').forEach(function (e) { e.hidden = false; }); hideSoon(k);
    });
    d.types.forEach(function (t) {
      $$('[data-price="' + t.type + '"]').forEach(function (p) {
        $('.amount', p).textContent = t.price ? MS.money(t.price, s.Currency) : MS.common.priceSoon; $('.per', p).hidden = !t.price;
      });
      if (t.maxGuests) $$('[data-cap="' + t.type + '"]').forEach(function (e) { e.hidden = false; $('span', e).textContent = MS.fill(MS.common.upTo, { n: t.maxGuests }); });
      if (t.images.length) realPhotos(t);
    });
  };
  /** صور الوحدات الفعلية من الشيت تحل محل الصور التوضيحية. رابط معطل يبقي الصورة التوضيحية. */
  function realPhotos(t) {
    $$('[data-photo="' + t.type + '"]').forEach(function (box) {
      var test = new Image();
      test.onload = function () {
        var img = $('img', box); img.removeAttribute('srcset'); img.src = t.images[0];
        var tag = $('.tag', box); if (tag) tag.remove();
        $$('[data-illustrative="' + t.type + '"]').forEach(function (e) { e.hidden = true; });
        var gal = $('[data-gallery="' + t.type + '"]');
        if (gal && t.images.length > 1) {
          gal.textContent = '';
          t.images.forEach(function (u) {
            var b = document.createElement('button'), i = new Image(); b.type = 'button'; i.alt = MS.types[t.type]; i.loading = 'lazy'; i.src = u; b.appendChild(i);
            i.onerror = function () { b.remove(); }; b.onclick = function () { img.src = u; }; gal.appendChild(b);
          });
        }
      };
      test.src = t.images[0];
    });
  }

  // القائمة واللغة
  var menu = $('#menu'), nav = $('#nav');
  menu.addEventListener('click', function () { var o = nav.classList.toggle('open'); menu.setAttribute('aria-expanded', o); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav.classList.contains('open')) { nav.classList.remove('open'); menu.setAttribute('aria-expanded', false); menu.focus(); } });
  $$('[data-lang]').forEach(function (a) { a.addEventListener('click', function () { store('ms_lang', a.dataset.lang); if (location.search) a.href += location.search; }); });
  /** الزائر الجديد على الصفحة الرئيسية يذهب للغته المحفوظة، أو للغة الافتراضية المكتوبة في الشيت. */
  function preferLanguage(l) {
    if (MS.page !== 'home' || MS.lang !== 'ar' || !l || l === 'ar' || session('ms_seen')) return;
    var a = $('[data-lang="' + l + '"]'); if (a) { session('ms_seen', '1'); location.replace(a.href + location.search); }
  }
  preferLanguage(store('ms_lang'));

  if (MS.page !== 'booking') {
    MS.ready = MS.load();
    MS.ready.then(function (d) { if (!store('ms_lang')) preferLanguage(d.settings.Default_Language); session('ms_seen', '1'); MS.apply(d); })
      .catch(function (e) { console.warn(e.message); $$('[data-price]').forEach(function (p) { p.hidden = true; }); });
  }
})();

/* عداد الزوار: يسجل فتح الصفحة برقم زائر عشوائي بدون بيانات شخصية. لاستبعاد جهازك افتح الموقع مرة بـ ?notrack=1 (وللرجوع ?notrack=0). */
(function () {
  function hit() {
    try {
      var api = window.MS_API, q = new URLSearchParams(location.search), nt = q.get("notrack"), LS = localStorage;
      if (nt === "1") LS.setItem("visit_off", "1");
      if (nt === "0") LS.removeItem("visit_off");
      if (LS.getItem("visit_off") || navigator.webdriver || !api || !window.fetch || /^(localhost|127\.)/.test(location.hostname)) return;
      var id = LS.getItem("visit_id"), isNew = !id;
      if (isNew) {
        id = Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(12)), function (b) { return ("0" + b.toString(16)).slice(-2); }).join("");
        LS.setItem("visit_id", id);
      }
      var ref = "";
      try { ref = document.referrer ? new URL(document.referrer).hostname : ""; } catch (e) { ref = ""; }
      if (ref === location.hostname) ref = "";
      var src = q.get("src") || q.get("utm_source") || (/facebook|fb\.com/.test(ref) ? "facebook" : /google/.test(ref) ? "google" : ref);
      if (src) sessionStorage.setItem("visit_src", src); else src = sessionStorage.getItem("visit_src") || "";
      var page = location.pathname.replace(/^\/+|\/+$/g, "").replace(/(^|\/)index\.html$|\.html$/, "") || "index";
      var zone = ""; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { zone = ""; }
      fetch(api, { method: "POST", mode: "no-cors", keepalive: true, headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "hit", v: id, p: page, s: src, r: ref, m: /Mobi|Android|iPhone/i.test(navigator.userAgent) ? 1 : 0, n: isNew ? 1 : 0, z: zone, l: navigator.language || "" }) }).catch(function () {});
    } catch (e) { /* العداد لا يعطل الصفحة */ }
  }
  if (document.readyState === "complete") hit(); else window.addEventListener("load", hit);
})();
