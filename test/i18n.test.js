'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const I = require('../i18n.js');
const fs = require('node:fs');
const path = require('node:path');

const langs = Object.keys(I.LANGS);

test('every language has every key, with the same placeholders', () => {
  const en = I.STRINGS.en;
  for (const lang of langs) {
    for (const key of Object.keys(en)) {
      assert.ok(I.STRINGS[lang][key] != null, `${lang} is missing ${key}`);
      const ph = (v) => JSON.stringify(v).match(/\{\w+\}/g)?.filter((p) => p !== '{n}').sort().filter((p, i, a) => a.indexOf(p) === i) || [];
      assert.deepEqual(ph(I.STRINGS[lang][key]), ph(en[key]), `${lang}.${key} placeholders`);
    }
    for (const key of Object.keys(I.STRINGS[lang])) assert.ok(en[key] != null, `${lang} has an extra key ${key}`);
  }
});

test('every key used in the page and the app exists', () => {
  const root = path.join(__dirname, '..');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const js = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
  const keys = new Set();
  for (const m of html.matchAll(/data-i18n(?:-aria|-ph)?="(\w+)"/g)) keys.add(m[1]);
  for (const m of js.matchAll(/\btr\('(\w+)'/g)) keys.add(m[1]);
  for (const k of ['off', 'rain', 'waves', 'white', 'pink', 'brown', 'focus', 'short', 'long', 'idleFocus', 'idleShort', 'idleLong', 'runFocus', 'runShort', 'runLong', 'markDone', 'markUndone']) keys.add(k);
  assert.ok(keys.size > 40);
  for (const k of keys) assert.ok(I.STRINGS.en[k] != null, `missing key ${k}`);
});

test('interpolation and fallbacks', () => {
  assert.equal(I.t('en', 'focusDone', { min: 25 }), 'Focus session done. 25 min logged.');
  assert.equal(I.t('fr', 'goalOf', { done: 30, goal: 120 }), '30 sur 120 min');
  assert.equal(I.t('xx', 'start'), 'Start');
  assert.equal(I.t('en', 'no-such-key'), 'no-such-key');
});

test('plural forms', () => {
  assert.equal(I.t('en', 'sessionsN', { n: 1 }), '1 session');
  assert.equal(I.t('en', 'sessionsN', { n: 4 }), '4 sessions');
  assert.equal(I.t('fr', 'sessionsN', { n: 0 }), '0 session');
  assert.equal(I.t('fr', 'finishedN', { n: 2 }), '2 terminées');
  assert.equal(I.t('ar', 'sessionsN', { n: 0 }), 'لا جلسات');
  assert.equal(I.t('ar', 'sessionsN', { n: 1 }), 'جلسة واحدة');
  assert.equal(I.t('ar', 'sessionsN', { n: 2 }), 'جلستان');
  assert.equal(I.t('ar', 'sessionsN', { n: 5 }), '5 جلسات');
  assert.equal(I.t('ar', 'sessionsN', { n: 11 }), '11 جلسة');
  assert.equal(I.t('ar', 'sessionsN', { n: 100 }), '100 جلسة');
});

test('language detection', () => {
  assert.equal(I.detect(['fr-FR', 'en']), 'fr');
  assert.equal(I.detect(['ar-DZ']), 'ar');
  assert.equal(I.detect(['de-DE']), 'en');
  assert.equal(I.detect([]), 'en');
  assert.equal(I.LANGS.ar.dir, 'rtl');
});
