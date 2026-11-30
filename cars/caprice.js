'use strict';
/* =====================================================================
   شفروليه كابرس 2013 LS (خليجي) - 6.0L L77 V8 - قير 6L80 أوتوماتيك
   العداد متتبَّع من صورة العداد الرسمية + فيديو ليلي لكابرس خليجي:
   - الدورات 0-8 خطي من -120° إلى +120° (4 فوق بالنص)
   - السرعة غير خطية: 0-160 كل 20 = 24°، و160-240 مضغوطة، و100 فوق بالنص
   - أرقام مائلة، حلقة بيضاء رفيعة، إطار رمادي غامق، شاشة DIC سودا بكتابة بيضا
   ===================================================================== */
CARS.caprice = (() => {
  const ITAL = { 'font-style': 'italic', 'font-family': "'Century Gothic', 'Segoe UI', Arial, sans-serif" };
  const CL = { tach: { cx: 323.8, cy: 250 }, speedo: { cx: 869.3, cy: 250 }, R: 146.7 };

  const spec = {
    trans: 'auto', idle: 620, cutOn: 6250, cutOff: 6050, cutPN: 4000,
    ratios: [4.027, 2.364, 1.532, 1.152, 0.852, 0.667], rev: 3.064, fd: 2.92,
    tireR: 0.339, mass: 1890, vmax: 245 / 3.6, drag: 0.43, roll: 220,
    rearLoad: 0.52, cgH: 0.55, wb: 3.01, muS: 1.22, muK: 0.9,
    torque: [[0, 200], [600, 330], [1000, 380], [2000, 450], [3000, 495], [4000, 525],
             [4400, 530], [5000, 515], [5600, 485], [6000, 455], [6400, 420]],
    tachMax: 8000, spdMax: 240
  };
  // صوت V8 كروس بلين بعادم مزدوج
  const sound = {
    cyl: 8, order: [0, 1, 0, 1, 1, 0, 1, 0], cylVar: [1.0, 0.94, 1.05, 0.97, 1.03, 0.95, 1.07, 0.98],
    body: [68, 74], mid: [232, 255], rasp: [1300, 1450], comb: [0.0052, 0.0061], delay: 0.0011,
    mix: [0.75, 0.42], muff: 700, pulse: 115, stArm: 190, stMesh: 560
  };

  function dial(svg, o) {
    const g = el('g', null, svg);
    el('circle', { cx: o.cx, cy: o.cy, r: o.R + 11, fill: 'none', stroke: 'url(#bezelG)', 'stroke-width': 17 }, g);
    el('circle', { cx: o.cx, cy: o.cy, r: o.R + 19.5, fill: 'none', stroke: '#55585e', 'stroke-width': .9, opacity: .7 }, g);
    el('circle', { cx: o.cx, cy: o.cy, r: o.R + 2.5, fill: 'url(#faceG)' }, g);
    el('circle', { cx: o.cx, cy: o.cy, r: o.R + 3.2, fill: 'none', stroke: 'url(#lipG)', 'stroke-width': 1.4 }, g);
    const face = el('g', { class: 'ill', filter: 'url(#glow)' }, g);
    el('circle', { cx: o.cx, cy: o.cy, r: o.R, fill: 'none', stroke: '#e4e9ef', 'stroke-width': 1.6 }, face);
    for (const [v, len, w] of o.ticks) {
      const a = o.ang(v);
      const [ax, ay] = pol(o.cx, o.cy, o.R - 1.5, a), [bx, by] = pol(o.cx, o.cy, o.R - 1.5 - len, a);
      el('line', { x1: r1(ax), y1: r1(ay), x2: r1(bx), y2: r1(by), stroke: '#f2f5f9', 'stroke-width': w }, face);
    }
    for (const [v, s, size] of o.labels) {
      const [tx, ty] = pol(o.cx, o.cy, o.labelR, o.ang(v));
      txt(face, r1(tx), r1(ty), s, size, '#f3f6fa', ITAL);
    }
    for (const [s, dx, dy, size] of o.units) txt(face, o.cx + dx, o.cy + dy, s, size, '#eef1f5', ITAL);
    const needle = `M${o.cx - 3.4} ${o.cy + 6} L${o.cx - 1.2} ${o.cy - o.R + 5} L${o.cx + 1.2} ${o.cy - o.R + 5} L${o.cx + 3.4} ${o.cy + 6} Z`;
    const layer = el('g', null, g);              // لمبات التحذير المخفية داخل وجه العداد (تحت الإبرة)
    const n = el('g', { class: 'ndl', filter: 'url(#nglow)' }, g);
    el('path', { d: needle, fill: 'url(#needleG)' }, n);
    el('circle', { cx: o.cx, cy: o.cy, r: 18.6, fill: 'url(#hubG)', stroke: '#45474b', 'stroke-width': 1.4 }, g);
    el('circle', { cx: o.cx, cy: o.cy, r: 10.5, fill: '#151618', stroke: '#2c2d30', 'stroke-width': 1 }, g);
    const lo = o.ang(o.ticks[0][0]) - 2, hi = o.ang(o.ticks[o.ticks.length - 1][0]) + 3;
    return {
      layer,
      set(v) { n.setAttribute('transform', `rotate(${clamp(o.ang(Math.max(0, v)), lo, hi).toFixed(2)} ${o.cx} ${o.cy})`); }
    };
  }

  function smallGauge(svg, o) {
    const g = el('g', null, svg), R = 55;
    el('circle', { cx: o.cx, cy: o.cy, r: R + 7, fill: 'none', stroke: 'url(#bezelG)', 'stroke-width': 11 }, g);
    el('circle', { cx: o.cx, cy: o.cy, r: R + 1.5, fill: 'url(#faceG)' }, g);
    el('circle', { cx: o.cx, cy: o.cy, r: R + 2.2, fill: 'none', stroke: 'url(#lipG)', 'stroke-width': 1.1 }, g);
    const face = el('g', { class: 'ill', filter: 'url(#glow)' }, g);
    el('circle', { cx: o.cx, cy: o.cy, r: R, fill: 'none', stroke: '#dfe4ea', 'stroke-width': 1.3 }, face);
    const A = f => o.a0 + (o.a1 - o.a0) * f;
    for (let i = 0; i <= 8; i++) {
      const a = A(i / 8), red = (o.redHi && i >= 7) || (o.redLo && i <= 1), big = i % 4 === 0;
      const [ax, ay] = pol(o.cx, o.cy, R - 1.5, a), [bx, by] = pol(o.cx, o.cy, R - (big ? 11 : 6), a);
      el('line', { x1: r1(ax), y1: r1(ay), x2: r1(bx), y2: r1(by), stroke: red ? '#ff2a1c' : '#f2f5f9', 'stroke-width': big ? 2.8 : 1.5 }, face);
    }
    const [lx, ly] = pol(o.cx, o.cy, R - 22, A(0) + (o.a0 < 0 ? -14 : 14)), [hx, hy] = pol(o.cx, o.cy, R - 21, A(1));
    txt(face, r1(lx), r1(ly), o.lo, 15, '#f2f5f9', ITAL);
    txt(face, r1(hx), r1(hy), o.hi, 15, '#f2f5f9', ITAL);
    const ic = el('g', { transform: `translate(${o.cx - 9 + (o.a0 < 0 ? -6 : 6)},${o.cy - 30})`, fill: '#eef2f6' }, face);
    if (o.icon === 'temp') ic.innerHTML = '<rect x="7" y="0" width="4" height="13" rx="2"/><circle cx="9" cy="15" r="4"/><path d="M12 3h5M12 6h4M12 9h5M0 19c3-2 5 2 9 0s6 2 9 0" stroke="#eef2f6" stroke-width="1.4" fill="none"/>';
    else ic.innerHTML = '<rect x="2" y="1" width="9" height="17" rx="1.5"/><rect x="4" y="3" width="5" height="5" fill="#111"/><path d="M11 6h3l2 3v7c0 2-3 2-3 0v-4h-2" stroke="#eef2f6" stroke-width="1.5" fill="none"/>';
    const n = el('g', { class: 'ndl', filter: 'url(#nglow)' }, g);
    el('path', { d: `M${o.cx - 2.6} ${o.cy + 5} L${o.cx - 1} ${o.cy - R + 9} L${o.cx + 1} ${o.cy - R + 9} L${o.cx + 2.6} ${o.cy + 5} Z`, fill: 'url(#needleG)' }, n);
    el('circle', { cx: o.cx, cy: o.cy, r: 8, fill: 'url(#hubG)', stroke: '#3a3c40', 'stroke-width': 1 }, g);
    return { set(f) { n.setAttribute('transform', `rotate(${A(clamp(f, 0, 1)).toFixed(2)} ${o.cx} ${o.cy})`); } };
  }

  function icon(svg, kind, x, y, color) {
    const g = el('g', { transform: `translate(${x - 12},${y - 9})`, fill: color, filter: 'url(#lglow)' }, svg);
    if (kind === 'ce') g.innerHTML = '<path d="M2 6h3V4h4V2H7V0h8v2h-2v2h3l2 2h2V4h2v9h-2v-2h-2v3l-2 2H7l-2-2H2z"/>';
    if (kind === 'batt') g.innerHTML = '<rect x="1" y="4" width="22" height="14" rx="1.5"/><rect x="4" y="1" width="4" height="3"/><rect x="16" y="1" width="4" height="3"/><path d="M4 11h5M17 8.5v5M14.5 11h5" stroke="#000" stroke-width="1.6"/>';
    if (kind === 'belt') g.innerHTML = '<circle cx="11" cy="2.5" r="2.6"/><path d="M7 6h8l1 7h-3l-1 6h-3l-1-6H5z"/><path d="M6 17L16 6" stroke="#000" stroke-width="1.6"/>';
    if (kind === 'tpms') g.innerHTML = '<path d="M3 3c-3 5-3 11 0 15h18c3-4 3-10 0-15" fill="none" stroke="' + color + '" stroke-width="2.2"/><path d="M1 20h22" stroke="' + color + '" stroke-width="2"/><rect x="11" y="5" width="2.4" height="7" rx="1"/><circle cx="12.2" cy="15" r="1.4"/>';
    if (kind === 'tc') g.innerHTML = '<path d="M4 9l2-5h12l2 5h1v5h-2v2h-3v-2H8v2H5v-2H3V9z"/><path d="M5 22c2-3 3 3 5 0M14 22c2-3 3 3 5 0" stroke="' + color + '" stroke-width="1.6" fill="none"/><text x="12" y="13" font-size="6" font-weight="700" text-anchor="middle" font-family="Arial" fill="#000">OFF</text>';
    return g;
  }

  function build(svg) {
    svg.setAttribute('viewBox', '0 0 1200 470');
    const defs = el('defs', null, svg);
    defs.innerHTML = `
    <filter id="glow" x="-15%" y="-15%" width="130%" height="130%">
      <feGaussianBlur stdDeviation="1.8" result="b1"/><feGaussianBlur in="SourceGraphic" stdDeviation=".5" result="b2"/>
      <feMerge><feMergeNode in="b1"/><feMergeNode in="b2"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="nglow" x="-80%" y="-15%" width="260%" height="130%">
      <feGaussianBlur stdDeviation="3.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="lglow" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="tglow" x="-20%" y="-30%" width="140%" height="160%">
      <feGaussianBlur stdDeviation="1.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <linearGradient id="needleG" x1="0" x2="1"><stop offset="0" stop-color="#c8140c"/><stop offset=".5" stop-color="#ff3b26"/><stop offset="1" stop-color="#c8140c"/></linearGradient>
    <linearGradient id="bezelG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#47494e"/><stop offset=".45" stop-color="#232427"/><stop offset="1" stop-color="#151618"/></linearGradient>
    <radialGradient id="faceG"><stop offset="0" stop-color="#111214"/><stop offset=".65" stop-color="#08080a"/><stop offset="1" stop-color="#000"/></radialGradient>
    <linearGradient id="lipG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a9ea5"/><stop offset=".5" stop-color="#3b3d41"/><stop offset="1" stop-color="#202124"/></linearGradient>
    <linearGradient id="dicG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#202124"/><stop offset=".5" stop-color="#151618"/><stop offset="1" stop-color="#0d0e0f"/></linearGradient>
    <radialGradient id="hubG" cx=".4" cy=".35"><stop offset="0" stop-color="#3d3e42"/><stop offset="1" stop-color="#0d0d0e"/></radialGradient>`;

    el('circle', { cx: 458.8, cy: 75.5, r: 25, fill: '#080809', stroke: '#1c1d1f', 'stroke-width': 2 }, svg);
    el('circle', { cx: 734, cy: 75.5, r: 25, fill: '#080809', stroke: '#1c1d1f', 'stroke-width': 2 }, svg);

    const tachTicks = [];
    for (let v = 0; v <= 8000; v += 200) tachTicks.push(v % 1000 === 0 ? [v, 15, 3.4] : [v, 7.5, 1.6]);
    const tach = dial(svg, {
      ...CL.tach, R: CL.R, ang: v => -120 + v / 8000 * 240, ticks: tachTicks,
      labels: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(n => [n * 1000, String(n), 25.5]), labelR: 111,
      units: [['rpm', 0, 78, 15], ['x1000', 0, 93, 9.5]]
    });
    const spAng = v => v <= 160 ? -120 + v * 1.2 : 72 + (v - 160) * 0.6;
    const spTicks = [];
    for (let v = 0; v <= 160; v += 5) spTicks.push(v % 20 === 0 ? [v, 15, 3.2] : v % 10 === 0 ? [v, 10, 1.8] : [v, 6.5, 1.3]);
    for (let v = 170; v <= 240; v += 10) spTicks.push(v % 20 === 0 ? [v, 15, 3.2] : [v, 9, 1.6]);
    const spLabels = [];
    for (let v = 0; v <= 160; v += 20) spLabels.push([v, String(v), 20.5]);
    spLabels.push([180, '180', 14], [200, '200', 20.5], [220, '220', 14], [240, '240', 20.5]);
    const speedo = dial(svg, { ...CL.speedo, R: CL.R, ang: spAng, ticks: spTicks, labels: spLabels, labelR: 113, units: [['km/h', 8, 84, 15]] });
    const temp = smallGauge(svg, { cx: 96, cy: 345, a0: -95, a1: 45, lo: 'C', hi: 'H', redHi: true, icon: 'temp' });
    const fuel = smallGauge(svg, { cx: 1104, cy: 345, a0: 95, a1: -45, lo: 'E', hi: 'F', redLo: true, icon: 'fuel' });

    // لمبات التحذير في أماكنها الأصلية
    const L = {
      ce: icon(svg, 'ce', 132, 250, '#ff9a00'),
      batt: icon(svg, 'batt', 88, 262, '#ff2418'),
      belt: icon(svg, 'belt', 1070, 262, '#ff2418'),
      tc: icon(tach.layer, 'tc', CL.tach.cx + 33, CL.tach.cy - 44, '#ffa400'),
      tpms: icon(speedo.layer, 'tpms', CL.speedo.cx - 58, CL.speedo.cy - 44, '#ffa400')
    };

    // ===== شاشة DIC (ليلي): خلفية سودا وكتابة بيضا =====
    const m = el('g', { style: 'cursor:pointer' }, svg);
    el('rect', { x: 511, y: 132, width: 167, height: 254, rx: 8, fill: '#030303', stroke: '#26282b', 'stroke-width': 2 }, m);
    const lcd = el('g', { class: 'lcd' }, m);
    el('rect', { x: 518, y: 139, width: 153, height: 240, rx: 2, fill: 'url(#dicG)' }, lcd);
    const W = '#f3f5f7', B = { 'font-family': "'Arial Narrow', Arial, sans-serif", 'font-weight': 700, filter: 'url(#tglow)' };
    txt(lcd, 595, 159, 'USB', 15, W, B);
    el('path', { d: 'M652 157 L656 151.5 L660 157 Z M652 160 L656 165.5 L660 160 Z', fill: W }, lcd);
    el('path', { d: 'M524 181 L524 173.5 L666 173.5 L666 181', fill: 'none', stroke: W, 'stroke-width': 2.6, 'stroke-linejoin': 'round', filter: 'url(#tglow)' }, lcd);
    el('path', { d: 'M524 329 L524 336.5 L666 336.5 L666 329', fill: 'none', stroke: W, 'stroke-width': 2.6, 'stroke-linejoin': 'round', filter: 'url(#tglow)' }, lcd);
    const pages = [el('g', null, lcd), el('g', null, lcd), el('g', null, lcd)];
    const big = { 'font-family': "'Arial Black', Arial, sans-serif", 'font-weight': 900, filter: 'url(#tglow)', 'dominant-baseline': 'alphabetic' };
    const spdT = txt(pages[0], 624, 274, '0', 50, W, { ...big, 'text-anchor': 'end' });
    const kmhT = txt(pages[0], 627, 274, 'km/h', 16, W, { ...B, 'text-anchor': 'start', 'dominant-baseline': 'alphabetic' });
    const setSpeed = v => {
      const t = String(v);
      if (spdT.textContent === t) return;
      spdT.textContent = t;
      let w = 0, k = 30;
      try { w = spdT.getComputedTextLength(); k = kmhT.getComputedTextLength(); } catch (_) {}
      if (!w) w = t.length * 33;
      const x0 = 595 - (w + 3 + k) / 2;
      spdT.setAttribute('x', (x0 + w).toFixed(1)); kmhT.setAttribute('x', (x0 + w + 3).toFixed(1));
    };
    txt(pages[1], 595, 208, 'Odometer', 16, W, B);
    const odoT = txt(pages[1], 595, 232, '', 20, W, B);
    txt(pages[1], 595, 268, 'Trip', 16, W, B);
    const tripT = txt(pages[1], 595, 292, '', 20, W, B);
    const rangeT = txt(pages[2], 595, 220, '', 21, W, B);
    txt(pages[2], 595, 248, 'To Go', 21, W, B);
    const hrT = txt(pages[2], 595, 292, '', 21, W, B);
    const pop = el('g', null, lcd);
    el('rect', { x: 562, y: 215, width: 66, height: 66, rx: 9, fill: 'none', stroke: W, 'stroke-width': 3.2, filter: 'url(#tglow)' }, pop);
    const popT = txt(pop, 595, 249, '1', 50, W, { ...big });
    pop.style.display = 'none';
    const msg = el('g', null, lcd);
    const msgR = el('rect', { x: 545, y: 326, width: 115, height: 20, rx: 4, fill: W }, msg);
    const msgT = txt(msg, 602.5, 336.5, '', 12.5, '#111', { 'font-family': "'Arial Narrow', Arial", 'font-weight': 700 });
    msg.style.display = 'none';
    const gBox = el('rect', { x: 585, y: 344, width: 20, height: 19, rx: 3, fill: W }, lcd);
    const gearT = txt(lcd, 595, 354, 'P', 14, '#0c0c0c', { 'font-weight': 700, 'font-family': "'Arial Narrow', Arial" });
    let page = 0, msgUntil = 0, popUntil = 0;
    const showPage = () => {
      const now = performance.now(), popOn = now < popUntil;
      msg.style.display = now < msgUntil ? '' : 'none';
      pop.style.display = popOn ? '' : 'none';
      pages.forEach((p, i) => { p.style.display = !popOn && i === page ? '' : 'none'; });
    };
    m.addEventListener('click', () => { page = (page + 1) % 3; popUntil = 0; showPage(); });
    const setGear = g => {
      if (gearT.textContent === g) return;
      gearT.textContent = g;
      const w = g.length > 1 ? 30 : 20;
      gBox.setAttribute('width', w); gBox.setAttribute('x', 595 - w / 2);
    };
    showPage();

    return {
      message(text, ms) {
        msgT.textContent = text;
        const w = Math.max(70, text.length * 6.6 + 16);
        msgR.setAttribute('width', w); msgR.setAttribute('x', 595 - w / 2); msgT.setAttribute('x', 595);
        msgUntil = performance.now() + ms; showPage();
      },
      gearPopup(n) { popT.textContent = String(n); popUntil = performance.now() + 2500; showPage(); },
      // يتنادى كل فريم: d = { s, tach, spd, sweep (0..1 أو null), bulb }
      update(d) {
        const s = d.s, running = s.phase === 'run';
        let tempF = s.phase === 'off' ? 0 : s.coolant, fuelF = s.phase === 'off' ? 0 : s.fuel;
        if (d.sweep != null) {
          const k = d.sweep;
          tempF = s.t > 0.8 ? Math.max(k, s.coolant) : k; fuelF = s.t > 0.8 ? Math.max(k, s.fuel) : k;
        }
        svg.classList.toggle('lit', s.phase !== 'off');
        tach.set(d.tach); speedo.set(d.spd);
        temp.set(tempF); fuel.set(fuelF);
        const bulb = d.bulb;
        L.ce.style.opacity = bulb || (running && s.runT < 0.5) ? 1 : 0;
        L.batt.style.opacity = bulb ? 1 : 0;
        L.belt.style.opacity = bulb || (running && s.runT < 6) ? 1 : 0;
        L.tpms.style.opacity = bulb ? 1 : 0;
        L.tc.style.opacity = bulb || (s.phase !== 'off' && (!s.tc || (s.tcCut > 0.05 && (s.t * 4) % 1 < 0.5))) ? 1 : 0;
        setGear(s.sel === 'M' ? 'M' + (s.gear + 1) : s.sel);
        setSpeed(Math.round(s.dispSpeed));
        showPage();
        odoT.textContent = Math.floor(s.odo / 1000) + ' km';
        tripT.textContent = (Math.floor(s.trip / 100) / 10).toFixed(1) + ' km';
        rangeT.textContent = Math.round(s.fuel * 710) + ' km';
        hrT.textContent = Math.floor(s.hours / 3600) + ' hr';
      }
    };
  }

  return { id: 'caprice', name: 'كابرس 2013 - V8 6.0L أوتوماتيك', saveKey: 'caprice2013-v1', sweep: true, spec, sound, build };
})();
