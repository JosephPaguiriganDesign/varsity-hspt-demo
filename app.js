/* Varsity — HSPT Prep · live Safari demo (Direction A — Varsity). Pure web, no network calls. */
(function () {
  "use strict";
  var D = window.DEMO_DATA;
  var QBY = {}; D.questions.forEach(function (q) { QBY[q.id] = q; });
  var PBY = {}; D.passages.forEach(function (p) { PBY[p.id] = p; });
  var SECTIONS = [
    { id: "verbal", name: "Verbal", full: "Verbal Skills", badge: "VB" },
    { id: "quantitative", name: "Quantitative", full: "Quantitative Skills", badge: "QT" },
    { id: "reading", name: "Reading", full: "Reading", badge: "RD" },
    { id: "mathematics", name: "Mathematics", full: "Mathematics", badge: "MA" },
    { id: "language", name: "Language", full: "Language", badge: "LA" }
  ];
  var SBY = {}; SECTIONS.forEach(function (s) { SBY[s.id] = s; });
  var TYPE_LABEL = { synonym: "Synonyms", antonym: "Antonyms", analogy: "Analogies", classification: "Classification", logic: "Logic",
    series: "Number Series", comparison: "Quantitative Comparison", "number-sense": "Number Sense", passage: "Reading Passage",
    "vocab-context": "Vocabulary in Context", problem: "Math Problem", geometry: "Geometry", spelling: "Spelling", usage: "Usage",
    agreement: "Subject-Verb Agreement", punctuation: "Punctuation", apostrophe: "Apostrophes", capitalization: "Capitalization", composition: "Composition" };
  var LETTERS = ["A", "B", "C", "D"];
  var STS = "HSPT® is a registered trademark of Scholastic Testing Service, Inc., which is not affiliated with and does not endorse Varsity — HSPT Prep.";
  var KEY = "varsityHsptDemo.v1";
  var FREE_DAILY = 10;

  // ---------- persistence ----------
  function isoDate(d) { var z = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return z.toISOString().slice(0, 10); }
  function defaultTestDate() { var d = new Date(); d.setDate(d.getDate() + 24); return isoDate(d); }
  function fresh() {
    return { v: 1, tab: "today", testDate: defaultTestDate(), tier: "free", records: [], sessions: [], days: [], highlights: {}, vocab: {}, lessonsRead: {}, freeUsed: { date: "", n: 0 }, practice: null, mock: null };
  }
  var S;
  function load() {
    try { var raw = localStorage.getItem(KEY); if (raw) { S = Object.assign(fresh(), JSON.parse(raw)); return; } } catch (e) {}
    S = fresh();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  load();

  // ---------- helpers ----------
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function today() { return isoDate(new Date()); }
  function daysToTest() {
    var t = new Date(S.testDate + "T00:00:00"), n = new Date(); n.setHours(0, 0, 0, 0);
    return Math.round((t - n) / 86400000);
  }
  function markDay() { var d = today(); if (S.days.indexOf(d) < 0) S.days.push(d); }
  function streak() {
    var set = {}; S.days.forEach(function (d) { set[d] = 1; });
    var d = new Date(), n = 0;
    if (!set[isoDate(d)]) d.setDate(d.getDate() - 1);
    while (set[isoDate(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function estScore(acc) { return Math.min(800, Math.max(200, Math.round(200 + acc * 600))); }
  function snapshot() {
    var m = {}; SECTIONS.forEach(function (s) { m[s.id] = { a: 0, c: 0 }; });
    S.records.forEach(function (r) { if (m[r.section]) { m[r.section].a++; if (r.correct) m[r.section].c++; } });
    var accs = [], weakest = null;
    SECTIONS.forEach(function (s) { var x = m[s.id]; x.acc = x.a ? x.c / x.a : null; if (x.a) { accs.push(x.acc); if (weakest === null || x.acc < m[weakest].acc) weakest = s.id; } });
    var total = S.records.length, correct = S.records.filter(function (r) { return r.correct; }).length;
    var w = accs.length ? accs.reduce(function (a, b) { return a + b; }, 0) / accs.length : 0;
    var delta = null;
    if (total >= 10) {
      var half = Math.floor(total / 2), f = S.records.slice(0, half), r2 = S.records.slice(half);
      var fa = f.filter(function (x) { return x.correct; }).length / f.length, ra = r2.filter(function (x) { return x.correct; }).length / r2.length;
      delta = estScore(ra) - estScore(fa);
    }
    return { score: total >= 15 ? estScore(w) : null, total: total, correct: correct, acc: total ? Math.round(correct / total * 100) : 0, m: m, weakest: weakest, delta: total >= 15 ? delta : null };
  }
  function freeLeft() { if (S.tier === "full") return Infinity; if (S.freeUsed.date !== today()) return FREE_DAILY; return Math.max(0, FREE_DAILY - S.freeUsed.n); }
  function useFree() { if (S.tier === "full") return; if (S.freeUsed.date !== today()) S.freeUsed = { date: today(), n: 0 }; S.freeUsed.n++; }

  var screen = document.getElementById("screen"), tabbar = document.getElementById("tabbar"), overlay = document.getElementById("overlay"), toastEl = document.getElementById("toast"), phone = document.getElementById("app");
  var toastT;
  function toast(msg) { toastEl.textContent = msg; toastEl.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { toastEl.hidden = true; }, 2400); }
  function setTabs(on) { tabbar.hidden = !on; }
  Array.prototype.forEach.call(tabbar.querySelectorAll(".tab"), function (b) {
    b.addEventListener("click", function () { S.tab = b.dataset.tab; save(); renderTab(); });
  });

  // ---------- overlays ----------
  var overlayOnClose = null;
  function openSheet(html, opts) {
    opts = opts || {};
    overlay.className = "overlay" + (opts.center ? " center" : "");
    overlay.innerHTML = opts.center ? '<div class="dialog" role="dialog" aria-modal="true">' + html + "</div>"
      : '<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>' + html + "</div>";
    overlay.hidden = false;
    overlayOnClose = opts.onClose || null;
    overlay.onclick = function (e) { if (e.target === overlay && !opts.locked) closeOverlay(); };
  }
  function closeOverlay() { overlay.hidden = true; overlay.innerHTML = ""; var f = overlayOnClose; overlayOnClose = null; if (f) f(); }
  function confirmDialog(title, body, okLabel, okClass, onOk, cancelLabel) {
    openSheet("<h2>" + title + "</h2><p>" + body + '</p><div class="acts"><button class="btn ' + (okClass || "forest") + '" data-ok>' + okLabel + '</button><button class="btn ghost" data-cancel>' + (cancelLabel || "Keep Going") + "</button></div>", { center: true });
    overlay.querySelector("[data-ok]").onclick = function () { closeOverlay(); onOk(); };
    overlay.querySelector("[data-cancel]").onclick = function () { closeOverlay(); };
  }

  // ---------- question rendering ----------
  function stemHtml(q) {
    if (q.type === "comparison") {
      var lines = q.stem.split("\n").map(function (l) { return l.trim(); }).filter(Boolean);
      var a = "", b = "";
      lines.forEach(function (l) { if (/^Column A:/i.test(l)) a = l.replace(/^Column A:\s*/i, ""); if (/^Column B:/i.test(l)) b = l.replace(/^Column B:\s*/i, ""); });
      return '<p class="stem">Compare the two amounts.</p><div class="cols"><div class="col"><span class="h">COLUMN A</span><div class="v">' + esc(a) + '</div></div><div class="col"><span class="h">COLUMN B</span><div class="v">' + esc(b) + "</div></div></div>";
    }
    return '<p class="stem">' + esc(q.stem) + "</p>";
  }
  function choicesHtml(q, sel, revealed) {
    return '<div class="choices">' + q.choices.map(function (c, i) {
      var cls = "choice";
      if (revealed) { if (i === q.answer) cls += " correct"; else if (i === sel) cls += " miss"; }
      else if (i === sel) cls += " sel";
      return '<button class="' + cls + '" data-choice="' + i + '"' + (revealed ? " disabled" : "") + ' aria-pressed="' + (i === sel) + '"><span class="lt">' + LETTERS[i] + "</span><span>" + esc(c) + "</span></button>";
    }).join("") + "</div>";
  }
  function passageBarHtml(q) {
    if (!q.passageId || !PBY[q.passageId]) return "";
    var p = PBY[q.passageId];
    return '<button class="pbar-pass" data-passage="' + p.id + '" aria-label="Open passage ' + esc(p.title) + '"><span class="tag">PASSAGE</span><span class="pv"><b>' + esc(p.title) + "</b>" + esc(p.text.split("\n\n")[0]) + '</span><span class="chev">⌃</span></button>';
  }
  function openPassage(pid) {
    var p = PBY[pid];
    var hl = S.highlights[pid] || [];
    var body = p.paragraphs.map(function (para, pi) {
      return "<p>" + para.map(function (s, si) {
        var key = pi + ":" + si;
        return '<span class="sent' + (hl.indexOf(key) >= 0 ? " hl" : "") + '" role="button" tabindex="0" data-sent="' + key + '">' + esc(s) + "</span> ";
      }).join("") + "</p>";
    }).join("");
    openSheet('<header><h2>' + esc(p.title) + '</h2><button class="x" data-x aria-label="Close passage">✕</button></header><div class="body"><p class="hint">Tap any sentence to highlight or unhighlight it. Highlights stay for this passage across questions.</p><div class="passage-text">' + body + "</div></div>");
    overlay.querySelector("[data-x]").onclick = closeOverlay;
    Array.prototype.forEach.call(overlay.querySelectorAll("[data-sent]"), function (el) {
      function toggle() {
        var k = el.dataset.sent, arr = S.highlights[pid] || [];
        var i = arr.indexOf(k); if (i >= 0) arr.splice(i, 1); else arr.push(k);
        S.highlights[pid] = arr; save();
        el.classList.toggle("hl", i < 0);
      }
      el.addEventListener("click", toggle);
      el.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
    });
  }
  function bindPassageBar(root) { var b = root.querySelector("[data-passage]"); if (b) b.onclick = function () { openPassage(b.dataset.passage); }; }

  // ---------- TABS ----------
  function brandHtml() {
    return '<div class="brand"><img src="assets/app-icon.png" alt="Varsity icon"><div><b>Varsity — HSPT Prep</b><small>Train like a top scorer</small></div><a class="demopill" href="https://josephpaguirigandesign.github.io/varsity-hspt-site/" target="_blank" rel="noopener" style="text-decoration:none">PRODUCT SITE &#8599;</a></div>';
  }
  function splitsHtml(snap) {
    return '<div class="splits">' + SECTIONS.map(function (s) {
      var x = snap.m[s.id], pct = x.a ? Math.round(x.acc * 100) : 0;
      return '<div class="split"><span class="nm">' + s.name + '</span><span class="bar' + (pct >= 80 ? " lime" : "") + '"><i style="width:' + pct + '%"></i></span><span class="pct">' + (x.a ? pct + "%" : "—") + "</span></div>";
    }).join("") + "</div>";
  }
  function countdownHtml() {
    var d = daysToTest();
    var txt = d > 1 ? "DAYS TO TEST DAY" : d === 1 ? "DAY TO TEST DAY" : d === 0 ? "TEST DAY IS TODAY" : "TEST DAY PASSED";
    return '<button class="countdown" data-settings><span class="num">' + (d >= 0 ? d : "—") + '</span><span class="txt">' + txt + '</span><span class="edit">Edit ›</span></button>';
  }
  function renderToday() {
    var snap = snapshot();
    var delta = snap.delta === null ? '<span class="delta flat">' + (snap.total ? snap.total + "/15 to trend" : "Start training") + "</span>"
      : '<span class="delta">' + (snap.delta > 0 ? "▲ +" : snap.delta < 0 ? "▼ " : "• ") + snap.delta + "</span>";
    var resume = "";
    if (S.mock) resume = '<button class="btn outline" style="margin-top:10px" data-resume-mock>RESUME PAUSED MOCK · ' + esc(SBY[D.mock.sections[S.mock.secIdx].section].name) + "</button>";
    else if (S.practice) resume = '<button class="btn outline" style="margin-top:10px" data-resume-practice>RESUME DRILL · ' + (S.practice.idx + 1) + "/" + S.practice.ids.length + "</button>";
    screen.className = "screen";
    screen.innerHTML = brandHtml() +
      '<div class="hero"><div class="lbl">EST. HSPT SCORE</div><div class="score-row"><span class="score">' + (snap.score === null ? "—" : snap.score) + '</span><span class="score-of">/ 800</span>' + delta + "</div>" +
      '<div class="note">' + (snap.score === null ? ("Answer 15 questions to unlock estimate (" + snap.total + "/15 answered).") : ("Estimated score for practice only. Not an official HSPT score." + (snap.weakest ? " · FOCUS: " + SBY[snap.weakest].name.toUpperCase() : ""))) + "</div></div>" +
      countdownHtml() +
      '<div class="section-title"><h2>Section Splits</h2><span class="eyebrow">' + streak() + "-day streak</span></div><div class=\"card\">" + splitsHtml(snap) + "</div>" +
      '<div class="section-title"><h2>Today’s Training</h2><span class="eyebrow">' + (S.tier === "full" ? "Full Pass" : freeLeft() + " free questions left today") + "</span></div>" +
      '<button class="btn lime" data-daily>START 15-MIN DAILY DRILL</button><div style="text-align:center;font-size:13px;color:var(--sub);margin-top:6px">10 targeted questions + instant explanations</div>' + resume +
      '<div class="section-title"><h2>Quick Launch</h2></div><div class="quick">' +
      '<button class="ql" data-mock><span class="ic">⏱</span><b>298-Q Timed Mock</b><span>Mini mock · 5 sections × 3 Q · real timers' + (S.tier === "free" ? " · 🔒 Full Pass" : "") + "</span></button>" +
      '<button class="ql" data-vocab><span class="ic">Aa</span><b>Vocab Review</b><span>' + vocabDue().length + " of 20 cards due</span></button></div>" +
      '<p class="disclaimer">' + esc(STS) + " Live demo with a curated sample of original practice content. Progress is saved only on this device.</p>";
    screen.scrollTop = 0;
    bind(screen, "[data-settings]", openSettings);
    bind(screen, "[data-daily]", function () { startPractice("daily"); });
    bind(screen, "[data-mock]", startMockFlow);
    bind(screen, "[data-vocab]", startVocab);
    bind(screen, "[data-resume-mock]", function () { renderMock(); });
    bind(screen, "[data-resume-practice]", function () { renderPracticeSession(); });
  }
  function bind(root, sel, fn) { var el = root.querySelector(sel); if (el) el.onclick = fn; }

  var practiceFilter = "all";
  function renderPractice() {
    if (S.tab !== "practice" && arguments.length === 0) {}
    screen.className = "screen";
    var chips = [["all", "All"], ["verbal", "Verbal"], ["quantitative", "Quantitative"], ["reading", "Reading"], ["mathematics", "Mathematics"], ["language", "Language"]];
    var list = "";
    if (practiceFilter === "all") {
      SECTIONS.forEach(function (s) { list += sectionRow(s); });
    } else list = sectionRow(SBY[practiceFilter]);
    screen.innerHTML = brandHtml() + '<h1 class="h1">Practice</h1>' +
      '<div class="chips">' + chips.map(function (c) { return '<button class="chip" data-filter="' + c[0] + '" aria-pressed="' + (practiceFilter === c[0]) + '">' + c[1] + "</button>"; }).join("") + "</div>" +
      '<div class="section-title"><h2>Section Drills</h2><span class="eyebrow">' + (S.tier === "full" ? "Full Pass" : freeLeft() + " free questions left today") + "</span></div>" + list +
      (S.practice ? '<button class="btn outline" data-resume-practice style="margin-bottom:10px">RESUME DRILL · ' + (S.practice.idx + 1) + "/" + S.practice.ids.length + "</button>" : "") +
      '<div class="section-title"><h2>Timed Mocks</h2></div>' +
      '<button class="qrow" data-mock><span class="badge">⏱</span><span class="txt"><b>Mini Timed Mock</b><span>5 sections × 3 questions · HSPT section timers · Skip, Flag, Grid</span></span>' + (S.tier === "free" ? '<span class="lock">🔒 Full Pass</span>' : '<span class="go">›</span>') + "</button>" +
      (S.mock ? '<button class="btn outline" data-resume-mock style="margin-bottom:10px">RESUME PAUSED MOCK</button>' : "") +
      '<div class="section-title"><h2>Vocab Flashcards</h2></div>' +
      '<button class="qrow" data-vocab><span class="badge">Aa</span><span class="txt"><b>Spaced Vocab · 20 Cards</b><span>' + vocabDue().length + ' due · flip card · Still learning / Got it</span></span><span class="go">›</span></button>' +
      '<div class="section-title"><h2>Lessons</h2><span class="eyebrow">Strategy Lessons</span></div>' +
      D.lessons.map(function (l, i) {
        return '<button class="qrow" data-lesson="' + i + '"><span class="badge">' + SBY[l.section].badge + '</span><span class="txt"><b>' + esc(l.title) + "</b><span>" + SBY[l.section].name + " · " + l.minutes + " min" + (S.lessonsRead[l.id] ? " · ✓ Read" : "") + '</span></span><span class="go">›</span></button>';
      }).join("") +
      '<button class="qrow" data-paywall><span class="badge">22</span><span class="txt"><b>All 22 Strategy Lessons</b><span>Included with the one-time Full Pass</span></span>' + (S.tier === "free" ? '<span class="lock">Preview</span>' : '<span class="go">›</span>') + "</button>" +
      '<p class="disclaimer">' + esc(STS) + "</p>";
    screen.scrollTop = 0;
    Array.prototype.forEach.call(screen.querySelectorAll("[data-filter]"), function (b) { b.onclick = function () { practiceFilter = b.dataset.filter; renderPractice(); }; });
    Array.prototype.forEach.call(screen.querySelectorAll("[data-section]"), function (b) { b.onclick = function () { startPractice(b.dataset.section); }; });
    Array.prototype.forEach.call(screen.querySelectorAll("[data-lesson]"), function (b) { b.onclick = function () { renderLesson(+b.dataset.lesson); }; });
    bind(screen, "[data-mock]", startMockFlow);
    bind(screen, "[data-vocab]", startVocab);
    bind(screen, "[data-paywall]", openPaywall);
    bind(screen, "[data-resume-mock]", function () { renderMock(); });
    bind(screen, "[data-resume-practice]", function () { renderPractice2(); });
  }
  function renderPractice2() { renderPracticeSession(); }
  function sectionRow(s) {
    var qs = D.questions.filter(function (q) { return q.section === s.id; });
    var snap = snapshot(), x = snap.m[s.id];
    return '<button class="qrow" data-section="' + s.id + '"><span class="badge">' + s.badge + '</span><span class="txt"><b>' + s.full + "</b><span>" + qs.length + " demo questions" + (x.a ? " · " + Math.round(x.acc * 100) + "% accuracy" : "") + (s.id === "reading" ? " · 2 passages" : s.id === "quantitative" ? " · incl. comparisons" : "") + '</span></span><span class="go">›</span></button>';
  }

  function renderProgress() {
    var snap = snapshot();
    var status, cls;
    if (!snap.total) { status = "Not started yet"; cls = "start"; }
    else if (snap.score === null) { status = "Building baseline (" + snap.total + "/15 questions)"; cls = "track"; }
    else if (snap.score >= 650) { status = "On track for a strong score"; cls = "ready"; }
    else if (snap.score >= 500) { status = "Building — keep the rhythm"; cls = "track"; }
    else { status = "Needs focused practice"; cls = "start"; }
    var d = daysToTest();
    screen.className = "screen";
    screen.innerHTML = '<div class="topbar"><h1 class="h1">Progress</h1><button class="iconbtn" data-settings aria-label="Settings">⚙︎</button></div>' +
      '<div class="section-title"><h2>Parent Readiness Glance</h2><span class="eyebrow">' + (d >= 0 ? d + " days to HSPT" : "Test day passed") + "</span></div>" +
      '<div class="hero"><span class="status ' + cls + '">' + status + '</span><div class="lbl" style="margin-top:14px">ESTIMATED HSPT SCORE</div><div class="score-row"><span class="score">' + (snap.score === null ? "—" : snap.score) + '</span><span class="score-of">/ 800</span></div><div class="note">Based on ' + snap.total + " questions · Estimated score for practice only. Not an official HSPT score.</div></div>" +
      '<div class="statgrid" style="margin-top:12px"><div class="stat"><b>' + streak() + '</b><span>Day streak</span></div><div class="stat"><b>' + (snap.total ? snap.acc + "%" : "—") + '</b><span>Accuracy</span></div><div class="stat"><b>' + snap.total + '</b><span>Answered</span></div></div>' +
      '<div class="section-title"><h2>Section Accuracy</h2>' + (snap.weakest ? '<span class="eyebrow">Fastest gain: ' + SBY[snap.weakest].name + "</span>" : "") + "</div><div class=\"card\">" + splitsHtml(snap) + "</div>" +
      (snap.weakest ? '<button class="btn ghost" style="margin-top:10px" data-drill-weak>Drill ' + SBY[snap.weakest].name + "</button>" : "") +
      '<div class="section-title"><h2>Recent Sessions</h2></div><div class="card">' +
      (S.sessions.length ? S.sessions.slice(-6).reverse().map(function (x) {
        return '<div class="sess"><div><b>' + esc(x.title) + "</b><small>" + esc(x.when) + "</small></div><b>" + x.correct + "/" + x.total + "</b></div>";
      }).join("") : '<div style="color:var(--sub);font-size:14px">No sessions yet. Start a drill from Today.</div>') + "</div>" +
      '<div class="section-title"><h2>Vocab</h2></div><div class="card"><div class="sess"><div><b>Cards marked “Got it”</b><small>Spaced repetition across 20 demo cards</small></div><b>' + Object.keys(S.vocab).filter(function (k) { return S.vocab[k].box >= 2; }).length + "/20</b></div></div>" +
      '<button class="btn outline" style="margin-top:16px" data-paywall>' + (S.tier === "full" ? "FULL PASS · PREVIEW" : "VIEW FULL PASS") + "</button>" +
      '<p class="disclaimer">' + esc(STS) + "</p>";
    screen.scrollTop = 0;
    bind(screen, "[data-settings]", openSettings);
    bind(screen, "[data-paywall]", openPaywall);
    bind(screen, "[data-drill-weak]", function () { startPractice(snap.weakest); });
  }
  function renderTab() {
    setTabs(true);
    Array.prototype.forEach.call(tabbar.querySelectorAll(".tab"), function (b) { if (b.dataset.tab === S.tab) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    if (S.tab === "practice") renderPractice(); else if (S.tab === "progress") renderProgress(); else renderToday();
  }

  // ---------- Settings ----------
  function openSettings() {
    openSheet('<header><h2>Settings</h2><button class="x" data-x aria-label="Close settings">✕</button></header><div class="body">' +
      '<div class="setrow"><div><b>Test date</b><small>Drives the Test-Day Countdown</small></div><input type="date" id="testdate" value="' + esc(S.testDate) + '" aria-label="Test date"></div>' +
      '<div class="setrow" style="display:block"><b>Demo preview tier</b><small>Preview Free vs Full Pass lock states</small><div class="seg" style="margin-top:10px"><button data-tier="free" aria-pressed="' + (S.tier === "free") + '">Free</button><button data-tier="full" aria-pressed="' + (S.tier === "full") + '">Full Pass</button></div></div>' +
      '<div class="setrow"><div><b>Full Pass preview</b><small>One-Time Full Pass · Apple Family Sharing · Zero Subscriptions</small></div><button class="btn small outline" data-pw>View</button></div>' +
      '<div style="margin-top:18px"><button class="btn danger" data-reset>Reset Demo Progress</button></div>' +
      '<p class="disclaimer">' + esc(STS) + "</p></div>");
    overlay.querySelector("[data-x]").onclick = closeOverlay;
    overlay.querySelector("#testdate").onchange = function (e) { if (e.target.value) { S.testDate = e.target.value; save(); toast("Test date updated"); } };
    Array.prototype.forEach.call(overlay.querySelectorAll("[data-tier]"), function (b) {
      b.onclick = function () { S.tier = b.dataset.tier; save(); Array.prototype.forEach.call(overlay.querySelectorAll("[data-tier]"), function (x) { x.setAttribute("aria-pressed", String(x === b)); }); toast(S.tier === "full" ? "Previewing Full Pass" : "Previewing Free tier"); };
    });
    overlay.querySelector("[data-pw]").onclick = function () { closeOverlay(); openPaywall(); };
    overlay.querySelector("[data-reset]").onclick = function () {
      confirmDialog("Reset demo progress?", "This clears answers, scores, streaks, vocab progress, highlights, and any paused drill or mock on this device.", "Reset Everything", "danger", function () {
        var tab = S.tab; S = fresh(); S.tab = tab; try { localStorage.removeItem(KEY); } catch (e) {} save(); paused = false; renderTab(); toast("Demo progress reset");
      }, "Cancel");
    };
    overlayOnClose = function () { renderTab(); };
  }

  // ---------- Full Pass preview ----------
  function openPaywall() {
    var full = S.tier === "full";
    openSheet('<header><h2>Varsity Full Pass</h2><button class="x" data-x aria-label="Close">✕</button></header><div class="body pw">' +
      '<img src="assets/app-icon.png" alt="Varsity icon"><div class="k">VARSITY FULL PASS</div><h2>FULL PASS.<br>ZERO SUBSCRIPTIONS.</h2>' +
      '<p class="sub">Pay once and share with up to 5 family members through Apple Family Sharing—no monthly fees, no ads, no account.</p>' +
      "<ul><li>All 967 original questions + unlimited practice across 18 generators</li><li>2 full 298-question timed mocks + fresh no-repeat generated mocks</li><li>All 22 lessons, 447 spaced-repetition vocab cards &amp; your test-date study plan</li><li>Works 100% offline—one purchase covers parent &amp; student devices</li></ul>" +
      (full ? '<div class="btn forest" aria-disabled="true">✓ FULL PASS UNLOCKED (DEMO PREVIEW)</div>' : '<button class="btn lime" data-unlock>UNLOCK FULL PASS (DEMO PREVIEW)</button>') +
      '<p class="terms">One-Time Full Pass · Apple Family Sharing · Zero Subscriptions</p><p class="fine">Demo only — nothing is purchased. Toggle Free vs Full Pass below to preview lock states.</p>' +
      '<div class="seg" style="margin-top:12px"><button data-tier="free" aria-pressed="' + (!full) + '">Free preview</button><button data-tier="full" aria-pressed="' + full + '">Full Pass preview</button></div>' +
      '<p class="fine" style="margin-top:14px">100% offline · No account · No data collected</p><p class="disclaimer">' + esc(STS) + "</p></div>");
    overlay.querySelector("[data-x]").onclick = closeOverlay;
    var u = overlay.querySelector("[data-unlock]");
    if (u) u.onclick = function () { S.tier = "full"; save(); closeOverlay(); openPaywall(); toast("Demo: Full Pass preview unlocked"); };
    Array.prototype.forEach.call(overlay.querySelectorAll("[data-tier]"), function (b) { b.onclick = function () { S.tier = b.dataset.tier; save(); closeOverlay(); openPaywall(); }; });
    overlayOnClose = function () { renderTab(); };
  }

  // ---------- Practice drill ----------
  function pickDaily() {
    var snap = snapshot(), order = SECTIONS.map(function (s) { return s.id; });
    if (snap.weakest) { order = [snap.weakest].concat(order.filter(function (x) { return x !== snap.weakest; })); }
    var pools = {}; order.forEach(function (s) { pools[s] = shuffle(D.questions.filter(function (q) { return q.section === s; }).map(function (q) { return q.id; })); });
    var out = [], i = 0;
    while (out.length < 10) { var s = order[i % order.length]; if (pools[s].length) out.push(pools[s].pop()); i++; if (i > 200) break; }
    // keep reading questions grouped by passage for flow
    return out;
  }
  function startPractice(kind) {
    if (S.practice) {
      confirmDialog("Resume your drill?", "You have a drill in progress (" + (S.practice.idx + 1) + "/" + S.practice.ids.length + "). Resume it, or discard it to start this new drill.", "Resume Drill", "forest", function () { renderPracticeSession(); }, "Cancel");
      var cancel = overlay.querySelector("[data-cancel]");
      cancel.insertAdjacentHTML("beforebegin", '<button class="btn outline" data-discard>Discard &amp; Start New</button>');
      overlay.querySelector("[data-discard]").onclick = function () { closeOverlay(); S.practice = null; save(); startPractice(kind); };
      return;
    }
    var ids, title;
    if (kind === "daily") { ids = pickDaily(); title = "Daily Drill"; }
    else { ids = D.questions.filter(function (q) { return q.section === kind; }).map(function (q) { return q.id; }); title = SBY[kind].name + " Drill"; }
    if (freeLeft() <= 0) { openPaywall(); toast("Free daily practice used — preview the Full Pass"); return; }
    if (S.tier === "free" && ids.length > freeLeft()) ids = ids.slice(0, freeLeft());
    S.practice = { ids: ids, idx: 0, sel: null, revealed: false, results: [], title: title, kind: kind };
    save(); renderPracticeSession();
  }
  function renderPracticeSession() {
    var p = S.practice; if (!p) { renderTab(); return; }
    setTabs(false);
    var q = QBY[p.ids[p.idx]];
    var pct = Math.round((p.idx + (p.revealed ? 1 : 0)) / p.ids.length * 100);
    screen.className = "screen session";
    screen.innerHTML = '<div class="shead"><div class="row"><button class="close" data-close aria-label="Close drill">✕</button><div class="title">' + esc(p.title.toUpperCase()) + '</div><div class="count">' + (p.idx + 1) + "/" + p.ids.length + '</div></div><div class="pbar"><i style="width:' + pct + '%"></i></div></div>' +
      '<div class="sbody">' + passageBarHtml(q) + '<span class="qtype">' + SBY[q.section].name + " · " + (TYPE_LABEL[q.type] || q.type) + "</span>" + stemHtml(q) + choicesHtml(q, p.sel, p.revealed) +
      (p.revealed ? feedbackHtml(q, p.sel) : "") + "</div>" +
      '<div class="sfoot">' + (p.revealed ? '<button class="btn forest" data-next>' + (p.idx + 1 < p.ids.length ? "Next Question →" : "See Results →") + "</button>" : '<button class="btn lime" data-check' + (p.sel === null ? " disabled" : "") + ">Check Answer</button>") + "</div>";
    screen.querySelector(".sbody").scrollTop = 0;
    bindPassageBar(screen);
    screen.querySelector("[data-close]").onclick = function () {
      confirmDialog("Leave this drill?", "Your progress in this drill is saved. You can resume it from Today or Practice.", "Save & Exit", "forest", function () { S.tab = S.tab || "today"; save(); renderTab(); }, "Keep Practicing");
    };
    Array.prototype.forEach.call(screen.querySelectorAll("[data-choice]"), function (b) {
      b.onclick = function () { if (p.revealed) return; p.sel = +b.dataset.choice; save(); renderPracticeSession(); };
    });
    bind(screen, "[data-check]", function () {
      if (p.sel === null) { toast("Pick an answer first."); return; }
      var ok = p.sel === q.answer;
      p.revealed = true; p.results.push({ id: q.id, sel: p.sel, correct: ok });
      S.records.push({ qid: q.id, section: q.section, correct: ok, ts: Date.now() });
      useFree(); markDay(); save(); renderPracticeSession();
      var fb = screen.querySelector(".fb"); if (fb) fb.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
    bind(screen, "[data-next]", function () {
      if (p.idx + 1 < p.ids.length) { p.idx++; p.sel = null; p.revealed = false; save(); renderPracticeSession(); }
      else finishPractice();
    });
  }
  function feedbackHtml(q, sel) {
    var ok = sel === q.answer;
    var head = ok ? ["Spot on.", "Right.", "Locked in."][q.id.length % 3] : "Not quite. The answer is " + LETTERS[q.answer] + ".";
    return '<div class="fb ' + (ok ? "ok" : "no") + '" role="status"><h3>' + head + "</h3><p>" + esc(q.explanation) + "</p></div>";
  }
  function addSession(title, correct, total) {
    S.sessions.push({ title: title, correct: correct, total: total, when: new Date().toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) });
    if (S.sessions.length > 20) S.sessions = S.sessions.slice(-20);
  }
  function finishPractice() {
    var p = S.practice; if (!p) return;
    var correct = p.results.filter(function (r) { return r.correct; }).length;
    addSession(p.title, correct, p.results.length); markDay();
    var missed = p.results.filter(function (r) { return !r.correct; }).map(function (r) { return r.id; });
    var kind = p.kind, title = p.title;
    S.practice = null; save();
    renderSummary({ title: correct === p.results.length ? "Perfect drill." : correct / p.results.length >= 0.7 ? "Strong work." : "Good reps.", sub: title + " complete", correct: correct, total: p.results.length, results: p.results,
      actions: (missed.length ? '<button class="btn lime" data-retry>RETRY ' + missed.length + " MISSED</button>" : "") + '<button class="btn ' + (missed.length ? "ghost" : "lime") + '" data-again>ANOTHER DRILL</button><button class="btn outline" data-done>BACK TO TODAY</button>',
      bind: function () {
        bind(screen, "[data-retry]", function () { S.practice = { ids: missed, idx: 0, sel: null, revealed: false, results: [], title: "Retry Missed", kind: kind }; save(); renderPracticeSession(); });
        bind(screen, "[data-again]", function () { startPractice(kind); });
        bind(screen, "[data-done]", function () { S.tab = "today"; save(); renderTab(); });
      } });
  }
  function renderSummary(o) {
    setTabs(false);
    var pct = o.total ? Math.round(o.correct / o.total * 100) : 0;
    screen.className = "screen";
    screen.innerHTML = '<div class="sum"><div class="ring" style="--p:' + pct + '"><div><b>' + pct + '%</b><span>' + o.correct + " / " + o.total + ' correct</span></div></div><h1>' + esc(o.title) + "</h1><p>" + esc(o.sub) + "</p>" +
      (o.extra || "") + '<div style="display:flex;flex-direction:column;gap:10px">' + o.actions + "</div>" +
      (o.results && o.results.length ? '<div class="review"><div class="section-title" style="margin-top:8px"><h2>Review</h2></div>' + o.results.map(function (r) {
        var q = QBY[r.id];
        return '<div class="rev"><span class="m ' + (r.correct ? "ok" : "no") + '">' + (r.correct ? "✓" : "•") + "</span><div>" + esc(q.stem.replace(/\n+/g, " ")) + "<small>" + (r.sel === null || r.sel === undefined ? "Skipped" : "Your answer: " + LETTERS[r.sel]) + " · Correct: " + LETTERS[q.answer] + ". " + esc(q.explanation) + "</small></div></div>";
      }).join("") + "</div>" : "") + '<p class="disclaimer" style="text-align:left">' + esc(STS) + "</p></div>";
    screen.scrollTop = 0;
    o.bind();
  }

  // ---------- Lessons ----------
  function renderLesson(i) {
    var l = D.lessons[i];
    setTabs(false);
    screen.className = "screen session";
    var ex = l.example;
    screen.innerHTML = '<div class="shead"><div class="row"><button class="close" data-close aria-label="Back">‹</button><div class="title">LESSON</div><div class="count"></div></div></div>' +
      '<div class="sbody lesson"><span class="qtype">' + SBY[l.section].name + " · " + l.minutes + ' min</span><h1 class="h1" style="margin-bottom:14px">' + esc(l.title) + "</h1>" +
      l.paragraphs.map(function (p) { return "<p>" + esc(p) + "</p>"; }).join("") +
      '<div class="ex"><span class="qtype">Worked Example</span><p class="stem">' + esc(ex.stem) + "</p>" + choicesHtml(ex, ex.answer, true) + '<div class="fb ok"><h3>Answer: ' + LETTERS[ex.answer] + "</h3><p>" + esc(ex.explanation) + "</p></div></div>" +
      '<div class="tips"><b>COACH TIPS</b><ul>' + l.tips.map(function (t) { return "<li>" + esc(t) + "</li>"; }).join("") + "</ul></div></div>" +
      '<div class="sfoot"><button class="btn lime" data-drill>PRACTICE ' + SBY[l.section].name.toUpperCase() + " →</button></div>";
    screen.querySelector("[data-close]").onclick = function () { S.lessonsRead[l.id] = true; save(); S.tab = "practice"; renderTab(); };
    screen.querySelector("[data-drill]").onclick = function () { S.lessonsRead[l.id] = true; save(); startPractice(l.section); };
  }

  // ---------- Vocab ----------
  var vocabQueue = [], vocabPos = 0, vocabFlipped = false, vocabStats = { got: 0, still: 0 };
  var DAY = 86400000;
  function vocabDue() {
    var now = Date.now();
    return D.vocab.filter(function (v) { var st = S.vocab[v.word]; return !st || st.due <= now; });
  }
  function startVocab() {
    var due = vocabDue();
    vocabQueue = (due.length ? due : D.vocab.slice()).map(function (v) { return v.word; });
    vocabPos = 0; vocabFlipped = false; vocabStats = { got: 0, still: 0 };
    renderVocab();
  }
  function renderVocab() {
    setTabs(false);
    if (vocabPos >= vocabQueue.length) {
      renderSummary({ title: "Vocab session done.", sub: vocabStats.got + " got it · " + vocabStats.still + " still learning", correct: vocabStats.got, total: vocabStats.got + vocabStats.still, extra: '<p style="font-size:14px">“Got it” cards come back later on a spaced schedule. “Still learning” cards return soon.</p>',
        actions: '<button class="btn lime" data-again>REVIEW AGAIN</button><button class="btn outline" data-done>BACK TO TODAY</button>',
        bind: function () { bind(screen, "[data-again]", startVocab); bind(screen, "[data-done]", function () { S.tab = "today"; save(); renderTab(); }); } });
      return;
    }
    var w = vocabQueue[vocabPos], v = D.vocab.filter(function (x) { return x.word === w; })[0], st = S.vocab[w] || { box: 0 };
    screen.className = "screen session";
    screen.innerHTML = '<div class="shead"><div class="row"><button class="close" data-close aria-label="Close vocab">✕</button><div class="title">VOCAB REVIEW</div><div class="count">' + (vocabPos + 1) + "/" + vocabQueue.length + '</div></div><div class="pbar"><i style="width:' + Math.round(vocabPos / vocabQueue.length * 100) + '%"></i></div></div>' +
      '<div class="sbody"><div style="text-align:center"><span class="due">Box ' + st.box + " of 4 · tap the card to flip</span></div>" +
      '<div class="flashwrap"><div class="flash' + (vocabFlipped ? " flipped" : "") + '" data-flip role="button" tabindex="0" aria-label="Flip card">' +
      '<div class="face front"><div class="w">' + esc(v.word) + '</div><div class="tap">TAP TO FLIP</div></div>' +
      '<div class="face back"><div class="w">' + esc(v.word) + '</div><div class="d">' + esc(v.def) + '</div><div class="sa">Synonym: ' + esc(v.syn) + " · Antonym: " + esc(v.ant) + '</div><div class="ex">“' + esc(v.example) + "”</div></div>" +
      "</div></div></div>" +
      '<div class="sfoot"><div class="vacts"><button class="btn outline" data-still>Still learning</button><button class="btn lime" data-got>Got it</button></div></div>';
    screen.querySelector("[data-close]").onclick = function () { renderTab(); };
    var card = screen.querySelector("[data-flip]");
    function flip() { vocabFlipped = !vocabFlipped; card.classList.toggle("flipped", vocabFlipped); }
    card.onclick = flip;
    card.onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); } };
    screen.querySelector("[data-still]").onclick = function () { grade(w, false); };
    screen.querySelector("[data-got]").onclick = function () { grade(w, true); };
  }
  function grade(w, got) {
    var st = S.vocab[w] || { box: 0, due: 0 };
    if (got) { st.box = Math.min(4, st.box + 1); st.due = Date.now() + [0, 1, 3, 7, 14][st.box] * DAY; vocabStats.got++; }
    else { st.box = 0; st.due = Date.now() + 10 * 60000; vocabStats.still++; vocabQueue.push(w); if (vocabQueue.length > 60) vocabQueue.pop(); }
    S.vocab[w] = st; markDay(); save();
    vocabPos++; vocabFlipped = false; renderVocab();
  }

  // ---------- Timed mock ----------
  var paused = false, tickT = null, lastTick = Date.now();
  function startMockFlow() {
    if (S.tier === "free") { openPaywall(); toast("Timed mocks are part of the Full Pass — preview it here"); return; }
    if (S.mock) {
      confirmDialog("Resume paused mock?", "You have a paused timed mock in progress. Starting a new mock will replace it.", "Resume Mock", "forest", function () { paused = false; renderMock(); }, "Start New Mock");
      overlay.querySelector("[data-cancel]").onclick = function () { closeOverlay(); S.mock = null; beginMock(); };
      return;
    }
    beginMock();
  }
  function beginMock() {
    S.mock = { secIdx: 0, qIdx: 0, answers: {}, flags: {}, remaining: D.mock.sections.map(function (s) { return s.durationSeconds; }), done: [] };
    paused = false; save(); renderMock();
  }
  function fmt(sec) { sec = Math.max(0, Math.ceil(sec)); var m = Math.floor(sec / 60), s = sec % 60; return m + ":" + (s < 10 ? "0" : "") + s; }
  function stopTick() { if (tickT) { clearInterval(tickT); tickT = null; } }
  function startTick() {
    stopTick(); lastTick = Date.now();
    tickT = setInterval(function () {
      var m = S.mock; if (!m) { stopTick(); return; }
      var now = Date.now(), dt = (now - lastTick) / 1000; lastTick = now;
      if (paused || document.hidden || !overlay.hidden) return;
      m.remaining[m.secIdx] -= dt;
      var t = screen.querySelector("[data-timer]");
      if (t) { t.textContent = fmt(m.remaining[m.secIdx]); t.classList.toggle("low", m.remaining[m.secIdx] <= 60); }
      if (Math.floor(now / 5000) !== Math.floor((now - dt * 1000) / 5000)) save();
      if (m.remaining[m.secIdx] <= 0) { m.remaining[m.secIdx] = 0; toast("Time’s up for this section."); finishSection(true); }
    }, 500);
  }
  function renderMock() {
    var m = S.mock; if (!m) { renderTab(); return; }
    setTabs(false);
    var sec = D.mock.sections[m.secIdx], qid = sec.questionIds[m.qIdx], q = QBY[qid];
    var sel = m.answers[qid] === undefined ? null : m.answers[qid];
    var flagged = !!m.flags[qid];
    var last = m.qIdx === sec.questionIds.length - 1, lastSec = m.secIdx === D.mock.sections.length - 1;
    screen.className = "screen session";
    screen.innerHTML = '<div class="shead"><div class="row"><button class="close" data-pause aria-label="Pause mock">❚❚</button><div class="title">' + esc(sec.title.toUpperCase()) + " · " + (m.secIdx + 1) + "/5</div>" +
      '<span class="timer' + (m.remaining[m.secIdx] <= 60 ? " low" : "") + '" data-timer>' + fmt(m.remaining[m.secIdx]) + '</span></div><div class="pbar"><i style="width:' + Math.round((m.qIdx + 1) / sec.questionIds.length * 100) + '%"></i></div></div>' +
      '<div class="sbody">' + passageBarHtml(q) + '<span class="qtype">Question ' + (m.qIdx + 1) + " of " + sec.questionIds.length + " · " + (TYPE_LABEL[q.type] || q.type) + (flagged ? " · ⚑ Flagged" : "") + "</span>" + stemHtml(q) + choicesHtml(q, sel, false) +
      '<div style="font-size:12px;color:var(--sub);margin-top:14px">Demo mini mock: 3 questions per section with the HSPT section time limit (' + fmt(sec.durationSeconds) + " for " + sec.officialCount + " questions on the real " + "298-question mock).</div></div>" +
      '<div class="sfoot"><div class="mocktools"><button data-skip>Skip</button><button data-flag class="' + (flagged ? "on" : "") + '">' + (flagged ? "⚑ Flagged" : "⚐ Flag") + '</button><button data-grid>▦ Grid</button></div>' +
      '<button class="btn ' + (last ? "lime" : "forest") + '" style="margin-top:10px" data-next>' + (last ? (lastSec ? "SUBMIT MOCK" : "FINISH SECTION") : "Next →") + "</button></div>";
    bindPassageBar(screen);
    Array.prototype.forEach.call(screen.querySelectorAll("[data-choice]"), function (b) {
      b.onclick = function () { var i = +b.dataset.choice; if (m.answers[qid] === i) delete m.answers[qid]; else m.answers[qid] = i; save(); renderMock(); };
    });
    screen.querySelector("[data-pause]").onclick = function () { setPaused(true); };
    screen.querySelector("[data-skip]").onclick = function () { advance(); };
    screen.querySelector("[data-flag]").onclick = function () { if (flagged) delete m.flags[qid]; else m.flags[qid] = true; save(); renderMock(); };
    screen.querySelector("[data-grid]").onclick = openGrid;
    screen.querySelector("[data-next]").onclick = function () { if (last) confirmFinish(); else advance(); };
    startTick();
    if (paused) showPausedCover();
  }
  function advance() { var m = S.mock, sec = D.mock.sections[m.secIdx]; if (m.qIdx < sec.questionIds.length - 1) { m.qIdx++; save(); renderMock(); } else confirmFinish(); }
  function counts() {
    var m = S.mock, sec = D.mock.sections[m.secIdx], un = 0, fl = 0;
    sec.questionIds.forEach(function (id) { if (m.answers[id] === undefined) un++; if (m.flags[id]) fl++; });
    return { un: un, fl: fl };
  }
  function confirmFinish() {
    var m = S.mock, c = counts(), lastSec = m.secIdx === D.mock.sections.length - 1;
    confirmDialog(lastSec ? "Submit mock?" : "Finish " + D.mock.sections[m.secIdx].title + "?",
      "You have <b>" + c.un + "</b> unanswered and <b>" + c.fl + "</b> flagged question" + (c.fl === 1 ? "" : "s") + " in this section. " + (lastSec ? "Submitting grades your mock." : "You can’t return to this section after finishing it."),
      lastSec ? "Submit Mock" : "Finish Section", "lime", function () { finishSection(false); }, "Keep Working");
  }
  function finishSection(timeUp) {
    closeOverlay();
    var m = S.mock, sec = D.mock.sections[m.secIdx];
    var correct = 0, results = [];
    sec.questionIds.forEach(function (id) {
      var q = QBY[id], a = m.answers[id] === undefined ? null : m.answers[id], ok = a === q.answer;
      if (ok) correct++;
      results.push({ id: id, sel: a, correct: ok });
      S.records.push({ qid: id, section: q.section, correct: ok, ts: Date.now() });
    });
    m.done.push({ section: sec.section, correct: correct, total: sec.questionIds.length, results: results, timeUp: !!timeUp });
    markDay();
    if (m.secIdx < D.mock.sections.length - 1) {
      m.secIdx++; m.qIdx = 0; paused = true; save(); stopTick();
      renderBreak();
    } else { stopTick(); finishMock(); }
  }
  function renderBreak() {
    var m = S.mock, prev = m.done[m.done.length - 1], next = D.mock.sections[m.secIdx];
    setTabs(false); stopTick();
    screen.className = "screen";
    screen.innerHTML = '<div class="sum"><div class="eyebrow">SECTION ' + m.secIdx + " OF 5 COMPLETE</div><h1 style=\"margin-top:8px\">" + esc(SBY[prev.section].full) + ": " + prev.correct + "/" + prev.total + "</h1>" +
      "<p>" + (prev.timeUp ? "Time ran out — unanswered questions count as missed. " : "") + "Take a breath. The timer for the next section starts when you tap Start.</p>" +
      '<div class="card" style="text-align:left;margin-bottom:16px"><b>Next: ' + esc(next.title) + "</b><div style=\"color:var(--sub);font-size:14px;margin-top:4px\">" + next.questionIds.length + " demo questions · " + fmt(next.durationSeconds) + " HSPT section time</div></div>" +
      '<button class="btn lime" data-start>START ' + esc(next.title.toUpperCase()) + "</button></div>";
    screen.querySelector("[data-start]").onclick = function () { paused = false; save(); renderMock(); };
  }
  function openGrid() {
    var m = S.mock, sec = D.mock.sections[m.secIdx];
    openSheet('<header><h2>' + esc(sec.title) + ' · Question Grid</h2><button class="x" data-x aria-label="Close grid">✕</button></header><div class="body"><div class="grid">' +
      sec.questionIds.map(function (id, i) {
        var cls = "gcell" + (m.answers[id] !== undefined ? " answered" : "") + (i === m.qIdx ? " current" : "") + (m.flags[id] ? " flagged" : "");
        return '<button class="' + cls + '" data-jump="' + i + '" aria-label="Question ' + (i + 1) + '">' + (i + 1) + "</button>";
      }).join("") + "</div>" +
      '<div class="legend"><span><i class="a"></i>Answered</span><span><i class="c"></i>Current</span><span><i></i>Unanswered</span><span>⚑ Flagged</span></div>' +
      '<button class="btn ghost" style="margin-top:18px" data-finish>' + (m.secIdx === D.mock.sections.length - 1 ? "SUBMIT MOCK" : "FINISH SECTION") + "</button></div>");
    overlay.querySelector("[data-x]").onclick = closeOverlay;
    Array.prototype.forEach.call(overlay.querySelectorAll("[data-jump]"), function (b) { b.onclick = function () { m.qIdx = +b.dataset.jump; save(); closeOverlay(); renderMock(); }; });
    overlay.querySelector("[data-finish]").onclick = function () { closeOverlay(); confirmFinish(); };
  }
  function setPaused(p) { paused = p; if (p) showPausedCover(); else { var c = phone.querySelector(".paused-cover"); if (c) c.remove(); lastTick = Date.now(); } }
  function showPausedCover() {
    if (phone.querySelector(".paused-cover")) return;
    var c = document.createElement("div"); c.className = "paused-cover";
    c.innerHTML = '<div class="eyebrow" style="color:#C8FF2E">AUTO-PAUSE</div><h2>Mock paused</h2><p>The timer stops whenever you leave the app or tap Pause.</p><button class="btn lime" data-resume>RESUME MOCK</button><button class="btn outline" style="background:transparent;color:#fff;border-color:#fff;max-width:280px" data-exit>SAVE &amp; EXIT</button>';
    phone.appendChild(c);
    c.querySelector("[data-resume]").onclick = function () { setPaused(false); lastTick = Date.now(); };
    c.querySelector("[data-exit]").onclick = function () { c.remove(); paused = true; stopTick(); save(); S.tab = "today"; renderTab(); };
  }
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && S.mock && screen.querySelector("[data-timer]") && !paused) { paused = true; save(); }
    else if (!document.hidden && S.mock && screen.querySelector("[data-timer]") && paused) { showPausedCover(); }
  });
  function finishMock() {
    var m = S.mock, correct = 0, total = 0, results = [];
    m.done.forEach(function (d) { correct += d.correct; total += d.total; results = results.concat(d.results); });
    var score = estScore(total ? correct / total : 0);
    addSession("Mini Timed Mock", correct, total);
    S.mock = null; paused = false; save();
    renderSummary({ title: "Mock complete.", sub: "Estimated mock score " + score + " / 800 · practice estimate only", correct: correct, total: total, results: results,
      extra: '<div class="card" style="text-align:left;margin-bottom:16px">' + m.done.map(function (d) { return '<div class="sess"><b>' + esc(SBY[d.section].full) + "</b><b>" + d.correct + "/" + d.total + "</b></div>"; }).join("") + "</div>",
      actions: '<button class="btn lime" data-done>BACK TO TODAY</button><button class="btn outline" data-prog>SEE PROGRESS</button>',
      bind: function () { bind(screen, "[data-done]", function () { S.tab = "today"; save(); renderTab(); }); bind(screen, "[data-prog]", function () { S.tab = "progress"; save(); renderTab(); }); } });
  }

  // resume state on load
  renderTab();
})();
