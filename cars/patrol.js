'use strict';
/* =====================================================================
   نيسان باترول Y61 VTC 4800 (فتك) - TB48DE 4.8L 6 سلندر - قير عادي 5 سرعات
   العداد متتبَّع من صورة عداد Y61 LASER SPEEDOMETER (MANUAL TRANS) الأصلي
   + صورة ليلية لعداد فتك 4800 (إضاءة كهرمانية، شاشة ODO + ساعة):
   - السرعة يسار 0-220 خطي (110 فوق)، الدورات يمين 0-6 x1000r/min مع منطقة حمرا آخرها
   - البنزين يسار بإبرتين (الخزان الرئيسي من تحت + SUB من فوق)، الحرارة يمين
   - أرقام عادية (مو مائلة)، أغطية إبر سودا تلف مع الإبرة ولها ذيل
   - العادي ما فيه شاشة قير تحت الدورات (هذي للأوتوماتيك فقط)
   ===================================================================== */
CARS.patrol = (() => {
  const AMB = '#ffbe3c', RED = '#ff3a26', NUM = { 'font-family': 'Arial, Helvetica, sans-serif' };
  // مركز الدائرة الحقيقي أوطى من غطا الإبرة الظاهر بالصورة (الغطا بارز فيبان أعلى) => R أكبر ومركز أوطى
  const SP = { cx: 385.9, cy: 204 }, TA = { cx: 763.2, cy: 204 }, R = 138;

  const spec = {
    trans: 'manual', idle: 650, cutOn: 5700, cutOff: 5500,
    ratios: [4.556, 2.625, 1.519, 1.000, 0.836], rev: 4.245, fd: 3.9,
    tireR: 0.395, mass: 2650, vmax: 190 / 3.6, drag: 1.0, roll: 390,
    rearLoad: 0.48, cgH: 0.75, wb: 2.97, muS: 1.25, muK: 0.95,
    Ie: 0.32, Iw: 3.4, clutchT: 950,
    torque: [[0, 150], [600, 280], [1000, 340], [1600, 380], [2000, 400], [2800, 430], [3600, 451],
             [4400, 440], [4800, 425], [5200, 400], [5600, 370], [6000, 330]],
    tachMax: 6000, spdMax: 220
  };
  // TB48: 6 سلندر على خط واحد، إشعال 1-5-3-6-2-4 كل 120°، مجمّع أمامي/خلفي يتحد في ماسورة وحدة
  const sound = {
    cyl: 6, order: [0, 1, 0, 1, 0, 1], cylVar: [1.0, 0.96, 1.04, 0.98, 1.02, 0.97],
    body: [58, 61], mid: [205, 222], rasp: [1650, 1800], comb: [0.0076, 0.0081], delay: 0.0004,
    mix: [0.5, 0.47], muff: 820, pulse: 125, stArm: 205, stMesh: 470
  };

  // إبرة نيسان: إبرة حمرا رفيعة + غطا أسود دمعة يلف معها وله ذيل عكسها
  function needle(parent, cx, cy, len, capR, w) {
    el('circle', { cx, cy, r: capR + 4, fill: '#000', opacity: .55 }, parent);
    const n = el('g', { class: 'ndl', filter: 'url(#pnglow)' }, parent);
    el('path', { d: `M${cx - w} ${cy + 4} L${cx - w * 0.42} ${cy - len} L${cx + w * 0.42} ${cy - len} L${cx + w} ${cy + 4} Z`, fill: 'url(#pneedleG)' }, n);
    const cap = el('g', null, parent);
    el('path', { d: `M${cx - capR * 0.32} ${cy} L${cx - capR * 0.3} ${cy + capR * 1.55} Q${cx} ${cy + capR * 1.7} ${cx + capR * 0.3} ${cy + capR * 1.55} L${cx + capR * 0.32} ${cy} Z`, fill: '#0b0b0c', stroke: '#000', 'stroke-width': .8 }, cap);
    el('circle', { cx, cy, r: capR, fill: 'url(#pcapG)', stroke: '#000', 'stroke-width': 1 }, cap);
    return a => { const t = `rotate(${a.toFixed(2)} ${cx} ${cy})`; n.setAttribute('transform', t); cap.setAttribute('transform', t); };
  }

  function dial(svg, o) {
    const g = el('g', null, svg);
    // الحلقة المعدنية الرفيعة حول العداد (غير مضيئة)
    el('circle', { cx: o.cx, cy: o.cy, r: R + 8, fill: 'none', stroke: 'url(#pringG)', 'stroke-width': 2.4 }, g);
    const face = el('g', { class: 'ill', filter: 'url(#pglow)' }, g);
    for (const [v, len, w, red] of o.ticks) {
      const a = o.ang(v);
      const [ax, ay] = pol(o.cx, o.cy, R, a), [bx, by] = pol(o.cx, o.cy, R - len, a);
      el('line', { x1: r1(ax), y1: r1(ay), x2: r1(bx), y2: r1(by), stroke: red ? RED : AMB, 'stroke-width': w }, face);
    }
    for (const [v, s, size] of o.labels) {
      const [tx, ty] = pol(o.cx, o.cy, o.labelR, o.ang(v));
      txt(face, r1(tx), r1(ty), s, size, AMB, NUM);
    }
    for (const [s, dx, dy, size] of o.units) txt(face, o.cx + dx, o.cy + dy, s, size, AMB, NUM);
    const layer = el('g', null, g);
    const set = needle(g, o.cx, o.cy, R - 4, 24, 2.7);
    const lo = o.ang(0) - 2, hi = o.ang(o.max) + 3;
    return { layer, set: v => set(clamp(o.ang(Math.max(0, v)), lo, hi)) };
  }

  // مقياس صغير (حرارة / بنزين): قوس بأطراف معقوفة + علامات
  function bracket(g, cx, cy, r, a0, a1, hook) {
    el('path', { d: arcPath(cx, cy, r, a0, a1), fill: 'none', stroke: AMB, 'stroke-width': 1.6 }, g);
    for (const a of [a0, a1]) {
      const [x0, y0] = pol(cx, cy, r, a), [x1, y1] = pol(cx, cy, r - hook, a);
      el('line', { x1: r1(x0), y1: r1(y0), x2: r1(x1), y2: r1(y1), stroke: AMB, 'stroke-width': 1.6 }, g);
    }
  }
  function tick(g, cx, cy, r0, r1_, a, color, w) {
    const [x0, y0] = pol(cx, cy, r0, a), [x1, y1] = pol(cx, cy, r1_, a);
    el('line', { x1: r1(x0), y1: r1(y0), x2: r1(x1), y2: r1(y1), stroke: color, 'stroke-width': w }, g);
  }

  // لمبات التحذير (رموز مفرّغة مثل الأصلي)
  function lamp(svg, kind, x, y, color) {
    const g = el('g', { transform: `translate(${x},${y})`, fill: 'none', stroke: color, 'stroke-width': 1.5, filter: 'url(#plglow)', opacity: 0 }, svg);
    const t = (s, dy) => txt(g, 0, dy, s, 7.5, color, { 'font-weight': 700, stroke: 'none', 'font-family': 'Arial' });
    switch (kind) {
      case 'subtank': t('SUB', -4.5); t('TANK', 4.5); break;
      case 'difflock': t('DIFF', -4.5); t('LOCK', 4.5); break;
      case 'cruise': g.innerHTML = `<path d="M-9 4 A9 9 0 1 1 9 4"/><path d="M0 1 L5 -5"/><circle cx="0" cy="1" r="1.4" fill="${color}"/><path d="M4 7h6" stroke-width="1"/>`; break;
      case 'ce': g.innerHTML = '<path d="M-10 -1h3v-3h4v-2h-2v-2h7v2h-2v2h3l2 2h2v-2h2v8h-2v-2h-2v3l-2 2H-5l-2-2h-3z"/>'; break;
      case 'diff': g.innerHTML = '<circle r="8.5"/><rect x="-5" y="-2.5" width="10" height="5" rx="2.5"/><path d="M-2.5 -2.5v5M0 -2.5v5M2.5 -2.5v5" stroke-width="1"/>'; break;
      case 'brake': g.innerHTML = `<circle r="7"/><path d="M-10 -6a11 11 0 0 0 0 12M10 -6a11 11 0 0 1 0 12"/><path d="M0 -4v4.5" stroke-width="2"/><circle cx="0" cy="3.6" r="1.1" fill="${color}"/>`; break;
      case 'belt': g.innerHTML = `<circle cx="0" cy="-7" r="2.3" fill="${color}"/><path d="M-4 -3h8l1 7h-3l-1 6h-2l-1-6h-3z" fill="${color}" stroke="none"/><path d="M-5 6L5 -3" stroke="#000" stroke-width="1.4"/><path d="M-8 10h16"/>`; break;
      case 'batt': g.innerHTML = '<rect x="-10" y="-5" width="20" height="12" rx="1"/><path d="M-7 -5v-2h3v2M4 -5v-2h3v2M-7 1h4M4 1h4M6 -1v4"/>'; break;
      case 'oil': g.innerHTML = `<path d="M-12 -2l6 2h9l7-4-2 6-5 5h-11z"/><path d="M-3 -2v-3h-3M-6 -5h6"/><circle cx="10" cy="6" r="1.2" fill="${color}"/>`; break;
      case 'airbag': g.innerHTML = `<circle cx="-4" cy="-7" r="2.4" fill="${color}"/><path d="M-7 8l2-9 4 3 4 0"/><circle cx="5" cy="-2" r="4.5"/>`; break;
      case 'topL': g.innerHTML = '<path d="M-5 8v-13a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v6l3 2v5z"/>'; break;
      case 'smallR': g.innerHTML = '<rect x="-8" y="-4" width="16" height="8" rx="3"/><circle cx="-4" cy="0" r="1.6"/><circle cx="4" cy="0" r="1.6"/>'; break;
      case 'led': g.innerHTML = `<circle r="3.3" fill="${color}" stroke="none"/>`; break;
    }
    return g;
  }

  function build(svg) {
    svg.setAttribute('viewBox', '0 0 1200 470');
    const defs = el('defs', null, svg);
    defs.innerHTML = `
    <filter id="pglow" x="-15%" y="-15%" width="130%" height="130%">
      <feGaussianBlur stdDeviation="1.6" result="b1"/><feGaussianBlur in="SourceGraphic" stdDeviation=".45" result="b2"/>
      <feMerge><feMergeNode in="b1"/><feMergeNode in="b2"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="pnglow" x="-80%" y="-15%" width="260%" height="130%">
      <feGaussianBlur stdDeviation="2.6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="plglow" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <linearGradient id="pneedleG" x1="0" x2="1"><stop offset="0" stop-color="#c81e0c"/><stop offset=".5" stop-color="#ff4a24"/><stop offset="1" stop-color="#c81e0c"/></linearGradient>
    <radialGradient id="pcapG" cx=".38" cy=".32"><stop offset="0" stop-color="#2d2d30"/><stop offset=".7" stop-color="#0d0d0e"/><stop offset="1" stop-color="#050505"/></radialGradient>
    <linearGradient id="pringG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#77787c"/><stop offset=".5" stop-color="#2c2d30"/><stop offset="1" stop-color="#5c5d61"/></linearGradient>
    <linearGradient id="plcdG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9cf1c"/><stop offset="1" stop-color="#cdb10c"/></linearGradient>`;

    // وجه العداد الأسود (شكل اللوحة الأصلية)
    el('path', { d: 'M66 175 L250 55 L1070 50 L1174 167 L1174 410 L622 410 L611 316 L502 316 L490 410 L66 410 Z', fill: '#060607', stroke: '#19191b', 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
    // طباعة رقم القطعة على الوجه (غير مضيئة)
    const pn = { fill: '#3a3a3c', 'font-family': 'Arial', 'text-anchor': 'start' };
    txt(svg, 279, 66, 'G20061', 7.5, pn.fill, pn); txt(svg, 279, 75, '17A070', 7.5, pn.fill, pn);
    txt(svg, 279, 85, 'MADE IN JAPAN', 5, pn.fill, pn); txt(svg, 279, 92, 'NISSAN', 6, pn.fill, { ...pn, 'font-weight': 700 });

    // ===== عداد السرعة 0-220 =====
    const spTicks = [];
    for (let v = 0; v <= 220; v += 2) spTicks.push(v % 20 === 0 ? [v, 17, 3] : v % 10 === 0 ? [v, 11, 1.9] : [v, 6.5, 1.1]);
    const spLabels = [];
    for (let v = 0; v <= 220; v += 20) spLabels.push([v, String(v), 22]);
    const speedo = dial(svg, { ...SP, max: 220, ang: v => -127.5 + v / 220 * 255, ticks: spTicks, labels: spLabels, labelR: 102, units: [['km/h', -9, 50, 16]] });

    // ===== عداد الدورات 0-6 مع المنطقة الحمرا =====
    const taTicks = [];
    for (let v = 0; v <= 6000; v += 100) {
      if (v >= 5300) taTicks.push([v, 8 + (v - 5300) / 700 * 17, 1.9, true]);
      else taTicks.push(v % 1000 === 0 ? [v, 17, 3] : v % 500 === 0 ? [v, 11, 1.9] : [v, 6.5, 1.1]);
    }
    const tach = dial(svg, { ...TA, max: 6000, ang: v => -127.5 + v / 6000 * 255, ticks: taTicks,
      labels: [0, 1, 2, 3, 4, 5, 6].map(n => [n * 1000, String(n), 25]), labelR: 100, units: [['x1000r/min', 0, 62, 14]] });

    // ===== شاشة ODO / TRIP + الساعة تحت عداد السرعة =====
    const lcd = el('g', { class: 'lcd', style: 'cursor:pointer' }, svg);
    el('rect', { x: 303.9, y: 291.5, width: 135.7, height: 38.1, rx: 2, fill: 'url(#plcdG)' }, lcd);
    const DIG = '#231c00';
    const modeT = txt(lcd, 309, 302, 'ODO', 8.5, DIG, { 'font-weight': 700, 'text-anchor': 'start', 'font-family': 'Arial' });
    const odo7 = seg7(lcd, 366, 295, 15, 6, DIG);
    const dp = el('circle', { cx: 425.6, cy: 309.3, r: 1.3, fill: DIG, opacity: 0 }, lcd);
    const hh7 = seg7(lcd, 384, 315.5, 11, 2, DIG), mm7 = seg7(lcd, 408.5, 315.5, 11, 2, DIG);
    const colon = el('g', null, lcd);
    el('rect', { x: 403.4, y: 318, width: 1.8, height: 1.8, fill: DIG }, colon); el('rect', { x: 402.6, y: 322.6, width: 1.8, height: 1.8, fill: DIG }, colon);
    let lcdMode = 0;   // 0 = ODO, 1 = TRIP A, 2 = TRIP B
    // زر الرحلة (الساق السودا) + حروف ضبط الساعة
    const knob = el('g', { style: 'cursor:pointer' }, svg);
    el('circle', { cx: 463.3, cy: 286.8, r: 9.5, fill: '#0a0a0a', stroke: '#2a2a2c', 'stroke-width': 1.2 }, knob);
    el('circle', { cx: 461, cy: 284.5, r: 3, fill: '#3a3a3d' }, knob);
    const kl = el('g', { class: 'ill', filter: 'url(#pglow)' }, svg);
    txt(kl, 452, 272, 'M', 8, AMB, NUM); txt(kl, 446, 281, 'H', 8, AMB, NUM);
    const cycle = () => { lcdMode = (lcdMode + 1) % 3; };
    knob.addEventListener('click', cycle); lcd.addEventListener('click', cycle);
    knob.addEventListener('dblclick', () => { if (lcdMode === 1) S.tripA = 0; if (lcdMode === 2) S.tripB = 0; });
    let S = null;

    // ===== البنزين: إبرة الخزان الرئيسي من تحت + إبرة SUB من فوق =====
    const FM = { cx: 130.4, cy: 268.8, E: -11, F: 47, rest: -24 };
    const FS = { cx: 154.2, cy: 125.9, E: 205, F: 147, rest: 214 };
    const fg = el('g', { class: 'ill', filter: 'url(#pglow)' }, svg);
    bracket(fg, FM.cx, FM.cy, 63, FM.E, FM.F, 7);
    tick(fg, FM.cx, FM.cy, 63, 71, (FM.E + FM.F) / 2, AMB, 1.6);
    txt(fg, 105.4, 242.8, 'E', 17, AMB, NUM); txt(fg, 190, 242.8, 'F', 17, AMB, NUM);
    txt(fg, 124.4, 189.6, 'E', 9, AMB, NUM); txt(fg, 163.1, 175.4, 'SUB', 8, AMB, NUM); txt(fg, 194.6, 188.4, 'F', 9, AMB, NUM);
    const pump = el('g', { transform: 'translate(176,259)', fill: AMB }, fg);
    pump.innerHTML = '<rect x="0" y="2" width="9" height="15" rx="1"/><rect x="2" y="4" width="5" height="4" fill="#000"/><path d="M9 6h3l2 3v6c0 2-3 2-3 0v-3h-2" fill="none" stroke="' + AMB + '" stroke-width="1.4"/><path d="M17 8l4 3-4 3z"/>';
    const fuelMain = needle(svg, FM.cx, FM.cy, 70, 19, 2.2);
    const fuelSub = needle(svg, FS.cx, FS.cy, 53.6, 15, 1.9);

    // ===== الحرارة =====
    const TP = { cx: 1040.2, cy: 286.7, C: -37, H: 30, rest: -42 };
    const tg = el('g', { class: 'ill', filter: 'url(#pglow)' }, svg);
    bracket(tg, TP.cx, TP.cy, 83, -24, 17, 8);
    tick(tg, TP.cx, TP.cy, 78, 90, TP.C, AMB, 2.2); tick(tg, TP.cx, TP.cy, 78, 90, TP.H, AMB, 2.2);
    txt(tg, 986.6, 250.9, 'C', 17, AMB, NUM); txt(tg, 1086, 252.7, 'H', 17, AMB, NUM);
    const th = el('g', { transform: 'translate(977,264)', fill: AMB }, tg);
    th.innerHTML = '<rect x="7" y="0" width="3.6" height="13" rx="1.8"/><circle cx="8.8" cy="15" r="3.6"/><path d="M11 3h4M11 6h3M11 9h4M0 19c3-2 5 2 9 0s6 2 9 0" stroke="' + AMB + '" stroke-width="1.3" fill="none"/>';
    const tempN = needle(svg, TP.cx, TP.cy, 98, 20, 2.3);

    // ===== لمبات التحذير في أماكنها =====
    const Lp = {
      subtank: lamp(svg, 'subtank', 67.6, 333.4, '#ffb000'),
      cruise: lamp(svg, 'cruise', 106.3, 333.4, '#38e05a'),
      ce: lamp(svg, 'ce', 145, 333.4, '#ffa000'),
      difflock: lamp(svg, 'difflock', 135.8, 369.1, '#ffb000'),
      diff: lamp(svg, 'diff', 170.5, 369.1, '#ffb000'),
      sec: lamp(svg, 'led', 88.5, 242.7, '#ff2a1a'),
      led2: lamp(svg, 'led', 73.6, 305.2, '#ff2a1a'),
      topL: lamp(svg, 'topL', 549.3, 74.1, '#ffa000'),
      airbag: lamp(svg, 'airbag', 620.7, 74.1, '#ff2a1a'),
      brake: lamp(svg, 'brake', 1025.4, 371.8, '#ff2a1a'),
      belt: lamp(svg, 'belt', 1073, 371.8, '#ff2a1a'),
      batt: lamp(svg, 'batt', 1120.6, 371.8, '#ff2a1a'),
      oil: lamp(svg, 'oil', 1028.3, 407.6, '#ff2a1a'),
      smallR: lamp(svg, 'smallR', 1114.7, 325.3, '#ffa000')
    };

    // الإبر الكهربائية (بنزين/حرارة) بطيئة مثل الأصلي، ولما يطفى السويتش ترجع لمكان الراحة
    const g = { spd: 0, tach: 0, fm: FM.rest, fs: FS.rest, tp: TP.rest };
    return {
      message() {}, gearPopup() {},
      update(d) {
        const s = d.s; S = s;
        const ign = s.phase !== 'off', running = s.phase === 'run', dt = d.dt || 0.016;
        svg.classList.toggle('lit', ign);
        g.spd += (d.spd - g.spd) * Math.min(1, dt * 14); g.tach += (d.tach - g.tach) * Math.min(1, dt * 18);
        speedo.set(g.spd); tach.set(g.tach);
        const k = Math.min(1, dt / 1.6);
        g.fm += ((ign ? FM.E + (FM.F - FM.E) * s.fuel : FM.rest) - g.fm) * k;
        g.fs += ((ign ? FS.E + (FS.F - FS.E) * (s.subFuel ?? 0.6) : FS.rest) - g.fs) * k;
        g.tp += ((ign ? TP.C + (TP.H - TP.C) * clamp(s.coolant, 0, 1) : TP.rest) - g.tp) * k;
        fuelMain(g.fm); fuelSub(g.fs); tempN(g.tp);
        // الشاشة
        lcd.style.display = ign ? '' : 'none';
        if (ign) {
          const tripA = (s.tripA || 0) / 100, tripB = (s.tripB || 0) / 100;
          if (lcdMode === 0) { modeT.textContent = 'ODO'; odo7.set(Math.floor(s.odo / 1000)); dp.setAttribute('opacity', 0); }
          else { modeT.textContent = lcdMode === 1 ? 'TRIP A' : 'TRIP B'; odo7.set(Math.floor(lcdMode === 1 ? tripA : tripB) % 100000); dp.setAttribute('opacity', 1); }
          const t = new Date(); const h = t.getHours() % 12 || 12;
          hh7.set(String(h)); mm7.set(String(t.getMinutes()).padStart(2, '0'));
          colon.style.opacity = t.getSeconds() % 2 ? 1 : 0.15;
        }
        // اللمبات: فحص عند فتح السويتش، والبطارية والزيت يبقون لين تشتغل المكينة
        const bulb = d.bulb, on = (l, v) => { Lp[l].style.opacity = v ? 1 : 0; };
        on('ce', bulb || (running && s.runT < 0.5));
        on('batt', bulb || (ign && !running));
        on('oil', bulb || (ign && !running));
        on('brake', bulb || (ign && !running));
        on('airbag', bulb || (running && s.runT < 6));
        on('belt', bulb || (running && s.runT < 6));
        on('diff', bulb); on('difflock', bulb); on('subtank', bulb); on('topL', bulb); on('smallR', bulb); on('led2', bulb);
        on('cruise', false);
        // لمبة الحماية (NATS) ترمش والسيارة طافية
        on('sec', !ign ? (Date.now() % 2400 < 120) : bulb);
      }
    };
  }

  return { id: 'patrol', name: 'باترول فتك VTC 4800 - TB48 عادي', saveKey: 'patrol4800-v1', sweep: false, spec, sound, build,
    trace: { href: 'https://milesapartuae.com/cdn/shop/files/manual.png?v=1741693596', w: 1440, h: 1440, tf: 'translate(-54.2,-467.3) scale(0.892)' } };
})();
