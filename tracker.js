/* tracker.js — 記錄每次考古題成績（題庫頁與小秘書共用）
 * 放在題庫網站根目錄。每份試卷頁只需：
 *   1. <script src="../tracker.js"></script>   （放在題目 <script> 之前）
 *   2. 交卷時呼叫 Tracker.save({score, correct, wrong, skip, total, elapsed})
 * 交卷後會詢問「要不要記錄這次成績」，使用者按了才寫入。
 * 資料存在這支手機的瀏覽器（localStorage），每次作答是一筆獨立紀錄，
 * 以唯一 id 區分，之後做雲端同步時可直接合併，不會互相覆蓋。
 */
(function () {
  var KEY = 'tgq.v1';

  function load() {
    try {
      var d = JSON.parse(localStorage.getItem(KEY));
      if (d && Array.isArray(d.attempts)) return d;
    } catch (e) {}
    return { v: 1, attempts: [] };
  }
  function persist(d) {
    try { localStorage.setItem(KEY, JSON.stringify(d)); return true; }
    catch (e) { return false; }
  }
  // 試卷編號 = 網址最後兩段，例如 "115/quiz_1101.html"
  function paperId() {
    return location.pathname.split('/').filter(Boolean).slice(-2).join('/');
  }
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }
  function mmss(s) {
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }

  var BTN = 'font:inherit;font-size:14px;padding:8px 16px;border-radius:8px;cursor:pointer;margin:6px 8px 0 0;';
  var BTN_PRI = BTN + 'border:0;background:#2b5fa8;color:#fff;font-weight:700;';
  var BTN_SEC = BTN + 'border:1px solid #b8c2d0;background:#fff;color:#2d3748;';

  // 成績出來後，讓使用者自己決定要不要記錄。三種狀態可以來回切換：
  //   ask（詢問）→ saved（已記錄，可撤銷）↔ skipped（未記錄，可改為記錄）
  function showChoice(rec) {
    var panel = document.getElementById('score-panel');
    if (!panel) return;
    var old = document.getElementById('tgq-notice');
    if (old) old.remove();
    var box = document.createElement('div');
    box.id = 'tgq-notice';
    var bar = panel.querySelector('.filter-bar');
    bar ? panel.insertBefore(box, bar) : panel.appendChild(box);

    function frame(bg, fg) {
      box.style.cssText = 'margin:14px 0 4px;padding:12px 14px;border-radius:10px;font-size:14px;line-height:1.6;text-align:left;background:' + bg + ';color:' + fg + ';';
    }
    function button(label, style, fn) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = label; b.style.cssText = style;
      b.addEventListener('click', fn);
      box.appendChild(b);
    }
    function ask() {
      frame('#eef3fb', '#2d3748');
      box.innerHTML = '要把這次成績（<b>' + rec.score + ' 分</b>）記錄到小秘書嗎？<br><span style="font-size:12.5px;opacity:.8">若只是測試或隨手看看，可以選「這次不記錄」。</span><br>';
      button('記錄這次成績', BTN_PRI, record);
      button('這次不記錄', BTN_SEC, skip);
    }
    function record() {
      var d = load();
      if (!d.attempts.some(function (a) { return a.id === rec.id; })) d.attempts.push(rec);
      if (!persist(d)) { fail(); return; }
      var list = d.attempts.filter(function (a) { return a.paper === rec.paper; });
      var n = list.length, avg = list.reduce(function (s, a) { return s + a.score; }, 0) / n;
      frame('#e6f6ec', '#1f6b45');
      box.innerHTML = '✓ 已記錄為此份第 <b>' + n + '</b> 次作答' +
        (n >= 2 ? '，平均 <b>' + avg.toFixed(1) + '</b> 分' : '，再做一次就會算出平均') +
        '　<a href="../secretary/" style="color:inherit;font-weight:700">查看進度 →</a><br>';
      button('撤銷這次記錄', BTN_SEC, function () {
        var d2 = load();
        d2.attempts = d2.attempts.filter(function (a) { return a.id !== rec.id; });
        persist(d2); skip();
      });
    }
    function skip() {
      frame('#f3f4f6', '#4a5568');
      box.innerHTML = '這次成績沒有記錄。<br>';
      button('改為記錄', BTN_SEC, record);
    }
    function fail() {
      frame('#fdecea', '#b4382b');
      box.textContent = '⚠ 這次成績沒有存成功（可能是私密瀏覽或瀏覽器禁止儲存）。';
    }
    ask();
  }

  // 以「主畫面 app」全螢幕模式開啟時沒有瀏覽器的返回鍵，
  // 所以在試卷頁右下角放一顆固定的「☰ 離開」按鈕，可回小秘書或題庫首頁。
  // 一般瀏覽器（有返回鍵）不顯示。
  function isStandalone() {
    try {
      return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
        window.navigator.standalone === true;
    } catch (e) { return false; }
  }
  function addNav() {
    if (!isStandalone() || !document.body || document.getElementById('tgq-nav')) return;
    var wrap = document.createElement('div');
    wrap.id = 'tgq-nav';
    wrap.style.cssText = 'position:fixed;right:12px;bottom:calc(88px + env(safe-area-inset-bottom));z-index:2147483000;font:14px/1.4 -apple-system,"PingFang TC","Noto Sans TC",sans-serif;text-align:right;';
    var menu = document.createElement('div');
    menu.style.cssText = 'display:none;margin-bottom:8px;background:#fff;border:1px solid #cbd5e0;border-radius:12px;box-shadow:0 4px 16px rgba(0,0,0,.18);overflow:hidden;text-align:left;';
    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.textContent = '☰ 離開';
    toggle.style.cssText = 'font:inherit;font-weight:700;padding:10px 16px;border-radius:22px;border:0;background:#1d3557;color:#fff;box-shadow:0 2px 10px rgba(0,0,0,.3);cursor:pointer;';
    function go(url) {
      var panel = document.getElementById('score-panel');
      var done = panel && panel.style.display === 'block';
      if (!done && !window.confirm('要離開這份試卷嗎？\n還沒交卷的作答不會保留。')) return;
      location.href = url;
    }
    [['回小秘書首頁', '../secretary/'], ['回題庫進度（選試卷）', '../secretary/#prog']].forEach(function (it, i) {
      var a = document.createElement('button');
      a.type = 'button';
      a.textContent = it[0];
      a.style.cssText = 'display:block;width:100%;font:inherit;padding:12px 18px;border:0;background:#fff;color:#1d3557;text-align:left;cursor:pointer;' + (i ? 'border-top:1px solid #e2e8f0;' : '');
      a.addEventListener('click', function () { go(it[1]); });
      menu.appendChild(a);
    });
    toggle.addEventListener('click', function () {
      menu.style.display = menu.style.display === 'none' ? 'block' : 'none';
    });
    wrap.appendChild(menu);
    wrap.appendChild(toggle);
    document.body.appendChild(wrap);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addNav);
  else addNav();

  window.Tracker = {
    KEY: KEY,
    load: load,
    paperId: paperId,
    mmss: mmss,
    // 交卷時呼叫。這時還不會寫入，要等使用者按「記錄這次成績」才存。
    save: function (r) {
      showChoice({
        id: uid(), paper: paperId(), ts: Date.now(),
        score: r.score, correct: r.correct, wrong: r.wrong, skip: r.skip,
        total: r.total, elapsed: r.elapsed
      });
    },
    // 合併外部資料（備份匯入、之後的雲端同步）。以 id 去重，回傳新增筆數。
    merge: function (list) {
      var d = load(), seen = {}, added = 0;
      d.attempts.forEach(function (a) { seen[a.id] = 1; });
      (list || []).forEach(function (a) {
        if (a && a.id && a.paper && typeof a.score === 'number' && !seen[a.id]) {
          d.attempts.push(a); seen[a.id] = 1; added++;
        }
      });
      if (added) persist(d);
      return added;
    },
    remove: function (attemptId) {
      var d = load();
      d.attempts = d.attempts.filter(function (a) { return a.id !== attemptId; });
      return persist(d);
    }
  };
})();
