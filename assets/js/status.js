// status.js — حالة الحجز: رقم الطلب + الهاتف. لا يُحفظ الهاتف ولا يظهر في الرابط.
(function () {
  'use strict';
  var MS = window.MS, $ = MS.$, T = MS.t, S = T.st, form = $('#find'), box = $('#result'), busy = false;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function day(s) { return new Intl.DateTimeFormat(MS.locale, { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(s + 'T00:00:00Z')); }
  function time(ms) { return new Intl.DateTimeFormat(MS.locale, { timeZone: 'Africa/Cairo', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(new Date(ms)); }
  function message(t, wait) { var m = $('#msg'); m.textContent = t; m.hidden = !t; m.classList.toggle('busy', !!wait); }
  function mark(k, bad) { $('#e-' + k).textContent = bad ? (k === 'ref' ? S.err.ref : T.err.phone) : ''; $('#' + k).setAttribute('aria-invalid', !!bad); return bad; }
  function badRef() { return $('#ref').value.replace(/[^A-Za-z0-9\u0660-\u0669]/g, '').length < 3; }
  function badPhone() { return !normalizePhone($('#phone').value); }

  function ask() {
    if (busy) return;
    var a = mark('ref', badRef()), b = mark('phone', badPhone());
    if (a || b) { message(''); $(a ? '#ref' : '#phone').focus(); return; }
    busy = true; [].forEach.call(document.querySelectorAll('.status button'), function (x) { x.disabled = true; });
    message(S.loading, true);
    MS.api(null, { action: 'status', bookingId: $('#ref').value, phone: $('#phone').value }).catch(function (e) { console.warn(e.message); return { ok: false, error: 'network' }; }).then(function (r) {
      busy = false; [].forEach.call(document.querySelectorAll('.status button'), function (x) { x.disabled = false; });
      message('');
      if (r.ok) return show(r);
      box.hidden = true; form.hidden = false;
      if (r.error === 'INVALID_FIELDS') { (r.fields || []).forEach(function (k) { mark(k, true); }); return; }
      message(S.err[r.error] || S.err.network);
    });
  }
  function show(r) {
    var k = r.expired ? 'expired' : r.status, dl = el('dl');
    function line(a, b, cls) { if (!b) return; var d = el('div', cls); d.appendChild(el('dt', '', a)); d.appendChild(el('dd', '', b)); dl.appendChild(d); }
    MS.session('ms_last', r.bookingId);
    box.textContent = ''; form.hidden = true;
    var ref = el('div', 'ref st-' + k.toLowerCase()), code = el('span', '', r.bookingId); code.dir = 'ltr';
    ref.appendChild(code); ref.appendChild(el('b', '', S[k])); box.appendChild(ref);
    box.appendChild(el('p', '', S[k + 'Text']));
    line(MS.types[r.type] || r.type, r.nights ? MS.plural(T.nights, r.nights) : '');
    line(T.checkIn, r.checkIn && day(r.checkIn)); line(T.checkOut, r.checkOut && day(r.checkOut));
    line(S.until, r.expiresAt && time(r.expiresAt)); line(T.total, r.total ? MS.money(r.total, r.currency) : '', 'total');
    box.appendChild(dl);
    if (r.status === 'Rejected' || r.status === 'Cancelled') { var n = el('a', 'btn', T.again); n.href = MS.urls.booking; box.appendChild(n); }
    var wa = el('a', 'btn btn-wa', document.querySelector('[data-wa]').textContent); wa.hidden = true; box.appendChild(wa);
    MS.ready.then(function (d) { var h = MS.waLink(d, MS.fill(S.wa, { id: r.bookingId })); if (h) { wa.href = h; wa.target = '_blank'; wa.rel = 'noopener'; wa.hidden = false; } }).catch(function () {});
    var re = el('button', 'linkish', S.refresh), other = el('button', 'linkish', S.another); re.type = other.type = 'button';
    re.onclick = function () { re.textContent = S.loading; ask(); };
    other.onclick = function () { box.hidden = true; form.hidden = false; $('#ref').value = ''; $('#ref').focus(); };
    box.appendChild(re); box.appendChild(other);
    box.hidden = false; window.scrollTo(0, 0); box.focus({ preventScroll: true });
  }
  form.addEventListener('submit', function (e) { e.preventDefault(); ask(); });
  $('#ref').addEventListener('blur', function () { if (this.value) mark('ref', badRef()); });
  $('#phone').addEventListener('blur', function () { if (this.value) mark('phone', badPhone()); });
  $('#ref').value = MS.session('ms_last') || '';
})();
