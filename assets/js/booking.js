// booking.js — النوع ← التاريخ ← السعر ← البيانات ← الإرسال. القرار النهائي دائماً للخادم.
(function () {
  'use strict';
  var MS = window.MS, $ = MS.$, $$ = MS.$$, T = MS.t, DAY = 864e5;
  var data = null, st = { type: '', a: null, b: null, adults: 2, children: 0 }, month = 0, quote = null, quoteNo = 0, opened = Date.now(), sending = false;
  var form = $('#form'), DRAFT = 'ms_draft';

  // التواريخ هنا رقم يوم من بداية التقويم (data.start = 0)
  function base() { return Date.parse(data.start + 'T00:00:00Z'); }
  function toDate(i) { return new Date(base() + i * DAY); }
  function iso(i) { return toDate(i).toISOString().slice(0, 10); }
  function fmt(d, o) { o.timeZone = 'UTC'; return new Intl.DateTimeFormat(MS.locale, o).format(d); }
  function nice(i) { return fmt(toDate(i), { weekday: 'short', day: 'numeric', month: 'long' }); }
  function niceIso(s) { return fmt(new Date(s + 'T00:00:00Z'), { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }); }
  function nights(n) { return MS.plural(T.nights, n); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  function cal() { return data.calendar[st.type]; }
  function canStart(i) { var c = cal(); return i >= 0 && i < data.days && c.price[i] > 0 && c.stay[i] >= data.minStay; }
  function canEnd(i) { var n = i - st.a; return n >= data.minStay && n <= cal().stay[st.a]; }

  function save() {
    var o = { type: st.type, adults: st.adults, children: st.children, same: $('#same').checked };
    if (st.a != null) o.a = iso(st.a); if (st.b != null) o.b = iso(st.b);
    ['name', 'phone', 'whatsapp', 'notes'].forEach(function (k) { o[k] = $('#' + k).value; });
    MS.session(DRAFT, JSON.stringify(o));
  }
  function restore() {
    var o = null; try { o = JSON.parse(MS.session(DRAFT)); } catch (e) { o = null; }
    o = o || {};
    ['name', 'phone', 'whatsapp', 'notes'].forEach(function (k) { if (o[k]) $('#' + k).value = o[k]; });
    if (o.same === false) { $('#same').checked = false; $('#waBox').hidden = false; }
    st.adults = o.adults || 2; st.children = o.children || 0;
    var want = new URLSearchParams(location.search).get('type');
    st.type = MS.types[want] ? want : MS.types[o.type] ? o.type : '';
    if (st.type && o.type === st.type && o.a) {
      var a = Math.round((Date.parse(o.a) - base()) / DAY), b = o.b ? Math.round((Date.parse(o.b) - base()) / DAY) : null;
      if (canStart(a)) { st.a = a; if (b != null && canEnd(b)) st.b = b; }
    }
  }

  // ---------- التقويم
  function monthStart(m) { var d = toDate(0); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + m, 1)); }
  function lastMonth() { var a = toDate(0), b = toDate(data.days - 1); return (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth(); }
  function drawMonth(m) {
    var first = monthStart(m), y = first.getUTCFullYear(), mo = first.getUTCMonth(), len = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
    var box = el('div', 'month'), grid = el('div', 'grid'), any = false;
    box.appendChild(el('h3', '', fmt(first, { month: 'long', year: 'numeric' })));
    for (var w = 0; w < 7; w++) grid.appendChild(el('span', 'wd', fmt(new Date(Date.UTC(2023, 0, 1 + MS.weekStart + w)), { weekday: MS.lang === 'ar' ? 'long' : 'short' }).replace(/^ال/, '')));
    var pad = (first.getUTCDay() - MS.weekStart + 7) % 7;
    for (w = 0; w < pad; w++) grid.appendChild(el('span'));
    for (var d = 1; d <= len; d++) {
      var i = Math.round((Date.UTC(y, mo, d) - base()) / DAY), b = el('button', 'day', d); b.type = 'button'; b.dataset.i = i;
      var inside = i >= 0 && i < data.days, start = !!st.type && canStart(i), end = !!st.type && st.a != null && st.b == null && canEnd(i), state;
      if (start) any = true;
      if (!inside && !end) state = 'past';
      else if (st.type && inside && cal().free[i] === 0) state = 'full';
      else state = start || end ? 'free' : 'na';
      b.classList.add(state);
      if (end) b.classList.add('end');
      if (!start && !end) b.disabled = true;
      if (i === st.a || i === st.b) { b.classList.add('pick', i === st.a ? 'a' : 'b'); if (st.b == null) b.classList.add('solo'); b.setAttribute('aria-pressed', 'true'); }
      else if (st.b != null && i > st.a && i < st.b) b.classList.add('mid');
      b.setAttribute('aria-label', fmt(new Date(Date.UTC(y, mo, d)), { day: 'numeric', month: 'long', year: 'numeric' }) + ', ' + (state === 'full' && !end ? T.dayFull : start || end ? T.dayFree : T.dayNa));
      grid.appendChild(b);
    }
    box.appendChild(grid); box.dataset.any = any ? 1 : '';
    return box;
  }
  function drawCal() {
    var c = $('#cal'), max = lastMonth(), two = window.matchMedia('(min-width:760px)').matches, focus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.i : null;
    c.textContent = ''; c.classList.toggle('off', !st.type);
    var m1 = drawMonth(month); c.appendChild(m1);
    if (two && month < max) c.appendChild(drawMonth(month + 1));
    if (st.type && !m1.dataset.any && c.children.length === 1) c.appendChild(el('p', 'hint', T.allFull));
    $('#prev').disabled = month <= 0; $('#next').disabled = month + (two ? 1 : 0) >= max;
    $('#clear').hidden = st.a == null;
    if (focus != null) { var f = $('.day[data-i="' + focus + '"]', c); if (f) f.focus({ preventScroll: true }); }
  }
  function hint(extra) {
    var h = !st.type ? T.pickType : st.a == null ? T.pickIn : st.b == null ? T.pickOut : '';
    if (st.type && st.b == null && data.minStay > 1) h += ' ' + MS.fill(T.minStay, { nights: nights(data.minStay) });
    $('#hint').textContent = (extra ? extra + ' ' : '') + h;
    $('#hint').classList.toggle('warn', !!extra);
  }
  function pick(i) {
    var note = '';
    if (st.a != null && st.b == null && canEnd(i)) st.b = i;
    else {
      if (st.a != null && st.b == null && i > st.a) note = MS.fill(T.restart, { date: nice(i) });
      st.a = i; st.b = null;
    }
    changed(note);
  }
  function changed(note) { quote = null; message(''); drawCal(); hint(note); drawSum(); save(); if (st.b != null) getQuote(); }

  // ---------- السعر
  function price() {
    if (st.b == null) return null;
    var n = st.b - st.a, p = quote ? quote.dailyPrice : cal().price[st.a];
    return { n: n, p: p, total: Math.round(p * n * 100) / 100 };
  }
  function cap() { if (quote) return quote.maxGuests; var t = data.types.filter(function (x) { return x.type === st.type; })[0]; return t && t.maxGuests || 1; }
  function getQuote() {
    var no = ++quoteNo;
    MS.api({ action: 'quote', type: st.type, checkIn: iso(st.a), checkOut: iso(st.b), guests: 1 }).then(function (q) {
      if (no !== quoteNo || sending) return;
      if (q.ok) { quote = q; drawSum(); } else if (q.error === 'NOT_AVAILABLE') lost(q.error);
    }).catch(function (e) { console.warn(e.message); }); // العرض للعلم فقط، والخادم يعيد الفحص عند الإرسال
  }
  function line(dl, k, v, cls) { var d = el('div', cls); d.appendChild(el('dt', '', k)); d.appendChild(el('dd', '', v)); dl.appendChild(d); }
  function drawSum() {
    var s = $('#sum'), p = price(), cur = data.settings.Currency;
    s.hidden = $('#s4').hidden = $('#bar').hidden = !p; s.textContent = '';
    if (!p) return;
    s.appendChild(el('h2', '', MS.types[st.type]));
    var dl = el('dl');
    line(dl, T.checkIn, nice(st.a)); line(dl, T.checkOut, nice(st.b)); line(dl, T.daily, MS.money(p.p, cur)); line(dl, T.nightsLabel, String(p.n)); line(dl, T.total, MS.money(p.total, cur), 'total');
    s.appendChild(dl);
    if (quote) s.appendChild(el('p', 'left', MS.plural(T.left, quote.available)));
    $('#barText').textContent = ''; $('#barText').appendChild(el('b', '', MS.money(p.total, cur))); $('#barText').appendChild(el('span', '', nights(p.n)));
    guests();
  }
  function guests() {
    var c = cap();
    $('#cap').textContent = MS.fill(T.maxGuests, { n: c });
    $('#adults').textContent = st.adults; $('#children').textContent = st.children;
    $$('[data-step]').forEach(function (b) { var k = b.dataset.step; b.disabled = b.dataset.by === '1' ? st.adults + st.children >= c : st[k] <= (k === 'adults' ? 1 : 0); });
    $('#e-guests').textContent = st.adults + st.children > c ? T.err.guests : '';
  }

  // ---------- البيانات والإرسال
  function fieldError(k, bad) { $('#e-' + k).textContent = bad ? T.err[k] : ''; $('#' + k).setAttribute('aria-invalid', !!bad); return bad; }
  function badName() { var v = $('#name').value.trim(); return v.length < 3 || !/[^\d\s!-@\[-`{-~]/.test(v); }
  function badPhone(k) { return !normalizePhone($('#' + k).value); }
  function message(t, busy) { var m = $('#formMsg'); m.textContent = t; m.hidden = !t; m.classList.toggle('busy', !!busy); }
  function errText(r) {
    return MS.fill(T.err[r.error] || T.loadError, { max: r.max, total: r.total != null ? MS.money(r.total, data.settings.Currency) : '', nights: r.min || r.max ? nights(r.min || r.max) : '' });
  }
  function payload() {
    var phone = $('#phone').value;
    return { action: 'book', type: st.type, checkIn: iso(st.a), checkOut: iso(st.b), name: $('#name').value.trim(), phone: phone, whatsapp: $('#same').checked ? phone : $('#whatsapp').value, adults: st.adults, children: st.children, notes: $('#notes').value.trim(), lang: MS.lang, website: $('#website').value };
  }
  /** نفس البيانات = نفس المعرّف، حتى بعد تحديث الصفحة؛ فإعادة الإرسال لا تنشئ حجزاً ثانياً. */
  function requestId(p) {
    var sig = JSON.stringify(Object.assign({}, p, { lang: '' })), o = null;
    try { o = JSON.parse(MS.session('ms_req')); } catch (e) { o = null; }
    if (!o || o.sig !== sig) {
      var r = new Uint32Array(4); crypto.getRandomValues(r);
      o = { sig: sig, id: 'r-' + [].map.call(r, function (x) { return ('0000000' + x.toString(16)).slice(-8); }).join('') };
      MS.session('ms_req', JSON.stringify(o));
    }
    return o.id;
  }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function send(body, tries) {
    return MS.api(null, body, 40000).catch(function () { return { ok: false, error: 'network' }; }).then(function (r) {
      if (r.ok || !/^(network|BUSY|SERVER_ERROR)$/.test(r.error) || tries <= 1) return r;
      message(T.retrying, true);
      return wait(2500).then(function () { return send(body, tries - 1); });
    });
  }
  /** الفترة لم تعد متاحة: نحدّث التقويم ونبقي بيانات العميل كما كتبها. */
  function lost(code) {
    return MS.load(true).then(function (d) { data = d; MS.apply(d); }).catch(function (e) { console.warn(e.message); }).then(function () {
      st.a = st.b = null; changed(); $('#hint').textContent = T.err[code] + ' ' + T.pickIn; $('#hint').classList.add('warn'); $('#s2').scrollIntoView({ block: 'start' });
    });
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (sending) return;
    if (st.b == null) { message(T.err.dates); return; }
    var same = $('#same').checked, over = st.adults + st.children > cap();
    var bad = [fieldError('name', badName()) && 'name', fieldError('phone', badPhone('phone')) && 'phone', !same && fieldError('whatsapp', badPhone('whatsapp')) && 'whatsapp'].filter(Boolean);
    guests();
    if (bad.length) { $('#' + bad[0]).focus(); return; }
    if (over) { $('#e-guests').scrollIntoView({ block: 'center' }); return; }
    var body = payload(); body.requestId = requestId(body); body.elapsed = Date.now() - opened; body.expectedTotal = price().total;
    sending = true; $('#submit').disabled = true; message(T.sending, true);
    send(body, 3).then(function (r) {
      sending = false; $('#submit').disabled = false;
      if (r.ok) return done(r);
      if (r.error === 'NOT_AVAILABLE') { message(''); return lost(r.error); }
      if (r.error === 'PRICE_CHANGED') { quote = Object.assign({}, quote, { dailyPrice: r.dailyPrice, maxGuests: cap(), available: quote ? quote.available : 1 }); drawSum(); }
      if (r.error === 'TOO_MANY_GUESTS' && quote) { quote.maxGuests = r.max; guests(); }
      if (r.error === 'INVALID_FIELDS') (r.fields || []).forEach(function (k) { if ($('#e-' + k)) fieldError(k, true); });
      if (r.error === 'SERVER_ERROR' || r.error === 'NOT_READY') r.error = 'network';
      message(errText(r));
    });
  });
  function done(r) {
    MS.session(DRAFT, null); MS.session('ms_req', null); MS.session('ms_init', null);
    var s = $('#success'), total = MS.money(r.total, r.currency), n = nights(r.nights);
    s.textContent = ''; form.hidden = $('#bar').hidden = $('.booking h1').hidden = true;
    s.appendChild(el('h1', '', T.okTitle)); s.appendChild(el('p', 'lead', T.okText));
    var ref = el('div', 'ref'); ref.appendChild(el('span', '', T.ref)); var code = el('b', '', r.bookingId); code.dir = 'ltr'; ref.appendChild(code);
    var cp = el('button', 'linkish', T.copy); cp.type = 'button'; cp.onclick = function () { navigator.clipboard.writeText(r.bookingId).then(function () { cp.textContent = T.copied; }, function () { getSelection().selectAllChildren(code); }); };
    ref.appendChild(cp); s.appendChild(ref);
    var dl = el('dl');
    line(dl, T.status, T.statusPending); line(dl, MS.types[r.type], n); line(dl, T.checkIn, niceIso(r.checkIn)); line(dl, T.checkOut, niceIso(r.checkOut)); line(dl, T.daily, MS.money(r.dailyPrice, r.currency)); line(dl, T.total, total, 'total');
    s.appendChild(dl);
    if (r.expiryHours) s.appendChild(el('p', '', MS.fill(T.okHold, { n: r.expiryHours })));
    var wa = MS.waLink(data, MS.fill(T.waBooking, { id: r.bookingId, type: MS.types[r.type], in: niceIso(r.checkIn), out: niceIso(r.checkOut), nights: n, total: total }));
    if (wa) { var a = el('a', 'btn btn-wa', T.sendWa); a.href = wa; a.target = '_blank'; a.rel = 'noopener'; s.appendChild(a); }
    MS.session('ms_last', r.bookingId);
    var track = el('a', 'btn btn-out', T.st.link); track.href = MS.urls.status; s.appendChild(track);
    var again = el('a', 'linkish', T.again); again.href = location.pathname; s.appendChild(again);
    s.hidden = false; window.scrollTo(0, 0); s.focus({ preventScroll: true });
  }

  // ---------- الأحداث
  $('#cal').addEventListener('click', function (e) { var b = e.target.closest('.day'); if (b && !b.disabled) pick(Number(b.dataset.i)); });
  $('#prev').onclick = function () { month--; drawCal(); }; $('#next').onclick = function () { month++; drawCal(); };
  $('#clear').onclick = function () { st.a = st.b = null; changed(); };
  $('#cont').onclick = function () { $('#s4').scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  $$('[name=type]').forEach(function (r) { r.addEventListener('change', function () { st.type = r.value; if (st.a != null && (!canStart(st.a) || (st.b != null && !canEnd(st.b)))) st.a = st.b = null; changed(); }); });
  $$('[data-step]').forEach(function (b) { b.onclick = function () { st[b.dataset.step] += Number(b.dataset.by); guests(); save(); }; });
  $('#same').onchange = function () { $('#waBox').hidden = this.checked; save(); };
  ['name', 'phone', 'whatsapp', 'notes'].forEach(function (k) {
    $('#' + k).addEventListener('input', save);
    if (k !== 'notes') $('#' + k).addEventListener('blur', function () { if (this.value) fieldError(k, k === 'name' ? badName() : badPhone(k)); });
  });
  window.matchMedia('(min-width:760px)').addEventListener('change', function () { if (data) drawCal(); });
  new IntersectionObserver(function (es) { $('#bar').classList.toggle('away', es[0].isIntersecting); }).observe($('#s4'));

  function start() {
    $('#hint').textContent = T.loading; $('#hint').classList.remove('warn'); $('#cal').classList.add('off');
    MS.load(true).then(function (d) {
      data = d; MS.apply(d);
      if (!d.open) { form.hidden = true; return; }
      restore();
      var r = $('[name=type][value="' + st.type + '"]'); if (r) r.checked = true;
      if (st.a != null) { var x = toDate(st.a), y = toDate(0); month = (x.getUTCFullYear() - y.getUTCFullYear()) * 12 + x.getUTCMonth() - y.getUTCMonth(); }
      changed();
    }).catch(function (e) {
      console.warn(e.message);
      var h = $('#hint'); h.textContent = T.loadError + ' '; h.classList.add('warn');
      var b = el('button', 'linkish', T.retry); b.type = 'button'; b.onclick = start; h.appendChild(b);
    });
  }
  start();
})();
