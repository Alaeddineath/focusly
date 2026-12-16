/* Focusly core: the timer engine, settings and stats.
   Pure functions with no DOM, so they run the same in the browser and in Node tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FocuslyCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MIN = 60 * 1000;
  var DAY = 24 * 60 * MIN;
  var PHASES = ['focus', 'short', 'long'];
  var SOUNDS = ['off', 'rain', 'waves', 'white', 'pink', 'brown'];

  var DEFAULT_SETTINGS = {
    focus: 25,          // minutes
    short: 5,
    long: 15,
    longEvery: 4,       // a long break after this many focus sessions
    autoBreaks: true,   // start a break by itself when focus ends
    autoFocus: false,   // start focus by itself when a break ends
    goal: 120,          // daily focus goal, in minutes
    sound: 'off',
    volume: 0.5,
    chime: true,
    notify: false
  };

  function clampInt(v, lo, hi, fallback) {
    var n = Math.round(Number(v));
    if (!isFinite(n)) return fallback;
    return Math.min(hi, Math.max(lo, n));
  }

  /** Returns a clean copy of settings, falling back to defaults for anything missing or out of range. */
  function sanitizeSettings(s) {
    s = s && typeof s === 'object' ? s : {};
    var d = DEFAULT_SETTINGS;
    var vol = Number(s.volume);
    return {
      focus: clampInt(s.focus, 1, 180, d.focus),
      short: clampInt(s.short, 1, 60, d.short),
      long: clampInt(s.long, 1, 90, d.long),
      longEvery: clampInt(s.longEvery, 2, 12, d.longEvery),
      autoBreaks: typeof s.autoBreaks === 'boolean' ? s.autoBreaks : d.autoBreaks,
      autoFocus: typeof s.autoFocus === 'boolean' ? s.autoFocus : d.autoFocus,
      goal: clampInt(s.goal, 10, 960, d.goal),
      sound: SOUNDS.indexOf(s.sound) >= 0 ? s.sound : d.sound,
      volume: isFinite(vol) ? Math.min(1, Math.max(0, vol)) : d.volume,
      chime: typeof s.chime === 'boolean' ? s.chime : d.chime,
      notify: typeof s.notify === 'boolean' ? s.notify : d.notify
    };
  }

  function phaseMs(phase, settings) {
    return settings[phase] * MIN;
  }

  /* ---------- Timer ----------
     timer = {
       phase: 'focus' | 'short' | 'long',
       status: 'idle' | 'running' | 'paused',
       endsAt: ms timestamp while running, else null,
       left: ms left while idle or paused,
       total: ms length of this phase (kept so a settings change mid-phase doesn't jump the ring),
       round: focus sessions done in the current set (0 .. longEvery-1)
     } */

  function newTimer(settings, phase, round) {
    phase = PHASES.indexOf(phase) >= 0 ? phase : 'focus';
    var total = phaseMs(phase, settings);
    return { phase: phase, status: 'idle', endsAt: null, left: total, total: total, round: round || 0 };
  }

  function sanitizeTimer(t, settings) {
    if (!t || typeof t !== 'object' || PHASES.indexOf(t.phase) < 0) return newTimer(settings);
    var total = Number(t.total) > 0 ? Number(t.total) : phaseMs(t.phase, settings);
    var round = clampInt(t.round, 0, settings.longEvery - 1, 0);
    if (t.status === 'running' && isFinite(Number(t.endsAt))) {
      return { phase: t.phase, status: 'running', endsAt: Number(t.endsAt), left: null, total: total, round: round };
    }
    var left = Number(t.left);
    if (!(left > 0) || left > total) left = total;
    return { phase: t.phase, status: t.status === 'paused' ? 'paused' : 'idle', endsAt: null, left: left, total: total, round: round };
  }

  function remaining(t, now) {
    if (t.status === 'running') return Math.max(0, t.endsAt - now);
    return t.left;
  }

  /** 0..1, how much of the current phase is done. */
  function progress(t, now) {
    if (!t.total) return 0;
    return Math.min(1, Math.max(0, 1 - remaining(t, now) / t.total));
  }

  function start(t, now) {
    if (t.status === 'running') return t;
    return { phase: t.phase, status: 'running', endsAt: now + t.left, left: null, total: t.total, round: t.round };
  }

  function pause(t, now) {
    if (t.status !== 'running') return t;
    return { phase: t.phase, status: 'paused', endsAt: null, left: Math.max(0, t.endsAt - now), total: t.total, round: t.round };
  }

  function toggle(t, now) {
    return t.status === 'running' ? pause(t, now) : start(t, now);
  }

  /** Back to the start of the current phase, stopped. */
  function reset(t, settings) {
    return newTimer(settings, t.phase, t.round);
  }

  /** Which phase comes after this one, and the round count after it. */
  function nextPhase(phase, round, settings) {
    if (phase === 'focus') {
      var done = round + 1;
      if (done >= settings.longEvery) return { phase: 'long', round: 0 };
      return { phase: 'short', round: done };
    }
    return { phase: 'focus', round: round };
  }

  function autoStarts(phase, settings) {
    return phase === 'focus' ? settings.autoFocus : settings.autoBreaks;
  }

  /** Pick a phase by hand (from the phase pills). Keeps the round count. */
  function choose(t, phase, settings) {
    return newTimer(settings, phase, t.round);
  }

  /** Move on without finishing this phase. A skipped focus session isn't logged and doesn't count toward the long break. */
  function skip(t, now, settings) {
    var next = t.phase === 'focus' ? { phase: 'short', round: t.round } : nextPhase(t.phase, t.round, settings);
    var nt = newTimer(settings, next.phase, next.round);
    return t.status === 'running' && autoStarts(next.phase, settings) ? start(nt, now) : nt;
  }

  /**
   * Moves the timer forward to `now`. Returns { timer, done } where done lists every phase that
   * ended, in order: { phase, start, end, minutes }. If the tab slept through several phases with
   * auto-start on, they're all caught up, each starting exactly when the one before ended.
   */
  function tick(t, now, settings) {
    var done = [];
    var guard = 0;
    while (t.status === 'running' && now >= t.endsAt && guard++ < 500) {
      var end = t.endsAt;
      done.push({ phase: t.phase, start: end - t.total, end: end, minutes: Math.round(t.total / MIN * 10) / 10 });
      var next = nextPhase(t.phase, t.round, settings);
      var nt = newTimer(settings, next.phase, next.round);
      if (autoStarts(next.phase, settings)) nt = { phase: nt.phase, status: 'running', endsAt: end + nt.total, left: null, total: nt.total, round: nt.round };
      t = nt;
    }
    return { timer: t, done: done };
  }

  /** After a settings change: an idle timer picks up the new length; a running or paused one keeps going. */
  function applySettings(t, settings) {
    var round = Math.min(t.round, settings.longEvery - 1);
    if (t.status === 'idle') return newTimer(settings, t.phase, round);
    var c = Object.assign({}, t);
    c.round = round;
    return c;
  }

  function formatClock(ms) {
    var s = Math.ceil(Math.max(0, ms) / 1000);
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var sec = s % 60;
    var mm = String(m).padStart(2, '0');
    return (h ? h + ':' : '') + mm + ':' + String(sec).padStart(2, '0');
  }

  /* ---------- Stats ----------
     sessions = [{ id, start, end, minutes, taskId|null, title|null }] — focus sessions only.
     title is a copy of the task's title, so stats still read well after the task is deleted. */

  function dayKey(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function startOfDay(ts) {
    var d = new Date(ts);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }

  /** Adds n calendar days (safe across daylight-saving changes). */
  function addDays(ts, n) {
    var d = new Date(ts);
    d.setDate(d.getDate() + n);
    return d.getTime();
  }

  function byDay(sessions) {
    var map = {};
    for (var i = 0; i < sessions.length; i++) {
      var s = sessions[i];
      var k = dayKey(s.end);
      if (!map[k]) map[k] = { minutes: 0, count: 0 };
      map[k].minutes += s.minutes;
      map[k].count += 1;
    }
    return map;
  }

  function dayTotal(sessions, ts) {
    var e = byDay(sessions)[dayKey(ts)];
    return e ? { minutes: round1(e.minutes), count: e.count } : { minutes: 0, count: 0 };
  }

  function round1(x) { return Math.round(x * 10) / 10; }

  /** The last n days ending today, oldest first: [{ key, ts, minutes, count }]. */
  function lastDays(sessions, now, n) {
    var map = byDay(sessions);
    var out = [];
    var today = startOfDay(now);
    for (var i = n - 1; i >= 0; i--) {
      var ts = addDays(today, -i);
      var k = dayKey(ts);
      var e = map[k] || { minutes: 0, count: 0 };
      out.push({ key: k, ts: ts, minutes: round1(e.minutes), count: e.count });
    }
    return out;
  }

  /** Days in a row with at least one focus session. Today counts if it has one; if not, the streak is still alive from yesterday. */
  function streak(sessions, now) {
    var map = byDay(sessions);
    var day = startOfDay(now);
    if (!map[dayKey(day)]) day = addDays(day, -1);
    var n = 0;
    while (map[dayKey(day)] && n < 10000) { n++; day = addDays(day, -1); }
    return n;
  }

  function bestStreak(sessions) {
    var keys = Object.keys(byDay(sessions)).sort();
    var best = 0, run = 0, prev = null;
    for (var i = 0; i < keys.length; i++) {
      var p = keys[i].split('-');
      var ts = new Date(+p[0], +p[1] - 1, +p[2]).getTime();
      run = prev !== null && dayKey(addDays(prev, 1)) === keys[i] ? run + 1 : 1;
      if (run > best) best = run;
      prev = ts;
    }
    return best;
  }

  /** Minutes this week, Monday to today (or Saturday first if weekStart is 6, Sunday if 0). */
  function weekTotal(sessions, now, weekStart) {
    weekStart = weekStart == null ? 1 : weekStart;
    var today = startOfDay(now);
    var back = (new Date(today).getDay() - weekStart + 7) % 7;
    var from = addDays(today, -back);
    var m = 0;
    for (var i = 0; i < sessions.length; i++) if (sessions[i].end >= from) m += sessions[i].minutes;
    return round1(m);
  }

  function allTime(sessions) {
    var m = 0;
    for (var i = 0; i < sessions.length; i++) m += sessions[i].minutes;
    return { minutes: round1(m), count: sessions.length };
  }

  /** Heat level 0..4 for a day's minutes, scaled to the daily goal. */
  function heatLevel(minutes, goal) {
    if (!minutes) return 0;
    var r = minutes / goal;
    if (r < 0.25) return 1;
    if (r < 0.6) return 2;
    if (r < 1) return 3;
    return 4;
  }

  /** Focus minutes per hour of the day (0..23), to show when you work best. */
  function byHour(sessions) {
    var h = new Array(24).fill(0);
    for (var i = 0; i < sessions.length; i++) h[new Date(sessions[i].start).getHours()] += sessions[i].minutes;
    return h.map(round1);
  }

  /** Minutes per task, biggest first: [{ taskId, title, minutes, count }]. Sessions with no task are left out. */
  function byTask(sessions) {
    var map = {};
    for (var i = 0; i < sessions.length; i++) {
      var id = sessions[i].taskId;
      if (!id) continue;
      if (!map[id]) map[id] = { taskId: id, title: null, minutes: 0, count: 0 };
      if (sessions[i].title) map[id].title = sessions[i].title;
      map[id].minutes += sessions[i].minutes;
      map[id].count++;
    }
    return Object.keys(map).map(function (k) { map[k].minutes = round1(map[k].minutes); return map[k]; })
      .sort(function (a, b) { return b.minutes - a.minutes; });
  }

  /* ---------- Tasks ---------- */

  function sanitizeTask(t) {
    if (!t || typeof t !== 'object') return null;
    var title = String(t.title == null ? '' : t.title).trim().slice(0, 140);
    if (!title) return null;
    return {
      id: String(t.id || uid()).slice(0, 40),
      title: title,
      estimate: clampInt(t.estimate, 1, 20, 1),
      done: clampInt(t.done, 0, 999, 0),
      completed: !!t.completed,
      createdAt: Number(t.createdAt) || 0
    };
  }

  function sanitizeSession(s) {
    if (!s || typeof s !== 'object') return null;
    var start = Number(s.start), end = Number(s.end), minutes = Number(s.minutes);
    if (!isFinite(start) || !isFinite(end) || end < start || !(minutes > 0) || minutes > 600) return null;
    return {
      id: String(s.id || uid()).slice(0, 40), start: start, end: end, minutes: round1(minutes),
      taskId: s.taskId ? String(s.taskId).slice(0, 40) : null,
      title: s.title ? String(s.title).slice(0, 140) : null
    };
  }

  /** Validates a whole saved state or backup file. Throws on something that isn't a Focusly backup at all. */
  function sanitizeData(d) {
    if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('not-focusly');
    if (d.app && d.app !== 'focusly') throw new Error('not-focusly');
    var settings = sanitizeSettings(d.settings);
    var tasks = (Array.isArray(d.tasks) ? d.tasks : []).map(sanitizeTask).filter(Boolean).slice(0, 500);
    var seen = {};
    tasks = tasks.filter(function (t) { if (seen[t.id]) return false; seen[t.id] = 1; return true; });
    var sessions = (Array.isArray(d.sessions) ? d.sessions : []).map(sanitizeSession).filter(Boolean)
      .sort(function (a, b) { return a.end - b.end; }).slice(-20000);
    var activeTask = tasks.some(function (t) { return t.id === d.activeTask && !t.completed; }) ? d.activeTask : null;
    return {
      settings: settings,
      timer: sanitizeTimer(d.timer, settings),
      tasks: tasks,
      sessions: sessions,
      activeTask: activeTask
    };
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  return {
    MIN: MIN, DAY: DAY, PHASES: PHASES, SOUNDS: SOUNDS, DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    sanitizeSettings: sanitizeSettings, phaseMs: phaseMs,
    newTimer: newTimer, sanitizeTimer: sanitizeTimer, remaining: remaining, progress: progress,
    start: start, pause: pause, toggle: toggle, reset: reset, choose: choose, skip: skip,
    nextPhase: nextPhase, tick: tick, applySettings: applySettings, formatClock: formatClock,
    dayKey: dayKey, startOfDay: startOfDay, addDays: addDays, byDay: byDay, dayTotal: dayTotal,
    lastDays: lastDays, streak: streak, bestStreak: bestStreak, weekTotal: weekTotal, allTime: allTime,
    heatLevel: heatLevel, byHour: byHour, byTask: byTask,
    sanitizeTask: sanitizeTask, sanitizeSession: sanitizeSession, sanitizeData: sanitizeData, uid: uid
  };
});
