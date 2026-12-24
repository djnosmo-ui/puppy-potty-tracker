// Run: node --test android/test/shared.test.js
const test = require('node:test'), assert = require('node:assert'), { queueChanges, takeRows, readInvite } = require('../assets/shared.js');
const e = (id, n = '') => ({ id, d: '2026-01-30', t: '07:15', r: 'Pee', w: 'Outside', room: '', trig: '', n });
test('queues what was added, changed and deleted', () => assert.deepEqual(queueChanges([e('a'), e('b'), e('c')], [e('a'), e('b', 'x'), e('d')], { z: null }), { z: null, b: e('b', 'x'), d: e('d'), c: null }));
test('keeps changes made while waiting for the answer', () => {
  const sent = { a: e('a') }, out = takeRows([e('a', 'later'), e('b')], [e('a'), e('b'), e('c')], { a: e('a', 'later'), b: null }, sent);
  assert.deepEqual(out, { paused: false, entries: [e('a', 'later'), e('c')], pending: { a: e('a', 'later'), b: null } });
});
test('drops what someone else deleted, but not when the tab was cleared', () => {
  const many = Array.from({ length: 30 }, (_, i) => e('id' + i));
  assert.equal(takeRows(many, many.slice(5), {}, {}).entries.length, 25); assert.equal(takeRows(many, [], {}, {}).paused, true); assert.equal(takeRows(many, [], {}, {}, true).entries.length, 0);
});
test('reads a link or an invite', () => {
  const u = 'https://script.google.com/macros/s/AKf-y_1/exec'; assert.deepEqual(readInvite(` ${u}#abcdefgh12345678 `), { url: u, code: 'abcdefgh12345678' }); assert.deepEqual(readInvite(u), { url: u, code: '' }); assert.equal(readInvite('https://evil.example/exec').url, '');
});
