'use strict';
/* =====================================================================
   هيونداي سوناتا 2013 (YF) - 2.4L Theta II - أوتوماتيك 6 سرعات + Shiftronic - دفع أمامي
   العداد (Supervision) متتبَّع من:
   - صورة أمامية لعداد YF 2013 منوّر على طاولة فحص (الترتيب، الحلقات الكروم البيضاوية،
     حلقة التدريج الفضية، الحلقة الزرقا، شاشات القبة الصغيرة، الشاشة الوسطى)
   - فيديو عداد YF كوري بالكيلو: سرعة 0-260 كم/س بدون ميل، شاشة البنزين + مربع القير،
     تشغيل: لوقو هيونداي/SONATA على الشاشة الوسطى بدون مسح إبر
   - صورة YF وكل اللمبات شغالة: أماكن EPS/الإيرباق/ABS/BRAKE/البنزين/البطارية فوق،
     والزيت/ESC/ESC OFF/TPMS/المكينة تحت
   ===================================================================== */
CARS.sonata = (() => {
  const WHT = '#eef1ff', LAV = '#dfe3ff', BLUE = '#2f6dff', NUM = { 'font-family': "'Segoe UI', Arial, sans-serif", 'font-weight': 600 };
  const TA = { cx: 329, cy: 251 }, SP = { cx: 871, cy: 251 }, RB = 151;   // RB = نصف قطر الحلقة الزرقا

  const spec = {
    trans: 'auto', drive: 'fwd', idle: 700, cutOn: 6700, cutOff: 6500, cutPN: 6700,
    ratios: [4.212, 2.637, 1.800, 1.386, 1.000, 0.772], rev: 3.385, fd: 3.648,
    tireR: 0.335, mass: 1460, vmax: 210 / 3.6, drag: 0.386, roll: 172,
    rearLoad: 0.62, cgH: 0.52, wb: 2.795, muS: 1.15, muK: 0.9, tcDefault: true, tcLabel: 'ESC',
    torque: [[0, 120], [800, 170], [1500, 195], [2500, 210], [3500, 222], [4000, 228], [4500, 226],
             [5000, 218], [5500, 205], [6000, 190], [6500, 170], [7000, 150]],
    tachMax: 8000, spdMax: 260, ignT: 2.2
  };
  // Theta II 2.4: 4 سلندر على خط، إشعال 1-3-4-2 كل 180° => طنين ثابت ناعم (الرتبة الثانية) بدون لوب،
  // نبضات عريضة هادية، عادم واحد، طقطقة بخاخات خفيفة، وسحب هوا أوضح على الدعسة القوية
  const sound = {
    cyl: 4, order: [0, 1, 0, 1], cylVar: [1.0, 0.985, 1.015, 0.99],
    body: [122, 130], mid: [410, 440], rasp: [2400, 2650], comb: [0.0036, 0.0039], delay: 0.00015,
    mix: [0.5, 0.5], muff: 1100, pulse: 250, spike: 0.1, pgain: 0.55, vary: 0.15,
    tone: [[2, 0.16, 0], [4, 0.088, 0.6], [6, 0.043, 1.1], [8, 0.022, 0.4], [1, 0.011, 0], [3, 0.009, 0.9]],
    toneLoad: 0.65, tick: 0.006, intake: 0.14, stArm: 230, stMesh: 520
  };

  function dial(svg, o) {
    const g = el('g', null, svg);
    // حلقة التدريج الفضية + الحلقة الزرقا المنورة
    el('circle', { cx: o.cx, cy: o.cy, r: RB + 15, fill: 'none', stroke: 'url(#sBandG)', 'stroke-width': 27 }, g);
    el('circle', { cx: o.cx, cy: o.cy, r: RB + 28.5, fill: 'none', stroke: '#1a1c24', 'stroke-width': 1.4 }, g);
    el('circle', { cx: o.cx, cy: o.cy, r: RB - 1.5, fill: 'url(#sFaceG)' }, g);
    const face = el('g', { class: 'ill' }, g);
    el('circle', { cx: o.cx, cy: o.cy, r: RB, fill: 'none', stroke: BLUE, 'stroke-width': 3.4, filter: 'url(#sBlueGlow)' }, face);
    if (o.red != null) el('path', { d: arcPath(o.cx, o.cy, RB + 6, o.ang(o.red), o.ang(o.max)), fill: 'none', stroke: '#ff2b2b', 'stroke-width': 4.2, filter: 'url(#sRedGlow)' }, face);
    const tk = el('g', { filter: 'url(#sGlow)' }, face);
    for (const [v, major] of o.ticks) {
      const a = o.ang(v);
      const [ax, ay] = pol(o.cx, o.cy, RB + 3, a), [bx, by] = pol(o.cx, o.cy, RB + (major ? 26 : 14), a);
      el('line', { x1: r1(ax), y1: r1(ay), x2: r1(bx), y2: r1(by), stroke: WHT, 'stroke-width': major ? 4.6 : 3 }, tk);
    }
    const lb = el('g', { filter: 'url(#sGlow)' }, face);
    for (const [v, s, size] of o.labels) {
      const [tx, ty] = pol(o.cx, o.cy, o.labelR, o.ang(v));
      txt(lb, r1(tx), r1(ty), s, size, LAV, NUM);
    }
    for (const [s, dx, dy, size] of o.units) txt(lb, o.cx + dx, o.cy + dy, s, size, LAV, NUM);
    // الإبرة البيضا (قاعدتها تحت شاشة القبة)
    const n = el('g', { class: 'ndl', filter: 'url(#sNeedleGlow)' }, g);
    el('path', { d: `M${o.cx - 3} ${o.cy - 52} L${o.cx - 1.1} ${o.cy - RB + 1} L${o.cx + 1.1} ${o.cy - RB + 1} L${o.cx + 3} ${o.cy - 52} Z`, fill: '#ffffff' }, n);
    // شاشة القبة الصغيرة بالنص
    const lcd = el('g', { class: 'lcd' }, g);
    el('path', { d: `M${o.cx - 62} ${o.cy} A62 62 0 0 1 ${o.cx + 62} ${o.cy} L${o.cx + 62} ${o.cy + 38} L${o.cx - 62} ${o.cy + 38} Z`, fill: '#05060b', stroke: '#2a2e3a', 'stroke-width': 2 }, lcd);
    el('path', { d: `M${o.cx - 58} ${o.cy} A58 58 0 0 1 ${o.cx + 58} ${o.cy} L${o.cx + 58} ${o.cy + 34} L${o.cx - 58} ${o.cy + 34} Z`, fill: 'url(#sDomeG)' }, lcd);
    el('path', { d: arcPath(o.cx, o.cy, 52, -90, 90), fill: 'none', stroke: WHT, 'stroke-width': 1.6 }, lcd);
    for (const a of [-90, 0, 90]) { const [x0, y0] = pol(o.cx, o.cy, 52, a), [x1, y1] = pol(o.cx, o.cy, 46, a); el('line', { x1: r1(x0), y1: r1(y0), x2: r1(x1), y2: r1(y1), stroke: WHT, 'stroke-width': 1.6 }, lcd); }
    // شرايح المؤشر (8)
    const segs = [];
    for (let i = 0; i < 8; i++) {
      const a0 = -84 + i * 21, a1 = a0 + 17;
      const [p1x, p1y] = pol(o.cx, o.cy, 49, a0), [p2x, p2y] = pol(o.cx, o.cy, 49, a1), [p3x, p3y] = pol(o.cx, o.cy, 40, a1), [p4x, p4y] = pol(o.cx, o.cy, 40, a0);
      segs.push(el('path', { d: `M${r1(p1x)} ${r1(p1y)} A49 49 0 0 1 ${r1(p2x)} ${r1(p2y)} L${r1(p3x)} ${r1(p3y)} A40 40 0 0 0 ${r1(p4x)} ${r1(p4y)} Z`, fill: WHT, opacity: 0 }, lcd));
    }
    txt(lcd, o.cx - 44, o.cy + 14, o.lo, 12, WHT, NUM); txt(lcd, o.cx + 44, o.cy + 14, o.hi, 12, WHT, NUM);
    const icon = el('g', { transform: `translate(${o.cx},${o.cy - 30})`, fill: WHT }, lcd);
    if (o.icon === 'temp') icon.innerHTML = '<rect x="-1.6" y="-9" width="3.2" height="11" rx="1.6"/><circle cx="0" cy="3" r="3"/><path d="M2 -6h3M2 -3h3M2 0h3M-8 7c2-1.6 4 1.6 6 0s4 1.6 6 0 4 1.6 6 0" stroke="' + WHT + '" stroke-width="1.1" fill="none"/>';
    else icon.innerHTML = '<path d="M-14 0l5-3.5v7z"/><rect x="-6" y="-8" width="8" height="14" rx="1.2"/><rect x="-4.5" y="-6.5" width="5" height="4" fill="#0b1a44"/><path d="M2 -4h2.5l2 2.5v6c0 2-2.6 2-2.6 0v-2.5h-1.9" fill="none" stroke="' + WHT + '" stroke-width="1.3"/>';
    const lo = o.ang(0) - 2, hi = o.ang(o.max) + 2;
    return {
      layer: g,
      set(v) { n.setAttribute('transform', `rotate(${clamp(o.ang(Math.max(0, v)), lo, hi).toFixed(2)} ${o.cx} ${o.cy})`); },
      bars(f) { const k = Math.round(clamp(f, 0, 1) * 8); segs.forEach((p, i) => p.setAttribute('opacity', i < k ? 1 : 0)); }
    };
  }

  // لمبات التحذير
  function lamp(svg, kind, x, y, color, onToggle) {
    const g = el('g', { transform: `translate(${x},${y})`, fill: color, stroke: 'none', filter: 'url(#sLampGlow)', opacity: 0, style: 'cursor:pointer' }, svg);
    const T = (s, dy, size) => txt(g, 0, dy, s, size, color, { 'font-weight': 800, 'font-family': 'Arial' });
    switch (kind) {
      case 'eps': T('EPS', 0, 11); break;
      case 'brake': g.innerHTML = `<circle cx="0" cy="-6" r="5.2" fill="none" stroke="${color}" stroke-width="1.6"/><path d="M-8.5 -10.5a8 8 0 0 0 0 9M8.5 -10.5a8 8 0 0 1 0 9" fill="none" stroke="${color}" stroke-width="1.6"/><rect x="-.8" y="-9" width="1.6" height="4"/><circle cx="0" cy="-3.2" r=".9"/>`; T('BRAKE', 6.5, 7.5); break;
      case 'airbag': g.innerHTML = `<circle cx="-4" cy="-7" r="2.4"/><path d="M-7 8l2-9 4 3 4 0" fill="none" stroke="${color}" stroke-width="2"/><circle cx="5" cy="-2" r="4.6" fill="none" stroke="${color}" stroke-width="1.8"/>`; break;
      case 'abs': g.innerHTML = `<circle r="8" fill="none" stroke="${color}" stroke-width="1.6"/><path d="M-11 -6a12 12 0 0 0 0 12M11 -6a12 12 0 0 1 0 12" fill="none" stroke="${color}" stroke-width="1.6"/>`; T('ABS', 0, 6.5); break;
      case 'fuel': g.innerHTML = `<rect x="-6" y="-7" width="8" height="14" rx="1"/><rect x="-4.5" y="-5.5" width="5" height="4" fill="#000"/><path d="M2 -4h2.5l2 2.5v6c0 2-2.6 2-2.6 0v-2.5h-1.9" fill="none" stroke="${color}" stroke-width="1.3"/>`; break;
      case 'batt': g.innerHTML = `<rect x="-9" y="-5" width="18" height="11" rx="1" fill="none" stroke="${color}" stroke-width="1.6"/><path d="M-6 -5v-2h3v2M3 -5v-2h3v2M-6 1h4M2 1h4M4 -1v4" fill="none" stroke="${color}" stroke-width="1.3"/>`; break;
      case 'oil': g.innerHTML = `<path d="M-11 -2l5 2h8l7-4-2 6-5 5h-10z" fill="none" stroke="${color}" stroke-width="1.6"/><path d="M-3 -2v-3h-3M-6 -5h6" fill="none" stroke="${color}" stroke-width="1.5"/><circle cx="9" cy="6" r="1.2"/>`; break;
      case 'esc': g.innerHTML = `<path d="M-6 -1l1.5-5h9l1.5 5h1v4h-2v2h-2.5v-2h-6v2H-7v-2h-1v-4z"/><path d="M-8 8c2-2 3 2 5 0M3 8c2-2 3 2 5 0" fill="none" stroke="${color}" stroke-width="1.4"/>`; break;
      case 'escoff': g.innerHTML = `<path d="M-6 -4l1.5-5h9l1.5 5h1v4h-2v2h-2.5v-2h-6v2H-7v-2h-1v-4z"/><path d="M-8 4c2-2 3 2 5 0M3 4c2-2 3 2 5 0" fill="none" stroke="${color}" stroke-width="1.4"/>`; T('OFF', 9, 6); break;
      case 'tpms': g.innerHTML = `<path d="M-7 -8c-3 5-3 11 0 15h14c3-4 3-10 0-15" fill="none" stroke="${color}" stroke-width="1.8"/><path d="M-9 9h18" stroke="${color}" stroke-width="1.6"/><rect x="-.9" y="-6" width="1.8" height="7" rx=".8"/><circle cx="0" cy="3.6" r="1.1"/>`; break;
      case 'ce': g.innerHTML = `<path d="M-10 -1h3v-3h4v-2h-2v-2h7v2h-2v2h3l2 2h2v-2h2v8h-2v-2h-2v3l-2 2H-5l-2-2h-3z" fill="none" stroke="${color}" stroke-width="1.5"/>`; break;
      case 'turnL': g.innerHTML = '<path d="M-9 0l8-7v4h9v6h-9v4z"/>'; break;
      case 'turnR': g.innerHTML = '<path d="M9 0l-8-7v4h-9v6h9v4z"/>'; break;
    }
    g.addEventListener('click', () => onToggle(kind));
    return g;
  }

  function build(svg) {
    svg.setAttribute('viewBox', '0 0 1200 470');
    const defs = el('defs', null, svg);
    defs.innerHTML = `
    <filter id="sGlow" x="-15%" y="-15%" width="130%" height="130%"><feGaussianBlur stdDeviation="1.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="sBlueGlow" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="2.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="sRedGlow" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="sNeedleGlow" x="-80%" y="-10%" width="260%" height="120%"><feGaussianBlur stdDeviation="2.4" result="b"/><feFlood flood-color="#7fa8ff"/><feComposite in2="b" operator="in" result="c"/><feMerge><feMergeNode in="c"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="sLampGlow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <linearGradient id="sChromeG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f2f4f7"/><stop offset=".25" stop-color="#8a8f98"/><stop offset=".5" stop-color="#e5e8ec"/><stop offset=".75" stop-color="#5d626b"/><stop offset="1" stop-color="#d6d9de"/></linearGradient>
    <linearGradient id="sBandG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7d8390"/><stop offset=".5" stop-color="#5a606c"/><stop offset="1" stop-color="#8a909c"/></linearGradient>
    <radialGradient id="sFaceG"><stop offset="0" stop-color="#121626"/><stop offset="1" stop-color="#080a12"/></radialGradient>
    <radialGradient id="sPodG" cx=".5" cy=".45"><stop offset="0" stop-color="#151a2c"/><stop offset="1" stop-color="#05060b"/></radialGradient>
    <linearGradient id="sDomeG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d3a86"/><stop offset="1" stop-color="#3460c4"/></linearGradient>
    <linearGradient id="sLcdG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a0c12"/><stop offset="1" stop-color="#05060a"/></linearGradient>`;

    // اللوحة الوسطى السودا + نافذة اللمبات فوق + الشاشة + نافذة اللمبات تحت
    el('path', { d: 'M470 38 L730 38 L742 400 L458 400 Z', fill: '#08090d', stroke: '#1b1d24', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
    el('path', { d: 'M500 56 L700 56 L712 100 L712 182 L488 182 L488 100 Z', fill: '#050507', stroke: '#22252d', 'stroke-width': 1.5 }, svg);
    el('rect', { x: 508, y: 312, width: 184, height: 66, rx: 4, fill: '#050507', stroke: '#22252d', 'stroke-width': 1.5 }, svg);

    // الحلقات الكروم البيضاوية + وجه الحوض
    for (const cx of [265, 935]) {
      el('ellipse', { cx, cy: 235, rx: 246, ry: 212, fill: 'url(#sPodG)' }, svg);
      el('ellipse', { cx, cy: 235, rx: 246, ry: 212, fill: 'none', stroke: 'url(#sChromeG)', 'stroke-width': 12 }, svg);
      el('ellipse', { cx, cy: 235, rx: 238, ry: 204, fill: 'none', stroke: '#000', 'stroke-width': 3, opacity: .7 }, svg);
    }

    // ===== الدورات يسار 0-8 (المنطقة الحمرا 6500+) + شاشة الحرارة =====
    const taTicks = []; for (let v = 0; v <= 8000; v += 500) taTicks.push([v, v % 1000 === 0]);
    const tach = dial(svg, { ...TA, max: 8000, red: 6500, ang: v => -120 + v / 8000 * 240, ticks: taTicks,
      labels: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(n => [n * 1000, String(n), 25]), labelR: 127,
      units: [['X1000rpm', 0, -101, 10.5]], lo: 'C', hi: 'H', icon: 'temp' });
    // ===== السرعة يمين 0-260 كم/س (130 فوق) + شاشة البنزين ومربع القير =====
    const spTicks = []; for (let v = 0; v <= 260; v += 10) spTicks.push([v, v % 20 === 0]);
    const spLabels = []; for (let v = 0; v <= 260; v += 20) spLabels.push([v, String(v), v % 40 === 0 ? 23 : 17.5]);
    const speedo = dial(svg, { ...SP, max: 260, ang: v => -118 + v / 260 * 236, ticks: spTicks, labels: spLabels, labelR: 126,
      units: [['km/h', 6, -104, 11]], lo: 'E', hi: 'F', icon: 'fuel' });
    const gl = el('g', { class: 'lcd' }, svg);
    el('rect', { x: SP.cx - 15, y: SP.cy - 15, width: 32, height: 42, rx: 5, fill: 'none', stroke: WHT, 'stroke-width': 1.8 }, gl);
    const gearT = txt(gl, SP.cx + 1, SP.cy + 6.5, 'P', 25, WHT, { 'font-weight': 700, 'font-family': 'Arial' });

    // ===== الشاشة الوسطى (كمبيوتر الرحلة) =====
    const lcd = el('g', { class: 'lcd', style: 'cursor:pointer' }, svg);
    el('rect', { x: 515.7, y: 198, width: 159.7, height: 90, rx: 3, fill: 'url(#sLcdG)', stroke: '#2a2d36', 'stroke-width': 1.5 }, lcd);
    const LT = { 'font-family': "'Segoe UI', Arial, sans-serif", 'font-weight': 600 };
    const welcome = el('g', null, lcd);
    const logo = el('g', { transform: 'translate(595.5,226)' }, welcome);
    logo.innerHTML = '<ellipse rx="27" ry="13" fill="none" stroke="#bcd3ff" stroke-width="2.4"/><path d="M-12 -8 C-15 0 -14 6 -10 9 M4 -9 C0 -2 0 4 2 9 M-11 1.5 C-4 -1 3 -1.5 9 -3.5 M10 -9 C14 0 13 6 9 9" fill="none" stroke="#bcd3ff" stroke-width="2.4" stroke-linecap="round"/>';
    txt(welcome, 595.5, 262, 'SONATA', 19, '#c5d8ff', { 'font-family': "'Arial Black', Arial", 'font-weight': 900, 'font-style': 'italic', 'letter-spacing': 3 });
    const trip = el('g', null, lcd);
    const tripL = txt(trip, 528, 213, 'Trip A', 11.5, '#e6efff', { ...LT, 'text-anchor': 'start' });
    const tripV = txt(trip, 655, 240, '0.0', 27, '#ffffff', { ...LT, 'text-anchor': 'end', 'font-weight': 700 });
    txt(trip, 658, 246, 'km', 11, '#e6efff', { ...LT, 'text-anchor': 'start' });
    const msg = el('g', null, lcd);
    const msg1 = txt(msg, 595.5, 225, '', 15, '#ffffff', LT), msg2 = txt(msg, 595.5, 247, '', 15, '#ffffff', LT);
    const odoT = txt(lcd, 595.5, 277, 'ODO 0 km', 11.5, '#cfe0ff', LT);
    let page = 0, msgUntil = 0;
    lcd.addEventListener('click', () => { page = (page + 1) % 2; });

    // ===== اللمبات (اضغط على أي لمبة عشان تشغلها/تطفيها يدوياً) =====
    const forced = {};
    const tog = k => { forced[k] = !forced[k]; };
    const Lp = {
      eps: lamp(svg, 'eps', 515.5, 103.3, '#ff2b2b', tog), airbag: lamp(svg, 'airbag', 555.3, 103.3, '#ff2b2b', tog),
      abs: lamp(svg, 'abs', 656.7, 128, '#ffa300', tog), brake: lamp(svg, 'brake', 534.4, 141, '#ff2b2b', tog),
      fuel: lamp(svg, 'fuel', 664.2, 164.3, '#ffa300', tog), batt: lamp(svg, 'batt', 561.8, 170.4, '#ff2b2b', tog),
      oil: lamp(svg, 'oil', 523.7, 347, '#ff2b2b', tog), esc: lamp(svg, 'esc', 558, 338.8, '#ffa300', tog),
      escoff: lamp(svg, 'escoff', 596.3, 338.8, '#ffa300', tog), tpms: lamp(svg, 'tpms', 637, 338.8, '#ffa300', tog),
      ce: lamp(svg, 'ce', 677.8, 347, '#ffa300', tog),
      turnL: lamp(svg, 'turnL', 472, 75, '#3ddc5a', tog), turnR: lamp(svg, 'turnR', 728, 75, '#3ddc5a', tog)
    };

    const g = { temp: 0, fuel: 0 };
    return {
      message(text, ms) {
        const parts = String(text).split(' ');
        const half = Math.ceil(parts.length / 2);
        msg1.textContent = parts.slice(0, half).join(' '); msg2.textContent = parts.slice(half).join(' ');
        msgUntil = performance.now() + ms;
      },
      gearPopup() {},
      update(d) {
        const s = d.s, ign = s.phase !== 'off', running = s.phase === 'run', dt = d.dt || 0.016;
        svg.classList.toggle('lit', ign);
        // الأنوار شغالة => العداد يخف شوي (وضع الليل)
        svg.style.filter = ign && s.lights ? 'brightness(.78)' : '';
        tach.set(d.tach); speedo.set(d.spd);
        const k = Math.min(1, dt / 1.2);
        g.temp += ((ign ? clamp((s.coolant - 0.05) / 0.9, 0, 1) : 0) - g.temp) * k;
        g.fuel += ((ign ? s.fuel : 0) - g.fuel) * k;
        tach.bars(g.temp); speedo.bars(g.fuel);
        gearT.textContent = s.sel === 'M' ? String(s.gear + 1) : s.sel;
        // الشاشة الوسطى: ترحيب ثم الرحلة/الرسائل
        const now = performance.now(), wel = s.phase === 'sweep' || s.phase === 'crank' || (running && s.runT < 1.6);
        welcome.style.display = wel ? '' : 'none';
        const showMsg = !wel && now < msgUntil;
        msg.style.display = showMsg ? '' : 'none';
        trip.style.display = !wel && !showMsg ? '' : 'none';
        odoT.style.display = wel ? 'none' : '';
        tripL.textContent = page === 0 ? 'Trip A' : 'Trip B';
        tripV.textContent = ((page === 0 ? s.tripA : s.tripB) / 1000 || 0).toFixed(1);
        odoT.textContent = 'ODO ' + Math.floor(s.odo / 1000) + ' km';
        // اللمبات: فحص عند فتح السويتش (~3 ث)، البطارية/الزيت/البريك لين تشتغل المكينة
        const chk = d.bulb && s.t < 3 || (s.phase === 'sweep');
        const st = {
          eps: chk || (ign && !running), airbag: d.bulb || (running && s.runT < 6), abs: chk || (running && s.runT < 2),
          brake: d.bulb || (ign && !running), fuel: ign && s.fuel < 0.12 || chk, batt: ign && !running, oil: ign && !running,
          esc: chk || (s.tcCut > 0.05 && (s.t * 4) % 1 < 0.5), escoff: ign && !s.tc || chk, tpms: chk || (running && s.runT < 2),
          ce: d.bulb || (ign && !running), turnL: false, turnR: false
        };
        for (const key in Lp) Lp[key].style.opacity = (ign && st[key]) !== !!forced[key] ? 1 : 0;
      }
    };
  }

  return { id: 'sonata', name: 'سوناتا 2013 - 2.4L أوتوماتيك', saveKey: 'sonata2013-v1', sweep: false, spec, sound, build,
    trace: { href: 'https://i.ytimg.com/vi/hLxIOBmqAe8/maxresdefault.jpg', w: 1280, h: 720, tf: 'translate(-58.5,-157.5) scale(1.069)' } };
})();
