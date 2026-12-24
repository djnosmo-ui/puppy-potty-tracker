// Run: node --test android/test/logic.test.js
const test = require('node:test'), assert = require('node:assert');
const L = require('../assets/logic.js');
const now = new Date(2026, 0, 30, 16, 30);
const short = t => L.readMessage(t, now).map(e => [e.d.slice(5), e.t, e.r, e.w, e.room, e.trig].join('|'));
for (const [text, want] of [
  ['Peed outside 7:15 am', ['01-30|07:15|Pee|Outside||']],
  ['Went out at 9, nothing', ['01-30|09:00|Nothing|Outside||']],
  ['Accident in the kitchen at 4, right after playing', ['01-30|16:00||Inside|Kitchen|After play']],
  ['Pee at 6, pee and poop at 8:30, both outside', ['01-30|06:00|Pee|Outside||', '01-30|08:30|Both|Outside||']],
  ['pooped in the crate 20 minutes ago', ['01-30|16:10|Poop|Inside|Crate|']],
  ['peed outside', ['01-30|16:30|Pee|Outside||']],
  ['peed inside yesterday', ['01-29||Pee|Inside||']],
  ['peed outside at 9 last night', ['01-29|21:00|Pee|Outside||']],
  ['pee', ['01-30|16:30|Pee|||']],
  ['poop outside 12:05 am', ['01-30|00:05|Poop|Outside||']],
]) test(text, () => assert.deepEqual(short(text), want));

const row = (d, t, r, w, room = '') => ({ d, t, r, w, room, trig: '', n: '' });
test('CSV goes out and comes back the same, and a second import adds nothing', () => {
  const list = [{ ...row('2026-01-30', '15:15', 'Pee', 'Inside', 'Kitchen'), n: 'by the door, "again"' }, row('2026-01-30', '', 'Both', 'Outside')];
  const back = L.readLog(L.toCSV(list));
  assert.equal(back.bad, 0); assert.deepEqual(new Set(back.rows.map(r => JSON.stringify(r))), new Set(list.map(r => JSON.stringify(r))));
  const have = L.mergeRows([], back.rows); assert.equal(have.length, 2); assert.equal(L.mergeRows(have, back.rows).length, 0);
});
test('reads an accidents-only sheet', () => {
  const { rows, bad } = L.readLog('Date,Time,Type,Location,Likely Trigger,Notes / Clean-up\n1/30/2026,Overnight,Pee,Living Room,Missed Cue,x\nnope,1:00 PM,Pee,,,');
  assert.equal(bad, 1); assert.deepEqual(rows, [{ d: '2026-01-30', t: '', r: 'Pee', w: 'Inside', room: 'Living room', trig: 'Missed signal', n: 'Time: Overnight. x' }]);
});
test('progress matches the spreadsheet formulas', () => {
  const p = L.progress([row('2026-01-10', '08:00', 'Pee', 'Outside'), row('2026-01-20', '04:59', 'Pee', 'Inside'), row('2026-01-23', '05:00', 'Pee', 'Inside'), row('2026-01-24', '12:00', 'Poop', 'Inside'), row('2026-01-25', '22:00', 'Pee', 'Inside'), row('2026-01-25', '09:00', 'Nothing', 'Outside')], 30, '2026-01-30');
  assert.deepEqual([p.free, p.left, p.goalDate, p.trips, p.good, p.accidents, p.week, p.before], [5, 25, '2026-02-24', 2, 1, 4, 2, 2]);
  assert.deepEqual(p.byTime.map(x => x[1]), [1, 1, 0, 2]);
  assert.equal(L.progress([row('2026-01-10', '', 'Pee', 'Outside')], 30, '2026-01-30').free, 20);
});
