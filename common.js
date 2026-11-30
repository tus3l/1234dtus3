'use strict';
/* ================= أدوات مشتركة لكل السيارات ================= */
const NS = 'http://www.w3.org/2000/svg';
const D2R = Math.PI / 180;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const r1 = n => Math.round(n * 10) / 10;
const $ = id => document.getElementById(id);
function el(tag, attrs, parent) {
  const e = document.createElementNS(NS, tag);
  if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
function txt(parent, x, y, s, size, fill, extra) {
  const t = el('text', Object.assign({ x, y, 'font-size': size, fill, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-family': 'Arial, Helvetica, sans-serif' }, extra || {}), parent);
  t.textContent = s;
  return t;
}
// زاوية بالدرجات من فوق مع عقارب الساعة
function pol(cx, cy, r, a) { return [cx + r * Math.sin(a * D2R), cy - r * Math.cos(a * D2R)]; }
function curveAt(t, x) {
  if (x <= t[0][0]) return t[0][1];
  for (let i = 1; i < t.length; i++) if (x <= t[i][0]) {
    const [a, ta] = t[i - 1], [b, tb] = t[i];
    return ta + (tb - ta) * (x - a) / (b - a);
  }
  return t[t.length - 1][1];
}
// قوس من زاوية لزاوية (مع عقارب الساعة)
function arcPath(cx, cy, r, a0, a1) {
  const [x0, y0] = pol(cx, cy, r, a0), [x1, y1] = pol(cx, cy, r, a1);
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0, sweep = a1 > a0 ? 1 : 0;
  return `M${r1(x0)} ${r1(y0)}A${r} ${r} 0 ${large} ${sweep} ${r1(x1)} ${r1(y1)}`;
}

/* شاشة LCD بأرقام 7 أجزاء (مثل عدادات نيسان) */
const SEG = { '0': 'abcdef', '1': 'bc', '2': 'abged', '3': 'abgcd', '4': 'fgbc', '5': 'afgcd', '6': 'afgedc', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg', '-': 'g', ' ': '' };
function seg7(parent, x, y, h, n, color, opt) {
  // x,y = الزاوية اليسار فوق، h = ارتفاع الرقم، n = عدد الخانات، يتبع اليمين
  const o = Object.assign({ w: 0.56, t: 0.13, gap: 0.2, skew: 0.12 }, opt || {});
  const W = h * o.w, T = h * o.t, H2 = h / 2, step = W + h * o.gap;
  const digits = [];
  const P = (dx, dy) => `${r1(dx + (h - dy) * o.skew)},${r1(dy)}`;
  const segPoly = {
    a: [[T * .6, 0], [W - T * .6, 0], [W - T * 1.3, T], [T * 1.3, T]],
    d: [[T * 1.3, h - T], [W - T * 1.3, h - T], [W - T * .6, h], [T * .6, h]],
    g: [[T * .9, H2 - T / 2], [W - T * .9, H2 - T / 2], [W - T * .4, H2], [W - T * .9, H2 + T / 2], [T * .9, H2 + T / 2], [T * .4, H2]],
    f: [[0, T * .6], [T, T * 1.3], [T, H2 - T * .7], [T * .4, H2 - T * .2], [0, H2 - T * .6]],
    b: [[W, T * .6], [W, H2 - T * .6], [W - T * .4, H2 - T * .2], [W - T, H2 - T * .7], [W - T, T * 1.3]],
    e: [[0, H2 + T * .6], [T * .4, H2 + T * .2], [T, H2 + T * .7], [T, h - T * 1.3], [0, h - T * .6]],
    c: [[W, H2 + T * .6], [W, h - T * .6], [W - T, h - T * 1.3], [W - T, H2 + T * .7], [W - T * .4, H2 + T * .2]]
  };
  for (let i = 0; i < n; i++) {
    const g = el('g', { transform: `translate(${r1(x + i * step)},${r1(y)})` }, parent);
    const segs = {};
    for (const k in segPoly) segs[k] = el('polygon', { points: segPoly[k].map(([a, b]) => P(a, b)).join(' '), fill: color, opacity: 0 }, g);
    digits.push(segs);
  }
  return {
    set(str) {
      str = String(str).padStart(n, ' ').slice(-n);
      digits.forEach((d, i) => { const on = SEG[str[i]] || ''; for (const k in d) d[k].setAttribute('opacity', on.includes(k) ? 1 : 0); });
    },
    width: n * step - h * o.gap
  };
}

const CARS = {};
