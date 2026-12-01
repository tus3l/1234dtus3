/*
 * محرّك صوت المكاين (V8 الكابرس / 6 سلندر TB48 الباترول) - يتضبط لكل سيارة عن طريق cfg
 * - نبضة ضغط عادم حقيقية لكل سلندر (عرضها ~130 درجة كرنك، تتغير مع الدورات)
 * - ترتيب الإشعال 1-8-7-2-6-5-4-3 مع بنكين مستقلين => بربرة الـ V8 الكروس بلين
 * - مواسير لها رنين (comb) + سلانسيه (فلتر) + اضطراب هواء تحت الحمل
 */
function v8CoreFactory() {
  'use strict';
  function bp(f, Q, sr) {
    const w = 2 * Math.PI * f / sr, al = Math.sin(w) / (2 * Q), a0 = 1 + al;
    return { b0: al / a0, b2: -al / a0, a1: -2 * Math.cos(w) / a0, a2: (1 - al) / a0, x1: 0, x2: 0, y1: 0, y2: 0 };
  }
  function bq(f, x) {
    const y = f.b0 * x + f.b2 * f.x2 - f.a1 * f.y1 - f.a2 * f.y2;
    f.x2 = f.x1; f.x1 = x; f.y2 = f.y1; f.y1 = y;
    return y;
  }
  const SLOTS = 4;

  class V8Core {
    constructor(sr) {
      this.sr = sr;
      this.rpm = 0; this.load = 0; this.tr = 0; this.tl = 0;
      this.mode = 0; this.cut = false; this.popLvl = 0; this.thr = 1; this.wg = 1; this.wgS = 1;
      this.toNext = 90; this.idx = 0;
      this.configure({});
      this.seed = 0x2f6b1a3; this.cPh = 0; this.aPh = 0; this.mPh = 0; this.pPh = 0; this.stEnv = 0; this.spd = 0; this.stN = 0;
      this.stT = 0; this.catchT = -1; this.clkT = -1; this.relT = -1; this.relDone = true;
      this.cold = 0; this.buzz = 0; this.cph = 0;
      this.mNoise = bp(1150, 1.1, sr); this.mNoise2 = bp(2900, 1.6, sr); this.whine = bp(560, 14, sr); this.wk = 0;
      this.kMuff = 0.1; this.kc = 0; this.spDec = Math.exp(-1 / (sr * 0.0018));
    }
    // إعداد المكينة: عدد السلندرات، ترتيب الإشعال على مجموعتين عادم، رنين المواسير، السلف
    configure(c) {
      const sr = this.sr;
      const C = this.cfg = Object.assign({
        cyl: 8,
        order: [0, 1, 0, 1, 1, 0, 1, 0],          // V8 كروس بلين 1-8-7-2-6-5-4-3
        cylVar: [1.0, 0.94, 1.05, 0.97, 1.03, 0.95, 1.07, 0.98],
        body: [68, 74], mid: [232, 255], rasp: [1300, 1450], comb: [0.0052, 0.0061],
        delay: 0.0011, mix: [0.75, 0.42], muff: 700, muffRpm: 0.12, muffLd: 900, pulse: 115, ampBase: 0.28, ampLoad: 0.72,
        stArm: 190, stMesh: 560,
        vary: 1,          // تفاوت الاحتراق (لوب) — المكاين الحديثة الصغيرة ناعمة جداً
        spike: 0.55,      // حدة ضربة فتح البلف
        pgain: 1,         // قوة نبضات العادم
        tone: null,       // نغمات رتب المكينة [[الرتبة، الشدة]] (طنين الأربع سلندر)
        tick: 0,          // طقطقة البخاخات/البلوف
        toneLoad: 0.7,
        cutSkip: 0.72,    // نسبة السلندرات اللي تنقطع وقت الكَت (تتضرب في مستوى الكَت 0..1)
        cutPop: 0.3,      // احتمال فرقعة مع كل سلندر مقطوع
        cutHiss: 0,       // شهقة هوا مع كل سلندر مقطوع (الهوا يمر بدون احتراق) => "شللل"
        cutEven: false,
        cutRank: null, cutJit: 0.12, cutAtt: 0, cutW: null,
        induct: 0,        // سحب هوا الفلتر المفتوح: نبضة سحب مع كل سلندر حتى وقت الكَت
        inductWot: null,  // [من، إلى] فتحة الدعسة: نغمة الفلتر تطلع بس قرب الفل ثروتل (البوابة مفتوحة كلها)
        inductF: [520, 2900], inductQ: [1.3, 0.8], inductHiss: 0.3, cutHissF: [3400, 0.75]
      }, c || {});
      this.tickF = bp(4300, 2.2, sr); this.tickE = 0; this.th = 0;
      this.inRoar = bp(C.inductF[0], C.inductQ[0], sr); this.inHiss = bp(C.inductF[1], C.inductQ[1], sr); this.cutHF = bp(C.cutHissF[0], C.cutHissF[1], sr);
      this.inE = 0; this.hsE = 0; this.cutAcc = 0; this.inDec = 0.99; this.hsDec = Math.exp(-1 / (sr * 0.006));
      this.ncyl = C.cyl; this.order = C.order; this.cyl = C.cylVar;
      this.idx = 0; this.toNext = 720 / C.cyl;
      this.banks = [0, 1].map(b => ({
        pt: new Float32Array(SLOTS), pw: new Float32Array(SLOTS), pa: new Float32Array(SLOTS), act: new Uint8Array(SLOTS),
        comb: new Float32Array(Math.round(sr * C.comb[b])), cpos: 0, cl: 0,
        lp1: 0, lp2: 0, lp3: 0,
        body: bp(C.body[b], 1.1, sr), mid: bp(C.mid[b], 2.2, sr), rasp: bp(C.rasp[b], 0.9, sr),
        dcx: 0, dcy: 0, pop: 0, nprev: 0, sp: 0
      }));
      this.dlen = Math.max(1, Math.round(sr * C.delay));
      this.dbuf = new Float32Array(this.dlen); this.dpos = 0;
    }
    rnd() { this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0; return this.seed / 4294967296; }
    set(p) {
      if ('cfg' in p) this.configure(p.cfg);
      if ('rpm' in p) this.tr = p.rpm;
      if ('load' in p) this.tl = p.load;
      if ('mode' in p) {
        if (p.mode === 1 && this.mode !== 1) { // تعشيق السلف: طقة السلونويد
          this.clkT = 0; this.stT = 0; this.stEnv = 0; this.spd = 0; this.catchT = -1; this.relDone = false;
        }
        if (this.mode === 1 && p.mode !== 1) { this.catchT = 0; this.relDone = false; } // المكينة مسكت: السلف يفلت
        this.mode = p.mode;
      }
      if ('cut' in p) this.cut = p.cut;
      if ('thr' in p && p.thr != null) this.thr = p.thr;
      if ('pop' in p) this.popLvl = p.pop;
      if ('cold' in p) this.cold = p.cold;
    }
    pulse(b, amp, widthDeg) {
      const B = this.banks[b];
      let s = 0;
      for (let i = 0; i < SLOTS; i++) if (!B.act[i]) { s = i; break; } else if (B.pt[i] / B.pw[i] > B.pt[s] / B.pw[s]) s = i;
      const rpm = Math.max(this.rpm, 120);
      B.act[s] = 1; B.pt[s] = 0; B.pa[s] = amp;
      B.pw[s] = Math.max(0.0012, widthDeg / (rpm * 6)); // ثواني
      B.sp += amp; // ضربة فتح البلف (blowdown) الحادة
    }
    fire() {
      const i = this.idx, b = this.order[i];
      this.idx = (i + 1) % this.ncyl;
      if (this.mode === 0) return;
      if (this.mode === 1) { this.pulse(b, 0.16 * this.cyl[i] * (0.8 + 0.4 * this.rnd()), 95); return; } // ضغط بدون احتراق (السلف)
      const ld = this.load;
      // الهوا ينسحب من الفلتر مع كل سلندر حتى لو البنزين مقطوع
      // cutAtt: الكمبيوتر يسكّر البوابة شوي وقت الكَت (ETCS) => كل سلندر أضعف بدون ما يتغير طابع الصوت
      // cutW: وزن لكل سلندر (نفس النمط كل دورة => رفرفة بتردد الدورة ~47Hz عند 5600)
      const att = Math.max(0, 1 - this.cfg.cutAtt * (+this.cut) * (this.cfg.cutW ? this.cfg.cutW[i] : 1));
      // inductWot: على نص دعسة البوابة شبه مسكرة وتكتم السحب => الفلتر ما ينسمع إلا على الفل ثروتل
      const W = this.cfg.inductWot, wg = this.wg = W ? Math.pow(Math.min(1, Math.max(0, (this.thr - W[0]) / (W[1] - W[0]))), 2) : 1;
      if (this.cfg.induct) this.inE += (W ? wg : 0.12 + 0.88 * ld) * (0.85 + 0.3 * this.rnd()) * att;
      const skip = (+this.cut) * this.cfg.cutSkip;
      let doSkip = false;
      if (skip > 0) {
        // cutEven: توزيع القطع بالتساوي على السلندرات (رجفة سريعة متصلة "شللل") بدل القطع العشوائي
        // cutRank: كل سلندر له ترتيب ثابت بالقطع => نفس السلندرات تنقطع كل دورة (رفرفة ~47Hz مثل الحقيقي)
        if (this.cfg.cutRank) doSkip = skip > (this.cfg.cutRank[i] + 0.5) / this.ncyl + (this.rnd() - 0.5) * this.cfg.cutJit;
        else if (this.cfg.cutEven) { this.cutAcc += skip + (this.rnd() - 0.5) * 0.35; if (this.cutAcc >= 1) { this.cutAcc -= 1; doSkip = true; } }
        else doSkip = this.rnd() < skip;
      } else this.cutAcc = 0;
      if (doSkip) {
        if (this.rnd() < this.cfg.cutPop) this.banks[b].pop += 0.7 + 0.6 * this.rnd();
        if (this.cfg.cutHiss) this.hsE += this.cfg.cutHiss * wg * (0.6 + 0.8 * this.rnd());
        return;
      }
      // تفاوت الاحتراق: أكبر على الخفيف (رجفة السلانسيه) وأقل تحت الحمل
      const vary = 1 + (this.rnd() - 0.5) * (0.34 - 0.24 * ld + 0.3 * this.cold) * this.cfg.vary;
      const amp = (this.cfg.ampBase + 0.1 * this.cold + this.cfg.ampLoad * ld) * this.cyl[i] * vary * att;
      this.pulse(b, amp, this.cfg.pulse + 30 * ld);
      if (this.cfg.tick) this.tickE += this.cfg.tick * (0.7 + 0.6 * this.rnd());
      if (this.popLvl > 0.05 && ld < 0.1 && this.rpm > 1800 && this.rnd() < 0.07 * this.popLvl)
        this.banks[b].pop += 0.4 + 0.9 * this.rnd();
    }
    click(t, a) {
      const n = this.rnd() * 2 - 1, w = 2 * Math.PI * t;
      return a * (Math.exp(-t / 0.012) * (0.18 * Math.sin(w * 2900) + 0.12 * Math.sin(w * 4700)) +
        Math.exp(-t / 0.04) * 0.22 * Math.sin(w * 110) + Math.exp(-t / 0.005) * 0.2 * n);
    }
    process(L, R, S, n) {
      const sr = this.sr, dt = 1 / sr;
      for (let k = 0; k < n; k++) {
        this.rpm += (this.tr - this.rpm) * 0.0025;
        this.load += (this.tl - this.load) * 0.002;
        const rpm = this.rpm, ld = this.load;
        if (rpm > 20) {
          this.toNext -= rpm * 6 / sr;
          if (this.toNext <= 0) {
            this.fire();
            const j = rpm < 1100 ? 0.08 : rpm < 2500 ? 0.03 : 0.012;
            this.toNext += (720 / this.ncyl) * (1 + (this.rnd() - 0.5) * j);
          }
        }
        if ((this.kc++ & 63) === 0) { // السلانسيه يفتح مع الدورات والحمل
          const fc = this.cfg.muff + rpm * this.cfg.muffRpm + ld * this.cfg.muffLd;
          this.kMuff = 1 - Math.exp(-2 * Math.PI * fc / sr);
          // نبضة السحب تخلص قبل السلندر اللي بعده (نص المسافة بين الإشعالات)
          this.inDec = Math.exp(-1 / (sr * 0.45 * 120 / (Math.max(rpm, 300) * this.ncyl)));
        }
        let y0 = 0, y1 = 0;
        for (let b = 0; b < 2; b++) {
          const B = this.banks[b];
          // نبضة الضغط: صعود سريع ونزول ناعم
          let p = 0;
          for (let i = 0; i < SLOTS; i++) if (B.act[i]) {
            const x = B.pt[i] / B.pw[i];
            if (x >= 1) { B.act[i] = 0; continue; }
            const sh = x < 0.18 ? Math.sin(1.5708 * x / 0.18) : 0.5 * (1 + Math.cos(3.14159 * (x - 0.18) / 0.82));
            p += B.pa[i] * sh;
            B.pt[i] += dt;
          }
          // ضربة الـ blowdown: قصيرة وحادة مهما كانت الدورات
          const spk = B.sp; B.sp *= this.spDec;
          p += this.cfg.spike * spk;
          // اضطراب الغاز (خشونة) يتبع النبضة
          const w = this.rnd() * 2 - 1, hn = w - B.nprev; B.nprev = w;
          const turb = hn * (p + 1.2 * spk) * (0.25 + 0.5 * ld);
          const pop = B.pop * w; B.pop *= 0.9968;
          // رنين الماسورة (comb)
          const d = B.comb[B.cpos];
          B.cl += (d - B.cl) * 0.45;
          const pipe = p + turb * 0.6 + pop * 0.5 + 0.5 * B.cl;
          B.comb[B.cpos] = pipe; B.cpos = (B.cpos + 1) % B.comb.length;
          // السلانسيه
          const km = this.kMuff;
          B.lp1 += (pipe - B.lp1) * km; B.lp2 += (B.lp1 - B.lp2) * km; B.lp3 += (B.lp2 - B.lp3) * km * 1.4;
          let y = 1.25 * B.lp3 + 0.6 * bq(B.body, p) + 1.1 * bq(B.mid, pipe + 0.8 * spk) +
            (0.14 + 0.3 * ld) * bq(B.rasp, turb + pop) + 0.18 * pop;
          y *= this.cfg.pgain;
          const o = y - B.dcx + 0.9985 * B.dcy; B.dcx = y; B.dcy = o;
          if (b === 0) y0 = o; else y1 = o;
        }
        const dd = this.dbuf[this.dpos]; this.dbuf[this.dpos] = y1;
        this.dpos = (this.dpos + 1) % this.dlen; y1 = dd;
        // ===== سلف الكابرس (GM PG260 gear-reduction) =====
        // موتور السلف ~224Hz + تعشيق البنيون مع الفلايويل (168 سن) ~560Hz + تروس الكوكبي ~2.6kHz
        let st = 0;
        if (this.mode === 1) {
          const t1 = this.stT++ / sr;
          this.stEnv += (1 - this.stEnv) * 0.006;
          this.cPh += 2 * Math.PI * (Math.max(rpm, 120) * this.ncyl / 120) / sr;   // ضغطات لكل لفة = نص عدد السلندرات
          const tgt = Math.min(1, t1 / 0.08) * (Math.max(rpm, 60) / 210) * (1 + 0.15 * Math.sin(this.cPh));
          this.spd += (tgt - this.spd) * 0.004;
        } else if (this.catchT >= 0) {
          const tc = this.catchT++ / sr;
          if (tc < 0.1) this.spd += (1.9 - this.spd) * 0.0012;            // المكينة تسحب البنيون (overrun)
          else { this.spd *= 0.99992; this.stEnv *= 0.99986; }              // يفلت ويهدى
          if (tc >= 0.1 && !this.relDone) { this.relDone = true; this.relT = 0; }
          if (this.stEnv < 0.0005) this.catchT = -1;
        }
        if (this.stEnv > 0.0005) {
          // دورة الضغط: السلف يثقل ويبطى مع كل ضغطة سلندر ثم يفلت => "ررر-ررر-ررر"
          this.cph += (Math.max(rpm, 120) * this.ncyl / 120) / sr;
          if (this.cph >= 1) this.cph -= 1;
          const f = this.cph, ldm = this.mode === 1 ? (f < 0.62 ? f / 0.62 : 1 - (f - 0.62) / 0.38) : 0.3;
          const sp = this.spd * (1 - 0.12 * ldm);
          if ((this.wk++ & 63) === 0) {               // صفير التروس يتبع سرعة السلف
            const w = 2 * Math.PI * Math.max(80, this.cfg.stMesh * sp) / sr, al = Math.sin(w) / 28, a0 = 1 + al;
            const W = this.whine; W.b0 = al / a0; W.b2 = -al / a0; W.a1 = -2 * Math.cos(w) / a0; W.a2 = (1 - al) / a0;
          }
          this.aPh += this.cfg.stArm * sp / sr; if (this.aPh >= 1) this.aPh -= 1;      // موتور السلف (فرش وكومتاتور)
          const nz = this.rnd() * 2 - 1;
          this.buzz += ((2 * this.aPh - 1) - this.buzz) * 0.22;
          const grind = bq(this.mNoise, nz) * (0.8 + 0.6 * ldm) + 0.5 * bq(this.mNoise2, nz) * ldm;
          const wh = bq(this.whine, nz) * 5;
          const amp = this.stEnv * Math.min(1, 0.35 + 0.65 * sp) * (0.45 + 0.55 * ldm);
          st += amp * (0.05 * this.buzz + 0.09 * grind + 0.06 * wh);
        }
        if (this.clkT >= 0) { st += this.click(this.clkT / sr, 1); if (++this.clkT > sr * 0.15) this.clkT = -1; }
        if (this.relT >= 0) { st += this.click(this.relT / sr, 0.5); if (++this.relT > sr * 0.15) this.relT = -1; }
        // نغمات رتب المكينة: طنين ثابت يتبع الدورات (الرتبة الثانية هي صوت الأربع سلندر المميز)
        let tn = 0;
        if (this.cfg.tone && this.mode === 2 && rpm > 100) {
          this.th += rpm / 60 / sr; if (this.th > 1e6) this.th -= 1e6;
          // مع inductWot النغمة من الفلتر (نبض السحب) => تطلع بس على الفل ثروتل
          this.wgS += (this.wg - this.wgS) * 0.002;
          const env = Math.min(1, rpm / 900) * (this.cfg.inductWot ? this.wgS : (1 - this.cfg.toneLoad) + this.cfg.toneLoad * ld) * (1 + 0.15 * this.cold);
          for (const [ord, a, ph] of this.cfg.tone) tn += a * Math.sin(2 * Math.PI * ord * this.th + (ph || 0));
          tn *= env;
        }
        // طقطقة خفيفة عالية التردد (بخاخات/بلوف)
        let tk = 0;
        if (this.tickE > 1e-4) { tk = bq(this.tickF, (this.rnd() * 2 - 1) * this.tickE); this.tickE *= 0.985; }
        // الفلتر المفتوح: هدير السحب (يمر من عزل المقصورة) + شهقة عالية وشهقات الكَت (توصل للمقصورة بدون كتم)
        let ind = 0, hs = 0;
        if (this.cfg.induct && (this.inE > 1e-4 || this.hsE > 1e-4)) {
          const nz = this.rnd() * 2 - 1, af = this.cfg.induct * Math.min(1, 0.25 + rpm / 5200);
          ind = this.inE * af * bq(this.inRoar, nz);
          hs = this.inE * af * this.cfg.inductHiss * bq(this.inHiss, nz) + this.hsE * bq(this.cutHF, this.rnd() * 2 - 1);
          this.inE *= this.inDec; this.hsE *= this.hsDec;
        }
        const m0 = this.cfg.mix[0], m1 = this.cfg.mix[1];
        L[k] = m0 * y0 + m1 * y1 + tn + tk + ind;
        R[k] = m0 * y1 + m1 * y0 + tn * 0.96 + tk * 0.8 + ind * 0.94;
        if (S) S[k] = st + hs;
      }
    }
  }
  return V8Core;
}
if (typeof module !== 'undefined') module.exports = v8CoreFactory;
