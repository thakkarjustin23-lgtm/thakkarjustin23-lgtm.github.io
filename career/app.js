(function () {
'use strict';
var CG = window.CG;
var KEY = 'cg.v1';
var QPAGE = 12, APAGE = 10;
var RATED = CG.apt.items.length + CG.parts.reduce(function (a, p) { return a + p.items.length; }, 0);
var TOTALQ = RATED + CG.open.length;
var LETTERS = { R: 'Hands-on', I: 'Investigative', A: 'Creative', S: 'People', E: 'Leading', C: 'Organising' };
var SHORT = { R: 'hands-on work', I: 'analysis', A: 'creative work', S: 'people work', E: 'leading', C: 'organising' };
var RADAR = { R: 'Hands-on', I: 'Analysis', A: 'Creative', S: 'People', E: 'Leading', C: 'Organising' };

var app = document.getElementById('app');
var fillEl = document.getElementById('progressFill');
var statEl = document.getElementById('hdrStat');
var menuEl = document.getElementById('menu');
var S = load();

function load() {
  try {
    var raw = localStorage.getItem(KEY);
    if (raw) {
      var o = JSON.parse(raw);
      if (o && o.v === 1) { o.answers = o.answers || {}; o.about = o.about || {}; o.open = o.open || {}; return o; }
    }
  } catch (e) {}
  return { v: 1, answers: {}, about: {}, open: {}, route: 'home', part: 0, page: 0, created: Date.now() };
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
function answeredRated() { return Object.keys(S.answers).length; }
function partDone(p) { return p.items.filter(function (i) { return S.answers[i.n]; }).length; }
function openDone() { return CG.open.filter(function (o) { return (S.open[o.n] || '').trim(); }).length; }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

function chrome() {
  var a = answeredRated();
  fillEl.style.width = (a / RATED * 100).toFixed(1) + '%';
  statEl.textContent = a + ' / ' + RATED;
}

/* ---------- scoring ---------- */
function scores() {
  var acc = {};
  CG.parts.forEach(function (p) {
    p.items.forEach(function (it) {
      var a = S.answers[it.n];
      if (!a) return;
      var k = p.key + ':' + it.s;
      var o = acc[k] || (acc[k] = { sum: 0, n: 0 });
      o.sum += it.r ? (6 - a) : a;
      o.n += 1;
    });
  });
  var pct = {};
  Object.keys(acc).forEach(function (k) {
    var o = acc[k];
    pct[k] = Math.round(((o.sum - o.n) / (4 * o.n)) * 100);
  });
  return pct;
}
function aptResult() {
  var t = {}, correct = 0, ans = 0;
  CG.apt.items.forEach(function (it) {
    var a = S.answers[it.n];
    if (a == null) return;
    ans++;
    var o = t[it.s] || (t[it.s] = { c: 0, n: 0 });
    o.n++;
    if (a === it.a + 1) { o.c++; correct++; }
  });
  var out = { correct: correct, answered: ans, total: CG.apt.items.length, by: {} };
  Object.keys(t).forEach(function (k) { out.by[k] = { c: t[k].c, n: t[k].n, pct: Math.round(t[k].c / t[k].n * 100) }; });
  out.pct = ans ? Math.round(correct / CG.apt.items.length * 100) : null;
  return out;
}
function measured() {
  var a = aptResult(), by = a.by;
  if (!by.NUM && !by.LOG && !by.VER) return null;
  var num = by.NUM ? by.NUM.pct : null, dat = by.DAT ? by.DAT.pct : null;
  var N = num == null ? null : (dat == null ? num : Math.round((num * 14 + dat * 6) / 20));
  return { N: N, Lg: by.LOG ? by.LOG.pct : null, Vb: by.VER ? by.VER.pct : null, raw: a };
}
function abilityMap(pct) {
  var m = measured() || {};
  function blend(key, mk) {
    var self = pct['P3:' + key], meas = m[mk];
    if (self == null && meas == null) return 50;
    if (meas == null) return self;
    if (self == null) return meas;
    return Math.round(0.6 * meas + 0.4 * self);
  }
  return {
    N: blend('N', 'N'), Vb: blend('Vb', 'Vb'), Lg: blend('Lg', 'Lg'),
    Sp: pct['P3:Sp'] == null ? 50 : pct['P3:Sp'],
    Md: pct['P3:Md'] == null ? 50 : pct['P3:Md'],
    Pr: pct['P3:Pr'] == null ? 50 : pct['P3:Pr']
  };
}
function sortedScales(pct, partKey) {
  var out = [], codes = {};
  CG.parts.forEach(function (p) {
    if (p.key !== partKey) return;
    p.items.forEach(function (it) { codes[it.s] = 1; });
  });
  Object.keys(codes).forEach(function (code) {
    var k = partKey + ':' + code;
    if (pct[k] == null) return;
    out.push({ key: k, code: code, pct: pct[k], name: CG.scales[k].name, high: CG.scales[k].high, low: CG.scales[k].low });
  });
  out.sort(function (a, b) { return b.pct - a.pct; });
  return out;
}
function allScales(pct) {
  var out = [];
  CG.parts.forEach(function (p) { sortedScales(pct, p.key).forEach(function (s) { out.push(s); }); });
  out.sort(function (a, b) { return b.pct - a.pct; });
  return out;
}
function interestCode(pct) {
  return sortedScales(pct, 'P1').slice(0, 3).map(function (s) { return s.code; });
}
function validity(pct) {
  var v = pct['P2:V'];
  if (v == null) return null;
  if (v >= 70) return { text: 'The eight answer-check statements came out very high. That usually means the answers were rushed or filled in as you would like to be seen, and every score should be read with that in mind. If you did answer honestly, ignore this line.' };
  if (v >= 50) return { text: 'A few answer-check statements came out high, so treat the most extreme scores with mild caution.' };
  return null;
}

/* ---------- career fit ---------- */
function wmean(weights, getter) {
  var sw = 0, s = 0;
  Object.keys(weights || {}).forEach(function (k) {
    var w = weights[k], v = getter(k);
    if (v == null) return;
    sw += Math.abs(w); s += w * v;
  });
  return sw ? s / sw : 50;
}
function budgetBand() {
  var b = S.about.budget || '';
  if (b.indexOf('Under') === 0) return 1;
  if (b.indexOf('Rs 25,000') === 0) return 2;
  if (b.indexOf('Rs 75,000') === 0) return 3;
  if (b.indexOf('Rs 1.5') === 0) return 4;
  if (b.indexOf('Above') === 0) return 5;
  return 0;
}
function careerFits(pct) {
  var ab = abilityMap(pct);
  var mv = sortedScales(pct, 'P4')[0];
  var band = budgetBand();
  var list = CG.careers.map(function (c) {
    var interest = wmean(c.riasec, function (k) { return pct['P1:' + k]; });
    var abil = wmean(c.abil, function (k) { return ab[k]; });
    var trait = wmean(c.traits, function (k) { var v = pct['P2:' + k]; return v == null ? 50 : v; });
    var value = wmean(c.values, function (k) { return pct['P4:' + k]; });
    var fit = 0.52 * interest + 0.23 * abil + 0.13 * trait + 0.12 * value;
    var flags = [];
    if ((c.abil.N || 0) >= 2 && ab.N < 40) { fit -= 6; flags.push('needs stronger maths than you show'); }
    if (band && c.cost > band + 1) { fit -= 6; flags.push('fees sit above the budget you gave'); }
    if (c.years >= 6 && pct['P5:F2'] != null && pct['P5:F2'] < 45) { fit -= 4; flags.push('a long course, and your consistency is low'); }
    if (mv && mv.code === 'M1' && c.money <= 2) { fit -= 5; flags.push('pays modestly, and you rated income high'); }
    if (c.years >= 6 && pct['P4:M5'] != null && pct['P4:M5'] >= 75) { fit -= 3; flags.push('long training years against your wish for time'); }
    return { c: c, fit: Math.max(0, Math.min(100, Math.round(fit))), flags: flags, interest: Math.round(interest), abil: Math.round(abil) };
  });
  list.sort(function (a, b) { return b.fit - a.fit; });
  return list;
}

/* ---------- class 11 advice ---------- */
function streamAdvice(pct) {
  var g = function (k) { return pct['P1:' + k] || 50; };
  var ab = abilityMap(pct), N = ab.N;
  var science = 0.7 * g('I') + 0.3 * g('R');
  var commerce = 0.6 * g('C') + 0.4 * g('E');
  var arts = 0.6 * g('S') + 0.4 * g('A');
  var rec, why = [], caveat = '';
  if (science >= commerce && science >= arts && N >= 52) {
    rec = 'Science, PCM';
    why.push('Your science pull is the strongest of the three at ' + Math.round(science) + ' (investigative ' + g('I') + ', hands-on ' + g('R') + '), and your maths comes out at ' + N + ', which is enough to hold PCM.');
    why.push('PCM keeps engineering, data, design technology and the physical sciences open. It closes nothing that matters later, because CA Foundation and BBA take students from any stream.');
    caveat = 'PCM is worth it only if you enjoy the maths itself. If maths drops under about 50 in Class 11, the two years get expensive in marks.';
  } else if (commerce >= arts) {
    rec = N >= 45 ? 'Commerce with Maths' : 'Commerce';
    why.push('Your commerce pull is the strongest at ' + Math.round(commerce) + ' (organising ' + g('C') + ', leading ' + g('E') + '), and Commerce is where those two pay: CA, CMA, CS, BBA, banking and finance all sit on it.');
    why.push(N >= 45 ? 'With maths at ' + N + ', adding Maths keeps actuarial science, economics honours, BSc finance and analytics degrees open. It costs one hard subject for two years and closes nothing.' : 'With maths at ' + N + ', Maths in Class 11 would cost you marks without opening much you want. Commerce without Maths still allows CA, CS, CMA, BBA and banking.');
  } else if (g('A') >= 58) {
    rec = 'Commerce, with a design portfolio built alongside';
    why.push('Creative interest is the strongest single signal at ' + g('A') + '. Design careers are entered on a portfolio, not on a stream, so keep a safe academic base and build work outside school.');
    caveat = 'NID, NIFT and UCEED take students from any stream. Start the portfolio in Class 11, not Class 12.';
  } else {
    rec = 'Arts or Commerce, aimed at people-facing work';
    why.push('Your people pull is the strongest at ' + Math.round(arts) + ' (people ' + g('S') + ', creative ' + g('A') + '). Psychology, teaching, HR, counselling and social work all start from a BA or a BCom, and the stream matters far less than the degree after it.');
  }
  return { rec: rec, why: why, caveat: caveat };
}

/* ---------- small builders ---------- */
function barRow(label, sub, pct, invert) {
  var cls = 'bfill' + ((invert && pct < 45) ? ' low' : '');
  return '<div class="brow"><div><div class="blab">' + esc(label) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>'
    + '<div class="btrack"><div class="' + cls + '" style="width:' + Math.max(2, pct) + '%"></div></div></div>'
    + '<div class="bval">' + pct + '</div></div>';
}
function radarSVG(pct) {
  var keys = ['R', 'I', 'A', 'S', 'E', 'C'], cx = 200, cy = 172, R = 104;
  function pt(i, v) { var a = -Math.PI / 2 + i * Math.PI / 3; return [cx + Math.cos(a) * R * v / 100, cy + Math.sin(a) * R * v / 100]; }
  var s = '<svg class="radar" viewBox="0 0 400 350" role="img" aria-label="Interest profile">';
  [25, 50, 75, 100].forEach(function (g) {
    var p = keys.map(function (k, i) { var q = pt(i, g); return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' ');
    s += '<polygon points="' + p + '" fill="none" stroke="#e3e9e7" stroke-width="1"/>';
  });
  keys.forEach(function (k, i) { var q = pt(i, 100); s += '<line x1="' + cx + '" y1="' + cy + '" x2="' + q[0].toFixed(1) + '" y2="' + q[1].toFixed(1) + '" stroke="#e3e9e7" stroke-width="1"/>'; });
  var poly = keys.map(function (k, i) { var q = pt(i, pct['P1:' + k] || 0); return q[0].toFixed(1) + ',' + q[1].toFixed(1); }).join(' ');
  s += '<polygon points="' + poly + '" fill="rgba(18,119,109,.18)" stroke="#12776d" stroke-width="2"/>';
  keys.forEach(function (k, i) {
    var q = pt(i, pct['P1:' + k] || 0);
    s += '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="3.4" fill="#0d4f4a"/>';
  });
  keys.forEach(function (k, i) {
    var q = pt(i, 122), anchor = Math.abs(q[0] - cx) < 8 ? 'middle' : (q[0] > cx ? 'start' : 'end');
    s += '<text x="' + q[0].toFixed(1) + '" y="' + (q[1] + 4).toFixed(1) + '" font-size="11.5" font-weight="600" fill="#5f6d6b" text-anchor="' + anchor + '">' + RADAR[k] + '</text>';
  });
  return s + '</svg>';
}
function moneyDots(n) {
  var s = '<span class="scale-dots">';
  for (var i = 1; i <= 5; i++) s += '<span class="dot' + (i <= n ? ' on' : '') + '"></span>';
  return s + '</span>';
}

/* ---------- views ---------- */
function go(route, opt) {
  opt = opt || {};
  S.route = route;
  if (opt.part != null) S.part = opt.part;
  if (opt.page != null) S.page = opt.page;
  save(); render();
}
function firstUnfinished() {
  var apt = CG.apt.items.findIndex(function (it) { return S.answers[it.n] == null; });
  if (apt >= 0) return { route: 'apt', page: Math.floor(apt / APAGE) };
  for (var i = 0; i < CG.parts.length; i++) {
    var p = CG.parts[i];
    var idx = p.items.findIndex(function (it) { return !S.answers[it.n]; });
    if (idx >= 0) return { route: 'part', part: i, page: Math.floor(idx / QPAGE) };
  }
  if (openDone() < CG.open.length) return { route: 'open' };
  return { route: 'results' };
}
function viewHome() {
  var a = answeredRated(), od = openDone();
  var resume = a > 0 || od > 0;
  var h = '<div class="card">';
  h += '<p class="kicker">Career guide assessment</p>';
  h += '<h1>' + TOTALQ + ' questions about how you think, what you enjoy and what you want from work</h1>';
  h += '<p class="lede">Ten sections, one at a time, grouped by what they measure: aptitude, interests, personality, values, study habits, risk and learning style. Every answer saves on this device, so you can stop anywhere and come back. No scores appear until you finish. At the end you get the whole report at once.</p>';
  h += '<div class="hero-meta"><div><b>40</b><span>aptitude items</span></div><div><b>516</b><span>rating items</span></div><div><b>~2 hrs</b><span>across sittings</span></div></div>';
  h += '<div class="btnrow">';
  if (resume) {
    h += '<button class="btn" id="btnResume">Continue where you left off</button>';
    h += '<button class="btn ghost" id="btnRestart" style="flex:0 0 auto">Start over</button>';
  } else {
    h += '<button class="btn" id="btnStart">Start</button>';
  }
  h += '</div>';
  if (resume) h += '<p class="small muted" style="margin:10px 0 0">' + a + ' of ' + RATED + ' answered' + (od ? ', ' + od + ' written answers done' : '') + '.</p>';
  h += '<p class="small muted" style="margin:12px 0 0">Nothing is uploaded. Answers live in this browser only, and you choose what to share at the end.</p>';
  h += '</div>';
  h += '<div class="card"><h2>What this is, and what it is not</h2>';
  h += '<p class="small">Three frameworks that career counsellors actually use: the six interest types career guidance has run on for decades (hands-on, investigative, creative, people, leading, organising), the five broad personality factors, and research on what people want from work. On top of that, forty aptitude questions with right answers, a study-habits section, and the real Indian path and pay range for every career it suggests.</p>';
  h += '<div class="warnbox small"><b>It is not a clinically validated psychometric test, an IQ test, or a diagnosis.</b> It has not been standardised on Indian students, so the scores compare you with yourself, not with a national sample. Forty aptitude questions is a short indicator, not a full battery. Self-report also measures how you see yourself today. Use the report as a starting point for a real conversation, never as a verdict.</div>';
  h += '<details><summary>Five rules that decide whether the report is worth anything</summary><div class="body"><ul style="padding-left:18px;margin:0">'
    + '<li>Answer fast, five to eight seconds a question. The first instinct is the useful one.</li>'
    + '<li>Answer for who you are now, not for the person you plan to become.</li>'
    + '<li>Do not tidy your answers into a pattern. A tidy pattern is a fake one.</li>'
    + '<li>Do it in chunks, one section at a time. Tired answers are noise.</li>'
    + '<li>Be honest about money and about weak spots. Nobody else reads this.</li></ul></div></details>';
  h += '<details><summary>How long it takes, honestly</summary><div class="body">The aptitude section takes about 20 minutes and wants a quiet, fresh head, since it is the only part with right answers. The 516 rating questions take about 90 minutes, and the 30 written ones another 30 to 40. Roughly two hours, best spread over a week. You can stop mid-section: every tap saves.</div></details>';
  h += '</div>';
  return h;
}
function viewAbout() {
  var h = '<div class="sechead"><div class="num">Section 1 of 10</div><h2>About you</h2></div>';
  h += '<p class="small muted">These carry as much weight as the rated questions. The family budget, whether you can move city, and the stream you are leaning towards decide which careers are realistic, not just interesting. Write in English or Gujarati, whichever is faster.</p>';
  h += '<div class="card">';
  CG.about.forEach(function (f) {
    var val = S.about[f.id] || '';
    h += '<label class="fl" for="f_' + f.id + '">' + esc(f.label) + '</label>';
    if (f.hint) h += '<p class="hint">' + esc(f.hint) + '</p>';
    if (f.type === 'select') {
      h += '<select id="f_' + f.id + '" data-f="' + f.id + '"><option value="">Choose one</option>';
      f.options.forEach(function (o) { h += '<option value="' + esc(o) + '"' + (val === o ? ' selected' : '') + '>' + esc(o) + '</option>'; });
      h += '</select>';
    } else if (f.type === 'lines') {
      h += '<textarea id="f_' + f.id + '" data-f="' + f.id + '" rows="' + (f.n || 3) + '">' + esc(val) + '</textarea>';
    } else {
      h += '<input type="text" id="f_' + f.id + '" data-f="' + f.id + '" value="' + esc(val) + '">';
    }
  });
  h += '<div class="btnrow"><button class="btn" id="btnAboutNext">Save and continue</button></div>';
  h += '</div>';
  return h;
}
function legendRow(labels) {
  var h = '<div class="legend">';
  labels.forEach(function (l, i) { h += '<div><b>' + (i + 1) + '</b>' + esc(l) + '</div>'; });
  return h + '</div>';
}
function viewApt(page) {
  var items = CG.apt.items, pages = Math.ceil(items.length / APAGE);
  page = Math.max(0, Math.min(page, pages - 1));
  var slice = items.slice(page * APAGE, page * APAGE + APAGE);
  var h = '<div class="sechead"><div class="num">Section 2 of 10 &middot; 40 questions &middot; about 20 minutes</div><h2>Aptitude and reasoning</h2></div>';
  h += '<div class="card tight" style="margin-bottom:14px"><p class="small" style="margin:0">One right answer each. No calculator, no phone. If a question takes more than 90 seconds, pick your best option and move on. You will not see which ones you got right until the report at the end.</p></div>';
  slice.forEach(function (it) {
    h += '<div class="card tight" id="q' + it.n + '" style="margin-bottom:10px">';
    h += '<div style="display:flex;gap:9px;margin-bottom:9px"><span style="color:#5f6d6b;font-size:12px;font-weight:700;min-width:26px;padding-top:3px">' + it.n + '</span><span style="font-size:15.5px;line-height:1.4">' + esc(it.t) + '</span></div>';
    h += '<div style="margin-left:35px;display:grid;gap:7px">';
    it.o.forEach(function (o, i) {
      var sel = S.answers[it.n] === i + 1;
      h += '<button class="opt" data-n="' + it.n + '" data-v="' + (i + 1) + '" aria-pressed="' + sel + '" style="text-align:left;padding:11px 12px;font-weight:500;font-size:15px">'
        + '<b style="color:' + (sel ? '#fff' : '#0d4f4a') + ';margin-right:8px">' + 'ABCD'.charAt(i) + '</b>' + esc(o) + '</button>';
    });
    h += '</div></div>';
  });
  h += '<div class="pagenav"><button class="btn ghost" id="btnPrev"' + (page === 0 ? ' disabled' : '') + '>Back</button>'
    + '<span class="pgnum">' + (page + 1) + ' / ' + pages + '</span>'
    + '<button class="btn" id="btnNext">' + (page === pages - 1 ? 'Interests section' : 'Next') + '</button></div>';
  h += '<p class="tiny muted" style="text-align:center;margin-top:10px">Every tap saves on this device.</p>';
  return h;
}
function viewIntro(i) {
  var p = CG.parts[i];
  var done = partDone(p), tot = p.items.length;
  var h = '<div class="sechead"><div class="num">Section ' + (i + 3) + ' of 10</div><h2>' + esc(p.title) + '</h2></div>';
  h += '<div class="card"><p class="small">' + esc(p.sub) + '</p>';
  h += '<div class="frame">' + esc(p.frame) + '</div>';
  h += legendRow(p.labels);
  h += '<p class="small muted" style="margin:12px 0 0">' + tot + ' questions, about ' + Math.round(tot * 0.16) + ' minutes. ' + (done ? done + ' already answered.' : 'No right answers here, only true ones.') + '</p>';
  h += '<div class="btnrow"><button class="btn" id="btnBeginSection">' + (done ? 'Continue this section' : 'Start section') + '</button></div></div>';
  return h;
}
function viewPart(i, page) {
  var p = CG.parts[i];
  var pages = Math.ceil(p.items.length / QPAGE);
  page = Math.max(0, Math.min(page, pages - 1));
  var slice = p.items.slice(page * QPAGE, page * QPAGE + QPAGE);
  var h = '<div class="sechead"><div class="num">Section ' + (i + 3) + ' of 10 &middot; ' + esc(p.title) + '</div><h2>' + esc(p.frame) + '</h2></div>';
  h += legendRow(p.labels);
  h += '<div class="card tight" style="margin-top:12px">';
  slice.forEach(function (it) {
    h += '<div class="q" id="q' + it.n + '"><div class="qt"><span class="qn">' + it.n + '</span><span class="qx">' + esc(it.t) + '</span></div><div class="opts">';
    for (var v = 1; v <= 5; v++) {
      h += '<button class="opt" data-n="' + it.n + '" data-v="' + v + '" aria-pressed="' + (S.answers[it.n] === v ? 'true' : 'false') + '" aria-label="' + esc(p.labels[v - 1]) + '">' + v + '</button>';
    }
    h += '</div></div>';
  });
  h += '</div>';
  h += '<div class="pagenav"><button class="btn ghost" id="btnPrev"' + (page === 0 ? ' disabled' : '') + '>Back</button>'
    + '<span class="pgnum">' + (page + 1) + ' / ' + pages + '</span>'
    + '<button class="btn" id="btnNext">' + (page === pages - 1 ? (i === CG.parts.length - 1 ? 'Written answers' : 'Next section') : 'Next') + '</button></div>';
  h += '<p class="tiny muted" style="text-align:center;margin-top:10px">Every tap saves on this device.</p>';
  return h;
}
function viewOpen() {
  var h = '<div class="sechead"><div class="num">Section 10 of 10 &middot; ' + CG.open.length + ' written questions</div><h2>In your own words</h2></div>';
  h += '<div class="card"><p class="small">Two or three sentences each. This is where the report gets its specifics: marks, family, money, and the things a rating scale cannot see. You can leave some blank, but the ones about money and marks matter most.</p></div>';
  CG.open.forEach(function (o) {
    h += '<div class="card tight" style="margin-bottom:10px"><label class="fl" for="o_' + o.n + '"><span class="muted tiny">Q' + o.n + '</span><br>' + esc(o.t) + '</label><textarea id="o_' + o.n + '" data-o="' + o.n + '" rows="3">' + esc(S.open[o.n] || '') + '</textarea></div>';
  });
  h += '<div class="btnrow"><button class="btn" id="btnToResults">See my report</button></div>';
  h += '<p class="tiny muted" style="text-align:center;margin-top:10px">' + openDone() + ' of ' + CG.open.length + ' written answers filled.</p>';
  return h;
}

/* ---------- report ---------- */
var FIX = {
  F1: 'Phone in another room, 45 minute blocks, one subject per block.',
  F2: 'Fix a daily start time, even 40 minutes, seven days a week.',
  F3: "Write tomorrow's three topics before bed and keep the list where you see it.",
  F4: 'Close the book and write what you remember, then check. Test, do not re-read.',
  F5: 'Do full papers with a timer, and write the minutes per section before you start.',
  F6: 'Pick the subject you can most easily improve and win there first.',
  F7: 'Keep a doubts page and clear it with a teacher once a week.',
  NUM: 'Twenty minutes of mental maths a day: percentages, ratios, averages.',
  LOG: 'One reasoning set a day, fifteen minutes, and review the ones you got wrong.',
  VER: 'Read one article a day and summarise it in three lines.',
  DAT: 'Practise reading tables and graphs and saying in one line what changed.'
};
function aboutFilled() {
  return Object.keys(S.about).some(function (x) { return (S.about[x] || '').trim(); });
}
function profileText(pct) {
  var P1 = sortedScales(pct, 'P1'), P2 = sortedScales(pct, 'P2'), P4 = sortedScales(pct, 'P4'), P5 = sortedScales(pct, 'P5');
  var t = [];
  t.push('Your three strongest pulls are ' + SHORT[P1[0].code] + ' (' + P1[0].pct + '), ' + SHORT[P1[1].code] + ' (' + P1[1].pct + ') and ' + SHORT[P1[2].code] + ' (' + P1[2].pct + '). The weakest is ' + SHORT[P1[P1.length - 1].code] + ' at ' + P1[P1.length - 1].pct + '.');
  var hi = P2.filter(function (s) { return s.code !== 'V'; });
  t.push('On personality you come out highest on ' + hi[0].name.toLowerCase() + ' (' + hi[0].pct + ') and lowest on ' + hi[hi.length - 1].name.toLowerCase() + ' (' + hi[hi.length - 1].pct + ').');
  t.push('What you want most from a job is ' + P4[0].name.toLowerCase() + ' (' + P4[0].pct + '), and least ' + P4[P4.length - 1].name.toLowerCase() + ' (' + P4[P4.length - 1].pct + ').');
  t.push('In study habits your strongest is ' + P5[0].name.toLowerCase() + ' (' + P5[0].pct + ') and your weakest is ' + P5[P5.length - 1].name.toLowerCase() + ' (' + P5[P5.length - 1].pct + ').');
  return t;
}
function careerCard(f) {
  var c = f.c;
  var h = '<div class="career">';
  h += '<div class="cl">' + esc(c.cluster) + '</div>';
  h += '<h3>' + esc(c.name) + '</h3>';
  h += '<div class="row"><span class="tag fit">fit ' + f.fit + '</span><span class="tag money">money ' + c.money + '/5 ' + moneyDots(c.money) + '</span>' + (c.stability >= 4 ? '<span class="tag">steady work</span>' : '') + (c.competition >= 5 ? '<span class="tag">very competitive</span>' : '') + '</div>';
  h += '<div class="kv"><b>Class 11-12:</b> ' + esc(c.stream) + '</div>';
  h += '<div class="kv"><b>Path:</b> ' + esc(c.path) + '</div>';
  h += '<div class="kv"><b>Entrance:</b> ' + esc(c.exams) + ' &middot; ' + c.years + ' years after Class 12</div>';
  h += '<div class="kv"><b>Cost:</b> ' + esc(c.costNote) + '</div>';
  h += '<div class="kv"><b>Money:</b> ' + esc(c.salary) + '</div>';
  h += '<div class="kv"><b>Why it fits you:</b> ' + esc(c.why) + '</div>';
  h += '<div class="kv"><b>Watch out:</b> ' + esc(c.watch) + '</div>';
  if (f.flags.length) h += '<div class="row">' + f.flags.map(function (x) { return '<span class="tag flag">' + esc(x) + '</span>'; }).join('') + '</div>';
  return h + '</div>';
}
function viewResults() {
  var pct = scores(), apt = aptResult(), code = interestCode(pct), v = validity(pct);
  var fits = careerFits(pct), adv = streamAdvice(pct);
  var all = allScales(pct).filter(function (s) { return s.code !== 'V'; });
  var strengths = all.slice(0, 4), weak = all.slice(-4).reverse();
  var incomplete = answeredRated() < RATED;
  var name = (S.about.name || '').trim();
  var h = '';

  h += '<div class="printonly"><p class="tiny">Career guide assessment' + (name ? ' for ' + esc(name) : '') + ' &middot; ' + new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) + '</p></div>';
  h += '<div class="card">';
  h += '<p class="kicker">Your report</p>';
  h += '<h1>' + (name ? esc(name) + ', your' : 'Your') + ' interest code is ' + code.join(' &middot; ') + '</h1>';
  h += '<p class="lede">' + code.map(function (k) { return LETTERS[k]; }).join(', then ') + '. Everything below is built from your own answers: ' + answeredRated() + ' rated questions, ' + apt.answered + ' aptitude questions and ' + openDone() + ' written answers.</p>';
  if (incomplete) h += '<div class="warnbox small">You have answered ' + answeredRated() + ' of ' + RATED + ' rated questions. The scores below are provisional and will shift as you finish the rest. <a href="#" id="btnFinishRest">Continue the test</a></div>';
  if (v) h += '<div class="warnbox small">' + esc(v.text) + '</div>';
  h += '<div class="btnrow noprint"><button class="btn" id="btnCopy">Copy my results for Instinct</button><button class="btn ghost" id="btnPrint" style="flex:0 0 auto">Print</button></div>';
  h += '<div id="copyMsg"></div>';
  h += '</div>';

  h += '<div class="card"><h2>The short version</h2>';
  profileText(pct).forEach(function (t) { h += '<p class="small">' + esc(t) + '</p>'; });
  h += '</div>';

  h += '<div class="card"><p class="kicker">The decision in front of you</p><h2>Which stream for Class 11</h2>';
  h += '<p style="font-size:18px;font-weight:700;margin:6px 0 10px">' + esc(adv.rec) + '</p>';
  adv.why.forEach(function (x) { h += '<p class="small">' + esc(x) + '</p>'; });
  if (adv.caveat) h += '<div class="goldbox small">' + esc(adv.caveat) + '</div>';
  h += '</div>';

  h += '<div class="card"><h2>Aptitude, measured</h2>';
  h += '<p class="small">' + apt.correct + ' of ' + apt.total + ' correct' + (apt.pct != null ? ' (' + apt.pct + '%)' : '') + '. Forty questions is a short indicator, not a standardised battery, so treat a difference of three or four questions as noise.</p>';
  ['NUM', 'LOG', 'VER', 'DAT'].forEach(function (k) {
    if (!apt.by[k]) return;
    var o = apt.by[k];
    h += barRow(CG.aptLabels[k], o.c + ' of ' + o.n + ' right', o.pct);
  });
  if (apt.by.NUM && pct['P3:N'] != null) {
    var cmp = '';
    if (pct['P3:N'] > apt.by.NUM.pct + 15) cmp = 'You rate your maths higher than you scored, which usually means the method is there but speed or accuracy is not.';
    else if (apt.by.NUM.pct > pct['P3:N'] + 15) cmp = 'You score better on numbers than you give yourself credit for.';
    else cmp = 'Your self-rating and your score agree, which is a good sign of an accurate picture.';
    h += '<p class="small" style="margin-top:12px">You rated your numbers at ' + pct['P3:N'] + ', logic at ' + (pct['P3:Lg'] || 0) + ' and language at ' + (pct['P3:Vb'] || 0) + ' out of 100. ' + esc(cmp) + '</p>';
  }
  h += '</div>';

  h += '<div class="card"><h2>Interests</h2><p class="small">' + esc(CG.groups[0].blurb) + '</p>';
  h += radarSVG(pct);
  sortedScales(pct, 'P1').forEach(function (s) { h += barRow(s.name, '', s.pct); });
  h += '<p class="small" style="margin-top:10px"><b>Reads as:</b> ' + esc(sortedScales(pct, 'P1')[0].high) + '</p>';
  h += '</div>';

  h += '<div class="card"><h2>Personality</h2><p class="small">' + esc(CG.groups[1].blurb) + '</p>';
  sortedScales(pct, 'P2').filter(function (s) { return s.code !== 'V'; }).forEach(function (s) { h += barRow(s.name, '', s.pct); });
  h += '</div>';

  h += '<div class="card"><h2>What you want from work</h2><p class="small">' + esc(CG.groups[3].blurb) + '</p>';
  sortedScales(pct, 'P4').forEach(function (s) { h += barRow(s.name, '', s.pct); });
  h += '</div>';

  h += '<div class="card"><h2>Study habits and gaps</h2><p class="small">' + esc(CG.groups[4].blurb) + ' Anything under 45 here is worth fixing before the board exam, whatever stream you pick.</p>';
  sortedScales(pct, 'P5').forEach(function (s) { h += barRow(s.name, '', s.pct, true); });
  h += '</div>';

  h += '<div class="card"><h2>Risk, competition, independence</h2><p class="small">' + esc(CG.groups[5].blurb) + '</p>';
  sortedScales(pct, 'P6').forEach(function (s) { h += barRow(s.name, '', s.pct); });
  h += '<h3 style="margin-top:16px">How you learn</h3><p class="small">' + esc(CG.groups[6].blurb) + '</p>';
  sortedScales(pct, 'P7').forEach(function (s) { h += barRow(s.name, '', s.pct); });
  h += '</div>';

  h += '<div class="card"><h2>Strengths</h2><ul style="padding-left:18px;margin:0 0 6px">';
  strengths.forEach(function (s) { h += '<li style="margin-bottom:8px"><b>' + esc(s.name) + ' (' + s.pct + ')</b><br><span class="small">' + esc(s.high) + '</span></li>'; });
  h += '</ul></div>';
  h += '<div class="card"><h2>Weak spots</h2><ul style="padding-left:18px;margin:0 0 6px">';
  weak.forEach(function (s) { h += '<li style="margin-bottom:8px"><b>' + esc(s.name) + ' (' + s.pct + ')</b><br><span class="small">' + esc(s.low) + '</span></li>'; });
  h += '</ul></div>';

  var fixes = [];
  sortedScales(pct, 'P5').slice(-3).forEach(function (s) { if (FIX[s.code]) fixes.push({ t: s.name + ': ' + FIX[s.code] }); });
  var aptOrder = ['NUM', 'LOG', 'VER', 'DAT'].filter(function (k) { return apt.by[k]; }).sort(function (a, b) { return apt.by[a].pct - apt.by[b].pct; });
  if (aptOrder.length && apt.by[aptOrder[0]].pct < 60 && FIX[aptOrder[0]]) fixes.push({ t: CG.aptLabels[aptOrder[0]] + ': ' + FIX[aptOrder[0]] });
  h += '<div class="card"><h2>What to improve first</h2><p class="small">Three or four things, in order. None of them need money or a new school.</p><ol style="padding-left:20px;margin:0">';
  fixes.slice(0, 4).forEach(function (f) { h += '<li style="margin-bottom:8px">' + esc(f.t) + '</li>'; });
  h += '</ol></div>';

  h += '<div class="card"><h2>Careers that fit you</h2>';
  h += '<p class="small">Ranked by a mix of your interests (52%), your measured and self-rated ability (23%), your personality (13%) and what you want from work (12%), then adjusted for the budget, maths and time constraints you gave. Money is shown separately as a rating out of five, so you can see the trade you are making rather than have it made for you.</p>';
  fits.slice(0, 8).forEach(function (f) { h += careerCard(f); });
  h += '<details><summary>The other ' + (fits.length - 8) + ' careers, in order</summary><div class="body">';
  fits.slice(8).forEach(function (f) { h += '<div class="brow" style="grid-template-columns:1fr 46px"><div class="blab">' + esc(f.c.name) + '<small>' + esc(f.c.cluster) + ' &middot; money ' + f.c.money + '/5</small></div><div class="bval">' + f.fit + '</div></div>'; });
  h += '</div></details></div>';

  var top3 = fits.slice(0, 3);
  h += '<div class="card"><h2>Your next twelve months</h2><ol style="padding-left:20px;margin:0">';
  h += '<li style="margin-bottom:10px"><b>Settle the stream by February.</b> ' + esc(adv.rec) + ' is what your answers point to. Talk it through with your parents using this page, not from memory.</li>';
  if (fixes.length) h += '<li style="margin-bottom:10px"><b>Fix the biggest study gap first.</b> ' + esc(fixes[0].t) + '</li>';
  h += '<li style="margin-bottom:10px"><b>Test one career, do not just read about it.</b> Take ' + esc(top3[0].c.name) + ' and spend two weeks on it: three day-in-the-life videos, one person to talk to, one small thing you make or try. ' + esc(top3[0].c.exams) + ' is the gate, so look at the actual paper once.</li>';
  h += '<li style="margin-bottom:10px"><b>Keep a second option warm.</b> ' + esc(top3[1].c.name) + ' (fit ' + top3[1].fit + ') and ' + esc(top3[2].c.name) + ' (fit ' + top3[2].fit + ') are close enough that you do not have to choose today, and the Class 11 subjects overlap.</li>';
  h += '<li style="margin-bottom:10px"><b>Do not spend money on coaching yet.</b> Nothing in your report needs it before Class 11 starts. The one exception is a portfolio subject like design, and that needs work, not fees.</li>';
  h += '</ol></div>';

  h += '<div class="card noprint"><h2>Send this to Instinct</h2>';
  h += '<p class="small">The written report is built from your answers, so send them across. Copy puts a summary on your clipboard: paste it into the chat. The backup file can be restored on another device.</p>';
  h += '<div class="btnrow"><button class="btn" id="btnCopy2">Copy my results</button><button class="btn ghost" id="btnDownload" style="flex:0 0 auto">Backup file</button></div>';
  h += '<div id="copyMsg2"></div>';
  h += '<p class="tiny muted" style="margin-top:14px">Restore a backup: <input type="file" id="fileRestore" accept=".json" style="border:0;padding:6px 0;margin:0"></p>';
  h += '</div>';

  h += '<div class="card"><h2>Honest limits</h2>';
  h += '<p class="small">This is a structured self-report plus a short aptitude test. It is not clinically validated, not standardised on Indian students, and not a diagnosis. The salary ranges are broad 2025-26 estimates from public sources (listed below), not offers, and they move. Your scores compare you with yourself, not with a national sample. Where the report gives a career, read it as a direction worth testing, not a destiny.</p>';
  h += '<details><summary>Where the money numbers come from</summary><div class="body"><ul style="padding-left:18px;margin:0">';
  CG.sources.forEach(function (s) { h += '<li style="margin-bottom:6px">' + esc(s.what) + '<br><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.url) + '</a></li>'; });
  h += '</ul></div></details>';
  h += '</div>';
  return h;
}

/* ---------- export ---------- */
function summaryText() {
  var pct = scores(), apt = aptResult(), code = interestCode(pct), fits = careerFits(pct);
  var L = [];
  L.push('CAREER ASSESSMENT RESULTS' + ((S.about.name || '').trim() ? ' - ' + S.about.name.trim() : ''));
  L.push('Taken: ' + new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }));
  L.push('Interest code: ' + code.join(' '));
  L.push('');
  L.push('APTITUDE: ' + apt.correct + '/' + apt.total + (apt.pct != null ? ' (' + apt.pct + '%)' : '') + ' | ' + ['NUM', 'LOG', 'VER', 'DAT'].filter(function (k) { return apt.by[k]; }).map(function (k) { return k + ' ' + apt.by[k].c + '/' + apt.by[k].n; }).join(', '));
  ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7'].forEach(function (pk) {
    var s = sortedScales(pct, pk);
    if (!s.length) return;
    L.push(pk + ': ' + s.map(function (x) { return x.code + ' ' + x.pct; }).join(' | '));
  });
  L.push('');
  L.push('ABOUT:');
  CG.about.forEach(function (f) { var v = (S.about[f.id] || '').trim(); if (v) L.push('  ' + f.label + ': ' + v.replace(/\n/g, ' / ')); });
  L.push('');
  L.push('TOP CAREERS: ' + fits.slice(0, 8).map(function (f, i) { return (i + 1) + '. ' + f.c.name + ' (' + f.fit + ')'; }).join('; '));
  L.push('');
  L.push('WRITTEN ANSWERS:');
  CG.open.forEach(function (o) { var v = (S.open[o.n] || '').trim(); if (v) L.push('Q' + o.n + ': ' + v); });
  L.push('');
  L.push('RAW ANSWERS: ' + Object.keys(S.answers).sort(function (a, b) { return a - b; }).map(function (k) { return k + ':' + S.answers[k]; }).join(','));
  return L.join('\n');
}
function payload() {
  return { app: 'career-guide', version: CG.version, generated: new Date().toISOString(), about: S.about, answers: S.answers, open: S.open, scores: scores(), aptitude: aptResult(), careers: careerFits(scores()).slice(0, 10).map(function (f) { return { id: f.c.id, name: f.c.name, fit: f.fit }; }) };
}
function copyText() {
  var t = summaryText();
  function done() {
    ['copyMsg', 'copyMsg2'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.innerHTML = '<div class="okmsg">Copied. Paste it into the chat with Instinct.</div>';
    });
  }
  function fallback() {
    var ta = document.createElement('textarea');
    ta.value = t; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { alert('Copy failed. Use the backup file instead.'); }
    document.body.removeChild(ta);
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(t).then(done, fallback);
  } else fallback();
}
function download() {
  var blob = new Blob([JSON.stringify(payload(), null, 1)], { type: 'application/json' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'career-assessment-' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
}

/* ---------- binding ---------- */
function $(id) { return document.getElementById(id); }
function on(el, ev, fn) { if (el) el.addEventListener(ev, fn); }

function renderMenu() {
  var h = '<ul>';
  h += '<li><a href="#" data-go="about">About you<span class="st">' + (aboutFilled() ? 'saved' : 'not started') + '</span></a></li>';
  var ad = CG.apt.items.filter(function (i) { return S.answers[i.n] != null; }).length;
  h += '<li><a href="#" data-go="apt"' + (ad ? ' class="done"' : '') + '>Aptitude and reasoning<span class="st">' + ad + '/' + CG.apt.items.length + '</span></a></li>';
  CG.parts.forEach(function (p, i) {
    h += '<li><a href="#" data-go="part" data-i="' + i + '"' + (partDone(p) === p.items.length ? ' class="done"' : '') + '>' + esc(p.title) + '<span class="st">' + partDone(p) + '/' + p.items.length + '</span></a></li>';
  });
  h += '<li><a href="#" data-go="open">Written answers<span class="st">' + openDone() + '/' + CG.open.length + '</span></a></li>';
  h += '<li><a href="#" data-go="results">' + (answeredRated() >= RATED ? 'My report' : 'Report (finish the test first)') + '<span class="st">' + Math.round(answeredRated() / RATED * 100) + '%</span></a></li>';
  menuEl.innerHTML = h + '</ul>';
}
function bindOpts() {
  Array.prototype.forEach.call(app.querySelectorAll('.opt'), function (b) {
    b.addEventListener('click', function () {
      var n = +b.dataset.n, v = +b.dataset.v;
      S.answers[n] = v; save();
      Array.prototype.forEach.call(app.querySelectorAll('.opt[data-n="' + n + '"]'), function (x) {
        var on = (+x.dataset.v === v);
        x.setAttribute('aria-pressed', on);
        var bb = x.querySelector('b');
        if (bb) bb.style.color = on ? '#fff' : '#0d4f4a';
      });
      chrome();
    });
  });
}
function bindHome() {
  on($('btnStart'), 'click', function () { go('about'); });
  on($('btnResume'), 'click', function () {
    var f = firstUnfinished();
    if (f.route === 'apt') go('apt', { page: f.page });
    else if (f.route === 'part') go('intro', { part: f.part });
    else if (f.route === 'open') go('open');
    else go('results');
  });
  on($('btnRestart'), 'click', function () {
    if (!confirm('Erase all answers on this device and start again?')) return;
    S.answers = {}; S.open = {}; S.about = {}; S.part = 0; S.page = 0; save(); render();
  });
}
function bindAbout() {
  Array.prototype.forEach.call(app.querySelectorAll('[data-f]'), function (el) {
    el.addEventListener('input', function () { S.about[el.dataset.f] = el.value; save(); });
    el.addEventListener('change', function () { S.about[el.dataset.f] = el.value; save(); });
  });
  on($('btnAboutNext'), 'click', function () {
    var f = firstUnfinished();
    if (f.route === 'apt') go('apt', { page: f.page });
    else if (f.route === 'part') go('intro', { part: f.part });
    else if (f.route === 'open') go('open');
    else go('results');
  });
}
function bindAptNav() {
  var pages = Math.ceil(CG.apt.items.length / APAGE);
  on($('btnPrev'), 'click', function () { go('apt', { page: Math.max(0, S.page - 1) }); });
  on($('btnNext'), 'click', function () {
    if (S.page < pages - 1) go('apt', { page: S.page + 1 });
    else go('intro', { part: 0 });
  });
}
function bindPartNav() {
  var i = S.part, p = CG.parts[i];
  var pages = Math.ceil(p.items.length / QPAGE);
  on($('btnPrev'), 'click', function () {
    if (S.page > 0) go('part', { part: i, page: S.page - 1 });
    else if (i === 0) go('apt', { page: Math.ceil(CG.apt.items.length / APAGE) - 1 });
    else go('intro', { part: i - 1 });
  });
  on($('btnNext'), 'click', function () {
    if (S.page < pages - 1) { go('part', { part: i, page: S.page + 1 }); return; }
    var left = p.items.filter(function (it) { return !S.answers[it.n]; }).length;
    if (left > 0 && !confirm(left + ' question' + (left > 1 ? 's' : '') + ' in this section are still blank. Move on anyway?')) return;
    if (i < CG.parts.length - 1) go('intro', { part: i + 1 });
    else go('open');
  });
}
function bindIntro() {
  on($('btnBeginSection'), 'click', function () {
    var p = CG.parts[S.part];
    var idx = p.items.findIndex(function (it) { return !S.answers[it.n]; });
    go('part', { part: S.part, page: idx < 0 ? 0 : Math.floor(idx / QPAGE) });
  });
}
function bindOpen() {
  Array.prototype.forEach.call(app.querySelectorAll('[data-o]'), function (el) {
    el.addEventListener('input', function () { S.open[el.dataset.o] = el.value; save(); });
  });
  on($('btnToResults'), 'click', function () { go('results'); });
}
function bindResults() {
  on($('btnCopy'), 'click', copyText);
  on($('btnCopy2'), 'click', copyText);
  on($('btnDownload'), 'click', download);
  on($('btnPrint'), 'click', function () { window.print(); });
  on($('btnFinishRest'), 'click', function (e) {
    e.preventDefault();
    var f = firstUnfinished();
    if (f.route === 'part') go('intro', { part: f.part });
    else if (f.route === 'apt') go('apt', { page: f.page });
    else go('open');
  });
  on($('fileRestore'), 'change', function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var o = JSON.parse(fr.result);
        if (!o || !o.answers) throw new Error('bad');
        if (!confirm('Replace the answers on this device with the backup?')) return;
        S.answers = o.answers || {}; S.about = o.about || {}; S.open = o.open || {};
        S.part = 0; S.page = 0; save(); go('results');
      } catch (err) { alert('That file could not be read as a backup.'); }
    };
    fr.readAsText(file);
  });
}

function render() {
  chrome();
  var r = S.route;
  if (r === 'about') { app.innerHTML = viewAbout(); bindAbout(); }
  else if (r === 'apt') { app.innerHTML = viewApt(S.page || 0); bindOpts(); bindAptNav(); }
  else if (r === 'intro') { app.innerHTML = viewIntro(S.part); bindIntro(); }
  else if (r === 'part') { app.innerHTML = viewPart(S.part, S.page || 0); bindOpts(); bindPartNav(); }
  else if (r === 'open') { app.innerHTML = viewOpen(); bindOpen(); }
  else if (r === 'results') { app.innerHTML = viewResults(); bindResults(); }
  else { S.route = 'home'; app.innerHTML = viewHome(); bindHome(); }
  window.scrollTo(0, 0);
  renderMenu();
}

menuEl.addEventListener('click', function (e) {
  var a = e.target.closest('a[data-go]');
  if (!a) return;
  e.preventDefault();
  menuEl.hidden = true;
  var dest = a.dataset.go;
  if (dest === 'about') go('about');
  else if (dest === 'apt') go('apt', { page: 0 });
  else if (dest === 'part') go('intro', { part: +a.dataset.i });
  else if (dest === 'open') go('open');
  else if (dest === 'results') {
    if (answeredRated() < RATED) {
      var f = firstUnfinished();
      if (f.route === 'part') go('intro', { part: f.part });
      else if (f.route === 'apt') go('apt', { page: f.page });
      else go('open');
    } else go('results');
  }
});
document.getElementById('menuBtn').addEventListener('click', function () { menuEl.hidden = !menuEl.hidden; });
document.getElementById('brandLink').addEventListener('click', function (e) { e.preventDefault(); go('home'); });

if (S.route === 'home' || !S.route) S.route = 'home';
render();
})();
