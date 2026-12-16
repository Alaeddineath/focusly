'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../core.js');

const MIN = 60 * 1000;
const S = C.sanitizeSettings({});
const T0 = new Date(2026, 11, 16, 9, 0, 0).getTime();

test('settings fall back to defaults and clamp ranges', () => {
  assert.deepEqual(C.sanitizeSettings(null), C.DEFAULT_SETTINGS);
  const s = C.sanitizeSettings({ focus: 999, short: 0, long: 'x', longEvery: 1, goal: 5, sound: 'jazz', volume: 3, chime: 'yes' });
  assert.equal(s.focus, 180);
  assert.equal(s.short, 1);
  assert.equal(s.long, 15);
  assert.equal(s.longEvery, 2);
  assert.equal(s.goal, 10);
  assert.equal(s.sound, 'off');
  assert.equal(s.volume, 1);
  assert.equal(s.chime, true);
});

test('start, pause and resume keep the right time left', () => {
  let t = C.newTimer(S);
  assert.equal(C.remaining(t, T0), 25 * MIN);
  t = C.start(t, T0);
  assert.equal(t.status, 'running');
  assert.equal(C.remaining(t, T0 + 10 * MIN), 15 * MIN);
  t = C.pause(t, T0 + 10 * MIN);
  assert.equal(t.status, 'paused');
  assert.equal(C.remaining(t, T0 + 60 * MIN), 15 * MIN, 'paused time does not move');
  t = C.start(t, T0 + 60 * MIN);
  assert.equal(C.remaining(t, T0 + 65 * MIN), 10 * MIN);
  assert.ok(Math.abs(C.progress(t, T0 + 65 * MIN) - 0.6) < 1e-9);
  assert.equal(C.toggle(t, T0 + 66 * MIN).status, 'paused');
});

test('a finished focus session moves to a short break and is reported once', () => {
  let t = C.start(C.newTimer(S), T0);
  let r = C.tick(t, T0 + 24 * MIN, S);
  assert.equal(r.done.length, 0);
  r = C.tick(t, T0 + 25 * MIN, S);
  assert.equal(r.done.length, 1);
  assert.deepEqual(r.done[0], { phase: 'focus', start: T0, end: T0 + 25 * MIN, minutes: 25 });
  assert.equal(r.timer.phase, 'short');
  assert.equal(r.timer.round, 1);
  assert.equal(r.timer.status, 'running', 'breaks start by themselves by default');
  assert.equal(C.remaining(r.timer, T0 + 26 * MIN), 4 * MIN);
  assert.equal(C.tick(r.timer, T0 + 26 * MIN, S).done.length, 0);
});

test('a long break comes after the set number of focus sessions', () => {
  const s = C.sanitizeSettings({ longEvery: 3 });
  assert.deepEqual(C.nextPhase('focus', 0, s), { phase: 'short', round: 1 });
  assert.deepEqual(C.nextPhase('focus', 1, s), { phase: 'short', round: 2 });
  assert.deepEqual(C.nextPhase('focus', 2, s), { phase: 'long', round: 0 });
  assert.deepEqual(C.nextPhase('short', 2, s), { phase: 'focus', round: 2 });
  assert.deepEqual(C.nextPhase('long', 0, s), { phase: 'focus', round: 0 });
});

test('with auto-start on, a sleeping tab catches up every phase in order', () => {
  const s = C.sanitizeSettings({ focus: 10, short: 2, long: 5, longEvery: 2, autoBreaks: true, autoFocus: true });
  const t = C.start(C.newTimer(s), T0);
  // focus 10, short 2, focus 10, long 5 = 27 minutes, then focus again
  const r = C.tick(t, T0 + 30 * MIN, s);
  assert.deepEqual(r.done.map((d) => d.phase), ['focus', 'short', 'focus', 'long']);
  assert.equal(r.done[2].start, T0 + 12 * MIN);
  assert.equal(r.done[3].end, T0 + 27 * MIN);
  assert.equal(r.timer.phase, 'focus');
  assert.equal(r.timer.round, 0);
  assert.equal(C.remaining(r.timer, T0 + 30 * MIN), 7 * MIN);
});

test('without auto-start, the next phase waits', () => {
  const s = C.sanitizeSettings({ autoBreaks: false });
  const r = C.tick(C.start(C.newTimer(s), T0), T0 + 90 * MIN, s);
  assert.equal(r.done.length, 1);
  assert.equal(r.timer.phase, 'short');
  assert.equal(r.timer.status, 'idle');
  assert.equal(r.timer.left, 5 * MIN);
});

test('skipping focus logs nothing and does not count toward the long break', () => {
  let t = Object.assign(C.newTimer(S), { round: 3 });
  t = C.start(t, T0);
  const sk = C.skip(t, T0 + MIN, S);
  assert.equal(sk.phase, 'short');
  assert.equal(sk.round, 3);
  assert.equal(sk.status, 'running', 'keeps going when breaks auto-start');
  const back = C.skip(C.newTimer(S, 'short', 3), T0, S);
  assert.equal(back.phase, 'focus');
  assert.equal(back.status, 'idle');
});

test('reset and choose go back to a stopped timer', () => {
  const t = C.start(Object.assign(C.newTimer(S), { round: 2 }), T0);
  const r = C.reset(t, S);
  assert.equal(r.status, 'idle');
  assert.equal(r.left, 25 * MIN);
  assert.equal(r.round, 2);
  const c = C.choose(t, 'long', S);
  assert.equal(c.phase, 'long');
  assert.equal(c.left, 15 * MIN);
});

test('changing settings updates an idle timer but not a running one', () => {
  const s2 = C.sanitizeSettings({ focus: 50, longEvery: 2 });
  const idle = C.applySettings(Object.assign(C.newTimer(S), { round: 3 }), s2);
  assert.equal(idle.left, 50 * MIN);
  assert.equal(idle.round, 1);
  const run = C.start(C.newTimer(S), T0);
  const kept = C.applySettings(run, s2);
  assert.equal(kept.endsAt, run.endsAt);
  assert.equal(kept.total, 25 * MIN);
});

test('broken timers from storage are repaired', () => {
  assert.equal(C.sanitizeTimer(null, S).phase, 'focus');
  assert.equal(C.sanitizeTimer({ phase: 'nap' }, S).phase, 'focus');
  const t = C.sanitizeTimer({ phase: 'short', status: 'paused', left: -4, total: 5 * MIN, round: 99 }, S);
  assert.equal(t.left, 5 * MIN);
  assert.equal(t.round, 3);
  const r = C.sanitizeTimer({ phase: 'focus', status: 'running', endsAt: T0, total: 25 * MIN }, S);
  assert.equal(r.status, 'running');
  assert.equal(r.endsAt, T0);
});

test('clock formatting', () => {
  assert.equal(C.formatClock(25 * MIN), '25:00');
  assert.equal(C.formatClock(61 * 1000), '01:01');
  assert.equal(C.formatClock(1), '00:01', 'rounds up so it never shows 00:00 early');
  assert.equal(C.formatClock(0), '00:00');
  assert.equal(C.formatClock(-5), '00:00');
  assert.equal(C.formatClock(90 * MIN), '1:30:00');
});

function sess(dayOffset, hour, minutes, taskId, title) {
  const start = new Date(2026, 11, 16 + dayOffset, hour, 0, 0).getTime();
  return { id: 'x' + dayOffset + hour + Math.random(), start, end: start + minutes * MIN, minutes, taskId: taskId || null, title: title || null };
}

test('day totals, last days and all time', () => {
  const ss = [sess(0, 9, 25), sess(0, 10, 25), sess(-1, 14, 50), sess(-9, 8, 25)];
  assert.deepEqual(C.dayTotal(ss, T0), { minutes: 50, count: 2 });
  const days = C.lastDays(ss, T0, 7);
  assert.equal(days.length, 7);
  assert.equal(days[6].key, '2026-12-16');
  assert.equal(days[6].minutes, 50);
  assert.equal(days[5].minutes, 50);
  assert.equal(days[0].key, '2026-12-10');
  assert.equal(days[0].minutes, 0);
  assert.deepEqual(C.allTime(ss), { minutes: 125, count: 4 });
});

test('streaks', () => {
  assert.equal(C.streak([], T0), 0);
  const ss = [sess(0, 9, 25), sess(-1, 9, 25), sess(-2, 9, 25), sess(-4, 9, 25)];
  assert.equal(C.streak(ss, T0), 3);
  // Nothing yet today: the streak from yesterday still counts.
  assert.equal(C.streak(ss.slice(1), T0), 2);
  // A missed day ends it.
  assert.equal(C.streak([sess(-2, 9, 25)], T0), 0);
  assert.equal(C.bestStreak(ss), 3);
  assert.equal(C.bestStreak([sess(-30, 9, 5), sess(-29, 9, 5), sess(-28, 9, 5), sess(-27, 9, 5), sess(0, 9, 5)]), 4);
});

test('streak and days are calendar days across the end of a month and year', () => {
  const jan1 = new Date(2027, 0, 1, 10).getTime();
  const ss = [
    { start: new Date(2026, 11, 30, 9).getTime(), end: new Date(2026, 11, 30, 9, 25).getTime(), minutes: 25 },
    { start: new Date(2026, 11, 31, 9).getTime(), end: new Date(2026, 11, 31, 9, 25).getTime(), minutes: 25 },
    { start: new Date(2027, 0, 1, 9).getTime(), end: new Date(2027, 0, 1, 9, 25).getTime(), minutes: 25 }
  ];
  assert.equal(C.streak(ss, jan1), 3);
  assert.equal(C.bestStreak(ss), 3);
  assert.deepEqual(C.lastDays(ss, jan1, 3).map((d) => d.key), ['2026-12-30', '2026-12-31', '2027-01-01']);
});

test('week total starts on the chosen weekday', () => {
  // 2026-12-16 is a Wednesday.
  const ss = [sess(0, 9, 25), sess(-2, 9, 25), sess(-3, 9, 25), sess(-4, 9, 25), sess(-5, 9, 25)];
  assert.equal(C.weekTotal(ss, T0, 1), 50, 'Monday start: Mon 14 and Wed 16');
  assert.equal(C.weekTotal(ss, T0, 6), 100, 'Saturday start: Sat 12 to Wed 16');
  assert.equal(C.weekTotal(ss, T0, 0), 75, 'Sunday start: Sun 13 to Wed 16');
});

test('heat levels scale with the daily goal', () => {
  assert.equal(C.heatLevel(0, 120), 0);
  assert.equal(C.heatLevel(20, 120), 1);
  assert.equal(C.heatLevel(50, 120), 2);
  assert.equal(C.heatLevel(100, 120), 3);
  assert.equal(C.heatLevel(120, 120), 4);
  assert.equal(C.heatLevel(400, 120), 4);
});

test('minutes by hour and by task', () => {
  const ss = [sess(0, 9, 25, 'a', 'Read'), sess(0, 9, 25, 'a', 'Read again'), sess(0, 14, 50, 'b', 'Write'), sess(0, 20, 10)];
  const h = C.byHour(ss);
  assert.equal(h.length, 24);
  assert.equal(h[9], 50);
  assert.equal(h[14], 50);
  assert.equal(h[20], 10);
  const bt = C.byTask(ss);
  assert.equal(bt.length, 2);
  assert.deepEqual(bt.map((r) => r.taskId).sort(), ['a', 'b']);
  const a = bt.find((r) => r.taskId === 'a');
  assert.equal(a.minutes, 50);
  assert.equal(a.count, 2);
  assert.equal(a.title, 'Read again', 'keeps the latest title');
});

test('tasks and sessions are cleaned', () => {
  assert.equal(C.sanitizeTask({ title: '   ' }), null);
  assert.equal(C.sanitizeTask('x'), null);
  const t = C.sanitizeTask({ id: 'a', title: '  Write the report ', estimate: 99, done: -2 });
  assert.equal(t.title, 'Write the report');
  assert.equal(t.estimate, 20);
  assert.equal(t.done, 0);
  assert.equal(t.completed, false);
  assert.equal(C.sanitizeTask({ title: 'x'.repeat(500) }).title.length, 140);
  assert.equal(C.sanitizeSession({ start: 10, end: 5, minutes: 3 }), null);
  assert.equal(C.sanitizeSession({ start: 0, end: 5, minutes: 0 }), null);
  assert.equal(C.sanitizeSession({ start: 0, end: 5, minutes: 25.04 }).minutes, 25);
});

test('a whole backup is validated', () => {
  assert.throws(() => C.sanitizeData(null), /not-focusly/);
  assert.throws(() => C.sanitizeData([]), /not-focusly/);
  assert.throws(() => C.sanitizeData({ app: 'renewly' }), /not-focusly/);
  const d = C.sanitizeData({
    app: 'focusly',
    settings: { focus: 30 },
    tasks: [{ id: 'a', title: 'One' }, { id: 'a', title: 'Dup' }, { id: 'b', title: 'Two', completed: true }, { title: '' }],
    sessions: [{ start: 20, end: 30, minutes: 1 }, { start: 0, end: 10, minutes: 1 }, { bad: true }],
    activeTask: 'b'
  });
  assert.equal(d.settings.focus, 30);
  assert.equal(d.timer.left, 30 * MIN);
  assert.deepEqual(d.tasks.map((t) => t.title), ['One', 'Two']);
  assert.deepEqual(d.sessions.map((s) => s.end), [10, 30]);
  assert.equal(d.activeTask, null, 'a finished task cannot be the current one');
  assert.equal(C.sanitizeData({ tasks: [{ id: 'a', title: 'One' }], activeTask: 'a' }).activeTask, 'a');
});
