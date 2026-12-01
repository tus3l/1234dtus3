'use strict';
/* ================= الصوت (من داخل المقصورة) ================= */
class EngineSound {
  setCar(cfg) { this.cfg = cfg; if (this.ready) { this.send({ cfg }); this.voice(); } }
  // رنين المقصورة لكل سيارة (cabin.boom / cabin.box بالديسيبل)
  voice() { const cb = (this.cfg && this.cfg.cabin) || {}; this.boom.gain.value = cb.boom != null ? cb.boom : 6; this.box.gain.value = cb.box != null ? cb.box : 2.5; this.trim.gain.value = cb.out != null ? cb.out : 1; }
  async init() {
    if (this.ctx) { if (this.ctx.state !== 'running') await this.ctx.resume(); return; }
    // الآيفون: يطلع الصوت حتى لو الجوال على الصامت
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (_) {}
    const AC = window.AudioContext || window.webkitAudioContext;
    let ctx;
    try { ctx = new AC({ latencyHint: 'interactive', sampleRate: 48000 }); } catch (_) { ctx = new AC(); }
    this.ctx = ctx;
    if (ctx.state !== 'running') ctx.resume();   // لازم داخل ضغطة المستخدم على الجوال
    let src;
    try {
      const code = `const V8Core=(${v8CoreFactory.toString()})();
class P extends AudioWorkletProcessor{constructor(){super();this.c=new V8Core(sampleRate);this.port.onmessage=e=>this.c.set(e.data);}
process(i,o){const out=o[0];this.c.process(out[0],out[1],out[2],out[0].length);return true;}}
registerProcessor('v8-engine',P);`;
      const url = URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
      await ctx.audioWorklet.addModule(url);
      src = new AudioWorkletNode(ctx, 'v8-engine', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [3] });
      this.send = p => src.port.postMessage(p);
    } catch (e) {
      console.warn('AudioWorklet غير متاح، استخدام البديل', e);
      const Core = v8CoreFactory(), c = new Core(ctx.sampleRate);
      src = ctx.createScriptProcessor(1024, 1, 3);
      src.onaudioprocess = ev => { const b = ev.outputBuffer; c.process(b.getChannelData(0), b.getChannelData(1), b.getChannelData(2), b.length); };
      this.send = p => c.set(p);
    }
    const split = ctx.createChannelSplitter(3), merge = ctx.createChannelMerger(2);
    src.connect(split);
    split.connect(merge, 0, 0); split.connect(merge, 1, 1);

    const master = this.master = ctx.createGain(); master.gain.value = 0.8;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12; comp.ratio.value = 3.5; comp.attack.value = 0.006; comp.release.value = 0.18;
    const conv = ctx.createConvolver(), len = Math.floor(ctx.sampleRate * 0.25);
    const ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4); }
    conv.buffer = ir;
    const rev = ctx.createGain(); rev.gain.value = 0.12;
    master.connect(comp); master.connect(conv); conv.connect(rev); rev.connect(comp); comp.connect(ctx.destination);

    // المكينة: الجدار والعزل يكتمون الحدة ويبقى الباص
    const shaper = ctx.createWaveShaper();
    const N = 2048, curve = new Float32Array(N), k = 1.6;
    for (let i = 0; i < N; i++) { const x = i / (N - 1) * 2 - 1; curve[i] = Math.tanh(k * x) / Math.tanh(k); }
    shaper.curve = curve; shaper.oversample = '2x';
    const cabin = this.cabin = ctx.createBiquadFilter(); cabin.type = 'lowpass'; cabin.Q.value = 0.9; cabin.frequency.value = 600;
    const cabin2 = this.cabin2 = ctx.createBiquadFilter(); cabin2.type = 'lowpass'; cabin2.Q.value = 0.5; cabin2.frequency.value = 1400;
    const boom = this.boom = ctx.createBiquadFilter(); boom.type = 'peaking'; boom.frequency.value = 85; boom.Q.value = 0.9; boom.gain.value = 6;
    const box = this.box = ctx.createBiquadFilter(); box.type = 'peaking'; box.frequency.value = 160; box.Q.value = 1.4; box.gain.value = 2.5;
    const synth = this.synth = ctx.createGain(); synth.gain.value = 1;
    merge.connect(shaper); shaper.connect(cabin); cabin.connect(cabin2); cabin2.connect(boom); boom.connect(box); box.connect(synth);
    const trim = this.trim = ctx.createGain(); trim.gain.value = 1; synth.connect(trim); trim.connect(master);

    // السلف المُولّد
    const sHP = ctx.createBiquadFilter(); sHP.type = 'highpass'; sHP.frequency.value = 80;
    const sLP = ctx.createBiquadFilter(); sLP.type = 'lowpass'; sLP.frequency.value = 3600; sLP.Q.value = 0.6;
    const sG = this.stG = ctx.createGain(); sG.gain.value = 3.2;
    split.connect(sHP, 2); sHP.connect(sLP); sLP.connect(sG); sG.connect(master);

    // سحب الهواء + صوت الطريق
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource(); noise.buffer = nb; noise.loop = true;
    const ib = this.ib = ctx.createBiquadFilter(); ib.type = 'bandpass'; ib.Q.value = 0.8; ib.frequency.value = 400;
    const ig = this.ig = ctx.createGain(); ig.gain.value = 0;
    noise.connect(ib); ib.connect(ig); ig.connect(synth); noise.start();
    const road = ctx.createBufferSource(); road.buffer = nb; road.loop = true; road.playbackRate.value = 0.7;
    const rf = ctx.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 450;
    const rg = this.rg = ctx.createGain(); rg.gain.value = 0;
    road.connect(rf); rf.connect(rg); rg.connect(master); road.start();

    // صرير الكفرات (التفحيط)
    const sq = ctx.createBufferSource(); sq.buffer = nb; sq.loop = true; sq.playbackRate.value = 1.3;
    const b1 = this.sqb1 = ctx.createBiquadFilter(); b1.type = 'bandpass'; b1.frequency.value = 1500; b1.Q.value = 9;
    const b2 = ctx.createBiquadFilter(); b2.type = 'bandpass'; b2.frequency.value = 2600; b2.Q.value = 12;
    const o1 = this.sqo1 = ctx.createOscillator(); o1.type = 'triangle'; o1.frequency.value = 1150;
    const o2 = this.sqo2 = ctx.createOscillator(); o2.type = 'sine'; o2.frequency.value = 2310;
    const og = ctx.createGain(); og.gain.value = 0.05;
    const sqG = this.sqG = ctx.createGain(); sqG.gain.value = 0;
    const sqLP = ctx.createBiquadFilter(); sqLP.type = 'lowpass'; sqLP.frequency.value = 2800;
    sq.connect(b1); sq.connect(b2); b1.connect(sqG); b2.connect(sqG);
    o1.connect(og); o2.connect(og); og.connect(sqG);
    sqG.connect(sqLP); sqLP.connect(master);
    sq.start(); o1.start(); o2.start();

    this.recs = {};
    this.ready = true;
    if (this.cfg) { this.send({ cfg: this.cfg }); this.voice(); }
  }
  // تسجيلات تشغيل حقيقية اختيارية لكل سيارة: sounds/<id>/start-cold.mp3 و start-hot.mp3 (أو start.mp3)
  async loadRecs(id) {
    if (!this.ready) return;
    if (this.recs[id]) return;
    const out = this.recs[id] = {};
    const dirs = id === 'caprice' ? [`sounds/${id}/`, 'sounds/'] : [`sounds/${id}/`];
    for (const dir of dirs) for (const [k, f] of [['cold', 'start-cold'], ['hot', 'start-hot'], ['any', 'start']]) {
      if (out[k]) continue;
      for (const ext of ['mp3', 'wav', 'm4a', 'ogg']) {
        try {
          const r = await fetch(`${dir}${f}.${ext}`);
          if (!r.ok) continue;
          const buf = await this.ctx.decodeAudioData(await r.arrayBuffer());
          out[k] = { buf, catchT: findCatch(buf) };
          break;
        } catch (_) { /* الملف غير موجود */ }
      }
    }
  }
  playStart(id, cold) {
    if (!this.ready || !this.recs[id]) return null;
    const R = this.recs[id];
    const r = (cold ? R.cold : R.hot) || R.any || R.cold || R.hot;
    if (!r) return null;
    const ctx = this.ctx, t = ctx.currentTime;
    const src = ctx.createBufferSource(); src.buffer = r.buf;
    const g = ctx.createGain(); g.gain.value = 1;
    src.connect(g); g.connect(this.master); src.start();
    this.synth.gain.setValueAtTime(0, t); this.stG.gain.setValueAtTime(0, t);
    this.rec = { src, g, end: t + r.buf.duration };
    src.onended = () => this.endRec(0.05);
    return r.catchT;
  }
  endRec(fade = 0.35) {
    if (!this.rec) return;
    const t = this.ctx.currentTime, r = this.rec; this.rec = null;
    r.g.gain.setTargetAtTime(0, t, fade / 3);
    setTimeout(() => { try { r.src.stop(); } catch (_) {} }, fade * 1000 + 300);
    this.synth.gain.setTargetAtTime(1, t, fade / 3);
    this.stG.gain.setValueAtTime(3.2, t + fade);
  }
  update(p) {
    if (!this.ready) return;
    this.send({ rpm: p.rpm, load: p.load, mode: p.mode, cut: p.cut, pop: p.pop, cold: p.cold, thr: p.thr });
    const t = this.ctx.currentTime;
    if (this.rec && (p.load > 0.25 || t > this.rec.end - 0.4)) this.endRec();
    const cb = (this.cfg && this.cfg.cabin) || {};
    this.cabin.frequency.setTargetAtTime((520 + p.rpm * 0.07 + p.load * 350) * (cb.cabK || 1), t, 0.05);
    this.cabin2.frequency.setTargetAtTime((1100 + p.rpm * 0.2 + p.load * 600) * (cb.cab2K || 1), t, 0.05);
    this.ib.frequency.setTargetAtTime(300 + p.rpm * 0.12, t, 0.05);
    const W = this.cfg && this.cfg.inductWot, ld = W ? clamp(((p.thr != null ? p.thr : p.load) - W[0]) / (W[1] - W[0]), 0, 1) ** 2 : p.load;
    this.ig.gain.setTargetAtTime(p.mode === 2 ? ld * clamp(p.rpm / 6000, 0, 1) * ((this.cfg && this.cfg.intake) || 0.07) : 0, t, 0.06);
    this.rg.gain.setTargetAtTime(clamp(p.speed / 60, 0, 1.2) * 0.035, t, 0.1);
    const sq = clamp(p.squeal, 0, 1);
    const wob = 1 + (Math.random() - 0.5) * 0.08 + Math.sin(t * 7) * 0.03;
    this.sqo1.frequency.setTargetAtTime(1050 * wob + sq * 180, t, 0.03);
    this.sqo2.frequency.setTargetAtTime(2200 * wob + sq * 250, t, 0.03);
    this.sqb1.frequency.setTargetAtTime(1400 * wob, t, 0.03);
    this.sqG.gain.setTargetAtTime(sq * 0.5, t, sq * 0.5 > this.sqG.gain.value ? 0.04 : 0.18);
  }
  volume(v) { if (this.master) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.05); }
}
// يحدد لحظة اشتغال المكينة في تسجيل التشغيل (قفزة قوية في الصوت بعد السلف)
function findCatch(buf) {
  const d = buf.getChannelData(0), sr = buf.sampleRate, win = Math.floor(sr * 0.02), rms = [];
  for (let i = 0; i + win < d.length; i += win) { let s = 0; for (let j = i; j < i + win; j++) s += d[j] * d[j]; rms.push(Math.sqrt(s / win)); }
  const early = rms.slice(Math.floor(0.1 / 0.02), Math.floor(0.6 / 0.02)).sort((a, b) => a - b);
  const base = early[Math.floor(early.length / 2)] || 0.01, peak = Math.max(...rms);
  for (let i = Math.floor(0.3 / 0.02); i < rms.length; i++) if (rms[i] > Math.max(base * 2.6, peak * 0.45)) return i * 0.02;
  return Math.min(1, buf.duration * 0.4);
}

/* ================= السيارة الحالية + الحالة + الحفظ ================= */
const sound = new EngineSound();
const els = { startBtn: $('startBtn'), tcBtn: $('tcBtn'), lightsBtn: $('lightsBtn'), gas: $('gas'), brake: $('brake'), clutch: $('clutch'), lever: $('lever'), gate: $('gate'), carSel: $('carSel') };
const TRACE = /[?&]trace/.test(location.search);
const input = { gas: 0, brake: 0, clutch: 0 };
let car = null, CAR = null, UI = null;
const s = {};
const torqueAt = rpm => curveAt(CAR.torque, rpm);

function loadSaved(key) { try { return JSON.parse(localStorage.getItem(key)) || {}; } catch (_) { return {}; } }
function freshState(sv) {
  const coolSince = sv.t ? (Date.now() - sv.t) / 1000 : 1e9;
  return {
    phase: 'off', t: 0, rpm: 0, v: 0, wv: 0, vs: 0, ww: 0, dir: 1, sel: 'P', gear: 0,
    slipping: false, tSlip: false, clLock: false, assist: null, thr: 0, brk: 0, shiftCool: 0,
    flare: 0, flareAmt: 0, crankT: 0.8, cut: false, pop: 0, peakThr: 0, dispSpeed: 0, accel: 0, shift: null, prevRpm: 0,
    tc: !!(CAR && CAR.tcDefault), tcCut: 0, lights: false, spinCool: 0, runT: 0, audioLoad: 0, cold: 0,
    odo: sv.odo || 0, trip: sv.trip || 0, tripA: sv.tripA || 0, tripB: sv.tripB || 0, hours: sv.hours || 0,
    coolant: 0.08 + ((sv.coolant || 0.08) - 0.08) * Math.exp(-coolSince / 1200),
    fuel: sv.fuel != null ? sv.fuel : 0.78, subFuel: sv.subFuel != null ? sv.subFuel : 0.6
  };
}
function save() {
  if (!car) return;
  try {
    localStorage.setItem(car.saveKey, JSON.stringify({ odo: s.odo, trip: s.trip, tripA: s.tripA, tripB: s.tripB, hours: s.hours,
      coolant: s.coolant, fuel: s.fuel, subFuel: s.subFuel, t: Date.now() }));
  } catch (_) {}
}
setInterval(save, 2000);
addEventListener('beforeunload', save);
const coldness = () => clamp((0.42 - s.coolant) / 0.32, 0, 1);

function loadCar(id) {
  if (car) save();
  car = CARS[id] || CARS.caprice; CAR = car.spec;
  const svg = $('cluster'); svg.innerHTML = ''; svg.classList.remove('lit');
  UI = car.build(svg);
  Object.keys(s).forEach(k => delete s[k]);
  Object.assign(s, freshState(loadSaved(car.saveKey)));
  sound.setCar(car.sound);
  sound.loadRecs(car.id);
  document.body.dataset.trans = CAR.trans;
  els.startBtn.classList.remove('running');
  els.tcBtn.classList.toggle('on', s.tc); els.tcBtn.classList.toggle('off', !s.tc);
  els.tcBtn.firstChild.textContent = (CAR.tcLabel || 'TC') + ' ';
  els.tcBtn.querySelector('small').textContent = s.tc ? 'ON' : 'OFF';
  els.lightsBtn.classList.toggle('on', s.lights);
  els.carSel.value = car.id;
  document.title = car.name;
  try { localStorage.setItem('car-sel', car.id); } catch (_) {}
  updateLever(); updateGate();
  if (TRACE && car.trace) {
    el('image', { href: car.trace.href, width: car.trace.w, height: car.trace.h, transform: car.trace.tf, opacity: .5, style: 'pointer-events:none' }, svg);
    svg.classList.add('lit');
  }
}

async function startStop() {
  els.startBtn.blur();
  if (s.phase === 'off') {
    if (CAR.trans === 'auto' && s.sel !== 'P' && s.sel !== 'N') { UI.message('Shift to Park', 2200); return; }
    // العادي: لازم يكون على N أو دايس كلتش
    if (CAR.trans === 'manual' && s.gear !== 0 && input.clutch < 0.8) { flash(els.gate); return; }
    await sound.init();
    sound.volume(+$('vol').value);
    await sound.loadRecs(car.id);
    s.phase = 'sweep'; s.t = 0;
  } else if (s.phase === 'run' && s.v < 1.5) {
    s.phase = 'off'; s.t = 0;
    els.startBtn.classList.remove('running');
    save();
  }
}
function flash(node) { node.classList.remove('warn'); void node.offsetWidth; node.classList.add('warn'); }
function toggleTC() {
  els.tcBtn.blur();
  s.tc = !s.tc;
  els.tcBtn.classList.toggle('on', s.tc); els.tcBtn.classList.toggle('off', !s.tc);
  els.tcBtn.querySelector('small').textContent = s.tc ? 'ON' : 'OFF';
  if (s.phase !== 'off' && car.id === 'caprice') UI.message(s.tc ? 'Traction Control On' : 'Traction Control Off', 2500);
}

/* ================= قير أوتوماتيك P R N D M (الكابرس) ================= */
function beginShift() {
  s.shift = { t: 0, dur: s.slipping ? 0.55 : s.thr > 0.6 ? 0.34 : 0.42, from: s.rpm };
}
function selectGear(g) {
  if (CAR.trans !== 'auto' || g === s.sel) return;
  const moving = s.v > 0.8;
  if (g === 'P' && s.v > 0.6) return;
  if (moving && ((g === 'R' && s.dir === 1) || ((g === 'D' || g === 'M') && s.dir === -1))) return;
  if (g === 'R') s.dir = -1;
  if ((g === 'D' || g === 'M') && !moving) s.dir = 1;
  if ((g === 'D' || g === 'M') && s.sel !== 'D' && s.sel !== 'M') {
    s.gear = 0;
    if (moving) { const wr = s.wv / (2 * Math.PI * CAR.tireR) * 60 * CAR.fd; while (s.gear < 5 && wr * CAR.ratios[s.gear] > 2600) s.gear++; }
  }
  if ((g === 'P' || g === 'N') && !moving) s.gear = 0;
  s.sel = g; beginShift(); s.shiftCool = 0.6;
  if (g === 'M') UI.gearPopup(s.gear + 1);
  updateLever();
}
function manualShift(dirn) {
  if (CAR.trans !== 'auto') return;
  if (s.sel === 'D') selectGear('M');
  if (s.sel !== 'M') return;
  const wheelRpm = s.wv / (2 * Math.PI * CAR.tireR) * 60 * CAR.fd;
  if (dirn > 0 && s.gear < 5) { s.gear++; beginShift(); UI.gearPopup(s.gear + 1); }
  else if (dirn < 0 && s.gear > 0) {
    if (wheelRpm * CAR.ratios[s.gear - 1] < 6000) { s.gear--; beginShift(); UI.gearPopup(s.gear + 1); }
    else UI.message('Shift Denied', 1200);
  }
  updateLever();
}
function updateLever() {
  for (const b of els.lever.querySelectorAll('button')) b.classList.toggle('on', b.dataset.g === s.sel);
  document.querySelector('.mshift').classList.toggle('on', s.sel === 'M');
}

/* ================= قير عادي (الباترول): R N 1-5 + كلتش ================= */
function selectStick(g) {
  if (CAR.trans !== 'manual' || g === s.gear || (s.assist && s.assist.gear === g)) return;
  if (g === -1 && s.vs > 1.5) { flash(els.gate); return; }       // الريوس ما يدخل والسيارة ماشية لقدام
  if (g > 0 && s.vs < -1.5) { flash(els.gate); return; }
  if (g === 0 || input.clutch > 0.7) { s.gear = g; s.clLock = false; s.assist = null; }
  else s.assist = { t: 0, gear: g, done: false };                  // تعشيق سريع: يدوس الكلتش ويفلته بنعومة
  updateGate();
}
function updateGate() {
  const g = s.assist ? s.assist.gear : s.gear;
  for (const b of els.gate.querySelectorAll('button')) b.classList.toggle('on', +b.dataset.mg === g);
}

/* ================= المحاكاة: أوتوماتيك ================= */
function phaseTick(dt, ignT) {
  // يرجع mode للصوت: 0 طافي، 1 سلف، 2 شغال
  if (s.phase === 'sweep') {
    if (s.t > ignT) {
      s.phase = 'crank'; s.t = 0;
      s.crankT = 0.5 + 0.65 * s.cold + Math.random() * 0.12;
      const rc = sound.playStart(car.id, s.cold > 0.5);
      if (rc != null) s.crankT = rc;
    }
    return 0;
  }
  if (s.phase === 'crank') {
    s.rpm = 210 * Math.min(1, s.t / 0.08);
    if (s.t > s.crankT) {
      s.phase = 'run'; s.t = 0; s.flare = 1; s.rpm = 380; s.runT = 0;
      s.flareAmt = 420 + 480 * s.cold;
      els.startBtn.classList.add('running');
    }
    return 1;
  }
  if (s.phase === 'run') {
    s.runT += dt; s.hours += dt;
    s.flare *= Math.exp(-dt * 1.3);
    s.coolant += dt * (0.5 - s.coolant) * (0.012 + 0.03 * s.thr);
    s.fuel = Math.max(0, s.fuel - dt * (0.000015 + s.thr * 0.00012));
    return 2;
  }
  s.coolant += dt * (0.08 - s.coolant) / 1200;
  return 0;
}
function popTick(dt) {
  if (s.thr > s.peakThr) s.peakThr = s.thr;
  if (input.gas < 0.05 && s.peakThr > 0.6 && s.thr < 0.15 && s.rpm > 3000) { s.pop = 1; s.peakThr = 0; }
  if (input.gas > 0.5 && s.thr > 0.2) s.pop = 0;
  s.pop *= Math.exp(-dt * 0.9);
  if (input.gas < 0.05 && s.thr < 0.05) s.peakThr = 0;
}

function stepAuto(dt) {
  s.t += dt;
  s.thr += clamp(input.gas - s.thr, -dt * 6, dt * 3.2);
  s.brk += clamp(input.brake - s.brk, -dt * 6, dt * 4);
  s.cold = coldness();
  const mode = phaseTick(dt, CAR.ignT || 1.6);
  const running = s.phase === 'run';
  const drive = s.sel === 'D' || s.sel === 'M' || s.sel === 'R';
  const inGear = running && drive;
  const ratio = () => (s.sel === 'R' ? CAR.rev : CAR.ratios[s.gear]) * CAR.fd;
  const toRpm = v => v / (2 * Math.PI * CAR.tireR) * 60;
  let locked = drive ? toRpm(s.wv) * ratio() : 0;
  let thrEff = 0;
  const brakeStand = s.brk > 0.15 && s.v < 1.5;

  if (running) {
    s.shiftCool -= dt;
    if (s.shift && (s.shift.t += dt) >= s.shift.dur) s.shift = null;
    s.spinCool = s.slipping ? 1.5 : Math.max(0, s.spinCool - dt);
    if (s.sel === 'D' && s.shiftCool <= 0) {
      const up = 1500 + s.thr * 4250;
      if (s.gear < 5 && locked > up && !brakeStand) { s.gear++; beginShift(); s.shiftCool = 0.9; }
      else if (s.gear > 0) {
        const lower = locked * CAR.ratios[s.gear - 1] / CAR.ratios[s.gear];
        const down = 1050 + s.thr * 1900;
        if ((locked < down && lower < (s.gear === 1 ? 3300 : 4300) && s.spinCool <= 0) || brakeStand) { s.gear--; beginShift(); s.shiftCool = 0.9; }
      }
      if (s.v < 0.3 && s.wv < 0.3 && s.thr < 0.05) s.gear = 0;
    } else if (s.sel === 'M') {
      if (s.gear > 0 && locked < 750 && !s.slipping) { s.gear--; beginShift(); }
    }
    locked = drive ? toRpm(s.wv) * ratio() : 0;
    const cutOn = drive ? CAR.cutOn : CAR.cutPN, cutOff = drive ? CAR.cutOff : CAR.cutPN - 150;
    if (s.rpm > cutOn) s.cut = true; else if (s.rpm < cutOff) s.cut = false;
    s.tcCut = s.tc && s.slipping ? Math.min(1, s.tcCut + dt * 8) : Math.max(0, s.tcCut - dt * 1.5);
    const sp = s.shift ? s.shift.t / s.shift.dur : 1;
    thrEff = s.cut ? 0 : s.thr * (s.shift && drive ? (s.slipping ? 0.85 : 0.7) + (s.slipping ? 0.15 : 0.3) * sp : 1) * (1 - 0.9 * s.tcCut);
    const idle = CAR.idle + 500 * s.cold + s.flareAmt * s.flare;
    let target, rate;
    if (drive) {
      const slip = s.thr * 2300 * clamp(1 - locked / 3600, 0, 1);
      target = Math.max(idle - (s.v < 0.3 ? 40 : 0), locked + slip);
      rate = target > s.rpm ? 7 : 9;
    } else {
      target = idle + s.thr * (CAR.cutPN + 300 - idle);
      rate = target > s.rpm ? 5.5 : 3.2;
    }
    if (drive && s.shift) { const e = sp * sp * (3 - 2 * sp); s.rpm = s.shift.from + (target - s.shift.from) * e; }
    else s.rpm += (target - s.rpm) * Math.min(1, dt * rate);
    if (drive && !s.shift && s.slipping && s.rpm < locked) s.rpm += (locked - s.rpm) * Math.min(1, dt * 25);
    if (s.cut) s.rpm -= 900 * dt;
    s.rpm += (Math.random() - 0.5) * (6 + 30 * s.cold);
  } else if (s.phase === 'off') {
    s.rpm = Math.max(0, s.rpm - (s.rpm * 2.5 + 200) * dt);
  }

  const m = CAR.mass, g = 9.81;
  let Fw = 0;
  if (inGear) {
    const conv = 1 + 0.45 * clamp(1 - locked / Math.max(s.rpm, 1), 0, 1);
    Fw = torqueAt(s.rpm) * thrEff * conv * ratio() * 0.86 / CAR.tireR;
    if (s.wv >= CAR.vmax) Fw = Math.min(Fw, CAR.drag * s.v * s.v + CAR.roll);
    if (locked > CAR.idle + 100) Fw -= (1 - s.thr) * (25 + s.rpm * 0.012) * ratio() / CAR.tireR;
    if (s.thr < 0.05) Fw += 650 * clamp(1 - s.v / 2.2, 0, 1);
    const rpmRate = (s.rpm - s.prevRpm) / dt;
    if (s.shift && rpmRate < 0) Fw += Math.min(4500, -rpmRate * 0.10472 * 0.22 * ratio() * 0.86 / CAR.tireR);
  }
  const Fres = s.v > 0.01 ? CAR.drag * s.v * s.v + CAR.roll : 0;
  const Fb = s.brk * 9.6 * m, FbF = Fb * 0.65, FbR = Fb * 0.35;
  // الحمل على الكفرات الدافعة: الخلفي يزيد مع التسارع، والأمامي (سوناتا) ينقص
  const Nr = m * g * CAR.rearLoad + (CAR.drive === 'fwd' ? -1 : 1) * m * clamp(s.accel, -8, 8) * CAR.cgH / CAR.wb;
  const v0 = s.v;
  if (s.sel === 'P') { s.v = 0; s.wv = 0; s.slipping = false; }
  else {
    if (!s.slipping && Fw - FbR > CAR.muS * Nr) s.slipping = true;
    if (s.slipping) {
      const muK = 0.72 + 0.23 * Math.exp(-(s.wv - s.v) / 4);
      const Ft = muK * Nr;
      const meq = 22 + 0.25 * ratio() * ratio() / (CAR.tireR * CAR.tireR);
      s.wv = Math.max(0, s.wv + clamp((Fw - Ft - (s.wv > 0.05 ? FbR : 0)) / meq, -13, 80) * dt);
      const net = Ft - Fres;
      if (s.v < 0.05 && net <= FbF) s.v = 0;
      else s.v = Math.max(0, s.v + (net - FbF) / m * dt);
      if (s.wv <= s.v + 0.15 || !inGear) { s.slipping = false; s.wv = s.v; }
    } else {
      if (s.v < 0.05) { const net = Fw - Fb; s.v = net > Fres ? s.v + (net - Fres) / m * dt : 0; }
      else s.v = Math.max(0, s.v + (Fw - Fres - Fb) / m * dt);
      s.wv = s.v;
    }
  }
  s.accel += ((s.v - v0) / dt - s.accel) * Math.min(1, dt * 5);
  s.prevRpm = s.rpm;
  s.odo += s.wv * dt; s.trip += s.wv * dt;
  popTick(dt);
  s.audioLoad = running ? clamp(Math.max(thrEff * (drive ? 1 : 0.55), s.flare * 0.65), 0, 1) : 0;
  sound.update({ rpm: s.rpm, load: s.audioLoad, mode, cut: s.cut, pop: s.pop, speed: s.v, cold: s.cold, thr: s.thr,
    squeal: s.slipping ? clamp((s.wv - s.v) / 3, 0, 1) * (s.v < 25 ? 1 : 0.7) : 0 });
}

/* ================= المحاكاة: قير عادي مع كلتش (فيزياء حقيقية) =================
   ثلاث أجسام: المكينة (عزم قصور Ie)، الكفر الخلفي (Iw)، والسيارة (الكتلة).
   الكلتش: يا قافل (المكينة والكفر وحدة وحدة)، يا يزحف بعزم = سعة الكلتش حسب دعسة الدواسة.
   الكفر: يا ماسك، يا يزحف (تفحيط) باحتكاك أقل. والمكينة تطفى لو الدورات نزلت تحت ~300. */
function stepManual(dt) {
  s.t += dt;
  s.thr += clamp(input.gas - s.thr, -dt * 7, dt * 4);
  s.brk += clamp(input.brake - s.brk, -dt * 6, dt * 4);
  s.cold = coldness();
  // الكلتش: دعسة اللاعب، أو تعشيق سريع آلي لو غيّر القير بدون كلتش
  let clu = input.clutch;
  if (s.assist) {
    const a = s.assist; a.t += dt;
    if (a.t < 0.14) clu = 1;
    else {
      if (!a.done) { s.gear = a.gear; a.done = true; s.clLock = false; }
      const k = clamp((a.t - 0.14) / 0.4, 0, 1);
      clu = Math.max(clu, 1 - k);
      if (k >= 1) s.assist = null;
    }
  }
  const mode = phaseTick(dt, 1.0);
  const running = s.phase === 'run';
  const C = CAR, r = C.tireR, m = C.mass, g = 9.81, eta = 0.9;
  const G = s.gear === 0 ? 0 : (s.gear < 0 ? -C.rev : C.ratios[s.gear - 1]) * C.fd;
  const engage = G === 0 ? 0 : clamp((0.88 - clu) / 0.6, 0, 1);      // نقطة المسكة تدريجية
  const cap = C.clutchT * Math.pow(engage, 2.5);
  if (cap < 1) s.clLock = false;
  const idleT = C.idle + 450 * s.cold + s.flareAmt * s.flare;
  // الكَت: العادي يقطع كله ويرجع (عن عن)، والـ softCut يقطع سلندرات بالتدريج ويثبت الدورات على الحد (شللل)
  if (C.softCut) s.cut = false;
  else if (s.rpm > C.cutOn) s.cut = true; else if (s.rpm < C.cutOff) s.cut = false;
  const thrEff = running && !s.cut ? s.thr : 0;
  let cutAcc = 0;
  const Fb = s.brk * 9.6 * m, FbF = Fb * 0.65, FbR = Fb * 0.35;
  const Nr = Math.max(1000, m * g * C.rearLoad + m * clamp(s.accel, -8, 8) * C.cgH / C.wb);
  const Jw = C.Iw + m * r * r;

  let we = s.rpm * Math.PI / 30, ww = s.ww, v = s.vs;
  const v0 = v;
  const NS_ = 12, h = dt / NS_;
  for (let i = 0; i < NS_; i++) {
    if (s.phase === 'crank') { we = s.rpm * Math.PI / 30; }
    const rpm = we * 30 / Math.PI;
    let Te = 0;
    // دواسة البنزين: فتحة صغيرة على دورات واطية تعطي أغلب العزم (مثل البوابة الحقيقية)
    const tf = thrEff > 0 ? 1 - Math.pow(1 - thrEff, 1 + 1.2 * clamp(1 - rpm / 6000, 0, 1)) : 0;
    // الكَت الناعم: الكمبيوتر يشوف الدورات متأخرة شوي (cutDelay) ويخفف العزم تدريجياً (cutLag)
    // => الدورات تموج حول الحد بسرعة (~7Hz في الربع) بدل ما تطيح وترجع
    let cl = 0;
    if (C.softCut) {
      const H = s.cutHist || (s.cutHist = { b: new Float32Array(256), i: 0 });
      H.i = (H.i + 1) & 255; H.b[H.i] = rpm;
      const rd = H.b[(H.i - Math.min(255, Math.round((C.cutDelay || 0) / h))) & 255];
      const tgt = running ? clamp((rd - (C.cutOn - C.cutBand)) / C.cutBand, 0, 1) : 0;
      s.clF = (s.clF || 0) + (tgt - (s.clF || 0)) * (1 - Math.exp(-h / (C.cutLag || 1e-4)));
      cl = s.clF;
    }
    cutAcc += cl;
    if (running) Te = tf * torqueAt(rpm) * (1 - cl) + clamp((idleT - rpm) * 0.18, 0, 110) * (1 - tf);
    const Tf = rpm > 1 ? 16 + rpm * 0.011 : 0;
    const Fres = Math.abs(v) > 0.03 ? Math.sign(v) * (C.drag * v * v + C.roll) : 0;
    const sgnV = Math.abs(v) > 0.03 ? Math.sign(v) : 0;
    const crank = s.phase === 'crank';

    if (!s.tSlip) {
      // الكفر ماسك: الكفر + السيارة جسم واحد
      const brakeT = sgnV * Fb * r;
      if (s.clLock && G !== 0 && !crank) {
        const J = Jw + C.Ie * G * G;
        let dww = ((Te - Tf) * G * eta - Fres * r - brakeT) / J;
        if (sgnV === 0 && Math.abs((Te - Tf) * G * eta) <= Fb * r) { dww = 0; ww = 0; }
        const Tcl = Te - Tf - C.Ie * dww * G;
        const Ft = (Tcl * G * eta - C.Iw * dww) / r;
        if (Math.abs(Tcl) > cap) s.clLock = false;
        else if (Math.abs(Ft) > C.muS * Nr) { s.tSlip = true; }
        if (s.clLock && !s.tSlip) { ww += dww * h; v = ww * r; we = ww * G; continue; }
      }
      const slip0 = we - ww * G;
      const Tc = G !== 0 && cap > 0 && !crank ? cap * Math.sign(slip0) : 0;
      const dwe = (Te - Tf - Tc) / C.Ie;
      let dww = (Tc * G * eta - Fres * r - brakeT) / Jw;
      if (sgnV === 0 && Math.abs(Tc * G * eta) <= Fb * r) { dww = 0; ww = 0; }
      if (Math.abs((Tc * G * eta - C.Iw * dww) / r) > C.muS * Nr && G !== 0) s.tSlip = true;
      if (!crank) we += dwe * h;
      ww += dww * h; v = ww * r;
      const slip1 = we - ww * G;
      if (G !== 0 && cap > 0 && !crank && Math.sign(slip0) !== Math.sign(slip1)) {
        const J2 = Jw / (G * G), wl = (C.Ie * we + J2 * ww * G) / (C.Ie + J2);
        we = wl; ww = wl / G; v = ww * r; s.clLock = true;
      }
    } else {
      // الكفر يزحف (تفحيط): الكفر لحاله والسيارة لحالها
      const rel = ww * r - v;
      const muK = C.muK * (0.82 + 0.18 * Math.exp(-Math.abs(rel) / 4));
      const Ftire = muK * Nr * Math.sign(rel);
      const brakeW = (Math.abs(ww) > 0.05 ? Math.sign(ww) : 0) * FbR * r;
      let dv = (Ftire - Fres - sgnV * FbF) / m;
      if (sgnV === 0 && Math.abs(Ftire) <= FbF) dv = 0;
      if (s.clLock && G !== 0 && !crank) {
        const J = C.Iw + C.Ie * G * G;
        const dww = ((Te - Tf) * G * eta - Ftire * r - brakeW) / J;
        const Tcl = Te - Tf - C.Ie * dww * G;
        if (Math.abs(Tcl) <= cap) {
          ww += dww * h; we = ww * G; v += dv * h;
          if (Math.abs(ww * r - v) < 0.15) { s.tSlip = false; ww = v / r; we = ww * G; }
          continue;
        }
        s.clLock = false;
      }
      const slip0 = we - ww * G;
      const Tc = G !== 0 && cap > 0 && !crank ? cap * Math.sign(slip0) : 0;
      const dwe = (Te - Tf - Tc) / C.Ie;
      const dww = (Tc * G * eta - Ftire * r - brakeW) / C.Iw;
      if (!crank) we += dwe * h;
      ww += dww * h; v += dv * h;
      const slip1 = we - ww * G;
      if (G !== 0 && cap > 0 && !crank && Math.sign(slip0) !== Math.sign(slip1)) {
        const J2 = C.Iw / (G * G), wl = (C.Ie * we + J2 * ww * G) / (C.Ie + J2);
        we = wl; ww = wl / G; s.clLock = true;
      }
      if (Math.abs(ww * r - v) < 0.15 || G === 0 && Math.abs(ww * r - v) < 1) { s.tSlip = false; ww = v / r; if (s.clLock && G !== 0) we = ww * G; }
    }
    if (we < 0) we = 0;
  }
  if (s.phase !== 'crank') s.rpm = we * 30 / Math.PI;
  if (running) s.rpm += (Math.random() - 0.5) * (5 + 25 * s.cold);
  s.cutLvl = C.softCut ? cutAcc / NS_ : 0;
  // المكينة تطفى لو الدورات طاحت
  if (running && s.rpm < 300 && s.runT > 0.6) {
    s.phase = 'off'; s.t = 0; els.startBtn.classList.remove('running'); s.clLock = false;
  }
  s.ww = ww; s.vs = v;
  s.v = Math.abs(v); s.wv = Math.abs(ww * r); s.dir = v < -0.05 ? -1 : 1;
  s.slipping = s.tSlip;
  s.accel += ((v - v0) / dt - s.accel) * Math.min(1, dt * 5);
  s.odo += s.wv * dt; s.trip += s.wv * dt; s.tripA += s.wv * dt; s.tripB += s.wv * dt;
  if (running) s.fuel = Math.max(0, s.fuel - dt * 0.00004 * s.thr);
  popTick(dt);
  const nl = C.softCut ? 0.8 * (1 - (C.cutLoad || 0) * s.cutLvl) : 0.55;   // على N
  s.audioLoad = running ? clamp(Math.max(thrEff * (G !== 0 && engage > 0.3 ? 1 - (C.cutLoad || 0) * (s.cutLvl || 0) : nl), s.flare * 0.65), 0, 1) : 0;
  sound.update({ rpm: s.rpm, load: s.audioLoad, mode, cut: C.softCut ? (s.thr > 0.05 ? s.cutLvl : 0) : s.cut, pop: s.pop, speed: s.v, cold: s.cold, thr: s.thr,
    squeal: s.tSlip ? clamp(Math.abs(ww * r - v) / 3, 0, 1) : 0 });
}

function render(dt) {
  s.dispSpeed += (s.wv * 3.6 - s.dispSpeed) * Math.min(1, dt * 7);
  let tach = s.rpm + (s.phase === 'crank' ? 25 * Math.sin(s.t * 84) : 0), spd = s.dispSpeed, sweep = null;
  if (s.phase === 'sweep' && car.sweep) {
    const e = s.t < 0.8 ? s.t / 0.8 : Math.max(0, 1 - (s.t - 0.8) / 0.8);
    sweep = e * e * (3 - 2 * e);
    tach = CAR.tachMax * sweep; spd = CAR.spdMax * sweep;
  }
  UI.update({ s, tach, spd, sweep, dt, bulb: s.phase === 'sweep' || s.phase === 'crank' });
  if (TRACE) $('cluster').classList.add('lit');
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!(dt > 0)) { requestAnimationFrame(frame); return; }
  if (CAR.trans === 'manual') stepManual(dt); else stepAuto(dt);
  render(dt);
  requestAnimationFrame(frame);
}

/* ================= التحكم ================= */
const pedals = {};
function bindPedal(node, key) {
  const bar = $(key + 'Bar');
  let y0 = 0, active = false;
  const set = d => {
    input[key] = d;
    node.style.setProperty('--d', d.toFixed(3));
    bar.style.height = (d * 100).toFixed(1) + '%';
    node.classList.toggle('on', d > 0.02);
  };
  pedals[key] = set;
  node.addEventListener('pointerdown', e => {
    e.preventDefault(); active = true; y0 = e.clientY;
    try { node.setPointerCapture(e.pointerId); } catch (_) {}
    set(0);
  });
  node.addEventListener('pointermove', e => {
    if (!active) return;
    const travel = Math.max(90, node.offsetHeight * 0.95);
    set(clamp((e.clientY - y0) / travel, 0, 1));
  });
  const end = () => { if (active) { active = false; set(0); } };
  node.addEventListener('pointerup', end);
  node.addEventListener('pointercancel', end);
  node.addEventListener('lostpointercapture', end);
  node.addEventListener('contextmenu', e => e.preventDefault());
  set(0);
}
bindPedal(els.gas, 'gas');
bindPedal(els.brake, 'brake');
bindPedal(els.clutch, 'clutch');
els.startBtn.addEventListener('click', startStop);
els.tcBtn.addEventListener('click', toggleTC);
const toggleLights = () => { els.lightsBtn.blur(); s.lights = !s.lights; els.lightsBtn.classList.toggle('on', s.lights); };
els.lightsBtn.addEventListener('click', toggleLights);
for (const b of els.lever.querySelectorAll('button')) b.addEventListener('click', () => { b.blur(); selectGear(b.dataset.g); });
for (const b of els.gate.querySelectorAll('button')) b.addEventListener('click', () => { b.blur(); selectStick(+b.dataset.mg); });
$('mUp').addEventListener('click', e => { e.currentTarget.blur(); manualShift(1); });
$('mDown').addEventListener('click', e => { e.currentTarget.blur(); manualShift(-1); });
$('vol').addEventListener('input', e => sound.volume(+e.target.value));
els.carSel.addEventListener('change', e => { e.target.blur(); loadCar(e.target.value); });

const KEYS = { ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake' };
const GEARS = { KeyP: 'P', KeyR: 'R', KeyN: 'N', KeyD: 'D', KeyM: 'M' };
const STICK = { Digit1: 1, Digit2: 2, Digit3: 3, Digit4: 4, Digit5: 5, Numpad1: 1, Numpad2: 2, Numpad3: 3, Numpad4: 4, Numpad5: 5, KeyR: -1, KeyN: 0, Digit0: 0, Numpad0: 0 };
const CLUTCH = { KeyC: 1, ShiftLeft: 1, ShiftRight: 1 };
addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'SELECT') return;
  if (KEYS[e.code]) { e.preventDefault(); if (!e.repeat) pedals[KEYS[e.code]](1); return; }
  if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !e.repeat) { e.preventDefault(); startStop(); return; }
  if (e.code === 'KeyL' && !e.repeat) { toggleLights(); return; }
  if (CAR.trans === 'manual') {
    if (CLUTCH[e.code]) { if (!e.repeat) pedals.clutch(1); return; }
    if (e.code in STICK && !e.repeat) selectStick(STICK[e.code]);
  } else {
    if (GEARS[e.code] && !e.repeat) selectGear(GEARS[e.code]);
    else if ((e.code === 'KeyE' || e.code === 'Equal' || e.code === 'NumpadAdd') && !e.repeat) manualShift(1);
    else if ((e.code === 'KeyQ' || e.code === 'Minus' || e.code === 'NumpadSubtract') && !e.repeat) manualShift(-1);
  }
});
addEventListener('keyup', e => {
  if (KEYS[e.code]) pedals[KEYS[e.code]](0);
  if (CLUTCH[e.code]) pedals.clutch(0);
});
addEventListener('blur', () => { pedals.gas(0); pedals.brake(0); pedals.clutch(0); });
// الجوال: لو طلع من المتصفح يسكت الصوت ويرخي الدواسات، ويرجع مع أول لمسة
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { pedals.gas(0); pedals.brake(0); pedals.clutch(0); if (sound.ctx) sound.ctx.suspend(); save(); }
  else if (sound.ctx && s.phase !== 'off') sound.ctx.resume();
});
addEventListener('pointerdown', () => { if (sound.ctx && sound.ctx.state !== 'running' && !document.hidden) sound.ctx.resume(); }, true);

// تشغيل أول سيارة
els.carSel.innerHTML = Object.values(CARS).map(c => `<option value="${c.id}">${c.name}</option>`).join('');
const want = new URLSearchParams(location.search).get('car');
let first = 'caprice';
try { first = want || localStorage.getItem('car-sel') || 'caprice'; } catch (_) {}
loadCar(CARS[first] ? first : 'caprice');
requestAnimationFrame(frame);
