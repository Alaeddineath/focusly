/* Focusly app: wires the core engine to the page. */
(function () {
  'use strict';

  var C = window.FocuslyCore;
  var I = window.FocuslyI18n;
  var S = window.FocuslySound;

  var KEY = 'focusly.v1';
  var PREFS = 'focusly.v1.prefs';
  var MAX_DOTS = 12;

  var $ = function (sel, el) { return (el || document).querySelector(sel); };
  var $$ = function (sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); };

  var state = loadState();
  var prefs = loadPrefs();
  var lang = I.STRINGS[prefs.lang] ? prefs.lang : I.detect(navigator.languages || [navigator.language]);
  var view = prefs.view === 'stats' ? 'stats' : 'timer';
  var estimate = 1;
  var previewTimer = null;
  var lastClock = '';
  var lastDay = C.dayKey(Date.now());

  /* ---------- Storage ---------- */

  function blank() {
    var settings = C.sanitizeSettings({});
    return { settings: settings, timer: C.newTimer(settings), tasks: [], sessions: [], activeTask: null };
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return C.sanitizeData(JSON.parse(raw));
    } catch (e) { /* broken or missing: start fresh */ }
    return blank();
  }

  function snapshot() {
    return {
      app: 'focusly', version: 1, savedAt: new Date().toISOString(),
      settings: state.settings, timer: state.timer, tasks: state.tasks, sessions: state.sessions, activeTask: state.activeTask
    };
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(snapshot())); } catch (e) { /* storage full or blocked */ }
  }

  function loadPrefs() {
    try { return JSON.parse(localStorage.getItem(PREFS) || '{}') || {}; } catch (e) { return {}; }
  }

  function savePrefs() {
    try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch (e) {}
  }

  /* ---------- Helpers ---------- */

  function tr(key, vars) { return I.t(lang, key, vars); }
  function locale() { return I.LANGS[lang].locale; }
  function now() { return Date.now(); }

  function el(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'class') n.className = attrs[k];
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] != null && attrs[k] !== false) n.setAttribute(k, attrs[k] === true ? '' : attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c != null) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }

  function icon(id) {
    var ns = 'http://www.w3.org/2000/svg';
    var s = document.createElementNS(ns, 'svg');
    s.setAttribute('aria-hidden', 'true');
    var u = document.createElementNS(ns, 'use');
    u.setAttribute('href', '#' + id);
    s.appendChild(u);
    return s;
  }

  function num(n) {
    try { return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1, numberingSystem: 'latn' }).format(n); }
    catch (e) { return String(n); }
  }

  function fmtMin(m) {
    m = Math.round(m);
    if (m < 60) return tr('minShort', { n: num(m) });
    var h = Math.floor(m / 60), r = m % 60;
    return r ? tr('hm', { h: num(h), m: num(r) }) : tr('hOnly', { h: num(h) });
  }

  function fmtDate(ts, opts) {
    try { return new Intl.DateTimeFormat(locale(), Object.assign({ numberingSystem: 'latn' }, opts)).format(new Date(ts)); }
    catch (e) { return new Date(ts).toDateString(); }
  }

  function weekStart() { return lang === 'ar' ? 6 : 1; }

  function taskById(id) {
    for (var i = 0; i < state.tasks.length; i++) if (state.tasks[i].id === id) return state.tasks[i];
    return null;
  }

  /* ---------- Toasts ---------- */

  function toast(msg, action) {
    var zone = $('#toasts');
    var kids = [el('span', { text: msg })];
    var t;
    if (action) kids.push(el('button', { type: 'button', text: action.label, onclick: function () { action.run(); dismiss(); } }));
    var box = el('div', { class: 'toast' }, kids);
    zone.appendChild(box);
    while (zone.children.length > 3) zone.removeChild(zone.firstChild);
    function dismiss() {
      clearTimeout(t);
      box.classList.add('out');
      setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 260);
    }
    t = setTimeout(dismiss, action ? 6000 : 3500);
  }

  function undoable(msg, before) {
    toast(msg, { label: tr('undo'), run: function () { before(); commit(); } });
  }

  /* ---------- Language and theme ---------- */

  function applyLang() {
    var meta = I.LANGS[lang];
    document.documentElement.lang = lang;
    document.documentElement.dir = meta.dir;
    $$('[data-i18n]').forEach(function (n) { n.textContent = tr(n.getAttribute('data-i18n')); });
    $$('[data-i18n-aria]').forEach(function (n) {
      var v = tr(n.getAttribute('data-i18n-aria'));
      n.setAttribute('aria-label', v);
      if (n.tagName === 'BUTTON') n.title = v;
    });
    $$('[data-i18n-ph]').forEach(function (n) { n.placeholder = tr(n.getAttribute('data-i18n-ph')); });
    var sel = $('#langSelect');
    sel.innerHTML = '';
    Object.keys(I.LANGS).forEach(function (code) {
      sel.appendChild(el('option', { value: code, text: I.LANGS[code].name, selected: code === lang }));
    });
    lastClock = '';
    renderAll();
  }

  function effectiveTheme() {
    var t = document.documentElement.dataset.theme;
    if (t) return t;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function renderThemeIcon() {
    var use = $('#themeBtn use');
    use.setAttribute('href', effectiveTheme() === 'dark' ? '#i-sun' : '#i-moon');
  }

  /* ---------- Timer ---------- */

  function buildTicks() {
    var g = $('#ticks');
    var ns = 'http://www.w3.org/2000/svg';
    for (var i = 0; i < 60; i++) {
      var a = i / 60 * Math.PI * 2;
      var major = i % 5 === 0;
      var r1 = 152, r2 = major ? 160 : 157;
      var l = document.createElementNS(ns, 'line');
      l.setAttribute('x1', (160 + Math.sin(a) * r1).toFixed(2));
      l.setAttribute('y1', (160 - Math.cos(a) * r1).toFixed(2));
      l.setAttribute('x2', (160 + Math.sin(a) * r2).toFixed(2));
      l.setAttribute('y2', (160 - Math.cos(a) * r2).toFixed(2));
      if (major) l.setAttribute('class', 'major');
      g.appendChild(l);
    }
  }

  function moodText(t) {
    if (t.status === 'paused') return tr('paused');
    var cap = t.phase.charAt(0).toUpperCase() + t.phase.slice(1);
    return tr((t.status === 'running' ? 'run' : 'idle') + cap);
  }

  function renderTimer() {
    var t = state.timer;
    var n = now();
    var left = C.remaining(t, n);
    var clock = C.formatClock(left);
    var running = t.status === 'running';
    document.documentElement.dataset.phase = t.phase;
    document.body.classList.toggle('running', running);

    if (clock !== lastClock) {
      lastClock = clock;
      $('#clock').textContent = clock;
      document.title = t.status === 'idle' && left === t.total
        ? 'Focusly · ' + tr('tagline')
        : tr('docTitle', { time: clock, phase: tr(t.phase) });
    }

    var p = C.progress(t, n);
    $('#ringFill').style.strokeDashoffset = String(1000 - p * 1000);
    $('#ringDot').style.transform = 'rotate(' + (p * 360).toFixed(2) + 'deg)';

    $$('.phase-pill').forEach(function (b) { b.setAttribute('aria-checked', String(b.dataset.phase === t.phase)); });

    var startBtn = $('#startBtn');
    startBtn.querySelector('use').setAttribute('href', running ? '#i-pause' : '#i-play');
    $('#startLabel').textContent = running ? tr('pause') : (t.status === 'paused' ? tr('resume') : tr('start'));
    $('#mood').textContent = moodText(t);

    var every = state.settings.longEvery;
    var rounds = $('#rounds');
    if (rounds.children.length !== every) {
      rounds.innerHTML = '';
      for (var i = 0; i < every; i++) rounds.appendChild(el('i'));
    }
    Array.prototype.forEach.call(rounds.children, function (d, i) {
      d.className = i < t.round ? 'on' : (i === t.round && t.phase === 'focus' ? 'now' : '');
    });
    $('#roundText').textContent = tr('roundOf', { n: num(Math.min(t.round + 1, every)), total: num(every) });
  }

  function renderNowTask() {
    var task = taskById(state.activeTask);
    var title = $('#nowTitle');
    title.textContent = task ? task.title : tr('pickHint');
    title.classList.toggle('none', !task);
  }

  function syncSound(force) {
    if (previewTimer && !force) return;
    if (force && previewTimer) { clearTimeout(previewTimer); previewTimer = null; }
    var t = state.timer;
    var want = t.status === 'running' && t.phase === 'focus' ? state.settings.sound : 'off';
    S.play(want);
    renderSoundLive();
  }

  function notify(title, body) {
    if (!state.settings.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
    if (!document.hidden && document.hasFocus && document.hasFocus()) return;
    try {
      var n = new Notification(title, { body: body, icon: 'icons/icon.svg', tag: 'focusly', renotify: true });
      n.onclick = function () { window.focus(); n.close(); };
    } catch (e) { /* some browsers only allow notifications from a service worker */ }
  }

  function handleDone(done) {
    var last = done[done.length - 1];
    done.forEach(function (d) {
      if (d.phase !== 'focus') return;
      var task = taskById(state.activeTask);
      if (task && !task.completed) task.done += 1;
      state.sessions.push({
        id: C.uid(), start: d.start, end: d.end, minutes: d.minutes,
        taskId: task ? task.id : null, title: task ? task.title : null
      });
    });
    if (last.phase === 'focus') {
      toast(tr('focusDone', { min: num(last.minutes) }));
      notify(tr('nFocusTitle'), tr('nFocusBody'));
    } else {
      toast(tr('breakDone'));
      notify(tr('nBreakTitle'), tr('nBreakBody'));
    }
    if (state.settings.chime) S.chime(last.phase !== 'focus');
  }

  function loop() {
    var res = C.tick(state.timer, now(), state.settings);
    if (res.done.length) {
      state.timer = res.timer;
      handleDone(res.done);
      commit();
      return;
    }
    var day = C.dayKey(now());
    if (day !== lastDay) { lastDay = day; renderAll(); }
    renderTimer();
  }

  /** Save, then redraw everything that depends on state. */
  function commit() {
    save();
    syncSound(true);
    renderAll();
  }

  function setTimer(next, undoMsg) {
    var before = state.timer;
    state.timer = next;
    commit();
    if (undoMsg) undoable(undoMsg, function () {
      var b = Object.assign({}, before);
      // A running timer that was undone keeps running from where it was.
      state.timer = b;
    });
  }

  function hasProgress(t) {
    return t.status !== 'idle' || C.remaining(t, now()) < t.total;
  }

  function onStart() {
    setTimer(C.toggle(state.timer, now()));
  }

  function onReset() {
    var t = state.timer;
    if (!hasProgress(t)) return;
    setTimer(C.reset(t, state.settings), tr('reset') + ' · ' + C.formatClock(C.remaining(t, now())));
  }

  function onSkip() {
    var t = state.timer;
    setTimer(C.skip(t, now(), state.settings), hasProgress(t) ? tr('skip') + ' · ' + tr(t.phase) : null);
  }

  function onChoose(phase) {
    var t = state.timer;
    if (phase === t.phase && !hasProgress(t)) return;
    setTimer(C.choose(t, phase, state.settings), hasProgress(t) ? tr(phase) : null);
  }

  /* ---------- Today ---------- */

  function renderToday() {
    var d = C.dayTotal(state.sessions, now());
    var goal = state.settings.goal;
    $('#todaySessions').textContent = tr('sessionsN', { n: d.count });
    $('#goalFill').style.width = Math.min(100, d.minutes / goal * 100) + '%';
    var text = $('#goalText');
    text.textContent = '';
    if (d.minutes >= goal) text.appendChild(el('strong', { text: tr('goalDone') }));
    else {
      var parts = tr('goalOf', { done: '\u0000', goal: num(goal) }).split('\u0000');
      text.appendChild(document.createTextNode(parts[0]));
      text.appendChild(el('strong', { text: num(Math.round(d.minutes)) }));
      text.appendChild(document.createTextNode(parts[1] || ''));
    }
  }

  /* ---------- Tasks ---------- */

  function sortedTasks() {
    return state.tasks.slice().sort(function (a, b) {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return a.createdAt - b.createdAt;
    });
  }

  function renderTasks() {
    var list = $('#taskList');
    list.innerHTML = '';
    var tasks = sortedTasks();
    tasks.forEach(function (task) {
      var active = task.id === state.activeTask;
      var dots = el('span', { class: 'dots', 'aria-hidden': 'true' });
      var shown = Math.min(MAX_DOTS, Math.max(task.estimate, task.done));
      for (var i = 0; i < shown; i++) {
        dots.appendChild(el('i', { class: i < task.done ? (i < task.estimate ? 'on' : 'extra') : '' }));
      }
      var meta = el('span', { class: 't-meta' }, [
        dots,
        el('span', { class: 't-count', text: num(task.done) + '/' + num(task.estimate) })
      ]);
      if (active) meta.appendChild(el('span', { class: 't-badge', text: tr('current') }));
      else if (task.done > task.estimate && !task.completed) meta.appendChild(el('span', { class: 't-badge', text: tr('overEstimate') }));

      var li = el('li', { class: 'task' + (active ? ' active' : '') + (task.completed ? ' completed' : '') }, [
        el('button', {
          class: 'check', type: 'button', 'aria-pressed': String(task.completed),
          'aria-label': tr(task.completed ? 'markUndone' : 'markDone', { title: task.title }),
          onclick: function () { toggleDone(task.id); }
        }, [icon('i-check')]),
        el('button', {
          class: 'pick', type: 'button', disabled: task.completed, 'aria-pressed': String(active),
          'aria-label': tr('setActive', { title: task.title }),
          onclick: function () { setActive(task.id); }
        }, [el('span', { class: 't-title', text: task.title }), meta]),
        el('button', {
          class: 'del', type: 'button', 'aria-label': tr('deleteTask', { title: task.title }), title: tr('deleteTask', { title: task.title }),
          onclick: function () { deleteTask(task.id); }
        }, [icon('i-trash')])
      ]);
      list.appendChild(li);
    });
    var finished = state.tasks.filter(function (t) { return t.completed; }).length;
    $('#tasksEmpty').hidden = state.tasks.length > 0;
    $('#clearDoneBtn').hidden = finished === 0;
    $('#doneCount').textContent = finished ? tr('finishedN', { n: finished }) : '';
    $('#estOut').textContent = num(estimate);
    renderNowTask();
  }

  function addTask(title) {
    var task = C.sanitizeTask({ id: C.uid(), title: title, estimate: estimate, done: 0, createdAt: now() });
    if (!task) return false;
    state.tasks.push(task);
    if (!state.activeTask) state.activeTask = task.id;
    estimate = 1;
    commit();
    return true;
  }

  function setActive(id) {
    state.activeTask = state.activeTask === id ? null : id;
    commit();
  }

  function toggleDone(id) {
    var task = taskById(id);
    if (!task) return;
    task.completed = !task.completed;
    if (task.completed) {
      if (state.activeTask === id) {
        var next = sortedTasks().filter(function (t) { return !t.completed; })[0];
        state.activeTask = next ? next.id : null;
      }
      toast(tr('taskDone', { title: task.title }));
    }
    commit();
  }

  function deleteTask(id) {
    var idx = state.tasks.findIndex(function (t) { return t.id === id; });
    if (idx < 0) return;
    var removed = state.tasks.splice(idx, 1)[0];
    var wasActive = state.activeTask === id;
    if (wasActive) state.activeTask = null;
    commit();
    undoable(tr('taskDeleted'), function () {
      state.tasks.splice(Math.min(idx, state.tasks.length), 0, removed);
      if (wasActive) state.activeTask = id;
    });
  }

  function clearDone() {
    var before = state.tasks.slice();
    state.tasks = state.tasks.filter(function (t) { return !t.completed; });
    commit();
    undoable(tr('finishedN', { n: before.length - state.tasks.length }) + ' · ' + tr('clearDone'), function () { state.tasks = before; });
  }

  /* ---------- Sound ---------- */

  function renderSound() {
    var box = $('#soundChips');
    box.innerHTML = '';
    C.SOUNDS.forEach(function (name) {
      var on = state.settings.sound === name;
      box.appendChild(el('button', {
        class: 'chip', type: 'button', role: 'radio', 'aria-checked': String(on), 'data-sound': name,
        onclick: function () { pickSound(name); }
      }, [el('span', { class: 'eq', 'aria-hidden': 'true' }, [el('b'), el('b'), el('b')]), tr(name)]));
    });
    $('#volume').value = String(state.settings.volume);
    renderSoundLive();
  }

  function renderSoundLive() {
    var live = S.playing();
    $$('.chip').forEach(function (c) { c.classList.toggle('live', c.dataset.sound === live && live !== 'off'); });
  }

  function pickSound(name) {
    state.settings.sound = name;
    save();
    clearTimeout(previewTimer);
    previewTimer = null;
    var focusing = state.timer.status === 'running' && state.timer.phase === 'focus';
    if (!focusing && name !== 'off') {
      // A short preview so you can hear it before you start.
      S.play(name);
      previewTimer = setTimeout(function () { previewTimer = null; syncSound(); }, 4000);
    } else syncSound(true);
    renderSound();
  }

  /* ---------- Stats ---------- */

  function tile(iconId, label, value, sub) {
    return el('div', { class: 'card tile' }, [
      el('span', { class: 't-icon' }, [icon(iconId)]),
      el('span', { class: 't-label', text: label }),
      el('span', { class: 't-value', text: value }),
      el('span', { class: 't-sub', text: sub || ' ' })
    ]);
  }

  function renderStats() {
    var ss = state.sessions;
    var n = now();
    var empty = ss.length === 0;
    $('#statsEmpty').hidden = !empty;
    $('#tiles').hidden = empty;
    $('.stats-grid').hidden = empty;
    if (empty) return;

    var today = C.dayTotal(ss, n);
    var all = C.allTime(ss);
    var st = C.streak(ss, n);
    var tiles = $('#tiles');
    tiles.innerHTML = '';
    tiles.appendChild(tile('i-target', tr('statToday'), fmtMin(today.minutes), tr('sessionsN', { n: today.count })));
    tiles.appendChild(tile('i-calendar', tr('statWeek'), fmtMin(C.weekTotal(ss, n, weekStart())), ''));
    tiles.appendChild(tile('i-flame', tr('statStreak'), tr('streakDays', { n: st }).replace(/\d+/, function (d) { return num(+d); }), tr('bestN', { n: num(C.bestStreak(ss)) })));
    tiles.appendChild(tile('i-clock', tr('statAll'), fmtMin(all.minutes), tr('sessionsN', { n: all.count })));

    // Last 7 days
    var days = C.lastDays(ss, n, 7);
    var max = Math.max(state.settings.goal, Math.max.apply(null, days.map(function (d) { return d.minutes; })));
    var bars = $('#bars');
    bars.innerHTML = '';
    days.forEach(function (d, i) {
      var h = d.minutes ? Math.max(4, d.minutes / max * 100) : 3;
      bars.appendChild(el('div', {
        class: 'bar' + (i === 6 ? ' today' : ''), role: 'img',
        'aria-label': fmtDate(d.ts, { weekday: 'long', day: 'numeric', month: 'long' }) + ': ' + fmtMin(d.minutes)
      }, [
        el('span', { class: 'v', text: d.minutes ? fmtMin(d.minutes) : '' }),
        el('span', { class: 'col' + (d.minutes ? ' has' : '') + (d.minutes >= state.settings.goal ? ' goal' : ''), style: 'height:' + h + '%' }),
        el('span', { class: 'd', text: fmtDate(d.ts, { weekday: 'short' }) })
      ]));
    });

    // Heat map: 16 weeks, one column per week.
    var heat = $('#heat');
    heat.innerHTML = '';
    var map = C.byDay(ss);
    var todayStart = C.startOfDay(n);
    var back = (new Date(todayStart).getDay() - weekStart() + 7) % 7;
    var first = C.addDays(todayStart, -back - 15 * 7);
    var cells = 16 * 7;
    var activeDays = 0;
    for (var c = 0; c < cells; c++) {
      var ts = C.addDays(first, c);
      var k = C.dayKey(ts);
      var m = map[k] ? map[k].minutes : 0;
      if (m) activeDays++;
      var label = tr('heatCell', { date: fmtDate(ts, { weekday: 'short', day: 'numeric', month: 'short' }), min: fmtMin(m) });
      heat.appendChild(el('i', {
        class: ts > todayStart ? 'out' : 'l' + C.heatLevel(m, state.settings.goal) + (ts === todayStart ? ' today' : ''),
        title: ts > todayStart ? null : label
      }));
    }
    heat.setAttribute('role', 'img');
    heat.setAttribute('aria-label', tr('heatTitle'));

    // Hours of the day
    var hours = C.byHour(ss);
    var hmax = Math.max.apply(null, hours) || 1;
    var peak = hours.indexOf(hmax);
    var hbox = $('#hours');
    hbox.innerHTML = '';
    hours.forEach(function (m, h) {
      hbox.appendChild(el('span', {
        class: 'h' + (m ? ' has' : '') + (m && h === peak ? ' peak' : ''),
        style: 'height:' + (m ? Math.max(6, m / hmax * 100) : 3) + '%',
        title: String(h).padStart(2, '0') + ':00 · ' + fmtMin(m)
      }));
    });
    var axis = hbox.nextElementSibling;
    if (!axis || !axis.classList.contains('hours-axis')) {
      axis = el('div', { class: 'hours-axis', 'aria-hidden': 'true' });
      hbox.parentNode.insertBefore(axis, hbox.nextSibling);
    }
    axis.innerHTML = '';
    ['00', '06', '12', '18', '23'].forEach(function (s) { axis.appendChild(el('span', { text: s })); });
    hbox.setAttribute('role', 'img');
    hbox.setAttribute('aria-label', tr('bestHours') + ': ' + String(peak).padStart(2, '0') + ':00');

    // Top tasks
    var top = C.byTask(ss).slice(0, 6);
    var tl = $('#topTasks');
    tl.innerHTML = '';
    if (!top.length) tl.appendChild(el('li', {}, [el('p', { class: 'muted-note', text: tr('tasksEmpty') })]));
    var tmax = top.length ? top[0].minutes : 1;
    top.forEach(function (row) {
      var task = taskById(row.taskId);
      var name = task ? task.title : (row.title || tr('noTaskLabel'));
      var track = el('span', { class: 'track' }, [el('span', { style: 'width:' + (row.minutes / tmax * 100) + '%' })]);
      tl.appendChild(el('li', {}, [
        el('span', { class: 'name', text: name }),
        el('span', { class: 'mins', text: fmtMin(row.minutes) }),
        track
      ]));
    });

    // Recent sessions
    var rl = $('#recent');
    rl.innerHTML = '';
    ss.slice(-8).reverse().forEach(function (s) {
      var task = s.taskId ? taskById(s.taskId) : null;
      var name = task ? task.title : (s.title || tr('noTaskLabel'));
      rl.appendChild(el('li', {}, [
        el('span', { class: 'when', text: fmtDate(s.start, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }),
        el('span', { class: 'what' + (s.taskId || s.title ? '' : ' none'), text: name }),
        el('span', { class: 'len', text: fmtMin(s.minutes) })
      ]));
    });
  }

  /* ---------- Views ---------- */

  function showView(v) {
    view = v;
    prefs.view = v;
    savePrefs();
    $$('.tab').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.view === v)); });
    $('#view-timer').hidden = v !== 'timer';
    $('#view-stats').hidden = v !== 'stats';
    if (v === 'stats') renderStats();
  }

  function renderAll() {
    renderTimer();
    renderToday();
    renderTasks();
    renderSound();
    renderThemeIcon();
    if (view === 'stats') renderStats();
  }

  /* ---------- Settings ---------- */

  var RANGES = { focus: [1, 180], short: [1, 60], long: [1, 90], longEvery: [2, 12], goal: [10, 960] };
  var SWITCHES = ['autoBreaks', 'autoFocus', 'chime', 'notify'];

  function openSettings() {
    var f = $('#settingsForm');
    Object.keys(RANGES).forEach(function (k) { f.elements[k].value = state.settings[k]; f.elements[k].removeAttribute('aria-invalid'); });
    SWITCHES.forEach(function (k) { f.elements[k].checked = state.settings[k]; });
    $('#settingsError').textContent = '';
    $('#notifyHint').hidden = !('Notification' in window) || Notification.permission !== 'denied';
    $('#settingsDialog').showModal();
  }

  function saveSettings(e) {
    e.preventDefault();
    var f = $('#settingsForm');
    var next = Object.assign({}, state.settings);
    var bad = null;
    Object.keys(RANGES).forEach(function (k) {
      var input = f.elements[k];
      var v = Number(input.value);
      var ok = input.value.trim() !== '' && Number.isInteger(v) && v >= RANGES[k][0] && v <= RANGES[k][1];
      input.setAttribute('aria-invalid', String(!ok));
      if (!ok && !bad) bad = { input: input, range: RANGES[k] };
      next[k] = v;
    });
    if (bad) {
      $('#settingsError').textContent = tr('errRange', { min: num(bad.range[0]), max: num(bad.range[1]) });
      bad.input.focus();
      return;
    }
    SWITCHES.forEach(function (k) { next[k] = f.elements[k].checked; });
    state.settings = C.sanitizeSettings(next);
    state.timer = C.applySettings(state.timer, state.settings);
    $('#settingsDialog').close();
    commit();
    toast(tr('settingsSaved'));
  }

  function onNotifyToggle(e) {
    var box = e.target;
    if (!box.checked || !('Notification' in window)) return;
    if (Notification.permission === 'granted') return;
    if (Notification.permission === 'denied') { box.checked = false; $('#notifyHint').hidden = false; return; }
    Notification.requestPermission().then(function (p) {
      if (p !== 'granted') { box.checked = false; $('#notifyHint').hidden = p !== 'denied'; }
    });
  }

  function exportData() {
    var blob = new Blob([JSON.stringify(snapshot(), null, 2)], { type: 'application/json' });
    var a = el('a', { href: URL.createObjectURL(blob), download: 'focusly-backup-' + C.dayKey(now()) + '.json' });
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  function importData(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = C.sanitizeData(JSON.parse(String(reader.result)));
        // Don't bring back a timer that was running when the backup was made.
        data.timer = C.newTimer(data.settings, data.timer.phase, data.timer.round);
        state = data;
        $('#settingsDialog').close();
        commit();
        toast(tr('imported'));
      } catch (err) {
        toast(tr('importFail'));
      }
    };
    reader.readAsText(file);
  }

  function clearAll() {
    if (!window.confirm(tr('clearConfirm'))) return;
    state = blank();
    $('#settingsDialog').close();
    commit();
    toast(tr('cleared'));
  }

  /* ---------- Events ---------- */

  function bind() {
    $('#startBtn').addEventListener('click', onStart);
    $('#resetBtn').addEventListener('click', onReset);
    $('#skipBtn').addEventListener('click', onSkip);
    $$('.phase-pill').forEach(function (b) { b.addEventListener('click', function () { onChoose(b.dataset.phase); }); });

    $$('.tab').forEach(function (b) { b.addEventListener('click', function () { showView(b.dataset.view); }); });

    $('#langSelect').addEventListener('change', function (e) {
      lang = e.target.value;
      prefs.lang = lang;
      savePrefs();
      applyLang();
    });

    $('#themeBtn').addEventListener('click', function () {
      var next = effectiveTheme() === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = next;
      prefs.theme = next;
      savePrefs();
      renderThemeIcon();
    });

    $('#taskForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var input = $('#taskInput');
      if (addTask(input.value)) input.value = '';
      input.focus();
    });
    $('#estMinus').addEventListener('click', function () { estimate = Math.max(1, estimate - 1); $('#estOut').textContent = num(estimate); });
    $('#estPlus').addEventListener('click', function () { estimate = Math.min(20, estimate + 1); $('#estOut').textContent = num(estimate); });
    $('#clearDoneBtn').addEventListener('click', clearDone);

    $('#volume').addEventListener('input', function (e) {
      state.settings.volume = Number(e.target.value);
      S.setVolume(state.settings.volume);
    });
    $('#volume').addEventListener('change', save);

    $('#settingsBtn').addEventListener('click', openSettings);
    $('#settingsForm').addEventListener('submit', saveSettings);
    $$('#settingsDialog [data-close]').forEach(function (b) { b.addEventListener('click', function () { $('#settingsDialog').close(); }); });
    $('#settingsForm').elements.notify.addEventListener('change', onNotifyToggle);
    $('#exportBtn').addEventListener('click', exportData);
    $('#importBtn').addEventListener('click', function () { $('#importFile').click(); });
    $('#importFile').addEventListener('change', function (e) {
      if (e.target.files[0]) importData(e.target.files[0]);
      e.target.value = '';
    });
    $('#clearBtn').addEventListener('click', clearAll);

    document.addEventListener('keydown', function (e) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      var tag = (e.target && e.target.tagName) || '';
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(tag) || $('#settingsDialog').open) return;
      var k = e.key.toLowerCase();
      if (k === ' ' || e.code === 'Space') {
        if (tag === 'BUTTON' && e.target.id !== 'startBtn') return; // let Space press the focused button
        e.preventDefault();
        onStart();
      } else if (k === 'r') { onReset(); }
      else if (k === 's') { onSkip(); }
      else if (k === 'n') { e.preventDefault(); showView('timer'); $('#taskInput').focus(); }
    });

    document.addEventListener('visibilitychange', function () { if (!document.hidden) loop(); });

    // Browsers only allow sound after a click or key press; pick it up on the first one.
    var unlock = function () { syncSound(); document.removeEventListener('pointerdown', unlock); document.removeEventListener('keydown', unlock); };
    document.addEventListener('pointerdown', unlock);
    document.addEventListener('keydown', unlock);

    // Keep several open tabs in step.
    window.addEventListener('storage', function (e) {
      if (e.key !== KEY || !e.newValue) return;
      try { state = C.sanitizeData(JSON.parse(e.newValue)); lastClock = ''; syncSound(); renderAll(); } catch (err) {}
    });

    if (window.matchMedia) {
      var mq = window.matchMedia('(prefers-color-scheme: dark)');
      if (mq.addEventListener) mq.addEventListener('change', renderThemeIcon);
    }
  }

  function registerWorker() {
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && location.hostname !== '') {
      window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
    }
  }

  /* ---------- Start ---------- */

  buildTicks();
  bind();
  S.setVolume(state.settings.volume);
  // Catch up on anything that ended while the page was closed.
  var first = C.tick(state.timer, now(), state.settings);
  if (first.done.length) { state.timer = first.timer; handleDone(first.done); save(); }
  applyLang();
  showView(view);
  setInterval(loop, 250);
  registerWorker();

  // For tests and the curious.
  window.Focusly = { state: function () { return state; }, loop: loop };
})();
