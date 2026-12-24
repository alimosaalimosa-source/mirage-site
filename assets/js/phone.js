// Phone.js — توحيد أرقام الهواتف. الملف نفسه يُنسخ للموقع عند البناء حتى يتطابق الفحص في الجهتين.
function normalizePhone(raw) {
  var s = String(raw == null ? '' : raw)
    .replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 0x660; })
    .replace(/[۰-۹]/g, function (d) { return d.charCodeAt(0) - 0x6f0; })
    .replace(/[\s().\-\u200e\u200f\u202a-\u202e]/g, '');
  if (s.indexOf('00') === 0) s = '+' + s.slice(2);
  if (/^01[0125]\d{8}$/.test(s)) s = '+2' + s;               // محمول مصري
  else if (/^201[0125]\d{8}$/.test(s)) s = '+' + s;
  else if (/^89\d{9}$/.test(s)) s = '+7' + s.slice(1);       // محمول روسي
  if (/^\+20/.test(s)) return /^\+201[0125]\d{8}$/.test(s) ? s : '';
  return /^\+[1-9]\d{7,14}$/.test(s) ? s : '';
}
