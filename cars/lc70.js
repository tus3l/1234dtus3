'use strict';
/* =====================================================================
   تويوتا لاندكروزر 70 "ربع" بابين 2015 LX - 1GR-FE V6 4.0L - قير عادي 5 سرعات (H150F)
   مع فلتر هوا مفتوح: سحب هوا عالي + كَت ناعم "شللل" (يقطع سلندرات بسرعة ويثبت على الحد)
   العداد متتبَّع من صورة عداد GRJ76 (بنزين V6، نفس تصميم LX مع الدورات):
   - الدورات يسار 0-7 x1000r/min (الأحمر من 5.5)، السرعة يمين 0-200 km/h (100 فوق)
   - فوق: بنزين SUB + بنزين رئيسي، بالنص: الحرارة C-H ثم الفولت 9-19V
   - أرقام بيضا، حلقات رمادية تحتها خط سماوي ينور، إبر بيضا وأغطية سودا
   - إضاءة العداد الليلية (أبيض + سماوي) من صورة عداد LC76 LX منوّر
   ===================================================================== */
CARS.lc70 = (() => {
  const WH = '#f3f5f4', RED = '#ff2c22', CYA = '#46dcf0';
  const NUM = { 'font-family': 'Bahnschrift, "DIN Alternate", "Arial Narrow", Arial, sans-serif', 'font-weight': 600 };
  const TA = { cx: 407, cy: 262 }, SP = { cx: 802, cy: 262 };
  const BOT = 362;                       // الحافة التحتية المستقيمة للعدادين الكبار

  const spec = {
    // الكَت مقاس من مقطع ربع فلتر داخل المقصورة (youtube.com/shorts/UtpRAL9GpCs):
    // يثبت ~5640 ويتذبذب ±50 دورة بسرعة ~7 مرات بالثانية (مو عن عن)
    trans: 'manual', idle: 830, cutOn: 5624, cutOff: 5500, softCut: true, cutBand: 40, cutDelay: 0.02, cutLag: 0.012, cutLoad: 0.15,
    ratios: [4.313, 2.330, 1.436, 1.000, 0.838], rev: 4.220, fd: 4.111,
    tireR: 0.385, mass: 2050, vmax: 165 / 3.6, drag: 1.06, roll: 340,
    rearLoad: 0.46, cgH: 0.8, wb: 2.31, muS: 1.05, muK: 0.82,
    Ie: 0.4, Iw: 3.0, clutchT: 640,
    torque: [[0, 150], [700, 255], [1200, 295], [2000, 325], [2800, 342], [3800, 360], [4400, 348],
             [5200, 305], [5600, 280], [6000, 245], [6500, 200]],
    tachMax: 7000, spdMax: 200
  };
  // 1GR-FE: V6 زاوية 60° إشعال 1-2-3-4-5-6، عادم Y يتجمع لماسورة وحدة (البنكين متساويين)
  // مضبوط على مقطع "تفتفة ربع فلتر" مسجل من داخل المقصورة (youtube.com/shorts/UtpRAL9GpCs)
  // دعسة كاملة على الكَت، ومطابق بالتحليل الطيفي لنفس الصوت اللي يطلع من الموقع (بعد عزل المقصورة):
  // - الاشتعال 282Hz (5640 دورة) هو الغالب، وتحته نغمة الدورة ~47Hz وتوافقياتها
  // - بالمقطع صفير كفرات ثابت ~1000Hz (يبقى بعد ما يرفع رجله) => مشال من المطابقة، مو من المكينة
  // - الفلتر المفتوح (هدير سحب ~1.4kHz + نغمات الرتب) يطلع بس على الفل ثروتل (inductWot)
  // - "أثقل" بطلب صاحب السيارة: الهدف = المقطع +6dB تحت 200Hz و -4dB فوق 1.2kHz (جوال المقطع يكتم الباص)
  // - الكَت: تخفيف خفيف للسلندرات بنمط ثابت كل دورة + تذبذب الدورات ~7Hz => الصوت يموج "شللل"
  const sound = {
    cyl: 6, order: [0, 1, 0, 1, 0, 1], cylVar: [1.0, 0.918, 1.082, 0.945, 1.055, 0.959],
    body: [172, 172], mid: [444, 444], rasp: [1017, 1017], comb: [0.00214, 0.00214], delay: 0.00002,
    mix: [0.5, 0.5], muff: 795, pulse: 60, spike: 1, pgain: 1.6, vary: 0.81, ampBase: 0.15, ampLoad: 0.85,
    tone: [[3, 0.1196, 0], [6, 0.0798, 1.2]], toneLoad: 0.55, tick: 0.004,
    inductWot: [0.7, 0.95],
    intake: 0.281, induct: 1.72, inductF: [1387, 2400], inductQ: [0.43, 0.7], inductHiss: 0.023,
    cutSkip: 0.04, cutRank: [0, 1, 4, 2, 5, 3], cutJit: 0.1, cutAtt: 0.321, cutW: [1.7, 1.35, 0.65, 0.3, 0.65, 1.35],
    cutPop: 0.02, cutHiss: 0.082, cutHissF: [474, 0.7],
    cabin: { cabK: 2.2, cab2K: 0.48, boom: 9.3, box: 8, out: 0.617 },   // رنين المقصورة أقوى (أثقل)، والمخرج -4.2dB عشان الكَت يبقى بنفس العلو
    stArm: 220, stMesh: 520
  };

  const ang = (v, max, a0, a1) => a0 + v / max * (a1 - a0);

  // حلقة العداد: دائرة تحتها مستقيم مع زوايا مدوّرة (مثل الأصلي)
  function ringPath(cx, cy, R, bot, f) {
    const H = bot - cy, xf = Math.sqrt((R - f) * (R - f) - (H - f) * (H - f)), k = R / (R - f);
    const P = (x, y) => `${r1(x)} ${r1(y)}`;
    return `M${P(cx - xf, cy + H)}A${f} ${f} 0 0 1 ${P(cx - k * xf, cy + k * (H - f))}` +
      `A${R} ${R} 0 1 1 ${P(cx + k * xf, cy + k * (H - f))}A${f} ${f} 0 0 1 ${P(cx + xf, cy + H)}Z`;
  }

  function needle(parent, cx, cy, len, tail, w0, w1, capR) {
    const n = el('g', null, parent);
    el('path', { d: `M${cx - w0 / 2} ${cy + tail} L${cx - w1 / 2} ${cy - len} L${cx + w1 / 2} ${cy - len} L${cx + w0 / 2} ${cy + tail} Z`, fill: 'url(#tneedleG)' }, n);
    el('circle', { cx, cy, r: capR + 2.5, fill: '#000', opacity: .5 }, parent);
    el('circle', { cx, cy, r: capR, fill: 'url(#tcapG)', stroke: '#000', 'stroke-width': 1 }, parent);
    return { g: n, set: a => n.setAttribute('transform', `rotate(${a.toFixed(2)} ${cx} ${cy})`) };
  }
  const line = (g, cx, cy, r0, r1_, a, color, w) => {
    const [x0, y0] = pol(cx, cy, r0, a), [x1, y1] = pol(cx, cy, r1_, a);
    return el('line', { x1: r1(x0), y1: r1(y0), x2: r1(x1), y2: r1(y1), stroke: color, 'stroke-width': w }, g);
  };

  function bigDial(svg, o) {
    const g = el('g', null, svg);
    el('path', { d: ringPath(o.cx, o.cy, o.Rc, BOT - o.band / 2, o.fil), fill: '#030304' }, g);
    el('path', { d: ringPath(o.cx, o.cy, o.Rc, BOT - o.band / 2, o.fil), fill: 'none', stroke: 'url(#tringG)', 'stroke-width': o.band }, g);
    const cy = el('path', { d: arcPath(o.cx, o.cy, o.Rc - o.band / 2 - 1.3, -100, 100), fill: 'none', stroke: CYA, 'stroke-width': 2.2, class: 'tcy' }, g);
    const face = el('g', { class: 'tprt' }, g);
    for (const [v, len, w, red] of o.ticks) line(face, o.cx, o.cy, o.tickR - len, o.tickR, o.ang(v), red ? RED : WH, w);
    for (const [v, s, size] of o.labels) {
      const [tx, ty] = pol(o.cx, o.cy, o.labelR, o.ang(v));
      txt(face, r1(tx), r1(ty), s, size, WH, NUM);
    }
    for (const [s, dx, dy, size] of o.units) txt(face, o.cx + dx, o.cy + dy, s, size, WH, { ...NUM, 'font-weight': 500 });
    const nd = needle(g, o.cx, o.cy, o.len, 16, 6.2, 3.4, o.capR);
    const lo = o.ang(0) - 2.5, hi = o.ang(o.max) + 4;
    return { g, nd, set: v => nd.set(clamp(o.ang(Math.max(0, v)), lo, hi)) };
  }

  // لمبات التحذير: تنضغط عشان تشتغل/تطفى
  function lamp(svg, kind, x, y, color, onToggle) {
    const g = el('g', { transform: `translate(${x},${y})`, fill: color, filter: 'url(#tlglow)', opacity: 0, style: 'cursor:pointer' }, svg);
    switch (kind) {
      // ضباب أمامي: لمبة D والضو لليسار يقطعه خط متموج
      case 'fog': g.innerHTML = `<path d="M2 -7c6 0 9 3 9 7s-3 7-9 7z" fill="none" stroke="${color}" stroke-width="2"/>` +
        `<path d="M-10 -5h9M-10 0h9M-10 5h9" stroke="${color}" stroke-width="1.8"/><path d="M-5 -9c-2 3 2 6 0 9s2 6 0 9" fill="none" stroke="${color}" stroke-width="1.5"/>`; break;
      // سيارة من فوق (باب مفتوح)
      case 'door': g.innerHTML = `<path d="M-4 -10h8l2 4v13l-2 3h-8l-2-3v-13z"/><path d="M-6 -2l-5 4M6 -2l5 4" stroke="${color}" stroke-width="1.8"/>` +
        `<rect x="-3.5" y="-6" width="7" height="3.5" rx="1" fill="#300"/><rect x="-3.5" y="7" width="7" height="2.4" rx="1" fill="#300"/>`; break;
    }
    el('rect', { x: -14, y: -13, width: 28, height: 26, fill: 'transparent' }, g);
    g.addEventListener('click', () => onToggle(kind));
    return g;
  }

  // مقياس صغير (بنزين/حرارة/فولت)
  function gaugeNeedle(svg, cx, cy, len) { return needle(svg, cx, cy, len, 9, 4.2, 2.4, 12.5); }

  function build(svg) {
    svg.setAttribute('viewBox', '0 0 1200 470');
    const defs = el('defs', null, svg);
    defs.innerHTML = `
    <filter id="tglow" x="-15%" y="-15%" width="130%" height="130%">
      <feGaussianBlur stdDeviation="1.4" result="b1"/><feMerge><feMergeNode in="b1"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="tcglow" x="-10%" y="-10%" width="120%" height="120%">
      <feGaussianBlur stdDeviation="1.8" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="tlglow" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <linearGradient id="tneedleG" x1="0" x2="1"><stop offset="0" stop-color="#c9cccc"/><stop offset=".45" stop-color="#ffffff"/><stop offset="1" stop-color="#b9bcbc"/></linearGradient>
    <radialGradient id="tcapG" cx=".4" cy=".35"><stop offset="0" stop-color="#2a2b2d"/><stop offset=".75" stop-color="#0b0b0c"/><stop offset="1" stop-color="#040404"/></radialGradient>
    <linearGradient id="tringG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6b6e72"/><stop offset=".5" stop-color="#4a4d51"/><stop offset="1" stop-color="#5a5d61"/></linearGradient>
    <linearGradient id="tlcdG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ddd4a2"/><stop offset="1" stop-color="#c9bf88"/></linearGradient>`;

    // وجه العداد الأسود
    el('path', { d: 'M349 10 L874 10 L955 51 L1018 420 L182 420 L269 51 Z', fill: '#0b0c0e', stroke: '#1b1c1f', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);

    // ===== الدورات 0-7 =====
    const taAng = v => ang(v, 7000, -100, 100);
    const taTicks = [];
    for (let v = 0; v <= 7000; v += 500) taTicks.push(v % 1000 === 0 ? [v, 14.5, 4.6, v >= 5500] : [v, 9.5, 3.4, v >= 5500]);
    const tach = bigDial(svg, { ...TA, Rc: 121.5, band: 19, fil: 34, tickR: 110, ang: taAng, max: 7000, ticks: taTicks,
      labels: [0, 1, 2, 3, 4, 5, 6, 7].map(n => [n * 1000, String(n), 24]), labelR: 87, capR: 20, len: 104,
      units: [['x1000r/min', 0, -52, 15]] });

    // ===== السرعة 0-200 =====
    const spAng = v => ang(v, 200, -100, 100);
    const spTicks = [];
    for (let v = 0; v <= 200; v += 10) spTicks.push(v % 20 === 0 ? [v, 14.5, 4.6] : [v, 9.5, 3.4]);
    const speedo = bigDial(svg, { ...SP, Rc: 142.5, band: 23, fil: 40, tickR: 129, ang: spAng, max: 200, ticks: spTicks,
      labels: Array.from({ length: 11 }, (_, i) => [i * 20, String(i * 20), 22]), labelR: 103, capR: 22, len: 122,
      units: [['km/h', 0, -50, 17]] });

    // ===== شاشة ODO / TRIP داخل عداد السرعة =====
    const lcd = el('g', { style: 'cursor:pointer' }, svg);
    const lcdBg = el('rect', { x: SP.cx - 61, y: SP.cy + 37, width: 133, height: 22, rx: 1.5, fill: 'url(#tlcdG)' }, lcd);
    const DIG = '#2a2410';
    const lcdOn = el('g', null, lcd);
    const modeT = txt(lcdOn, SP.cx - 57, SP.cy + 48.5, 'ODO', 8, DIG, { 'font-weight': 700, 'text-anchor': 'start', 'font-family': 'Arial' });
    const odo7 = seg7(lcdOn, SP.cx + 4, SP.cy + 40.5, 15, 6, DIG);
    const dp = el('circle', { cx: SP.cx + 63.6, cy: SP.cy + 54.6, r: 1.2, fill: DIG, opacity: 0 }, lcdOn);
    txt(svg, SP.cx + 3, SP.cy + 77, 'J86', 6.5, '#4a4b4d', { 'font-family': 'Arial' });
    // زر الرحلة (ساق سودا تحت يمين عداد السرعة)
    const knob = el('g', { style: 'cursor:pointer' }, svg);
    el('circle', { cx: SP.cx + 99, cy: SP.cy + 109, r: 10, fill: '#09090a', stroke: '#2c2d30', 'stroke-width': 1.4 }, knob);
    el('circle', { cx: SP.cx + 96.5, cy: SP.cy + 106.5, r: 3.4, fill: '#3b3c40' }, knob);
    let lcdMode = 0, S = null;   // 0 ODO, 1 TRIP A, 2 TRIP B
    const cycle = () => { lcdMode = (lcdMode + 1) % 3; };
    knob.addEventListener('click', cycle); lcd.addEventListener('click', cycle);
    knob.addEventListener('dblclick', () => { if (S && lcdMode === 1) S.tripA = 0; if (S && lcdMode === 2) S.tripB = 0; });

    // ===== المقاييس الصغيرة =====
    const small = el('g', { class: 'tprt' }, svg);
    // البنزين (SUB + الرئيسي): 9 علامات، E و F أطول
    const fuelScale = (cx, cy) => {
      for (let i = 0; i <= 8; i++) {
        const a = -45 + i * 90 / 8;
        const [len, w] = i === 0 || i === 8 ? [24, 5] : i % 2 === 0 ? [15, 4.2] : [7, 2.8];
        line(small, cx, cy, 80 - len, 80, a, WH, w);
      }
    };
    const pump = (x, y) => {
      const p = el('g', { transform: `translate(${x - 9},${y - 8})`, fill: WH }, small);
      p.innerHTML = `<rect x="0" y="1" width="9" height="15" rx="1.2"/><rect x="2" y="3" width="5" height="4" fill="#0b0c0e"/>` +
        `<path d="M9 5h2.5l2 2.5v6c0 2-3 2-3 0v-3h-1.5" fill="none" stroke="${WH}" stroke-width="1.4"/><path d="M16.5 6l5 3.2-5 3.2z"/>`;
    };
    const FS = { cx: 510.8, cy: 123.3 }, FM = { cx: 662.8, cy: 123.3 };
    fuelScale(FS.cx, FS.cy); fuelScale(FM.cx, FM.cy);
    for (const F of [FS, FM]) { txt(small, F.cx - 44, F.cy - 29, 'E', 17, WH, NUM); txt(small, F.cx + 53, F.cy - 27, 'F', 17, WH, NUM); }
    txt(small, FS.cx + 1, FS.cy - 47, 'SUB', 11, WH, NUM);
    pump(FS.cx + 5, FS.cy - 31); pump(FM.cx, FM.cy - 40);

    // الحرارة: قوس رفيع، آخره أحمر عند H
    const TP = { cx: 594, cy: 223 }, VT = { cx: 597, cy: 319 };
    el('path', { d: arcPath(TP.cx, TP.cy, 62, -42, 30), fill: 'none', stroke: WH, 'stroke-width': 2.2 }, small);
    el('path', { d: arcPath(TP.cx, TP.cy, 62, 30, 42), fill: 'none', stroke: RED, 'stroke-width': 3 }, small);
    line(small, TP.cx, TP.cy, 53, 63, -42, WH, 2.4); line(small, TP.cx, TP.cy, 50, 63, 42, RED, 3);
    txt(small, TP.cx - 45, TP.cy - 36, 'C', 17, WH, NUM); txt(small, TP.cx + 49, TP.cy - 36, 'H', 17, WH, NUM);
    const th = el('g', { transform: `translate(${TP.cx},${TP.cy - 50})`, fill: WH }, small);
    th.innerHTML = `<rect x="-1.8" y="-9" width="3.6" height="12" rx="1.8"/><circle cx="0" cy="4" r="3.3"/>` +
      `<path d="M2.5 -6h4M2.5 -3h3M2.5 0h4M-10 9c3-2 5 2 8 0s5 2 8 0 5 2 8 0" stroke="${WH}" stroke-width="1.3" fill="none"/>`;
    // الفولت 9-19V
    el('path', { d: arcPath(VT.cx, VT.cy, 62, -42, 42), fill: 'none', stroke: WH, 'stroke-width': 2.2 }, small);
    line(small, VT.cx, VT.cy, 53, 63, -42, WH, 2.4); line(small, VT.cx, VT.cy, 53, 63, 42, WH, 2.4);
    txt(small, VT.cx - 45, VT.cy - 36, '9', 17, WH, NUM); txt(small, VT.cx + 51, VT.cy - 36, '19V', 16, WH, NUM);
    const bt = el('g', { transform: `translate(${VT.cx},${VT.cy - 46})` }, small);
    bt.innerHTML = `<rect x="-10" y="-6" width="20" height="12" rx="1" fill="none" stroke="${WH}" stroke-width="1.6"/>` +
      `<path d="M-7 -6v-2.5h3.5v2.5M3.5 -6v-2.5h3.5v2.5M-7 0h4.5M3 0h4.5M5.25 -2.25v4.5" fill="none" stroke="${WH}" stroke-width="1.4"/>`;

    const nFS = gaugeNeedle(svg, FS.cx, FS.cy, 64), nFM = gaugeNeedle(svg, FM.cx, FM.cy, 64);
    const nTP = gaugeNeedle(svg, TP.cx, TP.cy, 58), nVT = gaugeNeedle(svg, VT.cx, VT.cy, 58);

    // ===== اللمبات المؤكدة من الصورة المنوّرة =====
    const forced = {};
    const onToggle = k => { forced[k] = !forced[k]; };
    const Lp = {
      fog: lamp(svg, 'fog', 352, 341, '#7dff2e', onToggle),
      door: lamp(svg, 'door', 625, 248, '#ff2a1a', onToggle)
    };

    const prt = [...svg.querySelectorAll('.tprt')], cyas = [...svg.querySelectorAll('.tcy')];
    const nds = [tach.nd.g, speedo.nd.g, nFS.g, nFM.g, nTP.g, nVT.g];
    let illum = null;
    const setIllum = on => {
      if (on === illum) return; illum = on;
      // النهار: الطباعة البيضا باينة بدون نور. الأنوار شغالة: الأرقام تنور أبيض والخط السماوي يشع
      for (const e of prt) { e.setAttribute('filter', on ? 'url(#tglow)' : ''); e.style.opacity = on ? 1 : 0.8; }
      for (const e of cyas) { e.setAttribute('filter', on ? 'url(#tcglow)' : ''); e.setAttribute('stroke', on ? CYA : '#2a6f79'); }
      for (const e of nds) e.setAttribute('filter', on ? 'url(#tglow)' : '');
    };
    const g = { fs: -50, fm: -50, tp: -50, vt: -50 };
    return {
      message() {}, gearPopup() {},
      update(d) {
        const s = d.s; S = s;
        const ign = s.phase !== 'off', running = s.phase === 'run', dt = d.dt || 0.016;
        setIllum(!!s.lights);
        tach.set(d.tach); speedo.set(d.spd);
        const k = Math.min(1, dt / 1.8);
        g.fs += ((ign ? -45 + 90 * (s.subFuel ?? 0.6) : -50) - g.fs) * k;
        g.fm += ((ign ? -45 + 90 * s.fuel : -50) - g.fm) * k;
        g.tp += ((ign ? -42 + 84 * clamp(s.coolant, 0, 1) : -50) - g.tp) * k;
        const volts = !ign ? 0 : running ? 14.1 + (Math.sin(s.t * 0.7) * 0.05) : s.phase === 'crank' ? 10.2 : 12.4;
        g.vt += ((ign ? -42 + 84 * clamp((volts - 9) / 10, 0, 1) : -50) - g.vt) * Math.min(1, dt / 0.6);
        nFS.set(g.fs); nFM.set(g.fm); nTP.set(g.tp); nVT.set(g.vt);
        // الشاشة: تشتغل مع السويتش، ونورها مع الأنوار
        lcdOn.style.display = ign ? '' : 'none';
        lcdBg.style.filter = ign && s.lights ? 'brightness(1.08)' : ign ? '' : 'brightness(.55) saturate(.4)';
        if (ign) {
          if (lcdMode === 0) { modeT.textContent = 'ODO'; odo7.set(Math.floor(s.odo / 1000)); dp.setAttribute('opacity', 0); }
          else { modeT.textContent = lcdMode === 1 ? 'TRIP A' : 'TRIP B'; odo7.set(Math.floor((lcdMode === 1 ? s.tripA : s.tripB) / 100 || 0) % 10000); dp.setAttribute('opacity', 1); }
        }
        // ضباب أمامي يحتاج الأنوار. باب: تنضغط (مو محاكى)
        Lp.fog.style.opacity = s.lights && forced.fog ? 1 : 0;
        Lp.door.style.opacity = forced.door ? 1 : 0;
      }
    };
  }

  return { id: 'lc70', name: 'لاندكروزر ربع 2015 LX - V6 4.0 عادي + فلتر', saveKey: 'lc70-2015-v1', sweep: false, spec, sound, build,
    trace: { href: 'https://www.picclickimg.com/p-0AAOSwQd1knW~B/TOYOTA-LandCruiser-J7-Kombiinstrument-Tacho-Drehzahlmesser-GRJ-GRJ76.webp', w: 640, h: 451,
      tf: 'translate(154.9,-66.8) rotate(-1.01) scale(1.4404)' } };
})();
